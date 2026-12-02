const mongoose = require('mongoose');

const productVariantSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    sku: {
      type: String,
      required: [true, 'Variant SKU is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    title: {
      type: String,
      default: '',
      trim: true,
    },
    color: {
      type: String,
      default: '',
      trim: true,
    },
    size: {
      type: String,
      default: '',
      trim: true,
    },
    storage: {
      type: String,
      default: '',
      trim: true,
    },
    ram: {
      type: String,
      default: '',
      trim: true,
    },
    attributes: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    mrp: {
      type: Number,
      required: true,
      min: 0,
    },
    sellingPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    studentPrice: {
      type: Number,
      default: null,
      min: 0,
    },
    discountPercent: {
      type: Number,
      default: 0,
    },
    stock: {
      type: Number,
      default: 0,
      min: 0,
    },
    inStock: {
      type: Boolean,
      default: false,
    },
    images: [{ type: String }],
    isDefault: {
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

productVariantSchema.pre('save', function () {
  if (this.studentPrice == null) {
    this.studentPrice = this.sellingPrice;
  }
  if (this.mrp > 0 && this.sellingPrice > 0 && this.mrp > this.sellingPrice) {
    this.discountPercent = Math.round(((this.mrp - this.sellingPrice) / this.mrp) * 100);
  } else {
    this.discountPercent = 0;
  }
  this.inStock = this.stock > 0;
});

module.exports = mongoose.model('ProductVariant', productVariantSchema);
