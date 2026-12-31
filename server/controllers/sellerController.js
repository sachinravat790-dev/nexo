const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Seller = require('../models/Seller');
const Order = require('../models/Order');
const Inventory = require('../models/Inventory');
const PriceHistory = require('../models/PriceHistory');

function requireSellerOrAdmin(req, res) {
  if (!req.user || (req.user.role !== 'seller' && req.user.role !== 'admin')) {
    res.status(403).json({
      success: false,
      message: 'Seller or Admin access required.',
    });
    return false;
  }
  return true;
}

async function resolveSellerForUser(user) {
  if (user.sellerId) {
    const existing = await Seller.findById(user.sellerId).lean();
    if (existing) return existing;
  }
  if (user.role === 'admin') {
    const official = await Seller.findOne({ code: 'NEXO_VERIFIED_RETAIL' }).lean();
    if (official) return official;
  }
  return null;
}

// @desc    Get Seller overview stats & profile
// @route   GET /api/seller/overview
exports.getSellerOverview = async (req, res) => {
  try {
    if (!requireSellerOrAdmin(req, res)) return;

    const seller = await resolveSellerForUser(req.user);
    const isAdmin = req.user.role === 'admin';
    const productFilter = isAdmin ? {} : { sellerId: seller?._id || null };

    const [totalProducts, inStockProducts, sellerProducts] = await Promise.all([
      Product.countDocuments(productFilter),
      Product.countDocuments({ ...productFilter, inStock: true }),
      Product.find(productFilter).select('_id price stock').lean(),
    ]);

    const productIds = sellerProducts.map((p) => p._id);
    const inventoryValue = sellerProducts.reduce(
      (sum, p) => sum + Number(p.price || 0) * Number(p.stock || 0),
      0
    );

    const orderFilter = isAdmin ? {} : { 'orderItems.product': { $in: productIds } };
    const orders = await Order.find(orderFilter).select('orderItems totalPrice orderStatus createdAt').lean();

    let totalRevenue = 0;
    let unitsSold = 0;
    const idSet = new Set(productIds.map((id) => id.toString()));

    for (const order of orders) {
      for (const item of order.orderItems || []) {
        if (isAdmin || idSet.has(String(item.product))) {
          totalRevenue += Number(item.price || 0) * Number(item.quantity || 1);
          unitsSold += Number(item.quantity || 1);
        }
      }
    }

    return res.status(200).json({
      success: true,
      seller: seller || {
        name: req.user.sellerBusinessName || `${req.user.name} Store`,
        isVerified: true,
      },
      stats: {
        totalProducts,
        inStockProducts,
        outOfStockProducts: Math.max(0, totalProducts - inStockProducts),
        inventoryValue,
        totalOrders: orders.length,
        unitsSold,
        totalRevenue,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Get Seller's listed products (Admin sees all)
// @route   GET /api/seller/products
exports.getSellerProducts = async (req, res) => {
  try {
    if (!requireSellerOrAdmin(req, res)) return;

    const { q = '', category = 'All', page = 1, limit = 25 } = req.query;
    const isAdmin = req.user.role === 'admin';
    const seller = await resolveSellerForUser(req.user);

    const filter = isAdmin ? {} : { sellerId: seller?._id || new mongoose.Types.ObjectId() };
    if (q.trim()) {
      const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: regex }, { brand: regex }, { sku: regex }, { categoryName: regex }];
    }
    if (category && category !== 'All') {
      filter.categoryName = category;
    }

    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 25));
    const safePage = Math.max(1, Number(page) || 1);
    const skip = (safePage - 1) * safeLimit;

    const [total, products] = await Promise.all([
      Product.countDocuments(filter),
      Product.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(safeLimit).lean(),
    ]);

    return res.status(200).json({
      success: true,
      total,
      page: safePage,
      totalPages: Math.ceil(total / safeLimit) || 1,
      products,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Create a new product owned by the logged-in Seller / Admin
// @route   POST /api/seller/products
exports.createSellerProduct = async (req, res) => {
  try {
    if (!requireSellerOrAdmin(req, res)) return;

    const {
      title,
      description,
      brand = '',
      modelNumber = '',
      sku,
      originalPrice,
      price,
      studentPrice,
      categoryName = 'Other Products',
      subcategory = '',
      stock = 10,
      image = '',
      images = [],
      color = '',
      size = '',
      warrantyInfo = '',
      deliveryInfo = 'Free Delivery within 3-5 days',
      tags = [],
      specifications = {},
    } = req.body;

    if (!title || !originalPrice || !price) {
      return res.status(400).json({
        success: false,
        message: 'Title, MRP (originalPrice), and Selling Price (price) are required.',
      });
    }
    if (Number(price) > Number(originalPrice)) {
      return res.status(400).json({
        success: false,
        message: 'Selling price cannot exceed MRP (originalPrice).',
      });
    }

    const seller = await resolveSellerForUser(req.user);
    const cleanSku = (sku || `SELL-${Date.now()}`).trim().toUpperCase();
    const duplicate = await Product.findOne({ sku: cleanSku });
    if (duplicate) {
      return res.status(409).json({ success: false, message: `SKU ${cleanSku} already exists.` });
    }

    const categoryDoc = await Category.findOne({
      name: new RegExp(`^${String(categoryName).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    });

    const newProduct = new Product({
      sku: cleanSku,
      title: String(title).trim(),
      description: String(description || title).trim(),
      brand: String(brand).trim(),
      modelNumber: String(modelNumber).trim(),
      modelName: String(modelNumber).trim(),
      category: categoryDoc ? categoryDoc._id : null,
      categoryName: categoryDoc ? categoryDoc.name : categoryName,
      categorySlug: categoryDoc ? categoryDoc.slug : String(categoryName).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      subcategory: String(subcategory).trim(),
      originalPrice: Number(originalPrice),
      price: Number(price),
      studentPrice: studentPrice != null && studentPrice !== '' ? Number(studentPrice) : Number(price),
      stock: Number(stock) || 0,
      verifiedStock: true,
      image: image || (Array.isArray(images) && images[0]) || '',
      images: Array.isArray(images) && images.length > 0 ? images : image ? [image] : [],
      color,
      size,
      specifications,
      tags: Array.isArray(tags) ? tags : [],
      warrantyInfo,
      deliveryInfo,
      sellerId: seller ? seller._id : req.user.sellerId || null,
      sellerName: seller ? seller.name : req.user.sellerBusinessName || `${req.user.name} Store`,
      sourceProvider: req.user.role === 'admin' ? 'manual_admin' : 'seller_portal',
      priceStatus: 'verified',
      lastPriceUpdatedAt: new Date(),
      isSearchable: true,
      searchIndexedAt: new Date(),
      isActive: true,
    });

    const saved = await newProduct.save();

    await Promise.all([
      Inventory.create({
        productId: saved._id,
        sku: saved.sku,
        quantityAvailable: saved.stock,
        verifiedStock: true,
        lastVerifiedAt: new Date(),
      }),
      PriceHistory.create({
        productId: saved._id,
        sku: saved.sku,
        mrp: saved.originalPrice,
        sellingPrice: saved.price,
        discountPercent: saved.discountPercent,
        sourceProvider: saved.sourceProvider,
        changedBy: req.user.email,
        reason: 'seller_listing',
      }),
    ]);

    return res.status(201).json({ success: true, product: saved });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Update Seller's product
// @route   PUT /api/seller/products/:id
exports.updateSellerProduct = async (req, res) => {
  try {
    if (!requireSellerOrAdmin(req, res)) return;

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const seller = await resolveSellerForUser(req.user);
    if (
      req.user.role !== 'admin' &&
      (!product.sellerId || !seller || product.sellerId.toString() !== seller._id.toString())
    ) {
      return res.status(403).json({ success: false, message: 'You can only edit your own products.' });
    }

    const prevPrice = product.price;
    const prevMrp = product.originalPrice;

    const allowed = [
      'title',
      'description',
      'brand',
      'modelNumber',
      'categoryName',
      'subcategory',
      'originalPrice',
      'price',
      'studentPrice',
      'stock',
      'image',
      'images',
      'color',
      'size',
      'warrantyInfo',
      'deliveryInfo',
      'isActive',
    ];
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        product[key] = req.body[key];
      }
    }

    if (Number(product.price) > Number(product.originalPrice)) {
      return res.status(400).json({ success: false, message: 'Selling price cannot exceed MRP.' });
    }

    if (req.body.categoryName) {
      const catDoc = await Category.findOne({
        name: new RegExp(`^${String(req.body.categoryName).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      });
      if (catDoc) {
        product.category = catDoc._id;
        product.categoryName = catDoc.name;
        product.categorySlug = catDoc.slug;
      }
    }

    const saved = await product.save();

    if (saved.price !== prevPrice || saved.originalPrice !== prevMrp) {
      await PriceHistory.create({
        productId: saved._id,
        sku: saved.sku || '',
        mrp: saved.originalPrice,
        sellingPrice: saved.price,
        discountPercent: saved.discountPercent,
        sourceProvider: saved.sourceProvider || 'seller_portal',
        changedBy: req.user.email,
        reason: 'seller_price_update',
      });
    }

    return res.status(200).json({ success: true, product: saved });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Delete Seller's product
// @route   DELETE /api/seller/products/:id
exports.deleteSellerProduct = async (req, res) => {
  try {
    if (!requireSellerOrAdmin(req, res)) return;

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const seller = await resolveSellerForUser(req.user);
    if (
      req.user.role !== 'admin' &&
      (!product.sellerId || !seller || product.sellerId.toString() !== seller._id.toString())
    ) {
      return res.status(403).json({ success: false, message: 'You can only delete your own products.' });
    }

    await Product.findOneAndDelete({ _id: product._id });
    await Promise.all([
      Inventory.deleteMany({ productId: product._id }),
      PriceHistory.deleteMany({ productId: product._id }),
    ]);

    return res.status(200).json({ success: true, message: 'Product deleted.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Get incoming orders for this Seller (or all orders for Admin)
// @route   GET /api/seller/orders
exports.getSellerOrders = async (req, res) => {
  try {
    if (!requireSellerOrAdmin(req, res)) return;

    const isAdmin = req.user.role === 'admin';
    const seller = await resolveSellerForUser(req.user);

    let filter = {};
    if (!isAdmin) {
      const myProducts = await Product.find({ sellerId: seller?._id || new mongoose.Types.ObjectId() })
        .select('_id')
        .lean();
      const myIds = myProducts.map((p) => p._id);
      filter = { 'orderItems.product': { $in: myIds } };
    }

    const orders = await Order.find(filter)
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
