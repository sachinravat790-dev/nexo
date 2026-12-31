import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import apiClient from '../api/apiClient';
import { LogIn, UserPlus, ShieldCheck, ShoppingBag, Store, Sparkles } from 'lucide-react';

export default function Auth() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [isRegister, setIsRegister] = useState(location.pathname === '/signup');
  const [accountType, setAccountType] = useState('buyer'); // 'buyer' | 'seller'
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleRoleSwitch = (nextRole) => {
    setAccountType(nextRole);
    setErrorMessage('');
  };

  const handleFillAdminDemo = () => {
    setIsRegister(false);
    setAccountType('seller');
    setEmail('admin@nexo.com');
    setPassword('Admin@123');
    setErrorMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage('');

    try {
      const endpoint = isRegister ? '/auth/signup' : '/auth/login';
      const payload = isRegister
        ? {
            name,
            email,
            password,
            accountType,
            role: accountType === 'seller' ? 'seller' : 'customer',
            businessName: accountType === 'seller' ? businessName : undefined,
          }
        : { email, password, loginAs: accountType };

      const res = await apiClient.post(endpoint, payload);

      if (res.data.success) {
        localStorage.setItem('nexo_token', res.data.token);
        login(res.data.user, res.data.token);

        const role = res.data.user?.role;
        if (role === 'seller') {
          navigate('/seller/dashboard');
        } else if (role === 'admin') {
          navigate(accountType === 'seller' ? '/seller/dashboard' : '/');
        } else {
          navigate('/');
        }
      } else {
        setErrorMessage(res.data.message || 'Authentication failed');
      }
    } catch (err) {
      setErrorMessage(
        err.response?.data?.message || 'Server error. Please ensure backend is running.'
      );
    } finally {
      setLoading(false);
    }
  };

  const isSellerMode = accountType === 'seller';

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#F8FAFC',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
      }}
    >
      {/* Brand Header */}
      <div style={{ textAlign: 'center', marginBottom: '20px' }}>
        <Link to="/" style={{ textDecoration: 'none' }}>
          <div style={{ fontSize: '2.2rem', fontWeight: '900', color: '#0F172A', letterSpacing: '-0.5px' }}>
            nexo
          </div>
        </Link>
        <p style={{ color: '#64748B', fontSize: '0.9rem', marginTop: '4px' }}>
          Shop Smart. Live Better.
        </p>
      </div>

      {/* Main Card */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          border: '1px solid #E2E8F0',
          padding: '32px',
          width: '100%',
          maxWidth: '470px',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)',
        }}
      >
        {/* Sign In / Create Account Toggle */}
        <div
          style={{
            display: 'flex',
            backgroundColor: '#F1F5F9',
            borderRadius: '10px',
            padding: '4px',
            marginBottom: '20px',
          }}
        >
          <button
            type="button"
            onClick={() => {
              setIsRegister(false);
              setErrorMessage('');
            }}
            style={{
              flex: 1,
              padding: '10px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: !isRegister ? '#FFFFFF' : 'transparent',
              color: !isRegister ? '#0F172A' : '#64748B',
              fontWeight: '700',
              fontSize: '0.9rem',
              cursor: 'pointer',
              boxShadow: !isRegister ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
              transition: 'all 0.2s',
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRegister(true);
              setErrorMessage('');
            }}
            style={{
              flex: 1,
              padding: '10px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: isRegister ? '#FFFFFF' : 'transparent',
              color: isRegister ? '#0F172A' : '#64748B',
              fontWeight: '700',
              fontSize: '0.9rem',
              cursor: 'pointer',
              boxShadow: isRegister ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
              transition: 'all 0.2s',
            }}
          >
            Create Account
          </button>
        </div>

        {/* Role Selector: Buyer vs Seller / Admin */}
        <div style={{ marginBottom: '20px' }}>
          <div
            style={{
              fontSize: '0.78rem',
              fontWeight: '700',
              color: '#475569',
              textTransform: 'uppercase',
              letterSpacing: '0.4px',
              marginBottom: '8px',
            }}
          >
            {isRegister ? 'Register As' : 'Sign In As'}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <button
              type="button"
              onClick={() => handleRoleSwitch('buyer')}
              style={{
                padding: '12px',
                borderRadius: '10px',
                border: accountType === 'buyer' ? '2px solid #2563EB' : '1px solid #CBD5E1',
                backgroundColor: accountType === 'buyer' ? '#EFF6FF' : '#FFFFFF',
                cursor: 'pointer',
                textAlign: 'left',
                transition: 'all 0.15s ease',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <ShoppingBag size={18} color={accountType === 'buyer' ? '#2563EB' : '#64748B'} />
                <span
                  style={{
                    fontWeight: '800',
                    fontSize: '0.92rem',
                    color: accountType === 'buyer' ? '#1E3A8A' : '#0F172A',
                  }}
                >
                  Buyer
                </span>
              </div>
              <div style={{ fontSize: '0.74rem', color: '#64748B', lineHeight: '1.3' }}>
                Shop deals, student offers, cart & orders
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleRoleSwitch('seller')}
              style={{
                padding: '12px',
                borderRadius: '10px',
                border: isSellerMode ? '2px solid #0F172A' : '1px solid #CBD5E1',
                backgroundColor: isSellerMode ? '#F8FAFC' : '#FFFFFF',
                cursor: 'pointer',
                textAlign: 'left',
                transition: 'all 0.15s ease',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <Store size={18} color={isSellerMode ? '#0F172A' : '#64748B'} />
                <span style={{ fontWeight: '800', fontSize: '0.92rem', color: '#0F172A' }}>
                  Seller / Admin
                </span>
              </div>
              <div style={{ fontSize: '0.74rem', color: '#64748B', lineHeight: '1.3' }}>
                List products, prices, inventory & orders
              </div>
            </button>
          </div>
        </div>

        <h1 style={{ fontSize: '1.35rem', fontWeight: '800', color: '#0F172A', marginBottom: '6px' }}>
          {isRegister
            ? isSellerMode
              ? 'Create your NEXO Seller Store'
              : 'Create your Buyer account'
            : isSellerMode
            ? 'Seller & Admin Hub Login'
            : 'Buyer Sign In'}
        </h1>
        <p style={{ fontSize: '0.84rem', color: '#64748B', marginBottom: '18px' }}>
          {isSellerMode
            ? 'Access your Seller Dashboard to list products, track orders & manage prices.'
            : isRegister
            ? 'Sign up to shop 48+ categories, track orders & unlock student deals.'
            : 'Sign in to view your cart, orders, wishlist & student discounts.'}
        </p>

        {/* Official Admin/Seller Quick Login Banner */}
        {isSellerMode && !isRegister && (
          <div
            style={{
              backgroundColor: '#EEF2FF',
              border: '1px solid #C7D2FE',
              borderRadius: '10px',
              padding: '10px 12px',
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
            }}
          >
            <div style={{ fontSize: '0.76rem', color: '#312E81', lineHeight: '1.4' }}>
              <div style={{ fontWeight: '800', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Sparkles size={13} /> Official Admin Seller Account
              </div>
              <div>
                Email: <b>admin@nexo.com</b> &nbsp;|&nbsp; Pass: <b>Admin@123</b>
              </div>
            </div>
            <button
              type="button"
              onClick={handleFillAdminDemo}
              style={{
                backgroundColor: '#312E81',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '6px',
                padding: '6px 10px',
                fontSize: '0.75rem',
                fontWeight: '700',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              Auto-Fill
            </button>
          </div>
        )}

        {errorMessage && (
          <div
            style={{
              backgroundColor: '#FEF2F2',
              border: '1px solid #FCA5A5',
              color: '#B91C1C',
              padding: '10px 14px',
              borderRadius: '8px',
              fontSize: '0.84rem',
              marginBottom: '16px',
              fontWeight: '600',
            }}
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {isRegister && (
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.84rem',
                  fontWeight: '700',
                  color: '#334155',
                  marginBottom: '6px',
                }}
              >
                Your Full Name
              </label>
              <input
                type="text"
                placeholder="e.g. Sachin Kumar"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  fontSize: '0.92rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          )}

          {isRegister && isSellerMode && (
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.84rem',
                  fontWeight: '700',
                  color: '#334155',
                  marginBottom: '6px',
                }}
              >
                Store / Business Name
              </label>
              <input
                type="text"
                placeholder="e.g. NEXO Electronics Hub"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                required
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  fontSize: '0.92rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          )}

          <div>
            <label
              style={{
                display: 'block',
                fontSize: '0.84rem',
                fontWeight: '700',
                color: '#334155',
                marginBottom: '6px',
              }}
            >
              Email Address
            </label>
            <input
              type="email"
              placeholder={isSellerMode ? 'e.g. admin@nexo.com' : 'e.g. sachin@gmail.com'}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={{
                width: '100%',
                padding: '11px 14px',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                fontSize: '0.92rem',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div>
            <label
              style={{
                display: 'block',
                fontSize: '0.84rem',
                fontWeight: '700',
                color: '#334155',
                marginBottom: '6px',
              }}
            >
              Password
            </label>
            <input
              type="password"
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={{
                width: '100%',
                padding: '11px 14px',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                fontSize: '0.92rem',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              backgroundColor: isSellerMode ? '#0F172A' : '#2563EB',
              color: '#FFF',
              padding: '13px',
              borderRadius: '8px',
              fontWeight: '700',
              fontSize: '0.95rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              cursor: 'pointer',
              border: 'none',
              marginTop: '4px',
              transition: 'background 0.2s',
            }}
          >
            {isRegister ? <UserPlus size={18} /> : <LogIn size={18} />}
            <span>
              {loading
                ? isRegister
                  ? 'Creating Account...'
                  : 'Signing in...'
                : isRegister
                ? isSellerMode
                  ? 'Create Seller Account'
                  : 'Create Buyer Account'
                : isSellerMode
                ? 'Sign In to Seller Dashboard'
                : 'Sign In as Buyer'}
            </span>
          </button>
        </form>

        <div
          style={{
            marginTop: '20px',
            paddingTop: '16px',
            borderTop: '1px solid #F1F5F9',
            textAlign: 'center',
            fontSize: '0.85rem',
            color: '#64748B',
          }}
        >
          {isRegister ? (
            <span>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setIsRegister(false);
                  setErrorMessage('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#2563EB',
                  fontWeight: '700',
                  cursor: 'pointer',
                }}
              >
                Sign In
              </button>
            </span>
          ) : (
            <span>
              New to NEXO?{' '}
              <button
                type="button"
                onClick={() => {
                  setIsRegister(true);
                  setErrorMessage('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#2563EB',
                  fontWeight: '700',
                  cursor: 'pointer',
                }}
              >
                Create an account
              </button>
            </span>
          )}
        </div>
      </div>

      {/* Trust Badge */}
      <div
        style={{
          marginTop: '20px',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          color: '#64748B',
          fontSize: '0.8rem',
        }}
      >
        <ShieldCheck size={16} color="#10B981" />
        <span>Bank-grade 256-bit encrypted secure authorization</span>
      </div>
    </div>
  );
}
