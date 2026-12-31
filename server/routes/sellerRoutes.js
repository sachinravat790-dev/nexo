const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const sellerController = require('../controllers/sellerController');

router.get('/overview', protect, sellerController.getSellerOverview);
router.get('/products', protect, sellerController.getSellerProducts);
router.post('/products', protect, sellerController.createSellerProduct);
router.put('/products/:id', protect, sellerController.updateSellerProduct);
router.delete('/products/:id', protect, sellerController.deleteSellerProduct);
router.get('/orders', protect, sellerController.getSellerOrders);

module.exports = router;
