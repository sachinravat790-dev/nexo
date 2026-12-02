/**
 * Unit & Endpoint Verification Test for Official Flipkart Affiliate Product Feed Service
 * NOTE: Does NOT simulate live API imports or insert fake catalog products into MongoDB.
 */

const assert = require('assert');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '../.env') });

const flipkartAffiliateService = require('../services/flipkartAffiliateService');
const importService = require('../services/importService');

async function run() {
  console.log('\n==============================================================');
  console.log('🧪 FLIPKART AFFILIATE API INTEGRATION VERIFICATION');
  console.log('==============================================================\n');

  let passed = 0;
  let failed = 0;

  function check(cond, label) {
    if (cond) {
      console.log(`  ✅ PASS: ${label}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${label}`);
      failed++;
    }
  }

  // 1. Live HTTP Endpoint Verification for /api/admin/catalog/flipkart/verify
  const res = await fetch('http://localhost:8000/api/admin/catalog/flipkart/verify');
  const json = await res.json();
  if (!process.env.FLIPKART_AFFILIATE_ID || !process.env.FLIPKART_AFFILIATE_TOKEN) {
    check(res.status === 400 && json.status === 'missing_credentials', 'Correctly reports missing Flipkart credentials without fabricating live sync');
    check(
      Array.isArray(json.missingEnvVars) &&
        json.missingEnvVars.includes('FLIPKART_AFFILIATE_ID') &&
        json.missingEnvVars.includes('FLIPKART_AFFILIATE_TOKEN'),
      'Lists exact required env vars (FLIPKART_AFFILIATE_ID, FLIPKART_AFFILIATE_TOKEN)'
    );
  } else {
    check(res.status === 200 || res.status === 400, `Live credential check responded cleanly (${json.status})`);
  }

  // 2. Verify Flipkart v1.1.0 API Document Schema Mapper (in-memory only)
  const sampleApiPayload = {
    productBaseInfoV1: {
      productId: 'MOBGTAGPTB3VS24W',
      title: 'Apple iPhone 15 (Blue, 128 GB)',
      productDescription: '15.49 cm (6.1 inch) Super Retina XDR Display, 48MP + 12MP Camera',
      productBrand: 'Apple',
      productUrl: 'https://dl.flipkart.com/dl/apple-iphone-15-blue-128-gb/p/itmbf14ef54f645d?affid=sampleid',
      imageUrls: {
        '800x800': 'https://rukminim2.flixcart.com/image/800/800/xif0q/mobile/k/l/l/-original-imagtc5fz9spysyk.jpeg',
        '400x400': 'https://rukminim2.flixcart.com/image/400/400/xif0q/mobile/k/l/l/-original-imagtc5fz9spysyk.jpeg',
      },
      maximumRetailPrice: { amount: 79900, currency: 'INR' },
      flipkartSellingPrice: { amount: 65999, currency: 'INR' },
      flipkartSpecialPrice: { amount: 65999, currency: 'INR' },
      inStock: true,
      categoryPath: 'Mobiles & Accessories>Mobiles',
      attributes: { color: 'Blue', storage: '128 GB' },
      productFamily: ['MOBGTAGPTB3VS24W', 'MOBGTAGP87654321'],
    },
    productShippingInfoV1: {
      shippingCharges: { amount: 0, currency: 'INR' },
      estimatedDeliveryTime: '2-3 days',
      sellerName: 'TrueComRetail',
      sellerAverageRating: 4.8,
      sellerNoOfRatings: 12000,
    },
    categorySpecificInfoV1: {
      keySpecs: ['128 GB ROM', '15.49 cm (6.1 inch) Super Retina XDR Display'],
      specificationList: [
        {
          key: 'General',
          values: [{ key: 'Model Number', value: ['MTP43HN/A'] }],
        },
      ],
    },
  };

  const mapped = flipkartAffiliateService.mapFlipkartProductToNexoRow(sampleApiPayload, 'mobiles');
  check(mapped.flipkartProductId === 'MOBGTAGPTB3VS24W', 'Preserves Flipkart productId');
  check(mapped.sku === 'FK-MOBGTAGPTB3VS24W', 'Generates deterministic SKU FK-<productId>');
  check(mapped.affiliateUrl.includes('affid=sampleid'), 'Preserves affiliate productUrl');
  check(mapped.originalPrice === 79900 && mapped.price === 65999, 'Extracts MRP & Flipkart selling price');
  check(mapped.modelNumber === 'MTP43HN/A', 'Extracts model number from specificationList');
  check(mapped.sellerName === 'TrueComRetail', 'Extracts sellerName from productShippingInfoV1');

  const normalized = importService.validateAndNormalizeRow(mapped);
  check(!normalized.error && normalized.data.flipkartProductId === 'MOBGTAGPTB3VS24W', 'Passes strict ImportService validation without errors');
  check(normalized.data.discountPercent === 17, `Computes verified discount (${normalized.data.discountPercent}%)`);

  console.log('\n==============================================================');
  console.log(`📊 FLIPKART TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('==============================================================\n');
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
