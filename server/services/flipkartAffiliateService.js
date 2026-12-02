const Supplier = require('../models/Supplier');
const importService = require('./importService');

const FLIPKART_LISTING_BASE = 'https://affiliate-api.flipkart.net/affiliate/api';
const REQUEST_THROTTLE_MS = 300; // Polite rate-limit spacing between paginated nextUrl calls

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatFlipkartCategoryTitle(key) {
  return String(key || 'Other Products')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

class FlipkartAffiliateService {
  /**
   * Read credentials strictly from backend environment variables
   */
  getCredentials() {
    const affiliateId = (process.env.FLIPKART_AFFILIATE_ID || '').trim();
    const affiliateToken = (process.env.FLIPKART_AFFILIATE_TOKEN || '').trim();
    const missing = [];
    if (!affiliateId) missing.push('FLIPKART_AFFILIATE_ID');
    if (!affiliateToken) missing.push('FLIPKART_AFFILIATE_TOKEN');
    return {
      affiliateId,
      affiliateToken,
      hasEnvVars: missing.length === 0,
      missing,
    };
  }

  getAuthHeaders(creds) {
    return {
      'Fk-Affiliate-Id': creds.affiliateId,
      'Fk-Affiliate-Token': creds.affiliateToken,
      Accept: 'application/json',
    };
  }

  /**
   * Fetch with automatic rate-limit retry (HTTP 429) & expiry detection (HTTP 410)
   */
  async fetchWithRetry(url, creds, attempt = 1) {
    const response = await fetch(url, {
      method: 'GET',
      headers: this.getAuthHeaders(creds),
      signal: AbortSignal.timeout(25000),
    });

    if (response.status === 429 && attempt <= 4) {
      const retryAfterSec = Number(response.headers.get('retry-after')) || attempt * 2;
      console.warn(`⚠️ [Flipkart API] Rate limited (429). Retrying in ${retryAfterSec}s...`);
      await sleep(retryAfterSec * 1000);
      return this.fetchWithRetry(url, creds, attempt + 1);
    }

    if (response.status >= 500 && attempt <= 3) {
      await sleep(1500 * attempt);
      return this.fetchWithRetry(url, creds, attempt + 1);
    }

    return response;
  }

  /**
   * Verify Flipkart Affiliate credentials against official Product Feed Listing API
   */
  async verifyCredentials() {
    const creds = this.getCredentials();
    const supplier = await Supplier.findOne({ code: 'FLIPKART_AFFILIATE_API' });

    if (!creds.hasEnvVars) {
      if (supplier) {
        supplier.authConfigured = false;
        supplier.syncEnabled = false;
        supplier.lastSyncStatus = 'missing_credentials';
        supplier.lastSyncMessage = `Missing required env vars in server/.env: ${creds.missing.join(', ')}`;
        await supplier.save();
      }
      return {
        valid: false,
        status: 'missing_credentials',
        missingEnvVars: creds.missing,
        message: `Missing required environment variables in server/.env: ${creds.missing.join(', ')}`,
      };
    }

    const listingUrl = `${FLIPKART_LISTING_BASE}/${creds.affiliateId}.json`;
    try {
      const response = await this.fetchWithRetry(listingUrl, creds);
      if (response.status === 401 || response.status === 403) {
        if (supplier) {
          supplier.authConfigured = false;
          supplier.lastSyncStatus = 'failed';
          supplier.lastSyncMessage = `Flipkart API rejected credentials (HTTP ${response.status}). Check FLIPKART_AFFILIATE_ID and FLIPKART_AFFILIATE_TOKEN.`;
          await supplier.save();
        }
        return {
          valid: false,
          status: 'unauthorized',
          httpStatus: response.status,
          message: `Flipkart Affiliate API rejected credentials (HTTP ${response.status}).`,
        };
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      const apiListings = data?.apiGroups?.affiliate?.apiListings || {};
      const categoryKeys = Object.keys(apiListings);

      if (supplier) {
        supplier.authConfigured = true;
        supplier.syncEnabled = true;
        supplier.apiEndpoint = listingUrl;
        supplier.lastSyncStatus = 'success';
        supplier.lastSyncMessage = `Verified credentials. Discovered ${categoryKeys.length} Flipkart categories.`;
        await supplier.save();
      }

      return {
        valid: true,
        status: 'verified',
        listingUrl,
        categoryCount: categoryKeys.length,
        message: `Flipkart Affiliate API credentials verified (${categoryKeys.length} categories available).`,
      };
    } catch (err) {
      if (supplier) {
        supplier.lastSyncStatus = 'failed';
        supplier.lastSyncMessage = `Verification error: ${err.message}`;
        await supplier.save();
      }
      return {
        valid: false,
        status: 'error',
        message: `Could not verify Flipkart credentials: ${err.message}`,
      };
    }
  }

  /**
   * 1. Product Feed Listing API: Fetch all available Flipkart product categories & feed URLs
   */
  async fetchCategoryListing() {
    const creds = this.getCredentials();
    if (!creds.hasEnvVars) {
      return {
        success: false,
        status: 'missing_credentials',
        missingEnvVars: creds.missing,
        message: `Missing Flipkart Affiliate credentials in server/.env: ${creds.missing.join(', ')}`,
        categories: [],
      };
    }

    const listingUrl = `${FLIPKART_LISTING_BASE}/${creds.affiliateId}.json`;
    const response = await this.fetchWithRetry(listingUrl, creds);
    if (!response.ok) {
      throw new Error(`Flipkart Feed Listing API failed: HTTP ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    const apiListings = data?.apiGroups?.affiliate?.apiListings || {};
    const categories = [];

    for (const [categoryKey, info] of Object.entries(apiListings)) {
      const variants = info?.availableVariants || {};
      const preferredVersion = variants['v1.1.0'] ? 'v1.1.0' : variants['v0.1.0'] ? 'v0.1.0' : Object.keys(variants)[0];
      const variantObj = preferredVersion ? variants[preferredVersion] : null;
      if (!variantObj) continue;

      categories.push({
        categoryKey,
        categoryName: formatFlipkartCategoryTitle(categoryKey),
        resourceName: variantObj.resourceName || categoryKey,
        variantVersion: preferredVersion,
        getUrl: variantObj.get || '',
        deltaGetUrl: variantObj.deltaGet || '',
        validTill: info.validTill ? new Date(Number(info.validTill) || info.validTill) : null,
      });
    }

    // Persist discovered category feed states into Supplier record
    const supplier = await Supplier.findOne({ code: 'FLIPKART_AFFILIATE_API' });
    if (supplier) {
      const prevMap = new Map((supplier.categoryFeedStates || []).map((s) => [s.categoryKey, s]));
      supplier.authConfigured = true;
      supplier.syncEnabled = true;
      supplier.apiEndpoint = listingUrl;
      supplier.categoryFeedStates = categories.map((cat) => {
        const prev = prevMap.get(cat.categoryKey);
        return {
          categoryKey: cat.categoryKey,
          categoryName: cat.categoryName,
          variantVersion: cat.variantVersion,
          getUrl: cat.getUrl,
          deltaGetUrl: cat.deltaGetUrl,
          validTill: cat.validTill,
          lastFullSyncAt: prev?.lastFullSyncAt || null,
          lastDeltaSyncAt: prev?.lastDeltaSyncAt || null,
          lastImportedCount: prev?.lastImportedCount || 0,
        };
      });
      await supplier.save();
    }

    return {
      success: true,
      title: data?.title || 'Flipkart Affiliate API Directory',
      totalCategories: categories.length,
      categories,
    };
  }

  /**
   * Map a genuine Flipkart API v1.1.0 / v0.1.0 product object into NEXO ImportService schema
   */
  mapFlipkartProductToNexoRow(fkProduct, categoryKey) {
    const base = fkProduct?.productBaseInfoV1 || fkProduct?.productBaseInfo?.productAttributes || {};
    const shipping = fkProduct?.productShippingInfoV1 || {};
    const catInfo = fkProduct?.categorySpecificInfoV1 || {};

    // Support both v1.1.0 root-nested and v0.1.0 structures
    const flipkartProductId =
      base.productId ||
      fkProduct?.productBaseInfo?.productIdentifier?.productId ||
      '';

    if (!flipkartProductId) {
      return null;
    }

    const title = (base.title || '').trim();
    const description = (base.productDescription || title).trim();
    const brand = (base.productBrand || '').trim();
    const productUrl = (base.productUrl || '').trim();

    // Pick genuine product images (prefer 800x800, 400x400, unknown/original)
    const imageMap = base.imageUrls || {};
    const orderedImgCandidates = [
      imageMap['800x800'],
      imageMap['400x400'],
      imageMap['original'],
      imageMap['unknown'],
      imageMap['200x200'],
      ...Object.values(imageMap),
    ].filter((u) => typeof u === 'string' && /^https?:\/\//i.test(u));
    const uniqueImages = [...new Set(orderedImgCandidates)];

    // Pricing: never invent! Use verified MRP & Flipkart special/selling price
    const mrp = Number(base.maximumRetailPrice?.amount ?? base.mrp?.amount);
    const specialPrice = Number(
      base.flipkartSpecialPrice?.amount ??
        base.flipkartSellingPrice?.amount ??
        base.sellingPrice?.amount ??
        mrp
    );

    // Attributes & Specs
    const attrs = base.attributes || {};
    const specifications = {};
    if (Array.isArray(catInfo.specificationList)) {
      catInfo.specificationList.forEach((group) => {
        (group.values || []).forEach((spec) => {
          if (spec.key && Array.isArray(spec.value) && spec.value.length > 0) {
            specifications[spec.key] = spec.value.join(', ');
          }
        });
      });
    }
    if (Array.isArray(catInfo.keySpecs) && catInfo.keySpecs.length > 0) {
      specifications['Key Highlights'] = catInfo.keySpecs.join(' | ');
    }

    const modelNumber =
      specifications['Model Number'] ||
      specifications['Model Name'] ||
      specifications['Model ID'] ||
      '';

    // Category hierarchy from categoryPath
    const pathParts = String(base.categoryPath || '')
      .split('>')
      .map((s) => s.trim())
      .filter(Boolean);
    const categoryName = pathParts[0] || formatFlipkartCategoryTitle(categoryKey);
    const subcategory = pathParts[1] || '';

    // Seller & Delivery
    const sellerName = shipping.sellerName || 'Flipkart Authorized Seller';
    const shippingCharge = shipping.shippingCharges?.amount;
    const deliveryTime = shipping.estimatedDeliveryTime || '';
    const deliveryInfo = [
      deliveryTime,
      shippingCharge === 0 ? 'Free Delivery' : shippingCharge != null ? `Shipping ₹${shippingCharge}` : '',
    ]
      .filter(Boolean)
      .join(' • ');

    // Stock availability (10 if inStock true when exact numeric count isn't supplied by Affiliate API, 0 if out of stock)
    const inStock = Boolean(base.inStock);
    const sellerRating =
      shipping.sellerAverageRating != null && Number(shipping.sellerAverageRating) > 0
        ? Number(shipping.sellerAverageRating)
        : undefined;
    const numReviews =
      shipping.sellerNoOfRatings != null ? Number(shipping.sellerNoOfRatings) : 0;

    return {
      sku: `FK-${flipkartProductId}`,
      flipkartProductId,
      sourceExternalId: flipkartProductId,
      affiliateUrl: productUrl,
      title,
      description,
      brand,
      modelNumber,
      categoryName,
      subcategory,
      originalPrice: mrp,
      price: specialPrice,
      inStock,
      stock: inStock ? 10 : 0,
      color: attrs.color || '',
      size: attrs.size || '',
      image: uniqueImages[0] || '',
      images: uniqueImages,
      specifications,
      tags: [categoryName, subcategory, brand, ...(Array.isArray(base.productFamily) ? base.productFamily : [])]
        .filter(Boolean)
        .map((t) => String(t).toLowerCase()),
      sellerName,
      deliveryInfo,
      rating: sellerRating,
      numReviews,
      sourceProvider: 'flipkart_affiliate_api',
    };
  }

  /**
   * 3 & 4 & 5. Fetch all paginated pages of a Flipkart Category Feed (`get` or `deltaGet`)
   * using `nextUrl`, checking `validTill` feed expiry & rate limits, and import into MongoDB + Meilisearch.
   */
  async importCategoryFeed(categoryKey, { mode = 'full', maxPages = 100, userId = null } = {}) {
    const creds = this.getCredentials();
    if (!creds.hasEnvVars) {
      return {
        success: false,
        status: 'missing_credentials',
        missingEnvVars: creds.missing,
        message: `Missing Flipkart Affiliate credentials in server/.env: ${creds.missing.join(', ')}`,
      };
    }

    // Ensure we have current category feed URLs
    let listing = await this.fetchCategoryListing();
    let catEntry = listing.categories.find(
      (c) => c.categoryKey.toLowerCase() === String(categoryKey).toLowerCase()
    );

    if (!catEntry) {
      throw new Error(`Flipkart category "${categoryKey}" not found in Product Feed Listing API.`);
    }

    let currentUrl = mode === 'delta' ? catEntry.deltaGetUrl : catEntry.getUrl;
    let validTillMs = catEntry.validTill ? new Date(catEntry.validTill).getTime() : null;

    if (!currentUrl) {
      throw new Error(`No ${mode} feed URL available for Flipkart category "${categoryKey}".`);
    }

    const collectedRows = [];
    let pagesFetched = 0;

    while (currentUrl && pagesFetched < maxPages) {
      // Check feed URL expiry (validTill) and refresh directory if expired
      if (validTillMs && Date.now() > validTillMs - 5000) {
        console.log(`🔄 [Flipkart API] Feed URL near/past validTill expiry for ${categoryKey}, refreshing listing...`);
        listing = await this.fetchCategoryListing();
        catEntry = listing.categories.find((c) => c.categoryKey === catEntry.categoryKey);
        validTillMs = catEntry?.validTill ? new Date(catEntry.validTill).getTime() : null;
      }

      let response = await this.fetchWithRetry(currentUrl, creds);

      // Handle HTTP 410 Gone (Flipkart feed URL expired)
      if (response.status === 410) {
        console.warn(`⚠️ [Flipkart API] HTTP 410 Feed URL expired on page ${pagesFetched + 1}. Refreshing...`);
        listing = await this.fetchCategoryListing();
        catEntry = listing.categories.find((c) => c.categoryKey === catEntry.categoryKey);
        const refreshedUrl = mode === 'delta' ? catEntry?.deltaGetUrl : catEntry?.getUrl;
        if (!refreshedUrl) break;
        response = await this.fetchWithRetry(refreshedUrl, creds);
      }

      if (!response.ok) {
        throw new Error(`Flipkart feed request failed on page ${pagesFetched + 1}: HTTP ${response.status}`);
      }

      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('csv')) {
        // Handle downloadable CSV feed response directly
        const buf = Buffer.from(await response.arrayBuffer());
        const { rows } = importService.parseFileBuffer(buf, `flipkart_${categoryKey}.csv`);
        collectedRows.push(
          ...rows.map((r) => ({ ...r, sourceProvider: 'flipkart_affiliate_api' }))
        );
        currentUrl = null; // Single CSV download
      } else {
        const pageJson = await response.json();
        const items = pageJson.products || pageJson.productInfoList || [];
        for (const item of items) {
          const mapped = this.mapFlipkartProductToNexoRow(item, catEntry.categoryKey);
          if (mapped) collectedRows.push(mapped);
        }

        validTillMs = pageJson.validTill ? Number(pageJson.validTill) : validTillMs;
        currentUrl = pageJson.nextUrl || null;
      }

      pagesFetched++;
      if (currentUrl) {
        await sleep(REQUEST_THROTTLE_MS);
      }
    }

    if (collectedRows.length === 0) {
      return {
        success: true,
        mode,
        categoryKey: catEntry.categoryKey,
        pagesFetched,
        fetchedCount: 0,
        message: `Flipkart ${mode} feed for "${catEntry.categoryName}" returned 0 changed/available items.`,
      };
    }

    const supplier = await Supplier.findOne({ code: 'FLIPKART_AFFILIATE_API' });
    const job = await importService.createAndStartImportJob({
      rows: collectedRows,
      filename: `flipkart_${catEntry.categoryKey}_${mode}.json`,
      fileType: 'supplier_sync',
      duplicateMode: 'update',
      supplierId: supplier?._id || null,
      userId,
      sourceOverride: 'flipkart_affiliate_api',
    });

    // Update category state in Supplier
    if (supplier) {
      const stateEntry = (supplier.categoryFeedStates || []).find(
        (s) => s.categoryKey === catEntry.categoryKey
      );
      if (stateEntry) {
        if (mode === 'delta') stateEntry.lastDeltaSyncAt = new Date();
        else stateEntry.lastFullSyncAt = new Date();
        stateEntry.lastImportedCount = collectedRows.length;
      }
      supplier.lastSyncAt = new Date();
      supplier.lastSyncStatus = job.failedCount > 0 ? 'partial' : 'success';
      supplier.lastSyncedCount = (job.successCount || 0) + (job.updatedCount || 0);
      supplier.lastSyncMessage = `Flipkart ${mode} sync (${catEntry.categoryName}): ${collectedRows.length} items across ${pagesFetched} page(s).`;
      await supplier.save();
    }

    return {
      success: true,
      mode,
      categoryKey: catEntry.categoryKey,
      categoryName: catEntry.categoryName,
      pagesFetched,
      fetchedCount: collectedRows.length,
      job,
    };
  }

  /**
   * 7. Run Delta Feed Synchronization across synced or specified categories
   */
  async runDeltaSync({ categories = [], userId = null } = {}) {
    const creds = this.getCredentials();
    if (!creds.hasEnvVars) {
      return {
        success: false,
        status: 'missing_credentials',
        missingEnvVars: creds.missing,
        message: `Missing Flipkart Affiliate credentials in server/.env: ${creds.missing.join(', ')}`,
      };
    }

    const listing = await this.fetchCategoryListing();
    const targetCats =
      categories.length > 0
        ? listing.categories.filter((c) => categories.includes(c.categoryKey))
        : listing.categories;

    const results = [];
    for (const cat of targetCats) {
      if (!cat.deltaGetUrl) continue;
      try {
        const res = await this.importCategoryFeed(cat.categoryKey, { mode: 'delta', userId });
        results.push(res);
      } catch (err) {
        results.push({ success: false, categoryKey: cat.categoryKey, error: err.message });
      }
      await sleep(REQUEST_THROTTLE_MS);
    }

    return {
      success: true,
      mode: 'delta',
      categoriesProcessed: results.length,
      results,
    };
  }
}

module.exports = new FlipkartAffiliateService();
