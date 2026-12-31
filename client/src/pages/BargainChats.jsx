import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';
import apiClient from '../api/apiClient';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { MessageSquare, Send, Tag, ShoppingBag, Copy, Check, ArrowLeft } from 'lucide-react';

export default function BargainChats() {
  const { user, loading: authLoading } = useAuth();
  const { addToCart, setIsCartOpen } = useCart();
  const navigate = useNavigate();

  const [threads, setThreads] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [activeThread, setActiveThread] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msgText, setMsgText] = useState('');
  const [offerAmt, setOfferAmt] = useState('');
  const [copied, setCopied] = useState('');
  const [error, setError] = useState('');

  const fetchThreads = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiClient.get('/bargain/threads/my');
      if (res.data?.success) {
        const list = res.data.threads || [];
        setThreads(list);
        if (!selectedId && list.length > 0) {
          setSelectedId(list[0]._id);
          setActiveThread(list[0]);
        }
      }
    } catch {}
    setLoading(false);
  }, [user, selectedId]);

  useEffect(() => {
    if (!authLoading && user) {
      fetchThreads();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, user, fetchThreads]);

  useEffect(() => {
    if (!selectedId) return;
    let stop = false;
    const loadSelected = async () => {
      try {
        const res = await apiClient.get(`/bargain/threads/${selectedId}`);
        if (!stop && res.data?.success) {
          setActiveThread(res.data.thread);
        }
      } catch {}
    };
    loadSelected();
    const timer = setInterval(loadSelected, 4000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [selectedId]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!activeThread?._id || (!msgText.trim() && !offerAmt.trim())) return;
    setError('');
    try {
      const res = await apiClient.post(`/bargain/threads/${activeThread._id}/messages`, {
        text: msgText.trim() || undefined,
        offerAmount: offerAmt.trim() ? Number(offerAmt) : undefined,
      });
      if (res.data?.success) {
        setActiveThread(res.data.thread);
        setMsgText('');
        setOfferAmt('');
        fetchThreads();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send');
    }
  };

  const handleBuyCoupon = async (thread) => {
    try {
      const res = await apiClient.get(`/products/${thread.productId}`);
      if (res.data?.product) {
        addToCart(res.data.product);
        setIsCartOpen(false);
        navigate(`/checkout?coupon=${encodeURIComponent(thread.issuedCouponCode)}`);
      }
    } catch {
      navigate(`/product/${thread.productId}`);
    }
  };

  if (authLoading || loading) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#F8FAFC' }}>
        <Navbar />
        <div style={{ maxWidth: '1100px', margin: '48px auto', padding: '0 20px', color: '#64748B' }}>
          Loading your bargain negotiations...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#F8FAFC', display: 'flex', flexDirection: 'column' }}>
        <Navbar />
        <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
          <div style={{ background: '#FFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '32px', textAlign: 'center', maxWidth: '420px' }}>
            <MessageSquare size={40} color="#2563EB" style={{ margin: '0 auto 10px' }} />
            <h2 style={{ margin: '0 0 8px 0' }}>Sign In to View Your Bargains</h2>
            <p style={{ color: '#64748B', fontSize: '0.88rem', marginBottom: '18px' }}>
              Chat directly with verified sellers and unlock private discount coupons.
            </p>
            <Link to="/login" style={{ background: '#2563EB', color: '#FFF', padding: '10px 18px', borderRadius: '8px', textDecoration: 'none', fontWeight: '700' }}>
              Sign In
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#F8FAFC', display: 'flex', flexDirection: 'column' }}>
      <Navbar />
      <main style={{ flex: 1, maxWidth: '1200px', width: '100%', margin: '24px auto', padding: '0 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div>
            <Link to="/" style={{ fontSize: '0.82rem', color: '#2563EB', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: '700' }}>
              <ArrowLeft size={14} /> Back to Shop
            </Link>
            <h1 style={{ margin: '4px 0 0 0', fontSize: '1.6rem', fontWeight: '900', color: '#0F172A' }}>
              My Bargain Chats &amp; Private Coupons
            </h1>
          </div>
        </div>

        {threads.length === 0 ? (
          <div style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '48px', textAlign: 'center' }}>
            <MessageSquare size={44} color="#CBD5E1" style={{ margin: '0 auto 10px' }} />
            <h3 style={{ margin: '0 0 6px 0' }}>No Bargain Negotiations Yet</h3>
            <p style={{ color: '#64748B', fontSize: '0.9rem', marginBottom: '18px' }}>
              Open any product page and click &ldquo;Bargain with Seller&rdquo; to request a private discount coupon!
            </p>
            <Link to="/" style={{ background: '#0F172A', color: '#FFF', padding: '10px 18px', borderRadius: '8px', textDecoration: 'none', fontWeight: '700' }}>
              Browse Products
            </Link>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 340px) 1fr', gap: '18px', alignItems: 'start' }}>
            {/* Thread List */}
            <div style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: '14px', overflow: 'hidden' }}>
              {threads.map((t) => (
                <div
                  key={t._id}
                  onClick={() => {
                    setSelectedId(t._id);
                    setActiveThread(t);
                  }}
                  style={{
                    padding: '14px',
                    borderBottom: '1px solid #F1F5F9',
                    cursor: 'pointer',
                    backgroundColor: activeThread?._id === t._id ? '#EFF6FF' : '#FFFFFF',
                    display: 'flex',
                    gap: '10px',
                    alignItems: 'center',
                  }}
                >
                  <img
                    src={t.productImage}
                    alt={t.productTitle}
                    style={{ width: '44px', height: '44px', objectFit: 'contain', borderRadius: '6px', border: '1px solid #E2E8F0', background: '#FFF' }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: '700', fontSize: '0.84rem', color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {t.productTitle}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                      Seller: {t.sellerName} · ₹{Number(t.productPrice).toLocaleString('en-IN')}
                    </div>
                    <span style={{
                      display: 'inline-block',
                      marginTop: '4px',
                      fontSize: '0.68rem',
                      fontWeight: '800',
                      padding: '2px 7px',
                      borderRadius: '999px',
                      backgroundColor: t.status === 'coupon_issued' ? '#DCFCE7' : t.status === 'converted' ? '#DBEAFE' : '#F1F5F9',
                      color: t.status === 'coupon_issued' ? '#166534' : t.status === 'converted' ? '#1E40AF' : '#475569',
                    }}>
                      {t.status === 'coupon_issued' ? 'COUPON READY' : t.status.toUpperCase()}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Active Chat Window */}
            {activeThread && (
              <div style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: '14px', overflow: 'hidden', display: 'flex', flexDirection: 'column', minHeight: '480px' }}>
                <div style={{ padding: '14px 18px', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <div>
                    <Link to={`/product/${activeThread.productId}`} style={{ fontWeight: '800', color: '#0F172A', textDecoration: 'none', fontSize: '0.95rem' }}>
                      {activeThread.productTitle}
                    </Link>
                    <div style={{ fontSize: '0.78rem', color: '#64748B' }}>
                      Seller: {activeThread.sellerName} · Price: ₹{Number(activeThread.productPrice).toLocaleString('en-IN')}
                    </div>
                  </div>
                  {activeThread.issuedCouponCode && activeThread.status === 'coupon_issued' && (
                    <button
                      onClick={() => handleBuyCoupon(activeThread)}
                      style={{
                        backgroundColor: '#059669',
                        color: '#FFF',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '8px 14px',
                        fontWeight: '800',
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <ShoppingBag size={14} /> Use {activeThread.issuedCouponCode} &amp; Buy
                    </button>
                  )}
                </div>

                <div style={{ flex: 1, padding: '16px', backgroundColor: '#F8FAFC', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '360px' }}>
                  {(activeThread.messages || []).map((m) => {
                    const isBuyer = m.senderRole === 'buyer';
                    if (m.messageType === 'coupon' && m.couponCode) {
                      return (
                        <div key={m._id} style={{ background: '#ECFDF5', border: '1.5px dashed #10B981', borderRadius: '10px', padding: '12px', maxWidth: '88%' }}>
                          <div style={{ fontWeight: '800', color: '#065F46', fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <Tag size={14} /> Private Bargain Coupon: <span style={{ fontFamily: 'monospace' }}>{m.couponCode}</span>
                          </div>
                          <div style={{ fontSize: '0.8rem', color: '#064E3B', margin: '4px 0 8px' }}>{m.text}</div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(m.couponCode);
                              setCopied(m.couponCode);
                              setTimeout(() => setCopied(''), 1500);
                            }}
                            style={{ border: '1px solid #10B981', background: '#FFF', borderRadius: '6px', padding: '4px 10px', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                          >
                            {copied === m.couponCode ? <Check size={12} /> : <Copy size={12} />}
                            {copied === m.couponCode ? 'Copied' : 'Copy Code'}
                          </button>
                        </div>
                      );
                    }
                    return (
                      <div
                        key={m._id}
                        style={{
                          alignSelf: isBuyer ? 'flex-end' : 'flex-start',
                          maxWidth: '78%',
                          backgroundColor: isBuyer ? '#2563EB' : '#FFFFFF',
                          color: isBuyer ? '#FFFFFF' : '#0F172A',
                          padding: '9px 13px',
                          borderRadius: '10px',
                          border: isBuyer ? 'none' : '1px solid #E2E8F0',
                          fontSize: '0.84rem',
                        }}
                      >
                        <div style={{ fontSize: '0.7rem', opacity: 0.78, fontWeight: '700' }}>
                          {isBuyer ? 'You' : m.senderName}
                          {m.offerAmount ? ` · Offer: ₹${Number(m.offerAmount).toLocaleString('en-IN')}` : ''}
                        </div>
                        <div>{m.text}</div>
                      </div>
                    );
                  })}
                </div>

                {error && <div style={{ color: '#B91C1C', padding: '6px 14px', fontSize: '0.8rem' }}>{error}</div>}

                <form onSubmit={handleSend} style={{ padding: '12px', borderTop: '1px solid #E2E8F0', display: 'flex', gap: '8px' }}>
                  <input
                    type="number"
                    placeholder="Offer ₹"
                    value={offerAmt}
                    onChange={(e) => setOfferAmt(e.target.value)}
                    style={{ width: '110px', padding: '9px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem' }}
                  />
                  <input
                    type="text"
                    placeholder="Reply to seller..."
                    value={msgText}
                    onChange={(e) => setMsgText(e.target.value)}
                    style={{ flex: 1, padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
                  />
                  <button type="submit" style={{ background: '#0F172A', color: '#FFF', border: 'none', borderRadius: '8px', padding: '9px 14px', cursor: 'pointer', fontWeight: '700' }}>
                    <Send size={15} />
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
