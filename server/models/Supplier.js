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
  },
  { timestamps: true }
);

module.exports = mongoose.model('Supplier', supplierSchema);
