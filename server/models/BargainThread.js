const mongoose = require('mongoose');

const bargainMessageSchema = new mongoose.Schema(
  {
    senderRole: {
      type: String,
      enum: ['buyer', 'seller', 'system'],
      required: true,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    senderName: {
      type: String,
      default: '',
    },
    messageType: {
      type: String,
      enum: ['text', 'offer', 'coupon', 'system'],
      default: 'text',
    },
    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 600,
    },
    offerAmount: {
      type: Number,
      default: null,
    },
    couponCode: {
      type: String,
      default: null,
    },
    discountAmount: {
      type: Number,
      default: null,
    },
    couponExpiresAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

const bargainThreadSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    productTitle: {
      type: String,
      required: true,
    },
    productImage: {
      type: String,
      default: '',
    },
    productPrice: {
      type: Number,
      required: true,
    },
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Seller',
      required: true,
      index: true,
    },
    sellerName: {
      type: String,
      default: 'NEXO Verified Retail',
    },
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    buyerName: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['open', 'coupon_issued', 'converted', 'rejected', 'closed'],
      default: 'open',
      index: true,
    },
    requestedPrice: {
      type: Number,
      default: null,
    },
    issuedCouponCode: {
      type: String,
      default: null,
    },
    issuedCouponId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Coupon',
      default: null,
    },
    offeredDiscountAmount: {
      type: Number,
      default: 0,
    },
    messages: [bargainMessageSchema],
    lastMessageAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true }
);

bargainThreadSchema.index({ buyerId: 1, productId: 1 }, { unique: true });

module.exports = mongoose.model('BargainThread', bargainThreadSchema);
