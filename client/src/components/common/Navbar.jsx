import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Search,
  MapPin,
  ShoppingCart,
  Menu,
  GraduationCap,
  ChevronDown,
  LogOut,
  ArrowUpRight,
  Sparkles,
  X,
  Clock,
  Trash2,
  Star,
  TrendingUp,
  Tag,
  Store,
  ShieldCheck,
  PackagePlus,
  Database,
  BarChart3
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import apiClient from '../../api/apiClient';

const DEFAULT_POPULAR_SEARCHES = [
  { label: 'Laptops under 50000', query: 'laptop under 50000', category: 'Laptops' },
  { label: 'boAt Rockerz & Audio', query: 'boat headphone', category: 'Audio' },
  { label: 'Hero & Firefox Cycles', query: 'cycle', category: 'Fitness' },
  { label: 'Canon DSLR & 4K Cameras', query: 'camera', category: 'Cameras' },
  { label: 'Puma & Nike College Shoes', query: 'shoes', category: 'Footwear' },
  { label: 'Apple iPhone 13 & 15', query: 'iphone', category: 'Mobiles' },
  { label: 'Bajaj Table Fans & Kettles', query: 'table fan', category: 'Appliances' },
  { label: 'Wild Stone Luxury Perfumes', query: 'perfume', category: 'Grooming' },
];

