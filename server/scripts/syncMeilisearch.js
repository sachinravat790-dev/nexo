/**
 * Meilisearch Batch Reindex & MongoDB Sync Script
 * Usage: node server/scripts/syncMeilisearch.js
 */
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '../.env') });

const { initMeilisearchIndex, formatProductForIndex } = require('../config/meilisearch');
const meilisearchService = require('../services/meilisearchService');
const Product = require('../models/Product');
const Category = require('../models/Category');

// Load master catalog products from productController
const { MASTER_PRODUCTS } = require('../controllers/productController');

async function runReindex() {
  console.log('🚀 Starting NEXO MongoDB ➔ Meilisearch Reindexing Job...\n');

  // 1. Connect MongoDB
  if (!process.env.MONGO_URI) {
    console.error('❌ MONGO_URI missing in .env');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log('✅ MongoDB connected successfully.');

  // 2. Initialize Meilisearch Index with Flipkart Settings
  console.log('⚙️ Initializing Meilisearch index & settings...');
  const index = await initMeilisearchIndex();
  if (!index) {
    console.error('❌ Could not initialize Meilisearch index. Make sure Meilisearch is running on port 7700.');
    process.exit(1);
  }

  // 3. Upsert Master Catalog into MongoDB so MongoDB remains primary source of truth
  console.log(`📦 Upserting ${MASTER_PRODUCTS.length} Master Products into MongoDB...`);
  
  // Cache categories in MongoDB
  const categoryMap = new Map();
  const existingCats = await Category.find({});
  existingCats.forEach((c) => categoryMap.set(c.name.toLowerCase(), c._id));

  for (const master of MASTER_PRODUCTS) {
    let catId = categoryMap.get((master.categoryName || '').toLowerCase());
    if (!catId && master.categoryName) {
      const createdCat = await Category.findOneAndUpdate(
        { name: master.categoryName },
        {
          name: master.categoryName,
          slug: master.categorySlug || master.categoryName.toLowerCase().replace(/[^a-z0-9]/g, '-'),
          image: master.image,
        },
        { upsert: true, new: true }
      );
      catId = createdCat._id;
      categoryMap.set(master.categoryName.toLowerCase(), catId);
    }

    await Product.findOneAndUpdate(
      { title: master.title },
      {
        title: master.title,
        description: master.description,
        brand: master.brand || '',
        category: catId,
        categoryName: master.categoryName || 'General',
        categorySlug: master.categorySlug || 'general',
        tags: master.tags || [],
        originalPrice: master.originalPrice,
        price: master.price,
        studentPrice: master.studentPrice,
        image: master.image,
        images: master.images && master.images.length > 0 ? master.images : [master.image],
        stock: master.stock || 15,
        inStock: (master.stock || 15) > 0,
        rating: master.rating || 4.5,
        numReviews: master.numReviews || 120,
        isStudentDeal: master.isStudentDeal !== false,
        specifications: master.specifications || {},
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }

  // 4. Fetch all products from MongoDB
  const allDbProducts = await Product.find({}).populate('category');
  console.log(`📊 Found total ${allDbProducts.length} products in MongoDB.`);

  // 5. Index into Meilisearch in batches of 50
  const batchSize = 50;
  let indexedCount = 0;

  for (let i = 0; i < allDbProducts.length; i += batchSize) {
    const batch = allDbProducts.slice(i, i + batchSize);
    await meilisearchService.indexProducts(batch);
    indexedCount += batch.length;
    console.log(`   Indexed batch ${i + 1} to ${indexedCount} of ${allDbProducts.length}...`);
  }

  // 6. Verify with Meilisearch Stats
  const stats = await index.getStats();
  console.log('\n🎉 Reindexing Complete!');
  console.log('-------------------------------------------');
  console.log(`✅ Total Documents in MongoDB:    ${allDbProducts.length}`);
  console.log(`✅ Total Documents in Meilisearch: ${stats.numberOfDocuments}`);
  console.log(`✅ Indexing Status:               ${stats.isIndexing ? 'Indexing...' : 'Ready & Idle'}`);
  console.log('-------------------------------------------\n');

  process.exit(0);
}

runReindex().catch((err) => {
  console.error('❌ Reindex Script Failed:', err);
  process.exit(1);
});
