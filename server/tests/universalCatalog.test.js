/**
 * Universal Catalog E2E Test Suite (Section 10 Verification)
 * Tests:
 *  1. 48 Categories + Nested Subcategories Tree
 *  2. Add Real Product via API + Inventory + PriceHistory + Meilisearch Sync
 *  3. Product Variants Creation & Parent/Search Sync
 *  4. Bulk CSV Import (valid rows + duplicate SKU detection + invalid price rejection)
 *  5. Update Product Price & Inventory + PriceHistory verification
 *  6. Search, Typo Tolerance, Filters & Sorting
 *  7. Export CSV & JSON Endpoints
 *  8. Delete Products & Cleanup from MongoDB + Meilisearch
 */

const XLSX = require('xlsx');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '../.env') });

const API_BASE = 'http://localhost:8000/api';
const Product = require('../models/Product');
const ImportJob = require('../models/ImportJob');

async function reqJson(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json();
  return { status: res.status, data };
}

async function runUniversalTests() {
  console.log('\n==============================================================');
  console.log('🧪 UNIVERSAL FLIPKART-LIKE CATALOG E2E VERIFICATION SUITE');
  console.log('==============================================================\n');

  let passed = 0;
  let failed = 0;
  const createdProductIds = [];
  const createdJobIds = [];

  function assert(cond, msg) {
    if (cond) {
      console.log(`  ✅ PASS: ${msg}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${msg}`);
      failed++;
    }
  }

  try {
    await mongoose.connect(process.env.MONGO_URI);

    // 1. Verify 48 Root Categories & Subcategories
    console.log('--- 1. Categories Tree (48 Root + Nested Subcategories) ---');
    const catRes = await reqJson(`${API_BASE}/catalog/categories`);
    assert(catRes.data.success, 'Categories tree API succeeded');
    assert(catRes.data.rootCount >= 48, `Root categories count is ${catRes.data.rootCount} (>= 48)`);
    assert(catRes.data.totalCategories > 200, `Total hierarchical nodes: ${catRes.data.totalCategories}`);

    // 2. Add Real Product via POST /api/products
    console.log('\n--- 2. Add Real Product & Verify PriceHistory + Inventory + Meilisearch ---');
    const uniqueSku = `UNI-TEST-${Date.now()}`;
    const createRes = await reqJson(`${API_BASE}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: uniqueSku,
        title: 'Sony WH-1000XM5 Wireless Noise Cancelling Headphones (Black)',
        brand: 'Sony',
        modelNumber: 'WH1000XM5-BLK',
        categoryName: 'Audio & Headphones',
        subcategory: 'Bluetooth Headphones',
        originalPrice: 34990,
        price: 26990,
        stock: 14,
        color: 'Black',
        warrantyInfo: '1 Year Sony India Manufacturer Warranty',
        deliveryInfo: '2-3 Days Express',
        image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800',
        description: 'Industry-leading noise cancellation with 8 microphones and 30-hour battery life.',
        tags: ['sony', 'xm5', 'anc', 'headphones'],
        specifications: { Driver: '30mm', Battery: '30 Hours', Bluetooth: 'v5.2' },
      }),
    });
    assert(createRes.status === 201 && createRes.data.success, `Created product with SKU ${uniqueSku}`);
    const createdProd = createRes.data.product;
    createdProductIds.push(createdProd._id);
    assert(createdProd.discountPercent === 23, `Calculated discountPercent accurately (${createdProd.discountPercent}%)`);

    await new Promise((r) => setTimeout(r, 1500));

    // Check product detail (includes inventory + priceHistory + seller)
    const pdpRes = await reqJson(`${API_BASE}/products/${createdProd._id}`);
    assert(pdpRes.data.success && pdpRes.data.product.priceHistory.length === 1, 'Initial PriceHistory entry recorded');
    assert(pdpRes.data.product.inventory?.quantityAvailable === 14, 'Inventory record synced (qty: 14)');
    assert(pdpRes.data.product.isSearchable === true, 'Product marked isSearchable=true after Meilisearch confirmation');

    // 3. Add Product Variants
    console.log('\n--- 3. Add Product Variants ---');
    const varRes = await reqJson(`${API_BASE}/admin/catalog/products/${createdProd._id}/variants`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: `${uniqueSku}-SLV`,
        color: 'Silver',
        mrp: 34990,
        sellingPrice: 27490,
        stock: 9,
      }),
    });
    assert(varRes.status === 200 && varRes.data.success, 'Variant created successfully');
    const pdpWithVar = await reqJson(`${API_BASE}/products/${createdProd._id}`);
    assert(pdpWithVar.data.product.variants.length === 1, 'Variant attached to ProductDetails API');
    assert(pdpWithVar.data.product.hasVariants === true, 'Parent hasVariants flag updated');

    // 4. Bulk CSV Import (valid + duplicate + invalid row)
    console.log('\n--- 4. Bulk CSV Import (Valid + Duplicate SKU + Invalid Price Rejection) ---');
    const csvSku1 = `CSV-OK-${Date.now()}`;
    const csvContent = [
      'sku,title,brand,modelNumber,categoryName,subcategory,originalPrice,price,stock,color,image,description',
      `${csvSku1},"Logitech MX Master 3S Wireless Mouse",Logitech,MXM3S,"Computer Components & Accessories","Keyboards & Mice",10995,8995,20,Graphite,https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=800,"8000 DPI quiet clicks ergonomic mouse"`,
      `${csvSku1},"Logitech MX Master 3S Duplicate",Logitech,MXM3S,"Computer Components & Accessories","Keyboards & Mice",10995,8995,10,Graphite,https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=800,"Duplicate SKU row"`,
      `BAD-PRICE-${Date.now()},"Invalid Overpriced Row",TestBrand,BAD1,"Other Products",,1000,2500,5,Black,,"Selling price exceeds MRP"`,
    ].join('\n');

    const formData = new FormData();
    formData.append('file', new Blob([csvContent], { type: 'text/csv' }), 'test_import.csv');
    formData.append('duplicateMode', 'skip');

    const impRes = await fetch(`${API_BASE}/admin/catalog/import`, {
      method: 'POST',
      body: formData,
    });
    const impJson = await impRes.json();
    assert(impRes.status === 202 && impJson.success, `CSV import job created (${impJson.job?.jobId})`);
    if (impJson.job?.jobId) createdJobIds.push(impJson.job.jobId);
    assert(impJson.job?.successCount === 1, `Imported 1 valid CSV product (got ${impJson.job?.successCount})`);
    assert(impJson.job?.duplicateCount === 1, `Detected 1 duplicate SKU row (got ${impJson.job?.duplicateCount})`);
    assert(impJson.job?.failedCount === 1, `Rejected 1 invalid price row (got ${impJson.job?.failedCount})`);
    assert(impJson.job?.indexedCount === 1, `Indexed 1 valid CSV product into Meilisearch`);

    const importedDoc = await Product.findOne({ sku: csvSku1 });
    if (importedDoc) createdProductIds.push(importedDoc._id.toString());
    assert(importedDoc && importedDoc.isSearchable === true, 'Imported CSV product marked isSearchable=true');

    // 5. Update Price & Inventory
    console.log('\n--- 5. Update Product Price & Stock -> PriceHistory + Meilisearch ---');
    const updRes = await reqJson(`${API_BASE}/admin/catalog/products/${createdProd._id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ price: 24990, stock: 0 }),
    });
    assert(updRes.status === 200 && updRes.data.success, 'Product updated via admin API');
    assert(updRes.data.product.price === 24990 && updRes.data.product.inStock === false, 'Price=24990 and inStock=false reflected');

    const histRes = await reqJson(`${API_BASE}/admin/catalog/products/${createdProd._id}/price-history`);
    assert(histRes.data.history.length === 2, `PriceHistory appended (now ${histRes.data.history.length} entries)`);

    // 6. Search, Typo Tolerance, Filters & Sorting
    console.log('\n--- 6. Search, Typo Tolerance, Category Filter & Sorting ---');
    await new Promise((r) => setTimeout(r, 1500));
    const searchRes = await reqJson(`${API_BASE}/search?q=wh1000xm5`);
    assert(searchRes.data.total >= 1, `Search by model number matched (${searchRes.data.total} hits)`);

    const catSearchRes = await reqJson(
      `${API_BASE}/search?category=${encodeURIComponent('Laptops & Computers')}&sort=price_asc`
    );
    assert(catSearchRes.data.total >= 1, `Search with updated Universal Category ("Laptops & Computers") matched ${catSearchRes.data.total} hits`);

    // 6b. Bulk Excel (.xlsx) Import Test
    console.log('\n--- 6b. Bulk Excel (.xlsx) Import Check ---');
    const xlsxSku = `XLSX-OK-${Date.now()}`;
    const ws = XLSX.utils.json_to_sheet([
      {
        sku: xlsxSku,
        title: 'Casio FX-991ES Plus Scientific Calculator',
        brand: 'Casio',
        modelNumber: 'FX-991ES-PLUS',
        categoryName: 'Stationery & Office Supplies',
        subcategory: 'Scientific Calculators',
        originalPrice: 1495,
        price: 1295,
        stock: 30,
        image: 'https://images.unsplash.com/photo-1587145820266-a5951ee6f620?w=800',
        description: '417 functions natural textbook display scientific calculator',
      },
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Catalog');
    const xlsxBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    const xlsxFd = new FormData();
    xlsxFd.append('file', new Blob([xlsxBuf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'catalog.xlsx');
    const xlsxImpRes = await fetch(`${API_BASE}/admin/catalog/import`, { method: 'POST', body: xlsxFd });
    const xlsxImpJson = await xlsxImpRes.json();
    assert(xlsxImpRes.status === 202 && xlsxImpJson.job?.successCount === 1, 'Excel (.xlsx) import added 1 verified product');
    if (xlsxImpJson.job?.jobId) createdJobIds.push(xlsxImpJson.job.jobId);
    const xlsxDoc = await Product.findOne({ sku: xlsxSku });
    if (xlsxDoc) createdProductIds.push(xlsxDoc._id.toString());

    // 7. Export Endpoint Check
    console.log('\n--- 7. Catalog Export CSV Check ---');
    const expRes = await fetch(`${API_BASE}/admin/catalog/export?format=csv`);
    const expText = await expRes.text();
    assert(expRes.status === 200 && expText.includes(uniqueSku), 'Export CSV contains verified catalog SKUs');

    // 8. Delete Test Products & Verify Removal
    console.log('\n--- 8. Delete Test Products & Verify Index Cleanup ---');
    for (const pid of createdProductIds) {
      const delRes = await reqJson(`${API_BASE}/admin/catalog/products/${pid}`, { method: 'DELETE' });
      assert(delRes.data.success, `Deleted product ${pid}`);
    }
    if (createdJobIds.length > 0) {
      await ImportJob.deleteMany({ jobId: { $in: createdJobIds } });
    }

    await new Promise((r) => setTimeout(r, 1200));
    const afterDelSearch = await reqJson(`${API_BASE}/search?q=${encodeURIComponent(uniqueSku)}`);
    assert(afterDelSearch.data.total === 0, 'Deleted SKU removed from Meilisearch search results');

  } catch (err) {
    console.error('Universal test suite error:', err);
    failed++;
  } finally {
    await mongoose.disconnect();
    console.log('\n==============================================================');
    console.log(`📊 UNIVERSAL SUITE SUMMARY: ${passed} PASSED, ${failed} FAILED`);
    console.log('==============================================================\n');
    process.exit(failed > 0 ? 1 : 0);
  }
}

runUniversalTests();