export default function Navbar({ onSearch }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const { totalItems, setIsCartOpen } = useCart();
  const isSellerRole = user?.role === 'seller';
  const isAdminRole = user?.role === 'admin';
  const isMerchant = isSellerRole || isAdminRole;

  const [searchInput, setSearchInput] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState([]);
  const [popularSearches, setPopularSearches] = useState(DEFAULT_POPULAR_SEARCHES);

  const searchContainerRef = useRef(null);
  const suggestionsListRef = useRef(null);

  // Load recent searches from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem('nexo_recent_searches');
      if (stored) {
        setRecentSearches(JSON.parse(stored));
      } else {
        setRecentSearches(['iphone 15', 'laptop under 50000', 'boat rockerz', 'shoes']);
      }
    } catch (e) {
      setRecentSearches([]);
    }

    // Fetch popular searches from API
    apiClient
      .get('/search/popular')
      .then((res) => {
        if (res.data?.success && res.data?.popular?.length > 0) {
          setPopularSearches(res.data.popular);
        }
      })
      .catch(() => {});
  }, []);

  // Sync with URL query parameter
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const searchFromUrl = params.get('q') || params.get('search');
    if (searchFromUrl) {
      setSearchInput(searchFromUrl);
    }
  }, [location.search]);

  // Helper to persist recent search
  const saveRecentSearch = (query) => {
    if (!query || !query.trim()) return;
    const clean = query.trim();
    try {
      const current = JSON.parse(localStorage.getItem('nexo_recent_searches') || '[]');
      const updated = [clean, ...current.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
      localStorage.setItem('nexo_recent_searches', JSON.stringify(updated));
      setRecentSearches(updated);
    } catch (e) {}
  };

  const removeRecentSearch = (e, itemToRemove) => {
    e.stopPropagation();
    try {
      const updated = recentSearches.filter((item) => item !== itemToRemove);
      localStorage.setItem('nexo_recent_searches', JSON.stringify(updated));
      setRecentSearches(updated);
    } catch (e) {}
  };

  const clearAllRecent = (e) => {
    e.stopPropagation();
    localStorage.removeItem('nexo_recent_searches');
    setRecentSearches([]);
  };

  // ⚡ Live Debounced Autocomplete Suggestions (250ms)
  useEffect(() => {
    const query = searchInput.trim();
    if (!query) {
      setSuggestions([]);
      setLoadingSuggestions(false);
      setActiveIndex(-1);
      return;
    }

    setLoadingSuggestions(true);
    const timer = setTimeout(() => {
      apiClient
        .get(`/search/suggestions?q=${encodeURIComponent(query)}&limit=8`)
        .then((res) => {
          if (res.data?.success && Array.isArray(res.data?.suggestions)) {
            setSuggestions(res.data.suggestions);
          } else {
            setSuggestions([]);
          }
        })
        .catch(() => {
          setSuggestions([]);
        })
        .finally(() => {
          setLoadingSuggestions(false);
        });
    }, 250);

    return () => clearTimeout(timer);
  }, [searchInput]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setIsFocused(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Keyboard navigation (ArrowDown, ArrowUp, Enter, Escape)
  const handleKeyDown = (e) => {
    if (!isFocused) return;

    // Total interactive items: 1 (the "search for query" header) + suggestions.length
    const totalSelectable = suggestions.length + 1;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev < totalSelectable - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : totalSelectable - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex === 0) {
        // Selected the "Search across all products" header
        handleSearchSubmit();
      } else if (activeIndex > 0 && suggestions[activeIndex - 1]) {
        // Selected a specific product suggestion
        handleSelectProduct(suggestions[activeIndex - 1]);
      } else {
        handleSearchSubmit();
      }
    } else if (e.key === 'Escape') {
      setIsFocused(false);
      setActiveIndex(-1);
    }
  };

  const handleSearchSubmit = (e) => {
    if (e) e.preventDefault();
    setIsFocused(false);
    setActiveIndex(-1);
    const query = searchInput.trim();
    if (!query) return;

    saveRecentSearch(query);

    if (onSearch) {
      onSearch(query);
    }
    navigate(`/search?q=${encodeURIComponent(query)}`);
  };

  const handleSelectProduct = (product) => {
    setIsFocused(false);
    setActiveIndex(-1);
    saveRecentSearch(product.title);
    navigate(`/product/${product.id || product._id}`);
  };

  const handleSelectQuery = (query) => {
    setSearchInput(query);
    setIsFocused(false);
    setActiveIndex(-1);
    saveRecentSearch(query);
    if (onSearch) {
      onSearch(query);
    }
    navigate(`/search?q=${encodeURIComponent(query)}`);
  };

  const handleClear = () => {
    setSearchInput('');
    setSuggestions([]);
    setActiveIndex(-1);
    if (onSearch) {
      onSearch('');
    }
  };

  return (
    <header style={{ width: '100%', position: 'sticky', top: 0, zIndex: 100 }}>
      {/* 1. Main Flipkart/Amazon Navy Bar */}
      <div
        style={{
          backgroundColor: '#131921',
          padding: '10px 18px',
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
          color: '#FFF',
        }}
      >
        {/* Brand Logo */}
        <Link to="/" style={{ display: 'flex', alignItems: 'center', textDecoration: 'none', padding: '4px 4px' }}>
          <span style={{ fontSize: '1.6rem', fontWeight: '900', letterSpacing: '-0.5px', color: '#FFF' }}>
            nexo
          </span>
        </Link>

        {/* Deliver To Location (Desktop) */}
        <div
          className="hidden md:flex"
          style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', padding: '4px 6px' }}
        >
          <MapPin size={18} color="#CCCCCC" />
          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: '1.2' }}>
            <span style={{ fontSize: '0.72rem', color: '#CCCCCC' }}>Deliver to College</span>
            <span style={{ fontSize: '0.85rem', fontWeight: '700', color: '#FFF' }}>Hostel / Campus</span>
          </div>
        </div>

        {/* Wide Flipkart Search Bar with Real-Time Autocomplete */}
        <div ref={searchContainerRef} style={{ flex: 1, position: 'relative' }}>
          <form
            onSubmit={handleSearchSubmit}
            style={{
              display: 'flex',
              height: '40px',
              borderRadius: '6px',
              overflow: 'hidden',
              backgroundColor: '#FFFFFF',
              boxShadow: isFocused ? '0 0 0 3px #2563EB' : 'none',
              transition: 'box-shadow 0.2s',
              alignItems: 'center',
            }}
          >
            <div
              className="hidden sm:flex"
              style={{
                backgroundColor: '#E6E6E6',
                color: '#333',
                fontSize: '0.75rem',
                padding: '0 10px',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                borderRight: '1px solid #CCC',
                cursor: 'pointer',
                height: '100%',
                userSelect: 'none',
              }}
            >
              <span>All</span>
              <ChevronDown size={14} />
            </div>

            <input
              type="text"
              placeholder="Search NEXO for Laptops under 50000, boAt, Shoes, iPhone, Cycles..."
              value={searchInput}
              onFocus={() => setIsFocused(true)}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={handleKeyDown}
              style={{
                flex: 1,
                padding: '0 14px',
                border: 'none',
                outline: 'none',
                fontSize: '0.95rem',
                color: '#0F172A',
                height: '100%',
                minWidth: '120px',
              }}
            />

            {/* Clear Button */}
            {searchInput && (
              <button
                type="button"
                onClick={handleClear}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '0 8px',
                  cursor: 'pointer',
                  color: '#94A3B8',
                  display: 'flex',
                  alignItems: 'center',
                }}
                title="Clear Search"
              >
                <X size={16} />
              </button>
            )}

            {/* Search Submit Button */}
            <button
              type="submit"
              style={{
                backgroundColor: '#2563EB',
                border: 'none',
                width: '45px',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'background 0.2s',
              }}
              title="Search"
            >
              <Search size={20} color="#FFFFFF" />
            </button>
          </form>

          {/* Flipkart Smart Autocomplete Dropdown */}
          {isFocused && (
            <div
              style={{
                position: 'absolute',
                top: '44px',
                left: 0,
                right: 0,
                backgroundColor: '#FFFFFF',
                borderRadius: '8px',
                boxShadow: '0 12px 36px rgba(0,0,0,0.22)',
                border: '1px solid #E2E8F0',
                overflow: 'hidden',
                zIndex: 1000,
                maxHeight: '480px',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              {/* Case A: User has entered text -> Show Live Product Suggestions */}
              {searchInput.trim() ? (
                <div ref={suggestionsListRef} style={{ overflowY: 'auto', maxHeight: '440px' }}>
                  {/* Top Item: Search Across All Products Header (activeIndex === 0) */}
                  <div
                    onClick={handleSearchSubmit}
                    style={{
                      padding: '10px 16px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      fontSize: '0.92rem',
                      color: '#1E40AF',
                      fontWeight: '700',
                      backgroundColor: activeIndex === 0 ? '#DBEAFE' : '#EFF6FF',
                      borderBottom: '1px solid #DBEAFE',
                      transition: 'background-color 0.1s',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <Search size={16} color="#2563EB" />
                      <span>
                        Search for &ldquo;<strong>{searchInput.trim()}</strong>&rdquo; in all categories
                      </span>
                    </div>
                    <ArrowUpRight size={16} color="#2563EB" />
                  </div>

                  {/* Suggestions List */}
                  {loadingSuggestions ? (
                    <div style={{ padding: '24px', textAlign: 'center', color: '#64748B', fontSize: '0.85rem' }}>
                      <div
                        style={{
                          display: 'inline-block',
                          width: '20px',
                          height: '20px',
                          border: '2px solid #CBD5E1',
                          borderTopColor: '#FF9900',
                          borderRadius: '50%',
                          animation: 'spin 0.6s linear infinite',
                          marginBottom: '8px',
                        }}
                      />
                      <div>Finding instant matches...</div>
                    </div>
                  ) : suggestions.length > 0 ? (
                    suggestions.map((item, idx) => {
                      const isItemActive = activeIndex === idx + 1;
                      return (
                        <div
                          key={item.id || idx}
                          onClick={() => handleSelectProduct(item)}
                          onMouseEnter={() => setActiveIndex(idx + 1)}
                          style={{
                            padding: '10px 16px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            cursor: 'pointer',
                            backgroundColor: isItemActive ? '#F1F5F9' : '#FFFFFF',
                            borderBottom: '1px solid #F8FAFC',
                            transition: 'background-color 0.12s ease',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                            {/* Product Thumbnail */}
                            <div
                              style={{
                                width: '42px',
                                height: '42px',
                                borderRadius: '6px',
                                backgroundColor: '#F8FAFC',
                                border: '1px solid #E2E8F0',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                overflow: 'hidden',
                                flexShrink: 0,
                              }}
                            >
                              <img
                                src={item.image || '/placeholder.png'}
                                alt={item.title}
                                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                                onError={(e) => {
                                  e.target.style.display = 'none';
                                }}
                              />
                            </div>

                            {/* Product Information */}
                            <div style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}>
                              <div
                                style={{
                                  fontSize: '0.88rem',
                                  color: '#0F172A',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                                dangerouslySetInnerHTML={{
                                  __html: item.highlightedTitle || item.title,
                                }}
                              />
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
                                {item.brand && (
                                  <span
                                    style={{
                                      fontSize: '0.72rem',
                                      color: '#475569',
                                      backgroundColor: '#F1F5F9',
                                      padding: '1px 6px',
                                      borderRadius: '4px',
                                      fontWeight: '600',
                                    }}
                                  >
                                    {item.brand}
                                  </span>
                                )}
                                {item.categoryName && (
                                  <span style={{ fontSize: '0.72rem', color: '#94A3B8' }}>
                                    in {item.categoryName}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Price & Rating Badge */}
                          <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: '12px' }}>
                            <div style={{ fontSize: '0.92rem', fontWeight: '800', color: '#0F172A' }}>
                              ₹{Number(item.price || 0).toLocaleString('en-IN')}
                            </div>
                            {item.rating && (
                              <div
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '2px',
                                  fontSize: '0.7rem',
                                  backgroundColor: '#16A34A',
                                  color: '#FFF',
                                  padding: '1px 5px',
                                  borderRadius: '3px',
                                  fontWeight: '700',
                                  marginTop: '2px',
                                }}
                              >
                                <span>{item.rating}</span>
                                <Star size={9} fill="#FFF" />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ padding: '24px', textAlign: 'center', color: '#64748B' }}>
                      <p style={{ margin: 0, fontSize: '0.88rem', fontWeight: '600', color: '#334155' }}>
                        No instant product suggestions for &ldquo;{searchInput}&rdquo;
                      </p>
                      <p style={{ margin: '4px 0 0', fontSize: '0.78rem' }}>
                        Press <strong>Enter</strong> or click search to run full smart search with typo-tolerance
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                /* Case B: Input is Empty -> Show Recent Searches & Trending Searches */
                <div style={{ maxHeight: '420px', overflowY: 'auto' }}>
                  {/* Recent Searches Section */}
                  {recentSearches.length > 0 && (
                    <div style={{ padding: '10px 14px', borderBottom: '1px solid #F1F5F9' }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: '8px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', fontWeight: '700', color: '#64748B' }}>
                          <Clock size={13} color="#64748B" />
                          <span>RECENT SEARCHES</span>
                        </div>
                        <button
                          type="button"
                          onClick={clearAllRecent}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#94A3B8',
                            fontSize: '0.72rem',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          <Trash2 size={11} />
                          <span>Clear All</span>
                        </button>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {recentSearches.map((item, idx) => (
                          <div
                            key={idx}
                            onClick={() => handleSelectQuery(item)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              backgroundColor: '#F8FAFC',
                              border: '1px solid #E2E8F0',
                              borderRadius: '20px',
                              padding: '5px 10px',
                              fontSize: '0.82rem',
                              color: '#334155',
                              cursor: 'pointer',
                              transition: 'background-color 0.15s',
                            }}
                            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#EEF2FF')}
                            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#F8FAFC')}
                          >
                            <Clock size={12} color="#94A3B8" />
                            <span>{item}</span>
                            <span
                              onClick={(e) => removeRecentSearch(e, item)}
                              style={{
                                color: '#94A3B8',
                                marginLeft: '2px',
                                display: 'flex',
                                alignItems: 'center',
                                padding: '1px',
                              }}
                              title="Remove"
                            >
                              <X size={12} />
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Popular Searches Section */}
                  <div style={{ padding: '10px 14px' }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '0.75rem',
                        fontWeight: '700',
                        color: '#64748B',
                        marginBottom: '8px',
                      }}
                    >
                      <TrendingUp size={13} color="#FF9900" />
                      <span>POPULAR SEARCHES ON NEXO</span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      {popularSearches.slice(0, 8).map((item, idx) => (
                        <div
                          key={idx}
                          onClick={() => handleSelectQuery(item.query)}
                          style={{
                            padding: '8px 10px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            cursor: 'pointer',
                            borderRadius: '6px',
                            fontSize: '0.86rem',
                            color: '#1E293B',
                            transition: 'background-color 0.12s',
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#F8FAFC')}
                          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <Search size={14} color="#94A3B8" />
                            <span style={{ fontWeight: '500' }}>{item.label}</span>
                          </div>
                          {item.category && (
                            <span
                              style={{
                                fontSize: '0.72rem',
                                color: '#64748B',
                                backgroundColor: '#F1F5F9',
                                padding: '2px 6px',
                                borderRadius: '4px',
                              }}
                            >
                              {item.category}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Role-Specific Right Action Pills */}
        {isMerchant ? (
          <Link
            to="/seller/dashboard"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '6px',
              border: `1px solid ${isAdminRole ? '#818CF8' : '#34D399'}`,
              textDecoration: 'none',
              background: isAdminRole ? 'rgba(99, 102, 241, 0.16)' : 'rgba(16, 185, 129, 0.16)',
              cursor: 'pointer',
            }}
          >
            {isAdminRole ? <ShieldCheck size={17} color="#A5B4FC" /> : <Store size={17} color="#6EE7B7" />}
            <span style={{ fontSize: '0.8rem', fontWeight: '800', color: isAdminRole ? '#E0E7FF' : '#D1FAE5' }}>
              {isAdminRole ? 'Admin Seller Hub' : 'Seller Portal'}
            </span>
          </Link>
        ) : (
          <Link
            to="/student-verify"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '6px',
              border: '1px solid #FF9900',
              textDecoration: 'none',
              background: 'rgba(255, 153, 0, 0.1)',
              cursor: 'pointer',
            }}
          >
            <GraduationCap size={18} color="#FF9900" />
            <span style={{ fontSize: '0.8rem', fontWeight: '700', color: '#FF9900' }}>Student Club</span>
          </Link>
        )}

        {/* Sign In & Account */}
        {user ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Link
              to={isMerchant ? '/seller/dashboard' : '/student-verify'}
              style={{
                display: 'flex',
                flexDirection: 'column',
                cursor: 'pointer',
                padding: '4px 6px',
                lineHeight: '1.2',
                color: '#FFF',
                textDecoration: 'none',
              }}
            >
              <span style={{ fontSize: '0.72rem', color: '#CCCCCC' }}>
                Hello, {user.name.split(' ')[0]} ({isAdminRole ? 'Admin' : isSellerRole ? 'Seller' : 'Buyer'})
              </span>
              <span style={{ fontSize: '0.85rem', fontWeight: '700' }}>
                {isMerchant ? 'Store Hub ▾' : 'Account ▾'}
              </span>
            </Link>
            <button
              onClick={logout}
              style={{
                backgroundColor: 'transparent',
                border: '1px solid #475569',
                color: '#CBD5E1',
                borderRadius: '4px',
                padding: '3px 8px',
                fontSize: '0.72rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
              title="Sign Out"
            >
              <LogOut size={12} />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <Link
            to="/login"
            style={{
              display: 'flex',
              flexDirection: 'column',
              cursor: 'pointer',
              padding: '4px 8px',
              lineHeight: '1.2',
              color: '#FFF',
              textDecoration: 'none',
            }}
          >
            <span style={{ fontSize: '0.72rem', color: '#CCCCCC' }}>Buyer / Seller</span>
            <span style={{ fontSize: '0.85rem', fontWeight: '700' }}>Sign In & Accounts ▾</span>
          </Link>
        )}

        {/* Role-Based Action: Merchant Catalog vs Buyer Orders + Cart */}
        {isMerchant ? (
          <Link
            to="/seller/dashboard?tab=add"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 12px',
              borderRadius: '6px',
              backgroundColor: '#2563EB',
              color: '#FFF',
              textDecoration: 'none',
              fontWeight: '700',
              fontSize: '0.82rem',
            }}
          >
            <PackagePlus size={16} />
            <span>Add Product</span>
          </Link>
        ) : (
          <>
            {/* Returns & Orders */}
            <Link
              to="/orders"
              style={{
                display: 'flex',
                flexDirection: 'column',
                cursor: 'pointer',
                padding: '4px 8px',
                lineHeight: '1.2',
                color: '#FFF',
                textDecoration: 'none',
              }}
            >
              <span style={{ fontSize: '0.72rem', color: '#CCCCCC' }}>Returns</span>
              <span style={{ fontSize: '0.85rem', fontWeight: '700' }}>& Orders</span>
            </Link>

            {/* Live Cart Icon */}
            <div
              onClick={() => setIsCartOpen(true)}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', padding: '4px 8px' }}
            >
              <div style={{ position: 'relative' }}>
                <ShoppingCart size={32} color="#FFF" />
                <span
                  style={{
                    position: 'absolute',
                    top: '-2px',
                    left: '12px',
                    color: '#FF9900',
                    fontWeight: '900',
                    fontSize: '0.95rem',
                  }}
                >
                  {totalItems}
                </span>
              </div>
              <span style={{ fontSize: '0.85rem', fontWeight: '700', marginTop: '10px' }}>Cart</span>
            </div>
          </>
        )}
      </div>

      {/* 2. Role-Aware Sub-Navigation Strip */}
      <div
        style={{
          backgroundColor: '#232F3E',
          padding: '8px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          color: '#FFF',
          fontSize: '0.85rem',
          overflowX: 'auto',
          whiteSpace: 'nowrap',
        }}
      >
        {isMerchant ? (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
              <Link to="/seller/dashboard?tab=products" style={{ color: '#60A5FA', fontWeight: '700', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <Store size={15} /> My Listed Products
              </Link>
              <Link to="/seller/dashboard?tab=add" style={{ color: '#FFF', textDecoration: 'none' }}>
                + List Product
              </Link>
              <Link to="/seller/dashboard?tab=orders" style={{ color: '#FFF', textDecoration: 'none' }}>
                Incoming Orders
              </Link>
              <Link to="/seller/dashboard?tab=bargains" style={{ color: '#34D399', fontWeight: '700', textDecoration: 'none' }}>
                Buyer Bargains
              </Link>
              {isAdminRole && (
                <>
                  <Link to="/admin/catalog" style={{ color: '#FFF', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <Database size={14} /> Bulk CSV & 48 Categories
                  </Link>
                  <Link to="/admin" style={{ color: '#A5B4FC', fontWeight: '700', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <BarChart3 size={14} /> Revenue Hub
                  </Link>
                  <Link to="/admin/verify-students" style={{ color: '#FFF', textDecoration: 'none' }}>
                    Verify Student IDs
                  </Link>
                </>
              )}
            </div>
            <Link
              to="/"
              style={{
                fontSize: '0.8rem',
                color: '#FFD814',
                fontWeight: '700',
                textDecoration: 'none',
                marginLeft: '12px',
              }}
            >
              Preview Buyer Storefront &gt;
            </Link>
          </>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontWeight: '700', cursor: 'pointer' }}>
                <Menu size={18} />
                <span>All</span>
              </div>
              <span
                onClick={() => handleSelectQuery('student')}
                style={{ color: '#FF9900', fontWeight: '700', cursor: 'pointer' }}
              >
                ⚡ Student Deals
              </span>
              <span onClick={() => handleSelectQuery('laptop')} style={{ cursor: 'pointer' }}>
                College Laptops
              </span>
              <span onClick={() => handleSelectQuery('headphone')} style={{ cursor: 'pointer' }}>
                Audio & Headphones
              </span>
              <span onClick={() => handleSelectQuery('bag')} style={{ cursor: 'pointer' }}>
                Backpacks & Bags
              </span>
              <span onClick={() => handleSelectQuery('notes')} style={{ cursor: 'pointer' }}>
                Books & Notes
              </span>
              {user && (
                <Link to="/bargains" style={{ color: '#93C5FD', fontWeight: '700', textDecoration: 'none' }}>
                  My Bargains
                </Link>
              )}
            </div>

            {/* Student Banner Link */}
            <Link
              to="/student-verify"
              style={{
                fontSize: '0.8rem',
                color: '#FFD814',
                fontWeight: '700',
                cursor: 'pointer',
                textDecoration: 'none',
                marginLeft: '12px',
              }}
            >
              🎉 NEXO Student Festival | Verify College ID &gt;
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
