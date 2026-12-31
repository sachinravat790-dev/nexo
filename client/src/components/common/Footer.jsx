import { Globe } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function Footer() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isSeller = user?.role === 'seller';

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer style={{ width: '100%', marginTop: 'auto' }}>
      {/* 1. Back to top Strip */}
      <div
        onClick={scrollToTop}
        style={{
          backgroundColor: '#37475A',
          color: '#FFF',
          textAlign: 'center',
          padding: '15px 0',
          fontSize: '0.82rem',
          fontWeight: '600',
          cursor: 'pointer',
          transition: 'background-color 0.2s',
        }}
        onMouseEnter={(e) => (e.target.style.backgroundColor = '#485769')}
        onMouseLeave={(e) => (e.target.style.backgroundColor = '#37475A')}
      >
        Back to top
      </div>

      {/* 2. Main Links Columns Section */}
      <div style={{ backgroundColor: '#232F3E', color: '#DDD', padding: '44px 20px', borderBottom: '1px solid #3A4553' }}>
        <div
          style={{
            maxWidth: '1200px',
            margin: '0 auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '30px',
          }}
        >
          {/* Column 1 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <h4 style={{ color: '#FFF', fontSize: '1rem', fontWeight: '700', marginBottom: '4px' }}>Get to Know Us</h4>
            <span style={{ fontSize: '0.85rem', cursor: 'pointer', color: '#DDD' }}>About NEXO</span>
            <span style={{ fontSize: '0.85rem', cursor: 'pointer', color: '#DDD' }}>Careers</span>
            <span style={{ fontSize: '0.85rem', cursor: 'pointer', color: '#DDD' }}>Press Releases</span>
            <span style={{ fontSize: '0.85rem', cursor: 'pointer', color: '#DDD' }}>NEXO Science & AI</span>
          </div>

          {/* Column 2 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <h4 style={{ color: '#FFF', fontSize: '1rem', fontWeight: '700', marginBottom: '4px' }}>Connect with Us</h4>
            <span style={{ fontSize: '0.85rem', cursor: 'pointer', color: '#DDD' }}>Facebook</span>
            <span style={{ fontSize: '0.85rem', cursor: 'pointer', color: '#DDD' }}>Twitter (X)</span>
            <span style={{ fontSize: '0.85rem', cursor: 'pointer', color: '#DDD' }}>Instagram</span>
            <span style={{ fontSize: '0.85rem', cursor: 'pointer', color: '#DDD' }}>YouTube Community</span>
          </div>

          {/* Column 3 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <h4 style={{ color: '#FFF', fontSize: '1rem', fontWeight: '700', marginBottom: '4px' }}>
              {isSeller || isAdmin ? 'Seller Tools' : 'Shop with NEXO'}
            </h4>
            {isSeller || isAdmin ? (
              <Link to="/seller/dashboard" style={{ fontSize: '0.85rem', color: '#60A5FA', fontWeight: '700', textDecoration: 'none' }}>
                Seller Store Hub
              </Link>
            ) : (
              <Link to="/signup" style={{ fontSize: '0.85rem', color: '#DDD', textDecoration: 'none' }}>
                Become a Seller
              </Link>
            )}
            <span style={{ fontSize: '0.85rem', cursor: 'pointer', color: '#DDD' }}>100% Purchase Protection</span>
            <span style={{ fontSize: '0.85rem', cursor: 'pointer', color: '#DDD' }}>Campus Express Delivery</span>
            <span style={{ fontSize: '0.85rem', cursor: 'pointer', color: '#DDD' }}>24x7 Customer Support</span>
          </div>

          {/* Column 4 - Role-Specific Operations */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <h4 style={{ color: '#FFF', fontSize: '1rem', fontWeight: '700', marginBottom: '4px' }}>
              {isAdmin ? 'Admin Controls' : isSeller ? 'Seller Account' : 'Student Benefits'}
            </h4>
            {!isSeller && !isAdmin && (
              <>
                <Link
                  to="/student-verify"
                  style={{ fontSize: '0.85rem', cursor: 'pointer', color: '#FF9900', fontWeight: 'bold', textDecoration: 'none' }}
                >
                  🎓 Student ID Verification
                </Link>
                <Link to="/orders" style={{ fontSize: '0.85rem', color: '#DDD', textDecoration: 'none' }}>
                  Track Your Orders
                </Link>
              </>
            )}
            {isSeller && (
              <>
                <Link to="/seller/dashboard?tab=products" style={{ fontSize: '0.85rem', color: '#60A5FA', fontWeight: '700', textDecoration: 'none' }}>
                  My Listed Products
                </Link>
                <Link to="/seller/dashboard?tab=orders" style={{ fontSize: '0.85rem', color: '#DDD', textDecoration: 'none' }}>
                  Incoming Buyer Orders
                </Link>
              </>
            )}
            {isAdmin && (
              <>
                <Link
                  to="/admin/dashboard"
                  style={{ fontSize: '0.85rem', cursor: 'pointer', color: '#38BDF8', fontWeight: '700', textDecoration: 'none' }}
                >
                  📊 Admin Operations & Orders Hub
                </Link>
                <Link
                  to="/admin/catalog"
                  style={{ fontSize: '0.85rem', cursor: 'pointer', color: '#93C5FD', fontWeight: '600', textDecoration: 'none' }}
                >
                  📦 Universal Catalog Hub
                </Link>
                <Link
                  to="/admin/verify-students"
                  style={{ fontSize: '0.85rem', cursor: 'pointer', color: '#93C5FD', fontWeight: '600', textDecoration: 'none' }}
                >
                  🛡️ Student Verification Queue
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Middle Logo & Language Bar */}
        <div
          style={{
            maxWidth: '1200px',
            margin: '36px auto 0 auto',
            paddingTop: '28px',
            borderTop: '1px solid rgba(255,255,255,0.1)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: '24px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ fontSize: '1.6rem', fontWeight: '900', color: '#FFF', letterSpacing: '-0.5px' }}>
            nexo
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              border: '1px solid #848688',
              borderRadius: '4px',
              padding: '6px 12px',
              fontSize: '0.8rem',
              color: '#CCC',
              cursor: 'pointer',
            }}
          >
            <Globe size={14} />
            <span>English - EN</span>
          </div>

          <div
            style={{
              border: '1px solid #848688',
              borderRadius: '4px',
              padding: '6px 12px',
              fontSize: '0.8rem',
              color: '#CCC',
              cursor: 'pointer',
            }}
          >
            🇮🇳 India
          </div>
        </div>
      </div>

      {/* 3. Bottom Black Copyright & Legal Strip */}
      <div style={{ backgroundColor: '#131A22', padding: '24px 20px', textAlign: 'center', color: '#999', fontSize: '0.75rem', lineHeight: '1.8' }}>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', flexWrap: 'wrap', marginBottom: '8px' }}>
          <span style={{ cursor: 'pointer' }}>Conditions of Use & Sale</span>
          <span style={{ cursor: 'pointer' }}>Privacy Notice</span>
          {isAdmin && (
            <>
              <Link to="/admin/dashboard" style={{ color: '#38BDF8', textDecoration: 'none' }}>Admin Operations Hub</Link>
              <Link to="/admin/verify-students" style={{ color: '#93C5FD', textDecoration: 'none' }}>Verify Students</Link>
            </>
          )}
        </div>
        <div>© 2026 NEXO, Inc. or its affiliates. All rights reserved. Built for College Students across India.</div>
      </div>
    </footer>
  );
}
