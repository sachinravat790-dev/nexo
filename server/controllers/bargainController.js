const crypto = require('crypto');
const mongoose = require('mongoose');
const BargainThread = require('../models/BargainThread');
const Product = require('../models/Product');
const Seller = require('../models/Seller');
const Coupon = require('../models/Coupon');

async function resolveSellerForAuthUser(user) {
  if (!user) return null;
  if (user.sellerId) {
    const seller = await Seller.findById(user.sellerId).lean();
    if (seller) return seller;
  }
  if (user.role === 'admin') {
    const official = await Seller.findOne({ code: 'NEXO_VERIFIED_RETAIL' }).lean();
    if (official) return official;
  }
  return null;
}

async function resolveProductSeller(product) {
  if (product.sellerId) {
    const found = await Seller.findById(product.sellerId).lean();
    if (found) return found;
  }
  const official = await Seller.findOne({ code: 'NEXO_VERIFIED_RETAIL' }).lean();
  return official;
}

function canAccessThread(user, thread, userSeller) {
  if (!user || !thread) return { allowed: false, roleInThread: null };
  if (thread.buyerId.toString() === user._id.toString()) {
    return { allowed: true, roleInThread: 'buyer' };
  }
  if (user.role === 'admin') {
    // Admin can act as store manager for NEXO_VERIFIED_RETAIL or oversee platform seller threads if owned
    if (
      (userSeller && thread.sellerId.toString() === userSeller._id.toString()) ||
      user.role === 'admin'
    ) {
      return { allowed: true, roleInThread: 'seller' };
    }
  }
  if (user.role === 'seller' && userSeller && thread.sellerId.toString() === userSeller._id.toString()) {
    return { allowed: true, roleInThread: 'seller' };
  }
  return { allowed: false, roleInThread: null };
}

function sanitizeThreadForViewer(threadObj, activeCouponDoc) {
  return {
    _id: threadObj._id,
    productId: threadObj.productId,
    productTitle: threadObj.productTitle,
    productImage: threadObj.productImage,
    productPrice: threadObj.productPrice,
    sellerName: threadObj.sellerName,
    buyerName: threadObj.buyerName,
    status: threadObj.status,
    requestedPrice: threadObj.requestedPrice,
    issuedCouponCode: threadObj.issuedCouponCode,
    offeredDiscountAmount: threadObj.offeredDiscountAmount,
    couponStatus: activeCouponDoc
      ? {
          code: activeCouponDoc.code,
          isActive: activeCouponDoc.isActive,
          usedCount: activeCouponDoc.usedCount,
          usageLimit: activeCouponDoc.usageLimit,
          expiresAt: activeCouponDoc.expiresAt,
          discountAmount: threadObj.offeredDiscountAmount,
        }
      : null,
    messages: (threadObj.messages || []).map((m) => ({
      _id: m._id,
      senderRole: m.senderRole,
      senderName: m.senderName,
      messageType: m.messageType,
      text: m.text,
      offerAmount: m.offerAmount,
      couponCode: m.couponCode,
      discountAmount: m.discountAmount,
      couponExpiresAt: m.couponExpiresAt,
      createdAt: m.createdAt,
    })),
    lastMessageAt: threadObj.lastMessageAt,
    createdAt: threadObj.createdAt,
  };
}

