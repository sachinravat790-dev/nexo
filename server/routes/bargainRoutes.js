const express = require('express');
const router = express.Router();
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const bargainController = require('../controllers/bargainController');

router.post('/threads', protect, bargainController.startOrGetThread);
router.get('/threads/my', protect, bargainController.getMyBargainThreads);
router.get('/threads/seller', protect, authorizeRoles('seller', 'admin'), bargainController.getSellerBargainThreads);
router.get('/threads/:id', protect, bargainController.getThreadById);
router.post('/threads/:id/messages', protect, bargainController.sendMessage);
router.post('/threads/:id/coupon', protect, authorizeRoles('seller', 'admin'), bargainController.generateBargainCoupon);
router.put('/threads/:id/reject', protect, authorizeRoles('seller', 'admin'), bargainController.rejectBargain);

module.exports = router;
