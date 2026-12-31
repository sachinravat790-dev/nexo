import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../../api/apiClient';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import {
  X,
  Send,
  Tag,
  Copy,
  Check,
  ShieldCheck,
  MessageSquare,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';

export default function BargainChatModal({ product, isOpen, onClose }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToCart, setIsCartOpen } = useCart();

  const [thread, setThread] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [offerInput, setOfferInput] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [sending, setSending] = useState(false);
  const [copiedCode, setCopiedCode] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!isOpen || !product?._id) return;
    if (!user) {
      onClose();
      navigate('/login');
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');

    apiClient
      .post('/bargain/threads', { productId: product._id })
      .then((res) => {
        if (!cancelled && res.data?.success) {
          setThread(res.data.thread);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Unable to connect to seller chat.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, product?._id, user]);

  // Auto-poll active thread every 4 seconds for live seller replies / coupons
  useEffect(() => {
    if (!isOpen || !thread?._id) return;
    const timer = setInterval(async () => {
      try {
        const res = await apiClient.get(`/bargain/threads/${thread._id}`);
        if (res.data?.success) {
          setThread(res.data.thread);
        }
      } catch {}
    }, 4000);
    return () => clearInterval(timer);
  }, [isOpen, thread?._id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [thread?.messages?.length]);

  if (!isOpen) return null;

  const handleSend = async (e) => {
    e.preventDefault();
    if (!thread?._id || (!messageInput.trim() && !offerInput.trim())) return;

    setSending(true);
    setError('');
    try {
      const res = await apiClient.post(`/bargain/threads/${thread._id}/messages`, {
        text: messageInput.trim() || undefined,
        offerAmount: offerInput.trim() ? Number(offerInput) : undefined,
      });
      if (res.data?.success) {
        setThread(res.data.thread);
        setMessageInput('');
        setOfferInput('');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleCopyCode = (code) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 1800);
  };

  const handleBuyWithCoupon = (code) => {
    addToCart(product);
    setIsCartOpen(false);
    onClose();
    navigate(`/checkout?coupon=${encodeURIComponent(code)}`);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1200,
        padding: '16px',
      }}
    >
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '520px',
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 20px 50px rgba(0,0,0,0.2)',
        }}
      >
        {/* Header */}
        <div
          style={{
            backgroundColor: '#0F172A',
            color: '#FFFFFF',
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <MessageSquare size={20} color="#60A5FA" />
            <div>
              <div style={{ fontWeight: '800', fontSize: '0.98rem' }}>
                Bargain Directly with {thread?.sellerName || product?.seller?.name || 'Verified Seller'}
              </div>
              <div style={{ fontSize: '0.74rem', color: '#94A3B8', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <ShieldCheck size={12} color="#10B981" /> Verified private negotiation · Single-use buyer-locked coupon
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#CBD5E1', cursor: 'pointer', padding: '4px' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Product Summary Strip */}
        <div
          style={{
            padding: '10px 18px',
            backgroundColor: '#F8FAFC',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <img
            src={product.image || product.images?.[0]}
            alt={product.title}
            style={{ width: '44px', height: '44px', objectFit: 'contain', borderRadius: '6px', background: '#FFF', border: '1px solid #E2E8F0' }}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: '700', fontSize: '0.84rem', color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {product.title}
            </div>
            <div style={{ fontSize: '0.8rem', color: '#475569' }}>
              Listed Price: <strong>₹{Number(product.price).toLocaleString('en-IN')}</strong>
            </div>
          </div>
        </div>

        {/* Chat History Body */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '16px 18px',
            backgroundColor: '#F1F5F9',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            minHeight: '260px',
          }}
        >
          {loading ? (
            <div style={{ textAlign: 'center', color: '#64748B', marginTop: '40px' }}>Connecting to seller...</div>
          ) : (thread?.messages || []).length === 0 ? (
            <div
              style={{
                backgroundColor: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: '12px',
                padding: '18px',
                textAlign: 'center',
                color: '#475569',
                fontSize: '0.86rem',
                lineHeight: '1.5',
              }}
            >
              <Sparkles size={22} color="#2563EB" style={{ margin: '0 auto 6px' }} />
              Ask <strong>{thread?.sellerName || 'the seller'}</strong> for a special deal! Enter your target price below or send a quick message.
            </div>
          ) : (
            (thread.messages || []).map((msg) => {
              const isBuyer = msg.senderRole === 'buyer';
              const isCoupon = msg.messageType === 'coupon' && msg.couponCode;

              if (isCoupon) {
                const couponStatus = thread.couponStatus;
                const isRedeemed = couponStatus?.usedCount > 0 || thread.status === 'converted';
                const isExpired = msg.couponExpiresAt && new Date(msg.couponExpiresAt) < new Date();
                const finalPrice = Math.max(1, Number(product.price) - Number(msg.discountAmount || 0));

                return (
                  <div
                    key={msg._id}
                    style={{
                      backgroundColor: '#ECFDF5',
                      border: '1.5px dashed #10B981',
                      borderRadius: '12px',
                      padding: '14px',
                      alignSelf: 'flex-start',
                      maxWidth: '92%',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#065F46', fontWeight: '800', fontSize: '0.86rem', marginBottom: '4px' }}>
                      <Tag size={15} /> Private Bargain Coupon Issued!
                    </div>
                    <p style={{ fontSize: '0.82rem', color: '#064E3B', margin: '0 0 10px 0' }}>{msg.text}</p>

                    <div
                      style={{
                        backgroundColor: '#FFFFFF',
                        borderRadius: '8px',
                        padding: '10px 12px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px',
                        marginBottom: '10px',
                      }}
                    >
                      <div>
                        <div style={{ fontFamily: 'monospace', fontWeight: '900', fontSize: '1rem', color: '#0F172A' }}>
                          {msg.couponCode}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#059669', fontWeight: '700' }}>
                          Save ₹{Number(msg.discountAmount || 0).toLocaleString('en-IN')} · Pay ₹{finalPrice.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(msg.couponCode)}
                        style={{
                          border: '1px solid #CBD5E1',
                          backgroundColor: '#F8FAFC',
                          borderRadius: '6px',
                          padding: '6px 10px',
                          fontSize: '0.75rem',
                          fontWeight: '700',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        {copiedCode === msg.couponCode ? <Check size={13} color="#10B981" /> : <Copy size={13} />}
                        <span>{copiedCode === msg.couponCode ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>

                    {isRedeemed ? (
                      <div style={{ fontSize: '0.78rem', fontWeight: '700', color: '#047857' }}>
                        ✅ Redeemed in Order
                      </div>
                    ) : isExpired ? (
                      <div style={{ fontSize: '0.78rem', fontWeight: '700', color: '#DC2626' }}>
                        Coupon Expired — Ask seller for a fresh quote
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleBuyWithCoupon(msg.couponCode)}
                        style={{
                          width: '100%',
                          backgroundColor: '#059669',
                          color: '#FFFFFF',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '9px 12px',
                          fontWeight: '800',
                          fontSize: '0.84rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                        }}
                      >
                        <ShoppingBag size={15} /> Apply Coupon &amp; Buy Now (₹{finalPrice.toLocaleString('en-IN')})
                      </button>
                    )}
                  </div>
                );
              }

              return (
                <div
                  key={msg._id}
                  style={{
                    alignSelf: isBuyer ? 'flex-end' : 'flex-start',
                    maxWidth: '82%',
                    backgroundColor: isBuyer ? '#2563EB' : '#FFFFFF',
                    color: isBuyer ? '#FFFFFF' : '#0F172A',
                    padding: '10px 14px',
                    borderRadius: isBuyer ? '12px 12px 2px 12px' : '12px 12px 12px 2px',
                    border: isBuyer ? 'none' : '1px solid #E2E8F0',
                    fontSize: '0.85rem',
                    lineHeight: '1.45',
                  }}
                >
                  <div style={{ fontSize: '0.7rem', opacity: 0.78, marginBottom: '2px', fontWeight: '700' }}>
                    {isBuyer ? 'You' : msg.senderName || 'Seller'}
                    {msg.offerAmount ? ` · Offer: ₹${Number(msg.offerAmount).toLocaleString('en-IN')}` : ''}
                  </div>
                  <div>{msg.text}</div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {error && (
          <div style={{ backgroundColor: '#FEF2F2', color: '#B91C1C', padding: '10px 16px', fontSize: '0.82rem', fontWeight: '600', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span>{error}</span>
            {error.toLowerCase().includes('buyer') && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/login');
                }}
                style={{ backgroundColor: '#0F172A', color: '#FFF', border: 'none', borderRadius: '6px', padding: '5px 10px', fontSize: '0.76rem', fontWeight: '700', cursor: 'pointer' }}
              >
                Sign In as Buyer
              </button>
            )}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={handleSend}
          style={{
            padding: '12px 16px',
            backgroundColor: '#FFFFFF',
            borderTop: '1px solid #E2E8F0',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              type="number"
              min="1"
              max={Math.max(1, Number(product.price) - 1)}
              disabled={!thread?._id}
              placeholder={`Offer price (< ₹${Number(product.price).toLocaleString('en-IN')})`}
              value={offerInput}
              onChange={(e) => setOfferInput(e.target.value)}
              style={{
                width: '170px',
                padding: '9px 10px',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                fontSize: '0.82rem',
              }}
            />
            <input
              type="text"
              disabled={!thread?._id}
              placeholder={thread?._id ? 'Write a message to seller...' : 'Buyer login required to chat'}
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              style={{
                flex: 1,
                padding: '9px 12px',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                fontSize: '0.85rem',
              }}
            />
            <button
              type="submit"
              disabled={sending || !thread?._id}
              style={{
                backgroundColor: !thread?._id ? '#94A3B8' : '#0F172A',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '8px',
                padding: '9px 14px',
                fontWeight: '700',
                cursor: !thread?._id ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <Send size={15} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
