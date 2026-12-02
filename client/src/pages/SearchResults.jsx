import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  Filter,
  ChevronDown,
  ChevronUp,
  Star,
  ShoppingCart,
  Zap,
  Heart,
  Check,
  X,
  RotateCcw,
  SlidersHorizontal,
  ChevronRight,
  ArrowRight,
  Tag,
  Search,
  Sparkles
} from 'lucide-react';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';
import { useCart } from '../context/CartContext';
import apiClient from '../api/apiClient';

export default function SearchResults() {
  const location = useLocation();
  const navigate = useNavigate();
  const { addToCart } = useCart();

  // Search and filter state
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [facets, setFacets] = useState({});
  const [engineUsed, setEngineUsed] = useState('meilisearch');

  // Active Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedBrands, setSelectedBrands] = useState([]);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState(null);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState('relevance');

  // UI state
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [addedItemMap, setAddedItemMap] = useState({});
  const [wishlistMap, setWishlistMap] = useState({});
  const [dynamicCategories, setDynamicCategories] = useState(['All']);

  useEffect(() => {
    apiClient
      .get('/catalog/categories')
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data?.tree)) {
          setDynamicCategories(['All', ...res.data.tree.map((c) => c.name)]);
        }
      })
      .catch(() => {});
  }, []);

  // Sync state from URL query parameters
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const q = params.get('q') || '';
    const cat = params.get('category') || 'All';
    const brands = params.getAll('brand');
    const minP = params.get('minPrice') || '';
    const maxP = params.get('maxPrice') || '';
    const rating = params.get('rating') ? Number(params.get('rating')) : null;
    const stock = params.get('inStock') === 'true';
    const sort = params.get('sort') || 'relevance';
    const page = params.get('page') ? Number(params.get('page')) : 1;

    setSearchQuery(q);
    setSelectedCategory(cat);
    setSelectedBrands(brands);
    setMinPrice(minP);
    setMaxPrice(maxP);
    setMinRating(rating);
    setInStockOnly(stock);
    setSortBy(sort);
    setCurrentPage(page);

    fetchSearchResults({ q, cat, brands, minP, maxP, rating, stock, sort, page });
  }, [location.search]);

  // Execute API Request
  const fetchSearchResults = ({ q, cat, brands, minP, maxP, rating, stock, sort, page }) => {
    setLoading(true);
    const apiParams = new URLSearchParams();
    if (q) apiParams.append('q', q);
    if (cat && cat !== 'All') apiParams.append('category', cat);
    if (brands && brands.length > 0) {
      brands.forEach((b) => apiParams.append('brand', b));
    }
    if (minP) apiParams.append('minPrice', minP);
    if (maxP) apiParams.append('maxPrice', maxP);
    if (rating) apiParams.append('rating', rating);
    if (stock) apiParams.append('inStock', 'true');
    if (sort) apiParams.append('sort', sort);
    apiParams.append('page', page || 1);
    apiParams.append('limit', 16);

    apiClient
      .get(`/search?${apiParams.toString()}`)
      .then((res) => {
        if (res.data.success) {
          setProducts(res.data.products || []);
          setTotalCount(res.data.total || 0);
          setTotalPages(res.data.totalPages || 1);
          setFacets(res.data.facets || {});
          setEngineUsed(res.data.engine || 'meilisearch');
        }
      })
      .catch((err) => {
        console.error('Search API error:', err);
      })
      .finally(() => setLoading(false));
  };

  // Push new filter state to URL (ensures shareable links & browser history)
  const applyFiltersToUrl = (updates = {}) => {
    const params = new URLSearchParams(location.search);

    const q = updates.q !== undefined ? updates.q : searchQuery;
    const cat = updates.category !== undefined ? updates.category : selectedCategory;
    const brands = updates.brands !== undefined ? updates.brands : selectedBrands;
    const minP = updates.minPrice !== undefined ? updates.minPrice : minPrice;
    const maxP = updates.maxPrice !== undefined ? updates.maxPrice : maxPrice;
    const rating = updates.rating !== undefined ? updates.rating : minRating;
    const stock = updates.inStock !== undefined ? updates.inStock : inStockOnly;
    const sort = updates.sort !== undefined ? updates.sort : sortBy;
    const page = updates.page !== undefined ? updates.page : 1;

    const newParams = new URLSearchParams();
    if (q) newParams.set('q', q);
    if (cat && cat !== 'All') newParams.set('category', cat);
    if (brands && brands.length > 0) {
      brands.forEach((b) => newParams.append('brand', b));
    }
    if (minP) newParams.set('minPrice', minP);
    if (maxP) newParams.set('maxPrice', maxP);
    if (rating) newParams.set('rating', rating);
    if (stock) newParams.set('inStock', 'true');
    if (sort && sort !== 'relevance') newParams.set('sort', sort);
    if (page && page > 1) newParams.set('page', page);

    navigate(`/search?${newParams.toString()}`);
  };

  // Brand toggle
  const handleBrandToggle = (brandName) => {
    const exists = selectedBrands.includes(brandName);
    const updated = exists
      ? selectedBrands.filter((b) => b !== brandName)
      : [...selectedBrands, brandName];
    applyFiltersToUrl({ brands: updated, page: 1 });
  };

  // Add to cart with feedback
  const handleAddToCart = (e, product) => {
    e.stopPropagation();
    addToCart(product);
    setAddedItemMap((prev) => ({ ...prev, [product._id]: true }));
    setTimeout(() => {
      setAddedItemMap((prev) => ({ ...prev, [product._id]: false }));
    }, 1200);
  };

  // Wishlist toggle
  const handleWishlistToggle = (e, id) => {
    e.stopPropagation();
    setWishlistMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Reset all filters
  const handleClearAllFilters = () => {
    navigate(searchQuery ? `/search?q=${encodeURIComponent(searchQuery)}` : '/search');
  };

  // Dynamic brand options from Meilisearch facets + fallback
  const facetBrands = facets?.brand ? Object.keys(facets.brand) : [];
  const filterBrandOptions =
    facetBrands.length > 0
      ? [...new Set([...selectedBrands, ...facetBrands])]
      : [
          'Apple', 'Samsung', 'Redmi', 'boAt', 'Sony', 'Canon', 'Hero', 'Firefox',
          'Puma', 'Asian', 'Nike', 'Philips', 'Logitech', 'Bajaj', 'Pigeon',
          'Milton', 'Noise', 'Classmate', "Levi's", 'Roadster', 'SG', 'Boldfit',
        ];

  const categoryOptions = dynamicCategories;

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#F1F3F6', display: 'flex', flexDirection: 'column' }}>
      <Navbar />

      <main style={{ maxWidth: '1440px', margin: '0 auto', width: '100%', padding: '16px 14px', flex: 1 }}>

        {/* 1. Top Breadcrumb & Engine Status */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '0.8rem',
          color: '#878787',
          marginBottom: '12px',
          flexWrap: 'wrap',
          gap: '8px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Link to="/" style={{ color: '#878787', textDecoration: 'none' }}>Home</Link>
            <ChevronRight size={12} />
            <span style={{ color: '#212121', fontWeight: '600' }}>
              Search {searchQuery ? `"${searchQuery}"` : 'Products'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{
              fontSize: '0.72rem',
              backgroundColor: engineUsed === 'meilisearch' ? '#ECFDF5' : '#FFFBEB',
              color: engineUsed === 'meilisearch' ? '#059669' : '#D97706',
              border: `1px solid ${engineUsed === 'meilisearch' ? '#A7F3D0' : '#FDE68A'}`,
              padding: '2px 8px',
              borderRadius: '9999px',
              fontWeight: '700',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}>
              <Zap size={10} />
              {engineUsed === 'meilisearch' ? 'Meilisearch Fast Engine (<10ms)' : 'MongoDB Database Fallback'}
            </span>
          </div>
        </div>

        {/* 2. Main Search Workspace: 2-Column (Sidebar Filters + Results Grid) */}
        <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>

          {/* ================= LEFT SIDEBAR FILTERS (FLIPKART STYLE) ================= */}
          <aside style={{
            width: '280px',
            backgroundColor: '#FFFFFF',
            borderRadius: '4px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
            padding: '16px',
            flexShrink: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: '18px'
          }}>
            {/* Sidebar Header */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid #F1F3F6',
              paddingBottom: '10px'
            }}>
              <span style={{ fontSize: '1.05rem', fontWeight: '700', color: '#212121' }}>Filters</span>
              {(selectedCategory !== 'All' || selectedBrands.length > 0 || minPrice || maxPrice || minRating || inStockOnly) && (
                <button
                  onClick={handleClearAllFilters}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#2874F0',
                    fontSize: '0.82rem',
                    fontWeight: '700',
                    cursor: 'pointer'
                  }}
                >
                  CLEAR ALL
                </button>
              )}
            </div>

            {/* Filter Group: Categories */}
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: '700', color: '#212121', marginBottom: '8px', textTransform: 'uppercase' }}>
                Categories
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '200px', overflowY: 'auto' }}>
                {categoryOptions.map((cat) => (
                  <div
                    key={cat}
                    onClick={() => applyFiltersToUrl({ category: cat, page: 1 })}
                    style={{
                      padding: '5px 8px',
                      borderRadius: '4px',
                      fontSize: '0.84rem',
                      cursor: 'pointer',
                      fontWeight: selectedCategory === cat ? '700' : '500',
                      color: selectedCategory === cat ? '#2874F0' : '#475569',
                      backgroundColor: selectedCategory === cat ? '#EFF6FF' : 'transparent',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}
                  >
                    <span>{cat}</span>
                    {selectedCategory === cat && <Check size={14} color="#2874F0" />}
                  </div>
                ))}
              </div>
            </div>

            {/* Filter Group: Price Range */}
            <div style={{ borderTop: '1px solid #F1F3F6', paddingTop: '14px' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: '700', color: '#212121', marginBottom: '10px', textTransform: 'uppercase' }}>
                Price Range (₹)
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="number"
                  placeholder="Min"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '6px 8px',
                    border: '1px solid #CBD5E1',
                    borderRadius: '4px',
                    fontSize: '0.82rem'
                  }}
                />
                <span style={{ color: '#94A3B8' }}>to</span>
                <input
                  type="number"
                  placeholder="Max"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '6px 8px',
                    border: '1px solid #CBD5E1',
                    borderRadius: '4px',
                    fontSize: '0.82rem'
                  }}
                />
              </div>
              <button
                onClick={() => applyFiltersToUrl({ minPrice, maxPrice, page: 1 })}
                style={{
                  marginTop: '8px',
                  width: '100%',
                  backgroundColor: '#0F172A',
                  color: '#FFF',
                  border: 'none',
                  borderRadius: '4px',
                  padding: '6px 0',
                  fontSize: '0.78rem',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                Apply Price
              </button>
            </div>

            {/* Filter Group: Brands */}
            <div style={{ borderTop: '1px solid #F1F3F6', paddingTop: '14px' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: '700', color: '#212121', marginBottom: '8px', textTransform: 'uppercase' }}>
                Brand
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '180px', overflowY: 'auto' }}>
                {filterBrandOptions.map((brandName) => {
                  const isChecked = selectedBrands.includes(brandName);
                  return (
                    <label
                      key={brandName}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        fontSize: '0.84rem',
                        color: '#334155',
                        cursor: 'pointer'
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleBrandToggle(brandName)}
                        style={{ cursor: 'pointer' }}
                      />
                      <span>{brandName}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Filter Group: Customer Rating */}
            <div style={{ borderTop: '1px solid #F1F3F6', paddingTop: '14px' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: '700', color: '#212121', marginBottom: '8px', textTransform: 'uppercase' }}>
                Customer Ratings
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {[4, 3].map((starVal) => (
                  <label
                    key={starVal}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '0.82rem',
                      color: '#334155',
                      cursor: 'pointer'
                    }}
                  >
                    <input
                      type="radio"
                      name="rating"
                      checked={minRating === starVal}
                      onChange={() => applyFiltersToUrl({ rating: starVal, page: 1 })}
                    />
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', backgroundColor: '#388E3C', color: '#FFF', padding: '1px 5px', borderRadius: '3px', fontSize: '0.72rem', fontWeight: '700' }}>
                      {starVal}★ & above
                    </span>
                  </label>
                ))}
                {minRating && (
                  <button
                    onClick={() => applyFiltersToUrl({ rating: null, page: 1 })}
                    style={{ background: 'none', border: 'none', color: '#2874F0', fontSize: '0.75rem', cursor: 'pointer', textAlign: 'left', padding: '2px 0' }}
                  >
                    Clear Rating Filter
                  </button>
                )}
              </div>
            </div>

            {/* Filter Group: Availability */}
            <div style={{ borderTop: '1px solid #F1F3F6', paddingTop: '14px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', color: '#334155', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => applyFiltersToUrl({ inStock: e.target.checked, page: 1 })}
                  style={{ cursor: 'pointer' }}
                />
                <span style={{ fontWeight: '600' }}>In Stock Only</span>
              </label>
            </div>

          </aside>

          {/* ================= RIGHT MAIN RESULTS SECTION ================= */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '12px' }}>

            {/* 1. Results Top Bar (Heading + Sorting + Active Filters) */}
            <div style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '4px',
              padding: '14px 18px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px'
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px'
              }}>
                <div>
                  <h1 style={{ fontSize: '1.25rem', fontWeight: '700', color: '#212121', margin: 0 }}>
                    {searchQuery ? `Results for "${searchQuery}"` : selectedCategory !== 'All' ? `${selectedCategory}` : 'All Products'}
                  </h1>
                  <span style={{ fontSize: '0.8rem', color: '#878787' }}>
                    (Showing {products.length} of {totalCount} matching items)
                  </span>
                </div>

                {/* Flipkart Sorting Tab Strip */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem' }}>
                  <span style={{ fontWeight: '700', color: '#212121' }}>Sort By:</span>
                  {[
                    { label: 'Relevance', value: 'relevance' },
                    { label: 'Price -- Low to High', value: 'price_asc' },
                    { label: 'Price -- High to Low', value: 'price_desc' },
                    { label: 'Rating', value: 'rating_desc' },
                    { label: 'Newest First', value: 'newest' },
                  ].map((s) => (
                    <button
                      key={s.value}
                      onClick={() => applyFiltersToUrl({ sort: s.value, page: 1 })}
                      style={{
                        background: 'none',
                        border: 'none',
                        borderBottom: sortBy === s.value ? '2px solid #2874F0' : '2px solid transparent',
                        color: sortBy === s.value ? '#2874F0' : '#475569',
                        fontWeight: sortBy === s.value ? '700' : '500',
                        padding: '4px 6px',
                        cursor: 'pointer',
                        fontSize: '0.82rem'
                      }}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Active Filter Chips */}
              {(selectedCategory !== 'All' || selectedBrands.length > 0 || minPrice || maxPrice || minRating || inStockOnly) && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', paddingTop: '6px', borderTop: '1px solid #F1F3F6' }}>
                  <span style={{ fontSize: '0.74rem', color: '#878787', fontWeight: '700' }}>Active Filters:</span>
                  {selectedCategory !== 'All' && (
                    <span style={{ backgroundColor: '#EEF2FF', color: '#4F46E5', fontSize: '0.76rem', padding: '2px 8px', borderRadius: '9999px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      Category: {selectedCategory}
                      <X size={12} style={{ cursor: 'pointer' }} onClick={() => applyFiltersToUrl({ category: 'All' })} />
                    </span>
                  )}
                  {selectedBrands.map((b) => (
                    <span key={b} style={{ backgroundColor: '#EEF2FF', color: '#4F46E5', fontSize: '0.76rem', padding: '2px 8px', borderRadius: '9999px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      Brand: {b}
                      <X size={12} style={{ cursor: 'pointer' }} onClick={() => handleBrandToggle(b)} />
                    </span>
                  ))}
                  {(minPrice || maxPrice) && (
                    <span style={{ backgroundColor: '#EEF2FF', color: '#4F46E5', fontSize: '0.76rem', padding: '2px 8px', borderRadius: '9999px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      Price: ₹{minPrice || 0} - ₹{maxPrice || '∞'}
                      <X size={12} style={{ cursor: 'pointer' }} onClick={() => applyFiltersToUrl({ minPrice: '', maxPrice: '' })} />
                    </span>
                  )}
                  {minRating && (
                    <span style={{ backgroundColor: '#EEF2FF', color: '#4F46E5', fontSize: '0.76rem', padding: '2px 8px', borderRadius: '9999px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      {minRating}★ & Above
                      <X size={12} style={{ cursor: 'pointer' }} onClick={() => applyFiltersToUrl({ rating: null })} />
                    </span>
                  )}
                  {inStockOnly && (
                    <span style={{ backgroundColor: '#EEF2FF', color: '#4F46E5', fontSize: '0.76rem', padding: '2px 8px', borderRadius: '9999px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      In Stock Only
                      <X size={12} style={{ cursor: 'pointer' }} onClick={() => applyFiltersToUrl({ inStock: false })} />
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* 2. Loading Skeleton State */}
            {loading ? (
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                gap: '16px'
              }}>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <div key={n} style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: '8px',
                    padding: '16px',
                    height: '380px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
                  }}>
                    <div style={{ width: '100%', height: '180px', backgroundColor: '#E2E8F0', borderRadius: '6px', animation: 'pulse 1.2s infinite ease-in-out' }} />
                    <div style={{ height: '16px', backgroundColor: '#E2E8F0', borderRadius: '4px', width: '60%', margin: '12px 0 6px 0' }} />
                    <div style={{ height: '20px', backgroundColor: '#E2E8F0', borderRadius: '4px', width: '90%' }} />
                    <div style={{ height: '24px', backgroundColor: '#E2E8F0', borderRadius: '4px', width: '40%', margin: '12px 0' }} />
                    <div style={{ height: '38px', backgroundColor: '#E2E8F0', borderRadius: '6px', width: '100%' }} />
                  </div>
                ))}
              </div>
            ) : products.length === 0 ? (
              /* 3. Empty State with Alternative Suggestions */
              <div style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '8px',
                padding: '48px 24px',
                textAlign: 'center',
                boxShadow: '0 1px 3px rgba(0,0,0,0.06)'
              }}>
                <div style={{ fontSize: '3rem', marginBottom: '12px' }}>🔍</div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: '700', color: '#212121', marginBottom: '8px' }}>
                  No Products Found {searchQuery ? `for "${searchQuery}"` : ''}
                </h2>
                <p style={{ color: '#64748B', fontSize: '0.88rem', maxWidth: '480px', margin: '0 auto 20px auto', lineHeight: '1.5' }}>
                  Check the spelling of your keywords, remove some filters, or explore our popular campus categories below:
                </p>

                <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap', marginBottom: '24px' }}>
                  {['Laptops under 50000', 'boAt headphones', 'Hero cycle', 'Canon camera', 'Puma shoes', 'Philips trimmer'].map((term) => (
                    <button
                      key={term}
                      onClick={() => navigate(`/search?q=${encodeURIComponent(term)}`)}
                      style={{
                        backgroundColor: '#F1F5F9',
                        border: '1px solid #CBD5E1',
                        borderRadius: '9999px',
                        padding: '6px 14px',
                        fontSize: '0.8rem',
                        fontWeight: '600',
                        color: '#334155',
                        cursor: 'pointer'
                      }}
                    >
                      {term}
                    </button>
                  ))}
                </div>

                <button
                  onClick={handleClearAllFilters}
                  style={{
                    backgroundColor: '#2874F0',
                    color: '#FFF',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '10px 24px',
                    fontSize: '0.88rem',
                    fontWeight: '700',
                    cursor: 'pointer'
                  }}
                >
                  View All Products
                </button>
              </div>
            ) : (
              /* 4. Product Grid */
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                gap: '16px'
              }}>
                {products.map((p) => {
                  const id = p.id || p._id;
                  const discount = p.discountPercent || Math.round((((p.originalPrice || p.price) - p.price) / (p.originalPrice || p.price)) * 100);
                  const isAdded = !!addedItemMap[id];
                  const isWished = !!wishlistMap[id];

                  return (
                    <div
                      key={id}
                      onClick={() => navigate(`/product/${id}`)}
                      style={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E2E8F0',
                        borderRadius: '8px',
                        padding: '14px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        cursor: 'pointer',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                        transition: 'all 0.2s ease',
                        position: 'relative'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.transform = 'translateY(-3px)';
                        e.currentTarget.style.boxShadow = '0 8px 20px rgba(0,0,0,0.08)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.transform = 'translateY(0)';
                        e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.04)';
                      }}
                    >
                      {/* Top Badges & Wishlist */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{
                          fontSize: '0.68rem',
                          fontWeight: '700',
                          backgroundColor: '#EEF2FF',
                          color: '#4F46E5',
                          padding: '2px 6px',
                          borderRadius: '4px'
                        }}>
                          STUDENT DEAL
                        </span>

                        <button
                          onClick={(e) => handleWishlistToggle(e, id)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px' }}
                          title={isWished ? 'Saved' : 'Wishlist'}
                        >
                          <Heart size={16} color={isWished ? '#E11D48' : '#94A3B8'} fill={isWished ? '#E11D48' : 'none'} />
                        </button>
                      </div>

                      {/* Thumbnail Image */}
                      <div style={{ width: '100%', height: '170px', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', margin: '4px 0 10px 0' }}>
                        <img
                          src={p.image || (p.images && p.images[0]) || 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500'}
                          alt={p.title}
                          style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }}
                        />
                      </div>

                      {/* Content Area */}
                      <div>
                        {p.brand && (
                          <div style={{ fontSize: '0.72rem', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>
                            {p.brand}
                          </div>
                        )}

                        <h3 style={{
                          fontSize: '0.88rem',
                          fontWeight: '600',
                          color: '#0F172A',
                          height: '36px',
                          overflow: 'hidden',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          margin: '3px 0'
                        }}>
                          {p.title}
                        </h3>

                        {/* Rating Pill */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', margin: '4px 0' }}>
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '2px',
                            backgroundColor: '#388E3C',
                            color: '#FFF',
                            padding: '1px 5px',
                            borderRadius: '3px',
                            fontSize: '0.72rem',
                            fontWeight: '700'
                          }}>
                            {p.rating || 4.5} <Star size={9} fill="#FFF" />
                          </span>
                          <span style={{ fontSize: '0.75rem', color: '#878787' }}>
                            ({(p.numReviews || 120).toLocaleString('en-IN')})
                          </span>
                        </div>

                        {/* Pricing */}
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '6px' }}>
                          <span style={{ fontSize: '1.25rem', fontWeight: '800', color: '#212121' }}>
                            ₹{(p.price || 0).toLocaleString('en-IN')}
                          </span>
                          <span style={{ fontSize: '0.82rem', color: '#878787', textDecoration: 'line-through' }}>
                            ₹{(p.originalPrice || Math.round(p.price * 1.5)).toLocaleString('en-IN')}
                          </span>
                          <span style={{ fontSize: '0.78rem', color: '#388E3C', fontWeight: '700' }}>
                            {discount}% off
                          </span>
                        </div>
                      </div>

                      {/* Add to Cart Button */}
                      <button
                        onClick={(e) => handleAddToCart(e, p)}
                        style={{
                          marginTop: '12px',
                          width: '100%',
                          backgroundColor: isAdded ? '#16A34A' : '#0F172A',
                          color: '#FFF',
                          borderRadius: '6px',
                          padding: '9px 0',
                          fontSize: '0.82rem',
                          fontWeight: '700',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          border: 'none',
                          cursor: 'pointer',
                          transition: 'background 0.2s'
                        }}
                      >
                        {isAdded ? (
                          <>
                            <Check size={14} />
                            <span>Added to Cart!</span>
                          </>
                        ) : (
                          <>
                            <ShoppingCart size={14} />
                            <span>Add to Cart</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 5. Pagination */}
            {totalPages > 1 && (
              <div style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                gap: '8px',
                marginTop: '20px',
                padding: '16px 0'
              }}>
                <button
                  disabled={currentPage <= 1}
                  onClick={() => applyFiltersToUrl({ page: currentPage - 1 })}
                  style={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #CBD5E1',
                    borderRadius: '4px',
                    padding: '6px 14px',
                    fontSize: '0.84rem',
                    fontWeight: '600',
                    color: currentPage <= 1 ? '#94A3B8' : '#0F172A',
                    cursor: currentPage <= 1 ? 'not-allowed' : 'pointer'
                  }}
                >
                  Previous
                </button>

                {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => i + 1).map((pNum) => (
                  <button
                    key={pNum}
                    onClick={() => applyFiltersToUrl({ page: pNum })}
                    style={{
                      backgroundColor: currentPage === pNum ? '#2874F0' : '#FFFFFF',
                      color: currentPage === pNum ? '#FFFFFF' : '#0F172A',
                      border: '1px solid #CBD5E1',
                      borderRadius: '4px',
                      padding: '6px 12px',
                      fontSize: '0.84rem',
                      fontWeight: '700',
                      cursor: 'pointer'
                    }}
                  >
                    {pNum}
                  </button>
                ))}

                <button
                  disabled={currentPage >= totalPages}
                  onClick={() => applyFiltersToUrl({ page: currentPage + 1 })}
                  style={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #CBD5E1',
                    borderRadius: '4px',
                    padding: '6px 14px',
                    fontSize: '0.84rem',
                    fontWeight: '600',
                    color: currentPage >= totalPages ? '#94A3B8' : '#0F172A',
                    cursor: currentPage >= totalPages ? 'not-allowed' : 'pointer'
                  }}
                >
                  Next
                </button>
              </div>
            )}

          </div>

        </div>

      </main>

      <Footer />
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
    </div>
  );
}
