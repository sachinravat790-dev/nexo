const express = require('express');
const router = express.Router();
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const {
  createOrder,
  getMyOrders,
  getOrderById,
  updateOrderStatus,
  getAllOrders,
  getAdminStats,
} = require('../controllers/orderController');

// 1. User Order Actions
router.post('/', protect, createOrder);
router.get('/my-orders', protect, getMyOrders);

// 2. Admin & Delivery Logistics Controls (Seller cannot alter courier delivery status)
router.get('/all', protect, authorizeRoles('admin'), getAllOrders);
router.get('/admin/stats', protect, authorizeRoles('admin'), getAdminStats);
router.put('/:id/status', protect, authorizeRoles('admin', 'delivery'), updateOrderStatus);

// 3. Single Order by ID
router.get('/:id', protect, getOrderById);

module.exports = router;