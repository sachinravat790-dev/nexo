import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';
import { useAuth } from '../context/AuthContext';
import apiClient from '../api/apiClient';
import {
  GraduationCap,
  UploadCloud,
  CheckCircle2,
  Clock,
  LogIn,
  UserPlus,
  Lock,
  RefreshCw,
  Copy,
  ArrowRight,
  ShieldCheck,
  Building2,
  Calendar
} from 'lucide-react';

export default function StudentVerification() {
  const { user, login } = useAuth();
  const [collegeName, setCollegeName] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [copied, setCopied] = useState(false);

  // Auth Mode: 'login' or 'register'
  const [authMode, setAuthMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Status & Code
  const [currentStatus, setCurrentStatus] = useState(user?.studentDetails?.verificationStatus || 'none');
  const [studentCode, setStudentCode] = useState(user?.studentDetails?.studentIdCode || null);
  const [verifiedCollege, setVerifiedCollege] = useState(user?.studentDetails?.collegeName || '');

  // 🔄 Live Fetch Profile from Server
  const refreshProfile = async () => {
    const token = localStorage.getItem('nexo_token');
    if (!token) return;

    setRefreshing(true);
    try {
      const res = await apiClient.get('/auth/me');
      if (res.data.success && res.data.user) {
        const u = res.data.user;
        login(u, token);
        setCurrentStatus(u.studentDetails?.verificationStatus || 'none');
        setStudentCode(u.studentDetails?.studentIdCode || null);
        setVerifiedCollege(u.studentDetails?.collegeName || '');
      }
    } catch (err) {
      console.error('Failed to sync profile:', err);
    } finally {
      setRefreshing(false);
    }
  };

  // Sync on component mount
  useEffect(() => {
    refreshProfile();
  }, []);

  // Handle Quick Auth
  const handleQuickAuth = async (e) => {
    e.preventDefault();
    setAuthLoading(true);
    setStatusMessage('');

    try {
      const endpoint = authMode === 'register' ? '/auth/signup' : '/auth/login';
      const payload = authMode === 'register' ? { name, email, password } : { email, password };

      const res = await apiClient.post(endpoint, payload);
      if (res.data.success) {
        localStorage.setItem('nexo_token', res.data.token);
        login(res.data.user, res.data.token);
        setCurrentStatus(res.data.user?.studentDetails?.verificationStatus || 'none');
        setStudentCode(res.data.user?.studentDetails?.studentIdCode || null);
        setVerifiedCollege(res.data.user?.studentDetails?.collegeName || '');
        setStatusMessage('Authentication successful! You can now submit your ID.');
      } else {
        setStatusMessage(res.data.message || 'Login failed.');
      }
    } catch (err) {
      setStatusMessage(err.response?.data?.message || 'Server error. Please ensure backend is running.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      setPreview(URL.createObjectURL(selectedFile));
    }
  };

  // Submit ID for Admin Verification
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!collegeName.trim() || !file) {
      alert('Please enter your college name and select your ID card photo!');
      return;
    }

    setLoading(true);
    setStatusMessage('');

    const token = localStorage.getItem('nexo_token');
    if (!token) {
      setStatusMessage('Please login first to submit verification.');
      setLoading(false);
      return;
    }

    const formData = new FormData();
    formData.append('collegeName', collegeName.trim());
    formData.append('document', file);

    try {
      const res = await apiClient.post('/student/verify', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data.success) {
        setStatusMessage('Document uploaded successfully! Verification request sent to Admin.');
        // Refresh live profile
        await refreshProfile();
      } else {
        setStatusMessage(res.data.message || 'Submission failed');
      }
    } catch (err) {
      setStatusMessage(err.response?.data?.message || 'Error uploading document.');
    } finally {
      setLoading(false);
    }
  };

  const copyCodeToClipboard = () => {
    if (studentCode) {
      navigator.clipboard.writeText(studentCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#F8FAFC', display: 'flex', flexDirection: 'column' }}>
      <Navbar />

      <main style={{ maxWidth: '800px', margin: '40px auto', width: '100%', padding: '0 20px', flex: 1 }}>
        <div style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          border: '1px solid #E2E8F0',
          padding: '36px',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)'
        }}>
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: '28px' }}>
            <div style={{
              width: '56px',
              height: '56px',
              backgroundColor: '#EEF2FF',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 12px auto'
            }}>
              <GraduationCap size={32} color="#4F46E5" />
            </div>
            <h1 style={{ fontSize: '1.8rem', fontWeight: '800', color: '#0F172A', margin: 0 }}>
              NEXO Student Privilege Program
            </h1>
            <p style={{ color: '#64748B', fontSize: '0.95rem', marginTop: '6px' }}>
              Upload your valid College ID card to unlock exclusive student pricing & coupons.
            </p>
          </div>

          {/* 1. AGAR USER LOGIN NAHI HAI */}
          {!user ? (
            <div style={{
              backgroundColor: '#F8FAFC',
              border: '1px solid #E2E8F0',
              borderRadius: '12px',
              padding: '28px',
              textAlign: 'center'
            }}>
              <div style={{ display: 'inline-flex', padding: '10px', background: '#EEF2FF', borderRadius: '50%', color: '#4F46E5', marginBottom: '10px' }}>
                <Lock size={24} />
              </div>

              <div style={{ display: 'inline-flex', backgroundColor: '#E2E8F0', borderRadius: '8px', padding: '3px', marginBottom: '16px' }}>
                <button
                  type="button"
                  onClick={() => { setAuthMode('login'); setStatusMessage(''); }}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '6px',
                    border: 'none',
                    backgroundColor: authMode === 'login' ? '#0F172A' : 'transparent',
                    color: authMode === 'login' ? '#FFF' : '#475569',
                    fontWeight: '700',
                    fontSize: '0.85rem',
                    cursor: 'pointer'
                  }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthMode('register'); setStatusMessage(''); }}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '6px',
                    border: 'none',
                    backgroundColor: authMode === 'register' ? '#0F172A' : 'transparent',
                    color: authMode === 'register' ? '#FFF' : '#475569',
                    fontWeight: '700',
                    fontSize: '0.85rem',
                    cursor: 'pointer'
                  }}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleQuickAuth} style={{ maxWidth: '360px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {authMode === 'register' && (
                  <input
                    type="text"
                    placeholder="Full Name (e.g. Sachin Kumar)"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    style={{ padding: '12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.9rem', outline: 'none' }}
                  />
                )}
                <input
                  type="email"
                  placeholder="Email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  style={{ padding: '12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.9rem', outline: 'none' }}
                />
                <input
                  type="password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  style={{ padding: '12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.9rem', outline: 'none' }}
                />

                {statusMessage && (
                  <div style={{ fontSize: '0.85rem', color: '#DC2626', fontWeight: 'bold' }}>
                    {statusMessage}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  style={{
                    backgroundColor: '#0F172A',
                    color: '#FFF',
                    padding: '12px',
                    borderRadius: '8px',
                    fontWeight: '700',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                    border: 'none'
                  }}
                >
                  {authMode === 'register' ? <UserPlus size={16} /> : <LogIn size={16} />}
                  <span>{authLoading ? 'Authenticating...' : authMode === 'register' ? 'Create Account & Continue' : 'Sign In & Verify ID'}</span>
                </button>
              </form>
            </div>
          ) : currentStatus === 'approved' ? (

            /* 2. ✅ APPROVED VIEW: OFFICIAL DIGITAL STUDENT ID CARD */
            <div>
              {/* Digital Card Preview */}
              <div style={{
                background: 'linear-gradient(135deg, #0F172A 0%, #1E1B4B 50%, #312E81 100%)',
                borderRadius: '16px',
                padding: '30px',
                color: '#FFF',
                boxShadow: '0 10px 30px rgba(15, 23, 42, 0.25)',
                position: 'relative',
                overflow: 'hidden',
                border: '1px solid rgba(255, 255, 255, 0.15)'
              }}>
                {/* Watermark Logo */}
                <div style={{ position: 'absolute', right: '-20px', bottom: '-20px', opacity: 0.05, fontSize: '10rem', fontWeight: '900', pointerEvents: 'none' }}>
                  NEXO
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255, 255, 255, 0.15)', paddingBottom: '16px', marginBottom: '20px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <GraduationCap size={24} color="#818CF8" />
                    <span style={{ fontSize: '1.1rem', fontWeight: '900', letterSpacing: '0.5px' }}>
                      nexo<span style={{ color: '#FF9900' }}>.in</span> STUDENT PASS
                    </span>
                  </div>

                  <span style={{
                    backgroundColor: '#10B981',
                    color: '#FFF',
                    padding: '4px 10px',
                    borderRadius: '9999px',
                    fontSize: '0.75rem',
                    fontWeight: '800',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}>
                    <CheckCircle2 size={13} />
                    VERIFIED STUDENT
                  </span>
                </div>

                {/* Card Body */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '24px' }}>
                  <div>
                    <span style={{ fontSize: '0.72rem', color: '#94A3B8', textTransform: 'uppercase', fontWeight: '700' }}>Student Name</span>
                    <div style={{ fontSize: '1.2rem', fontWeight: '800', color: '#FFF' }}>{user.name}</div>
                    <div style={{ fontSize: '0.78rem', color: '#CBD5E1' }}>{user.email}</div>
                  </div>

                  <div>
                    <span style={{ fontSize: '0.72rem', color: '#94A3B8', textTransform: 'uppercase', fontWeight: '700' }}>Verified Institution</span>
                    <div style={{ fontSize: '0.95rem', fontWeight: '700', color: '#E2E8F0', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Building2 size={15} color="#A5B4FC" />
                      <span>{verifiedCollege || user?.studentDetails?.collegeName || 'Verified University'}</span>
                    </div>
                  </div>
                </div>

                {/* Unique Student ID Code Strip */}
                <div style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.1)',
                  borderRadius: '10px',
                  padding: '14px 18px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  backdropFilter: 'blur(5px)',
                  border: '1px dashed rgba(255, 255, 255, 0.25)'
                }}>
                  <div>
                    <div style={{ fontSize: '0.7rem', color: '#A5B4FC', fontWeight: '700', textTransform: 'uppercase' }}>
                      Official Student Pass ID
                    </div>
                    <div style={{ fontSize: '1.35rem', fontWeight: '900', color: '#FCD34D', letterSpacing: '1px', fontFamily: 'monospace' }}>
                      {studentCode || user?.studentDetails?.studentIdCode || 'NEXO-STU-2026-3716'}
                    </div>
                  </div>

                  <button
                    onClick={copyCodeToClipboard}
                    style={{
                      backgroundColor: copied ? '#10B981' : '#FFFFFF',
                      color: copied ? '#FFFFFF' : '#0F172A',
                      padding: '8px 14px',
                      borderRadius: '8px',
                      fontSize: '0.8rem',
                      fontWeight: '700',
                      border: 'none',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      transition: 'all 0.2s'
                    }}
                  >
                    {copied ? <CheckCircle2 size={14} /> : <Copy size={14} />}
                    <span>{copied ? 'Copied!' : 'Copy Code'}</span>
                  </button>
                </div>
              </div>

              {/* Shopping CTA */}
              <div style={{ textAlign: 'center', marginTop: '24px' }}>
                <p style={{ color: '#059669', fontSize: '0.95rem', fontWeight: '700', marginBottom: '14px' }}>
                  🎉 Your student pass is active! Student pricing is unlocked automatically across all categories.
                </p>
                <Link
                  to="/"
                  style={{
                    backgroundColor: '#0F172A',
                    color: '#FFF',
                    padding: '12px 28px',
                    borderRadius: '8px',
                    fontSize: '0.92rem',
                    fontWeight: '700',
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  <span>Shop Verified Student Deals Now</span>
                  <ArrowRight size={16} />
                </Link>
              </div>
            </div>

          ) : currentStatus === 'pending' ? (

            /* 3. ⏳ PENDING REVIEW VIEW */
            <div style={{
              backgroundColor: '#FFFBEB',
              border: '1px solid #FDE68A',
              borderRadius: '12px',
              padding: '28px',
              textAlign: 'center'
            }}>
              <div style={{
                width: '56px',
                height: '56px',
                backgroundColor: '#FEF3C7',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 12px auto'
              }}>
                <Clock size={32} color="#D97706" />
              </div>
              <h3 style={{ fontSize: '1.3rem', fontWeight: '800', color: '#B45309', margin: 0 }}>
                Verification Under Review
              </h3>
              <p style={{ color: '#92400E', fontSize: '0.92rem', marginTop: '8px', lineHeight: '1.6', maxWidth: '540px', margin: '8px auto 0 auto' }}>
                Aapka College ID Card secure server par upload ho chuka hai. Anti-fraud check ke liye NEXO Admin aapke document ki authenticity verify kar raha hai.
              </p>

              <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '20px', flexWrap: 'wrap' }}>
                <button
                  onClick={refreshProfile}
                  disabled={refreshing}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    backgroundColor: '#B45309',
                    color: '#FFF',
                    padding: '10px 20px',
                    borderRadius: '8px',
                    fontSize: '0.85rem',
                    fontWeight: '700',
                    border: 'none',
                    cursor: 'pointer'
                  }}
                >
                  <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
                  <span>{refreshing ? 'Checking...' : 'Check Live Approval Status 🔄'}</span>
                </button>

                {/* Admin Shortcut for Testing */}
                <Link
                  to="/admin/verify-students"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #CBD5E1',
                    color: '#334155',
                    padding: '10px 18px',
                    borderRadius: '8px',
                    fontSize: '0.85rem',
                    fontWeight: '700',
                    textDecoration: 'none'
                  }}
                >
                  <ShieldCheck size={16} color="#4F46E5" />
                  <span>Open Admin Approval Queue ➔</span>
                </Link>
              </div>
            </div>

          ) : (

            /* 4. 📝 UPLOAD FORM (First-time upload) */
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div style={{ background: '#EEF2FF', padding: '10px 14px', borderRadius: '8px', fontSize: '0.85rem', color: '#3730A3', fontWeight: '600' }}>
                Signed in as: <strong>{user.name} ({user.email})</strong>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.9rem', fontWeight: '700', color: '#1E293B', marginBottom: '8px' }}>
                  College / University Name:
                </label>
                <input
                  type="text"
                  placeholder="e.g. SAGE University Indore"
                  value={collegeName}
                  onChange={(e) => setCollegeName(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    fontSize: '0.95rem',
                    outline: 'none'
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.9rem', fontWeight: '700', color: '#1E293B', marginBottom: '8px' }}>
                  Upload College ID Card (Photo or PDF):
                </label>
                <div style={{
                  border: '2px dashed #CBD5E1',
                  borderRadius: '12px',
                  padding: '24px',
                  textAlign: 'center',
                  backgroundColor: '#F8FAFC',
                  cursor: 'pointer'
                }}>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                    id="id-upload"
                  />
                  <label htmlFor="id-upload" style={{ cursor: 'pointer' }}>
                    <UploadCloud size={40} color="#6366F1" style={{ margin: '0 auto 8px auto' }} />
                    <div style={{ fontSize: '0.95rem', fontWeight: '600', color: '#4F46E5' }}>Click to select your College ID photo</div>
                    <div style={{ fontSize: '0.78rem', color: '#64748B', marginTop: '4px' }}>PNG, JPG or PDF (Max 5MB)</div>
                  </label>
                </div>
              </div>

              {preview && (
                <div style={{ textAlign: 'center' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: '700', color: '#475569' }}>Selected Document Preview:</span>
                  <div style={{ marginTop: '8px', height: '140px' }}>
                    <img src={preview} alt="ID Preview" style={{ maxHeight: '100%', borderRadius: '8px', border: '1px solid #E2E8F0' }} />
                  </div>
                </div>
              )}

              {statusMessage && (
                <div style={{
                  padding: '10px',
                  borderRadius: '8px',
                  backgroundColor: statusMessage.includes('successfully') ? '#F0FDF4' : '#EEF2FF',
                  color: statusMessage.includes('successfully') ? '#166534' : '#3730A3',
                  fontSize: '0.88rem',
                  fontWeight: '600',
                  textAlign: 'center'
                }}>
                  {statusMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                style={{
                  backgroundColor: '#4F46E5',
                  color: '#FFF',
                  padding: '14px',
                  borderRadius: '10px',
                  fontWeight: '700',
                  fontSize: '1rem',
                  cursor: 'pointer',
                  border: 'none',
                  transition: 'background 0.2s'
                }}
              >
                {loading ? 'Uploading ID Card...' : 'Submit for Student Verification'}
              </button>
            </form>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}