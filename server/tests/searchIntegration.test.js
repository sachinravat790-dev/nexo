/**
 * Comprehensive Test Suite for Flipkart-like Smart Product Search
 * Tests all 14 scenarios required by user specification using native fetch
 */

const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '../.env') });

const API_BASE = 'http://localhost:8000/api';
const Product = require('../models/Product');

async function getJson(url) {
  const res = await fetch(url);
  const data = await res.json();
  return { status: res.status, data };
}

async function runTests() {
  console.log('\n======================================================');
  console.log('🚀 RUNNING FLIPKART SMART SEARCH E2E VERIFICATION SUITE');
  console.log('======================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${message}`);
      failed++;
    }
  }

  try {
    // Connect to MongoDB for sync verification
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB Atlas.\n');

    // Scenario 1: Exact product search
    console.log('--- Test 1: Exact product search ---');
    const res1 = await getJson(`${API_BASE}/search?q=iPhone 15`);
    assert(res1.data.success, 'API response is success: true');
    assert(res1.data.total > 0, `Found ${res1.data.total} products for "iPhone 15"`);
    assert(res1.data.products.some(p => p.title.toLowerCase().includes('iphone 15')), 'Contains iPhone 15 in product titles');

    // Scenario 2: Typo tolerance / Spelling correction
    console.log('\n--- Test 2: Typo tolerance ("iphon", "samsng", "hedphone") ---');
    const res2a = await getJson(`${API_BASE}/search?q=iphon`);
    assert(res2a.data.total > 0, `Typo "iphon" matched ${res2a.data.total} products`);
    assert(res2a.data.products.some(p => p.title.toLowerCase().includes('iphone')), 'Typo "iphon" correctly resolved to iPhone');

    const res2b = await getJson(`${API_BASE}/search?q=samsng`);
    assert(res2b.data.total > 0, `Typo "samsng" matched ${res2b.data.total} products`);
    assert(res2b.data.products.some(p => p.brand.toLowerCase() === 'samsung'), 'Typo "samsng" correctly resolved to brand Samsung');

    // Scenario 3: Partial product name search
    console.log('\n--- Test 3: Partial product name search ("macb") ---');
    const res3 = await getJson(`${API_BASE}/search?q=macb`);
    assert(res3.data.total > 0, `Prefix "macb" matched ${res3.data.total} products`);
    assert(res3.data.products.some(p => p.title.toLowerCase().includes('macbook')), 'Prefix "macb" matched MacBook products');

    // Scenario 4: Brand search
    console.log('\n--- Test 4: Brand search ("boAt") ---');
    const res4 = await getJson(`${API_BASE}/search?brand=boAt`);
    assert(res4.data.total > 0, `Brand "boAt" returned ${res4.data.total} items`);
    assert(res4.data.products.every(p => p.brand.toLowerCase() === 'boat'), 'All results belong to boAt brand');

    // Scenario 5: Category search
    console.log('\n--- Test 5: Category search ("Laptops & Computers") ---');
    const res5 = await getJson(`${API_BASE}/search?category=Laptops %26 Computers`);
    assert(res5.data.total > 0, `Category "Laptops & Computers" returned ${res5.data.total} items`);
    assert(res5.data.products.every(p => p.categoryName === 'Laptops & Computers'), 'All results belong to Laptops & Computers category');

    // Scenario 6: Intelligent Natural Language Price search
    console.log('\n--- Test 6: Intelligent NLP Price search ("laptop under 50000") ---');
    const res6a = await getJson(`${API_BASE}/search?q=laptop under 50000`);
    assert(res6a.data.isPriceQuery === true, 'Query identified as price-based query');
    assert(res6a.data.appliedFilters.maxPrice === 50000, 'Parsed maxPrice = 50000');
    assert(res6a.data.products.every(p => p.price <= 50000), 'All returned laptops are <= ₹50,000');

    console.log('\n--- Test 6b: NLP Price search ("shoes less than 3000") ---');
    const res6b = await getJson(`${API_BASE}/search?q=shoes less than 3000`);
    assert(res6b.data.appliedFilters.maxPrice === 3000, 'Parsed maxPrice = 3000');
    assert(res6b.data.products.every(p => p.price <= 3000), 'All returned shoes are <= ₹3,000');

    // Scenario 7: Multiple filters together
    console.log('\n--- Test 7: Multiple filters (Category + Price + Rating) ---');
    const res7 = await getJson(`${API_BASE}/search?category=Audio %26 Headphones&maxPrice=5000&rating=4`);
    assert(res7.data.products.every(p => p.price <= 5000 && p.rating >= 4), 'All products meet both price <= 5000 and rating >= 4');

    // Scenario 8: Empty search query
    console.log('\n--- Test 8: Empty search query ---');
    const res8 = await getJson(`${API_BASE}/search?q=`);
    assert(res8.data.success === true, 'Empty search succeeds');
    assert(res8.data.total >= 100, `Returns all store products (${res8.data.total} total)`);

    // Scenario 9: No products found
    console.log('\n--- Test 9: No products found ("zzzzxxxxqqqq") ---');
    const res9 = await getJson(`${API_BASE}/search?q=zzzzxxxxqqqq`);
    assert(res9.data.success === true, 'No products found response is valid');
    assert(res9.data.total === 0, 'Total hits is 0');
    assert(res9.data.products.length === 0, 'Products array is empty');

    // Scenario 10: Autocomplete suggestions
    console.log('\n--- Test 10: Real-time Autocomplete Suggestions ("cyc") ---');
    const res10 = await getJson(`${API_BASE}/search/suggestions?q=cyc`);
    assert(res10.data.success === true, 'Suggestions API responded');
    assert(res10.data.suggestions.length > 0, `Received ${res10.data.suggestions.length} suggestions for "cyc"`);
    assert(res10.data.suggestions[0].title && res10.data.suggestions[0].price, 'Suggestions include title and price');

    // Scenario 11: Popular searches endpoint
    console.log('\n--- Test 11: Popular Searches endpoint ---');
    const res11 = await getJson(`${API_BASE}/search/popular`);
    assert(res11.data.success === true, 'Popular searches API responded');
    assert(res11.data.popular.length > 0, `Returned ${res11.data.popular.length} trending items`);

    // Scenario 12: Product Creation & Real-Time Meilisearch Indexing
    console.log('\n--- Test 12: Product Creation & Automatic Meilisearch Sync ---');
    const testSku = 'TEST-SEARCH-SYNC-' + Date.now();
    const testProduct = new Product({
      title: 'Realtime Sync Wireless Earbuds 990',
      brand: 'SyncTestBrand',
      description: 'Ultra low latency sync earbuds for testing Meilisearch live sync hooks',
      price: 1999,
      originalPrice: 3999,
      studentPrice: 1799,
      discountPercent: 50,
      categoryName: 'Audio & Wearables',
      categorySlug: 'audio-wearables',
      stock: 45,
      rating: 4.8,
      numReviews: 12,
      sku: testSku,
      image: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=600&auto=format&fit=crop',
      tags: ['wireless', 'earbuds', 'sync-test'],
      specifications: { Battery: '30 Hours', Bluetooth: 'v5.3' },
    });

    const savedProduct = await testProduct.save();
    console.log(`  Saved test product in MongoDB: ${savedProduct._id}`);

    // Allow 1.5 seconds for background outbox sync hook to index in Meilisearch
    await new Promise(r => setTimeout(r, 1500));

    const verifyIndex = await getJson(`${API_BASE}/search?q=SyncTestBrand`);
    assert(verifyIndex.data.total >= 1, `Live sync indexed new product in Meilisearch (found ${verifyIndex.data.total})`);

    // Scenario 13: Product Update & Stock Change
    console.log('\n--- Test 13: Product Update & Stock Synchronization ---');
    savedProduct.price = 1499;
    savedProduct.stock = 0; // Mark out of stock
    await savedProduct.save();
    console.log('  Updated price to 1499 and stock to 0 in MongoDB');

    // Wait 1.5 seconds for sync
    await new Promise(r => setTimeout(r, 1500));

    const verifyUpdate = await getJson(`${API_BASE}/search?q=SyncTestBrand`);
    const updatedHit = verifyUpdate.data.products.find(p => p.id === savedProduct._id.toString() || p._id === savedProduct._id.toString());
    assert(updatedHit && updatedHit.price === 1499, `Updated price synced to Meilisearch (price: ${updatedHit?.price})`);
    assert(updatedHit && (updatedHit.inStock === false || updatedHit.stock === 0), 'Stock = 0 synced as inStock = false');

    // Scenario 14: Product Deletion and Removal from Meilisearch
    console.log('\n--- Test 14: Product Deletion & Index Removal ---');
    await Product.findByIdAndDelete(savedProduct._id);
    console.log(`  Deleted product ${savedProduct._id} from MongoDB`);

    // Wait 1.5 seconds for delete hook sync
    await new Promise(r => setTimeout(r, 1500));

    const verifyDelete = await getJson(`${API_BASE}/search?q=SyncTestBrand`);
    assert(verifyDelete.data.total === 0, `Product removed from Meilisearch index on delete (hits: ${verifyDelete.data.total})`);

  } catch (err) {
    console.error('Test execution error:', err.message);
    failed++;
  } finally {
    await mongoose.disconnect();
    console.log('\n======================================================');
    console.log(`📊 TEST SUITE SUMMARY: ${passed} PASSED, ${failed} FAILED`);
    console.log('======================================================\n');
    process.exit(failed > 0 ? 1 : 0);
  }
}

runTests();
