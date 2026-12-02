const mongoose = require('mongoose');

const importJobSchema = new mongoose.Schema(
  {
    jobId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    filename: {
      type: String,
      required: true,
    },
    fileType: {
      type: String,
      enum: ['csv', 'xlsx', 'xls', 'json', 'supplier_sync'],
      required: true,
    },
    supplierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      default: null,
    },
    status: {
      type: String,
      enum: ['queued', 'processing', 'completed', 'partial', 'failed'],
      default: 'queued',
      index: true,
    },
    totalRows: { type: Number, default: 0 },
    processedRows: { type: Number, default: 0 },
    successCount: { type: Number, default: 0 },
    updatedCount: { type: Number, default: 0 },
    duplicateCount: { type: Number, default: 0 },
    failedCount: { type: Number, default: 0 },
    indexedCount: { type: Number, default: 0 },
    duplicateSkus: [{ type: String }],
    failedRecords: [
      {
        rowNumber: Number,
        sku: String,
        title: String,
        error: String,
        rawRow: mongoose.Schema.Types.Mixed,
      },
    ],
    errorMessage: {
      type: String,
      default: '',
    },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ImportJob', importJobSchema);
