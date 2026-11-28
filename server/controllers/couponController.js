const Coupon = require('../models/Coupon');

// 🏷️ Flipkart Style Student Exclusive & Safe Welcome Coupons
// (Company Loss Protection: Har coupon par Min Order Value aur Max Cap laga hai)
const MASTER_COUPONS = [
  {
    code: 'STUDENT10',
    description: 'Extra 10% instant discount for college students (Max ₹1,500)',
    discountType: 'percentage',
    discountValue: 10,
    minOrderValue: 499, // ₹499 se kam par coupon nahi lagega
    maxDiscount: 1500,  // Kisi bhi haal mein ₹1,500 se zyada discount nahi milega
    isStudentOnly: true,
    isActive: true,
  },
  {
    code: 'STUDENT500',
    description: 'Flat ₹500 discount on orders above ₹1,999 for verified students',
    discountType: 'flat',
    discountValue: 500,
    minOrderValue: 1999, // Sirf ₹1,999+ ke cart par hi lagega
    isStudentOnly: true,
    isActive: true,
  },
  {
    code: 'NEXO100',
    description: 'Welcome Gift: Flat ₹100 off on your first order above ₹499',
    discountType: 'flat',
    discountValue: 100,
    minOrderValue: 499, // ₹499 se kam par nahi chalega
    isStudentOnly: false,
    isActive: true,
  },
  {
    code: 'CAMPUSBOOST',
    description: 'Festive Mega Deal: Flat ₹1,000 off on college essentials above ₹9,999',
    discountType: 'flat',
    discountValue: 1000,
    minOrderValue: 9999, // Sirf high-value items/laptops par chalega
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
  } catch (err) {
    // Fallback silent
  }
};

// @desc    Apply and Validate a Coupon Code (with Profit Safety Locks)
// @route   POST /api/coupons/apply
exports.applyCoupon = async (req, res) => {
  try {
    const { code, cartTotal } = req.body;

    if (!code) {
      return res.status(400).json({ success: false, message: 'Please provide a coupon code' });
    }

    if (!cartTotal || cartTotal <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid cart total amount' });
    }

    const cleanCode = code.trim().toUpperCase();

    // 1. Pehle MongoDB me dhundho, agar DB offline ho toh MASTER_COUPONS se lo
    let coupon = null;
    try {
      coupon = await Coupon.findOne({ code: cleanCode, isActive: true });
    } catch (e) {
      // DB offline - fallback to master list
    }

    if (!coupon) {
      coupon = MASTER_COUPONS.find((c) => c.code === cleanCode && c.isActive);
    }

    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: 'Invalid coupon code. Try STUDENT10 or NEXO100!',
      });
    }

    // 2. Expiry check
    if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'This coupon has expired.',
      });
    }

    // 3. Minimum Cart Value Check (Loss Protection Rule 1)
    if (cartTotal < coupon.minOrderValue) {
      return res.status(400).json({
        success: false,
        message: `This coupon requires a minimum cart value of ₹${coupon.minOrderValue.toLocaleString(
          'en-IN'
        )}. Add more items to avail!`,
      });
    }

    // 4. Calculate discount amount with Max Cap (Loss Protection Rule 2)
    let discountAmount = 0;
    if (coupon.discountType === 'flat') {
      discountAmount = Math.min(coupon.discountValue, cartTotal);
    } else if (coupon.discountType === 'percentage') {
      discountAmount = Math.round((cartTotal * coupon.discountValue) / 100);
      // Agar discount max limit se zyada ban raha ho toh max limit par rok do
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
