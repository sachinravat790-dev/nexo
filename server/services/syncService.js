const meilisearchService = require('./meilisearchService');

class SyncService {
  constructor() {
    this.retryQueue = [];
    this.isProcessing = false;
  }

  /**
   * Sync a single product (create or update) with retry logic
   */
  async syncProduct(productDoc, attempt = 1) {
    if (!productDoc) return;
    try {
      await meilisearchService.indexProducts([productDoc]);
      // Remove from retry queue if it was there
      const id = (productDoc._id || productDoc.id || '').toString();
      this.retryQueue = this.retryQueue.filter((item) => item.id !== id);
    } catch (err) {
      console.warn(`⚠️ [SyncService] Sync attempt ${attempt} failed for product ${productDoc._id}:`, err.message);
      if (attempt < 3) {
        setTimeout(() => {
          this.syncProduct(productDoc, attempt + 1);
        }, 1500 * attempt);
      } else {
        // Enqueue into outbox retry queue
        const id = (productDoc._id || productDoc.id || '').toString();
        this.retryQueue.push({ id, doc: productDoc, type: 'upsert', failedAt: Date.now() });
      }
    }
  }

  /**
   * Sync product deletion with retry logic
   */
  async syncProductDelete(productId, attempt = 1) {
    if (!productId) return;
    try {
      await meilisearchService.deleteProduct(productId);
      const id = productId.toString();
      this.retryQueue = this.retryQueue.filter((item) => item.id !== id);
    } catch (err) {
      console.warn(`⚠️ [SyncService] Delete sync attempt ${attempt} failed for ${productId}:`, err.message);
      if (attempt < 3) {
        setTimeout(() => {
          this.syncProductDelete(productId, attempt + 1);
        }, 1500 * attempt);
      } else {
        this.retryQueue.push({ id: productId.toString(), type: 'delete', failedAt: Date.now() });
      }
    }
  }

  /**
   * Batch sync products
   */
  async syncBatch(products) {
    if (!products || products.length === 0) return;
    try {
      await meilisearchService.indexProducts(products);
      console.log(`✅ [SyncService] Batch synced ${products.length} products into Meilisearch.`);
    } catch (err) {
      console.error('❌ [SyncService] Batch sync failed:', err.message);
      throw err;
    }
  }

  /**
   * Process retry outbox queue
   */
  async processOutboxQueue() {
    if (this.isProcessing || this.retryQueue.length === 0) return;
    this.isProcessing = true;
    try {
      const itemsToRetry = [...this.retryQueue];
      for (const item of itemsToRetry) {
        if (item.type === 'upsert') {
          await meilisearchService.indexProducts([item.doc]);
        } else if (item.type === 'delete') {
          await meilisearchService.deleteProduct(item.id);
        }
        this.retryQueue = this.retryQueue.filter((q) => q.id !== item.id);
      }
    } catch (err) {
      console.warn('⚠️ [SyncService] Outbox processing error:', err.message);
    } finally {
      this.isProcessing = false;
    }
  }
}

const syncService = new SyncService();

// Run periodic background outbox retry every 30 seconds
setInterval(() => {
  syncService.processOutboxQueue();
}, 30000);

module.exports = syncService;
