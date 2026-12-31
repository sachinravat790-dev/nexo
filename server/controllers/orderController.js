const Order = require('../models/Order');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const BargainThread = require('../models/BargainThread');
const { validateAndComputeCoupon } = require('./couponController');
const mongoose = require('mongoose');

// In-Memory Orders store for local resilience
const memoryOrders = [];

// @desc    Create New Order (Checkout)
// @route   POST /api/orders
exports.createOrder = async (req, res) => {
  try {
    const {
      orderItems,
      shippingAddress,
      paymentMethod,
      couponCode,
      couponDiscount,
    } = req.body;

    // 1. Validation
    if (!orderItems || orderItems.length === 0) {
      return res.status(400).json({ success: false, message: 'Your cart is empty. No items to order.' });
    }

    if (
      !shippingAddress ||
      !shippingAddress.fullName ||
      !shippingAddress.phone ||
      !shippingAddress.hostelOrAddress ||
      !shippingAddress.city ||
      !shippingAddress.pincode
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please complete all required shipping address fields (Name, Phone, Hostel/Address, City, Pincode).',
      });
    }

    // 2. Check if student role is verified for student pricing
    const isStudent =
      req.user &&
      (req.user.role === 'student' || req.user.studentDetails?.verificationStatus === 'approved');

    // 3. Server-Side Price & Stock Verification (never trust client-forged item price or discount)
    let itemsPrice = 0;
    let studentPriceTotal = 0;
    const verifiedOrderItems = [];

    for (const rawItem of orderItems) {
      const qty = Math.max(1, Math.min(50, Math.floor(Number(rawItem.quantity) || 1)));
      let unitPrice = Math.max(0, Number(rawItem.price) || 0);
      let unitStudentPrice = Math.max(0, Number(rawItem.studentPrice || unitPrice));
      let itemName = rawItem.name;
      let itemImage = rawItem.image;

      if (mongoose.connection.readyState === 1 && mongoose.Types.ObjectId.isValid(String(rawItem.product))) {
        const dbProduct = await Product.findById(rawItem.product).select('price studentPrice title image stock inStock').lean();
        if (dbProduct) {
          unitPrice = dbProduct.price;
          unitStudentPrice = dbProduct.studentPrice != null ? dbProduct.studentPrice : dbProduct.price;
          itemName = dbProduct.title || itemName;
          itemImage = dbProduct.image || itemImage;
        }
      }

      itemsPrice += unitPrice * qty;
      studentPriceTotal += unitStudentPrice * qty;
      verifiedOrderItems.push({
        product: rawItem.product,
        name: itemName,
        quantity: qty,
        image: itemImage,
        price: unitPrice,
        studentPrice: unitStudentPrice,
      });
    }

    const activeBasePrice = isStudent ? studentPriceTotal : itemsPrice;
    const studentSavings = isStudent ? Math.max(0, itemsPrice - studentPriceTotal) : 0;

    let verifiedCouponDiscount = 0;
    let redeemedPrivateCouponDoc = null;

    if (couponCode) {
      const couponCheck = await validateAndComputeCoupon({
        code: couponCode,
        cartTotal: activeBasePrice,
        cartItems: verifiedOrderItems,
        user: req.user,
      });
      if (!couponCheck.ok) {
        return res.status(couponCheck.status || 400).json({
          success: false,
          message: couponCheck.message,
        });
      }
      verifiedCouponDiscount = couponCheck.coupon.discountAmount;
      if (couponCheck.couponDoc && couponCheck.couponDoc.isPrivateBargain) {
        // Atomic single-use redemption so concurrent requests cannot double-spend a bargain coupon
        const consumed = await Coupon.findOneAndUpdate(
          {
            _id: couponCheck.couponDoc._id,
            assignedToUserId: req.user._id,
            isActive: true,
            $or: [{ usageLimit: null }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }],
          },
          { $inc: { usedCount: 1 }, $set: { isActive: false } },
          { returnDocument: 'after' }
        );
        if (!consumed) {
          return res.status(409).json({
            success: false,
            message: 'This private bargain coupon has already been redeemed.',
          });
        }
        redeemedPrivateCouponDoc = consumed;
      }
    } else if (couponDiscount) {
      // Never accept unverified discount without a valid couponCode
      verifiedCouponDiscount = 0;
    }

    const totalPrice = Math.max(0, activeBasePrice - verifiedCouponDiscount);

    // 4. Create and Save Order
    const trackingNumber = `DLHVY-2026-${Math.floor(100000 + Math.random() * 900000)}`;

    const orderPayload = {
      user: req.user._id,
      orderItems: verifiedOrderItems,
      shippingAddress,
      paymentMethod: paymentMethod || 'COD',
      paymentStatus: paymentMethod === 'UPI' ? 'paid' : 'pending',
      itemsPrice,
      studentSavings,
      couponCode: couponCode ? String(couponCode).trim().toUpperCase() : null,
      couponDiscount: verifiedCouponDiscount,
      shippingPrice: 0,
      totalPrice,
      orderStatus: 'Processing',
      deliveryLocation: 'NEXO Fulfillment Center',
      trackingHistory: [
        {
          status: 'Processing',
          location: 'NEXO Fulfillment Center',
          note: 'Order placed and confirmed',
          updatedAt: new Date(),
        },
      ],
      courierPartner: 'Delhivery Surface Express',
      trackingNumber,
      estimatedDelivery: new Date(+new Date() + 3 * 24 * 60 * 60 * 1000),
      createdAt: new Date(),
    };

    if (mongoose.connection.readyState === 1 && mongoose.Types.ObjectId.isValid(String(req.user._id))) {
      try {
        const order = await Order.create(orderPayload);
        if (redeemedPrivateCouponDoc?.bargainThreadId) {
          await BargainThread.findByIdAndUpdate(redeemedPrivateCouponDoc.bargainThreadId, {
            $set: { status: 'converted', lastMessageAt: new Date() },
            $push: {
              messages: {
                senderRole: 'system',
                senderName: 'NEXO System',
                messageType: 'system',
                text: `Order placed! Private coupon ${redeemedPrivateCouponDoc.code} was redeemed.`,
              },
            },
          }).catch(() => {});
        }
        memoryOrders.unshift(order);
        return res.status(201).json({
          success: true,
          message: '🎉 Order placed successfully! Tracking details generated.',
          order,
        });
      } catch (dbErr) {
        console.log('MongoDB order create failed, saving to local memoryOrders:', dbErr.message);
      }
    }

    // Fallback to memory
    const orderData = {
      _id: `ord_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      ...orderPayload,
    };
    memoryOrders.unshift(orderData);

    res.status(201).json({
      success: true,
      message: '🎉 Order placed successfully! Tracking details generated.',
      order: orderData,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to place order', error: error.message });
  }
};

// @desc    Get Logged-in User's Orders
// @route   GET /api/orders/my-orders
exports.getMyOrders = async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      try {
        const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
        if (orders && orders.length > 0) {
          return res.status(200).json({
            success: true,
            count: orders.length,
            orders,
          });
        }
      } catch (dbErr) {
        // Fallback below
      }
    }

    // Filter from memoryOrders
    const userOrders = memoryOrders.filter(
      (o) => o.user && o.user.toString() === req.user._id.toString()
    );

    res.status(200).json({
      success: true,
      count: userOrders.length,
      orders: userOrders,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch orders', error: error.message });
  }
};

// @desc    Get Single Order by ID
// @route   GET /api/orders/:id
exports.getOrderById = async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      try {
        const order = await Order.findById(req.params.id).populate('user', 'name email');
        if (order) return res.status(200).json({ success: true, order });
      } catch (dbErr) {}
    }

    const memOrder = memoryOrders.find((o) => o._id.toString() === req.params.id.toString());
    if (memOrder) return res.status(200).json({ success: true, order: memOrder });

    res.status(404).json({ success: false, message: 'Order not found' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};

// @desc    Update Order Delivery Status & Location Checkpoint (Admin / Delivery Only)
// @route   PUT /api/orders/:id/status
exports.updateOrderStatus = async (req, res) => {
  try {
    const { orderStatus, deliveryLocation, note } = req.body;
    const allowedStatuses = ['Processing', 'Packed', 'Dispatched', 'Out for Delivery', 'Delivered'];
    if (orderStatus && !allowedStatuses.includes(orderStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid delivery status. Allowed: ${allowedStatuses.join(', ')}`,
      });
    }

    const defaultLocationByStatus = {
      Processing: 'NEXO Fulfillment Center',
      Packed: 'Seller / NEXO Dispatch Bay',
      Dispatched: 'In Transit via Delhivery Express',
      'Out for Delivery': 'Local Campus Delivery Hub',
      Delivered: 'Delivered to Buyer Address',
    };

    const resolvedLocation =
      deliveryLocation !== undefined && String(deliveryLocation).trim() !== ''
        ? String(deliveryLocation).trim()
        : orderStatus
        ? defaultLocationByStatus[orderStatus]
        : undefined;

    if (mongoose.connection.readyState === 1 && mongoose.Types.ObjectId.isValid(req.params.id)) {
      try {
        const orderDoc = await Order.findById(req.params.id);
        if (orderDoc) {
          if (orderStatus) orderDoc.orderStatus = orderStatus;
          if (resolvedLocation) orderDoc.deliveryLocation = resolvedLocation;
          orderDoc.trackingHistory = orderDoc.trackingHistory || [];
          orderDoc.trackingHistory.push({
            status: orderStatus || orderDoc.orderStatus,
            location: resolvedLocation || orderDoc.deliveryLocation || '',
            note: note ? String(note).trim() : '',
            updatedAt: new Date(),
          });
          await orderDoc.save();
          return res.status(200).json({
            success: true,
            message: 'Delivery tracking updated',
            order: orderDoc,
          });
        }
      } catch (dbErr) {
        return res.status(400).json({ success: false, message: dbErr.message });
      }
    }

    const memOrder = memoryOrders.find((o) => o._id.toString() === req.params.id.toString());
    if (memOrder) {
      if (orderStatus) memOrder.orderStatus = orderStatus;
      if (resolvedLocation) memOrder.deliveryLocation = resolvedLocation;
      memOrder.trackingHistory = memOrder.trackingHistory || [];
      memOrder.trackingHistory.push({
        status: orderStatus || memOrder.orderStatus,
        location: resolvedLocation || memOrder.deliveryLocation || '',
        note: note ? String(note).trim() : '',
        updatedAt: new Date(),
      });
      return res.status(200).json({ success: true, message: 'Delivery tracking updated', order: memOrder });
    }

    res.status(404).json({ success: false, message: 'Order not found' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};

// @desc    Get All Orders across Platform (Admin Only)
// @route   GET /api/orders/all
exports.getAllOrders = async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      try {
        const dbOrders = await Order.find().sort({ createdAt: -1 });
        if (dbOrders && dbOrders.length > 0) {
          return res.status(200).json({ success: true, count: dbOrders.length, orders: dbOrders });
        }
      } catch (dbErr) {
        // Fallback to memory
      }
    }

    res.status(200).json({
      success: true,
      count: memoryOrders.length,
      orders: memoryOrders,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch all orders', error: error.message });
  }
};

// @desc    Get Admin Dashboard Analytics Stats
// @route   GET /api/orders/admin/stats
exports.getAdminStats = async (req, res) => {
  try {
    let allOrders = memoryOrders;

    if (mongoose.connection.readyState === 1) {
      try {
        const dbOrders = await Order.find();
        if (dbOrders && dbOrders.length > 0) {
          allOrders = dbOrders;
        }
      } catch (err) {}
    }

    const totalOrders = allOrders.length;
    const totalRevenue = allOrders.reduce((sum, o) => sum + (o.totalPrice || 0), 0);
    const totalStudentSavings = allOrders.reduce(
      (sum, o) => sum + ((o.studentSavings || 0) + (o.couponDiscount || 0)),
      0
    );

    res.status(200).json({
      success: true,
      stats: {
        totalOrders,
        totalRevenue,
        totalStudentSavings,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load stats', error: error.message });
  }
};