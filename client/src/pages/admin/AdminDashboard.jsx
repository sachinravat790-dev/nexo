import { useEffect, useState } from 'react';
import Navbar from '../../components/common/Navbar';
import Footer from '../../components/common/Footer';
import apiClient from '../../api/apiClient';
import { useAuth } from '../../context/AuthContext';
import { Link } from 'react-router-dom';
import {
  Package,
  Truck,
  IndianRupee,
  GraduationCap,
  RefreshCw,
  CheckCircle2,
  Clock,
  ExternalLink,
  ShieldCheck,
  TrendingUp,
  MapPin
} from 'lucide-react';

export default function AdminDashboard() {
  const { user, loading: authLoading } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({ totalOrders: 0, totalRevenue: 0, totalStudentSavings: 0 });
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [filterStatus, setFilterStatus] = useState('All');
  const [locationDrafts, setLocationDrafts] = useState({});

  const fetchData = async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [ordersRes, statsRes] = await Promise.all([
        apiClient.get('/orders/all'),
        apiClient.get('/orders/admin/stats')
      ]);

      if (ordersRes.data.success) {
        setOrders(ordersRes.data.orders);
      }
      if (statsRes.data.success) {
        setStats(statsRes.data.stats);
      }
    } catch (err) {
      console.error('Failed to load admin dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && isAdmin) {
      fetchData();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, isAdmin]);

  const handleStatusChange = async (orderId, newStatus, customLocation) => {
    setUpdatingId(orderId);
    try {
      const deliveryLocation =
        customLocation !== undefined ? customLocation : locationDrafts[orderId];
      const res = await apiClient.put(`/orders/${orderId}/status`, {
        orderStatus: newStatus,
        ...(deliveryLocation ? { deliveryLocation } : {}),
      });
      if (res.data.success) {
        setOrders((prev) =>
          prev.map((o) =>
            o._id === orderId
              ? {
                  ...o,
                  orderStatus: res.data.order?.orderStatus || newStatus,
                  deliveryLocation: res.data.order?.deliveryLocation || deliveryLocation || o.deliveryLocation,
                }
              : o
          )
        );
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update delivery status');
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredOrders = filterStatus === 'All'
    ? orders
    : orders.filter((o) => o.orderStatus === filterStatus);

  if (authLoading || !isAdmin) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#F8FAFC', display: 'flex', flexDirection: 'column' }}>
        <Navbar />
        <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '32px' }}>
          <div style={{ backgroundColor: '#FFF', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '32px', maxWidth: '440px', textAlign: 'center' }}>
            <ShieldCheck size={40} color="#4F46E5" style={{ margin: '0 auto 12px' }} />
            <h2 style={{ margin: '0 0 8px 0', color: '#0F172A', fontWeight: '800' }}>
              {authLoading ? 'Checking access...' : 'Admin Access Only'}
            </h2>
            {!authLoading && (
              <>
                <p style={{ color: '#64748B', fontSize: '0.9rem', marginBottom: '18px' }}>
                  Platform Operations & Revenue Analytics are restricted to NEXO Admin accounts.
                </p>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                  <Link
                    to={user?.role === 'seller' ? '/seller/dashboard' : '/'}
                    style={{ backgroundColor: '#0F172A', color: '#FFF', padding: '9px 16px', borderRadius: '8px', textDecoration: 'none', fontWeight: '700', fontSize: '0.86rem' }}
                  >
                    {user?.role === 'seller' ? 'Go to Seller Portal' : 'Back to Home'}
                  </Link>
                </div>
              </>
            )}
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#F8FAFC', display: 'flex', flexDirection: 'column' }}>
      <Navbar />

      <main style={{ maxWidth: '1280px', margin: '30px auto', width: '100%', padding: '0 20px', flex: 1 }}>
        {/* Dashboard Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '14px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={28} color="#4F46E5" />
              <h1 style={{ fontSize: '1.8rem', fontWeight: '900', color: '#0F172A', margin: 0 }}>
                NEXO Admin Operations Hub
              </h1>
            </div>
            <p style={{ color: '#64748B', fontSize: '0.9rem', marginTop: '4px' }}>
              Real-time platform sales analytics & live Delhivery courier dispatch control.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <Link
              to="/admin/catalog"
              style={{
                backgroundColor: '#2874F0',
                color: '#FFFFFF',
                border: '1px solid #1D4ED8',
                padding: '10px 16px',
                borderRadius: '8px',
                fontSize: '0.85rem',
                fontWeight: '700',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Package size={16} />
              <span>Universal Product Catalog Hub</span>
            </Link>

            <Link
              to="/admin/verify-students"
              style={{
                backgroundColor: '#EEF2FF',
                color: '#4F46E5',
                border: '1px solid #C7D2FE',
                padding: '10px 16px',
                borderRadius: '8px',
                fontSize: '0.85rem',
                fontWeight: '700',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <GraduationCap size={16} />
              <span>Verify Students Queue</span>
            </Link>

            <button
              onClick={fetchData}
              style={{
                backgroundColor: '#FFFFFF',
                border: '1px solid #CBD5E1',
                padding: '10px 16px',
                borderRadius: '8px',
                fontSize: '0.85rem',
                fontWeight: '600',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <RefreshCw size={14} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* 1. TOP ANALYTICS METRIC CARDS */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '18px',
          marginBottom: '32px'
        }}>
          {/* Card 1: Revenue */}
          <div style={{ backgroundColor: '#FFF', borderRadius: '14px', padding: '20px', border: '1px solid #E2E8F0', boxShadow: '0 2px 10px rgba(0,0,0,0.02)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: '700', color: '#64748B' }}>TOTAL REVENUE</span>
              <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#DCFCE7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <IndianRupee size={18} color="#166534" />
              </div>
            </div>
            <div style={{ fontSize: '1.8rem', fontWeight: '900', color: '#0F172A', marginTop: '10px' }}>
              ₹{stats.totalRevenue.toLocaleString('en-IN')}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#16A34A', marginTop: '4px', fontWeight: '600' }}>
              Live collected orders value
            </div>
          </div>

          {/* Card 2: Orders Placed */}
          <div style={{ backgroundColor: '#FFF', borderRadius: '14px', padding: '20px', border: '1px solid #E2E8F0', boxShadow: '0 2px 10px rgba(0,0,0,0.02)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: '700', color: '#64748B' }}>ORDERS PLACED</span>
              <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#EEF2FF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Package size={18} color="#4F46E5" />
              </div>
            </div>
            <div style={{ fontSize: '1.8rem', fontWeight: '900', color: '#0F172A', marginTop: '10px' }}>
              {stats.totalOrders}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#4F46E5', marginTop: '4px', fontWeight: '600' }}>
              Across all Indian campuses
            </div>
          </div>

          {/* Card 3: Student Savings Given */}
          <div style={{ backgroundColor: '#FFF', borderRadius: '14px', padding: '20px', border: '1px solid #E2E8F0', boxShadow: '0 2px 10px rgba(0,0,0,0.02)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: '700', color: '#64748B' }}>STUDENT SAVINGS GIVEN</span>
              <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#FEF3C7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <GraduationCap size={18} color="#D97706" />
              </div>
            </div>
            <div style={{ fontSize: '1.8rem', fontWeight: '900', color: '#0F172A', marginTop: '10px' }}>
              ₹{stats.totalStudentSavings.toLocaleString('en-IN')}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#D97706', marginTop: '4px', fontWeight: '600' }}>
              Saved by verified students
            </div>
          </div>

          {/* Card 4: Delhivery Courier */}
          <div style={{ backgroundColor: '#FFF', borderRadius: '14px', padding: '20px', border: '1px solid #E2E8F0', boxShadow: '0 2px 10px rgba(0,0,0,0.02)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: '700', color: '#64748B' }}>DELIVERY PARTNER</span>
              <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Truck size={18} color="#0F172A" />
              </div>
            </div>
            <div style={{ fontSize: '1.4rem', fontWeight: '900', color: '#0F172A', marginTop: '12px' }}>
              Delhivery Express
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748B', marginTop: '4px' }}>
              3-Day Campus Surface Courier
            </div>
          </div>
        </div>

        {/* 2. ORDER MANAGEMENT TABLE */}
        <div style={{ backgroundColor: '#FFF', borderRadius: '16px', border: '1px solid #E2E8F0', overflow: 'hidden', boxShadow: '0 4px 15px rgba(0,0,0,0.03)' }}>
          {/* Table Controls Bar */}
          <div style={{
            padding: '16px 22px',
            backgroundColor: '#F8FAFC',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px'
          }}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: '800', color: '#0F172A', margin: 0 }}>
              Live Customer Orders ({filteredOrders.length})
            </h2>

            {/* Filter Pills */}
            <div style={{ display: 'flex', gap: '6px', overflowX: 'auto' }}>
              {['All', 'Processing', 'Packed', 'Dispatched', 'Out for Delivery', 'Delivered'].map((status) => (
                <button
                  key={status}
                  onClick={() => setFilterStatus(status)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '6px',
                    border: '1px solid #CBD5E1',
                    fontSize: '0.78rem',
                    fontWeight: '700',
                    backgroundColor: filterStatus === status ? '#0F172A' : '#FFF',
                    color: filterStatus === status ? '#FFF' : '#475569',
                    cursor: 'pointer'
                  }}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '60px', color: '#64748B' }}>
              Loading platform orders...
            </div>
          ) : filteredOrders.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: '#64748B' }}>
              No orders found matching the filter!
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                <thead style={{ backgroundColor: '#F1F5F9', borderBottom: '1px solid #E2E8F0', color: '#475569' }}>
                  <tr>
                    <th style={{ padding: '12px 16px' }}>Order ID</th>
                    <th style={{ padding: '12px 16px' }}>Student & Campus Address</th>
                    <th style={{ padding: '12px 16px' }}>Items</th>
                    <th style={{ padding: '12px 16px' }}>Amount Paid</th>
                    <th style={{ padding: '12px 16px' }}>Delhivery AWB & Checkpoint</th>
                    <th style={{ padding: '12px 16px', textAlign: 'center' }}>Live Delivery Control</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((order) => (
                    <tr key={order._id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      {/* Order ID */}
                      <td style={{ padding: '14px 16px', fontFamily: 'monospace', fontWeight: '700', color: '#4F46E5' }}>
                        #{order._id.slice(-6).toUpperCase()}
                      </td>

                      {/* Student & Address */}
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ fontWeight: '700', color: '#0F172A' }}>
                          {order.shippingAddress?.fullName}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                          📞 {order.shippingAddress?.phone}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#475569', marginTop: '2px' }}>
                          📍 {order.shippingAddress?.collegeName ? `${order.shippingAddress?.collegeName}, ` : ''}
                          {order.shippingAddress?.hostelOrAddress}, {order.shippingAddress?.city}
                        </div>
                      </td>

                      {/* Items */}
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ fontWeight: '600', color: '#0F172A' }}>
                          {order.orderItems?.length || 1} {order.orderItems?.length === 1 ? 'Product' : 'Products'}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748B', maxWidth: '200px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {order.orderItems?.[0]?.name}
                        </div>
                      </td>

                      {/* Amount Paid & Method */}
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ fontWeight: '800', color: '#0F172A', fontSize: '0.95rem' }}>
                          ₹{order.totalPrice?.toLocaleString('en-IN')}
                        </div>
                        <span style={{
                          display: 'inline-block',
                          fontSize: '0.7rem',
                          fontWeight: '700',
                          backgroundColor: order.paymentMethod === 'UPI' ? '#DCFCE7' : '#FEF3C7',
                          color: order.paymentMethod === 'UPI' ? '#166534' : '#B45309',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          marginTop: '2px'
                        }}>
                          {order.paymentMethod || 'COD'}
                        </span>
                      </td>

                      {/* Delhivery AWB & Checkpoint */}
                      <td style={{ padding: '14px 16px', fontSize: '0.8rem', color: '#334155' }}>
                        <div style={{ fontFamily: 'monospace', fontWeight: '700' }}>{order.trackingNumber}</div>
                        <div style={{ fontSize: '0.73rem', color: '#475569', marginTop: '3px' }}>
                          📍 {order.deliveryLocation || 'NEXO Fulfillment Center'}
                        </div>
                      </td>

                      {/* Live Status & Location Update Action */}
                      <td style={{ padding: '14px 16px', textAlign: 'center', minWidth: '230px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'center' }}>
                          <select
                            value={order.orderStatus}
                            disabled={updatingId === order._id}
                            onChange={(e) => handleStatusChange(order._id, e.target.value)}
                            style={{
                              width: '100%',
                              padding: '6px 10px',
                              borderRadius: '6px',
                              border: '1px solid #CBD5E1',
                              fontWeight: '700',
                              fontSize: '0.8rem',
                              cursor: 'pointer',
                              outline: 'none',
                              backgroundColor:
                                order.orderStatus === 'Delivered'
                                  ? '#DCFCE7'
                                  : order.orderStatus === 'Out for Delivery' || order.orderStatus === 'Dispatched'
                                  ? '#DBEAFE'
                                  : order.orderStatus === 'Packed'
                                  ? '#FEF3C7'
                                  : '#F1F5F9',
                              color:
                                order.orderStatus === 'Delivered'
                                  ? '#166534'
                                  : order.orderStatus === 'Out for Delivery' || order.orderStatus === 'Dispatched'
                                  ? '#1E40AF'
                                  : order.orderStatus === 'Packed'
                                  ? '#92400E'
                                  : '#334155'
                            }}
                          >
                            <option value="Processing">🟡 Processing</option>
                            <option value="Packed">📦 Packed</option>
                            <option value="Dispatched">🚚 Dispatched (Delhivery)</option>
                            <option value="Out for Delivery">🛵 Out for Delivery</option>
                            <option value="Delivered">✅ Delivered to Buyer</option>
                          </select>
                          <div style={{ display: 'flex', gap: '4px', width: '100%' }}>
                            <input
                              type="text"
                              placeholder="Location (e.g. Indore Hub)"
                              value={locationDrafts[order._id] ?? order.deliveryLocation ?? ''}
                              onChange={(e) =>
                                setLocationDrafts((prev) => ({ ...prev, [order._id]: e.target.value }))
                              }
                              style={{
                                flex: 1,
                                padding: '5px 8px',
                                borderRadius: '6px',
                                border: '1px solid #CBD5E1',
                                fontSize: '0.74rem',
                              }}
                            />
                            <button
                              type="button"
                              disabled={updatingId === order._id}
                              onClick={() =>
                                handleStatusChange(
                                  order._id,
                                  order.orderStatus,
                                  locationDrafts[order._id] ?? order.deliveryLocation ?? ''
                                )
                              }
                              style={{
                                padding: '5px 8px',
                                borderRadius: '6px',
                                border: 'none',
                                backgroundColor: '#0F172A',
                                color: '#FFF',
                                fontSize: '0.72rem',
                                fontWeight: '700',
                                cursor: 'pointer',
                              }}
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}