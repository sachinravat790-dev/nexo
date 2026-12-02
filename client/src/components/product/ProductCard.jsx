import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Star, ShoppingCart, Check, Zap, Tag, PackageCheck, AlertCircle } from 'lucide-react';
import { useCart } from '../../context/CartContext';

export default function ProductCard({ product }) {
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const [isAdded, setIsAdded] = useState(false);
  const [imgError, setImgError] = useState(false);

  const mrp = Number(product.originalPrice || 0);
  const sellingPrice = Number(product.price || 0);
  const discountPercent =
    mrp > sellingPrice && sellingPrice > 0
      ? Math.round(((mrp - sellingPrice) / mrp) * 100)
      : Number(product.discountPercent || 0);

  const studentPrice = product.studentPrice != null ? Number(product.studentPrice) : sellingPrice;
  const studentSavings = Math.max(0, sellingPrice - studentPrice);
  const inStock = typeof product.stock === 'number' ? product.stock > 0 : product.inStock !== false;
  const modelNum = product.modelNumber || product.modelName || '';

  const colors = Array.isArray(product.availableColors) ? product.availableColors : [];
  const sizes = Array.isArray(product.availableSizes) ? product.availableSizes : [];

  const handleCardClick = () => {
    navigate(`/product/${product._id || product.id}`);
  };

  const handleAdd = (e) => {
    e.stopPropagation();
    if (!inStock) return;
    addToCart(product);
    setIsAdded(true);
    setTimeout(() => setIsAdded(false), 1200);
  };

  const displayImage = !imgError ? product.image || product.images?.[0] || '' : '';

  return (
    <div
      onClick={handleCardClick}
      style={{
        backgroundColor: '#FFFFFF',
        border: '1px solid #E2E8F0',
        borderRadius: '10px',
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        cursor: 'pointer',
        boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
        transition: 'all 0.2s ease',
        position: 'relative',
        height: '100%',
        opacity: inStock ? 1 : 0.85,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-4px)';
        e.currentTarget.style.boxShadow = '0 10px 24px rgba(0,0,0,0.08)';
        e.currentTarget.style.borderColor = '#CBD5E1';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.04)';
        e.currentTarget.style.borderColor = '#E2E8F0';
      }}
    >
      {/* Top Status & Category Badges */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          position: 'absolute',
          top: '12px',
          left: '12px',
          right: '12px',
          zIndex: 2,
          gap: '4px',
        }}
      >
        {inStock ? (
          <span
            style={{
              background: '#ECFDF5',
              color: '#047857',
              border: '1px solid #A7F3D0',
              fontSize: '0.66rem',
              fontWeight: '700',
              padding: '2px 7px',
              borderRadius: '4px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
            }}
          >
            <PackageCheck size={10} />
            In Stock
          </span>
        ) : (
          <span
            style={{
              background: '#FEF2F2',
              color: '#B91C1C',
              border: '1px solid #FECACA',
              fontSize: '0.66rem',
              fontWeight: '700',
              padding: '2px 7px',
              borderRadius: '4px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
            }}
          >
            <AlertCircle size={10} />
            Out of Stock
          </span>
        )}

        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '2px',
            background: '#EFF6FF',
            color: '#2563EB',
            fontSize: '0.66rem',
            fontWeight: '800',
            padding: '2px 6px',
            borderRadius: '4px',
          }}
        >
          <Zap size={10} fill="#2563EB" />
          Verified
        </span>
      </div>

      {/* Product Image */}
      <div
        style={{
          width: '100%',
          height: '185px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          margin: '24px 0 12px 0',
          backgroundColor: '#F8FAFC',
          borderRadius: '6px',
        }}
      >
        {displayImage ? (
          <img
            src={displayImage}
            alt={product.title}
            onError={() => setImgError(true)}
            style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }}
          />
        ) : (
          <div style={{ textAlign: 'center', color: '#94A3B8', fontSize: '0.75rem', padding: '12px' }}>
            No Product Image Available
          </div>
        )}
      </div>

      {/* Product Info */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
          {product.brand && (
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: '700',
                color: '#64748B',
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
              }}
            >
              {product.brand}
            </span>
          )}
          {modelNum && (
            <span style={{ fontSize: '0.68rem', color: '#94A3B8', fontFamily: 'monospace' }}>
              {modelNum}
            </span>
          )}
        </div>

        <h3
          style={{
            fontSize: '0.92rem',
            fontWeight: '600',
            color: '#0F172A',
            lineHeight: '1.35',
            height: '38px',
            overflow: 'hidden',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            margin: 0,
          }}
        >
          {product.title}
        </h3>

        {/* Genuine Rating (only when rated) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minHeight: '20px' }}>
          {product.rating > 0 ? (
            <>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px',
                  backgroundColor: '#388E3C',
                  color: '#FFF',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  fontSize: '0.72rem',
                  fontWeight: '700',
                }}
              >
                <span>{Number(product.rating).toFixed(1)}</span>
                <Star size={10} fill="#FFF" />
              </div>
              <span style={{ fontSize: '0.75rem', color: '#64748B' }}>
                ({Number(product.numReviews || 0).toLocaleString('en-IN')})
              </span>
            </>
          ) : (
            <span style={{ fontSize: '0.72rem', color: '#94A3B8' }}>Not yet rated</span>
          )}
        </div>

        {/* Variants summary pills */}
        {(colors.length > 0 || sizes.length > 0) && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '2px' }}>
            {colors.slice(0, 3).map((c) => (
              <span
                key={c}
                style={{
                  fontSize: '0.65rem',
                  backgroundColor: '#F1F5F9',
                  color: '#475569',
                  padding: '1px 6px',
                  borderRadius: '4px',
                  border: '1px solid #E2E8F0',
                }}
              >
                {c}
              </span>
            ))}
            {sizes.slice(0, 3).map((s) => (
              <span
                key={s}
                style={{
                  fontSize: '0.65rem',
                  backgroundColor: '#EEF2FF',
                  color: '#4338CA',
                  padding: '1px 6px',
                  borderRadius: '4px',
                }}
              >
                {s}
              </span>
            ))}
          </div>
        )}

        {/* Pricing Breakdown */}
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '4px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '1.3rem', fontWeight: '800', color: '#0F172A' }}>
            ₹{sellingPrice.toLocaleString('en-IN')}
          </span>
          {mrp > sellingPrice && (
            <>
              <span style={{ fontSize: '0.84rem', color: '#878787', textDecoration: 'line-through' }}>
                ₹{mrp.toLocaleString('en-IN')}
              </span>
              <span style={{ fontSize: '0.8rem', color: '#388E3C', fontWeight: '700' }}>
                {discountPercent}% off
              </span>
            </>
          )}
        </div>

        {product.deliveryInfo && (
          <div style={{ fontSize: '0.72rem', color: '#059669', fontWeight: '600' }}>
            {product.deliveryInfo}
          </div>
        )}

        {studentSavings > 0 && (
          <div
            style={{
              backgroundColor: '#F8FAFC',
              border: '1px dashed #94A3B8',
              borderRadius: '6px',
              padding: '6px 8px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              marginTop: '4px',
            }}
          >
            <Tag size={13} color="#4F46E5" />
            <div style={{ fontSize: '0.72rem', color: '#334155', lineHeight: '1.3' }}>
              With Student Coupon: <strong style={{ color: '#166534' }}>₹{studentPrice.toLocaleString('en-IN')}</strong>{' '}
              <span style={{ color: '#15803D', fontWeight: '600' }}>(Save ₹{studentSavings.toLocaleString('en-IN')})</span>
            </div>
          </div>
        )}
      </div>

      {/* Add to Cart Button */}
      <button
        onClick={handleAdd}
        disabled={!inStock}
        style={{
          marginTop: '12px',
          width: '100%',
          backgroundColor: !inStock ? '#CBD5E1' : isAdded ? '#16A34A' : '#0F172A',
          color: !inStock ? '#475569' : '#FFF',
          borderRadius: '8px',
          padding: '10px',
          fontSize: '0.85rem',
          fontWeight: '600',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
          border: 'none',
          cursor: inStock ? 'pointer' : 'not-allowed',
          transition: 'all 0.2s',
        }}
      >
        {!inStock ? (
          <span>Currently Out of Stock</span>
        ) : isAdded ? (
          <>
            <Check size={16} />
            <span>Added to Cart!</span>
          </>
        ) : (
          <>
            <ShoppingCart size={15} />
            <span>Add to Cart</span>
          </>
        )}
      </button>
    </div>
  );
}
