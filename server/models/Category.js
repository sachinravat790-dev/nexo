const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    icon: {
      type: String,
      default: 'Package',
    },
    image: {
      type: String,
      default: '',
    },
    // Hierarchical nesting: null for root categories, ObjectId for subcategories
    parentCategory: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
      index: true,
    },
    ancestors: [
      {
        _id: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
        name: String,
        slug: String,
      },
    ],
    level: {
      type: Number,
      default: 0, // 0 = root department, 1 = subcategory, 2+ = nested subcategory
      index: true,
    },
    path: {
      type: String,
      default: '',
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

categorySchema.index({ name: 1, parentCategory: 1 }, { unique: true });

module.exports = mongoose.model('Category', categorySchema);
