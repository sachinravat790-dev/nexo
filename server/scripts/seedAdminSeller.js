const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const User = require('../models/User');
const Seller = require('../models/Seller');
const Product = require('../models/Product');

async function seedAdminSeller() {
  if (!process.env.MONGO_URI) {
    console.error('MONGO_URI missing in environment');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);

  // 1. Ensure primary Official Seller Store exists
  let officialSeller = await Seller.findOne({ code: 'NEXO_VERIFIED_RETAIL' });
  if (!officialSeller) {
    officialSeller = await Seller.create({
      name: 'NEXO Verified Retail',
      code: 'NEXO_VERIFIED_RETAIL',
      businessName: 'NEXO Retail Pvt. Ltd.',
      rating: 4.8,
      totalRatings: 1240,
      city: 'Indore',
      state: 'Madhya Pradesh',
      returnPolicyDays: 7,
      warrantySupport: '1 Year Brand Authorized Warranty',
      supportEmail: 'admin@nexo.com',
      isVerified: true,
      isActive: true,
    });
  }

  // 2. Link any unlinked products to NEXO Verified Retail
  const linkedRes = await Product.updateMany(
    { $or: [{ sellerId: null }, { sellerId: { $exists: false } }] },
    { $set: { sellerId: officialSeller._id, sellerName: officialSeller.name } }
  );

  // 3. Seed or update Official Admin/Seller Account (admin@nexo.com / Admin@123)
  const adminEmail = 'admin@nexo.com';
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash('Admin@123', salt);

  const adminUser = await User.findOneAndUpdate(
    { email: adminEmail },
    {
      $set: {
        name: 'NEXO Official Admin',
        email: adminEmail,
        password: hashedPassword,
        role: 'admin',
        sellerId: officialSeller._id,
        sellerBusinessName: officialSeller.name,
      },
    },
    { upsert: true, new: true }
  );

  // Also ensure legacy admin@nexo.in works if used
  const legacyAdminHashed = await bcrypt.hash('admin123', salt);
  await User.findOneAndUpdate(
    { email: 'admin@nexo.in' },
    {
      $set: {
        name: 'NEXO Super Admin',
        email: 'admin@nexo.in',
        password: legacyAdminHashed,
        role: 'admin',
        sellerId: officialSeller._id,
        sellerBusinessName: officialSeller.name,
      },
    },
    { upsert: true, new: true }
  );

  const totalOwned = await Product.countDocuments({ sellerId: officialSeller._id });

  console.log('✅ Official Seller Store:', officialSeller.name, officialSeller._id.toString());
  console.log('✅ Official Admin Account:', adminUser.email, '| role:', adminUser.role);
  console.log('✅ Linked unlinked products:', linkedRes.modifiedCount, '| Total owned products:', totalOwned);

  await mongoose.disconnect();
}

seedAdminSeller()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Seed failed:', err);
    process.exit(1);
  });
