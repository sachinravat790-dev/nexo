const express = require('express');
const router = express.Router();
const { getProducts, getProductById, createProduct } = require('../controllers/productController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

// Public Routes (Koi bhi browse kar sakta hai)
router.get('/', getProducts);
router.get('/:id', getProductById);

// Admin / Seller Route (Product create karna)
router.post('/', protect, authorizeRoles('admin', 'seller'), createProduct);

module.exports = router;