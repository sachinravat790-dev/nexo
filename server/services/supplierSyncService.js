const Supplier = require('../models/Supplier');
const importService = require('./importService');
const flipkartAffiliateService = require('./flipkartAffiliateService');

class SupplierSyncService {
  /**
   * Synchronize a single configured, authorized supplier feed.
   * Never scrapes websites or uses unconfigured/fabricated credentials.
   */
  async syncSupplier(supplierId, userId = null) {
    const supplier = await Supplier.findById(supplierId);
    if (!supplier) {
      throw new Error('Supplier record not found');
    }

    if (supplier.code === 'FLIPKART_AFFILIATE_API') {
      const verify = await flipkartAffiliateService.verifyCredentials();
      if (!verify.valid) {
        return {
          success: false,
          status: verify.status,
          missingEnvVars: verify.missingEnvVars || ['FLIPKART_AFFILIATE_ID', 'FLIPKART_AFFILIATE_TOKEN'],
          message: verify.message,
          supplier: await Supplier.findById(supplierId),
        };
      }
      return flipkartAffiliateService.runDeltaSync({ userId });
    }

    if (supplier.providerType === 'manual_import') {
      return {
        success: true,
        status: 'ready',
        message: 'Manual CSV/Excel/JSON import pipeline does not require scheduled API polling.',
        supplier,
      };
    }

    // Check required environment credentials
    const missingEnv = (supplier.requiredEnvVars || []).filter((k) => !process.env[k]);
    if (!supplier.authConfigured || missingEnv.length > 0) {
      supplier.authConfigured = false;
      supplier.lastSyncStatus = 'missing_credentials';
      supplier.lastSyncMessage = `Missing authorized API credentials: ${missingEnv.join(', ')}`;
      await supplier.save();
      return {
        success: false,
        status: 'missing_credentials',
        missingEnvVars: missingEnv,
        message: supplier.lastSyncMessage,
        supplier,
      };
    }

    if (!supplier.apiEndpoint) {
      supplier.lastSyncStatus = 'failed';
      supplier.lastSyncMessage = 'Authorized supplier API endpoint URL is not configured.';
      await supplier.save();
      return {
        success: false,
        status: 'failed',
        message: supplier.lastSyncMessage,
        supplier,
      };
    }

    try {
      const headers = { Accept: 'application/json' };
      if (supplier.code === 'AUTHORIZED_DISTRIBUTOR_FEED' && process.env.DISTRIBUTOR_API_KEY) {
        headers.Authorization = `Bearer ${process.env.DISTRIBUTOR_API_KEY}`;
      } else if (supplier.code === 'FLIPKART_AFFILIATE_API') {
        headers['Fk-Affiliate-Id'] = process.env.FLIPKART_AFFILIATE_ID;
        headers['Fk-Affiliate-Token'] = process.env.FLIPKART_AFFILIATE_TOKEN;
      }

      const response = await fetch(supplier.apiEndpoint, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(20000),
      });

      if (!response.ok) {
        throw new Error(`Supplier API returned HTTP ${response.status} (${response.statusText})`);
      }

      const contentType = response.headers.get('content-type') || '';
      const rawBuffer = Buffer.from(await response.arrayBuffer());
      const ext = contentType.includes('csv') || supplier.feedFormat === 'csv' ? 'csv' : 'json';

      const { rows } = importService.parseFileBuffer(rawBuffer, `feed.${ext}`);
      const mappedRows = rows.map((row) => this.applyFieldMapping(row, supplier.fieldMapping));

      const job = await importService.createAndStartImportJob({
        rows: mappedRows,
        filename: `${supplier.code}_sync.${ext}`,
        fileType: 'supplier_sync',
        duplicateMode: 'update',
        supplierId: supplier._id,
        userId,
        sourceOverride: supplier.code.toLowerCase(),
      });

      supplier.lastSyncAt = new Date();
      supplier.lastSyncStatus = job.failedCount > 0 ? 'partial' : 'success';
      supplier.lastSyncedCount = (job.successCount || 0) + (job.updatedCount || 0);
      supplier.lastSyncMessage = `Synced ${supplier.lastSyncedCount} products (Indexed: ${job.indexedCount || 0}, Failed: ${job.failedCount || 0}).`;
      await supplier.save();

      return {
        success: true,
        status: supplier.lastSyncStatus,
        job,
        supplier,
      };
    } catch (err) {
      supplier.lastSyncAt = new Date();
      supplier.lastSyncStatus = 'failed';
      supplier.lastSyncMessage = err.message;
      await supplier.save();

      return {
        success: false,
        status: 'failed',
        message: err.message,
        supplier,
      };
    }
  }

  /**
   * Apply optional supplier fieldMapping dictionary onto raw feed rows
   */
  applyFieldMapping(row, mapping) {
    if (!mapping || typeof mapping !== 'object' || Object.keys(mapping).length === 0) {
      return row;
    }
    const normalized = { ...row };
    for (const [targetField, sourceField] of Object.entries(mapping)) {
      if (row[sourceField] !== undefined) {
        normalized[targetField] = row[sourceField];
      }
    }
    return normalized;
  }

  /**
   * Sync all enabled & authorized suppliers
   */
  async syncAllAuthorized(userId = null) {
    const suppliers = await Supplier.find({ syncEnabled: true, authConfigured: true });
    const results = [];
    for (const sup of suppliers) {
      if (sup.providerType === 'manual_import') continue;
      const res = await this.syncSupplier(sup._id, userId);
      results.push(res);
    }
    return results;
  }
}

module.exports = new SupplierSyncService();
