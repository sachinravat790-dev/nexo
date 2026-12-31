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
  ChevronRight,
  Tag,
  Heart,
  ArrowLeft,
  MapPin,
  Store,
  Clock,
  TrendingDown,
  PackageCheck,
  AlertCircle,
  MessageSquare
} from 'lucide-react';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';
import ProductCard from '../components/product/ProductCard';
import BargainChatModal from '../components/bargain/BargainChatModal';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import apiClient from '../api/apiClient';

export default function ProductDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToCart, setIsCartOpen } = useCart();

  const [product, setProduct] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedImage, setSelectedImage] = useState('');
  const [isAdded, setIsAdded] = useState(false);
  const [pincode, setPincode] = useState('452020');
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [similarProducts, setSimilarProducts] = useState([]);
  const [isBargainOpen, setIsBargainOpen] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError('');
    setSelectedVariant(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    apiClient
      .get(`/products/${id}`)
      .then((res) => {
        if (res.data.success && res.data.product) {
          const prod = res.data.product;
          setProduct(prod);
          const variants = Array.isArray(prod.variants) ? prod.variants : [];
          const defaultVar = variants.find((v) => v.isDefault) || variants[0] || null;
          setSelectedVariant(defaultVar);

          const initialImg =
            (defaultVar && defaultVar.images?.[0]) || prod.image || prod.images?.[0] || '';
          setSelectedImage(initialImg);

          if (prod.categoryName) {
            apiClient
              .get(`/products?category=${encodeURIComponent(prod.categoryName)}&limit=5`)
              .then((simRes) => {
                if (simRes.data.success) {
                  setSimilarProducts(
                    (simRes.data.products || []).filter((p) => p._id !== prod._id).slice(0, 4)
                  );
                }
              })
              .catch(() => {});
          }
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

  // Update gallery image if selected variant has images
  useEffect(() => {
    if (selectedVariant && Array.isArray(selectedVariant.images) && selectedVariant.images.length > 0) {
      setSelectedImage(selectedVariant.images[0]);
    } else if (product) {
      setSelectedImage(product.image || product.images?.[0] || '');
    }
  }, [selectedVariant]);

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#F1F3F6', display: 'flex', flexDirection: 'column' }}>
        <Navbar />
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '60px 20px' }}>
          <div style={{ textAlign: 'center', color: '#64748B' }}>
            <div
              style={{
                width: '45px',
                height: '45px',
                border: '4px solid #CBD5E1',
                borderTopColor: '#2874F0',
                borderRadius: '50%',
                animation: 'spin 0.8s linear infinite',
                margin: '0 auto 16px',
              }}
            />
            <h3 style={{ fontSize: '1.1rem', fontWeight: '600', color: '#1E293B' }}>Loading Product Details...</h3>
          </div>
        </div>
        <BargainChatModal
        product={product}
        isOpen={isBargainOpen}
        onClose={() => setIsBargainOpen(false)}
      />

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
          <div
            style={{
              maxWidth: '460px',
              textAlign: 'center',
              backgroundColor: '#FFF',
              padding: '36px 28px',
              borderRadius: '12px',
              boxShadow: '0 2px 10px rgba(0,0,0,0.06)',
            }}
          >
            <div style={{ fontSize: '3rem', marginBottom: '12px' }}>📦</div>
            <h2 style={{ fontSize: '1.3rem', fontWeight: '800', color: '#0F172A', marginBottom: '8px' }}>
              Product Not Found
            </h2>
            <p style={{ color: '#64748B', fontSize: '0.9rem', marginBottom: '22px' }}>
              This product record does not exist in MongoDB or has been removed.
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
                gap: '8px',
              }}
            >
              <ArrowLeft size={16} />
              <span>Back to Storefront</span>
            </Link>
          </div>
        </div>
        <BargainChatModal
        product={product}
        isOpen={isBargainOpen}
        onClose={() => setIsBargainOpen(false)}
      />

      <Footer />
      </div>
    );
  }

  const sellPrice = Number(selectedVariant ? selectedVariant.sellingPrice : product.price);
  const origPrice = Number(selectedVariant ? selectedVariant.mrp : product.originalPrice);
  const studPrice = Number(
    selectedVariant && selectedVariant.studentPrice != null
      ? selectedVariant.studentPrice
      : product.studentPrice != null
      ? product.studentPrice
      : sellPrice
  );
  const discountPercent =
    origPrice > sellPrice && sellPrice > 0 ? Math.round(((origPrice - sellPrice) / origPrice) * 100) : 0;
  const studentSavings = Math.max(0, sellPrice - studPrice);
  const stockCount = selectedVariant ? Number(selectedVariant.stock) : Number(product.stock || 0);
  const inStock = stockCount > 0;
  const activeSku = selectedVariant ? selectedVariant.sku : product.sku || '';

  const variants = Array.isArray(product.variants) ? product.variants : [];
  const priceHistory = Array.isArray(product.priceHistory) ? product.priceHistory : [];
  const seller = product.seller || { name: product.sellerName || 'NEXO Verified Retail', isVerified: true };

  // Real Gallery Images Only
  const galleryImages =
    selectedVariant && Array.isArray(selectedVariant.images) && selectedVariant.images.length > 0
      ? selectedVariant.images
      : Array.isArray(product.images) && product.images.length > 0
      ? product.images
      : product.image
      ? [product.image]
      : [];

  const cartItemPayload = {
    ...product,
    price: sellPrice,
    originalPrice: origPrice,
    studentPrice: studPrice,
    sku: activeSku,
    variantTitle: selectedVariant ? selectedVariant.title : '',
  };

  const handleAddToCart = () => {
    if (!inStock) return;
    addToCart(cartItemPayload);
    setIsAdded(true);
    setTimeout(() => setIsAdded(false), 1500);
  };

  const handleBuyNow = () => {
    if (!inStock) return;
    addToCart(cartItemPayload);
    setIsCartOpen(false);
    navigate('/checkout');
  };

  const specs =
    product.specifications && Object.keys(product.specifications).length > 0
      ? product.specifications
      : {
          SKU: activeSku || 'N/A',
          'Model Number': product.modelNumber || product.modelName || 'N/A',
          Brand: product.brand || 'N/A',
          Category: product.categoryPath || product.categoryName || 'N/A',
          Color: selectedVariant?.color || product.color || 'As Shown',
          Warranty: product.warrantyInfo || 'Check Seller Terms',
        };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#F1F3F6', display: 'flex', flexDirection: 'column' }}>
      <Navbar />

      <main style={{ maxWidth: '1360px', margin: '0 auto', width: '100%', padding: '16px 14px', flex: 1 }}>
        {/* Breadcrumbs */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.78rem',
            color: '#64748B',
            marginBottom: '14px',
            flexWrap: 'wrap',
          }}
        >
          <Link to="/" style={{ color: '#64748B', textDecoration: 'none' }}>
            Home
          </Link>
          <ChevronRight size={12} />
          <Link
            to={`/search?category=${encodeURIComponent(product.categoryName || '')}`}
            style={{ color: '#64748B', textDecoration: 'none' }}
          >
            {product.categoryName || 'Products'}
          </Link>
          {product.subcategory && (
            <>
              <ChevronRight size={12} />
              <Link
                to={`/search?category=${encodeURIComponent(product.categoryName || '')}&subcategory=${encodeURIComponent(
                  product.subcategory
                )}`}
                style={{ color: '#64748B', textDecoration: 'none' }}
              >
                {product.subcategory}
              </Link>
            </>
          )}
          <ChevronRight size={12} />
          <span style={{ color: '#0F172A', fontWeight: '600' }}>{product.title}</span>
        </div>

        {/* Main Two-Column Product View */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: '24px',
            backgroundColor: '#FFFFFF',
            borderRadius: '8px',
            boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
            padding: '24px',
            alignItems: 'start',
          }}
        >
          {/* LEFT: Image Gallery & CTA */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ fontSize: '0.74rem', fontFamily: 'monospace', color: '#64748B' }}>
                SKU: {activeSku || product._id}
              </span>
              <button
                onClick={() => setIsWishlisted(!isWishlisted)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '6px',
                  borderRadius: '50%',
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

            <div
              style={{
                width: '100%',
                height: '380px',
                border: '1px solid #F1F5F9',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '16px',
                backgroundColor: '#FFFFFF',
                overflow: 'hidden',
              }}
            >
              {selectedImage ? (
                <img
                  src={selectedImage}
                  alt={product.title}
                  style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }}
                />
              ) : (
                <div style={{ color: '#94A3B8', fontSize: '0.9rem' }}>No Product Image Available</div>
              )}
            </div>

            {galleryImages.length > 1 && (
              <div style={{ display: 'flex', gap: '10px', marginTop: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
                {galleryImages.map((img, idx) => (
                  <div
                    key={idx}
                    onClick={() => setSelectedImage(img)}
                    style={{
                      width: '60px',
                      height: '60px',
                      border: selectedImage === img ? '2px solid #2874F0' : '1px solid #E2E8F0',
                      borderRadius: '6px',
                      padding: '4px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: '#FFF',
                    }}
                  >
                    <img src={img} alt="" style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }} />
                  </div>
                ))}
              </div>
            )}

            {/* Add to Cart & Buy Now */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '22px' }}>
              <button
                onClick={handleAddToCart}
                disabled={!inStock}
                style={{
                  backgroundColor: !inStock ? '#CBD5E1' : isAdded ? '#16A34A' : '#FF9F00',
                  color: !inStock ? '#475569' : '#FFFFFF',
                  border: 'none',
                  borderRadius: '4px',
                  padding: '15px 10px',
                  fontSize: '0.96rem',
                  fontWeight: '700',
                  textTransform: 'uppercase',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  cursor: inStock ? 'pointer' : 'not-allowed',
                }}
              >
                {isAdded ? (
                  <>
                    <Check size={18} />
                    <span>Added to Cart</span>
                  </>
                ) : (
                  <>
                    <ShoppingCart size={18} fill="currentColor" />
                    <span>{inStock ? 'Add to Cart' : 'Out of Stock'}</span>
                  </>
                )}
              </button>

              <button
                onClick={handleBuyNow}
                disabled={!inStock}
                style={{
                  backgroundColor: !inStock ? '#E2E8F0' : '#FB641B',
                  color: !inStock ? '#94A3B8' : '#FFFFFF',
                  border: 'none',
                  borderRadius: '4px',
                  padding: '15px 10px',
                  fontSize: '0.96rem',
                  fontWeight: '700',
                  textTransform: 'uppercase',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  cursor: inStock ? 'pointer' : 'not-allowed',
                }}
              >
                <Zap size={18} fill="currentColor" />
                <span>Buy Now</span>
              </button>
            </div>

            {product.affiliateUrl && (
              <a
                href={product.affiliateUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  marginTop: '10px',
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '10px',
                  borderRadius: '4px',
                  border: '1px solid #2874F0',
                  backgroundColor: '#EFF6FF',
                  color: '#1D4ED8',
                  fontSize: '0.84rem',
                  fontWeight: '700',
                  textDecoration: 'none',
                }}
              >
                View Official Flipkart Listing {product.flipkartProductId ? `(${product.flipkartProductId})` : ''} ↗
              </a>
            )}
          </div>

          {/* RIGHT: Details, Variants, Pricing, Seller, Specs & Price History */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              {product.brand && (
                <span style={{ fontSize: '0.85rem', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>
                  {product.brand} {product.modelNumber ? `• ${product.modelNumber}` : ''}
                </span>
              )}
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: '700',
                  padding: '2px 8px',
                  borderRadius: '4px',
                  backgroundColor: product.priceStatus === 'verified' ? '#ECFDF5' : '#FEF3C7',
                  color: product.priceStatus === 'verified' ? '#047857' : '#B45309',
                }}
              >
                Verified Price
              </span>
            </div>

            <h1 style={{ fontSize: '1.4rem', fontWeight: '700', color: '#0F172A', lineHeight: '1.35', margin: '8px 0' }}>
              {selectedVariant ? selectedVariant.title || product.title : product.title}
            </h1>

            {/* Rating & Stock */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px', flexWrap: 'wrap' }}>
              {product.rating > 0 ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      backgroundColor: '#388E3C',
                      color: '#FFF',
                      padding: '2px 8px',
                      borderRadius: '4px',
                      fontSize: '0.85rem',
                      fontWeight: '700',
                    }}
                  >
                    {Number(product.rating).toFixed(1)} <Star size={12} fill="#FFF" />
                  </span>
                  <span style={{ fontSize: '0.84rem', color: '#64748B' }}>
                    {Number(product.numReviews || 0).toLocaleString('en-IN')} Verified Reviews
                  </span>
                </div>
              ) : (
                <span style={{ fontSize: '0.82rem', color: '#64748B' }}>No verified customer reviews yet</span>
              )}

              {inStock ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.82rem', fontWeight: '700', color: '#16A34A' }}>
                  <PackageCheck size={15} /> In Stock ({stockCount} units available)
                </span>
              ) : (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.82rem', fontWeight: '700', color: '#DC2626' }}>
                  <AlertCircle size={15} /> Currently Out of Stock
                </span>
              )}
            </div>

            {/* Pricing */}
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', marginBottom: '6px' }}>
              <span style={{ fontSize: '1.95rem', fontWeight: '800', color: '#0F172A' }}>
                ₹{sellPrice.toLocaleString('en-IN')}
              </span>
              {origPrice > sellPrice && (
                <>
                  <span style={{ fontSize: '1.05rem', color: '#878787', textDecoration: 'line-through' }}>
                    ₹{origPrice.toLocaleString('en-IN')}
                  </span>
                  <span style={{ fontSize: '1rem', color: '#388E3C', fontWeight: '700' }}>
                    {discountPercent}% off
                  </span>
                </>
              )}
            </div>

            {product.lastPriceUpdatedAt && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', color: '#64748B', marginBottom: '16px' }}>
                <Clock size={12} />
                <span>Price last updated: {new Date(product.lastPriceUpdatedAt).toLocaleString('en-IN')}</span>
              </div>
            )}

            {/* Variant Selector */}
            {variants.length > 0 && (
              <div style={{ marginBottom: '18px', padding: '12px', backgroundColor: '#F8FAFC', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                <div style={{ fontSize: '0.82rem', fontWeight: '700', color: '#334155', marginBottom: '8px' }}>
                  Available Variants ({variants.length})
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {variants.map((v) => {
                    const active = selectedVariant && selectedVariant.sku === v.sku;
                    const label = [v.color, v.size, v.storage, v.ram].filter(Boolean).join(' • ') || v.sku;
                    return (
                      <button
                        key={v.sku}
                        type="button"
                        onClick={() => setSelectedVariant(v)}
                        style={{
                          padding: '7px 12px',
                          borderRadius: '6px',
                          border: active ? '2px solid #2874F0' : '1px solid #CBD5E1',
                          backgroundColor: active ? '#EFF6FF' : '#FFFFFF',
                          color: active ? '#1D4ED8' : '#0F172A',
                          fontWeight: active ? '700' : '600',
                          fontSize: '0.8rem',
                          cursor: 'pointer',
                        }}
                      >
                        {label} — ₹{Number(v.sellingPrice).toLocaleString('en-IN')}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Student Voucher Hint (only if savings exist) */}
            {studentSavings > 0 && (
              <div
                style={{
                  backgroundColor: '#F0FDF4',
                  border: '1px solid #BBF7D0',
                  borderRadius: '8px',
                  padding: '12px 14px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                  marginBottom: '18px',
                }}
              >
                <Tag size={18} color="#16A34A" style={{ marginTop: '2px', flexShrink: 0 }} />
                <div style={{ fontSize: '0.82rem', color: '#1E293B', lineHeight: '1.4' }}>
                  <strong style={{ color: '#166534' }}>Student Privilege Pricing:</strong> Checkout with verified Student ID or coupon for{' '}
                  <strong style={{ color: '#15803D' }}>₹{studPrice.toLocaleString('en-IN')}</strong>{' '}
                  <span style={{ color: '#15803D', fontWeight: '700' }}>(Save ₹{studentSavings.toLocaleString('en-IN')})</span>
                </div>
              </div>
            )}

            {/* Seller & Warranty Info Card */}
            <div
              style={{
                border: '1px solid #E2E8F0',
                borderRadius: '8px',
                padding: '14px',
                marginBottom: '18px',
                backgroundColor: '#FAFAFA',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Store size={17} color="#2874F0" />
                  <div>
                    <div style={{ fontSize: '0.82rem', color: '#64748B' }}>Sold By</div>
                    <div style={{ fontSize: '0.92rem', fontWeight: '700', color: '#0F172A' }}>
                      {seller.name}{' '}
                      {seller.isVerified && (
                        <span style={{ color: '#2563EB', fontSize: '0.74rem', marginLeft: '4px' }}>✓ Verified Seller</span>
                      )}
                    </div>
                  </div>
                </div>
                {seller.returnPolicyDays != null && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.78rem', color: '#334155' }}>
                    <RotateCcw size={14} color="#2874F0" />
                    <span>{seller.returnPolicyDays}-Day Return Policy</span>
                  </div>
                )}
              </div>

              {/* Direct Seller Bargain Chat CTA */}
              {inStock && user?.role !== 'seller' && user?.role !== 'admin' && (
                <div
                  style={{
                    marginTop: '12px',
                    paddingTop: '12px',
                    borderTop: '1px solid #E2E8F0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '10px',
                  }}
                >
                  <div style={{ fontSize: '0.8rem', color: '#334155' }}>
                    <strong>Want a better deal?</strong> Chat directly with the seller for a private discount coupon.
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsBargainOpen(true)}
                    style={{
                      backgroundColor: '#0F172A',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '8px 14px',
                      fontSize: '0.82rem',
                      fontWeight: '700',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <MessageSquare size={15} color="#60A5FA" />
                    <span>Bargain with Seller</span>
                  </button>
                </div>
              )}

              {(product.warrantyInfo || product.deliveryInfo) && (
                <div style={{ display: 'flex', gap: '16px', marginTop: '10px', flexWrap: 'wrap', fontSize: '0.8rem', color: '#334155' }}>
                  {product.warrantyInfo && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <ShieldCheck size={14} color="#16A34A" /> {product.warrantyInfo}
                    </span>
                  )}
                  {product.deliveryInfo && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <Truck size={14} color="#2874F0" /> {product.deliveryInfo}
                    </span>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '12px', paddingTop: '10px', borderTop: '1px solid #E2E8F0' }}>
                <MapPin size={15} color="#2874F0" />
                <span style={{ fontSize: '0.82rem', fontWeight: '600', color: '#334155' }}>Deliver to Pincode:</span>
                <input
                  type="text"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  style={{ width: '84px', padding: '3px 8px', border: '1px solid #CBD5E1', borderRadius: '4px', fontSize: '0.82rem' }}
                />
              </div>
            </div>

            {/* Description */}
            <div style={{ marginBottom: '20px' }}>
              <h3 style={{ fontSize: '0.96rem', fontWeight: '700', color: '#0F172A', marginBottom: '6px' }}>Description</h3>
              <p style={{ fontSize: '0.88rem', color: '#475569', lineHeight: '1.6', margin: 0 }}>{product.description}</p>
            </div>

            {/* Specifications Table */}
            <div style={{ marginBottom: '22px' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: '700', color: '#0F172A', marginBottom: '10px' }}>Specifications</h3>
              <div style={{ border: '1px solid #E2E8F0', borderRadius: '6px', overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                  <tbody>
                    {Object.entries(specs).map(([key, value], idx) => (
                      <tr key={key} style={{ backgroundColor: idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC' }}>
                        <td style={{ padding: '10px 14px', color: '#64748B', fontWeight: '600', width: '36%', borderBottom: '1px solid #F1F5F9' }}>
                          {key}
                        </td>
                        <td style={{ padding: '10px 14px', color: '#0F172A', borderBottom: '1px solid #F1F5F9' }}>
                          {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Verified Price History */}
            {priceHistory.length > 0 && (
              <div style={{ marginBottom: '20px' }}>
                <h3 style={{ fontSize: '0.95rem', fontWeight: '700', color: '#0F172A', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <TrendingDown size={16} color="#2874F0" /> Price History Log
                </h3>
                <div style={{ border: '1px solid #E2E8F0', borderRadius: '6px', overflow: 'hidden' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                    <thead style={{ backgroundColor: '#F8FAFC', color: '#64748B' }}>
                      <tr>
                        <th style={{ padding: '8px 12px', textAlign: 'left' }}>Date</th>
                        <th style={{ padding: '8px 12px', textAlign: 'left' }}>MRP</th>
                        <th style={{ padding: '8px 12px', textAlign: 'left' }}>Selling Price</th>
                      </tr>
                    </thead>
                    <tbody>
                      {priceHistory.slice(0, 5).map((ph) => (
                        <tr key={ph._id} style={{ borderTop: '1px solid #F1F5F9' }}>
                          <td style={{ padding: '7px 12px', color: '#475569' }}>
                            {new Date(ph.recordedAt).toLocaleDateString('en-IN')}
                          </td>
                          <td style={{ padding: '7px 12px', color: '#64748B' }}>₹{Number(ph.mrp).toLocaleString('en-IN')}</td>
                          <td style={{ padding: '7px 12px', fontWeight: '700', color: '#0F172A' }}>
                            ₹{Number(ph.sellingPrice).toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Similar Products */}
        {similarProducts.length > 0 && (
          <div style={{ marginTop: '28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: '700', color: '#0F172A', margin: 0 }}>
                Similar Products in {product.categoryName}
              </h3>
              <Link
                to={`/search?category=${encodeURIComponent(product.categoryName || '')}`}
                style={{ color: '#2874F0', fontSize: '0.85rem', fontWeight: '600', textDecoration: 'none' }}
              >
                View All →
              </Link>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '16px' }}>
              {similarProducts.map((p) => (
                <ProductCard key={p._id} product={p} />
              ))}
            </div>
          </div>
        )}
      </main>

      <BargainChatModal
        product={product}
        isOpen={isBargainOpen}
        onClose={() => setIsBargainOpen(false)}
      />

      <Footer />
    </div>
  );
}
