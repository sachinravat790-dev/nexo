import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Footer from '../../components/common/Footer';
import apiClient from '../../api/apiClient';
import { useAuth } from '../../context/AuthContext';
import {
  Package,
  Layers,
  Upload,
  RefreshCw,
  Plus,
  Trash2,
  Edit3,
  Download,
  CheckCircle2,
  AlertTriangle,
  Search,
  Database,
  Server,
  Clock,
  RotateCcw,
  ArrowLeft,
  Image as ImageIcon,
  X,
  TrendingDown,
  Zap,
  ShieldCheck
} from 'lucide-react';

export default function CatalogAdmin() {
  const { user, loading: authLoading } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [activeTab, setActiveTab] = useState('products'); // products | categories | import | suppliers
  const [overview, setOverview] = useState(null);
  const [categoriesTree, setCategoriesTree] = useState([]);
  const [flatCategories, setFlatCategories] = useState([]);
  const [loadingOverview, setLoadingOverview] = useState(true);

  // Products Tab State
  const [products, setProducts] = useState([]);
  const [prodPage, setProdPage] = useState(1);
  const [prodTotalPages, setProdTotalPages] = useState(1);
  const [prodTotal, setProdTotal] = useState(0);
  const [prodQuery, setProdQuery] = useState('');
  const [prodCatFilter, setProdCatFilter] = useState('All');
  const [loadingProducts, setLoadingProducts] = useState(false);

  // Product Form Modal
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [prodForm, setProdForm] = useState({
    title: '',
    sku: '',
    brand: '',
    modelNumber: '',
    categoryName: 'Mobiles & Smartphones',
    subcategory: '',
    originalPrice: '',
    price: '',
    studentPrice: '',
    stock: '0',
    color: '',
    size: '',
    image: '',
    imagesText: '',
    warrantyInfo: '',
    deliveryInfo: '',
    sellerName: 'NEXO Verified Retail',
    description: '',
    tagsText: '',
    specsText: '{}',
  });
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);

  // Variant Modal State
  const [variantModalProduct, setVariantModalProduct] = useState(null);
  const [variantForm, setVariantForm] = useState({
    sku: '',
    color: '',
    size: '',
    storage: '',
    ram: '',
    mrp: '',
    sellingPrice: '',
    stock: '0',
    imagesText: '',
  });
  const [productVariants, setProductVariants] = useState([]);

  // Price History Modal
  const [priceHistoryModal, setPriceHistoryModal] = useState(null);
  const [priceHistoryRows, setPriceHistoryRows] = useState([]);

  // Category Form State
  const [catForm, setCatForm] = useState({ name: '', parentCategoryId: '', description: '' });
  const [savingCat, setSavingCat] = useState(false);

  // Import Tab State
  const [importFile, setImportFile] = useState(null);
  const [duplicateMode, setDuplicateMode] = useState('skip');
  const [importing, setImporting] = useState(false);
  const [importJobs, setImportJobs] = useState([]);
  const [selectedJobDetails, setSelectedJobDetails] = useState(null);

  // Supplier & Reindex State
  const [reindexing, setReindexing] = useState(false);
  const [syncingSupplierId, setSyncingSupplierId] = useState(null);
  const [newSupplierForm, setNewSupplierForm] = useState({
    name: '',
    code: '',
    providerType: 'distributor',
    apiEndpoint: '',
    feedFormat: 'json',
  });
  const [flipkartVerifyStatus, setFlipkartVerifyStatus] = useState(null);
  const [flipkartCategories, setFlipkartCategories] = useState([]);
  const [loadingFlipkart, setLoadingFlipkart] = useState(false);
  const [importingFlipkartCat, setImportingFlipkartCat] = useState(null);
  const [bannerMsg, setBannerMsg] = useState(null);

  const notify = (type, text) => {
    setBannerMsg({ type, text });
    setTimeout(() => setBannerMsg(null), 5000);
  };

  const fetchOverviewAndCategories = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const [ovRes, catRes] = await Promise.all([
        apiClient.get('/admin/catalog/overview'),
        apiClient.get('/admin/catalog/categories'),
      ]);
      if (ovRes.data?.success) setOverview(ovRes.data.overview);
      if (catRes.data?.success) {
        setCategoriesTree(catRes.data.tree || []);
        setFlatCategories(catRes.data.flat || []);
      }
    } catch (err) {
      console.error('Failed to load catalog overview:', err);
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  const fetchProducts = useCallback(async (page = prodPage, q = prodQuery, category = prodCatFilter) => {
    setLoadingProducts(true);
    try {
      const params = new URLSearchParams({ page, limit: 20 });
      if (q.trim()) params.append('q', q.trim());
      if (category && category !== 'All') params.append('category', category);
      const res = await apiClient.get(`/admin/catalog/products?${params.toString()}`);
      if (res.data?.success) {
        setProducts(res.data.products || []);
        setProdTotal(res.data.total || 0);
        setProdTotalPages(res.data.totalPages || 1);
      }
    } catch (err) {
      console.error('Failed to fetch admin products:', err);
    } finally {
      setLoadingProducts(false);
    }
  }, [prodPage, prodQuery, prodCatFilter]);

  const fetchImportJobs = useCallback(async () => {
    try {
      const res = await apiClient.get('/admin/catalog/imports');
      if (res.data?.success) setImportJobs(res.data.jobs || []);
    } catch {}
  }, []);

  useEffect(() => {
    if (!authLoading && isAdmin) {
      fetchOverviewAndCategories();
      fetchProducts(1, '', 'All');
      fetchImportJobs();
    }
  }, [authLoading, isAdmin]);

  // Poll running import jobs automatically
  useEffect(() => {
    const hasActive = importJobs.some((j) => j.status === 'queued' || j.status === 'processing');
    if (!hasActive) return;
    const timer = setInterval(() => {
      fetchImportJobs();
      fetchOverviewAndCategories();
    }, 2000);
    return () => clearInterval(timer);
  }, [importJobs]);

  const openAddProductModal = () => {
    setEditingProduct(null);
    setProdForm({
      title: '',
      sku: '',
      brand: '',
      modelNumber: '',
      categoryName: categoriesTree[0]?.name || 'Mobiles & Smartphones',
      subcategory: '',
      originalPrice: '',
      price: '',
      studentPrice: '',
      stock: '0',
      color: '',
      size: '',
      image: '',
      imagesText: '',
      warrantyInfo: '',
      deliveryInfo: '',
      sellerName: 'NEXO Verified Retail',
      description: '',
      tagsText: '',
      specsText: '{}',
    });
    setIsProductModalOpen(true);
  };

  const openEditProductModal = (prod) => {
    setEditingProduct(prod);
    setProdForm({
      title: prod.title || '',
      sku: prod.sku || '',
      brand: prod.brand || '',
      modelNumber: prod.modelNumber || prod.modelName || '',
      categoryName: prod.categoryName || 'Other Products',
      subcategory: prod.subcategory || '',
      originalPrice: String(prod.originalPrice || ''),
      price: String(prod.price || ''),
      studentPrice: prod.studentPrice != null ? String(prod.studentPrice) : '',
      stock: String(prod.stock ?? 0),
      color: prod.color || '',
      size: prod.size || '',
      image: prod.image || '',
      imagesText: Array.isArray(prod.images) ? prod.images.join('\n') : '',
      warrantyInfo: prod.warrantyInfo || '',
      deliveryInfo: prod.deliveryInfo || '',
      sellerName: prod.sellerName || 'NEXO Verified Retail',
      description: prod.description || '',
      tagsText: Array.isArray(prod.tags) ? prod.tags.join(', ') : '',
      specsText: JSON.stringify(prod.specifications || {}, null, 2),
    });
    setIsProductModalOpen(true);
  };

  const handleMultiImageUpload = async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingImages(true);
    try {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append('images', f));
      const res = await apiClient.post('/admin/catalog/upload-images', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.success && Array.isArray(res.data?.urls)) {
        const currentImgs = prodForm.imagesText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean);
        const merged = [...currentImgs, ...res.data.urls];
        setProdForm((prev) => ({
          ...prev,
          image: prev.image || res.data.urls[0],
          imagesText: merged.join('\n'),
        }));
        notify('success', `Uploaded ${res.data.urls.length} image(s) successfully.`);
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Image upload failed');
    } finally {
      setUploadingImages(false);
    }
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setSavingProduct(true);
    try {
      let specs = {};
      if (prodForm.specsText.trim()) {
        try {
          specs = JSON.parse(prodForm.specsText);
        } catch {
          notify('error', 'Specifications must be valid JSON object.');
          setSavingProduct(false);
          return;
        }
      }

      const images = prodForm.imagesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const primaryImg = prodForm.image.trim() || images[0] || '';
      if (primaryImg && !images.includes(primaryImg)) images.unshift(primaryImg);

      const payload = {
        sku: prodForm.sku.trim(),
        title: prodForm.title.trim(),
        brand: prodForm.brand.trim(),
        modelNumber: prodForm.modelNumber.trim(),
        categoryName: prodForm.categoryName,
        subcategory: prodForm.subcategory.trim(),
        originalPrice: Number(prodForm.originalPrice),
        price: Number(prodForm.price),
        studentPrice: prodForm.studentPrice !== '' ? Number(prodForm.studentPrice) : Number(prodForm.price),
        stock: Number(prodForm.stock) || 0,
        color: prodForm.color.trim(),
        size: prodForm.size.trim(),
        image: primaryImg,
        images,
        warrantyInfo: prodForm.warrantyInfo.trim(),
        deliveryInfo: prodForm.deliveryInfo.trim(),
        sellerName: prodForm.sellerName.trim() || 'NEXO Verified Retail',
        description: prodForm.description.trim() || prodForm.title.trim(),
        tags: prodForm.tagsText
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean),
        specifications: specs,
      };

      if (editingProduct) {
        await apiClient.put(`/admin/catalog/products/${editingProduct._id}`, payload);
        notify('success', `Updated "${payload.title}" & synced to Meilisearch.`);
      } else {
        await apiClient.post('/products', payload);
        notify('success', `Created "${payload.title}" in MongoDB & synced to Meilisearch.`);
      }

      setIsProductModalOpen(false);
      fetchProducts(prodPage, prodQuery, prodCatFilter);
      fetchOverviewAndCategories();
    } catch (err) {
      notify('error', err.response?.data?.message || 'Failed to save product');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (prod) => {
    if (!window.confirm(`Delete "${prod.title}" (${prod.sku || prod._id}) from MongoDB & Meilisearch?`)) return;
    try {
      await apiClient.delete(`/admin/catalog/products/${prod._id}`);
      notify('success', `Deleted "${prod.title}" from catalog and search index.`);
      fetchProducts(prodPage, prodQuery, prodCatFilter);
      fetchOverviewAndCategories();
    } catch (err) {
      notify('error', err.response?.data?.message || 'Delete failed');
    }
  };

  const openVariantModal = async (prod) => {
    setVariantModalProduct(prod);
    setVariantForm({
      sku: `${prod.sku || 'VAR'}-V1`,
      color: '',
      size: '',
      storage: '',
      ram: '',
      mrp: String(prod.originalPrice || ''),
      sellingPrice: String(prod.price || ''),
      stock: String(prod.stock || 0),
      imagesText: '',
    });
    try {
      const res = await apiClient.get(`/products/${prod._id}`);
      if (res.data?.success) {
        setProductVariants(res.data.product?.variants || []);
      }
    } catch {}
  };

  const handleSaveVariant = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post(`/admin/catalog/products/${variantModalProduct._id}/variants`, {
        ...variantForm,
        mrp: Number(variantForm.mrp),
        sellingPrice: Number(variantForm.sellingPrice),
        stock: Number(variantForm.stock) || 0,
        images: variantForm.imagesText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      if (res.data?.success) {
        notify('success', `Variant ${res.data.variant.sku} saved.`);
        openVariantModal(variantModalProduct);
        fetchProducts(prodPage, prodQuery, prodCatFilter);
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Variant save failed');
    }
  };

  const openPriceHistoryModal = async (prod) => {
    setPriceHistoryModal(prod);
    setPriceHistoryRows([]);
    try {
      const res = await apiClient.get(`/admin/catalog/products/${prod._id}/price-history`);
      if (res.data?.success) setPriceHistoryRows(res.data.history || []);
    } catch {}
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!catForm.name.trim()) return;
    setSavingCat(true);
    try {
      await apiClient.post('/admin/catalog/categories', {
        name: catForm.name.trim(),
        parentCategoryId: catForm.parentCategoryId || null,
        description: catForm.description.trim(),
      });
      setCatForm({ name: '', parentCategoryId: '', description: '' });
      notify('success', 'Category created successfully.');
      fetchOverviewAndCategories();
    } catch (err) {
      notify('error', err.response?.data?.message || 'Category creation failed');
    } finally {
      setSavingCat(false);
    }
  };

  const handleBulkImport = async (e) => {
    e.preventDefault();
    if (!importFile) {
      notify('error', 'Please select a .csv, .xlsx, or .json file first.');
      return;
    }
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append('file', importFile);
      fd.append('duplicateMode', duplicateMode);
      const res = await apiClient.post('/admin/catalog/import', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.success) {
        notify('success', res.data.message);
        setImportFile(null);
        fetchImportJobs();
        fetchOverviewAndCategories();
        fetchProducts(1, '', 'All');
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Bulk import failed');
    } finally {
      setImporting(false);
    }
  };

  const handleRetryJob = async (jobId) => {
    try {
      const res = await apiClient.post(`/admin/catalog/imports/${jobId}/retry`);
      if (res.data?.success) {
        notify('success', `Retry job ${res.data.job.jobId} started.`);
        fetchImportJobs();
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Retry failed');
    }
  };

  const handleDownloadSampleCsv = () => {
    const csv = [
      'sku,title,brand,modelNumber,categoryName,subcategory,originalPrice,price,stock,color,sellerName,warrantyInfo,deliveryInfo,image,description,tags',
      'SAMPLE-LAP-001,"Dell Inspiron 15 3520 Laptop (i5 12th Gen, 16GB/512GB)",Dell,INSPIRON-3520,"Laptops & Computers","Student Laptops",62990,48990,15,"Carbon Black","NEXO Verified Retail","1 Year Onsite Warranty","2-3 Days Express","https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?w=800","15.6 inch FHD 120Hz Display, Intel Core i5 12th Gen","laptop,dell,i5,student laptop"',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nexo_catalog_sample_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExport = (format) => {
    const baseUrl = apiClient.defaults.baseURL || 'http://localhost:8000/api';
    window.open(`${baseUrl}/admin/catalog/export?format=${format}`, '_blank');
  };

  const handleReindexAll = async () => {
    setReindexing(true);
    try {
      const res = await apiClient.post('/admin/catalog/reindex');
      if (res.data?.success) {
        notify('success', res.data.message);
        fetchOverviewAndCategories();
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Reindex failed');
    } finally {
      setReindexing(false);
    }
  };

  const handleSyncSupplier = async (supId) => {
    setSyncingSupplierId(supId);
    try {
      const res = await apiClient.post(`/admin/catalog/suppliers/${supId}/sync`);
      notify(res.data?.success ? 'success' : 'error', res.data?.message || 'Supplier sync completed');
      fetchOverviewAndCategories();
      fetchImportJobs();
    } catch (err) {
      notify('error', err.response?.data?.message || err.message);
    } finally {
      setSyncingSupplierId(null);
    }
  };

  const handleCreateSupplier = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/admin/catalog/suppliers', newSupplierForm);
      setNewSupplierForm({ name: '', code: '', providerType: 'distributor', apiEndpoint: '', feedFormat: 'json' });
      notify('success', 'Authorized supplier feed added.');
      fetchOverviewAndCategories();
    } catch (err) {
      notify('error', err.response?.data?.message || 'Failed to add supplier');
    }
  };

  const handleVerifyFlipkart = async () => {
    setLoadingFlipkart(true);
    try {
      const res = await apiClient.get('/admin/catalog/flipkart/verify');
      setFlipkartVerifyStatus(res.data);
      notify(res.data?.valid ? 'success' : 'error', res.data?.message || 'Checked credentials');
      fetchOverviewAndCategories();
    } catch (err) {
      const errData = err.response?.data || { valid: false, message: err.message };
      setFlipkartVerifyStatus(errData);
      notify('error', errData.message);
    } finally {
      setLoadingFlipkart(false);
    }
  };

  const handleFetchFlipkartCategories = async () => {
    setLoadingFlipkart(true);
    try {
      const res = await apiClient.get('/admin/catalog/flipkart/categories');
      if (res.data?.success) {
        setFlipkartCategories(res.data.categories || []);
        notify('success', `Fetched ${res.data.totalCategories} live Flipkart Affiliate categories.`);
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Could not load Flipkart categories');
    } finally {
      setLoadingFlipkart(false);
    }
  };

  const handleImportFlipkartCategory = async (categoryKey, mode = 'full') => {
    setImportingFlipkartCat(`${categoryKey}:${mode}`);
    try {
      const res = await apiClient.post(`/admin/catalog/flipkart/import/${encodeURIComponent(categoryKey)}`, {
        mode,
        maxPages: 100,
      });
      if (res.data?.success) {
        notify('success', `Flipkart ${mode} sync (${categoryKey}): imported ${res.data.fetchedCount} items across ${res.data.pagesFetched} page(s).`);
        fetchImportJobs();
        fetchOverviewAndCategories();
        fetchProducts(1, '', 'All');
      }
    } catch (err) {
      notify('error', err.response?.data?.message || 'Flipkart import failed');
    } finally {
      setImportingFlipkartCat(null);
    }
  };

  // Subcategories for currently selected category in Product Modal
  const selectedRootCatNode = categoriesTree.find(
    (c) => c.name.toLowerCase() === prodForm.categoryName.toLowerCase()
  );
  const availableSubcats = selectedRootCatNode?.children || [];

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
                  Platform catalog administration, CSV imports, and supplier controls are restricted to NEXO Admin accounts.
                </p>
                <Link
                  to={user?.role === 'seller' ? '/seller/dashboard' : '/'}
                  style={{ backgroundColor: '#0F172A', color: '#FFF', padding: '9px 16px', borderRadius: '8px', textDecoration: 'none', fontWeight: '700', fontSize: '0.86rem' }}
                >
                  {user?.role === 'seller' ? 'Go to Seller Portal' : 'Back to Home'}
                </Link>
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

      <main style={{ maxWidth: '1360px', margin: '24px auto', width: '100%', padding: '0 20px', flex: 1 }}>
        {/* Header Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
          <div>
            <Link to="/admin" style={{ fontSize: '0.8rem', color: '#4F46E5', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: '600', marginBottom: '6px' }}>
              <ArrowLeft size={14} /> Back to Orders Dashboard
            </Link>
            <h1 style={{ fontSize: '1.7rem', fontWeight: '900', color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Database size={26} color="#2874F0" />
              Universal Catalog Admin Hub
            </h1>
            <p style={{ color: '#64748B', fontSize: '0.88rem', margin: '4px 0 0 0' }}>
              Manage 48+ categories, verified products, SKU variants, batch CSV/Excel/JSON imports, supplier feeds & Meilisearch index sync.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              onClick={handleReindexAll}
              disabled={reindexing}
              style={{
                backgroundColor: '#0F172A',
                color: '#FFF',
                border: 'none',
                borderRadius: '8px',
                padding: '10px 16px',
                fontSize: '0.84rem',
                fontWeight: '700',
                cursor: reindexing ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <RefreshCw size={15} className={reindexing ? 'animate-spin' : ''} />
              {reindexing ? 'Reindexing Meilisearch...' : 'Reindex Meilisearch'}
            </button>
            <button
              onClick={openAddProductModal}
              style={{
                backgroundColor: '#2874F0',
                color: '#FFF',
                border: 'none',
                borderRadius: '8px',
                padding: '10px 16px',
                fontSize: '0.84rem',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Plus size={16} /> Add Product
            </button>
          </div>
        </div>

        {/* Status Notification Banner */}
        {bannerMsg && (
          <div
            style={{
              padding: '12px 16px',
              borderRadius: '8px',
              marginBottom: '18px',
              backgroundColor: bannerMsg.type === 'success' ? '#ECFDF5' : '#FEF2F2',
              border: `1px solid ${bannerMsg.type === 'success' ? '#A7F3D0' : '#FECACA'}`,
              color: bannerMsg.type === 'success' ? '#065F46' : '#991B1B',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.88rem',
              fontWeight: '600',
            }}
          >
            <span>{bannerMsg.text}</span>
            <X size={16} style={{ cursor: 'pointer' }} onClick={() => setBannerMsg(null)} />
          </div>
        )}

        {/* Overview KPI Strip */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '22px' }}>
          <div style={{ backgroundColor: '#FFF', padding: '16px', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748B' }}>MONGODB PRODUCTS</div>
            <div style={{ fontSize: '1.6rem', fontWeight: '900', color: '#0F172A', marginTop: '4px' }}>
              {loadingOverview ? '...' : overview?.totalProducts ?? 0}
            </div>
            <div style={{ fontSize: '0.74rem', color: '#16A34A', marginTop: '2px' }}>
              {overview?.inStockCount ?? 0} verified in stock
            </div>
          </div>

          <div style={{ backgroundColor: '#FFF', padding: '16px', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748B' }}>MEILISEARCH INDEX</div>
            <div style={{ fontSize: '1.6rem', fontWeight: '900', color: '#0F172A', marginTop: '4px' }}>
              {loadingOverview ? '...' : overview?.meilisearch?.numberOfDocuments ?? 0}
            </div>
            <div style={{ fontSize: '0.74rem', color: overview?.meilisearch?.healthy ? '#16A34A' : '#DC2626', marginTop: '2px' }}>
              {overview?.meilisearch?.healthy ? 'Healthy & Synchronized' : 'Engine Offline'}
            </div>
          </div>

          <div style={{ backgroundColor: '#FFF', padding: '16px', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748B' }}>CATEGORIES & SUBS</div>
            <div style={{ fontSize: '1.6rem', fontWeight: '900', color: '#0F172A', marginTop: '4px' }}>
              {loadingOverview ? '...' : overview?.categoriesCount ?? 0}
            </div>
            <div style={{ fontSize: '0.74rem', color: '#4F46E5', marginTop: '2px' }}>
              {categoriesTree.length} Universal Root Departments
            </div>
          </div>

          <div style={{ backgroundColor: '#FFF', padding: '16px', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748B' }}>BRANDS & SUPPLIERS</div>
            <div style={{ fontSize: '1.6rem', fontWeight: '900', color: '#0F172A', marginTop: '4px' }}>
              {overview?.brandsCount ?? 0} / {overview?.suppliers?.length ?? 0}
            </div>
            <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: '2px' }}>
              Verified Sellers: {overview?.sellers?.length ?? 0}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div style={{ display: 'flex', gap: '8px', borderBottom: '2px solid #E2E8F0', marginBottom: '20px', overflowX: 'auto' }}>
          {[
            { id: 'products', label: 'Products & Variants', icon: <Package size={16} /> },
            { id: 'categories', label: `Categories Tree (${categoriesTree.length})`, icon: <Layers size={16} /> },
            { id: 'import', label: 'Bulk Import / Export (10k+)', icon: <Upload size={16} /> },
            { id: 'suppliers', label: 'Suppliers & Feed Sync', icon: <Server size={16} /> },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '10px 18px',
                border: 'none',
                borderBottom: activeTab === tab.id ? '3px solid #2874F0' : '3px solid transparent',
                backgroundColor: activeTab === tab.id ? '#FFFFFF' : 'transparent',
                color: activeTab === tab.id ? '#2874F0' : '#475569',
                fontWeight: activeTab === tab.id ? '800' : '600',
                fontSize: '0.88rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* ==================== TAB 1: PRODUCTS & VARIANTS ==================== */}
        {activeTab === 'products' && (
          <div style={{ backgroundColor: '#FFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
            <div style={{ padding: '16px', backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', gap: '8px', flex: 1, minWidth: '260px' }}>
                <div style={{ position: 'relative', flex: 1, maxWidth: '340px' }}>
                  <Search size={16} color="#94A3B8" style={{ position: 'absolute', left: '10px', top: '10px' }} />
                  <input
                    type="text"
                    placeholder="Filter by title, SKU, brand, model..."
                    value={prodQuery}
                    onChange={(e) => setProdQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && fetchProducts(1, prodQuery, prodCatFilter)}
                    style={{ width: '100%', padding: '8px 10px 8px 34px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
                  />
                </div>
                <select
                  value={prodCatFilter}
                  onChange={(e) => {
                    setProdCatFilter(e.target.value);
                    fetchProducts(1, prodQuery, e.target.value);
                  }}
                  style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.85rem', maxWidth: '220px' }}
                >
                  <option value="All">All Categories</option>
                  {categoriesTree.map((c) => (
                    <option key={c._id} value={c.name}>
                      {c.name} ({c.productCount})
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => fetchProducts(1, prodQuery, prodCatFilter)}
                  style={{ backgroundColor: '#0F172A', color: '#FFF', border: 'none', borderRadius: '6px', padding: '8px 14px', fontSize: '0.82rem', fontWeight: '700', cursor: 'pointer' }}
                >
                  Search
                </button>
              </div>

              <div style={{ fontSize: '0.82rem', color: '#64748B', fontWeight: '600' }}>
                Showing {products.length} of {prodTotal} MongoDB records
              </div>
            </div>

            {loadingProducts ? (
              <div style={{ padding: '40px', textAlign: 'center', color: '#64748B' }}>Loading catalog products...</div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.82rem' }}>
                  <thead style={{ backgroundColor: '#F1F5F9', color: '#475569' }}>
                    <tr>
                      <th style={{ padding: '12px' }}>Product</th>
                      <th style={{ padding: '12px' }}>SKU / Model</th>
                      <th style={{ padding: '12px' }}>Category</th>
                      <th style={{ padding: '12px' }}>MRP / Price</th>
                      <th style={{ padding: '12px' }}>Stock</th>
                      <th style={{ padding: '12px' }}>Search Sync</th>
                      <th style={{ padding: '12px', textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p._id} style={{ borderTop: '1px solid #F1F5F9' }}>
                        <td style={{ padding: '10px 12px', maxWidth: '280px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <img
                              src={p.image || p.images?.[0] || ''}
                              alt=""
                              style={{ width: '40px', height: '40px', objectFit: 'contain', backgroundColor: '#F8FAFC', borderRadius: '4px', border: '1px solid #E2E8F0' }}
                              onError={(e) => (e.target.style.visibility = 'hidden')}
                            />
                            <div>
                              <div style={{ fontWeight: '700', color: '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '210px' }}>
                                {p.title}
                              </div>
                              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                                {p.brand || 'Unbranded'} {p.hasVariants ? '• Has Variants' : ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: '10px 12px', fontFamily: 'monospace', fontSize: '0.75rem' }}>
                          <div style={{ fontWeight: '700', color: '#334155' }}>{p.sku || 'N/A'}</div>
                          <div style={{ color: '#94A3B8' }}>{p.modelNumber || '-'}</div>
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          <div style={{ fontWeight: '600', color: '#0F172A' }}>{p.categoryName}</div>
                          {p.subcategory && <div style={{ fontSize: '0.72rem', color: '#64748B' }}>{p.subcategory}</div>}
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          <div style={{ fontWeight: '800', color: '#0F172A' }}>₹{Number(p.price).toLocaleString('en-IN')}</div>
                          <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                            MRP: <s>₹{Number(p.originalPrice).toLocaleString('en-IN')}</s> ({p.discountPercent || 0}% off)
                          </div>
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          <span
                            style={{
                              padding: '2px 8px',
                              borderRadius: '999px',
                              fontSize: '0.72rem',
                              fontWeight: '700',
                              backgroundColor: p.stock > 0 ? '#DCFCE7' : '#FEE2E2',
                              color: p.stock > 0 ? '#166534' : '#991B1B',
                            }}
                          >
                            {p.stock > 0 ? `${p.stock} in stock` : 'Out of Stock'}
                          </span>
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          <span
                            style={{
                              padding: '2px 8px',
                              borderRadius: '4px',
                              fontSize: '0.72rem',
                              fontWeight: '700',
                              backgroundColor: p.isSearchable ? '#EFF6FF' : '#FEF3C7',
                              color: p.isSearchable ? '#1D4ED8' : '#92400E',
                            }}
                          >
                            {p.isSearchable ? 'Indexed' : 'Pending Sync'}
                          </span>
                        </td>
                        <td style={{ padding: '10px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <button
                            onClick={() => openVariantModal(p)}
                            title="Manage Variants"
                            style={{ background: '#F1F5F9', border: 'none', padding: '5px 8px', borderRadius: '4px', marginRight: '5px', cursor: 'pointer', fontSize: '0.72rem', fontWeight: '600' }}
                          >
                            Variants
                          </button>
                          <button
                            onClick={() => openPriceHistoryModal(p)}
                            title="Price History"
                            style={{ background: '#F1F5F9', border: 'none', padding: '5px 8px', borderRadius: '4px', marginRight: '5px', cursor: 'pointer' }}
                          >
                            <TrendingDown size={13} />
                          </button>
                          <button
                            onClick={() => openEditProductModal(p)}
                            title="Edit Product"
                            style={{ background: '#EEF2FF', color: '#4F46E5', border: 'none', padding: '5px 8px', borderRadius: '4px', marginRight: '5px', cursor: 'pointer' }}
                          >
                            <Edit3 size={13} />
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(p)}
                            title="Delete Product"
                            style={{ background: '#FEF2F2', color: '#DC2626', border: 'none', padding: '5px 8px', borderRadius: '4px', cursor: 'pointer' }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {prodTotalPages > 1 && (
              <div style={{ padding: '14px', display: 'flex', justifyContent: 'center', gap: '8px', borderTop: '1px solid #E2E8F0' }}>
                <button
                  disabled={prodPage <= 1}
                  onClick={() => {
                    const next = prodPage - 1;
                    setProdPage(next);
                    fetchProducts(next, prodQuery, prodCatFilter);
                  }}
                  style={{ padding: '6px 12px', border: '1px solid #CBD5E1', borderRadius: '6px', backgroundColor: '#FFF', cursor: 'pointer' }}
                >
                  Previous
                </button>
                <span style={{ padding: '6px 10px', fontSize: '0.84rem', fontWeight: '600' }}>
                  Page {prodPage} of {prodTotalPages}
                </span>
                <button
                  disabled={prodPage >= prodTotalPages}
                  onClick={() => {
                    const next = prodPage + 1;
                    setProdPage(next);
                    fetchProducts(next, prodQuery, prodCatFilter);
                  }}
                  style={{ padding: '6px 12px', border: '1px solid #CBD5E1', borderRadius: '6px', backgroundColor: '#FFF', cursor: 'pointer' }}
                >
                  Next
                </button>
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 2: CATEGORIES TREE ==================== */}
        {activeTab === 'categories' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
            {/* Add Category / Nested Subcategory Form */}
            <div style={{ backgroundColor: '#FFF', padding: '20px', borderRadius: '12px', border: '1px solid #E2E8F0', height: 'fit-content' }}>
              <h3 style={{ margin: '0 0 14px 0', fontSize: '1.05rem', fontWeight: '800', color: '#0F172A' }}>
                Create Category / Subcategory
              </h3>
              <form onSubmit={handleCreateCategory} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Category Name *</label>
                  <input
                    required
                    type="text"
                    placeholder="e.g. Gaming Monitors or Mechanical Keyboards"
                    value={catForm.name}
                    onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                    style={{ width: '100%', padding: '8px 10px', border: '1px solid #CBD5E1', borderRadius: '6px' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>
                    Parent Category (leave empty for Root)
                  </label>
                  <select
                    value={catForm.parentCategoryId}
                    onChange={(e) => setCatForm({ ...catForm, parentCategoryId: e.target.value })}
                    style={{ width: '100%', padding: '8px 10px', border: '1px solid #CBD5E1', borderRadius: '6px' }}
                  >
                    <option value="">-- Root Department (Level 0) --</option>
                    {flatCategories.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.path || c.name} (Level {c.level})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Description</label>
                  <input
                    type="text"
                    value={catForm.description}
                    onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                    style={{ width: '100%', padding: '8px 10px', border: '1px solid #CBD5E1', borderRadius: '6px' }}
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingCat}
                  style={{ backgroundColor: '#2874F0', color: '#FFF', border: 'none', padding: '10px', borderRadius: '6px', fontWeight: '700', cursor: 'pointer' }}
                >
                  {savingCat ? 'Creating...' : 'Create Category Node'}
                </button>
              </form>
            </div>

            {/* Category Hierarchy Tree */}
            <div style={{ backgroundColor: '#FFF', padding: '20px', borderRadius: '12px', border: '1px solid #E2E8F0', gridColumn: 'span 2' }}>
              <h3 style={{ margin: '0 0 14px 0', fontSize: '1.05rem', fontWeight: '800', color: '#0F172A' }}>
                Universal Categories ({categoriesTree.length} Root / {flatCategories.length} Total)
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px', maxHeight: '620px', overflowY: 'auto' }}>
                {categoriesTree.map((root, idx) => (
                  <div key={root._id} style={{ border: '1px solid #E2E8F0', borderRadius: '8px', padding: '12px', backgroundColor: '#F8FAFC' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <strong style={{ fontSize: '0.86rem', color: '#0F172A' }}>
                        {idx + 1}. {root.name}
                      </strong>
                      <span style={{ fontSize: '0.7rem', backgroundColor: '#EEF2FF', color: '#4338CA', padding: '1px 6px', borderRadius: '999px', fontWeight: '700' }}>
                        {root.productCount || 0}
                      </span>
                    </div>
                    {root.children && root.children.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                        {root.children.map((sub) => (
                          <span
                            key={sub._id}
                            style={{ fontSize: '0.7rem', backgroundColor: '#FFF', border: '1px solid #CBD5E1', padding: '2px 6px', borderRadius: '4px', color: '#475569' }}
                          >
                            {sub.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 3: BULK IMPORT / EXPORT ==================== */}
        {activeTab === 'import' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
              {/* Upload Card */}
              <div style={{ backgroundColor: '#FFF', padding: '20px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                <h3 style={{ margin: '0 0 8px 0', fontSize: '1.05rem', fontWeight: '800', color: '#0F172A' }}>
                  Bulk Catalog Import (CSV / Excel / JSON)
                </h3>
                <p style={{ fontSize: '0.82rem', color: '#64748B', margin: '0 0 14px 0' }}>
                  Supports 10,000+ rows in background batches of 250 with automatic duplicate SKU checking, price history logging, and gated Meilisearch indexing.
                </p>

                <form onSubmit={handleBulkImport} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <input
                    type="file"
                    accept=".csv,.xlsx,.xls,.json"
                    onChange={(e) => setImportFile(e.target.files[0])}
                    style={{ padding: '10px', border: '1px dashed #94A3B8', borderRadius: '8px', backgroundColor: '#F8FAFC' }}
                  />
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>
                      Duplicate SKU Handling:
                    </label>
                    <select
                      value={duplicateMode}
                      onChange={(e) => setDuplicateMode(e.target.value)}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid #CBD5E1' }}
                    >
                      <option value="skip">Skip Duplicate SKUs (Keep existing)</option>
                      <option value="update">Update Existing SKUs (Sync new price & stock)</option>
                    </select>
                  </div>

                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <button
                      type="submit"
                      disabled={importing || !importFile}
                      style={{ backgroundColor: '#2874F0', color: '#FFF', border: 'none', padding: '10px 18px', borderRadius: '6px', fontWeight: '700', cursor: 'pointer', flex: 1 }}
                    >
                      {importing ? 'Uploading & Processing...' : 'Start Batch Import'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadSampleCsv}
                      style={{ backgroundColor: '#F1F5F9', color: '#0F172A', border: '1px solid #CBD5E1', padding: '10px 14px', borderRadius: '6px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <Download size={14} /> Sample CSV
                    </button>
                  </div>
                </form>
              </div>

              {/* Export Card */}
              <div style={{ backgroundColor: '#FFF', padding: '20px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                <h3 style={{ margin: '0 0 8px 0', fontSize: '1.05rem', fontWeight: '800', color: '#0F172A' }}>
                  Export Verified Catalog Data
                </h3>
                <p style={{ fontSize: '0.82rem', color: '#64748B', margin: '0 0 18px 0' }}>
                  Download your full MongoDB product catalog with SKUs, MRP, selling price, discount %, stock levels, and Meilisearch index status.
                </p>
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  <button
                    onClick={() => handleExport('csv')}
                    style={{ backgroundColor: '#0F172A', color: '#FFF', border: 'none', padding: '10px 18px', borderRadius: '6px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Download size={15} /> Export Full CSV
                  </button>
                  <button
                    onClick={() => handleExport('json')}
                    style={{ backgroundColor: '#EEF2FF', color: '#4338CA', border: '1px solid #C7D2FE', padding: '10px 18px', borderRadius: '6px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Download size={15} /> Export Full JSON
                  </button>
                </div>
              </div>
            </div>

            {/* Import Jobs History */}
            <div style={{ backgroundColor: '#FFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
              <div style={{ padding: '14px 18px', backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: '800' }}>Batch Import Jobs</h3>
                <button onClick={fetchImportJobs} style={{ background: 'none', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '5px 10px', fontSize: '0.78rem', cursor: 'pointer' }}>
                  Refresh Jobs
                </button>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.82rem' }}>
                  <thead style={{ backgroundColor: '#F1F5F9', color: '#475569' }}>
                    <tr>
                      <th style={{ padding: '10px 12px' }}>Job ID</th>
                      <th style={{ padding: '10px 12px' }}>File</th>
                      <th style={{ padding: '10px 12px' }}>Status</th>
                      <th style={{ padding: '10px 12px' }}>Progress</th>
                      <th style={{ padding: '10px 12px' }}>Added / Updated</th>
                      <th style={{ padding: '10px 12px' }}>Duplicates</th>
                      <th style={{ padding: '10px 12px' }}>Failed</th>
                      <th style={{ padding: '10px 12px' }}>Indexed</th>
                      <th style={{ padding: '10px 12px' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importJobs.length === 0 ? (
                      <tr>
                        <td colSpan={9} style={{ padding: '24px', textAlign: 'center', color: '#64748B' }}>
                          No import jobs yet. Upload a CSV, Excel, or JSON file above.
                        </td>
                      </tr>
                    ) : (
                      importJobs.map((j) => (
                        <tr key={j.jobId} style={{ borderTop: '1px solid #F1F5F9' }}>
                          <td style={{ padding: '10px 12px', fontFamily: 'monospace', fontWeight: '700' }}>{j.jobId}</td>
                          <td style={{ padding: '10px 12px' }}>{j.filename} ({j.fileType})</td>
                          <td style={{ padding: '10px 12px' }}>
                            <span
                              style={{
                                padding: '2px 8px',
                                borderRadius: '4px',
                                fontSize: '0.72rem',
                                fontWeight: '700',
                                backgroundColor: j.status === 'completed' ? '#DCFCE7' : j.status === 'failed' ? '#FEE2E2' : '#FEF3C7',
                                color: j.status === 'completed' ? '#166534' : j.status === 'failed' ? '#991B1B' : '#92400E',
                              }}
                            >
                              {j.status.toUpperCase()}
                            </span>
                          </td>
                          <td style={{ padding: '10px 12px' }}>{j.processedRows} / {j.totalRows}</td>
                          <td style={{ padding: '10px 12px', color: '#16A34A', fontWeight: '700' }}>
                            +{j.successCount} / ~{j.updatedCount}
                          </td>
                          <td style={{ padding: '10px 12px', color: '#D97706' }}>{j.duplicateCount}</td>
                          <td style={{ padding: '10px 12px', color: '#DC2626', fontWeight: '700' }}>{j.failedCount}</td>
                          <td style={{ padding: '10px 12px', color: '#2563EB', fontWeight: '700' }}>{j.indexedCount}</td>
                          <td style={{ padding: '10px 12px' }}>
                            {j.failedCount > 0 && (
                              <>
                                <button
                                  onClick={async () => {
                                    const res = await apiClient.get(`/admin/catalog/imports/${j.jobId}`);
                                    setSelectedJobDetails(res.data.job);
                                  }}
                                  style={{ marginRight: '6px', padding: '4px 8px', fontSize: '0.72rem', borderRadius: '4px', border: '1px solid #CBD5E1', cursor: 'pointer' }}
                                >
                                  Inspect Errors
                                </button>
                                <button
                                  onClick={() => handleRetryJob(j.jobId)}
                                  style={{ padding: '4px 8px', fontSize: '0.72rem', borderRadius: '4px', border: 'none', backgroundColor: '#2874F0', color: '#FFF', cursor: 'pointer' }}
                                >
                                  Retry Failed
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {selectedJobDetails && (
                <div style={{ padding: '16px', backgroundColor: '#FEF2F2', borderTop: '1px solid #FECACA' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <strong style={{ color: '#991B1B' }}>Failed Rows in {selectedJobDetails.jobId}</strong>
                    <X size={16} style={{ cursor: 'pointer' }} onClick={() => setSelectedJobDetails(null)} />
                  </div>
                  <div style={{ maxHeight: '180px', overflowY: 'auto', fontSize: '0.78rem' }}>
                    {(selectedJobDetails.failedRecords || []).map((f, idx) => (
                      <div key={idx} style={{ padding: '4px 0', borderBottom: '1px solid #FECACA' }}>
                        Row {f.rowNumber} ({f.sku || 'NO SKU'} — {f.title || 'NO TITLE'}): <strong>{f.error}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 4: SUPPLIERS & FEED SYNC ==================== */}
        {activeTab === 'suppliers' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '20px' }}>
            <div style={{ backgroundColor: '#FFF', padding: '20px', borderRadius: '12px', border: '1px solid #E2E8F0', gridColumn: 'span 2' }}>
              <h3 style={{ margin: '0 0 12px 0', fontSize: '1.05rem', fontWeight: '800' }}>
                Configured Data Sources & Supplier APIs
              </h3>
              <p style={{ fontSize: '0.82rem', color: '#64748B', margin: '0 0 16px 0' }}>
                Only authorized supplier APIs and admin catalog feeds are enabled. External affiliate/distributor APIs display missing credentials until authorized keys are added to <code>server/.env</code>.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {(overview?.suppliers || []).map((sup) => (
                  <div
                    key={sup._id}
                    style={{
                      border: '1px solid #E2E8F0',
                      borderRadius: '10px',
                      padding: '14px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '12px',
                      backgroundColor: sup.authConfigured ? '#F8FAFC' : '#FFFBEB',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '0.95rem', color: '#0F172A' }}>{sup.name}</strong>
                        <span style={{ fontSize: '0.7rem', fontFamily: 'monospace', backgroundColor: '#E2E8F0', padding: '2px 6px', borderRadius: '4px' }}>
                          {sup.code}
                        </span>
                        <span
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: '700',
                            padding: '2px 7px',
                            borderRadius: '4px',
                            backgroundColor: sup.authConfigured ? '#DCFCE7' : '#FEF3C7',
                            color: sup.authConfigured ? '#166534' : '#92400E',
                          }}
                        >
                          {sup.authConfigured ? 'Credentials Configured' : 'Missing API Credentials'}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#475569', marginTop: '4px' }}>{sup.description}</div>
                      {sup.requiredEnvVars?.length > 0 && !sup.authConfigured && (
                        <div style={{ fontSize: '0.75rem', color: '#B45309', marginTop: '4px' }}>
                          Required in <code>server/.env</code>: <strong>{sup.requiredEnvVars.join(', ')}</strong>
                        </div>
                      )}
                      {sup.lastSyncMessage && (
                        <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: '4px' }}>
                          Last Sync Status ({sup.lastSyncStatus}): {sup.lastSyncMessage}
                        </div>
                      )}
                    </div>

                    <button
                      onClick={() => handleSyncSupplier(sup._id)}
                      disabled={syncingSupplierId === sup._id}
                      style={{
                        backgroundColor: sup.authConfigured ? '#2874F0' : '#94A3B8',
                        color: '#FFF',
                        border: 'none',
                        padding: '8px 14px',
                        borderRadius: '6px',
                        fontSize: '0.8rem',
                        fontWeight: '700',
                        cursor: 'pointer',
                      }}
                    >
                      {syncingSupplierId === sup._id ? 'Syncing...' : 'Sync Feed Now'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Flipkart Affiliate Official Feed Console */}
            <div style={{ backgroundColor: '#FFF', padding: '20px', borderRadius: '12px', border: '1px solid #BFDBFE', gridColumn: 'span 3' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '800', color: '#1E3A8A' }}>
                    Flipkart Affiliate Product Feed API (v1.1.0 / Delta Sync)
                  </h3>
                  <p style={{ margin: '4px 0 0 0', fontSize: '0.8rem', color: '#475569' }}>
                    Requires <code>FLIPKART_AFFILIATE_ID</code> and <code>FLIPKART_AFFILIATE_TOKEN</code> in <code>server/.env</code>. Supports full <code>nextUrl</code> pagination, <code>validTill</code> expiry refresh, and <code>deltaGet</code> incremental updates.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    onClick={handleVerifyFlipkart}
                    disabled={loadingFlipkart}
                    style={{ backgroundColor: '#0F172A', color: '#FFF', border: 'none', padding: '8px 14px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: '700', cursor: 'pointer' }}
                  >
                    {loadingFlipkart ? 'Checking...' : 'Verify Credentials'}
                  </button>
                  <button
                    onClick={handleFetchFlipkartCategories}
                    disabled={loadingFlipkart}
                    style={{ backgroundColor: '#2874F0', color: '#FFF', border: 'none', padding: '8px 14px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: '700', cursor: 'pointer' }}
                  >
                    Fetch Flipkart Categories
                  </button>
                </div>
              </div>

              {flipkartVerifyStatus && (
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: '8px',
                    marginBottom: '12px',
                    backgroundColor: flipkartVerifyStatus.valid ? '#ECFDF5' : '#FEF2F2',
                    border: `1px solid ${flipkartVerifyStatus.valid ? '#A7F3D0' : '#FECACA'}`,
                    color: flipkartVerifyStatus.valid ? '#065F46' : '#991B1B',
                    fontSize: '0.82rem',
                    fontWeight: '600',
                  }}
                >
                  {flipkartVerifyStatus.message}
                  {flipkartVerifyStatus.missingEnvVars?.length > 0 && (
                    <div style={{ marginTop: '4px', fontFamily: 'monospace', fontSize: '0.76rem' }}>
                      Add to server/.env: {flipkartVerifyStatus.missingEnvVars.join('=... , ')}=...
                    </div>
                  )}
                </div>
              )}

              {flipkartCategories.length > 0 && (
                <div style={{ maxHeight: '280px', overflowY: 'auto', border: '1px solid #E2E8F0', borderRadius: '8px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'left' }}>
                    <thead style={{ backgroundColor: '#F8FAFC', color: '#475569' }}>
                      <tr>
                        <th style={{ padding: '8px 12px' }}>Flipkart Category</th>
                        <th style={{ padding: '8px 12px' }}>Version</th>
                        <th style={{ padding: '8px 12px' }}>Feed Expiry</th>
                        <th style={{ padding: '8px 12px', textAlign: 'right' }}>Import Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {flipkartCategories.map((fc) => (
                        <tr key={fc.categoryKey} style={{ borderTop: '1px solid #F1F5F9' }}>
                          <td style={{ padding: '8px 12px', fontWeight: '700' }}>
                            {fc.categoryName} <span style={{ color: '#94A3B8', fontFamily: 'monospace', fontSize: '0.72rem' }}>({fc.categoryKey})</span>
                          </td>
                          <td style={{ padding: '8px 12px' }}>{fc.variantVersion}</td>
                          <td style={{ padding: '8px 12px', color: '#64748B' }}>
                            {fc.validTill ? new Date(fc.validTill).toLocaleString('en-IN') : 'N/A'}
                          </td>
                          <td style={{ padding: '8px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <button
                              onClick={() => handleImportFlipkartCategory(fc.categoryKey, 'full')}
                              disabled={Boolean(importingFlipkartCat)}
                              style={{ marginRight: '6px', backgroundColor: '#2874F0', color: '#FFF', border: 'none', padding: '5px 10px', borderRadius: '4px', fontSize: '0.74rem', fontWeight: '700', cursor: 'pointer' }}
                            >
                              {importingFlipkartCat === `${fc.categoryKey}:full` ? 'Importing...' : 'Import Full Feed'}
                            </button>
                            {fc.deltaGetUrl && (
                              <button
                                onClick={() => handleImportFlipkartCategory(fc.categoryKey, 'delta')}
                                disabled={Boolean(importingFlipkartCat)}
                                style={{ backgroundColor: '#0F172A', color: '#FFF', border: 'none', padding: '5px 10px', borderRadius: '4px', fontSize: '0.74rem', fontWeight: '700', cursor: 'pointer' }}
                              >
                                {importingFlipkartCat === `${fc.categoryKey}:delta` ? 'Syncing...' : 'Delta Sync'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Add Custom Authorized Feed */}
            <div style={{ backgroundColor: '#FFF', padding: '20px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
              <h3 style={{ margin: '0 0 12px 0', fontSize: '1.02rem', fontWeight: '800' }}>Add Authorized Feed Endpoint</h3>
              <form onSubmit={handleCreateSupplier} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <input
                  required
                  placeholder="Supplier Name"
                  value={newSupplierForm.name}
                  onChange={(e) => setNewSupplierForm({ ...newSupplierForm, name: e.target.value })}
                  style={{ padding: '8px 10px', border: '1px solid #CBD5E1', borderRadius: '6px' }}
                />
                <input
                  required
                  placeholder="Supplier Code (e.g. BRAND_FEED_1)"
                  value={newSupplierForm.code}
                  onChange={(e) => setNewSupplierForm({ ...newSupplierForm, code: e.target.value })}
                  style={{ padding: '8px 10px', border: '1px solid #CBD5E1', borderRadius: '6px' }}
                />
                <input
                  placeholder="Authorized JSON / CSV Feed URL"
                  value={newSupplierForm.apiEndpoint}
                  onChange={(e) => setNewSupplierForm({ ...newSupplierForm, apiEndpoint: e.target.value })}
                  style={{ padding: '8px 10px', border: '1px solid #CBD5E1', borderRadius: '6px' }}
                />
                <select
                  value={newSupplierForm.feedFormat}
                  onChange={(e) => setNewSupplierForm({ ...newSupplierForm, feedFormat: e.target.value })}
                  style={{ padding: '8px 10px', border: '1px solid #CBD5E1', borderRadius: '6px' }}
                >
                  <option value="json">JSON Feed</option>
                  <option value="csv">CSV Feed</option>
                </select>
                <button
                  type="submit"
                  style={{ backgroundColor: '#0F172A', color: '#FFF', border: 'none', padding: '10px', borderRadius: '6px', fontWeight: '700', cursor: 'pointer' }}
                >
                  Save Authorized Supplier
                </button>
              </form>
            </div>
          </div>
        )}
      </main>

      {/* ==================== MODAL: ADD / EDIT PRODUCT ==================== */}
      {isProductModalOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.6)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ backgroundColor: '#FFF', borderRadius: '12px', maxWidth: '780px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid #E2E8F0', paddingBottom: '10px' }}>
              <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '800' }}>
                {editingProduct ? 'Edit Verified Product' : 'Add Real Product to MongoDB'}
              </h2>
              <X size={20} style={{ cursor: 'pointer' }} onClick={() => setIsProductModalOpen(false)} />
            </div>

            <form onSubmit={handleSaveProduct} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div style={{ gridColumn: 'span 2' }}>
                <label style={{ fontSize: '0.76rem', fontWeight: '700' }}>Product Title *</label>
                <input required value={prodForm.title} onChange={(e) => setProdForm({ ...prodForm, title: e.target.value })} style={{ width: '100%', padding: '8px', border: '1px solid #CBD5E1', borderRadius: '6px' }} />
              </div>

              <div>
                <label style={{ fontSize: '0.76rem', fontWeight: '700' }}>Unique SKU *</label>
                <input required disabled={Boolean(editingProduct)} value={prodForm.sku} onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })} placeholder="e.g. MOB-IPH15-128-BLK" style={{ width: '100%', padding: '8px', border: '1px solid #CBD5E1', borderRadius: '6px' }} />
              </div>

              <div>
                <label style={{ fontSize: '0.76rem', fontWeight: '700' }}>Brand</label>
                <input value={prodForm.brand} onChange={(e) => setProdForm({ ...prodForm, brand: e.target.value })} style={{ width: '100%', padding: '8px', border: '1px solid #CBD5E1', borderRadius: '6px' }} />
              </div>

              <div>
                <label style={{ fontSize: '0.76rem', fontWeight: '700' }}>Category *</label>
                <select value={prodForm.categoryName} onChange={(e) => setProdForm({ ...prodForm, categoryName: e.target.value, subcategory: '' })} style={{ width: '100%', padding: '8px', border: '1px solid #CBD5E1', borderRadius: '6px' }}>
                  {categoriesTree.map((c) => (
                    <option key={c._id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.76rem', fontWeight: '700' }}>Subcategory</label>
                <select value={prodForm.subcategory} onChange={(e) => setProdForm({ ...prodForm, subcategory: e.target.value })} style={{ width: '100%', padding: '8px', border: '1px solid #CBD5E1', borderRadius: '6px' }}>
                  <option value="">-- Select Subcategory --</option>
                  {availableSubcats.map((sub) => (
                    <option key={sub._id} value={sub.name}>{sub.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.76rem', fontWeight: '700' }}>Verified MRP (₹) *</label>
                <input required type="number" min="1" value={prodForm.originalPrice} onChange={(e) => setProdForm({ ...prodForm, originalPrice: e.target.value })} style={{ width: '100%', padding: '8px', border: '1px solid #CBD5E1', borderRadius: '6px' }} />
              </div>

              <div>
                <label style={{ fontSize: '0.76rem', fontWeight: '700' }}>Verified Selling Price (₹) *</label>
                <input required type="number" min="1" value={prodForm.price} onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })} style={{ width: '100%', padding: '8px', border: '1px solid #CBD5E1', borderRadius: '6px' }} />
              </div>

              <div>
                <label style={{ fontSize: '0.76rem', fontWeight: '700' }}>Verified Stock Quantity *</label>
                <input required type="number" min="0" value={prodForm.stock} onChange={(e) => setProdForm({ ...prodForm, stock: e.target.value })} style={{ width: '100%', padding: '8px', border: '1px solid #CBD5E1', borderRadius: '6px' }} />
              </div>

              <div>
                <label style={{ fontSize: '0.76rem', fontWeight: '700' }}>Model Number</label>
                <input value={prodForm.modelNumber} onChange={(e) => setProdForm({ ...prodForm, modelNumber: e.target.value })} style={{ width: '100%', padding: '8px', border: '1px solid #CBD5E1', borderRadius: '6px' }} />
              </div>

              <div>
                <label style={{ fontSize: '0.76rem', fontWeight: '700' }}>Seller Name</label>
                <input value={prodForm.sellerName} onChange={(e) => setProdForm({ ...prodForm, sellerName: e.target.value })} style={{ width: '100%', padding: '8px', border: '1px solid #CBD5E1', borderRadius: '6px' }} />
              </div>

              <div>
                <label style={{ fontSize: '0.76rem', fontWeight: '700' }}>Warranty Info</label>
                <input value={prodForm.warrantyInfo} onChange={(e) => setProdForm({ ...prodForm, warrantyInfo: e.target.value })} style={{ width: '100%', padding: '8px', border: '1px solid #CBD5E1', borderRadius: '6px' }} />
              </div>

              <div style={{ gridColumn: 'span 2' }}>
                <label style={{ fontSize: '0.76rem', fontWeight: '700' }}>Upload Real Product Images (Multi-Upload)</label>
                <input type="file" multiple accept="image/*" onChange={handleMultiImageUpload} style={{ display: 'block', marginTop: '4px' }} />
                {uploadingImages && <span style={{ fontSize: '0.75rem', color: '#2874F0' }}>Uploading images...</span>}
              </div>

              <div style={{ gridColumn: 'span 2' }}>
                <label style={{ fontSize: '0.76rem', fontWeight: '700' }}>Image URLs (One per line)</label>
                <textarea rows={2} value={prodForm.imagesText} onChange={(e) => setProdForm({ ...prodForm, imagesText: e.target.value })} placeholder="https://..." style={{ width: '100%', padding: '8px', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '0.8rem' }} />
              </div>

              <div style={{ gridColumn: 'span 2' }}>
                <label style={{ fontSize: '0.76rem', fontWeight: '700' }}>Description *</label>
                <textarea rows={2} required value={prodForm.description} onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })} style={{ width: '100%', padding: '8px', border: '1px solid #CBD5E1', borderRadius: '6px' }} />
              </div>

              <div style={{ gridColumn: 'span 2' }}>
                <label style={{ fontSize: '0.76rem', fontWeight: '700' }}>Specifications (JSON)</label>
                <textarea rows={3} value={prodForm.specsText} onChange={(e) => setProdForm({ ...prodForm, specsText: e.target.value })} style={{ width: '100%', padding: '8px', border: '1px solid #CBD5E1', borderRadius: '6px', fontFamily: 'monospace', fontSize: '0.78rem' }} />
              </div>

              <div style={{ gridColumn: 'span 2', display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                <button type="button" onClick={() => setIsProductModalOpen(false)} style={{ padding: '9px 16px', borderRadius: '6px', border: '1px solid #CBD5E1', backgroundColor: '#FFF' }}>Cancel</button>
                <button type="submit" disabled={savingProduct} style={{ padding: '9px 18px', borderRadius: '6px', border: 'none', backgroundColor: '#2874F0', color: '#FFF', fontWeight: '700', cursor: 'pointer' }}>
                  {savingProduct ? 'Saving & Indexing...' : editingProduct ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: PRODUCT VARIANTS ==================== */}
      {variantModalProduct && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.6)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ backgroundColor: '#FFF', borderRadius: '12px', maxWidth: '680px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0 }}>Variants for {variantModalProduct.title}</h3>
              <X size={20} style={{ cursor: 'pointer' }} onClick={() => setVariantModalProduct(null)} />
            </div>

            {productVariants.length > 0 && (
              <div style={{ marginBottom: '16px', border: '1px solid #E2E8F0', borderRadius: '8px', overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                  <thead style={{ backgroundColor: '#F8FAFC' }}>
                    <tr>
                      <th style={{ padding: '8px', textAlign: 'left' }}>SKU</th>
                      <th style={{ padding: '8px', textAlign: 'left' }}>Color / Size</th>
                      <th style={{ padding: '8px', textAlign: 'left' }}>Price</th>
                      <th style={{ padding: '8px', textAlign: 'left' }}>Stock</th>
                    </tr>
                  </thead>
                  <tbody>
                    {productVariants.map((v) => (
                      <tr key={v._id} style={{ borderTop: '1px solid #F1F5F9' }}>
                        <td style={{ padding: '8px', fontFamily: 'monospace' }}>{v.sku}</td>
                        <td style={{ padding: '8px' }}>{[v.color, v.size, v.storage, v.ram].filter(Boolean).join(' / ') || '-'}</td>
                        <td style={{ padding: '8px', fontWeight: '700' }}>₹{v.sellingPrice} (MRP ₹{v.mrp})</td>
                        <td style={{ padding: '8px' }}>{v.stock}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <form onSubmit={handleSaveVariant} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <input required placeholder="Variant SKU *" value={variantForm.sku} onChange={(e) => setVariantForm({ ...variantForm, sku: e.target.value })} style={{ padding: '8px', border: '1px solid #CBD5E1', borderRadius: '6px' }} />
              <input placeholder="Color (e.g. Midnight Blue)" value={variantForm.color} onChange={(e) => setVariantForm({ ...variantForm, color: e.target.value })} style={{ padding: '8px', border: '1px solid #CBD5E1', borderRadius: '6px' }} />
              <input placeholder="Size (e.g. M, L, UK 9)" value={variantForm.size} onChange={(e) => setVariantForm({ ...variantForm, size: e.target.value })} style={{ padding: '8px', border: '1px solid #CBD5E1', borderRadius: '6px' }} />
              <input placeholder="Storage (e.g. 256GB)" value={variantForm.storage} onChange={(e) => setVariantForm({ ...variantForm, storage: e.target.value })} style={{ padding: '8px', border: '1px solid #CBD5E1', borderRadius: '6px' }} />
              <input required type="number" placeholder="MRP *" value={variantForm.mrp} onChange={(e) => setVariantForm({ ...variantForm, mrp: e.target.value })} style={{ padding: '8px', border: '1px solid #CBD5E1', borderRadius: '6px' }} />
              <input required type="number" placeholder="Selling Price *" value={variantForm.sellingPrice} onChange={(e) => setVariantForm({ ...variantForm, sellingPrice: e.target.value })} style={{ padding: '8px', border: '1px solid #CBD5E1', borderRadius: '6px' }} />
              <input required type="number" placeholder="Stock *" value={variantForm.stock} onChange={(e) => setVariantForm({ ...variantForm, stock: e.target.value })} style={{ padding: '8px', border: '1px solid #CBD5E1', borderRadius: '6px' }} />
              <button type="submit" style={{ backgroundColor: '#2874F0', color: '#FFF', border: 'none', borderRadius: '6px', fontWeight: '700', cursor: 'pointer' }}>Save Variant</button>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: PRICE HISTORY ==================== */}
      {priceHistoryModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.6)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ backgroundColor: '#FFF', borderRadius: '12px', maxWidth: '580px', width: '100%', padding: '22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0 }}>Price History: {priceHistoryModal.title}</h3>
              <X size={20} style={{ cursor: 'pointer' }} onClick={() => setPriceHistoryModal(null)} />
            </div>
            <div style={{ maxHeight: '320px', overflowY: 'auto' }}>
              {priceHistoryRows.length === 0 ? (
                <p style={{ color: '#64748B', fontSize: '0.85rem' }}>No price history entries recorded yet.</p>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                  <thead style={{ backgroundColor: '#F8FAFC' }}>
                    <tr>
                      <th style={{ padding: '8px', textAlign: 'left' }}>Timestamp</th>
                      <th style={{ padding: '8px', textAlign: 'left' }}>MRP</th>
                      <th style={{ padding: '8px', textAlign: 'left' }}>Selling Price</th>
                      <th style={{ padding: '8px', textAlign: 'left' }}>Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {priceHistoryRows.map((h) => (
                      <tr key={h._id} style={{ borderTop: '1px solid #F1F5F9' }}>
                        <td style={{ padding: '8px' }}>{new Date(h.recordedAt).toLocaleString('en-IN')}</td>
                        <td style={{ padding: '8px' }}>₹{h.mrp}</td>
                        <td style={{ padding: '8px', fontWeight: '700' }}>₹{h.sellingPrice}</td>
                        <td style={{ padding: '8px' }}>{h.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
