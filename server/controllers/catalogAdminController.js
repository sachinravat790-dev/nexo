const mongoose = require('mongoose');
const Category = require('../models/Category');
const Brand = require('../models/Brand');
const Seller = require('../models/Seller');
const Supplier = require('../models/Supplier');
const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');
const PriceHistory = require('../models/PriceHistory');
const Inventory = require('../models/Inventory');
const ImportJob = require('../models/ImportJob');
const importService = require('../services/importService');
const supplierSyncService = require('../services/supplierSyncService');
const flipkartAffiliateService = require('../services/flipkartAffiliateService');
const meilisearchService = require('../services/meilisearchService');
const { meiliClient, INDEX_NAME, initMeilisearchIndex } = require('../config/meilisearch');

function toSlug(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// ======================= 1. CATEGORIES & SUBCATEGORIES =======================

exports.getCategoriesTree = async (req, res) => {
  try {
    const allCats = await Category.find({ isActive: true }).sort({ level: 1, sortOrder: 1, name: 1 }).lean();

    // Aggregate product counts per categoryName
    const counts = await Product.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$categoryName', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [c._id, c.count]));

    const nodeMap = new Map();
    allCats.forEach((cat) => {
      nodeMap.set(cat._id.toString(), {
        ...cat,
        productCount: countMap.get(cat.name) || 0,
        children: [],
      });
    });

    const tree = [];
    allCats.forEach((cat) => {
      const node = nodeMap.get(cat._id.toString());
      if (cat.parentCategory && nodeMap.has(cat.parentCategory.toString())) {
        nodeMap.get(cat.parentCategory.toString()).children.push(node);
      } else {
        tree.push(node);
      }
    });

    return res.status(200).json({
      success: true,
      totalCategories: allCats.length,
      rootCount: tree.length,
      tree,
      flat: allCats,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.createCategory = async (req, res) => {
  try {
    const { name, description = '', icon = 'Package', image = '', parentCategoryId = null, sortOrder = 0 } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Category name is required' });
    }

    let parent = null;
    let ancestors = [];
    let level = 0;
    let path = name.trim();
    let slug = toSlug(name);

    if (parentCategoryId && mongoose.Types.ObjectId.isValid(parentCategoryId)) {
      parent = await Category.findById(parentCategoryId);
      if (!parent) {
        return res.status(404).json({ success: false, message: 'Parent category not found' });
      }
      ancestors = [
        ...(parent.ancestors || []),
        { _id: parent._id, name: parent.name, slug: parent.slug },
      ];
      level = (parent.level || 0) + 1;
      path = `${parent.path || parent.name} > ${name.trim()}`;
      slug = `${parent.slug}-${toSlug(name)}`;
    }

    const exists = await Category.findOne({ slug });
    if (exists) {
      return res.status(409).json({ success: false, message: `Category "${name}" (${slug}) already exists` });
    }

    const created = await Category.create({
      name: name.trim(),
      slug,
      description,
      icon,
      image,
      parentCategory: parent ? parent._id : null,
      ancestors,
      level,
      path,
      sortOrder: Number(sortOrder) || 0,
      isActive: true,
    });

    return res.status(201).json({ success: true, category: created });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const cat = await Category.findById(id);
    if (!cat) return res.status(404).json({ success: false, message: 'Category not found' });
    await Category.updateMany({ parentCategory: cat._id }, { $set: { parentCategory: cat.parentCategory || null } });
    await Category.findByIdAndDelete(id);
    return res.status(200).json({ success: true, message: 'Category removed' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ======================= 2. PRODUCTS, VARIANTS, PRICE & INVENTORY CRUD =======================

exports.getAdminProducts = async (req, res) => {
  try {
    const { q = '', category, priceStatus, inStock, page = 1, limit = 25 } = req.query;
    const filter = {};
    if (q.trim()) {
      const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: regex }, { sku: regex }, { brand: regex }, { modelNumber: regex }];
    }
    if (category && category !== 'All') filter.categoryName = category;
    if (priceStatus && priceStatus !== 'all') filter.priceStatus = priceStatus;
    if (inStock === 'true') filter.inStock = true;
    if (inStock === 'false') filter.inStock = false;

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

exports.updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const product = await Product.findById(id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

    const prevPrice = product.price;
    const prevMrp = product.originalPrice;

    const allowedFields = [
      'title',
      'description',
      'brand',
      'modelNumber',
      'modelName',
      'categoryName',
      'subcategory',
      'originalPrice',
      'price',
      'studentPrice',
      'stock',
      'color',
      'size',
      'image',
      'images',
      'tags',
      'specifications',
      'warrantyInfo',
      'deliveryInfo',
      'sellerName',
      'priceStatus',
      'isActive',
      'isStudentDeal',
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        product[field] = req.body[field];
      }
    }

    if (Number(product.price) > Number(product.originalPrice)) {
      return res.status(400).json({ success: false, message: 'Selling price cannot exceed MRP.' });
    }

    // Re-resolve category if categoryName changed
    if (req.body.categoryName) {
      const catDoc = await Category.findOne({
        name: new RegExp(`^${req.body.categoryName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      });
      if (catDoc) {
        product.category = catDoc._id;
        product.categoryName = catDoc.name;
        product.categorySlug = catDoc.slug;
      }
    }

    const priceChanged = product.price !== prevPrice || product.originalPrice !== prevMrp;
    if (priceChanged) {
      product.lastPriceUpdatedAt = new Date();
      product.priceStatus = 'verified';
    }
    if (req.body.stock !== undefined) {
      product.verifiedStock = true;
    }

    const saved = await product.save();

    // Update Inventory record
    await Inventory.findOneAndUpdate(
      { productId: saved._id },
      {
        productId: saved._id,
        sku: saved.sku || saved._id.toString(),
        quantityAvailable: saved.stock,
        verifiedStock: true,
        lastVerifiedAt: new Date(),
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );

    // Append PriceHistory if price changed
    if (priceChanged) {
      await PriceHistory.create({
        productId: saved._id,
        sku: saved.sku || '',
        mrp: saved.originalPrice,
        sellingPrice: saved.price,
        discountPercent: saved.discountPercent,
        sourceProvider: saved.sourceProvider || 'manual_admin',
        changedBy: req.user?.email || 'admin',
        reason: 'admin_price_update',
      });
    }

    return res.status(200).json({ success: true, product: saved });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Product.findOneAndDelete({ _id: id });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    await Promise.all([
      ProductVariant.deleteMany({ productId: id }),
      Inventory.deleteMany({ productId: id }),
      PriceHistory.deleteMany({ productId: id }),
    ]);
    return res.status(200).json({ success: true, message: 'Product and search index entry deleted.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.addOrUpdateVariant = async (req, res) => {
  try {
    const { productId } = req.params;
    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

    const { sku, color = '', size = '', storage = '', ram = '', mrp, sellingPrice, stock = 0, images = [], isDefault = false } = req.body;
    if (!sku || !sellingPrice || !mrp) {
      return res.status(400).json({ success: false, message: 'Variant SKU, MRP, and sellingPrice are required.' });
    }
    if (Number(sellingPrice) > Number(mrp)) {
      return res.status(400).json({ success: false, message: 'Variant selling price cannot exceed MRP.' });
    }

    const cleanSku = sku.trim().toUpperCase();
    const variant = await ProductVariant.findOneAndUpdate(
      { sku: cleanSku },
      {
        productId: product._id,
        sku: cleanSku,
        title: `${product.title} ${color} ${size} ${storage}`.trim(),
        color,
        size,
        storage,
        ram,
        mrp: Number(mrp),
        sellingPrice: Number(sellingPrice),
        studentPrice: Number(sellingPrice),
        stock: Number(stock) || 0,
        inStock: Number(stock) > 0,
        images: Array.isArray(images) ? images : [],
        isDefault: Boolean(isDefault),
        isActive: true,
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );

    const allVariants = await ProductVariant.find({ productId: product._id, isActive: true });
    product.hasVariants = allVariants.length > 0;
    product.availableColors = [...new Set(allVariants.map((v) => v.color).filter(Boolean))];
    product.availableSizes = [...new Set(allVariants.map((v) => v.size).filter(Boolean))];
    await product.save();

    return res.status(200).json({ success: true, variant, product });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getPriceHistory = async (req, res) => {
  try {
    const history = await PriceHistory.find({ productId: req.params.productId }).sort({ recordedAt: -1 }).limit(30).lean();
    return res.status(200).json({ success: true, history });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ======================= 3. MULTI-IMAGE UPLOAD =======================

exports.uploadProductImages = async (req, res) => {
  try {
    const files = req.files || [];
    if (files.length === 0) {
      return res.status(400).json({ success: false, message: 'No image files uploaded' });
    }
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const urls = files.map((f) => `${baseUrl}/uploads/${f.filename}`);
    return res.status(200).json({ success: true, urls });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ======================= 4. BULK IMPORT (CSV / EXCEL / JSON) & EXPORT =======================

exports.bulkImportCatalog = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload a .csv, .xlsx, or .json catalog file.' });
    }

    const { duplicateMode = 'skip', supplierId = null } = req.body;
    const { fileType, rows } = importService.parseFileBuffer(req.file.buffer, req.file.originalname);

    if (!rows || rows.length === 0) {
      return res.status(400).json({ success: false, message: 'Uploaded file contains 0 product rows.' });
    }

    const job = await importService.createAndStartImportJob({
      rows,
      filename: req.file.originalname,
      fileType,
      duplicateMode,
      supplierId: supplierId && mongoose.Types.ObjectId.isValid(supplierId) ? supplierId : null,
      userId: req.user?._id || null,
    });

    return res.status(202).json({
      success: true,
      message: `Import job ${job.jobId} initialized for ${rows.length} rows.`,
      job,
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

exports.getImportJobs = async (req, res) => {
  try {
    const jobs = await ImportJob.find({}).sort({ createdAt: -1 }).limit(20).select('-failedRecords.rawRow').lean();
    return res.status(200).json({ success: true, jobs });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getImportJobById = async (req, res) => {
  try {
    const job = await ImportJob.findOne({ jobId: req.params.jobId }).lean();
    if (!job) return res.status(404).json({ success: false, message: 'Import job not found' });
    return res.status(200).json({ success: true, job });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.retryImportJob = async (req, res) => {
  try {
    const newJob = await importService.retryFailedRows(req.params.jobId, req.user?._id || null);
    return res.status(202).json({ success: true, job: newJob });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

exports.exportCatalog = async (req, res) => {
  try {
    const { format = 'csv', category = 'All' } = req.query;
    const result = await importService.exportProducts({ format, category });
    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    return res.status(200).send(result.body);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ======================= 5. SUPPLIERS, SELLERS, BRANDS & REINDEX =======================

exports.getCatalogOverview = async (req, res) => {
  try {
    const [
      totalProducts,
      searchableProducts,
      inStockCount,
      categoriesCount,
      brandsCount,
      sellers,
      suppliers,
    ] = await Promise.all([
      Product.countDocuments({ isActive: true }),
      Product.countDocuments({ isActive: true, isSearchable: true }),
      Product.countDocuments({ isActive: true, inStock: true }),
      Category.countDocuments({ isActive: true }),
      Brand.countDocuments({ isActive: true }),
      Seller.find({ isActive: true }).lean(),
      Supplier.find({}).lean(),
    ]);

    let meiliStats = { healthy: false, numberOfDocuments: 0 };
    try {
      const healthy = await meilisearchService.isHealthy();
      if (healthy) {
        const stats = await meiliClient.index(INDEX_NAME).getStats();
        meiliStats = {
          healthy: true,
          numberOfDocuments: stats.numberOfDocuments,
          isIndexing: stats.isIndexing,
        };
      }
    } catch {}

    return res.status(200).json({
      success: true,
      overview: {
        totalProducts,
        searchableProducts,
        inStockCount,
        categoriesCount,
        brandsCount,
        sellers,
        suppliers,
        meilisearch: meiliStats,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.createSupplier = async (req, res) => {
  try {
    const { name, code, providerType = 'distributor', apiEndpoint = '', feedFormat = 'json', fieldMapping = {} } = req.body;
    if (!name || !code) {
      return res.status(400).json({ success: false, message: 'Supplier name and code are required' });
    }
    const created = await Supplier.create({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      providerType,
      apiEndpoint,
      feedFormat,
      fieldMapping,
      authConfigured: Boolean(apiEndpoint),
      syncEnabled: Boolean(apiEndpoint),
    });
    return res.status(201).json({ success: true, supplier: created });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.syncSupplierNow = async (req, res) => {
  try {
    const result = await supplierSyncService.syncSupplier(req.params.supplierId, req.user?._id || null);
    return res.status(result.success ? 200 : 400).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.reindexAllToMeilisearch = async (req, res) => {
  try {
    const index = await initMeilisearchIndex();
    if (!index) {
      return res.status(503).json({
        success: false,
        message: 'Meilisearch engine is currently unreachable on port 7700.',
      });
    }

    await index.deleteAllDocuments();
    const allProducts = await Product.find({ isActive: true });
    let indexedCount = 0;
    const batchSize = 100;

    for (let i = 0; i < allProducts.length; i += batchSize) {
      const batch = allProducts.slice(i, i + batchSize);
      const r = await meilisearchService.indexProducts(batch, { waitForCompletion: true });
      indexedCount += r.indexed || 0;
    }

    const stats = await index.getStats();
    return res.status(200).json({
      success: true,
      message: `Successfully reindexed ${indexedCount} products into Meilisearch.`,
      totalMongoProducts: allProducts.length,
      meilisearchDocuments: stats.numberOfDocuments,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ======================= 6. FLIPKART AFFILIATE PRODUCT FEED API =======================

exports.verifyFlipkartCredentials = async (req, res) => {
  try {
    const result = await flipkartAffiliateService.verifyCredentials();
    return res.status(result.valid ? 200 : 400).json({
      success: result.valid,
      ...result,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getFlipkartCategories = async (req, res) => {
  try {
    const result = await flipkartAffiliateService.fetchCategoryListing();
    return res.status(result.success ? 200 : 400).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.importFlipkartCategory = async (req, res) => {
  try {
    const { categoryKey } = req.params;
    const { mode = 'full', maxPages = 100 } = req.body || {};
    const result = await flipkartAffiliateService.importCategoryFeed(categoryKey, {
      mode,
      maxPages: Number(maxPages) || 100,
      userId: req.user?._id || null,
    });
    return res.status(result.success ? 200 : 400).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.runFlipkartDeltaSync = async (req, res) => {
  try {
    const { categories = [] } = req.body || {};
    const result = await flipkartAffiliateService.runDeltaSync({
      categories,
      userId: req.user?._id || null,
    });
    return res.status(result.success ? 200 : 400).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
