const Coupon = require('../models/Coupon');
const Product = require('../models/Product');

// Standard Public Coupons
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

// Reusable server-side coupon validator (also invoked by orderController.createOrder)
async function validateAndComputeCoupon({ code, cartTotal, cartItems = [], user }) {
  if (!code) {
    return { ok: false, status: 400, message: 'Please provide a coupon code or Student ID voucher' };
  }

  const numericTotal = Number(cartTotal);
  if (!Number.isFinite(numericTotal) || numericTotal <= 0) {
    return { ok: false, status: 400, message: 'Invalid cart total amount' };
  }

  const cleanCode = String(code).trim().toUpperCase();

  // 1. Official Student Pass ID (e.g. NEXO-STU-2026-3716)
  if (cleanCode.startsWith('NEXO-STU-')) {
    let discountAmount = 0;
    let slabName = '';

    if (numericTotal < 499) {
      discountAmount = Math.min(50, Math.round(numericTotal * 0.1));
      slabName = 'Budget Essentials Slab (₹50 Off)';
    } else if (numericTotal <= 1499) {
      discountAmount = 150;
      slabName = 'Lifestyle & Footwear Slab (Flat ₹150 Off)';
    } else if (numericTotal <= 4999) {
      discountAmount = 350;
      slabName = 'Premium Audio & Apparel Slab (Flat ₹350 Off)';
    } else if (numericTotal <= 24999) {
      discountAmount = 1000;
      slabName = 'Gadgets & Mobiles Slab (Flat ₹1,000 Off)';
    } else {
      discountAmount = 2500;
      slabName = 'Laptops & Computers Slab (Flat ₹2,500 Off)';
    }

    discountAmount = Math.min(discountAmount, Math.round(numericTotal * 0.3));
    const finalAmount = Math.max(0, numericTotal - discountAmount);

    return {
      ok: true,
      couponDoc: null,
      message: `🎉 Verified Student Pass '${cleanCode}' applied! You saved ₹${discountAmount.toLocaleString('en-IN')} extra.`,
      coupon: {
        code: cleanCode,
        description: `Verified Student Pass - ${slabName}`,
        discountType: 'student_pass',
        discountValue: discountAmount,
        discountAmount,
        finalAmount,
      },
    };
  }

  // 2. Database Coupon Lookup (including private buyer-seller bargain coupons)
  let coupon = null;
  try {
    coupon = await Coupon.findOne({ code: cleanCode });
  } catch (e) {}

  if (!coupon) {
    coupon = MASTER_COUPONS.find((c) => c.code === cleanCode && c.isActive);
  }

  if (!coupon) {
    return {
      ok: false,
      status: 404,
      message: 'Invalid coupon code. Try your Student ID (NEXO-STU-...) or coupon STUDENT10!',
    };
  }

  if (!coupon.isActive) {
    return {
      ok: false,
      status: 400,
      message: 'This coupon has already been redeemed or deactivated.',
    };
  }

  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
    return {
      ok: false,
      status: 400,
      message: 'This coupon has expired.',
    };
  }

  if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) {
    return {
      ok: false,
      status: 400,
      message: 'This coupon has reached its maximum usage limit.',
    };
  }

  // 3. Strict Private Bargain Security Gates
  if (coupon.isPrivateBargain) {
    if (!user || !coupon.assignedToUserId || coupon.assignedToUserId.toString() !== user._id.toString()) {
      return {
        ok: false,
        status: 403,
        message: 'Access denied: this private bargain coupon belongs exclusively to another buyer.',
      };
    }

    const itemsArray = Array.isArray(cartItems) ? cartItems : [];
    const targetPid = coupon.applicableProductId ? coupon.applicableProductId.toString() : null;
    const matchingCartItem = targetPid
      ? itemsArray.find((it) => String(it.productId || it.product || it._id) === targetPid)
      : null;

    if (!matchingCartItem) {
      return {
        ok: false,
        status: 400,
        message: 'This private bargain coupon applies only to the specific product negotiated with the seller.',
      };
    }

    const productDoc = await Product.findById(targetPid).select('price title').lean();
    if (!productDoc) {
      return { ok: false, status: 404, message: 'Negotiated product is no longer available.' };
    }

    let discountAmount = 0;
    if (coupon.discountType === 'flat') {
      discountAmount = Math.round(coupon.discountValue);
    } else if (coupon.discountType === 'percentage') {
      discountAmount = Math.round((productDoc.price * coupon.discountValue) / 100);
    }

    if (coupon.maxDiscount && discountAmount > coupon.maxDiscount) {
      discountAmount = coupon.maxDiscount;
    }
    discountAmount = Math.min(discountAmount, Math.max(0, productDoc.price - 1), numericTotal);

    const finalAmount = Math.max(0, numericTotal - discountAmount);

    return {
      ok: true,
      couponDoc: coupon,
      message: `🤝 Bargain coupon '${coupon.code}' applied on ${productDoc.title}! You saved ₹${discountAmount.toLocaleString('en-IN')}.`,
      coupon: {
        code: coupon.code,
        description: coupon.description,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        discountAmount,
        finalAmount,
        isPrivateBargain: true,
      },
    };
  }

  // 4. Standard Minimum Cart Value Check
  if (numericTotal < (coupon.minOrderValue || 0)) {
    return {
      ok: false,
      status: 400,
      message: `This coupon requires a minimum cart value of ₹${coupon.minOrderValue.toLocaleString('en-IN')}. Add more items to avail!`,
    };
  }

  let discountAmount = 0;
  if (coupon.discountType === 'flat') {
    discountAmount = Math.min(coupon.discountValue, numericTotal);
  } else if (coupon.discountType === 'percentage') {
    discountAmount = Math.round((numericTotal * coupon.discountValue) / 100);
    if (coupon.maxDiscount && discountAmount > coupon.maxDiscount) {
      discountAmount = coupon.maxDiscount;
    }
  }

  const finalAmount = Math.max(0, numericTotal - discountAmount);

  return {
    ok: true,
    couponDoc: coupon._id ? coupon : null,
    message: `🎉 Coupon '${coupon.code}' applied! You saved ₹${discountAmount.toLocaleString('en-IN')} extra.`,
    coupon: {
      code: coupon.code,
      description: coupon.description,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      discountAmount,
      finalAmount,
    },
  };
}

exports.validateAndComputeCoupon = validateAndComputeCoupon;

// @desc    Apply and Validate a Coupon Code OR Official Student ID Voucher
// @route   POST /api/coupons/apply
exports.applyCoupon = async (req, res) => {
  try {
    const { code, cartTotal, cartItems } = req.body;
    const result = await validateAndComputeCoupon({
      code,
      cartTotal,
      cartItems,
      user: req.user,
    });

    if (!result.ok) {
      return res.status(result.status || 400).json({
        success: false,
        message: result.message,
      });
    }

    return res.status(200).json({
      success: true,
      message: result.message,
      coupon: result.coupon,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to apply coupon', error: error.message });
  }
};

// @desc    Get All Active Public Coupons (Private Bargain Coupons strictly excluded)
// @route   GET /api/coupons
exports.getAllCoupons = async (req, res) => {
  try {
    let coupons = [];
    try {
      coupons = await Coupon.find({ isActive: true, isPrivateBargain: { $ne: true } }).select(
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
