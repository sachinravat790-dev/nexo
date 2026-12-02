const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    sku: {
      type: String,
      trim: true,
      uppercase: true,
      unique: true,
      sparse: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Product title is required'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Product description is required'],
    },
    brand: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    brandId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Brand',
      default: null,
    },
    modelNumber: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    modelName: {
      type: String,
      default: '',
      trim: true,
    },
    // Search Tags (related keywords for smart search)
    tags: [
      {
        type: String,
        lowercase: true,
        trim: true,
      },
    ],
    // Accurate Pricing (MRP + Selling Price)
    originalPrice: {
      type: Number, // Verified MRP
      required: [true, 'MRP (originalPrice) is required'],
      min: [0, 'MRP cannot be negative'],
    },
    price: {
      type: Number, // Verified Selling Price
      required: [true, 'Selling price is required'],
      min: [0, 'Selling price cannot be negative'],
    },
    studentPrice: {
      type: Number, // Optional Student Club Price (defaults to selling price)
      default: null,
      min: [0, 'Student price cannot be negative'],
    },
    discountPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    priceStatus: {
      type: String,
      enum: ['verified', 'outdated', 'unavailable'],
      default: 'verified',
      index: true,
    },
    lastPriceUpdatedAt: {
      type: Date,
      default: Date.now,
    },
    // Dynamic Hierarchical Category & Subcategory
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: false,
      index: true,
    },
    categoryName: {
      type: String,
      default: 'Other Products',
      trim: true,
      index: true,
    },
    categorySlug: {
      type: String,
      default: 'other-products',
      lowercase: true,
      index: true,
    },
    subcategoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
    },
    subcategory: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    categoryPath: {
      type: String,
      default: '',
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
    specifications: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    // Real Media Only (No randomized fallback)
    image: {
      type: String,
      default: '',
    },
    images: [
      {
        type: String,
      },
    ],
    // Verified Inventory
    stock: {
      type: Number,
      default: 0,
      min: 0,
    },
    inStock: {
      type: Boolean,
      default: false,
      index: true,
    },
    verifiedStock: {
      type: Boolean,
      default: false,
    },
    // Embedded summary of variants + relational ProductVariant documents
    hasVariants: {
      type: Boolean,
      default: false,
    },
    availableColors: [{ type: String }],
    availableSizes: [{ type: String }],
    // Ratings (only populated from verified sources, null/0 if unrated)
    rating: {
      type: Number,
      default: null,
      min: 0,
      max: 5,
    },
    numReviews: {
      type: Number,
      default: 0,
      min: 0,
    },
    // Seller, Warranty, Delivery & Source Attribution
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Seller',
      default: null,
    },
    sellerName: {
      type: String,
      default: 'NEXO Verified Retail',
    },
    warrantyInfo: {
      type: String,
      default: '',
    },
    deliveryInfo: {
      type: String,
      default: '',
    },
    supplierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      default: null,
    },
    sourceProvider: {
      type: String,
      default: 'manual_admin',
      index: true,
    },
    sourceExternalId: {
      type: String,
      default: '',
      index: true,
    },
    flipkartProductId: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
      index: true,
    },
    affiliateUrl: {
      type: String,
      default: '',
      trim: true,
    },
    isStudentDeal: {
      type: Boolean,
      default: false,
    },
    // Search Indexing Integrity Gate
    isSearchable: {
      type: Boolean,
      default: false,
      index: true,
    },
    searchIndexedAt: {
      type: Date,
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

// Compute verified discount & stock status cleanly before save
productSchema.pre('save', function () {
  if (this.studentPrice == null) {
    this.studentPrice = this.price;
  }
  if (this.originalPrice > 0 && this.price > 0 && this.originalPrice > this.price) {
    this.discountPercent = Math.round(((this.originalPrice - this.price) / this.originalPrice) * 100);
  } else {
    this.discountPercent = 0;
  }
  this.inStock = this.stock > 0;
  if (!this.image && Array.isArray(this.images) && this.images.length > 0) {
    this.image = this.images[0];
  }
  if (this.image && (!Array.isArray(this.images) || this.images.length === 0)) {
    this.images = [this.image];
  }
  if (!this.modelName && this.modelNumber) {
    this.modelName = this.modelNumber;
  }
  if (!this.modelNumber && this.modelName) {
    this.modelNumber = this.modelName;
  }
});

// Text & Compound Indexes
productSchema.index({
  title: 'text',
  description: 'text',
  brand: 'text',
  categoryName: 'text',
  subcategory: 'text',
  modelNumber: 'text',
  modelName: 'text',
  sku: 'text',
  tags: 'text',
});
productSchema.index({ categorySlug: 1, price: 1, inStock: 1 });
productSchema.index({ sourceProvider: 1, sourceExternalId: 1 });

// ⚡ Automatically sync all product changes to Meilisearch in real time
productSchema.post('save', function (doc) {
  if (doc?.$locals?.skipAutoSync) return;
  try {
    const syncService = require('../services/syncService');
    syncService.syncProduct(doc);
  } catch (e) {}
});

productSchema.post('findOneAndUpdate', function (doc) {
  if (doc) {
    try {
      const syncService = require('../services/syncService');
      syncService.syncProduct(doc);
    } catch (e) {}
  }
});

productSchema.post('insertMany', function (docs) {
  if (docs && docs.length > 0) {
    try {
      const syncService = require('../services/syncService');
      syncService.syncBatch(docs);
    } catch (e) {}
  }
});

productSchema.post('findOneAndDelete', function (doc) {
  if (doc) {
    try {
      const syncService = require('../services/syncService');
      syncService.syncProductDelete(doc._id);
    } catch (e) {}
  }
});

productSchema.post('deleteOne', { document: true, query: false }, function () {
  try {
    const syncService = require('../services/syncService');
    syncService.syncProductDelete(this._id);
  } catch (e) {}
});

module.exports = mongoose.model('Product', productSchema);
