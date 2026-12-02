const mongoose = require('mongoose');

const supplierSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Supplier name is required'],
      trim: true,
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    providerType: {
      type: String,
      enum: ['official_brand', 'distributor', 'affiliate', 'seller_feed', 'manual_import'],
      required: true,
    },
    description: {
      type: String,
      default: '',
    },
    apiEndpoint: {
      type: String,
      default: '',
    },
    feedFormat: {
      type: String,
      enum: ['json', 'csv', 'xlsx', 'api'],
      default: 'json',
    },
    authType: {
      type: String,
      enum: ['none', 'api_key', 'bearer', 'oauth2', 'hmac'],
      default: 'api_key',
    },
    requiredEnvVars: [
      {
        type: String,
      },
    ],
    authConfigured: {
      type: Boolean,
      default: false,
    },
    syncEnabled: {
      type: Boolean,
      default: false,
    },
    syncIntervalMinutes: {
      type: Number,
      default: 360,
    },
    lastSyncAt: {
      type: Date,
      default: null,
    },
    lastSyncStatus: {
      type: String,
      enum: ['never', 'success', 'partial', 'failed', 'missing_credentials'],
      default: 'never',
    },
    lastSyncMessage: {
      type: String,
      default: '',
    },
    lastSyncedCount: {
      type: Number,
      default: 0,
    },
    fieldMapping: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    // Per-category feed tracking (for Flipkart get/deltaGet URLs & validTill expiry)
    categoryFeedStates: [
      {
        categoryKey: { type: String },
        categoryName: { type: String },
        variantVersion: { type: String, default: 'v1.1.0' },
        getUrl: { type: String, default: '' },
        deltaGetUrl: { type: String, default: '' },
        validTill: { type: Date, default: null },
        lastFullSyncAt: { type: Date, default: null },
        lastDeltaSyncAt: { type: Date, default: null },
        lastImportedCount: { type: Number, default: 0 },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Supplier', supplierSchema);
