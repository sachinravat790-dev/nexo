const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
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
    },
    // Search Tags (Flipkart-style related keywords for smart search)
    tags: [
      {
        type: String,
        lowercase: true,
      },
    ],
    // Pricing
    originalPrice: {
      type: Number, // MRP (Jo kata hua dikhega: e.g. ₹2,999)
      required: true,
    },
    price: {
      type: Number, // Normal Customer Price: e.g. ₹1,499
      required: true,
    },
    studentPrice: {
      type: Number, // Exclusive Verified Student Price: e.g. ₹1,199
      required: true,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: false,
    },
    categoryName: {
      type: String,
      default: 'General',
    },
    categorySlug: {
      type: String,
      default: 'general',
    },
    subcategory: {
      type: String,
      default: '',
    },
    modelName: {
      type: String,
      default: '',
    },
    color: {
      type: String,
      default: '',
    },
    specifications: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    image: {
      type: String,
      default: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&q=80',
    },
    images: [
      {
        type: String,
      },
    ],
    stock: {
      type: Number,
      default: 10,
    },
    inStock: {
      type: Boolean,
      default: true,
    },
    rating: {
      type: Number,
      default: 4.5,
    },
    numReviews: {
      type: Number,
      default: 0,
    },
    isStudentDeal: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Fast text search index on title, description, brand, categoryName & tags for fallback
productSchema.index({
  title: 'text',
  description: 'text',
  brand: 'text',
  categoryName: 'text',
  modelName: 'text',
  tags: 'text',
});

// ⚡ Automatically sync all product changes to Meilisearch in real time
productSchema.post('save', function (doc) {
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
