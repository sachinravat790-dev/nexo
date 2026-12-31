import { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Footer from '../../components/common/Footer';
import { useAuth } from '../../context/AuthContext';
import apiClient from '../../api/apiClient';
import {
  Store,
  Package,
  PlusCircle,
  ShoppingBag,
  IndianRupee,
  Edit3,
  Trash2,
  ExternalLink,
  Search,
  ShieldCheck,
  Database,
  CheckCircle2,
  BarChart3,
  MessageSquare,
  X,
  Save,
  Send,
  Tag,
  Ban,
} from 'lucide-react';

export default function SellerDashboard() {
  const { user, loading: authLoading } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'products';

  const [overview, setOverview] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);

  // Add Product Form State
  const [newProduct, setNewProduct] = useState({
    title: '',
    brand: '',
    modelNumber: '',
    sku: '',
    categoryName: 'Mobiles & Smartphones',
    subcategory: '',
    originalPrice: '',
    price: '',
    studentPrice: '',
    stock: '15',
    image: '',
    description: '',
    warrantyInfo: '1 Year Brand Warranty',
    deliveryInfo: 'Free Delivery within 3-5 days',
  });
  const [submitting, setSubmitting] = useState(false);

  // Edit Modal State
  const [editingProduct, setEditingProduct] = useState(null);

  // Bargain Chat & Private Coupon Generator State
  const [bargains, setBargains] = useState([]);
  const [selectedBargainId, setSelectedBargainId] = useState(null);
  const [activeBargain, setActiveBargain] = useState(null);
  const [bargainReply, setBargainReply] = useState('');
  const [couponForm, setCouponForm] = useState({
    discountType: 'flat',
    discountValue: '',
    expiryHours: '24',
    message: '',
  });
  const [issuingCoupon, setIssuingCoupon] = useState(false);

  const isSellerOrAdmin = user && (user.role === 'seller' || user.role === 'admin');

  const fetchOverviewAndCategories = useCallback(async () => {
    if (!isSellerOrAdmin) return;
    try {
      const [ovRes, catRes] = await Promise.all([
        apiClient.get('/seller/overview'),
        apiClient.get('/catalog/categories'),
      ]);
      if (ovRes.data?.success) setOverview(ovRes.data);
      if (catRes.data?.success && Array.isArray(catRes.data?.tree)) {
        setCategories(catRes.data.tree);
      }
    } catch (err) {
      console.error('Seller overview error:', err);
    }
  }, [isSellerOrAdmin]);

  const fetchProducts = useCallback(async () => {
    if (!isSellerOrAdmin) return;
    setLoading(true);
    try {
      const res = await apiClient.get('/seller/products', {
        params: { q: searchQuery, category: categoryFilter, page, limit: 20 },
      });
      if (res.data?.success) {
        setProducts(res.data.products || []);
        setTotalPages(res.data.totalPages || 1);
        setTotalProducts(res.data.total || 0);
      }
    } catch (err) {
      console.error('Fetch seller products error:', err);
    } finally {
      setLoading(false);
    }
  }, [isSellerOrAdmin, searchQuery, categoryFilter, page]);

  const fetchOrders = useCallback(async () => {
    if (!isSellerOrAdmin) return;
    try {
      const res = await apiClient.get('/seller/orders');
      if (res.data?.success) {
        setOrders(res.data.orders || []);
      }
    } catch (err) {
      console.error('Fetch seller orders error:', err);
    }
  }, [isSellerOrAdmin]);

  const fetchBargains = useCallback(async () => {
    if (!isSellerOrAdmin) return;
    try {
      const res = await apiClient.get('/bargain/threads/seller');
      if (res.data?.success) {
        const list = res.data.threads || [];
        setBargains(list);
        if (!selectedBargainId && list.length > 0) {
          setSelectedBargainId(list[0]._id);
          setActiveBargain(list[0]);
        }
      }
    } catch (err) {
      console.error('Fetch bargains error:', err);
    }
  }, [isSellerOrAdmin, selectedBargainId]);

  useEffect(() => {
    if (!authLoading && isSellerOrAdmin) {
      fetchOverviewAndCategories();
      fetchProducts();
      fetchOrders();
      fetchBargains();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, isSellerOrAdmin, fetchOverviewAndCategories, fetchProducts, fetchOrders, fetchBargains]);

  // Poll selected bargain conversation when on bargains tab
  useEffect(() => {
    if (!isSellerOrAdmin || activeTab !== 'bargains') return;
    const poll = async () => {
      fetchBargains();
      if (selectedBargainId) {
        try {
          const res = await apiClient.get(`/bargain/threads/${selectedBargainId}`);
          if (res.data?.success) setActiveBargain(res.data.thread);
        } catch {}
      }
    };
    poll();
    const timer = setInterval(poll, 4000);
    return () => clearInterval(timer);
  }, [isSellerOrAdmin, activeTab, selectedBargainId]);

  const setTab = (tab) => {
    setSearchParams({ tab });
    setStatusMessage({ type: '', text: '' });
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMessage({ type: '', text: '' });
    try {
      const res = await apiClient.post('/seller/products', {
        ...newProduct,
        originalPrice: Number(newProduct.originalPrice),
        price: Number(newProduct.price),
        studentPrice: newProduct.studentPrice ? Number(newProduct.studentPrice) : Number(newProduct.price),
        stock: Number(newProduct.stock || 0),
      });
      if (res.data?.success) {
        setStatusMessage({
          type: 'success',
          text: `"${res.data.product.title}" is now live and searchable on NEXO!`,
        });
        setNewProduct({
          title: '',
          brand: '',
          modelNumber: '',
          sku: '',
          categoryName: categories[0]?.name || 'Mobiles & Smartphones',
          subcategory: '',
          originalPrice: '',
          price: '',
          studentPrice: '',
          stock: '15',
          image: '',
          description: '',
          warrantyInfo: '1 Year Brand Warranty',
          deliveryInfo: 'Free Delivery within 3-5 days',
        });
        await Promise.all([fetchOverviewAndCategories(), fetchProducts()]);
        setTab('products');
      }
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to add product.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingProduct) return;
    try {
      const res = await apiClient.put(`/seller/products/${editingProduct._id}`, {
        title: editingProduct.title,
        originalPrice: Number(editingProduct.originalPrice),
        price: Number(editingProduct.price),
        studentPrice: Number(editingProduct.studentPrice || editingProduct.price),
        stock: Number(editingProduct.stock),
        deliveryInfo: editingProduct.deliveryInfo,
      });
      if (res.data?.success) {
        setEditingProduct(null);
        setStatusMessage({ type: 'success', text: 'Product updated & synced to NEXO search.' });
        await Promise.all([fetchOverviewAndCategories(), fetchProducts()]);
      }
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update product.',
      });
    }
  };

  const handleDeleteProduct = async (productId, title) => {
    if (!window.confirm(`Delete "${title}" from your storefront?`)) return;
    try {
      const res = await apiClient.delete(`/seller/products/${productId}`);
      if (res.data?.success) {
        setStatusMessage({ type: 'success', text: `"${title}" deleted.` });
        await Promise.all([fetchOverviewAndCategories(), fetchProducts()]);
      }
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err.response?.data?.message || 'Delete failed.',
      });
    }
  };

  const handleOrderStatusChange = async (orderId, newStatus) => {
    // Only Admin manages delivery logistics from /admin/dashboard
    if (user?.role !== 'admin') return;
    try {
      const res = await apiClient.put(`/orders/${orderId}/status`, { orderStatus: newStatus });
      if (res.data?.success) {
        fetchOrders();
      }
    } catch (err) {
      console.error('Order update error:', err);
    }
  };

  const handleSendBargainReply = async (e) => {
    e.preventDefault();
    if (!activeBargain?._id || !bargainReply.trim()) return;
    try {
      const res = await apiClient.post(`/bargain/threads/${activeBargain._id}/messages`, {
        text: bargainReply.trim(),
      });
      if (res.data?.success) {
        setActiveBargain(res.data.thread);
        setBargainReply('');
        fetchBargains();
      }
    } catch (err) {
      setStatusMessage({ type: 'error', text: err.response?.data?.message || 'Reply failed.' });
    }
  };

  const handleGeneratePrivateCoupon = async (e) => {
    e.preventDefault();
    if (!activeBargain?._id || !couponForm.discountValue) return;
    setIssuingCoupon(true);
    setStatusMessage({ type: '', text: '' });
    try {
      const res = await apiClient.post(`/bargain/threads/${activeBargain._id}/coupon`, {
        discountType: couponForm.discountType,
        discountValue: Number(couponForm.discountValue),
        expiryHours: Number(couponForm.expiryHours) || 24,
        message: couponForm.message.trim() || undefined,
      });
      if (res.data?.success) {
        setActiveBargain(res.data.thread);
        setCouponForm({ discountType: 'flat', discountValue: '', expiryHours: '24', message: '' });
        setStatusMessage({ type: 'success', text: res.data.message });
        fetchBargains();
      }
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err.response?.data?.message || 'Could not issue coupon.',
      });
    } finally {
      setIssuingCoupon(false);
    }
  };

  const handleRejectBargain = async () => {
    if (!activeBargain?._id) return;
    try {
      const res = await apiClient.put(`/bargain/threads/${activeBargain._id}/reject`, {});
      if (res.data?.success) {
        setActiveBargain(res.data.thread);
        fetchBargains();
      }
    } catch (err) {
      setStatusMessage({ type: 'error', text: err.response?.data?.message || 'Action failed.' });
    }
  };

  if (authLoading) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#F8FAFC' }}>
        <Navbar />
        <div style={{ maxWidth: '1200px', margin: '48px auto', padding: '0 24px', color: '#475569' }}>
          Loading Seller Portal...
        </div>
      </div>
    );
  }

  if (!isSellerOrAdmin) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#F8FAFC', display: 'flex', flexDirection: 'column' }}>
        <Navbar />
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '32px',
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '16px',
              padding: '36px',
              maxWidth: '460px',
              textAlign: 'center',
            }}
          >
            <Store size={44} color="#0F172A" style={{ margin: '0 auto 12px' }} />
            <h1 style={{ fontSize: '1.4rem', fontWeight: '800', color: '#0F172A', marginBottom: '8px' }}>
              Seller & Admin Access Required
            </h1>
            <p style={{ fontSize: '0.9rem', color: '#64748B', marginBottom: '20px', lineHeight: '1.5' }}>
              {user
                ? 'You are currently signed in as a Buyer. Sign in with a Seller or Admin account to manage products and orders.'
                : 'Please sign in as a Seller or Admin to open the Seller Portal.'}
            </p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
              <Link
                to="/login"
                style={{
                  backgroundColor: '#0F172A',
                  color: '#FFFFFF',
                  padding: '10px 18px',
                  borderRadius: '8px',
                  textDecoration: 'none',
                  fontWeight: '700',
                  fontSize: '0.9rem',
                }}
              >
                Go to Seller Login
              </Link>
              <Link
                to="/"
                style={{
                  backgroundColor: '#F1F5F9',
                  color: '#0F172A',
                  padding: '10px 18px',
                  borderRadius: '8px',
                  textDecoration: 'none',
                  fontWeight: '700',
                  fontSize: '0.9rem',
                }}
              >
                Back to Storefront
              </Link>
            </div>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  const stats = overview?.stats || {};
  const sellerProfile = overview?.seller || {};
  const liveDiscount =
    Number(newProduct.originalPrice) > Number(newProduct.price) && Number(newProduct.price) > 0
      ? Math.round(
          ((Number(newProduct.originalPrice) - Number(newProduct.price)) / Number(newProduct.originalPrice)) *
            100
        )
      : 0;

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#F8FAFC', display: 'flex', flexDirection: 'column' }}>
      <Navbar />

      <main style={{ flex: 1, maxWidth: '1320px', width: '100%', margin: '0 auto', padding: '24px 20px' }}>
        {/* Header Banner */}
        <div
          style={{
            background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)',
            borderRadius: '16px',
            padding: '24px 28px',
            color: '#FFFFFF',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '16px',
            marginBottom: '22px',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
              <span
                style={{
                  backgroundColor: user.role === 'admin' ? '#4F46E5' : '#059669',
                  color: '#FFFFFF',
                  padding: '4px 10px',
                  borderRadius: '999px',
                  fontSize: '0.72rem',
                  fontWeight: '800',
                  letterSpacing: '0.4px',
                }}
              >
                {user.role === 'admin' ? 'OFFICIAL ADMIN SELLER' : 'VERIFIED SELLER PORTAL'}
              </span>
              <span style={{ fontSize: '0.82rem', color: '#94A3B8', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <CheckCircle2 size={14} color="#10B981" /> {sellerProfile.name || user.sellerBusinessName || user.name}
              </span>
            </div>
            <h1 style={{ fontSize: '1.7rem', fontWeight: '900', margin: 0 }}>
              Seller & Inventory Command Center
            </h1>
            <p style={{ fontSize: '0.88rem', color: '#CBD5E1', marginTop: '4px' }}>
              Manage live products, set accurate prices & stock, fulfill incoming buyer orders, and scale across 48 categories.
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            {user.role === 'admin' && (
              <>
                <Link
                  to="/admin/catalog"
                  style={{
                    backgroundColor: '#2563EB',
                    color: '#FFFFFF',
                    padding: '10px 16px',
                    borderRadius: '8px',
                    textDecoration: 'none',
                    fontWeight: '700',
                    fontSize: '0.85rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <Database size={16} /> Bulk CSV & 48 Categories
                </Link>
                <Link
                  to="/admin"
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.12)',
                    color: '#FFFFFF',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    textDecoration: 'none',
                    fontWeight: '700',
                    fontSize: '0.85rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <BarChart3 size={16} /> Admin Revenue
                </Link>
                <Link
                  to="/admin/verify-students"
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.12)',
                    color: '#FFFFFF',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    textDecoration: 'none',
                    fontWeight: '700',
                    fontSize: '0.85rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <ShieldCheck size={16} /> Verify Students
                </Link>
              </>
            )}
            <Link
              to="/"
              style={{
                backgroundColor: '#FFFFFF',
                color: '#0F172A',
                padding: '10px 14px',
                borderRadius: '8px',
                textDecoration: 'none',
                fontWeight: '700',
                fontSize: '0.85rem',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <ExternalLink size={15} /> Buyer Storefront
            </Link>
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '16px',
            marginBottom: '20px',
          }}
        >
          <div style={{ backgroundColor: '#FFF', padding: '18px 20px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '0.8rem', fontWeight: '700' }}>
              <span>LISTED PRODUCTS</span>
              <Package size={18} color="#2563EB" />
            </div>
            <div style={{ fontSize: '1.8rem', fontWeight: '900', color: '#0F172A', marginTop: '6px' }}>
              {stats.totalProducts ?? totalProducts}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#059669', marginTop: '2px', fontWeight: '600' }}>
              {stats.inStockProducts ?? 0} In Stock · {stats.outOfStockProducts ?? 0} Out of Stock
            </div>
          </div>

          <div style={{ backgroundColor: '#FFF', padding: '18px 20px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '0.8rem', fontWeight: '700' }}>
              <span>INCOMING ORDERS</span>
              <ShoppingBag size={18} color="#4F46E5" />
            </div>
            <div style={{ fontSize: '1.8rem', fontWeight: '900', color: '#0F172A', marginTop: '6px' }}>
              {stats.totalOrders ?? orders.length}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748B', marginTop: '2px' }}>
              {stats.unitsSold ?? 0} total units ordered
            </div>
          </div>

          <div style={{ backgroundColor: '#FFF', padding: '18px 20px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '0.8rem', fontWeight: '700' }}>
              <span>GROSS SALES</span>
              <IndianRupee size={18} color="#059669" />
            </div>
            <div style={{ fontSize: '1.8rem', fontWeight: '900', color: '#059669', marginTop: '6px' }}>
              ₹{Number(stats.totalRevenue || 0).toLocaleString('en-IN')}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748B', marginTop: '2px' }}>
              Verified buyer order revenue
            </div>
          </div>

          <div style={{ backgroundColor: '#FFF', padding: '18px 20px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '0.8rem', fontWeight: '700' }}>
              <span>INVENTORY VALUE</span>
              <Store size={18} color="#F59E0B" />
            </div>
            <div style={{ fontSize: '1.8rem', fontWeight: '900', color: '#0F172A', marginTop: '6px' }}>
              ₹{Number(stats.inventoryValue || 0).toLocaleString('en-IN')}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748B', marginTop: '2px' }}>
              Ready-to-ship stock worth
            </div>
          </div>
        </div>

        {/* Live Bargain Chat Quick Bar */}
        <div
          style={{
            backgroundColor: '#EFF6FF',
            border: '1px solid #BFDBFE',
            borderRadius: '12px',
            padding: '12px 16px',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.85rem', color: '#1E3A8A' }}>
            <MessageSquare size={18} color="#2563EB" />
            <span>
              <b>Live Buyer Bargains ({bargains.length}):</b> Buyers can chat directly on your product pages and request custom deals — generate single-use, buyer-locked coupons right here.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setTab('bargains')}
            style={{
              backgroundColor: '#2563EB',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '8px',
              padding: '7px 14px',
              fontSize: '0.8rem',
              fontWeight: '700',
              cursor: 'pointer',
            }}
          >
            Open Bargain Inbox
          </button>
        </div>

        {/* Status Toast */}
        {statusMessage.text && (
          <div
            style={{
              backgroundColor: statusMessage.type === 'success' ? '#ECFDF5' : '#FEF2F2',
              border: `1px solid ${statusMessage.type === 'success' ? '#6EE7B7' : '#FCA5A5'}`,
              color: statusMessage.type === 'success' ? '#065F46' : '#991B1B',
              padding: '12px 16px',
              borderRadius: '10px',
              marginBottom: '16px',
              fontWeight: '700',
              fontSize: '0.88rem',
            }}
          >
            {statusMessage.text}
          </div>
        )}

        {/* Navigation Tabs */}
        <div style={{ display: 'flex', gap: '10px', marginBottom: '18px', flexWrap: 'wrap' }}>
          <button
            onClick={() => setTab('products')}
            style={{
              padding: '10px 18px',
              borderRadius: '8px',
              border: '1px solid #CBD5E1',
              backgroundColor: activeTab === 'products' ? '#0F172A' : '#FFFFFF',
              color: activeTab === 'products' ? '#FFFFFF' : '#334155',
              fontWeight: '700',
              fontSize: '0.88rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Package size={16} /> My Products ({totalProducts})
          </button>
          <button
            onClick={() => setTab('add')}
            style={{
              padding: '10px 18px',
              borderRadius: '8px',
              border: '1px solid #CBD5E1',
              backgroundColor: activeTab === 'add' ? '#2563EB' : '#FFFFFF',
              color: activeTab === 'add' ? '#FFFFFF' : '#334155',
              fontWeight: '700',
              fontSize: '0.88rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <PlusCircle size={16} /> List New Product
          </button>
          <button
            onClick={() => setTab('orders')}
            style={{
              padding: '10px 18px',
              borderRadius: '8px',
              border: '1px solid #CBD5E1',
              backgroundColor: activeTab === 'orders' ? '#0F172A' : '#FFFFFF',
              color: activeTab === 'orders' ? '#FFFFFF' : '#334155',
              fontWeight: '700',
              fontSize: '0.88rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <ShoppingBag size={16} /> Incoming Orders ({orders.length})
          </button>
          <button
            onClick={() => setTab('bargains')}
            style={{
              padding: '10px 18px',
              borderRadius: '8px',
              border: '1px solid #CBD5E1',
              backgroundColor: activeTab === 'bargains' ? '#059669' : '#FFFFFF',
              color: activeTab === 'bargains' ? '#FFFFFF' : '#065F46',
              fontWeight: '700',
              fontSize: '0.88rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <MessageSquare size={16} /> Buyer Bargains ({bargains.length})
          </button>
        </div>

        {/* TAB 1: PRODUCTS LIST */}
        {activeTab === 'products' && (
          <div style={{ backgroundColor: '#FFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '20px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
              <div style={{ position: 'relative', flex: '1 1 280px' }}>
                <Search size={16} color="#94A3B8" style={{ position: 'absolute', left: '12px', top: '12px' }} />
                <input
                  type="text"
                  placeholder="Search your products by title, SKU, or brand..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  style={{
                    width: '100%',
                    padding: '10px 12px 10px 36px',
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    fontSize: '0.9rem',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                style={{
                  padding: '10px 14px',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  fontSize: '0.9rem',
                  backgroundColor: '#FFF',
                }}
              >
                <option value="All">All Categories</option>
                {categories.map((c) => (
                  <option key={c._id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {loading ? (
              <div style={{ padding: '40px', textAlign: 'center', color: '#64748B' }}>Loading products...</div>
            ) : products.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: '#64748B' }}>
                No products listed yet. Click &ldquo;List New Product&rdquo; to publish your first item!
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #E2E8F0', textAlign: 'left', color: '#475569' }}>
                      <th style={{ padding: '10px 8px' }}>Product</th>
                      <th style={{ padding: '10px 8px' }}>Category</th>
                      <th style={{ padding: '10px 8px' }}>MRP</th>
                      <th style={{ padding: '10px 8px' }}>Selling Price</th>
                      <th style={{ padding: '10px 8px' }}>Stock</th>
                      <th style={{ padding: '10px 8px', textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((prod) => (
                      <tr key={prod._id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                        <td style={{ padding: '12px 8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <img
                              src={prod.image || prod.images?.[0]}
                              alt={prod.title}
                              style={{
                                width: '44px',
                                height: '44px',
                                objectFit: 'contain',
                                borderRadius: '6px',
                                border: '1px solid #E2E8F0',
                                backgroundColor: '#F8FAFC',
                              }}
                            />
                            <div>
                              <Link
                                to={`/product/${prod._id}`}
                                style={{ fontWeight: '700', color: '#0F172A', textDecoration: 'none' }}
                              >
                                {prod.title}
                              </Link>
                              <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                                {prod.brand || 'NEXO'} · SKU: {prod.sku || 'N/A'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: '12px 8px', color: '#475569' }}>{prod.categoryName}</td>
                        <td style={{ padding: '12px 8px', color: '#94A3B8', textDecoration: 'line-through' }}>
                          ₹{Number(prod.originalPrice || 0).toLocaleString('en-IN')}
                        </td>
                        <td style={{ padding: '12px 8px', fontWeight: '800', color: '#0F172A' }}>
                          ₹{Number(prod.price || 0).toLocaleString('en-IN')}
                          {prod.discountPercent > 0 && (
                            <span style={{ marginLeft: '6px', fontSize: '0.74rem', color: '#059669' }}>
                              ({prod.discountPercent}% off)
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '12px 8px' }}>
                          <span
                            style={{
                              padding: '3px 8px',
                              borderRadius: '999px',
                              fontSize: '0.75rem',
                              fontWeight: '700',
                              backgroundColor: prod.stock > 0 ? '#DCFCE7' : '#FEE2E2',
                              color: prod.stock > 0 ? '#166534' : '#991B1B',
                            }}
                          >
                            {prod.stock > 0 ? `${prod.stock} units` : 'Out of stock'}
                          </span>
                        </td>
                        <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '8px' }}>
                            <button
                              onClick={() => setEditingProduct({ ...prod })}
                              style={{
                                border: '1px solid #CBD5E1',
                                backgroundColor: '#FFF',
                                borderRadius: '6px',
                                padding: '5px 8px',
                                cursor: 'pointer',
                                color: '#0F172A',
                              }}
                              title="Edit Product"
                            >
                              <Edit3 size={14} />
                            </button>
                            <button
                              onClick={() => handleDeleteProduct(prod._id, prod.title)}
                              style={{
                                border: '1px solid #FCA5A5',
                                backgroundColor: '#FEF2F2',
                                borderRadius: '6px',
                                padding: '5px 8px',
                                cursor: 'pointer',
                                color: '#B91C1C',
                              }}
                              title="Delete Product"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px' }}>
                <span style={{ fontSize: '0.84rem', color: '#64748B' }}>
                  Page {page} of {totalPages}
                </span>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid #CBD5E1', cursor: 'pointer' }}
                  >
                    Previous
                  </button>
                  <button
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid #CBD5E1', cursor: 'pointer' }}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ADD NEW PRODUCT */}
        {activeTab === 'add' && (
          <div style={{ backgroundColor: '#FFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '24px' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: '800', color: '#0F172A', marginBottom: '6px' }}>
              List a New Product on NEXO
            </h2>
            <p style={{ fontSize: '0.85rem', color: '#64748B', marginBottom: '20px' }}>
              All fields save to MongoDB and index live into Meilisearch so buyers find your item immediately.
            </p>

            <form onSubmit={handleCreateProduct} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: '700', marginBottom: '6px' }}>
                  Product Title *
                </label>
                <input
                  required
                  value={newProduct.title}
                  onChange={(e) => setNewProduct({ ...newProduct, title: e.target.value })}
                  placeholder="e.g. Samsung Galaxy S24 5G (256GB)"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: '700', marginBottom: '6px' }}>
                  Brand
                </label>
                <input
                  value={newProduct.brand}
                  onChange={(e) => setNewProduct({ ...newProduct, brand: e.target.value })}
                  placeholder="e.g. Samsung"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: '700', marginBottom: '6px' }}>
                  Category *
                </label>
                <select
                  value={newProduct.categoryName}
                  onChange={(e) => setNewProduct({ ...newProduct, categoryName: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#FFF', boxSizing: 'border-box' }}
                >
                  {categories.map((c) => (
                    <option key={c._id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: '700', marginBottom: '6px' }}>
                  Model Number / SKU
                </label>
                <input
                  value={newProduct.sku}
                  onChange={(e) => setNewProduct({ ...newProduct, sku: e.target.value })}
                  placeholder="Auto-generated if left blank"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: '700', marginBottom: '6px' }}>
                  MRP (Original Price ₹) *
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={newProduct.originalPrice}
                  onChange={(e) => setNewProduct({ ...newProduct, originalPrice: e.target.value })}
                  placeholder="e.g. 79999"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: '700', marginBottom: '6px' }}>
                  Selling Price (₹) * {liveDiscount > 0 && <span style={{ color: '#059669' }}>({liveDiscount}% OFF)</span>}
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={newProduct.price}
                  onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })}
                  placeholder="e.g. 64999"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: '700', marginBottom: '6px' }}>
                  Verified Student Coupon Target Price (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  value={newProduct.studentPrice}
                  onChange={(e) => setNewProduct({ ...newProduct, studentPrice: e.target.value })}
                  placeholder="Optional lower student deal price"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: '700', marginBottom: '6px' }}>
                  Stock Quantity *
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={newProduct.stock}
                  onChange={(e) => setNewProduct({ ...newProduct, stock: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: '700', marginBottom: '6px' }}>
                  Product Image URL *
                </label>
                <input
                  type="url"
                  required
                  value={newProduct.image}
                  onChange={(e) => setNewProduct({ ...newProduct, image: e.target.value })}
                  placeholder="https://..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: '700', marginBottom: '6px' }}>
                  Description
                </label>
                <textarea
                  rows={3}
                  value={newProduct.description}
                  onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })}
                  placeholder="Accurate specifications, box contents, and warranty coverage..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setTab('products')}
                  style={{ padding: '11px 18px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#FFF', fontWeight: '700', cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    padding: '11px 22px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: '#2563EB',
                    color: '#FFF',
                    fontWeight: '800',
                    cursor: 'pointer',
                  }}
                >
                  {submitting ? 'Publishing...' : 'Publish Product Live'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 3: INCOMING ORDERS */}
        {activeTab === 'orders' && (
          <div style={{ backgroundColor: '#FFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '20px' }}>
            <h2 style={{ fontSize: '1.2rem', fontWeight: '800', color: '#0F172A', marginBottom: '14px' }}>
              Incoming Buyer Orders
            </h2>
            {orders.length === 0 ? (
              <div style={{ padding: '36px', textAlign: 'center', color: '#64748B' }}>
                No buyer orders received yet for your store items.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {orders.map((ord) => (
                  <div
                    key={ord._id}
                    style={{
                      border: '1px solid #E2E8F0',
                      borderRadius: '10px',
                      padding: '14px 16px',
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      gap: '12px',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: '800', color: '#0F172A' }}>
                        Order #{String(ord._id).slice(-6).toUpperCase()} · ₹{Number(ord.totalPrice || 0).toLocaleString('en-IN')}
                      </div>
                      <div style={{ fontSize: '0.82rem', color: '#475569', marginTop: '4px' }}>
                        Buyer: {ord.shippingAddress?.fullName || ord.user?.name} ({ord.shippingAddress?.city}, {ord.shippingAddress?.pincode})
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '4px' }}>
                        {(ord.orderItems || []).map((i) => `${i.name} × ${i.quantity}`).join(', ')}
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
                      <span
                        style={{
                          padding: '6px 12px',
                          borderRadius: '999px',
                          fontWeight: '800',
                          fontSize: '0.8rem',
                          backgroundColor:
                            ord.orderStatus === 'Delivered'
                              ? '#DCFCE7'
                              : ord.orderStatus === 'Out for Delivery' || ord.orderStatus === 'Dispatched'
                              ? '#DBEAFE'
                              : ord.orderStatus === 'Packed'
                              ? '#FEF3C7'
                              : '#F1F5F9',
                          color:
                            ord.orderStatus === 'Delivered'
                              ? '#166534'
                              : ord.orderStatus === 'Out for Delivery' || ord.orderStatus === 'Dispatched'
                              ? '#1E40AF'
                              : ord.orderStatus === 'Packed'
                              ? '#92400E'
                              : '#334155',
                        }}
                      >
                        {ord.orderStatus || 'Processing'}
                      </span>
                      <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                        {ord.deliveryLocation || 'NEXO Fulfillment Center'} · AWB: {ord.trackingNumber || 'Pending'}
                      </div>
                      {user?.role === 'admin' ? (
                        <Link
                          to="/admin/dashboard"
                          style={{ fontSize: '0.75rem', color: '#2563EB', fontWeight: '700', textDecoration: 'none' }}
                        >
                          Update Delivery Status in Admin Hub →
                        </Link>
                      ) : (
                        <div style={{ fontSize: '0.72rem', color: '#94A3B8' }}>
                          Delivery tracking managed by NEXO Admin
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: BUYER BARGAINS & PRIVATE COUPON GENERATOR */}
        {activeTab === 'bargains' && (
          <div style={{ backgroundColor: '#FFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '20px' }}>
            <h2 style={{ fontSize: '1.2rem', fontWeight: '800', color: '#0F172A', marginBottom: '14px' }}>
              Direct Buyer Bargain Chats &amp; Private Coupon Generator
            </h2>

            {bargains.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: '#64748B' }}>
                No buyer bargain requests yet. When a buyer clicks &ldquo;Bargain with Seller&rdquo; on any product, their negotiation appears here.
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(240px, 320px) 1fr', gap: '16px', alignItems: 'start' }}>
                {/* Left: Thread List */}
                <div style={{ border: '1px solid #E2E8F0', borderRadius: '10px', overflow: 'hidden' }}>
                  {bargains.map((b) => (
                    <div
                      key={b._id}
                      onClick={() => {
                        setSelectedBargainId(b._id);
                        setActiveBargain(b);
                      }}
                      style={{
                        padding: '12px',
                        borderBottom: '1px solid #F1F5F9',
                        cursor: 'pointer',
                        backgroundColor: activeBargain?._id === b._id ? '#EFF6FF' : '#FFF',
                      }}
                    >
                      <div style={{ fontWeight: '800', fontSize: '0.86rem', color: '#0F172A' }}>
                        {b.buyerName}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#475569', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {b.productTitle}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', fontSize: '0.74rem' }}>
                        <span style={{ fontWeight: '700', color: '#0F172A' }}>
                          Price: ₹{Number(b.productPrice).toLocaleString('en-IN')}
                          {b.requestedPrice ? ` · Offer: ₹${Number(b.requestedPrice).toLocaleString('en-IN')}` : ''}
                        </span>
                        <span
                          style={{
                            padding: '2px 6px',
                            borderRadius: '999px',
                            fontWeight: '800',
                            backgroundColor: b.status === 'coupon_issued' ? '#DCFCE7' : b.status === 'converted' ? '#DBEAFE' : '#F1F5F9',
                            color: b.status === 'coupon_issued' ? '#166534' : b.status === 'converted' ? '#1E40AF' : '#475569',
                          }}
                        >
                          {b.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Right: Active Chat + Private Coupon Generator */}
                {activeBargain && (
                  <div style={{ border: '1px solid #E2E8F0', borderRadius: '10px', overflow: 'hidden' }}>
                    <div style={{ padding: '12px 16px', backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <div>
                        <div style={{ fontWeight: '800', color: '#0F172A' }}>
                          Chat with {activeBargain.buyerName}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#475569' }}>
                          Product: {activeBargain.productTitle} (Listed: ₹{Number(activeBargain.productPrice).toLocaleString('en-IN')})
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleRejectBargain}
                        style={{
                          padding: '6px 10px',
                          borderRadius: '6px',
                          border: '1px solid #FCA5A5',
                          backgroundColor: '#FEF2F2',
                          color: '#B91C1C',
                          fontSize: '0.76rem',
                          fontWeight: '700',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        <Ban size={13} /> Decline Offer
                      </button>
                    </div>

                    {/* Messages */}
                    <div style={{ padding: '14px', maxHeight: '260px', overflowY: 'auto', backgroundColor: '#F1F5F9', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {(activeBargain.messages || []).map((m) => {
                        const isSellerMsg = m.senderRole === 'seller';
                        return (
                          <div
                            key={m._id}
                            style={{
                              alignSelf: isSellerMsg ? 'flex-end' : 'flex-start',
                              maxWidth: '82%',
                              backgroundColor: m.messageType === 'coupon' ? '#ECFDF5' : isSellerMsg ? '#0F172A' : '#FFFFFF',
                              color: m.messageType === 'coupon' ? '#065F46' : isSellerMsg ? '#FFFFFF' : '#0F172A',
                              border: m.messageType === 'coupon' ? '1px dashed #10B981' : '1px solid #E2E8F0',
                              borderRadius: '10px',
                              padding: '8px 12px',
                              fontSize: '0.84rem',
                            }}
                          >
                            <div style={{ fontSize: '0.7rem', opacity: 0.78, fontWeight: '700' }}>
                              {isSellerMsg ? 'You (Seller)' : activeBargain.buyerName}
                              {m.offerAmount ? ` · Offer ₹${Number(m.offerAmount).toLocaleString('en-IN')}` : ''}
                              {m.couponCode ? ` · Coupon ${m.couponCode}` : ''}
                            </div>
                            <div>{m.text}</div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Text Reply Composer */}
                    <form onSubmit={handleSendBargainReply} style={{ padding: '10px 14px', borderTop: '1px solid #E2E8F0', display: 'flex', gap: '8px' }}>
                      <input
                        type="text"
                        placeholder="Reply to buyer..."
                        value={bargainReply}
                        onChange={(e) => setBargainReply(e.target.value)}
                        style={{ flex: 1, padding: '8px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
                      />
                      <button
                        type="submit"
                        style={{ padding: '8px 14px', borderRadius: '8px', border: 'none', backgroundColor: '#0F172A', color: '#FFF', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                      >
                        <Send size={14} /> Send
                      </button>
                    </form>

                    {/* Private Coupon Generator Card */}
                    <form
                      onSubmit={handleGeneratePrivateCoupon}
                      style={{
                        padding: '14px',
                        backgroundColor: '#ECFDF5',
                        borderTop: '1px solid #A7F3D0',
                      }}
                    >
                      <div style={{ fontWeight: '800', fontSize: '0.88rem', color: '#065F46', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Tag size={15} /> Issue Private Buyer-Locked &amp; Single-Use Coupon
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '8px', marginBottom: '8px' }}>
                        <select
                          value={couponForm.discountType}
                          onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value })}
                          style={{ padding: '8px', borderRadius: '6px', border: '1px solid #6EE7B7', fontSize: '0.82rem' }}
                        >
                          <option value="flat">Flat ₹ Discount</option>
                          <option value="percentage">% Percentage Off</option>
                        </select>
                        <input
                          type="number"
                          min="1"
                          required
                          placeholder={couponForm.discountType === 'flat' ? 'Discount ₹ (e.g. 500)' : 'Discount % (max 70)'}
                          value={couponForm.discountValue}
                          onChange={(e) => setCouponForm({ ...couponForm, discountValue: e.target.value })}
                          style={{ padding: '8px', borderRadius: '6px', border: '1px solid #6EE7B7', fontSize: '0.82rem' }}
                        />
                        <select
                          value={couponForm.expiryHours}
                          onChange={(e) => setCouponForm({ ...couponForm, expiryHours: e.target.value })}
                          style={{ padding: '8px', borderRadius: '6px', border: '1px solid #6EE7B7', fontSize: '0.82rem' }}
                        >
                          <option value="12">Valid 12 Hours</option>
                          <option value="24">Valid 24 Hours</option>
                          <option value="48">Valid 48 Hours</option>
                          <option value="72">Valid 72 Hours</option>
                        </select>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <input
                          type="text"
                          placeholder="Optional note (e.g. Final deal valid today)"
                          value={couponForm.message}
                          onChange={(e) => setCouponForm({ ...couponForm, message: e.target.value })}
                          style={{ flex: 1, minWidth: '180px', padding: '8px 10px', borderRadius: '6px', border: '1px solid #6EE7B7', fontSize: '0.82rem' }}
                        />
                        <button
                          type="submit"
                          disabled={issuingCoupon}
                          style={{
                            backgroundColor: '#059669',
                            color: '#FFF',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '9px 16px',
                            fontWeight: '800',
                            fontSize: '0.84rem',
                            cursor: 'pointer',
                          }}
                        >
                          {issuingCoupon ? 'Generating...' : 'Generate & Send Coupon'}
                        </button>
                      </div>
                      {couponForm.discountValue > 0 && (
                        <div style={{ fontSize: '0.76rem', color: '#047857', fontWeight: '700', marginTop: '6px' }}>
                          Buyer Final Price Preview: ₹
                          {Math.max(
                            1,
                            Number(activeBargain.productPrice) -
                              (couponForm.discountType === 'percentage'
                                ? Math.round((Number(activeBargain.productPrice) * Number(couponForm.discountValue)) / 100)
                                : Number(couponForm.discountValue))
                          ).toLocaleString('en-IN')}{' '}
                          (Locked exclusively to {activeBargain.buyerName} &amp; this product · 1-time use)
                        </div>
                      )}
                    </form>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Edit Modal */}
      {editingProduct && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '16px',
          }}
        >
          <div
            style={{
              backgroundColor: '#FFF',
              borderRadius: '14px',
              padding: '24px',
              width: '100%',
              maxWidth: '460px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontWeight: '800', color: '#0F172A' }}>Edit Product</h3>
              <button
                onClick={() => setEditingProduct(null)}
                style={{ border: 'none', background: 'none', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input
                value={editingProduct.title}
                onChange={(e) => setEditingProduct({ ...editingProduct, title: e.target.value })}
                placeholder="Product Title"
                required
                style={{ padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <input
                  type="number"
                  value={editingProduct.originalPrice}
                  onChange={(e) => setEditingProduct({ ...editingProduct, originalPrice: e.target.value })}
                  placeholder="MRP"
                  required
                  style={{ padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
                />
                <input
                  type="number"
                  value={editingProduct.price}
                  onChange={(e) => setEditingProduct({ ...editingProduct, price: e.target.value })}
                  placeholder="Selling Price"
                  required
                  style={{ padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
                />
              </div>
              <input
                type="number"
                value={editingProduct.stock}
                onChange={(e) => setEditingProduct({ ...editingProduct, stock: e.target.value })}
                placeholder="Stock"
                required
                style={{ padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
              />
              <button
                type="submit"
                style={{
                  padding: '11px',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: '#2563EB',
                  color: '#FFF',
                  fontWeight: '800',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <Save size={16} /> Save Changes
              </button>
            </form>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
