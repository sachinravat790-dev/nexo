const express = require('express');
const router = express.Router();
const {
  searchProducts,
  getSuggestions,
  getPopularSearches,
  getRecentSearches,
} = require('../controllers/searchController');
const { optionalAuth } = require('../middleware/optionalAuth');

// 1. GET /api/search?q=&category=&brand=&minPrice=&maxPrice=&rating=&inStock=&color=&sort=&page=&limit=
router.get('/', optionalAuth, searchProducts);

// 2. GET /api/search/suggestions?q=
router.get('/suggestions', getSuggestions);

// 3. GET /api/search/popular
router.get('/popular', getPopularSearches);

// 4. GET /api/search/recent
router.get('/recent', optionalAuth, getRecentSearches);

module.exports = router;
