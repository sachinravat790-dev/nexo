const meilisearchService = require('../services/meilisearchService');
const { parseNaturalLanguageQuery } = require('../utils/queryParser');
const Product = require('../models/Product');
const User = require('../models/User');

const POPULAR_SEARCH_QUERIES = [
  { label: 'Laptops under 50000', query: 'laptop under 50000', category: 'Laptops' },
  { label: 'boAt Rockerz Headphones', query: 'boat headphone', category: 'Audio & Wearables' },
  { label: 'Hero Sprint Gear Cycle', query: 'hero cycle', category: 'Cycles & Fitness' },
  { label: 'Canon DSLR & 4K Cameras', query: 'canon camera', category: 'Cameras & Photography' },
  { label: 'Puma & Nike College Shoes', query: 'shoes', category: 'Footwear & Shoes' },
  { label: 'Noise Smartwatch', query: 'noise smartwatch', category: 'Watches & Wearables' },
  { label: 'Philips Beard Trimmers', query: 'philips trimmer', category: 'Personal Grooming' },
  { label: 'Bajaj Table Fans & Kettles', query: 'table fan', category: 'Hostel Appliances' },
  { label: 'Levi’s Denim Jeans', query: 'levis jeans', category: 'Fashion & Apparel' },
  { label: 'SG Cricket Bats', query: 'cricket bat', category: 'Sports & Fitness' },
  { label: 'Milton Insulated Thermal Flask', query: 'milton bottle', category: 'Study & Stationery' },
  { label: 'Apple iPhone 13 & 15', query: 'iphone', category: 'Mobiles & Accessories' },
];

/**
 * MongoDB Fallback Search Engine (when Meilisearch is starting up or unavailable)
 */
