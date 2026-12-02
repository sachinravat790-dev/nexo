const mongoose = require('mongoose');

const sellerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Seller display name is required'],
      trim: true,
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    businessName: {
      type: String,
      default: '',
    },
    gstin: {
      type: String,
      default: '',
    },
    rating: {
      type: Number,
      default: null,
      min: 0,
      max: 5,
    },
    totalRatings: {
      type: Number,
      default: 0,
    },
    city: {
      type: String,
      default: '',
    },
    state: {
      type: String,
      default: '',
    },
    returnPolicyDays: {
      type: Number,
      default: 7,
    },
    warrantySupport: {
      type: String,
      default: 'Brand Warranty Applicable',
    },
    supportEmail: {
      type: String,
      default: '',
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Seller', sellerSchema);
