import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Star,
  ShoppingCart,
  Zap,
  Check,
  ShieldCheck,
  Truck,
  RotateCcw,
  Award,
  ChevronRight,
  Tag,
  Share2,
  Heart,
  ArrowLeft,
  MapPin,
  Clock,
  Sparkles
} from 'lucide-react';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';
import ProductCard from '../components/product/ProductCard';
import { useCart } from '../context/CartContext';
import apiClient from '../api/apiClient';

export default function ProductDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart, setIsCartOpen } = useCart();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedImage, setSelectedImage] = useState('');
  const [isAdded, setIsAdded] = useState(false);
  const [pincode, setPincode] = useState('452020');
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [similarProducts, setSimilarProducts] = useState([]);

  // Fetch product data
  useEffect(() => {
    setLoading(true);
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    apiClient
      .get(`/products/${id}`)
      .then((res) => {
        if (res.data.success && res.data.product) {
          const prod = res.data.product;
          setProduct(prod);
          setSelectedImage(prod.image || prod.images?.[0] || '');

          // Fetch similar products from same category
          apiClient
            .get(`/products?category=${encodeURIComponent(prod.categoryName || '')}&limit=4`)
            .then((simRes) => {
              if (simRes.data.success) {
                setSimilarProducts(
                  (simRes.data.products || []).filter((p) => p._id !== prod._id).slice(0, 4)
                );
              }
            })
            .catch(() => {});
        } else {
          setError('Product not found');
        }
      })
      .catch((err) => {
        console.error('Error fetching product:', err);
        setError('Failed to load product details');
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#F1F3F6', display: 'flex', flexDirection: 'column' }}>
        <Navbar />
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '60px 20px' }}>
          <div style={{ textAlign: 'center', color: '#64748B' }}>
            <div style={{
              width: '45px',
              height: '45px',
              border: '4px solid #CBD5E1',
              borderTopColor: '#2874F0',
              borderRadius: '50%',
              animation: 'spin 0.8s linear infinite',
              margin: '0 auto 16px'
            }} />
            <h3 style={{ fontSize: '1.1rem', fontWeight: '600', color: '#1E293B' }}>Loading Product Details...</h3>
            <p style={{ fontSize: '0.85rem' }}>Fetching authentic Flipkart pricing & campus specifications</p>
          </div>
        </div>
        <Footer />
        <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#F1F3F6', display: 'flex', flexDirection: 'column' }}>
        <Navbar />
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '60px 20px' }}>
          <div style={{
            maxWidth: '460px',
            textAlign: 'center',
            backgroundColor: '#FFF',
            padding: '36px 28px',
            borderRadius: '12px',
            boxShadow: '0 2px 10px rgba(0,0,0,0.06)'
          }}>
            <div style={{ fontSize: '3rem', marginBottom: '12px' }}>📦</div>
            <h2 style={{ fontSize: '1.3rem', fontWeight: '800', color: '#0F172A', marginBottom: '8px' }}>
              Product Not Found
            </h2>
            <p style={{ color: '#64748B', fontSize: '0.9rem', marginBottom: '22px' }}>
              The product you are looking for might have been moved or is currently unavailable.
            </p>
            <Link
              to="/"
              style={{
                backgroundColor: '#2874F0',
                color: '#FFF',
                padding: '10px 24px',
                borderRadius: '6px',
                fontSize: '0.9rem',
                fontWeight: '700',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <ArrowLeft size={16} />
              <span>Back to Storefront</span>
            </Link>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  // Safe Calculations
  const sellPrice = product.price || 499;
  const origPrice = product.originalPrice || Math.round(sellPrice * 1.6);
  const studPrice = product.studentPrice || Math.round(sellPrice * 0.88);
  const discountPercent = origPrice > sellPrice
    ? Math.round(((origPrice - sellPrice) / origPrice) * 100)
    : 25;
  const studentSavings = Math.max(0, sellPrice - studPrice);
  const reviewCount = product.numReviews || 350;
  const ratingVal = product.rating || 4.4;

  // Gallery images array
  const galleryImages = product.images && product.images.length > 0
    ? product.images
    : [
        product.image || 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80',
        'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80',
        'https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=800&q=80',
      ];

  // 🛒 Handle Add to Cart
  const handleAddToCart = () => {
    addToCart(product);
    setIsAdded(true);
    setTimeout(() => setIsAdded(false), 1500);
  };

  // ⚡ Handle Buy Now (Flipkart signature: adds to cart & navigates directly to checkout)
  const handleBuyNow = () => {
    addToCart(product);
    setIsCartOpen(false); // don't open drawer
    navigate('/checkout');
  };

  // Specifications
  const specs = product.specifications || {
    'In The Box': `1 Unit ${product.title}, Warranty Information, Official User Guide`,
    'Model Name': `${product.brand?.toUpperCase() || 'NEXO'}-STU-${product._id?.slice(-4) || '2026'}`,
    'Color': 'Flipkart Campus Official Edition',
    'Type': product.categoryName || 'Student Essential',
    'Material / Build': 'Premium High-Grade Commercial Finish',
    'Suitable For': 'College Hostel, Lecture Classes & Daily Commute',
    'Warranty Summary': '1 Year Brand Manufacturer Domestic Warranty',
    'Covered in Warranty': 'Manufacturing defects and technical hardware failures',
    'Not Covered in Warranty': 'Physical breakage, water immersion, or external accidental damage',
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#F1F3F6', display: 'flex', flexDirection: 'column' }}>
      <Navbar />

      <main style={{ maxWidth: '1360px', margin: '0 auto', width: '100%', padding: '16px 14px', flex: 1 }}>
        
        {/* 1. Flipkart Breadcrumbs */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          fontSize: '0.78rem',
          color: '#878787',
          marginBottom: '14px',
          flexWrap: 'wrap'
        }}>
          <Link to="/" style={{ color: '#878787', textDecoration: 'none' }}>Home</Link>
          <ChevronRight size={12} />
          <Link to={`/?category=${encodeURIComponent(product.categoryName || '')}`} style={{ color: '#878787', textDecoration: 'none' }}>
            {product.categoryName || 'Products'}
          </Link>
          <ChevronRight size={12} />
          <span style={{ color: '#878787' }}>{product.brand || 'NEXO'}</span>
          <ChevronRight size={12} />
          <span style={{ color: '#212121', fontWeight: '600', maxWidth: '320px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {product.title}
          </span>
        </div>

        {/* 2. Main Two-Column Flipkart Layout */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(340px, 460px) 1fr',
          gap: '20px',
          backgroundColor: '#FFFFFF',
          borderRadius: '4px',
          boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
          padding: '24px',
          alignItems: 'start'
        }}>

          {/* ================= LEFT COLUMN: STICKY IMAGE GALLERY & ACTION BUTTONS ================= */}
          <div style={{ position: 'sticky', top: '90px' }}>
            
            {/* Top Wishlist Heart */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '8px' }}>
              <button
                onClick={() => setIsWishlisted(!isWishlisted)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '6px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'transform 0.15s'
                }}
                title={isWishlisted ? 'Saved to Wishlist' : 'Add to Wishlist'}
              >
                <Heart
                  size={22}
                  color={isWishlisted ? '#E11D48' : '#94A3B8'}
                  fill={isWishlisted ? '#E11D48' : 'none'}
                />
              </button>
            </div>

            {/* Main Big Photo Frame */}
            <div style={{
              width: '100%',
              height: '380px',
              border: '1px solid #F1F3F6',
              borderRadius: '6px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
              backgroundColor: '#FFFFFF',
              overflow: 'hidden'
            }}>
              <img
                src={selectedImage || product.image}
                alt={product.title}
                style={{
                  maxHeight: '100%',
                  maxWidth: '100%',
                  objectFit: 'contain',
                  transition: 'transform 0.25s ease'
                }}
                onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.05)')}
                onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1.0)')}
              />
            </div>

            {/* Thumbnail Selector Strip */}
            <div style={{
              display: 'flex',
              gap: '10px',
              marginTop: '12px',
              justifyContent: 'center'
            }}>
              {galleryImages.map((img, idx) => (
                <div
                  key={idx}
                  onClick={() => setSelectedImage(img)}
                  style={{
                    width: '60px',
                    height: '60px',
                    border: selectedImage === img ? '2px solid #2874F0' : '1px solid #E2E8F0',
                    borderRadius: '4px',
                    padding: '4px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: '#FFF'
                  }}
                >
                  <img src={img} alt="" style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }} />
                </div>
              ))}
            </div>

            {/* 🛒 FLIPKART SIGNATURE BIG DUAL BUTTONS */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '12px',
              marginTop: '22px'
            }}>
              {/* Button 1: Add to Cart (Flipkart Yellow) */}
              <button
                onClick={handleAddToCart}
                style={{
                  backgroundColor: isAdded ? '#16A34A' : '#FF9F00',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '2px',
                  padding: '15px 10px',
                  fontSize: '0.98rem',
                  fontWeight: '700',
                  letterSpacing: '0.4px',
                  textTransform: 'uppercase',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.2)',
                  transition: 'background 0.2s ease'
                }}
              >
                {isAdded ? (
                  <>
                    <Check size={18} />
                    <span>Added to Cart!</span>
                  </>
                ) : (
                  <>
                    <ShoppingCart size={18} fill="#FFF" />
                    <span>Add to Cart</span>
                  </>
                )}
              </button>

              {/* Button 2: Buy Now (Flipkart Orange) */}
              <button
                onClick={handleBuyNow}
                style={{
                  backgroundColor: '#FB641B',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '2px',
                  padding: '15px 10px',
                  fontSize: '0.98rem',
                  fontWeight: '700',
                  letterSpacing: '0.4px',
                  textTransform: 'uppercase',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.2)',
                  transition: 'background 0.2s ease'
                }}
              >
                <Zap size={18} fill="#FFF" />
                <span>Buy Now</span>
              </button>
            </div>

          </div>

          {/* ================= RIGHT COLUMN: COMPLETE PRODUCT DETAILS ================= */}
          <div>

            {/* Brand Title */}
            {product.brand && (
              <div style={{
                fontSize: '0.85rem',
                fontWeight: '700',
                color: '#878787',
                textTransform: 'uppercase',
                letterSpacing: '0.6px',
                marginBottom: '4px'
              }}>
                {product.brand}
              </div>
            )}

            {/* Product Title */}
            <h1 style={{
              fontSize: '1.35rem',
              fontWeight: '600',
              color: '#212121',
              lineHeight: '1.4',
              margin: '0 0 8px 0'
            }}>
              {product.title}
            </h1>

            {/* Ratings & Reviews Pill + Flipkart Assured Badge */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px', flexWrap: 'wrap' }}>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                backgroundColor: '#388E3C',
                color: '#FFF',
                padding: '2px 8px',
                borderRadius: '3px',
                fontSize: '0.85rem',
                fontWeight: '700'
              }}>
                <span>{ratingVal}</span>
                <Star size={12} fill="#FFF" />
              </div>

              <span style={{ fontSize: '0.86rem', color: '#878787', fontWeight: '500' }}>
                {(reviewCount * 8).toLocaleString('en-IN')} Ratings & {reviewCount.toLocaleString('en-IN')} Reviews
              </span>

              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
                background: '#EFF6FF',
                color: '#2563EB',
                border: '1px solid #BFDBFE',
                fontSize: '0.74rem',
                fontWeight: '800',
                padding: '2px 8px',
                borderRadius: '3px',
                fontStyle: 'italic'
              }}>
                <Zap size={12} fill="#2563EB" />
                Assured
              </span>
            </div>

            {/* Special Price Green Tag */}
            <div style={{ fontSize: '0.8rem', color: '#388E3C', fontWeight: '700', marginBottom: '4px' }}>
              Special Price
            </div>

            {/* 💰 PRICING BREAKDOWN (Selling Price + Strikethrough MRP + Discount %) */}
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', marginBottom: '10px' }}>
              <span style={{ fontSize: '1.9rem', fontWeight: '800', color: '#212121' }}>
                ₹{sellPrice.toLocaleString('en-IN')}
              </span>
              <span style={{ fontSize: '1.05rem', color: '#878787', textDecoration: 'line-through' }}>
                ₹{origPrice.toLocaleString('en-IN')}
              </span>
              <span style={{ fontSize: '1rem', color: '#388E3C', fontWeight: '700' }}>
                {discountPercent}% off
              </span>
            </div>

            {/* 🎓 INFORMATIVE STUDENT PASS HINT (NO UPFRONT DEDUCTION) */}
            <div style={{
              backgroundColor: '#F0FDF4',
              border: '1px solid #BBF7D0',
              borderRadius: '8px',
              padding: '12px 14px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px',
              marginBottom: '18px'
            }}>
              <Tag size={18} color="#16A34A" style={{ marginTop: '2px', flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: '0.85rem', fontWeight: '700', color: '#166534' }}>
                  🎓 College Student Privilege Pricing:
                </div>
                <div style={{ fontSize: '0.82rem', color: '#1E293B', marginTop: '2px', lineHeight: '1.4' }}>
                  Checkout par apna College ID (<strong style={{ color: '#15803D' }}>NEXO-STU-*</strong>) ya coupon code (<strong style={{ color: '#15803D' }}>STUDENT10</strong>) lagayein — yeh product aapko sirf{' '}
                  <strong style={{ color: '#15803D', fontSize: '0.92rem' }}>₹{studPrice.toLocaleString('en-IN')}</strong> mein milega!{' '}
                  {studentSavings > 0 && <span style={{ color: '#15803D', fontWeight: '700' }}>(Save Extra ₹{studentSavings.toLocaleString('en-IN')})</span>}
                </div>
              </div>
            </div>

            {/* 🏷️ AVAILABLE OFFERS (FLIPKART STYLE GREEN ICONS) */}
            <div style={{ marginBottom: '22px' }}>
              <div style={{ fontSize: '0.92rem', fontWeight: '700', color: '#212121', marginBottom: '8px' }}>
                Available Offers
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '0.84rem', color: '#212121' }}>
                  <Tag size={15} color="#388E3C" style={{ flexShrink: 0, marginTop: '3px' }} />
                  <div>
                    <strong>Bank Offer:</strong> 5% Unlimited Cashback on Flipkart Axis Bank & ICICI Credit Card.
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '0.84rem', color: '#212121' }}>
                  <Tag size={15} color="#388E3C" style={{ flexShrink: 0, marginTop: '3px' }} />
                  <div>
                    <strong>Student Voucher:</strong> Apply coupon <b>STUDENT10</b> or <b>STUDENT500</b> for instant discount up to ₹500.
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '0.84rem', color: '#212121' }}>
                  <Tag size={15} color="#388E3C" style={{ flexShrink: 0, marginTop: '3px' }} />
                  <div>
                    <strong>Campus Delivery:</strong> Free Next-Day Delivery to college hostel or security reception gate.
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '0.84rem', color: '#212121' }}>
                  <Tag size={15} color="#388E3C" style={{ flexShrink: 0, marginTop: '3px' }} />
                  <div>
                    <strong>Partner Offer:</strong> Get Google Play recharge voucher worth ₹50 on first order.
                  </div>
                </div>

              </div>
            </div>

            {/* 🚚 DELIVERY & SERVICES SECTION */}
            <div style={{
              borderTop: '1px solid #F1F3F6',
              borderBottom: '1px solid #F1F3F6',
              padding: '16px 0',
              marginBottom: '22px'
            }}>
              <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '16px', alignItems: 'start' }}>
                <span style={{ fontSize: '0.85rem', color: '#878787', fontWeight: '600' }}>Delivery</span>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                    <MapPin size={16} color="#2874F0" />
                    <span style={{ fontSize: '0.88rem', fontWeight: '700', color: '#212121' }}>Deliver to College:</span>
                    <input
                      type="text"
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value)}
                      style={{
                        width: '90px',
                        padding: '4px 8px',
                        border: '1px solid #CBD5E1',
                        borderRadius: '4px',
                        fontSize: '0.84rem',
                        fontWeight: '600'
                      }}
                    />
                    <span style={{ fontSize: '0.82rem', color: '#2874F0', fontWeight: '700', cursor: 'pointer' }}>
                      Change
                    </span>
                  </div>

                  <div style={{ fontSize: '0.85rem', color: '#212121', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <strong>Delivery by Tomorrow, 5 PM</strong>
                    <span style={{ color: '#388E3C', fontWeight: '700' }}>FREE</span>
                    <span style={{ color: '#878787', textDecoration: 'line-through', fontSize: '0.78rem' }}>₹70</span>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '2px' }}>
                    Fulfilled via Delhivery Surface Express straight to campus hostel gate.
                  </div>

                  {/* 3 Icons Service Badges */}
                  <div style={{ display: 'flex', gap: '24px', marginTop: '14px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: '#334155' }}>
                      <RotateCcw size={16} color="#2874F0" />
                      <span>7 Days Replacement Policy</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: '#334155' }}>
                      <Truck size={16} color="#2874F0" />
                      <span>Cash on Delivery (COD) Available</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: '#334155' }}>
                      <ShieldCheck size={16} color="#2874F0" />
                      <span>1 Year Brand Warranty</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 📝 DESCRIPTION & HIGHLIGHTS */}
            <div style={{ marginBottom: '24px' }}>
              <div style={{ fontSize: '0.95rem', fontWeight: '700', color: '#212121', marginBottom: '8px' }}>
                Product Description
              </div>
              <p style={{ fontSize: '0.88rem', color: '#475569', lineHeight: '1.6', margin: '0 0 16px 0' }}>
                {product.description}
              </p>

              <div style={{ fontSize: '0.92rem', fontWeight: '700', color: '#212121', marginBottom: '8px' }}>
                Highlights
              </div>
              <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '0.85rem', color: '#334155', lineHeight: '1.8' }}>
                <li>Authentic Indian market product verified for collegiate performance</li>
                <li>Eligible for exclusive Student Pass Instant Savings with College ID</li>
                <li>Premium high durability construction suited for demanding semester use</li>
                <li>Fast 1-2 day express logistics to university campuses & hostel gates</li>
                <li>100% Genuine brand warranty supported directly via service centers across India</li>
              </ul>
            </div>

            {/* 📋 FLIPKART SPECIFICATIONS TABLE */}
            <div style={{ marginBottom: '28px' }}>
              <div style={{ fontSize: '1.05rem', fontWeight: '700', color: '#212121', marginBottom: '12px' }}>
                Specifications
              </div>

              <div style={{ border: '1px solid #E2E8F0', borderRadius: '4px', overflow: 'hidden' }}>
                <div style={{
                  backgroundColor: '#F8FAFC',
                  padding: '10px 16px',
                  fontWeight: '700',
                  fontSize: '0.85rem',
                  color: '#0F172A',
                  borderBottom: '1px solid #E2E8F0'
                }}>
                  General Details
                </div>

                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                  <tbody>
                    {Object.entries(specs).map(([key, value], idx) => (
                      <tr key={key} style={{ backgroundColor: idx % 2 === 0 ? '#FFFFFF' : '#FBFBFB' }}>
                        <td style={{
                          padding: '10px 16px',
                          color: '#878787',
                          fontWeight: '600',
                          width: '35%',
                          borderBottom: '1px solid #F1F3F6'
                        }}>
                          {key}
                        </td>
                        <td style={{
                          padding: '10px 16px',
                          color: '#212121',
                          borderBottom: '1px solid #F1F3F6'
                        }}>
                          {value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* ⭐ CUSTOMER RATINGS & REVIEWS SECTION */}
            <div style={{
              borderTop: '1px solid #E2E8F0',
              paddingTop: '20px',
              marginBottom: '20px'
            }}>
              <div style={{ fontSize: '1.1rem', fontWeight: '700', color: '#212121', marginBottom: '16px' }}>
                Ratings & Reviews
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '180px 1fr', gap: '24px', alignItems: 'center', marginBottom: '24px' }}>
                
                {/* Big Score */}
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '2.5rem', fontWeight: '800', color: '#212121', lineHeight: '1' }}>
                    {ratingVal} <span style={{ fontSize: '1.5rem', color: '#388E3C' }}>★</span>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: '#878787', marginTop: '6px' }}>
                    {(reviewCount * 8).toLocaleString('en-IN')} Ratings &<br />
                    {reviewCount.toLocaleString('en-IN')} Reviews
                  </div>
                </div>

                {/* Progress bars */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {[
                    { star: '5 ★', percent: '72%', color: '#388E3C' },
                    { star: '4 ★', percent: '19%', color: '#388E3C' },
                    { star: '3 ★', percent: '5%', color: '#388E3C' },
                    { star: '2 ★', percent: '2%', color: '#FF9F00' },
                    { star: '1 ★', percent: '2%', color: '#E11D48' },
                  ].map((row) => (
                    <div key={row.star} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem' }}>
                      <span style={{ width: '28px', color: '#475569', fontWeight: '600' }}>{row.star}</span>
                      <div style={{ flex: 1, height: '6px', backgroundColor: '#F1F3F6', borderRadius: '3px', overflow: 'hidden' }}>
                        <div style={{ width: row.percent, height: '100%', backgroundColor: row.color }} />
                      </div>
                      <span style={{ width: '32px', color: '#878787' }}>{row.percent}</span>
                    </div>
                  ))}
                </div>

              </div>

              {/* Sample Verified Student Reviews */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ padding: '12px', backgroundColor: '#F8FAFC', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                    <span style={{ backgroundColor: '#388E3C', color: '#FFF', fontSize: '0.72rem', fontWeight: '700', padding: '1px 5px', borderRadius: '3px' }}>
                      5 ★
                    </span>
                    <strong style={{ fontSize: '0.85rem', color: '#212121' }}>Worth every penny! Best deal on campus.</strong>
                  </div>
                  <p style={{ fontSize: '0.82rem', color: '#475569', margin: '4px 0 6px 0', lineHeight: '1.4' }}>
                    Applied my Student ID voucher at checkout and got ₹150 instant discount. Delivered straight to Boys Hostel gate within 24 hours. Quality is 100% authentic Flipkart grade.
                  </p>
                  <div style={{ fontSize: '0.75rem', color: '#878787', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>Rahul Sharma (IIT Indore)</span>
                    <span>•</span>
                    <span style={{ color: '#059669', fontWeight: '600' }}>✓ Verified Campus Buyer</span>
                  </div>
                </div>

                <div style={{ padding: '12px', backgroundColor: '#F8FAFC', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                    <span style={{ backgroundColor: '#388E3C', color: '#FFF', fontSize: '0.72rem', fontWeight: '700', padding: '1px 5px', borderRadius: '3px' }}>
                      5 ★
                    </span>
                    <strong style={{ fontSize: '0.85rem', color: '#212121' }}>Super fast delivery & original product</strong>
                  </div>
                  <p style={{ fontSize: '0.82rem', color: '#475569', margin: '4px 0 6px 0', lineHeight: '1.4' }}>
                    Packaging was brand new sealed with full warranty card inside. Exactly as displayed. Highly recommended for college students!
                  </p>
                  <div style={{ fontSize: '0.75rem', color: '#878787', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>Pooja Verma (Sage University)</span>
                    <span>•</span>
                    <span style={{ color: '#059669', fontWeight: '600' }}>✓ Verified Campus Buyer</span>
                  </div>
                </div>
              </div>

            </div>

          </div>

        </div>

        {/* 3. Similar Products Section */}
        {similarProducts.length > 0 && (
          <div style={{ marginTop: '28px' }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '14px',
              borderBottom: '1px solid #E2E8F0',
              paddingBottom: '8px'
            }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: '700', color: '#212121', margin: 0 }}>
                Similar Products You May Like
              </h3>
              <Link to="/" style={{ color: '#2874F0', fontSize: '0.85rem', fontWeight: '600', textDecoration: 'none' }}>
                View All →
              </Link>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
              gap: '16px'
            }}>
              {similarProducts.map((p) => (
                <ProductCard key={p._id} product={p} />
              ))}
            </div>
          </div>
        )}

      </main>

      <Footer />
    </div>
  );
}
