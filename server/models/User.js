const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please enter your name'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Please enter your email'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Please enter your password'],
      minlength: [6, 'Password must be at least 6 characters'],
    },
    role: {
      type: String,
      enum: ['customer', 'student', 'seller', 'admin', 'delivery'],
      default: 'customer',
    },
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Seller',
      default: null,
    },
    sellerBusinessName: {
      type: String,
      trim: true,
      default: '',
    },
    // Student Verification Specific Fields
    studentDetails: {
      collegeName: { type: String, default: null },
      documentUrl: { type: String, default: null },
      studentIdCode: { type: String, default: null }, // e.g. NEXO-STU-8492
      verificationStatus: {
        type: String,
        enum: ['none', 'pending', 'approved', 'rejected'],
        default: 'none',
      },
      verifiedAt: { type: Date, default: null },
    },
    // User search history
    recentSearches: [
      {
        type: String,
        trim: true,
      },
    ],
  },
  {
    timestamps: true, // Automatically adds createdAt and updatedAt
  }
);

module.exports = mongoose.model('User', userSchema);