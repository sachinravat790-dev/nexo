const { meiliClient, INDEX_NAME, formatProductForIndex } = require('../config/meilisearch');
const mongoose = require('mongoose');

class MeilisearchService {
  constructor() {
    this.index = meiliClient.index(INDEX_NAME);
  }

  /**
   * Health check
   */
  async isHealthy() {
    try {
      const health = await meiliClient.health();
      return health.status === 'available';
    } catch {
      return false;
    }
  }

  /**
   * Add or update products batch and confirm indexing before marking searchable
   */
  async indexProducts(products, { waitForCompletion = true } = {}) {
    if (!products || products.length === 0) return { indexed: 0 };
    try {
      const activeProducts = products.filter((p) => p && p.isActive !== false);
      if (activeProducts.length === 0) return { indexed: 0 };

      const documents = activeProducts.map((p) => formatProductForIndex(p));
      const task = await this.index.addDocuments(documents, { primaryKey: 'id' });

      if (waitForCompletion && task?.taskUid != null) {
        const result = await meiliClient.tasks.waitForTask(task.taskUid);
        if (result.status !== 'succeeded') {
          throw new Error(`Meilisearch indexing failed: ${result.error?.message || result.status}`);
        }
      }

      // Mark indexed products as searchable in MongoDB only after indexing succeeds
      if (mongoose.connection.readyState === 1) {
        const Product = require('../models/Product');
        const ids = activeProducts
          .map((p) => p._id || p.id)
          .filter((id) => mongoose.Types.ObjectId.isValid(id));
        if (ids.length > 0) {
          await Product.updateMany(
            { _id: { $in: ids } },
            { $set: { isSearchable: true, searchIndexedAt: new Date() } }
          );
        }
      }

      return { indexed: documents.length, task };
    } catch (err) {
      console.error('❌ Meilisearch indexProducts error:', err.message);
      throw err;
    }
  }

  /**
   * Remove single product from index
   */
  async deleteProduct(productId) {
    try {
      return await this.index.deleteDocument(productId.toString());
    } catch (err) {
      console.warn(`⚠️ Could not delete ${productId} from Meilisearch:`, err.message);
    }
  }

  /**
   * Execute Advanced Search with Meilisearch
   */
  async search({
    q = '',
    category,
    subcategory,
    brand,
    minPrice,
    maxPrice,
    rating,
    discount,
    inStock,
    color,
    sort,
    page = 1,
    limit = 16,
  }) {
    const filters = ['isActive = true'];

    // Category filter
    if (category && category !== 'All') {
      filters.push(`(categoryName = "${category}" OR categorySlug = "${category.toLowerCase()}")`);
    }

    // Subcategory filter
    if (subcategory && subcategory !== 'All') {
      filters.push(`subcategory = "${subcategory}"`);
    }

    // Brand filter (support multiple or single)
    if (brand && brand !== 'All') {
      if (Array.isArray(brand)) {
        const brandFilters = brand.map((b) => `brand = "${b}"`).join(' OR ');
        filters.push(`(${brandFilters})`);
      } else {
        filters.push(`brand = "${brand}"`);
      }
    }

    // Min / Max Price
    if (minPrice != null && !isNaN(Number(minPrice))) {
      filters.push(`price >= ${Number(minPrice)}`);
    }
    if (maxPrice != null && !isNaN(Number(maxPrice))) {
      filters.push(`price <= ${Number(maxPrice)}`);
    }

    // Minimum discount percentage
    if (discount != null && !isNaN(Number(discount))) {
      filters.push(`discountPercent >= ${Number(discount)}`);
    }

    // Rating (e.g. 4★ & above)
    if (rating != null && !isNaN(Number(rating))) {
      filters.push(`rating >= ${Number(rating)}`);
    }

    // Stock availability
    if (inStock === true || inStock === 'true') {
      filters.push(`inStock = true`);
    }

    // Color filter
    if (color && color !== 'All') {
      filters.push(`(color = "${color}" OR availableColors = "${color}")`);
    }

    const filterString = filters.join(' AND ');

    // Sort order
    const sortArray = [];
    if (sort === 'price_asc' || sort === 'price-low') {
      sortArray.push('price:asc');
    } else if (sort === 'price_desc' || sort === 'price-high') {
      sortArray.push('price:desc');
    } else if (sort === 'rating_desc' || sort === 'rating') {
      sortArray.push('rating:desc');
    } else if (sort === 'discount_desc') {
      sortArray.push('discountPercent:desc');
    } else if (sort === 'newest') {
      sortArray.push('createdAt:desc');
    }

    const offset = (Math.max(1, Number(page)) - 1) * Number(limit);

    const searchParams = {
      offset,
      limit: Number(limit),
      facets: ['categoryName', 'subcategory', 'brand', 'color', 'inStock'],
      attributesToHighlight: ['title', 'brand', 'categoryName', 'modelNumber'],
      highlightPreTag: '<mark style="background-color: #FEF08A; font-weight: bold; border-radius: 2px; padding: 0 2px;">',
      highlightPostTag: '</mark>',
    };

    if (filterString) {
      searchParams.filter = filterString;
    }
    if (sortArray.length > 0) {
      searchParams.sort = sortArray;
    }

    const searchResult = await this.index.search(q || '', searchParams);

    const totalHits = searchResult.estimatedTotalHits || searchResult.totalHits || 0;
    const totalPages = Math.ceil(totalHits / Number(limit)) || 1;

    return {
      hits: searchResult.hits.map((h) => ({
        ...h,
        _id: h.id || h._id,
      })),
      totalHits,
      page: Number(page),
      limit: Number(limit),
      totalPages,
      query: q,
      facetDistribution: searchResult.facetDistribution || {},
      processingTimeMs: searchResult.processingTimeMs,
    };
  }

  /**
   * Fast Autocomplete Suggestions
   */
  async getSuggestions(query = '', limit = 8) {
    if (!query || !query.trim()) {
      return [];
    }

    const cleanQuery = query.trim();
    const result = await this.index.search(cleanQuery, {
      limit: Number(limit),
      filter: 'isActive = true',
      attributesToSearchOn: ['title', 'brand', 'sku', 'modelNumber', 'categoryName', 'subcategory', 'tags'],
      attributesToRetrieve: ['id', '_id', 'sku', 'title', 'brand', 'modelNumber', 'price', 'originalPrice', 'discountPercent', 'image', 'categoryName', 'subcategory', 'rating'],
      attributesToHighlight: ['title', 'brand'],
      highlightPreTag: '<span style="color: #2563EB; font-weight: 700;">',
      highlightPostTag: '</span>',
    });

    return result.hits.map((hit) => ({
      id: hit.id || hit._id,
      title: hit.title,
      highlightedTitle: hit._formatted?.title || hit.title,
      brand: hit.brand,
      price: hit.price,
      originalPrice: hit.originalPrice,
      image: hit.image,
      categoryName: hit.categoryName,
      rating: hit.rating,
    }));
  }
}

module.exports = new MeilisearchService();