// @desc    Buyer starts or fetches an existing bargain chat thread for a product
// @route   POST /api/bargain/threads
exports.startOrGetThread = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Please sign in to bargain with the seller.' });
    }
    if (req.user.role === 'seller') {
      return res.status(403).json({
        success: false,
        message: 'Switch to a Buyer account to negotiate discounts on products.',
      });
    }

    const { productId, message, requestedPrice } = req.body;
    if (!productId || !mongoose.Types.ObjectId.isValid(String(productId))) {
      return res.status(400).json({ success: false, message: 'Valid productId is required.' });
    }

    const product = await Product.findById(productId).lean();
    if (!product || product.isActive === false) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    if (!product.inStock || product.stock <= 0) {
      return res.status(400).json({ success: false, message: 'Cannot bargain on out-of-stock products.' });
    }

    const seller = await resolveProductSeller(product);
    if (!seller) {
      return res.status(400).json({ success: false, message: 'Seller storefront unavailable for negotiation.' });
    }

    // Prevent seller from bargaining with own store
    if (req.user.sellerId && req.user.sellerId.toString() === seller._id.toString()) {
      return res.status(403).json({ success: false, message: 'You cannot bargain on your own store product.' });
    }

    let parsedOffer = null;
    if (requestedPrice !== undefined && requestedPrice !== null && requestedPrice !== '') {
      parsedOffer = Number(requestedPrice);
      if (!Number.isFinite(parsedOffer) || parsedOffer <= 0 || parsedOffer >= product.price) {
        return res.status(400).json({
          success: false,
          message: `Offer price must be greater than ₹0 and lower than ₹${product.price.toLocaleString('en-IN')}.`,
        });
      }
    }

    let thread = await BargainThread.findOne({
      buyerId: req.user._id,
      productId: product._id,
    });

    const cleanMessage = message ? String(message).trim().slice(0, 600) : '';

    if (!thread) {
      const initialMessages = [];
      if (cleanMessage || parsedOffer) {
        initialMessages.push({
          senderRole: 'buyer',
          senderId: req.user._id,
          senderName: req.user.name,
          messageType: parsedOffer ? 'offer' : 'text',
          text:
            cleanMessage ||
            `Hi, I would like to buy "${product.title}" at ₹${parsedOffer.toLocaleString('en-IN')}. Can you share a discount coupon?`,
          offerAmount: parsedOffer,
        });
      }

      thread = await BargainThread.create({
        productId: product._id,
        productTitle: product.title,
        productImage: product.image || product.images?.[0] || '',
        productPrice: product.price,
        sellerId: seller._id,
        sellerName: seller.name || product.sellerName || 'NEXO Verified Retail',
        buyerId: req.user._id,
        buyerName: req.user.name,
        status: 'open',
        requestedPrice: parsedOffer,
        messages: initialMessages,
        lastMessageAt: new Date(),
      });
    } else if (cleanMessage || parsedOffer) {
      thread.productPrice = product.price;
      if (parsedOffer) thread.requestedPrice = parsedOffer;
      if (thread.status === 'rejected' || thread.status === 'closed') {
        thread.status = 'open';
      }
      thread.messages.push({
        senderRole: 'buyer',
        senderId: req.user._id,
        senderName: req.user.name,
        messageType: parsedOffer ? 'offer' : 'text',
        text:
          cleanMessage ||
          `Updated offer: Could you do ₹${parsedOffer.toLocaleString('en-IN')} for this product?`,
        offerAmount: parsedOffer,
      });
      thread.lastMessageAt = new Date();
      await thread.save();
    }

    const couponDoc = thread.issuedCouponId ? await Coupon.findById(thread.issuedCouponId).lean() : null;

    return res.status(200).json({
      success: true,
      thread: sanitizeThreadForViewer(thread.toObject(), couponDoc),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Buyer gets all their bargain threads
// @route   GET /api/bargain/threads/my
exports.getMyBargainThreads = async (req, res) => {
  try {
    const threads = await BargainThread.find({ buyerId: req.user._id })
      .sort({ lastMessageAt: -1 })
      .limit(50)
      .lean();

    const couponIds = threads.map((t) => t.issuedCouponId).filter(Boolean);
    const coupons = couponIds.length > 0 ? await Coupon.find({ _id: { $in: couponIds } }).lean() : [];
    const couponMap = new Map(coupons.map((c) => [c._id.toString(), c]));

    return res.status(200).json({
      success: true,
      threads: threads.map((t) =>
        sanitizeThreadForViewer(t, t.issuedCouponId ? couponMap.get(t.issuedCouponId.toString()) : null)
      ),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Seller / Admin gets incoming buyer bargain threads for their store
// @route   GET /api/bargain/threads/seller
exports.getSellerBargainThreads = async (req, res) => {
  try {
    if (!req.user || (req.user.role !== 'seller' && req.user.role !== 'admin')) {
      return res.status(403).json({ success: false, message: 'Seller or Admin access required.' });
    }

    const seller = await resolveSellerForAuthUser(req.user);
    const filter =
      req.user.role === 'admin'
        ? {}
        : { sellerId: seller?._id || new mongoose.Types.ObjectId() };

    const threads = await BargainThread.find(filter).sort({ lastMessageAt: -1 }).limit(100).lean();

    const couponIds = threads.map((t) => t.issuedCouponId).filter(Boolean);
    const coupons = couponIds.length > 0 ? await Coupon.find({ _id: { $in: couponIds } }).lean() : [];
    const couponMap = new Map(coupons.map((c) => [c._id.toString(), c]));

    return res.status(200).json({
      success: true,
      threads: threads.map((t) =>
        sanitizeThreadForViewer(t, t.issuedCouponId ? couponMap.get(t.issuedCouponId.toString()) : null)
      ),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Get a single bargain thread (strictly Buyer or owning Seller/Admin)
// @route   GET /api/bargain/threads/:id
exports.getThreadById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid conversation ID.' });
    }

    const thread = await BargainThread.findById(id).lean();
    if (!thread) {
      return res.status(404).json({ success: false, message: 'Bargain conversation not found.' });
    }

    const userSeller = await resolveSellerForAuthUser(req.user);
    const { allowed } = canAccessThread(req.user, thread, userSeller);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Access denied to this conversation.' });
    }

    const couponDoc = thread.issuedCouponId ? await Coupon.findById(thread.issuedCouponId).lean() : null;
    return res.status(200).json({
      success: true,
      thread: sanitizeThreadForViewer(thread, couponDoc),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Send a chat message or buyer offer inside a bargain thread
// @route   POST /api/bargain/threads/:id/messages
exports.sendMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { text, offerAmount } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid conversation ID.' });
    }

    const thread = await BargainThread.findById(id);
    if (!thread) {
      return res.status(404).json({ success: false, message: 'Bargain conversation not found.' });
    }

    const userSeller = await resolveSellerForAuthUser(req.user);
    const { allowed, roleInThread } = canAccessThread(req.user, thread, userSeller);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Access denied: not a participant.' });
    }

    const cleanText = text ? String(text).trim().slice(0, 600) : '';
    let parsedOffer = null;

    if (offerAmount !== undefined && offerAmount !== null && offerAmount !== '') {
      if (roleInThread !== 'buyer') {
        return res.status(400).json({
          success: false,
          message: 'Sellers should issue a coupon directly instead of sending a buyer offer.',
        });
      }
      parsedOffer = Number(offerAmount);
      if (!Number.isFinite(parsedOffer) || parsedOffer <= 0 || parsedOffer >= thread.productPrice) {
        return res.status(400).json({
          success: false,
          message: `Offer must be between ₹1 and ₹${(thread.productPrice - 1).toLocaleString('en-IN')}.`,
        });
      }
      thread.requestedPrice = parsedOffer;
    }

    if (!cleanText && !parsedOffer) {
      return res.status(400).json({ success: false, message: 'Message text or offer price is required.' });
    }

    if (roleInThread === 'buyer' && (thread.status === 'rejected' || thread.status === 'closed')) {
      thread.status = 'open';
    }

    const senderDisplayName =
      roleInThread === 'seller' ? thread.sellerName : thread.buyerName;

    thread.messages.push({
      senderRole: roleInThread,
      senderId: req.user._id,
      senderName: senderDisplayName,
      messageType: parsedOffer ? 'offer' : 'text',
      text:
        cleanText ||
        `Offer: Can you offer ₹${parsedOffer.toLocaleString('en-IN')} for ${thread.productTitle}?`,
      offerAmount: parsedOffer,
    });
    thread.lastMessageAt = new Date();
    await thread.save();

    const couponDoc = thread.issuedCouponId ? await Coupon.findById(thread.issuedCouponId).lean() : null;
    return res.status(200).json({
      success: true,
      thread: sanitizeThreadForViewer(thread.toObject(), couponDoc),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Seller generates a private, buyer-locked, product-locked single-use coupon
// @route   POST /api/bargain/threads/:id/coupon
exports.generateBargainCoupon = async (req, res) => {
  try {
    if (!req.user || (req.user.role !== 'seller' && req.user.role !== 'admin')) {
      return res.status(403).json({ success: false, message: 'Only Sellers can generate bargain coupons.' });
    }

    const { id } = req.params;
    const { discountType = 'flat', discountValue, expiryHours = 24, message } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid conversation ID.' });
    }

    const thread = await BargainThread.findById(id);
    if (!thread) {
      return res.status(404).json({ success: false, message: 'Bargain conversation not found.' });
    }

    const userSeller = await resolveSellerForAuthUser(req.user);
    const { allowed, roleInThread } = canAccessThread(req.user, thread, userSeller);
    if (!allowed || roleInThread !== 'seller') {
      return res.status(403).json({ success: false, message: 'Only the product seller can issue this coupon.' });
    }

    const product = await Product.findById(thread.productId).lean();
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product no longer exists.' });
    }

    const numericValue = Number(discountValue);
    if (!Number.isFinite(numericValue) || numericValue <= 0) {
      return res.status(400).json({ success: false, message: 'Enter a valid positive discount amount.' });
    }

    const cleanType = discountType === 'percentage' ? 'percentage' : 'flat';
    let resolvedDiscountAmount =
      cleanType === 'percentage'
        ? Math.round((product.price * numericValue) / 100)
        : Math.round(numericValue);

    const maxAllowedDiscount = Math.max(1, Math.floor(product.price * 0.7));
    if (cleanType === 'percentage' && numericValue > 70) {
      return res.status(400).json({
        success: false,
        message: 'Bargain percentage discount cannot exceed 70% of selling price.',
      });
    }
    if (resolvedDiscountAmount <= 0 || resolvedDiscountAmount > maxAllowedDiscount) {
      return res.status(400).json({
        success: false,
        message: `Discount must be between ₹1 and ₹${maxAllowedDiscount.toLocaleString('en-IN')} (70% max safety limit on ₹${product.price.toLocaleString('en-IN')}).`,
      });
    }

    // Deactivate any previous unused private bargain coupon for this thread so buyer cannot stack codes
    await Coupon.updateMany(
      { bargainThreadId: thread._id, isActive: true, usedCount: 0 },
      { $set: { isActive: false } }
    );

    const safeHours = Math.min(168, Math.max(1, Number(expiryHours) || 24));
    const expiresAt = new Date(Date.now() + safeHours * 60 * 60 * 1000);
    const randomSuffix = crypto.randomBytes(4).toString('hex').toUpperCase();
    const couponCode = `NEXO-BG-${randomSuffix}`;

    const newCoupon = await Coupon.create({
      code: couponCode,
      description: `Private Bargain Deal by ${thread.sellerName} on ${product.title}`,
      discountType: cleanType,
      discountValue: numericValue,
      minOrderValue: 0,
      maxDiscount: resolvedDiscountAmount,
      isStudentOnly: false,
      isPrivateBargain: true,
      assignedToUserId: thread.buyerId,
      sellerId: thread.sellerId,
      applicableProductId: product._id,
      bargainThreadId: thread._id,
      usageLimit: 1,
      usedCount: 0,
      isActive: true,
      expiresAt,
    });

    const finalOfferPrice = Math.max(1, product.price - resolvedDiscountAmount);
    const sellerNote = message
      ? String(message).trim().slice(0, 400)
      : `Special bargain coupon generated! Save ₹${resolvedDiscountAmount.toLocaleString('en-IN')} and buy "${product.title}" for ₹${finalOfferPrice.toLocaleString('en-IN')}. Valid for ${safeHours} hours.`;

    thread.status = 'coupon_issued';
    thread.issuedCouponCode = couponCode;
    thread.issuedCouponId = newCoupon._id;
    thread.offeredDiscountAmount = resolvedDiscountAmount;
    thread.messages.push({
      senderRole: 'seller',
      senderId: req.user._id,
      senderName: thread.sellerName,
      messageType: 'coupon',
      text: sellerNote,
      couponCode,
      discountAmount: resolvedDiscountAmount,
      couponExpiresAt: expiresAt,
    });
    thread.lastMessageAt = new Date();
    await thread.save();

    return res.status(201).json({
      success: true,
      message: `Private coupon ${couponCode} issued exclusively for ${thread.buyerName}.`,
      coupon: newCoupon,
      thread: sanitizeThreadForViewer(thread.toObject(), newCoupon),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Seller politely rejects / declines bargain offer
// @route   PUT /api/bargain/threads/:id/reject
exports.rejectBargain = async (req, res) => {
  try {
    if (!req.user || (req.user.role !== 'seller' && req.user.role !== 'admin')) {
      return res.status(403).json({ success: false, message: 'Seller or Admin access required.' });
    }

    const { id } = req.params;
    const { reason } = req.body;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid conversation ID.' });
    }

    const thread = await BargainThread.findById(id);
    if (!thread) {
      return res.status(404).json({ success: false, message: 'Bargain conversation not found.' });
    }

    const userSeller = await resolveSellerForAuthUser(req.user);
    const { allowed, roleInThread } = canAccessThread(req.user, thread, userSeller);
    if (!allowed || roleInThread !== 'seller') {
      return res.status(403).json({ success: false, message: 'Only the product seller can decline this bargain.' });
    }

    thread.status = 'rejected';
    thread.messages.push({
      senderRole: 'seller',
      senderId: req.user._id,
      senderName: thread.sellerName,
      messageType: 'system',
      text:
        (reason && String(reason).trim().slice(0, 400)) ||
        'Sorry, we cannot lower the price further on this item right now. You can still send a new offer!',
    });
    thread.lastMessageAt = new Date();
    await thread.save();

    const couponDoc = thread.issuedCouponId ? await Coupon.findById(thread.issuedCouponId).lean() : null;
    return res.status(200).json({
      success: true,
      thread: sanitizeThreadForViewer(thread.toObject(), couponDoc),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
