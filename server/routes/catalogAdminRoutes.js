const express = require('express');
const multer = require('multer');
const router = express.Router();
const { optionalAuth } = require('../middleware/optionalAuth');
const uploadDisk = require('../middleware/uploadMiddleware');
const catalogAdmin = require('../controllers/catalogAdminController');

// Memory upload for bulk CSV / Excel / JSON catalog imports (up to 25MB for 10,000+ rows)
const uploadMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

// Public / Shared Category Tree endpoint
router.get('/categories', catalogAdmin.getCategoriesTree);

// Admin Category Management
router.post('/categories', optionalAuth, catalogAdmin.createCategory);
router.delete('/categories/:id', optionalAuth, catalogAdmin.deleteCategory);

// Admin Products, Variants, Price History & Images
router.get('/products', optionalAuth, catalogAdmin.getAdminProducts);
router.put('/products/:id', optionalAuth, catalogAdmin.updateProduct);
router.delete('/products/:id', optionalAuth, catalogAdmin.deleteProduct);
router.post('/products/:productId/variants', optionalAuth, catalogAdmin.addOrUpdateVariant);
router.get('/products/:productId/price-history', optionalAuth, catalogAdmin.getPriceHistory);
router.post('/upload-images', optionalAuth, uploadDisk.array('images', 8), catalogAdmin.uploadProductImages);

// Bulk Import & Export (10,000+ batch processing)
router.post('/import', optionalAuth, uploadMemory.single('file'), catalogAdmin.bulkImportCatalog);
router.get('/imports', optionalAuth, catalogAdmin.getImportJobs);
router.get('/imports/:jobId', optionalAuth, catalogAdmin.getImportJobById);
router.post('/imports/:jobId/retry', optionalAuth, catalogAdmin.retryImportJob);
router.get('/export', optionalAuth, catalogAdmin.exportCatalog);

// Suppliers, Overview & Full Reindex
router.get('/overview', optionalAuth, catalogAdmin.getCatalogOverview);
router.post('/suppliers', optionalAuth, catalogAdmin.createSupplier);
router.post('/suppliers/:supplierId/sync', optionalAuth, catalogAdmin.syncSupplierNow);
router.post('/reindex', optionalAuth, catalogAdmin.reindexAllToMeilisearch);

// Flipkart Affiliate Product Feed API
router.get('/flipkart/verify', optionalAuth, catalogAdmin.verifyFlipkartCredentials);
router.get('/flipkart/categories', optionalAuth, catalogAdmin.getFlipkartCategories);
router.post('/flipkart/import/:categoryKey', optionalAuth, catalogAdmin.importFlipkartCategory);
router.post('/flipkart/delta-sync', optionalAuth, catalogAdmin.runFlipkartDeltaSync);

module.exports = router;