async function fallbackMongoSearch({ q, category, subcategory, brand, minPrice, maxPrice, rating, discount, inStock, color, sort, page = 1, limit = 16 }) {
  const query = { isActive: true };

  if (q && q.trim()) {
    const regex = new RegExp(q.trim().replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&'), 'i');
    query.$or = [
      { title: regex },
      { brand: regex },
      { sku: regex },
      { modelNumber: regex },
      { categoryName: regex },
      { subcategory: regex },
      { tags: regex },
      { description: regex },
      { modelName: regex },
    ];
  }

  if (category && category !== 'All') {
    query.categoryName = new RegExp(category.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&'), 'i');
  }

  if (subcategory && subcategory !== 'All') {
    query.subcategory = new RegExp(subcategory.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&'), 'i');
  }

  if (brand && brand !== 'All') {
    if (Array.isArray(brand)) {
      query.brand = { $in: brand.map((b) => new RegExp(`^${b}$`, 'i')) };
    } else {
      query.brand = new RegExp(`^${brand}$`, 'i');
    }
  }

  if (minPrice != null || maxPrice != null) {
    query.price = {};
    if (minPrice != null && !isNaN(minPrice)) query.price.$gte = Number(minPrice);
    if (maxPrice != null && !isNaN(maxPrice)) query.price.$lte = Number(maxPrice);
  }

  if (discount != null && !isNaN(discount)) {
    query.discountPercent = { $gte: Number(discount) };
  }

  if (rating != null && !isNaN(rating)) {
    query.rating = { $gte: Number(rating) };
  }

  if (inStock === true || inStock === 'true') {
    query.stock = { $gt: 0 };
  }

  if (color && color !== 'All') {
    query.color = new RegExp(color, 'i');
  }

  let sortOption = { createdAt: -1 };
  if (sort === 'price_asc' || sort === 'price-low') sortOption = { price: 1 };
  else if (sort === 'price_desc' || sort === 'price-high') sortOption = { price: -1 };
  else if (sort === 'rating_desc' || sort === 'rating') sortOption = { rating: -1 };
  else if (sort === 'discount_desc') sortOption = { discountPercent: -1 };

  const skip = (Math.max(1, Number(page)) - 1) * Number(limit);
  const total = await Product.countDocuments(query);
  const products = await Product.find(query).sort(sortOption).skip(skip).limit(Number(limit));

  return {
    hits: products,
    totalHits: total,
    page: Number(page),
    limit: Number(limit),
    totalPages: Math.ceil(total / Number(limit)) || 1,
    query: q,
    facetDistribution: {},
    engine: 'mongodb_fallback',
  };
}

// @desc    Advanced Smart Product Search
// @route   GET /api/search
exports.searchProducts = async (req, res) => {
  try {
    const {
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
    } = req.query;

    // 1. Natural Language Price & Intent Parsing
    // e.g. "Laptop under 50000" -> text: "Laptop", maxPrice: 50000
    const parsed = parseNaturalLanguageQuery(q);
    const searchKeyword = parsed.cleanText;

    // Effective Price Filters (query param takes precedence, then NLP)
    const effectiveMinPrice = minPrice != null ? minPrice : parsed.minPrice;
    const effectiveMaxPrice = maxPrice != null ? maxPrice : parsed.maxPrice;

    let searchResult;
    let engineUsed = 'meilisearch';

    try {
      const isMeiliUp = await meilisearchService.isHealthy();
      if (isMeiliUp) {
        searchResult = await meilisearchService.search({
          q: searchKeyword,
          category,
          subcategory,
          brand,
          minPrice: effectiveMinPrice,
          maxPrice: effectiveMaxPrice,
          rating,
          discount,
          inStock,
          color,
          sort,
          page,
          limit,
        });
      } else {
        throw new Error('Meilisearch unavailable');
      }
    } catch (meiliErr) {
      console.warn('⚠️ Meilisearch query failed, switching to MongoDB fallback:', meiliErr.message);
      searchResult = await fallbackMongoSearch({
        q: searchKeyword,
        category,
        subcategory,
        brand,
        minPrice: effectiveMinPrice,
        maxPrice: effectiveMaxPrice,
        rating,
        discount,
        inStock,
        color,
        sort,
        page,
        limit,
      });
      engineUsed = 'mongodb_fallback';
    }

    // 2. Save to User's Recent Searches if Authenticated
    if (req.user && q && q.trim()) {
      try {
        await User.findByIdAndUpdate(req.user._id, {
          $pull: { recentSearches: q.trim() },
        });
        await User.findByIdAndUpdate(req.user._id, {
          $push: {
            recentSearches: {
              $each: [q.trim()],
              $slice: -10, // Keep last 10
            },
          },
        });
      } catch (err) {}
    }

    return res.status(200).json({
      success: true,
      query: searchKeyword,
      originalQuery: q,
      isPriceQuery: parsed.isPriceQuery,
      appliedFilters: {
        category: category || 'All',
        brand: brand || 'All',
        minPrice: effectiveMinPrice,
        maxPrice: effectiveMaxPrice,
        rating: rating || null,
        inStock: inStock === 'true' || inStock === true,
        sort: sort || 'relevance',
      },
      total: searchResult.totalHits,
      page: Number(page),
      limit: Number(limit),
      totalPages: searchResult.totalPages,
      facets: searchResult.facetDistribution,
      products: searchResult.hits,
      engine: engineUsed,
    });
  } catch (error) {
    console.error('❌ Search Controller Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to execute search. Please try again.',
      error: error.message,
    });
  }
};

// @desc    Real-time Autocomplete Suggestions
// @route   GET /api/search/suggestions
exports.getSuggestions = async (req, res) => {
  try {
    const { q = '', limit = 8 } = req.query;

    if (!q || !q.trim()) {
      return res.status(200).json({ success: true, suggestions: [] });
    }

    // Parse NLP in case user types "laptop under..."
    const { cleanText } = parseNaturalLanguageQuery(q);
    const queryTerm = cleanText || q.trim();

    try {
      const isMeiliUp = await meilisearchService.isHealthy();
      if (isMeiliUp) {
        const suggestions = await meilisearchService.getSuggestions(queryTerm, limit);
        return res.status(200).json({
          success: true,
          suggestions,
          engine: 'meilisearch',
        });
      }
    } catch (err) {}

    // Fallback autocomplete via MongoDB
    const regex = new RegExp(queryTerm.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&'), 'i');
    const dbHits = await Product.find({
      $or: [{ title: regex }, { brand: regex }, { categoryName: regex }, { tags: regex }],
    })
      .select('title brand price originalPrice image categoryName rating')
      .limit(Number(limit));

    const suggestions = dbHits.map((h) => ({
      id: h._id,
      title: h.title,
      highlightedTitle: h.title,
      brand: h.brand,
      price: h.price,
      originalPrice: h.originalPrice,
      image: h.image,
      categoryName: h.categoryName,
      rating: h.rating,
    }));

    return res.status(200).json({
      success: true,
      suggestions,
      engine: 'mongodb_fallback',
    });
  } catch (error) {
    console.error('❌ Autocomplete suggestions error:', error);
    return res.status(200).json({ success: true, suggestions: [] });
  }
};

// @desc    Popular Campus Searches
// @route   GET /api/search/popular
exports.getPopularSearches = async (req, res) => {
  return res.status(200).json({
    success: true,
    popular: POPULAR_SEARCH_QUERIES,
  });
};

// @desc    Recent Searches for Logged-In User
// @route   GET /api/search/recent
exports.getRecentSearches = async (req, res) => {
  try {
    if (req.user && req.user._id) {
      const user = await User.findById(req.user._id).select('recentSearches');
      return res.status(200).json({
        success: true,
        recent: user?.recentSearches ? user.recentSearches.reverse() : [],
      });
    }
    return res.status(200).json({ success: true, recent: [] });
  } catch (error) {
    return res.status(200).json({ success: true, recent: [] });
  }
};
