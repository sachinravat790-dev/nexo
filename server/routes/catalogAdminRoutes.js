const express = require('express');
const multer = require('multer');
const router = express.Router();
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const uploadDisk = require('../middleware/uploadMiddleware');
const catalogAdmin = require('../controllers/catalogAdminController');

// Memory upload for bulk CSV / Excel / JSON catalog imports (up to 25MB for 10,000+ rows)
const uploadMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

// Public / Shared Category Tree endpoint
router.get('/categories', catalogAdmin.getCategoriesTree);

// Admin Category Management (Admin Only)
router.post('/categories', protect, authorizeRoles('admin'), catalogAdmin.createCategory);
router.delete('/categories/:id', protect, authorizeRoles('admin'), catalogAdmin.deleteCategory);

// Admin Products, Variants, Price History & Images (Admin Only)
router.get('/products', protect, authorizeRoles('admin'), catalogAdmin.getAdminProducts);
router.put('/products/:id', protect, authorizeRoles('admin'), catalogAdmin.updateProduct);
router.delete('/products/:id', protect, authorizeRoles('admin'), catalogAdmin.deleteProduct);
router.post('/products/:productId/variants', protect, authorizeRoles('admin'), catalogAdmin.addOrUpdateVariant);
router.get('/products/:productId/price-history', protect, authorizeRoles('admin'), catalogAdmin.getPriceHistory);
router.post('/upload-images', protect, authorizeRoles('admin', 'seller'), uploadDisk.array('images', 8), catalogAdmin.uploadProductImages);

// Bulk Import & Export (Admin Only)
router.post('/import', protect, authorizeRoles('admin'), uploadMemory.single('file'), catalogAdmin.bulkImportCatalog);
router.get('/imports', protect, authorizeRoles('admin'), catalogAdmin.getImportJobs);
router.get('/imports/:jobId', protect, authorizeRoles('admin'), catalogAdmin.getImportJobById);
router.post('/imports/:jobId/retry', protect, authorizeRoles('admin'), catalogAdmin.retryImportJob);
router.get('/export', protect, authorizeRoles('admin'), catalogAdmin.exportCatalog);

// Suppliers, Overview & Full Reindex (Admin Only)
router.get('/overview', protect, authorizeRoles('admin'), catalogAdmin.getCatalogOverview);
router.post('/suppliers', protect, authorizeRoles('admin'), catalogAdmin.createSupplier);
router.post('/suppliers/:supplierId/sync', protect, authorizeRoles('admin'), catalogAdmin.syncSupplierNow);
router.post('/reindex', protect, authorizeRoles('admin'), catalogAdmin.reindexAllToMeilisearch);

// Flipkart Affiliate Product Feed API (Admin Only)
router.get('/flipkart/verify', protect, authorizeRoles('admin'), catalogAdmin.verifyFlipkartCredentials);
router.get('/flipkart/categories', protect, authorizeRoles('admin'), catalogAdmin.getFlipkartCategories);
router.post('/flipkart/import/:categoryKey', protect, authorizeRoles('admin'), catalogAdmin.importFlipkartCategory);
router.post('/flipkart/delta-sync', protect, authorizeRoles('admin'), catalogAdmin.runFlipkartDeltaSync);

module.exports = router;
