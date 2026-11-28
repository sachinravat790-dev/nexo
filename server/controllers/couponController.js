const Coupon = require('../models/Coupon');

// 🏷️ Flipkart Style Standard Coupons
const MASTER_COUPONS = [
  {
    code: 'STUDENT10',
    description: 'Extra 10% instant discount for college students (Max ₹1,500)',
    discountType: 'percentage',
    discountValue: 10,
    minOrderValue: 499,
    maxDiscount: 1500,
    isStudentOnly: true,
    isActive: true,
  },
  {
    code: 'STUDENT500',
    description: 'Flat ₹500 discount on orders above ₹1,999 for verified students',
    discountType: 'flat',
    discountValue: 500,
    minOrderValue: 1999,
    isStudentOnly: true,
    isActive: true,
  },
  {
    code: 'NEXO100',
    description: 'Welcome Gift: Flat ₹100 off on your first order above ₹499',
    discountType: 'flat',
    discountValue: 100,
    minOrderValue: 499,
    isStudentOnly: false,
    isActive: true,
  },
  {
    code: 'CAMPUSBOOST',
    description: 'Festive Mega Deal: Flat ₹1,000 off on college essentials above ₹9,999',
    discountType: 'flat',
    discountValue: 1000,
    minOrderValue: 9999,
    isStudentOnly: true,
    isActive: true,
  },
];

// Helper: Auto-seed if coupons collection is empty in MongoDB
const ensureCouponsSeeded = async () => {
  try {
    const count = await Coupon.countDocuments();
    if (count === 0) {
      await Coupon.insertMany(MASTER_COUPONS);
      console.log('✅ Auto-seeded initial discount coupons into database');
    }
  } catch (err) {}
};

// @desc    Apply and Validate a Coupon Code OR Official Student ID Voucher
// @route   POST /api/coupons/apply
exports.applyCoupon = async (req, res) => {
  try {
    const { code, cartTotal } = req.body;

    if (!code) {
      return res.status(400).json({ success: false, message: 'Please provide a coupon code or Student ID voucher' });
    }

    if (!cartTotal || cartTotal <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid cart total amount' });
    }

    const cleanCode = code.trim().toUpperCase();

    // 🎓 1. Check if user entered their Official Student Pass ID (e.g. NEXO-STU-2026-3716)
    if (cleanCode.startsWith('NEXO-STU-')) {
      let discountAmount = 0;
      let slabName = '';

      // Safe Price-Slab Discount Calculation:
      if (cartTotal < 499) {
        discountAmount = Math.min(50, Math.round(cartTotal * 0.1));
        slabName = 'Budget Essentials Slab (₹50 Off)';
      } else if (cartTotal <= 1499) {
        // Example: User ka ₹1,199 ka order hai -> Flat ₹150 OFF!
        discountAmount = 150;
        slabName = 'Lifestyle & Footwear Slab (Flat ₹150 Off)';
      } else if (cartTotal <= 4999) {
        discountAmount = 350;
        slabName = 'Premium Audio & Apparel Slab (Flat ₹350 Off)';
      } else if (cartTotal <= 24999) {
        discountAmount = 1000;
        slabName = 'Gadgets & Mobiles Slab (Flat ₹1,000 Off)';
      } else {
        discountAmount = 2500;
        slabName = 'Laptops & Computers Slab (Flat ₹2,500 Off)';
      }

      // Max Cap Protection: discount cart value ke 30% se upar nahi jayega
      discountAmount = Math.min(discountAmount, Math.round(cartTotal * 0.3));
      const finalAmount = Math.max(0, cartTotal - discountAmount);

      return res.status(200).json({
        success: true,
        message: `🎉 Verified Student Pass '${cleanCode}' applied! You saved ₹${discountAmount.toLocaleString('en-IN')} extra.`,
        coupon: {
          code: cleanCode,
          description: `Verified Student Pass - ${slabName}`,
          discountType: 'student_pass',
          discountValue: discountAmount,
          discountAmount,
          finalAmount,
        },
      });
    }

    // 2. Standard Discount Coupons (STUDENT10, STUDENT500, NEXO100, CAMPUSBOOST)
    let coupon = null;
    try {
      coupon = await Coupon.findOne({ code: cleanCode, isActive: true });
    } catch (e) {}

    if (!coupon) {
      coupon = MASTER_COUPONS.find((c) => c.code === cleanCode && c.isActive);
    }

    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: 'Invalid coupon code. Try your Student ID (NEXO-STU-...) or coupon STUDENT10!',
      });
    }

    // Expiry check
    if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'This coupon has expired.',
      });
    }

    // Minimum Cart Value Check (Loss Protection)
    if (cartTotal < coupon.minOrderValue) {
      return res.status(400).json({
        success: false,
        message: `This coupon requires a minimum cart value of ₹${coupon.minOrderValue.toLocaleString(
          'en-IN'
        )}. Add more items to avail!`,
      });
    }

    // Calculate discount amount with Max Cap
    let discountAmount = 0;
    if (coupon.discountType === 'flat') {
      discountAmount = Math.min(coupon.discountValue, cartTotal);
    } else if (coupon.discountType === 'percentage') {
      discountAmount = Math.round((cartTotal * coupon.discountValue) / 100);
      if (coupon.maxDiscount && discountAmount > coupon.maxDiscount) {
        discountAmount = coupon.maxDiscount;
      }
    }

    const finalAmount = Math.max(0, cartTotal - discountAmount);

    res.status(200).json({
      success: true,
      message: `🎉 Coupon '${coupon.code}' applied! You saved ₹${discountAmount.toLocaleString(
        'en-IN'
      )} extra.`,
      coupon: {
        code: coupon.code,
        description: coupon.description,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        discountAmount,
        finalAmount,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to apply coupon', error: error.message });
  }
};

// @desc    Get All Active Public Coupons
// @route   GET /api/coupons
exports.getAllCoupons = async (req, res) => {
  try {
    let coupons = [];
    try {
      coupons = await Coupon.find({ isActive: true }).select(
        'code description discountType discountValue minOrderValue isStudentOnly expiresAt'
      );
    } catch (e) {}

    if (!coupons || coupons.length === 0) {
      coupons = MASTER_COUPONS;
    }

    res.status(200).json({ success: true, count: coupons.length, coupons });
  } catch (error) {
    res.status(200).json({ success: true, count: MASTER_COUPONS.length, coupons: MASTER_COUPONS });
  }
};