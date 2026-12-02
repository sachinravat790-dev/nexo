const XLSX = require('xlsx');
const { parse: parseCsv } = require('csv-parse/sync');
const crypto = require('crypto');
const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');
const Category = require('../models/Category');
const Brand = require('../models/Brand');
const Seller = require('../models/Seller');
const PriceHistory = require('../models/PriceHistory');
const Inventory = require('../models/Inventory');
const ImportJob = require('../models/ImportJob');
const meilisearchService = require('./meilisearchService');

const BATCH_SIZE = 250; // Handles 10,000+ rows cleanly in ~40 chunks

function toSlug(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function isValidHttpUrl(str) {
  if (!str || typeof str !== 'string') return false;
  return /^https?:\/\/.+/i.test(str.trim()) || str.trim().startsWith('/uploads/');
}

class ImportService {
  /**
   * Parse uploaded buffer (CSV, XLSX, XLS, JSON) into normalized plain row objects
   */
  parseFileBuffer(buffer, filename) {
    const ext = String(filename || '').split('.').pop().toLowerCase();

    if (ext === 'json') {
      const parsed = JSON.parse(buffer.toString('utf8'));
      const rows = Array.isArray(parsed) ? parsed : parsed.products || parsed.items || parsed.data || [];
      if (!Array.isArray(rows)) {
        throw new Error('JSON file must contain an array of products or a { products: [] } object.');
      }
      return { fileType: 'json', rows };
    }

    if (ext === 'csv') {
      const rows = parseCsv(buffer.toString('utf8'), {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        bom: true,
      });
      return { fileType: 'csv', rows };
    }

    if (ext === 'xlsx' || ext === 'xls') {
      const workbook = XLSX.read(buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      if (!sheetName) {
        throw new Error('Excel workbook has no sheets.');
      }
      const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '' });
      return { fileType: ext, rows };
    }

    throw new Error(`Unsupported file extension ".${ext}". Use CSV, XLSX, XLS, or JSON.`);
  }

  /**
   * Validate and normalize one incoming catalog row.
   * Strictly rejects missing title/SKU/price/MRP — never invents fake prices or images.
   */
  validateAndNormalizeRow(raw) {
    const flipkartProductId = String(raw.flipkartProductId || raw.productId || '').trim();
    const rawSku = raw.sku || raw.SKU || raw.product_sku || (flipkartProductId ? `FK-${flipkartProductId}` : '');
    const sku = String(rawSku).trim().toUpperCase();
    const title = String(raw.title || raw.name || raw.productName || raw.product_name || '').trim();
    const description = String(raw.description || raw.desc || title).trim();
    const brand = String(raw.brand || raw.Brand || raw.productBrand || '').trim();
    const modelNumber = String(raw.modelNumber || raw.model_number || raw.modelName || raw.model || '').trim();
    const categoryName = String(raw.category || raw.categoryName || raw.category_name || raw.categories || 'Other Products').trim();
    const subcategory = String(raw.subcategory || raw.subCategory || raw.sub_category || '').trim();

    const mrp = Number(raw.originalPrice ?? raw.mrp ?? raw.MRP);
    const sellingPrice = Number(raw.price ?? raw.sellingPrice ?? raw.selling_price);
    const studentPriceRaw = raw.studentPrice ?? raw.student_price;
    const studentPrice = studentPriceRaw !== undefined && studentPriceRaw !== '' ? Number(studentPriceRaw) : sellingPrice;

    const stockRaw = raw.stock ?? raw.quantity ?? raw.qty;
    let stock = 0;
    let verifiedStock = false;
    if (stockRaw !== undefined && stockRaw !== '') {
      stock = Number(stockRaw);
      verifiedStock = true;
    } else if (raw.inStock !== undefined && raw.inStock !== '') {
      const truthy = raw.inStock === true || String(raw.inStock).toLowerCase() === 'true';
      stock = truthy ? 10 : 0;
      verifiedStock = true;
    }

    if (!sku) return { error: 'Missing required SKU' };
    if (!title) return { error: 'Missing required product title' };
    if (isNaN(mrp) || mrp <= 0) return { error: 'Missing or invalid MRP (originalPrice)' };
    if (isNaN(sellingPrice) || sellingPrice <= 0) return { error: 'Missing or invalid selling price' };
    if (sellingPrice > mrp) return { error: `Selling price (${sellingPrice}) cannot exceed MRP (${mrp})` };
    if (isNaN(stock) || stock < 0) return { error: 'Invalid negative stock quantity' };

    // Images: string comma-separated or array; validate URL format
    let images = [];
    const rawImgList = raw.images || raw.imageUrlStr;
    if (Array.isArray(rawImgList)) {
      images = rawImgList.map((u) => String(u).trim()).filter(isValidHttpUrl);
    } else if (typeof rawImgList === 'string' && rawImgList.trim()) {
      images = rawImgList.split(/[|;,]/).map((u) => u.trim()).filter(isValidHttpUrl);
    }
    const primaryImage = isValidHttpUrl(raw.image || raw.imageUrl || raw.image_url)
      ? String(raw.image || raw.imageUrl || raw.image_url).trim()
      : images[0] || '';

    if (primaryImage && !images.includes(primaryImage)) {
      images.unshift(primaryImage);
    }

    // Tags
    let tags = [];
    if (Array.isArray(raw.tags)) {
      tags = raw.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean);
    } else if (typeof raw.tags === 'string' && raw.tags.trim()) {
      tags = raw.tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
    }

    // Specifications
    let specifications = {};
    if (raw.specifications && typeof raw.specifications === 'object') {
      specifications = raw.specifications;
    } else if (typeof raw.specifications === 'string' && raw.specifications.trim().startsWith('{')) {
      try {
        specifications = JSON.parse(raw.specifications);
      } catch {}
    }

    const ratingRaw = raw.rating;
    const rating =
      ratingRaw !== undefined && ratingRaw !== '' && !isNaN(Number(ratingRaw))
        ? Math.min(5, Math.max(0, Number(ratingRaw)))
        : null;
    const numReviews =
      raw.numReviews !== undefined && raw.numReviews !== '' && !isNaN(Number(raw.numReviews))
        ? Math.max(0, Number(raw.numReviews))
        : 0;

    return {
      data: {
        sku,
        title,
        description,
        brand,
        modelNumber,
        modelName: modelNumber,
        categoryName,
        categorySlug: toSlug(categoryName),
        subcategory,
        originalPrice: mrp,
        price: sellingPrice,
        studentPrice: !isNaN(studentPrice) && studentPrice >= 0 ? studentPrice : sellingPrice,
        discountPercent: mrp > sellingPrice ? Math.round(((mrp - sellingPrice) / mrp) * 100) : 0,
        stock,
        inStock: stock > 0,
        verifiedStock,
        color: String(raw.color || '').trim(),
        size: String(raw.size || '').trim(),
        image: primaryImage,
        images,
        tags,
        specifications,
        rating,
        numReviews,
        sellerName: String(raw.sellerName || raw.seller || 'NEXO Verified Retail').trim(),
        warrantyInfo: String(raw.warrantyInfo || raw.warranty || '').trim(),
        deliveryInfo: String(raw.deliveryInfo || raw.delivery || '').trim(),
        sourceProvider: String(raw.sourceProvider || raw.source || 'bulk_import').trim(),
        sourceExternalId: String(raw.sourceExternalId || raw.externalId || flipkartProductId || '').trim(),
        ...(flipkartProductId ? { flipkartProductId } : {}),
        affiliateUrl: String(raw.affiliateUrl || raw.productUrl || '').trim(),
        variants: Array.isArray(raw.variants) ? raw.variants : [],
      },
    };
  }

  /**
   * Create and run a Bulk Import Job in background batches (supports 10,000+ rows)
   */
  async createAndStartImportJob({
    rows,
    filename,
    fileType,
    duplicateMode = 'skip', // 'skip' | 'update'
    supplierId = null,
    userId = null,
    sourceOverride = null,
  }) {
    const jobId = `IMP-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const job = await ImportJob.create({
      jobId,
      filename: filename || 'catalog_upload',
      fileType,
      supplierId,
      status: 'queued',
      totalRows: rows.length,
      startedAt: new Date(),
      createdBy: userId,
    });

    // Run asynchronously when large, or await if small (<= 50 rows) so UI/tests get instant feedback
    if (rows.length <= 50) {
      await this.processImportJob(jobId, rows, { duplicateMode, supplierId, sourceOverride });
      return ImportJob.findOne({ jobId });
    }

    setImmediate(() => {
      this.processImportJob(jobId, rows, { duplicateMode, supplierId, sourceOverride }).catch((err) => {
        console.error(`❌ ImportJob ${jobId} failed:`, err);
      });
    });

    return job;
  }

  /**
   * Process rows in batches, track duplicates, failed rows, PriceHistory, Inventory & Meilisearch sync
   */
  async processImportJob(jobId, rows, { duplicateMode = 'skip', supplierId = null, sourceOverride = null } = {}) {
    await ImportJob.updateOne({ jobId }, { $set: { status: 'processing', startedAt: new Date() } });

    // Preload category, brand, and seller caches to minimize Mongo round-trips during 10k imports
    const categoryCache = new Map();
    const allCats = await Category.find({});
    allCats.forEach((c) => {
      if (c.level === 0) categoryCache.set(c.name.toLowerCase(), c);
      categoryCache.set(`${c.level}:${c.name.toLowerCase()}`, c);
    });

    const brandCache = new Map();
    const allBrands = await Brand.find({});
    allBrands.forEach((b) => brandCache.set(b.name.toLowerCase(), b));

    const defaultSeller = await Seller.findOne({ code: 'NEXO_VERIFIED_RETAIL' });

    let processedRows = 0;
    let successCount = 0;
    let updatedCount = 0;
    let duplicateCount = 0;
    let failedCount = 0;
    let indexedCount = 0;
    const duplicateSkus = [];
    const failedRecords = [];

    for (let start = 0; start < rows.length; start += BATCH_SIZE) {
      const chunk = rows.slice(start, start + BATCH_SIZE);
      const productsToIndex = [];

      // Collect SKUs in chunk to detect existing duplicates in one query
      const chunkSkus = chunk
        .map((r) => String(r.sku || r.SKU || r.product_sku || '').trim().toUpperCase())
        .filter(Boolean);
      const existingProducts = await Product.find({ sku: { $in: chunkSkus } });
      const existingBySku = new Map(existingProducts.map((p) => [p.sku, p]));
      const seenSkusInBatch = new Set();

      for (let idx = 0; idx < chunk.length; idx++) {
        const rowNumber = start + idx + 1;
        const raw = chunk[idx];
        if (sourceOverride && !raw.sourceProvider) {
          raw.sourceProvider = sourceOverride;
        }

        const { data, error } = this.validateAndNormalizeRow(raw);
        if (error) {
          failedCount++;
          if (failedRecords.length < 500) {
            failedRecords.push({
              rowNumber,
              sku: String(raw.sku || raw.SKU || ''),
              title: String(raw.title || raw.name || ''),
              error,
              rawRow: raw,
            });
          }
          processedRows++;
          continue;
        }

        // Duplicate within the same file
        if (seenSkusInBatch.has(data.sku)) {
          duplicateCount++;
          if (duplicateSkus.length < 200) duplicateSkus.push(data.sku);
          processedRows++;
          continue;
        }
        seenSkusInBatch.add(data.sku);

        const existing = existingBySku.get(data.sku);
        if (existing && duplicateMode === 'skip') {
          duplicateCount++;
          if (duplicateSkus.length < 200) duplicateSkus.push(data.sku);
          processedRows++;
          continue;
        }

        try {
          // Ensure Category exists
          let rootCat = categoryCache.get(data.categoryName.toLowerCase());
          if (!rootCat) {
            rootCat = await Category.findOneAndUpdate(
              { slug: data.categorySlug },
              {
                name: data.categoryName,
                slug: data.categorySlug,
                parentCategory: null,
                level: 0,
                path: data.categoryName,
                isActive: true,
              },
              { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
            );
            categoryCache.set(data.categoryName.toLowerCase(), rootCat);
          }

          // Ensure Subcategory exists if specified
          let subCat = null;
          if (data.subcategory) {
            const subKey = `1:${data.subcategory.toLowerCase()}:${rootCat._id}`;
            subCat = categoryCache.get(subKey);
            if (!subCat) {
              const subSlug = `${rootCat.slug}-${toSlug(data.subcategory)}`;
              subCat = await Category.findOneAndUpdate(
                { slug: subSlug },
                {
                  name: data.subcategory,
                  slug: subSlug,
                  parentCategory: rootCat._id,
                  ancestors: [{ _id: rootCat._id, name: rootCat.name, slug: rootCat.slug }],
                  level: 1,
                  path: `${rootCat.name} > ${data.subcategory}`,
                  isActive: true,
                },
                { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
              );
              categoryCache.set(subKey, subCat);
            }
          }

          // Ensure Brand exists
          let brandDoc = null;
          if (data.brand) {
            brandDoc = brandCache.get(data.brand.toLowerCase());
            if (!brandDoc) {
              brandDoc = await Brand.findOneAndUpdate(
                { slug: toSlug(data.brand) },
                { name: data.brand, slug: toSlug(data.brand), isActive: true },
                { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
              );
              brandCache.set(data.brand.toLowerCase(), brandDoc);
            }
          }

          let savedProduct;
          if (existing) {
            const priceChanged =
              existing.price !== data.price || existing.originalPrice !== data.originalPrice;

            Object.assign(existing, {
              ...data,
              category: rootCat._id,
              categoryName: rootCat.name,
              categorySlug: rootCat.slug,
              subcategoryId: subCat ? subCat._id : null,
              subcategory: subCat ? subCat.name : data.subcategory,
              categoryPath: subCat ? subCat.path : rootCat.name,
              brandId: brandDoc ? brandDoc._id : null,
              sellerId: defaultSeller ? defaultSeller._id : null,
              supplierId,
              lastPriceUpdatedAt: priceChanged ? new Date() : existing.lastPriceUpdatedAt,
              priceStatus: 'verified',
              isSearchable: false, // Re-gated until Meilisearch batch indexing confirms!
            });
            existing.$locals = { skipAutoSync: true };
            savedProduct = await existing.save();

            if (priceChanged) {
              await PriceHistory.create({
                productId: savedProduct._id,
                sku: savedProduct.sku,
                mrp: savedProduct.originalPrice,
                sellingPrice: savedProduct.price,
                discountPercent: savedProduct.discountPercent,
                sourceProvider: savedProduct.sourceProvider,
                supplierId,
                changedBy: jobId,
                reason: 'bulk_import_update',
              });
            }
            updatedCount++;
          } else {
            const prod = new Product({
              ...data,
              category: rootCat._id,
              categoryName: rootCat.name,
              categorySlug: rootCat.slug,
              subcategoryId: subCat ? subCat._id : null,
              subcategory: subCat ? subCat.name : data.subcategory,
              categoryPath: subCat ? subCat.path : rootCat.name,
              brandId: brandDoc ? brandDoc._id : null,
              sellerId: defaultSeller ? defaultSeller._id : null,
              supplierId,
              lastPriceUpdatedAt: new Date(),
              priceStatus: 'verified',
              isSearchable: false, // Only flipped to true once Meilisearch confirms indexing
            });
            prod.$locals = { skipAutoSync: true };
            savedProduct = await prod.save();

            await PriceHistory.create({
              productId: savedProduct._id,
              sku: savedProduct.sku,
              mrp: savedProduct.originalPrice,
              sellingPrice: savedProduct.price,
              discountPercent: savedProduct.discountPercent,
              sourceProvider: savedProduct.sourceProvider,
              supplierId,
              changedBy: jobId,
              reason: 'initial_import',
            });
            successCount++;
          }

          // Upsert Inventory
          await Inventory.findOneAndUpdate(
            { sku: savedProduct.sku },
            {
              productId: savedProduct._id,
              sku: savedProduct.sku,
              quantityAvailable: savedProduct.stock,
              verifiedStock: savedProduct.verifiedStock,
              supplierId,
              lastVerifiedAt: new Date(),
            },
            { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
          );

          // Save embedded variants if provided in JSON/import
          if (Array.isArray(data.variants) && data.variants.length > 0) {
            const colors = new Set();
            const sizes = new Set();
            for (const v of data.variants) {
              if (v.sku && v.sellingPrice > 0) {
                if (v.color) colors.add(v.color);
                if (v.size) sizes.add(v.size);
                await ProductVariant.findOneAndUpdate(
                  { sku: String(v.sku).trim().toUpperCase() },
                  {
                    productId: savedProduct._id,
                    sku: String(v.sku).trim().toUpperCase(),
                    title: v.title || `${savedProduct.title} ${v.color || ''} ${v.size || ''}`.trim(),
                    color: v.color || '',
                    size: v.size || '',
                    storage: v.storage || '',
                    ram: v.ram || '',
                    mrp: Number(v.mrp || savedProduct.originalPrice),
                    sellingPrice: Number(v.sellingPrice),
                    stock: Number(v.stock || 0),
                    inStock: Number(v.stock || 0) > 0,
                    images: Array.isArray(v.images) ? v.images : [],
                    isDefault: Boolean(v.isDefault),
                  },
                  { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
                );
              }
            }
            savedProduct.hasVariants = true;
            savedProduct.availableColors = Array.from(colors);
            savedProduct.availableSizes = Array.from(sizes);
            savedProduct.$locals = { skipAutoSync: true };
            await savedProduct.save();
          }

          productsToIndex.push(savedProduct);
        } catch (err) {
          failedCount++;
          if (failedRecords.length < 500) {
            failedRecords.push({
              rowNumber,
              sku: data.sku,
              title: data.title,
              error: err.message,
              rawRow: raw,
            });
          }
        }

        processedRows++;
      }

      // Batch index chunk into Meilisearch & mark isSearchable = true ONLY on confirmation
      if (productsToIndex.length > 0) {
        try {
          const meiliRes = await meilisearchService.indexProducts(productsToIndex, { waitForCompletion: true });
          indexedCount += meiliRes.indexed || 0;
        } catch (idxErr) {
          console.error(`⚠️ [ImportJob ${jobId}] Meilisearch batch indexing error:`, idxErr.message);
          // Notice isSearchable remains false for this chunk so integrity rule is preserved!
        }
      }

      // Persist incremental job progress
      await ImportJob.updateOne(
        { jobId },
        {
          $set: {
            processedRows,
            successCount,
            updatedCount,
            duplicateCount,
            failedCount,
            indexedCount,
          },
        }
      );
    }

    const finalStatus =
      failedCount === rows.length && rows.length > 0
        ? 'failed'
        : failedCount > 0 || duplicateCount > 0
        ? 'partial'
        : 'completed';

    await ImportJob.updateOne(
      { jobId },
      {
        $set: {
          status: finalStatus,
          processedRows,
          successCount,
          updatedCount,
          duplicateCount,
          failedCount,
          indexedCount,
          duplicateSkus,
          failedRecords,
          completedAt: new Date(),
        },
      }
    );
  }

  /**
   * Retry failed rows from a previous ImportJob
   */
  async retryFailedRows(jobId, userId = null) {
    const prevJob = await ImportJob.findOne({ jobId });
    if (!prevJob) throw new Error('Import job not found');
    const retryRows = (prevJob.failedRecords || []).map((f) => f.rawRow).filter(Boolean);
    if (retryRows.length === 0) {
      throw new Error('No retryable failed rows found in this import job.');
    }
    return this.createAndStartImportJob({
      rows: retryRows,
      filename: `retry_${prevJob.filename}`,
      fileType: prevJob.fileType,
      duplicateMode: 'update',
      supplierId: prevJob.supplierId,
      userId,
    });
  }

  /**
   * Export catalog as CSV or JSON
   */
  async exportProducts({ format = 'csv', category } = {}) {
    const filter = { isActive: true };
    if (category && category !== 'All') filter.categoryName = category;

    const products = await Product.find(filter).sort({ createdAt: -1 }).lean();

    if (format === 'json') {
      return {
        contentType: 'application/json',
        filename: `nexo_catalog_${Date.now()}.json`,
        body: JSON.stringify(products, null, 2),
      };
    }

    const exportRows = products.map((p) => ({
      sku: p.sku || '',
      title: p.title || '',
      brand: p.brand || '',
      modelNumber: p.modelNumber || '',
      categoryName: p.categoryName || '',
      subcategory: p.subcategory || '',
      originalPrice: p.originalPrice,
      price: p.price,
      discountPercent: p.discountPercent || 0,
      stock: p.stock || 0,
      inStock: p.inStock ? 'true' : 'false',
      priceStatus: p.priceStatus || 'verified',
      sellerName: p.sellerName || '',
      sourceProvider: p.sourceProvider || '',
      image: p.image || '',
      isSearchable: p.isSearchable ? 'true' : 'false',
      lastPriceUpdatedAt: p.lastPriceUpdatedAt ? new Date(p.lastPriceUpdatedAt).toISOString() : '',
    }));

    const ws = XLSX.utils.json_to_sheet(exportRows);
    const csv = XLSX.utils.sheet_to_csv(ws);
    return {
      contentType: 'text/csv',
      filename: `nexo_catalog_${Date.now()}.csv`,
      body: csv,
    };
  }
}

module.exports = new ImportService();
