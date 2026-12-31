import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ShoppingBag,
  Search,
  Plus,
  Minus,
  CheckCircle2,
  Package,
  IndianRupee,
  Clock,
  CreditCard,
  RefreshCw,
  X,
  ArrowRight,
  ArrowLeft,
  History,
  Trash2,
  Smartphone,
  Building2,
  Lock,
  ShieldCheck,
  QrCode,
  FileText,
  ChevronUp,
  ChevronDown,
  Star,
  Video,
  Heart,
  Share2,
  Upload,
  Languages,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  fetchWarehouseCatalog,
  fetchWarehousePurchases,
  purchaseWarehouseStock,
  fetchReviewVideos,
  uploadReviewVideo,
  toggleLikeReviewVideo,
  translateReviewVideo,
  dubReviewVideo,
  resolveReviewMediaUrl,
  fetchCustomerReviewsSummary,
  fetchProductReviews,
} from '../../services/distributorService';
import DeliveryChallanModal from './DeliveryChallanModal';
import './DistributorPurchasePage.css';

const FALLBACK_IMG = 'https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg';

function formatInr(val) {
  return Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function DistributorPurchasePage({
  distributor,
  stockInterestsByProduct = {},
  onInventoryUpdated,
  onBackToHub,
  isStandby = false,
  isLeaveLocked = false,
}) {
  const [subTab, setSubTab] = useState('catalog'); // 'catalog' | 'payment' | 'reviews' | 'reels' | 'history'
  const [catalog, setCatalog] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [reviewSummary, setReviewSummary] = useState({});
  const [selectedReviewProd, setSelectedReviewProd] = useState(null);
  const [productReviews, setProductReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(false);

  // Review Videos (Reels) state
  const [videos, setVideos] = useState([]);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [videoSearch, setVideoSearch] = useState('');
  const [videoCategory, setVideoCategory] = useState('ALL');
  const [activeVideoIdx, setActiveVideoIdx] = useState(0);
  const [likedVideoIds, setLikedVideoIds] = useState({});
  const [videoLang, setVideoLang] = useState('orig');
  const [videoSubEnabled, setVideoSubEnabled] = useState(false);
  const [videoDubEnabled, setVideoDubEnabled] = useState(false);
  const [videoDubLang, setVideoDubLang] = useState('');
  const [translatingId, setTranslatingId] = useState('');
  const [dubbingId, setDubbingId] = useState('');
  const [videoTimeSec, setVideoTimeSec] = useState(0);
  const [videoError, setVideoError] = useState('');
  const [videoLoading, setVideoLoading] = useState(false);
  const [reelSubMenuOpen, setReelSubMenuOpen] = useState(false);
  const [reelDubMenuOpen, setReelDubMenuOpen] = useState(false);
  const [reelShareData, setReelShareData] = useState(null);
  const [reelSearchMode, setReelSearchMode] = useState(false);
  const [showVideoUpload, setShowVideoUpload] = useState(false);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadDesc, setUploadDesc] = useState('');
  const [uploadCat, setUploadCat] = useState('Health Care');
  const [uploadProdId, setUploadProdId] = useState('');
  const [uploadProdQuery, setUploadProdQuery] = useState('');
  const [uploadProdListOpen, setUploadProdListOpen] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState('');
  const [isMobileReel, setIsMobileReel] = useState(
    () => typeof window !== 'undefined' && window.innerWidth <= 768,
  );

  useEffect(() => {
    const onResize = () => setIsMobileReel(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!uploadFile) {
      setUploadPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(uploadFile);
    setUploadPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [uploadFile]);
  const reelVideoRef = useRef(null);
  const reelDubAudioRef = useRef(null);
  const lastReelTimeRef = useRef(0);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [cartQty, setCartQty] = useState({}); // { productId: qty }
  const [paymentMethod, setPaymentMethod] = useState('ONLINE_UPI');
  const [upiApp, setUpiApp] = useState('gpay');
  const [upiId, setUpiId] = useState('');
  const [showQr, setShowQr] = useState(false);
  const [bankRef, setBankRef] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardName, setCardName] = useState('');
  const [completedOrder, setCompletedOrder] = useState(null);
  const [challanOrder, setChallanOrder] = useState(null);
  const [isMobileSummaryOpen, setIsMobileSummaryOpen] = useState(true);
  const [isPaying, setIsPaying] = useState(false);
  const [toast, setToast] = useState(null);

  const distId = distributor?.distributorId || distributor?.id || '';
  const isReadOnly = isStandby || isLeaveLocked;

  const loadData = async () => {
    setLoading(true);
    try {
      const [catRes, purRes, sumRes, vidRes] = await Promise.all([
        fetchWarehouseCatalog(),
        distId ? fetchWarehousePurchases(distId) : Promise.resolve([]),
        fetchCustomerReviewsSummary().catch(() => ({})),
        fetchReviewVideos().catch(() => []),
      ]);
      setCatalog(Array.isArray(catRes) ? catRes : []);
      setPurchases(Array.isArray(purRes) ? purRes : []);
      setReviewSummary(sumRes && typeof sumRes === 'object' ? sumRes : {});
      setVideos(Array.isArray(vidRes) ? vidRes : []);
    } catch (err) {
      setToast({ type: 'error', text: err.message || 'Failed to load warehouse catalog' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [distId]);

  const openProductReviewsTab = async (prod) => {
    setSelectedReviewProd(prod);
    setSubTab('reviews');
    setLoadingReviews(true);
    try {
      const list = await fetchProductReviews(prod.id);
      setProductReviews(Array.isArray(list) ? list : []);
    } catch {
      setProductReviews([]);
    } finally {
      setLoadingReviews(false);
    }
  };

  const openVideoForProduct = (prodId) => {
    setVideoSearch('');
    setVideoCategory('ALL');
    const idx = videos.findIndex((v) => String(v.productId || '') === String(prodId || ''));
    setActiveVideoIdx(idx >= 0 ? idx : 0);
    setSubTab('reels');
  };

  const filteredVideos = useMemo(() => {
    return videos.filter((v) => {
      if (videoCategory !== 'ALL' && !String(v.category || '').toLowerCase().includes(videoCategory.toLowerCase())) {
        return false;
      }
      if (videoSearch.trim()) {
        const q = videoSearch.trim().toLowerCase();
        const hay = `${v.title || ''} ${v.description || ''} ${v.productName || ''} ${v.authorName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [videos, videoCategory, videoSearch]);

  const activeVideo = filteredVideos[activeVideoIdx] || null;

  const handleToggleReelLike = async (v) => {
    const id = String(v.id || '');
    const wasLiked = Boolean(likedVideoIds[id]);
    setLikedVideoIds((prev) => ({ ...prev, [id]: !wasLiked }));
    const updated = await toggleLikeReviewVideo(id, !wasLiked);
    if (updated && updated.likesCount != null) {
      setVideos((prev) => prev.map((it) => (String(it.id) === id ? { ...it, likesCount: updated.likesCount } : it)));
    }
  };

  const handleSelectVideoLang = async (v, targetLang) => {
    setVideoLang(targetLang);
    setVideoError('');
    if (targetLang === 'orig') {
      setVideoSubEnabled(false);
      return;
    }
    setVideoSubEnabled(true);
    const id = String(v.id || '');
    if (!v.translations?.[targetLang]) {
      setTranslatingId(id);
      try {
        const updated = await translateReviewVideo(id);
        if (updated?.translations) {
          setVideos((prev) =>
            prev.map((it) =>
              String(it.id) === id
                ? { ...it, originalLanguage: updated.originalLanguage || it.originalLanguage, translations: updated.translations }
                : it
            )
          );
        }
      } catch (e) {
        setVideoError(e.message || 'Translation failed');
      } finally {
        setTranslatingId('');
      }
    }
  };

  useEffect(() => {
    if (subTab !== 'reels' || reelSearchMode) return;
    setVideoLang('orig');
    setVideoSubEnabled(false);
    setVideoDubEnabled(false);
    setVideoDubLang('');
    setVideoTimeSec(0);
    setVideoError('');
    setReelSubMenuOpen(false);
    setReelDubMenuOpen(false);
    if (reelDubAudioRef.current) {
      reelDubAudioRef.current.pause();
    }
    const el = reelVideoRef.current;
    if (el) {
      el.play().catch(() => {
        el.muted = true;
        el.play().catch(() => {});
      });
    }
  }, [subTab, activeVideoIdx, reelSearchMode]);

  useEffect(() => {
    if (subTab !== 'reels' || reelSearchMode || showVideoUpload) return;
    const onKeyDown = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveVideoIdx((i) => Math.min(filteredVideos.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveVideoIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'Escape') {
        if (reelSubMenuOpen || reelDubMenuOpen) {
          setReelSubMenuOpen(false);
          setReelDubMenuOpen(false);
        } else {
          setSubTab('catalog');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [subTab, reelSearchMode, showVideoUpload, filteredVideos.length, reelSubMenuOpen, reelDubMenuOpen]);

  const handleToggleVideoDub = async (v, overrideLang = null) => {
    const next = overrideLang ? true : !videoDubEnabled;
    const orig = String(v.originalLanguage || '').trim().toLowerCase();
    const targetLang = overrideLang || videoDubLang || (orig === 'ta' ? 'en' : 'ta');
    if (orig && targetLang === orig) {
      setVideoDubEnabled(false);
      setVideoDubLang(targetLang);
      if (reelDubAudioRef.current) reelDubAudioRef.current.pause();
      return;
    }
    setVideoDubEnabled(next);
    if (!next) {
      if (reelDubAudioRef.current) reelDubAudioRef.current.pause();
      return;
    }
    setVideoDubLang(targetLang);
    const id = String(v.id || '');
    if (v.translations?.[targetLang]?.dubbedAudioUrl) return;
    setDubbingId(id);
    setVideoError('');
    try {
      const updated = await dubReviewVideo(id, targetLang);
      if (updated?.translations) {
        setVideos((prev) =>
          prev.map((it) =>
            String(it.id) === id
              ? { ...it, originalLanguage: updated.originalLanguage || it.originalLanguage, translations: updated.translations }
              : it
          )
        );
      }
    } catch (e) {
      setVideoError(e.message || 'Dubbing failed');
      setVideoDubEnabled(false);
    } finally {
      setDubbingId('');
    }
  };

  const handleUploadReviewVideo = async (e) => {
    e.preventDefault();
    if (!uploadFile || !uploadTitle.trim()) return;
    const chosenProd = catalog.find((p) => String(p.id) === String(uploadProdId)) || catalog[0] || {};
    setUploadingVideo(true);
    try {
      const fd = new FormData();
      fd.append('file', uploadFile);
      fd.append('title', uploadTitle.trim());
      fd.append('description', uploadDesc.trim());
      fd.append('productId', chosenProd.id || '');
      fd.append('productName', chosenProd.name || '');
      fd.append('productImage', chosenProd.image || '');
      fd.append('category', uploadCat);
      fd.append('authorId', distId);
      fd.append('authorName', distributor?.contactPerson || distributor?.businessName || 'FIC Partner');
      fd.append('authorRole', 'PARTNER');
      const saved = await uploadReviewVideo(fd);
      setVideos((prev) => [saved, ...prev]);
      setActiveVideoIdx(0);
      setShowVideoUpload(false);
      setUploadFile(null);
      setUploadTitle('');
      setUploadDesc('');
      setToast({ type: 'success', text: 'Review video uploaded! Visible to Customers & Partners.' });
    } catch (err) {
      setToast({ type: 'error', text: err.message || 'Failed to upload review video' });
    } finally {
      setUploadingVideo(false);
    }
  };

  const categories = useMemo(() => {
    const s = new Set(catalog.map((p) => p.categoryId).filter(Boolean));
    return Array.from(s).sort();
  }, [catalog]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((p) => {
      if (categoryFilter !== 'ALL' && p.categoryId !== categoryFilter) return false;
      if (!q) return true;
      return (
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.id || '').toLowerCase().includes(q) ||
        String(p.categoryId || '').toLowerCase().includes(q)
      );
    });
  }, [catalog, searchQuery, categoryFilter]);

  const cartItems = useMemo(() => {
    const list = [];
    Object.entries(cartQty).forEach(([pid, qty]) => {
      if (qty > 0) {
        const prod = catalog.find((p) => String(p.id) === String(pid));
        if (prod) {
          const unitDp = Number(prod.dpPrice || prod.price || 0);
          list.push({
            product: prod,
            quantity: qty,
            unitDp,
            lineTotal: unitDp * qty,
          });
        }
      }
    });
    return list;
  }, [cartQty, catalog]);

  const cartSummary = useMemo(() => {
    const totalUnits = cartItems.reduce((s, it) => s + it.quantity, 0);
    const totalCost = cartItems.reduce((s, it) => s + it.lineTotal, 0);
    return { totalUnits, totalCost };
  }, [cartItems]);

  const updateQty = (pid, nextQty, maxStock = null) => {
    if (isReadOnly) return;
    const raw = Math.max(0, Math.floor(Number(nextQty) || 0));
    const stockLimit = maxStock !== null && maxStock !== undefined ? Math.max(0, Number(maxStock)) : 10;
    const cap = Math.min(10, stockLimit);
    if (raw > 10) {
      setToast({
        type: 'error',
        text: 'Maximum limit reached: Only 10 units per product can be ordered at a time.',
      });
    } else if (raw > stockLimit) {
      setToast({
        type: 'error',
        text: `Only ${stockLimit} unit(s) available in Central Hub stock.`,
      });
    }
    const clean = Math.min(raw, cap);
    setCartQty((prev) => {
      const copy = { ...prev };
      if (clean <= 0) delete copy[pid];
      else copy[pid] = clean;
      return copy;
    });
  };

  const totalSpent = useMemo(
    () => (purchases || []).reduce((s, p) => s + Number(p.totalAmount || 0), 0),
    [purchases]
  );

  const needsInitial25k =
    distributor?.distributorRole !== 'SUB_DISTRIBUTOR' &&
    distributor?.initialStockCompleted === false &&
    totalSpent < 25000;
  const remainingForMin25k = needsInitial25k
    ? Math.max(0, 25000 - totalSpent - cartSummary.totalCost)
    : 0;

  const handleProceedToPayment = () => {
    if (isReadOnly || cartItems.length === 0) return;
    if (remainingForMin25k > 0) {
      setToast({
        type: 'error',
        text: `Mandatory ₹25,000 initial stock investment required. Add ₹${formatInr(remainingForMin25k)} more.`,
      });
      return;
    }
    setToast(null);
    setCompletedOrder(null);
    setSubTab('payment');
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCheckoutPurchase = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (isReadOnly || cartItems.length === 0 || isPaying) return;
    setIsPaying(true);
    setToast(null);
    try {
      const payloadItems = cartItems.map((it) => ({
        productId: it.product.id,
        quantity: it.quantity,
      }));
      const trimmedBankRef = bankRef.trim();
      const ref =
        paymentMethod === 'BANK_TRANSFER' && trimmedBankRef
          ? trimmedBankRef
          : `HPO-PAY-${Date.now().toString().slice(-6)}`;
      const res = await purchaseWarehouseStock(distId, payloadItems, paymentMethod, ref);
      const po = res.purchaseOrder || res.order || {};
      const pickup = res.centralHubPickup || {};
      setCompletedOrder({
        purchaseOrderId: res.purchaseOrderId || po.purchaseOrderId || `HPO-${Date.now().toString().slice(-6)}`,
        paymentReference: ref,
        paymentMethod,
        totalAmount: cartSummary.totalCost,
        totalUnits: cartSummary.totalUnits,
        itemCount: cartItems.length,
        centralHubName: pickup.centralHubName || po.centralHubName || 'Atomy India Central Hub',
        centralHubLocation: pickup.centralHubLocation || po.centralHubLocation || '',
        centralHubTimings: pickup.centralHubTimings || po.centralHubTimings || '',
        centralHubContact: pickup.centralHubContact || po.centralHubContact || '',
        pickupCode: pickup.pickupCode || po.pickupCode || '',
        pickupStatus: pickup.pickupStatus || po.pickupStatus || 'READY_FOR_PICKUP',
        items: cartItems.map((it) => ({
          name: it.product.name,
          quantity: it.quantity,
          lineTotal: it.lineTotal,
        })),
      });
      setToast({
        type: 'success',
        text: res.message || 'Payment successful! Stock purchased and added to your Hub Inventory.',
      });
      setCartQty({});
      await loadData();
      if (onInventoryUpdated) onInventoryUpdated();
    } catch (err) {
      setToast({ type: 'error', text: err.message || 'Warehouse purchase failed' });
    } finally {
      setIsPaying(false);
    }
  };

  return (
    <div className="dp-purchase-page">
      {subTab !== 'payment' && subTab !== 'reels' && (
        <div className="dp-header-row" style={{ background: '#ffffff', padding: '14px 18px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div>
              <h2 className="content-title" style={{ margin: 0 }}>Central Hub Purchase Portal</h2>
            </div>
          </div>

          <div className="dp-tabs" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`dp-tab-btn ${subTab === 'catalog' ? 'active' : ''}`}
              onClick={() => setSubTab('catalog')}
            >
              <ShoppingBag size={15} />
              <span>Purchase ({catalog.length})</span>
            </button>
            <button
              type="button"
              className={`dp-tab-btn ${subTab === 'reviews' ? 'active' : ''}`}
              onClick={() => setSubTab('reviews')}
            >
              <Star size={15} />
              <span>Reviews</span>
            </button>
            <button
              type="button"
              className={`dp-tab-btn ${subTab === 'reels' ? 'active' : ''}`}
              onClick={() => setSubTab('reels')}
            >
              <Video size={15} />
              <span>Review Vdo&apos;s</span>
            </button>
            <button
              type="button"
              className={`dp-tab-btn ${subTab === 'history' ? 'active' : ''}`}
              onClick={() => setSubTab('history')}
            >
              <History size={15} />
              <span>History ({purchases.length})</span>
            </button>
          </div>
        </div>
      )}

      {needsInitial25k && subTab === 'catalog' && (
        <div
          style={{
            background: '#fffbeb',
            border: '1.5px solid #fde68a',
            borderRadius: '12px',
            padding: '12px 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <strong style={{ color: '#92400e', fontSize: '13.5px' }}>
              Mandatory Initial Hub Investment: ₹25,000.00 Minimum Stock Deposit
            </strong>
            <span style={{ fontSize: '12.5px', fontWeight: 700, color: remainingForMin25k > 0 ? '#b45309' : '#047857' }}>
              {remainingForMin25k > 0
                ? `Add ₹${formatInr(remainingForMin25k)} more to activate hub`
                : '₹25,000+ minimum reached! Ready to pay'}
            </span>
          </div>
          <div style={{ height: '7px', background: '#fef3c7', borderRadius: '999px', overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${Math.min(100, ((totalSpent + cartSummary.totalCost) / 25000) * 100)}%`,
                background: remainingForMin25k > 0 ? '#d97706' : '#059669',
                transition: 'width 0.2s ease',
              }}
            />
          </div>
        </div>
      )}

      {toast && (
        <div className={`dp-toast ${toast.type}`}>
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      {subTab === 'catalog' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Full-Width 5-Per-Row Warehouse Product Catalog */}
          <div className="dp-catalog-col">
            <div className="dp-filter-bar" style={{ alignItems: 'center' }}>
              <div className="dp-search-box" style={{ flex: '1 1 280px', maxWidth: '560px' }}>
                <Search size={16} />
                <input
                  type="text"
                  placeholder="Search warehouse products by name or ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <select
                className="dp-cat-select"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="ALL">All Categories</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c.replace(/_/g, ' ').toUpperCase()}
                  </option>
                ))}
              </select>

              <div
                style={{
                  marginLeft: 'auto',
                  padding: '8px 14px',
                  borderRadius: '10px',
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  color: '#08267e',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                }}
              >
                Total Hub Products: {filteredCatalog.length} / {catalog.length}
              </div>
            </div>

            {loading ? (
              <div className="dp-loading">Loading central warehouse catalog...</div>
            ) : (
              <div className="dp-products-grid">
                {filteredCatalog.map((prod) => {
                  const qty = cartQty[prod.id] || 0;
                  const dp = Number(prod.dpPrice || prod.price || 0);
                  const mrp = Number(prod.price || dp);
                  const hubStock = prod.warehouseStock ?? 500;
                  const isLowStock = hubStock <= 20 && hubStock > 0;

                  return (
                    <div key={prod.id} className={`dp-product-card ${qty > 0 ? 'in-cart' : ''}`}>
                      <img
                        src={prod.image || FALLBACK_IMG}
                        alt={prod.name}
                        className="dp-prod-img"
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_IMG;
                        }}
                      />
                      <div className="dp-prod-body">
                        <div className="dp-prod-id">{prod.id}</div>
                        <h4 className="dp-prod-name">{prod.name}</h4>
                        {Number(stockInterestsByProduct[prod.id] || 0) > 0 && (
                          <div style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            background: '#fff7ed',
                            color: '#c2410c',
                            border: '1px solid #fed7aa',
                            borderRadius: '999px',
                            padding: '3px 9px',
                            fontSize: '11px',
                            fontWeight: 700,
                            marginBottom: '6px',
                          }}>
                            🔥 {stockInterestsByProduct[prod.id]} Customer{stockInterestsByProduct[prod.id] > 1 ? 's' : ''} Interested
                          </div>
                        )}
                        <div className="dp-price-row">
                          <div>
                            <span className="dp-dp-label">Hub Buy Price (DP)</span>
                            <div
                              className={`dp-dp-val ${isLowStock ? 'dp-dp-val--low' : 'dp-dp-val--normal'}`}
                            >
                              ₹{formatInr(dp)}
                            </div>
                          </div>
                          <div className="dp-mrp-wrap">
                            <span className="dp-dp-label">Customer MRP</span>
                            <div className="dp-mrp-val">₹{formatInr(mrp)}</div>
                          </div>
                        </div>

                        {isLowStock && (
                          <div className="dp-stock-meta">
                            <span
                              style={{
                                background: '#fef2f2',
                                color: '#dc2626',
                                border: '1px solid #fecaca',
                                borderRadius: '6px',
                                padding: '2px 7px',
                                fontSize: '11px',
                                fontWeight: 700,
                              }}
                            >
                              Only {hubStock} left
                            </span>
                            {Number(reviewSummary[prod.id]?.reviewsCount || reviewSummary[prod.id]?.reviewCount || reviewSummary[prod.id]?.totalReviews || 0) > 0 && prod.pv > 0 && (
                              <span>{Number(prod.pv).toLocaleString('en-IN')} PV</span>
                            )}
                          </div>
                        )}
                        {(() => {
                          const rs = reviewSummary[prod.id] || {};
                          const avg = Number(rs.rating || rs.averageRating || rs.avgRating || 0);
                          const cnt = Number(rs.reviewsCount || rs.reviewCount || rs.totalReviews || 0);
                          return (
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, fontSize: 12 }}>
                              {cnt > 0 ? (
                                <span style={{ color: '#b45309', fontWeight: 700 }}>
                                  ★ {avg.toFixed(1)} ({cnt})
                                </span>
                              ) : (
                                <span style={{ color: '#475569', fontWeight: 700 }}>
                                  {prod.pv > 0 ? `${Number(prod.pv).toLocaleString('en-IN')} PV` : ''}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => openProductReviewsTab(prod)}
                                style={{ border: 'none', background: 'transparent', color: '#08267e', fontWeight: 700, cursor: 'pointer', padding: 0, fontSize: 11.5 }}
                              >
                                Reviews →
                              </button>
                            </div>
                          );
                        })()}

                        <div className="dp-qty-controls">
                          {(prod.warehouseStock ?? 50) <= 0 ? (
                            <button type="button" className="dp-add-btn" disabled style={{ opacity: 0.65, cursor: 'not-allowed', borderColor: '#fecaca', color: '#dc2626', background: '#fef2f2' }}>
                              Out of Product
                            </button>
                          ) : (
                            <div className="dp-stepper">
                              <button
                                type="button"
                                disabled={isReadOnly || qty <= 0}
                                onClick={() => updateQty(prod.id, qty - 1, prod.warehouseStock ?? 50)}
                              >
                                <Minus size={14} />
                              </button>
                              <input
                                type="number"
                                min="0"
                                max={Math.min(10, prod.warehouseStock ?? 50)}
                                placeholder="0"
                                disabled={isReadOnly}
                                value={qty === 0 ? '' : qty}
                                onChange={(e) => updateQty(prod.id, e.target.value, prod.warehouseStock ?? 50)}
                              />
                              <button
                                type="button"
                                disabled={isReadOnly}
                                onClick={() => updateQty(prod.id, qty + 1, prod.warehouseStock ?? 50)}
                              >
                                <Plus size={14} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Floating Bottom-Right Compact Purchase Checkout Summary */}
          {cartItems.length > 0 && (
          <div
            className={`dp-cart-col has-items ${isMobileSummaryOpen ? 'mobile-expanded' : ''}`}
            style={{
              position: 'fixed',
              top: 'auto',
              left: 'auto',
              right: '20px',
              bottom: '18px',
              width: '300px',
              maxWidth: 'calc(100vw - 28px)',
              zIndex: 900,
              boxShadow: '0 14px 32px rgba(15, 23, 42, 0.22)',
              borderRadius: '14px',
            }}
          >
            <div className="dp-cart-card" style={{ margin: 0, padding: '12px', gap: '8px' }}>
              <div className="dp-cart-header-row" style={{ marginBottom: 0 }}>
                <h3 style={{ fontSize: '13.5px', margin: 0 }}>
                  <ShoppingBag size={15} />
                  <span>Summary ({cartSummary.totalUnits})</span>
                </h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <button
                    type="button"
                    className="dp-mobile-summary-toggle"
                    style={{ display: 'inline-flex', padding: '3px 8px', fontSize: '11px' }}
                    onClick={() => setIsMobileSummaryOpen((v) => !v)}
                  >
                    <span>{isMobileSummaryOpen ? 'Hide' : 'Items'}</span>
                    {isMobileSummaryOpen ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
                  </button>
                  <button
                    type="button"
                    className="dp-clear-all-btn"
                    style={{ fontSize: '11px', padding: '3px 6px' }}
                    onClick={() => {
                      setCartQty({});
                      setIsMobileSummaryOpen(false);
                    }}
                    title="Remove all items"
                  >
                    Clear
                  </button>
                </div>
              </div>

              {isMobileSummaryOpen && (
                  <div className="dp-cart-items" style={{ maxHeight: '135px', overflowY: 'auto', gap: '6px' }}>
                    {cartItems.map((it) => {
                      const maxAllowed = Math.min(10, it.product.warehouseStock ?? 50);
                      return (
                        <div key={it.product.id} className="dp-cart-item dp-cart-item-col">
                          <div className="dp-ci-top-row">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                              <img
                                src={it.product.image || FALLBACK_IMG}
                                alt={it.product.name}
                                className="dp-ci-thumb"
                                onError={(e) => {
                                  e.currentTarget.src = FALLBACK_IMG;
                                }}
                              />
                              <div className="dp-ci-info" style={{ minWidth: 0 }}>
                                <strong>{it.product.name}</strong>
                                <span>₹{formatInr(it.unitDp)} deposit / unit</span>
                              </div>
                            </div>
                            <div className="dp-ci-total">₹{formatInr(it.lineTotal)}</div>
                          </div>
                          <div className="dp-ci-actions-row">
                            <div className="dp-ci-stepper">
                              <button
                                type="button"
                                disabled={isReadOnly || it.quantity <= 1}
                                onClick={() => updateQty(it.product.id, it.quantity - 1, it.product.warehouseStock ?? 50)}
                                aria-label="Decrease quantity"
                              >
                                <Minus size={12} />
                              </button>
                              <span>{it.quantity}</span>
                              <button
                                type="button"
                                disabled={isReadOnly || it.quantity >= maxAllowed}
                                onClick={() => updateQty(it.product.id, it.quantity + 1, it.product.warehouseStock ?? 50)}
                                aria-label="Increase quantity"
                              >
                                <Plus size={12} />
                              </button>
                            </div>
                            <button
                              type="button"
                              className="dp-ci-trash-btn"
                              onClick={() => updateQty(it.product.id, 0)}
                              aria-label={`Remove ${it.product.name}`}
                              title="Remove product"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
              )}

                  <div className="dp-cart-totals">
                    <div className="dp-total-row">
                      <span>Total Units</span>
                      <strong>{cartSummary.totalUnits}</strong>
                    </div>
                    <div
                      className="dp-total-row grand"
                      style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '2px' }}
                    >
                      <span>Refundable Stock Deposit</span>
                      <strong style={{ fontSize: '18px' }}>₹{formatInr(cartSummary.totalCost)}</strong>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="dp-checkout-btn"
                    disabled={isReadOnly || remainingForMin25k > 0}
                    style={remainingForMin25k > 0 ? { opacity: 0.6, cursor: 'not-allowed' } : undefined}
                    onClick={handleProceedToPayment}
                  >
                    <CreditCard size={16} />
                    <span>
                      {remainingForMin25k > 0
                        ? `Add ₹${formatInr(remainingForMin25k)} more (Min ₹25,000)`
                        : `Proceed to Pay ₹${formatInr(cartSummary.totalCost)}`}
                    </span>
                    {remainingForMin25k <= 0 && <ArrowRight size={16} />}
                  </button>
            </div>
          </div>
          )}
        </div>
      )}

      {subTab === 'payment' && (
        <div className="dp-payment-page">
          <div className="dp-payment-topbar">
            <button
              type="button"
              className="dp-back-btn"
              onClick={() => {
                setCompletedOrder(null);
                setSubTab('catalog');
              }}
            >
              <ArrowLeft size={16} />
              <span>Back to Warehouse Catalog</span>
            </button>
            <div className="dp-payment-hub-pill">
              <ShieldCheck size={15} />
              <span>{distributor?.hubName || distributor?.name || 'Hub'} • {distId || 'HUB'}</span>
            </div>
          </div>

          {completedOrder ? (
            <div className="dp-payment-success-card">
              <div className="dp-success-icon">
                <CheckCircle2 size={36} />
              </div>
              <h3>Payment Successful &amp; Hub Stocked!</h3>
              <p>
                Your warehouse order has been paid and {completedOrder.totalUnits} unit(s) across{' '}
                {completedOrder.itemCount} product(s) have been added to your Hub Inventory.
              </p>

              <div className="dp-success-meta">
                <div>
                  <span>Delivery Challan No.</span>
                  <strong>DC-{completedOrder.purchaseOrderId}</strong>
                </div>
                <div>
                  <span>Stock Deposit Receipt</span>
                  <strong>SDR-{completedOrder.paymentReference}</strong>
                </div>
                <div>
                  <span>Payment Method</span>
                  <strong>{String(completedOrder.paymentMethod).replace(/_/g, ' ')}</strong>
                </div>
                <div>
                  <span>Refundable Deposit Paid</span>
                  <strong>₹{formatInr(completedOrder.totalAmount)}</strong>
                </div>
              </div>

              {completedOrder.centralHubLocation && (
                <div style={{ margin: '14px 0', padding: '14px 16px', borderRadius: 12, background: '#eff6ff', border: '1.5px solid #bfdbfe', textAlign: 'left' }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: '#1d4ed8', textTransform: 'uppercase', letterSpacing: 0.4 }}>
                    Direct Central Hub Pickup Location
                  </div>
                  <div style={{ fontSize: 14.5, fontWeight: 800, color: '#0f172a', marginTop: 4 }}>
                    {completedOrder.centralHubName}
                  </div>
                  <div style={{ fontSize: 13, color: '#334155', marginTop: 3 }}>
                    {completedOrder.centralHubLocation}
                  </div>
                  <div style={{ fontSize: 12, color: '#475569', marginTop: 6, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    {completedOrder.pickupCode && <span>Pickup Code: <strong>{completedOrder.pickupCode}</strong></span>}
                    {completedOrder.centralHubTimings && <span>Timings: {completedOrder.centralHubTimings}</span>}
                    {completedOrder.centralHubContact && <span>Contact: {completedOrder.centralHubContact}</span>}
                  </div>
                </div>
              )}

              <div className="dp-success-actions">
                <button
                  type="button"
                  className="dp-checkout-btn"
                  onClick={() => setChallanOrder(completedOrder)}
                >
                  <FileText size={16} />
                  <span>View / Print Challan &amp; Deposit Receipt</span>
                </button>
                <button
                  type="button"
                  className="dp-secondary-btn"
                  onClick={() => {
                    setCompletedOrder(null);
                    setSubTab('history');
                  }}
                >
                  <History size={16} />
                  <span>View Purchase History</span>
                </button>
                <button
                  type="button"
                  className="dp-secondary-btn"
                  onClick={() => {
                    setCompletedOrder(null);
                    setSubTab('catalog');
                  }}
                >
                  <ShoppingBag size={16} />
                  <span>Back to Catalog</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="dp-payment-grid">
              <form className="dp-payment-form-card" onSubmit={handleCheckoutPurchase}>
                <div className="dp-payment-card-head">
                  <h3>Select Payment Method</h3>
                  <span className="dp-secure-tag">
                    <Lock size={13} />
                    <span>256-Bit Encrypted Checkout</span>
                  </span>
                </div>

                <div className="dp-method-tabs" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '10px' }}>
                  <button
                    type="button"
                    className={`dp-method-tab ${paymentMethod === 'ONLINE_UPI' ? 'active' : ''}`}
                    style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '12px 10px' }}
                    onClick={() => setPaymentMethod('ONLINE_UPI')}
                  >
                    <Smartphone size={17} />
                    <span>Online / UPI</span>
                  </button>
                  <button
                    type="button"
                    className={`dp-method-tab ${paymentMethod === 'BANK_TRANSFER' ? 'active' : ''}`}
                    style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '12px 10px' }}
                    onClick={() => setPaymentMethod('BANK_TRANSFER')}
                  >
                    <Building2 size={17} />
                    <span>NEFT / IMPS</span>
                  </button>
                  <button
                    type="button"
                    className={`dp-method-tab ${paymentMethod === 'CARD' ? 'active' : ''}`}
                    style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '12px 10px' }}
                    onClick={() => setPaymentMethod('CARD')}
                  >
                    <CreditCard size={17} />
                    <span>Corporate / Debit Card</span>
                  </button>
                </div>

                {paymentMethod === 'ONLINE_UPI' && (
                  <div className="dp-method-body">
                    <div className="dp-upi-apps">
                      {[
                        { id: 'gpay', label: 'Google Pay' },
                        { id: 'phonepe', label: 'PhonePe' },
                        { id: 'paytm', label: 'Paytm' },
                        { id: 'bhim', label: 'BHIM UPI' },
                      ].map((app) => (
                        <button
                          key={app.id}
                          type="button"
                          className={`dp-upi-chip ${upiApp === app.id ? 'active' : ''}`}
                          onClick={() => setUpiApp(app.id)}
                        >
                          {app.label}
                        </button>
                      ))}
                    </div>

                    <div className="dp-field-group">
                      <label>UPI ID (Optional for Quick Request)</label>
                      <input
                        type="text"
                        placeholder="e.g. yourhub@okaxis"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                      />
                    </div>

                    <button
                      type="button"
                      className="dp-qr-toggle"
                      onClick={() => setShowQr((v) => !v)}
                    >
                      <QrCode size={15} />
                      <span>{showQr ? 'Hide UPI QR Code' : 'Show Instant UPI QR Code'}</span>
                    </button>

                    {showQr && (
                      <div className="dp-qr-box">
                        <QrCode size={96} strokeWidth={1.5} color="#08267e" />
                        <div>
                          <strong>Scan &amp; Pay ₹{formatInr(cartSummary.totalCost)}</strong>
                          <span>Atomy India Central Warehouse • UPI Merchant</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {paymentMethod === 'BANK_TRANSFER' && (
                  <div className="dp-method-body">
                    <div className="dp-bank-details">
                      <div><span>Beneficiary</span><strong>Atomy India Central Warehouse</strong></div>
                      <div><span>Account No.</span><strong>50200084719230</strong></div>
                      <div><span>IFSC Code</span><strong>HDFC0000148</strong></div>
                      <div><span>Branch</span><strong>Bengaluru Corporate Hub</strong></div>
                    </div>
                    <div className="dp-field-group">
                      <label>UTR / IMPS Transaction Reference (Optional)</label>
                      <input
                        type="text"
                        placeholder="Enter 12-digit UTR or leave blank to auto-generate"
                        value={bankRef}
                        onChange={(e) => setBankRef(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {paymentMethod === 'CARD' && (
                  <div className="dp-method-body">
                    <div className="dp-field-group">
                      <label>Card Number</label>
                      <input
                        type="text"
                        placeholder="4532 •••• •••• 8891"
                        maxLength={19}
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                      />
                    </div>
                    <div className="dp-field-row">
                      <div className="dp-field-group">
                        <label>Expiry (MM/YY)</label>
                        <input
                          type="text"
                          placeholder="08/29"
                          maxLength={5}
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                        />
                      </div>
                      <div className="dp-field-group">
                        <label>CVV</label>
                        <input
                          type="password"
                          placeholder="•••"
                          maxLength={4}
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="dp-field-group">
                      <label>Cardholder / Hub Name</label>
                      <input
                        type="text"
                        placeholder="Name on corporate/debit card"
                        value={cardName}
                        onChange={(e) => setCardName(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  className="dp-checkout-btn dp-pay-submit-btn"
                  disabled={isPaying || isReadOnly || cartItems.length === 0}
                >
                  {isPaying ? (
                    <span>Confirming Deposit &amp; Issuing Challan...</span>
                  ) : (
                    <>
                      <Lock size={16} />
                      <span>Pay ₹{formatInr(cartSummary.totalCost)} Deposit &amp; Stock Hub</span>
                    </>
                  )}
                </button>
              </form>

              <div className="dp-payment-summary-card">
                <h3>Stock Deposit Summary ({cartSummary.totalUnits} units)</h3>
                <div className="dp-payment-items-list" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {cartItems.map((it) => (
                    <div
                      key={it.product.id}
                      style={{
                        display: 'flex',
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        paddingBottom: '10px',
                        borderBottom: '1px solid #f1f5f9',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                        <img
                          src={it.product.image || FALLBACK_IMG}
                          alt={it.product.name}
                          style={{ width: 46, height: 46, borderRadius: 8, objectFit: 'cover', background: '#f8fafc', border: '1px solid #e2e8f0', flexShrink: 0 }}
                          onError={(e) => { e.currentTarget.src = FALLBACK_IMG; }}
                        />
                        <div style={{ minWidth: 0, textAlign: 'left' }}>
                          <strong style={{ display: 'block', fontSize: 13.5, color: '#0f172a', lineHeight: 1.3 }}>{it.product.name}</strong>
                          <span style={{ display: 'block', fontSize: 12, color: '#64748b', marginTop: 2 }}>{it.quantity} × ₹{formatInr(it.unitDp)} refundable deposit</span>
                        </div>
                      </div>
                      <strong style={{ fontSize: 14, color: '#0f172a', whiteSpace: 'nowrap' }}>₹{formatInr(it.lineTotal)}</strong>
                    </div>
                  ))}
                </div>
                <div className="dp-cart-totals" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div className="dp-total-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                    <span>Total Units</span>
                    <strong>{cartSummary.totalUnits}</strong>
                  </div>
                  <div className="dp-total-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                    <span>B2B GST on Challan</span>
                    <strong>₹0.00 (Consignment)</strong>
                  </div>
                  <div className="dp-total-row grand dp-total-pay" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', paddingTop: '8px', borderTop: '1px solid #e2e8f0' }}>
                    <span>Refundable Stock Deposit</span>
                    <strong>₹{formatInr(cartSummary.totalCost)}</strong>
                  </div>
                </div>
                <p className="dp-settlement-note">
                  Issued via Delivery Challan &amp; Stock Deposit Receipt (No B2B GST). Deposit + commission + delivery fee settled in Payouts.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'reviews' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {selectedReviewProd ? (
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <button
                    type="button"
                    className="dp-secondary-btn"
                    onClick={() => setSelectedReviewProd(null)}
                  >
                    <ArrowLeft size={14} />
                    <span>All Products</span>
                  </button>
                  <div>
                    <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>{selectedReviewProd.name}</h3>
                    <div style={{ fontSize: 12.5, color: '#64748b' }}>Customer Ratings &amp; Reviews</div>
                  </div>
                </div>
                <button
                  type="button"
                  className="dp-tab-btn active"
                  onClick={() => openVideoForProduct(selectedReviewProd.id)}
                >
                  <Video size={15} />
                  <span>Watch Review Vdo</span>
                </button>
              </div>
              {loadingReviews ? (
                <div style={{ padding: 24, color: '#64748b' }}>Loading product reviews...</div>
              ) : productReviews.length === 0 ? (
                <div style={{ padding: 24, color: '#64748b' }}>No customer reviews submitted for this product yet.</div>
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  {productReviews.map((rev, i) => (
                    <div key={rev.id || i} style={{ padding: 12, borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 700, color: '#0f172a' }}>
                        <span>{rev.customerName || rev.userName || 'Verified Customer'}</span>
                        <span style={{ color: '#d97706' }}>{'★'.repeat(Math.max(1, Math.min(5, Number(rev.rating || 5))))}</span>
                      </div>
                      {rev.comment && <p style={{ margin: '6px 0 0', fontSize: 13, color: '#334155' }}>{rev.comment}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="dp-reviews-grid">
              {catalog.map((prod) => {
                const rs = reviewSummary[prod.id] || {};
                const avg = Number(rs.rating || rs.averageRating || rs.avgRating || 0);
                const cnt = Number(rs.reviewsCount || rs.reviewCount || rs.totalReviews || 0);
                return (
                  <div key={prod.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <img
                        src={prod.image || FALLBACK_IMG}
                        alt={prod.name}
                        style={{ width: 54, height: 54, borderRadius: 8, objectFit: 'cover', background: '#f1f5f9' }}
                        onError={(e) => { e.currentTarget.src = FALLBACK_IMG; }}
                      />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 800, color: '#0f172a' }}>{prod.name}</div>
                        <div style={{ fontSize: 12, color: '#b45309', fontWeight: 700, marginTop: 2 }}>
                          {cnt > 0 ? `★ ${avg.toFixed(1)} · ${cnt} review(s)` : '★ No reviews yet'}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="dp-secondary-btn"
                        style={{ flex: 1, justifyContent: 'center', fontSize: 12 }}
                        onClick={() => openProductReviewsTab(prod)}
                      >
                        Read Reviews
                      </button>
                      <button
                        type="button"
                        className="dp-tab-btn active"
                        style={{ padding: '6px 12px', fontSize: 12 }}
                        onClick={() => openVideoForProduct(prod.id)}
                      >
                        <Video size={13} />
                        <span>Vdo</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subTab === 'reels' && (
        <div
          onClick={() => {
            setReelSubMenuOpen(false);
            setReelDubMenuOpen(false);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            background: '#0b0f17',
            zIndex: 99999,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: isMobileReel ? '8px' : '14px 20px',
            overflow: 'hidden',
          }}
        >
          {/* Top Bar: Back button left + Search/Category center + Upload button right corner */}
          <div
            style={{
              position: 'fixed',
              top: isMobileReel ? 10 : 14,
              left: isMobileReel ? 10 : 16,
              right: isMobileReel ? 10 : 16,
              zIndex: 100005,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: isMobileReel ? 6 : 12,
              pointerEvents: 'none',
            }}
          >
            <button
              type="button"
              onClick={() => {
                if (reelSearchMode) {
                  setReelSearchMode(false);
                } else {
                  setReelSubMenuOpen(false);
                  setReelDubMenuOpen(false);
                  setSubTab('catalog');
                }
              }}
              style={{
                pointerEvents: 'auto',
                display: 'inline-flex',
                alignItems: 'center',
                gap: isMobileReel ? 4 : 6,
                padding: isMobileReel ? '8px 10px' : '9px 16px',
                borderRadius: 999,
                border: '1px solid rgba(255,255,255,0.22)',
                background: 'rgba(15,23,42,0.88)',
                color: '#ffffff',
                fontSize: isMobileReel ? 12 : 13,
                fontWeight: 700,
                cursor: 'pointer',
                flexShrink: 0,
                whiteSpace: 'nowrap',
              }}
            >
              <ArrowLeft size={15} />
              <span>{reelSearchMode ? (isMobileReel ? 'Back' : 'Back to Reels') : 'Back'}</span>
            </button>

            <div
              style={{
                pointerEvents: 'auto',
                display: 'flex',
                gap: isMobileReel ? 4 : 8,
                alignItems: 'center',
                background: 'rgba(15,23,42,0.85)',
                padding: isMobileReel ? '4px 6px' : '6px 12px',
                borderRadius: 999,
                border: '1px solid rgba(255,255,255,0.16)',
                flex: isMobileReel ? '1 1 auto' : '0 1 520px',
                minWidth: 0,
                width: '100%',
              }}
            >
              <Search size={14} color="#94a3b8" style={{ flexShrink: 0, marginLeft: isMobileReel ? 4 : 0 }} />
              <input
                type="text"
                placeholder={isMobileReel ? 'Search...' : 'Search review videos...'}
                value={videoSearch}
                onFocus={() => setReelSearchMode(true)}
                onChange={(e) => {
                  setVideoSearch(e.target.value);
                  setActiveVideoIdx(0);
                  if (!reelSearchMode) setReelSearchMode(true);
                }}
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: isMobileReel ? '5px 8px' : '6px 10px',
                  borderRadius: 999,
                  border: 'none',
                  background: 'rgba(255,255,255,0.08)',
                  color: '#fff',
                  fontSize: isMobileReel ? 12 : 13,
                  outline: 'none',
                }}
              />
              <select
                value={videoCategory}
                onChange={(e) => { setVideoCategory(e.target.value); setActiveVideoIdx(0); }}
                style={{
                  padding: isMobileReel ? '5px 6px' : '6px 12px',
                  borderRadius: 999,
                  border: 'none',
                  background: 'rgba(255,255,255,0.08)',
                  color: '#fff',
                  fontSize: isMobileReel ? 11 : 12.5,
                  outline: 'none',
                  maxWidth: isMobileReel ? 92 : 'none',
                  flexShrink: 0,
                }}
              >
                {['ALL', 'HemoHIM', 'Health Care', 'Beauty', 'Personal Care', 'Food'].map((c) => (
                  <option key={c} value={c} style={{ background: '#0f172a' }}>{c === 'ALL' ? (isMobileReel ? 'All' : 'All Categories') : c}</option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setUploadProdId(catalog[0]?.id || '');
                setShowVideoUpload(true);
              }}
              style={{
                pointerEvents: 'auto',
                display: 'inline-flex',
                alignItems: 'center',
                gap: isMobileReel ? 4 : 7,
                padding: isMobileReel ? '8px 11px' : '9px 18px',
                borderRadius: 999,
                border: 'none',
                background: '#2563eb',
                color: '#fff',
                fontSize: isMobileReel ? 12 : 13.5,
                fontWeight: 700,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                flexShrink: 0,
                boxShadow: '0 4px 14px rgba(37,99,235,0.35)',
              }}
            >
              <Upload size={14} />
              <span>Upload</span>
            </button>
          </div>

          {reelSearchMode ? (
            <div style={{ width: '100%', maxWidth: 1080, height: 'calc(100vh - 88px)', overflowY: 'auto', marginTop: 56, padding: '8px 4px' }}>
              {filteredVideos.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#94a3b8', padding: 48 }}>No matching review videos found.</div>
              ) : (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: isMobileReel ? 'repeat(3, minmax(0, 1fr))' : 'repeat(auto-fill, minmax(175px, 1fr))',
                    gap: isMobileReel ? 8 : 14,
                  }}
                >
                  {filteredVideos.map((vid, idx) => {
                    const mUrl = resolveReviewMediaUrl(vid.videoUrl);
                    const isC = String(vid.authorRole || '').toUpperCase() === 'CUSTOMER';
                    return (
                      <button
                        key={vid.id || idx}
                        type="button"
                        onClick={() => {
                          setActiveVideoIdx(idx);
                          setReelSearchMode(false);
                        }}
                        style={{
                          textAlign: 'left',
                          background: '#111827',
                          border: '1px solid rgba(255,255,255,0.12)',
                          borderRadius: isMobileReel ? 10 : 14,
                          overflow: 'hidden',
                          cursor: 'pointer',
                          padding: 0,
                          color: '#fff',
                          display: 'flex',
                          flexDirection: 'column',
                          minWidth: 0,
                        }}
                      >
                        <div style={{ position: 'relative', height: isMobileReel ? 148 : 225, width: '100%', background: '#000' }}>
                          {mUrl ? (
                            <video src={mUrl} muted playsInline preload="metadata" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          ) : (
                            <img src={vid.productImage || FALLBACK_IMG} alt={vid.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          )}
                          <span style={{ position: 'absolute', bottom: 6, left: 6, background: 'rgba(0,0,0,0.72)', padding: '2px 6px', borderRadius: 999, fontSize: isMobileReel ? 10 : 11, fontWeight: 700 }}>
                            ▶ {vid.likesCount || 0}
                          </span>
                        </div>
                        <div style={{ padding: isMobileReel ? 7 : 10, display: 'flex', flexDirection: 'column', gap: isMobileReel ? 4 : 6, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: isMobileReel ? 9.5 : 10.5, color: '#94a3b8', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
                              {vid.authorName || 'Atomy Member'}
                            </span>
                            {!isMobileReel && (
                              <span style={{ fontSize: 9.5, fontWeight: 700, padding: '2px 6px', borderRadius: 999, background: isC ? '#16a34a' : '#2563eb' }}>
                                {isC ? 'Verified Customer' : 'FIC Partner'}
                              </span>
                            )}
                          </div>
                          <div
                            style={{
                              fontSize: isMobileReel ? 11.5 : 13,
                              fontWeight: 800,
                              lineHeight: 1.25,
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                            }}
                          >
                            {vid.title}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : filteredVideos.length === 0 ? (
            <div style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 16, padding: 32, textAlign: 'center', color: '#e2e8f0', maxWidth: 380 }}>
              <div style={{ marginBottom: 14 }}>No review videos found.</div>
              <button
                type="button"
                className="dp-tab-btn active"
                onClick={() => {
                  setUploadProdId(catalog[0]?.id || '');
                  setShowVideoUpload(true);
                }}
              >
                <Upload size={14} />
                <span>Upload Review Vdo</span>
              </button>
            </div>
          ) : (() => {
            const v = activeVideo;
            const id = String(v?.id || '');
            const mediaUrl = resolveReviewMediaUrl(v?.videoUrl);
            const isCust = String(v?.authorRole || '').toUpperCase() === 'CUSTOMER';
            const isLiked = Boolean(likedVideoIds[id]);
            const dubKey = videoDubLang || (videoLang !== 'orig' ? videoLang : '');
            const dubUrl = videoDubEnabled && dubKey && v?.translations?.[dubKey]?.dubbedAudioUrl
              ? resolveReviewMediaUrl(v.translations[dubKey].dubbedAudioUrl)
              : '';
            const track = videoLang !== 'orig' ? v?.translations?.[videoLang] : null;
            const caps = Array.isArray(track?.captions) ? track.captions : [];
            const hit = videoSubEnabled && videoLang !== 'orig'
              ? caps.find((c) => videoTimeSec >= Number(c.startSec || 0) && videoTimeSec <= Number(c.endSec || 0))
              : null;
            const activeCap = hit?.text || (videoSubEnabled && videoLang !== 'orig' && caps.length > 0 && videoTimeSec === 0 ? caps[0].text : '');
            const displayTitle = (videoLang !== 'orig' && track?.title) || v?.title;
            const displayDesc = (videoLang !== 'orig' && track?.description) || v?.description;

            const authorMetaBlock = (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: isMobileReel ? 30 : 34, height: isMobileReel ? 30 : 34, borderRadius: '999px', background: isCust ? '#16a34a' : '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: isMobileReel ? 13 : 14, flexShrink: 0 }}>
                    {(v?.authorName || 'A').charAt(0).toUpperCase()}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: isMobileReel ? 13 : 13.5, fontWeight: 700 }}>{v?.authorName || 'Atomy Member'}</span>
                    <span style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: isCust ? '#16a34a' : '#1d4ed8' }}>
                      {isCust ? 'Verified Customer' : 'FIC Partner'}
                    </span>
                  </div>
                </div>
                <div style={{ fontSize: isMobileReel ? 14.5 : 16, fontWeight: 800, lineHeight: 1.3 }}>{displayTitle}</div>
                {displayDesc && (
                  <div style={{ fontSize: isMobileReel ? 12 : 13, color: '#cbd5e1', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: isMobileReel ? 2 : 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{displayDesc}</div>
                )}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
                  {v?.productId && (
                    <button
                      type="button"
                      onClick={() => {
                        setReelSubMenuOpen(false);
                        setReelDubMenuOpen(false);
                        setSearchQuery(v.productName || v.productId);
                        setSubTab('catalog');
                      }}
                      style={{ padding: isMobileReel ? '7px 12px' : '8px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}
                    >
                      Buy in Hub →
                    </button>
                  )}
                  <span style={{ fontSize: 12, color: '#cbd5e1', fontWeight: 600 }}>
                    {activeVideoIdx + 1} / {filteredVideos.length}
                  </span>
                </div>
              </>
            );

            const actionRail = (
              <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: isMobileReel ? 14 : 18 }}>
                <button
                  type="button"
                  onClick={() => handleToggleReelLike(v)}
                  style={{ background: 'transparent', border: 'none', color: isLiked ? '#ef4444' : '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, cursor: 'pointer', padding: 0 }}
                  title="Like"
                >
                  <Heart size={isMobileReel ? 23 : 25} fill={isLiked ? '#ef4444' : 'none'} />
                  <span style={{ fontSize: 12, fontWeight: 600 }}>{v?.likesCount || 0}</span>
                </button>

                <button
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    const storeBase = (import.meta.env.VITE_STORE_URL || 'https://atomy-india-eta.vercel.app').replace(/\/+$/, '');
                    const productUrl = v?.productId
                      ? `${storeBase}/product/${encodeURIComponent(v.productId)}`
                      : storeBase;
                    const shareText = `${v?.title || 'Atomy Product Review'}${v?.productName ? ` — ${v.productName}` : ''}\n${productUrl}`;
                    if (navigator.share) {
                      try {
                        await navigator.share({ title: v?.title || 'Atomy Product', text: shareText, url: productUrl });
                        return;
                      } catch (err) {
                        if (err?.name === 'AbortError') return;
                      }
                    }
                    try {
                      await navigator.clipboard?.writeText(productUrl);
                      setToast({ type: 'success', text: 'Product link copied!' });
                    } catch {}
                    setReelShareData({
                      productName: v?.productName || v?.title || 'Atomy Product',
                      url: productUrl,
                      text: shareText,
                    });
                  }}
                  style={{ background: 'transparent', border: 'none', color: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, cursor: 'pointer', padding: 0 }}
                  title="Share Product Link"
                >
                  <Share2 size={isMobileReel ? 22 : 23} />
                  <span style={{ fontSize: 11.5, fontWeight: 600 }}>Share</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setReelDubMenuOpen(false);
                    setReelSubMenuOpen((p) => !p);
                  }}
                  style={{ background: 'transparent', border: 'none', color: videoSubEnabled ? '#f59e0b' : '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, cursor: 'pointer', padding: 0 }}
                  title="Subtitles"
                >
                  <FileText size={isMobileReel ? 21 : 22} />
                  <span style={{ fontSize: 11, fontWeight: 600 }}>Subtitle</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setReelSubMenuOpen(false);
                    setReelDubMenuOpen((p) => !p);
                  }}
                  style={{ background: 'transparent', border: 'none', color: videoDubEnabled ? '#10b981' : '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, cursor: 'pointer', padding: 0 }}
                  title="Voice Dubbing Language"
                >
                  <Languages size={isMobileReel ? 22 : 23} />
                  <span style={{ fontSize: 11, fontWeight: 600 }}>Dub</span>
                </button>

                {reelSubMenuOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      position: 'absolute',
                      ...(isMobileReel ? { right: 54 } : { left: 52 }),
                      bottom: 54,
                      width: 215,
                      background: 'rgba(15,23,42,0.96)',
                      border: '1px solid rgba(255,255,255,0.18)',
                      borderRadius: 12,
                      padding: 12,
                      zIndex: 20,
                      color: '#fff',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8' }}>SUBTITLES</span>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !videoSubEnabled;
                          setVideoSubEnabled(next);
                          if (next && videoLang === 'orig') {
                            handleSelectVideoLang(v, v?.originalLanguage || 'en');
                          }
                        }}
                        style={{ padding: '3px 9px', borderRadius: 999, border: 'none', background: videoSubEnabled ? '#f59e0b' : '#334155', color: videoSubEnabled ? '#0f172a' : '#fff', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
                      >
                        {videoSubEnabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                    <div style={{ position: 'relative' }}>
                      <select
                        className="dp-cat-select"
                        style={{ width: '100%', background: '#1e293b', color: '#fff', borderColor: '#334155', appearance: 'none', paddingRight: 30 }}
                        value={videoSubEnabled && videoLang !== 'orig' ? videoLang : ''}
                        onChange={(e) => handleSelectVideoLang(v, e.target.value)}
                      >
                        <option value="" disabled hidden>Subtitle</option>
                        <option value="en">{v?.originalLanguage === 'en' ? 'English (Original)' : 'English'}</option>
                        <option value="ta">{v?.originalLanguage === 'ta' ? 'தமிழ் (Original)' : 'தமிழ்'}</option>
                        <option value="hi">{v?.originalLanguage === 'hi' ? 'हिंदी (Original)' : 'हिंदी'}</option>
                      </select>
                      <ChevronDown size={15} color="#cbd5e1" style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                    </div>
                  </div>
                )}

                {reelDubMenuOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      position: 'absolute',
                      ...(isMobileReel ? { right: 54 } : { left: 52 }),
                      bottom: 10,
                      width: 215,
                      background: 'rgba(15,23,42,0.96)',
                      border: '1px solid rgba(255,255,255,0.18)',
                      borderRadius: 12,
                      padding: 12,
                      zIndex: 20,
                      color: '#fff',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8' }}>VOICE DUBBING</span>
                      <button
                        type="button"
                        onClick={() => handleToggleVideoDub(v)}
                        style={{ padding: '3px 9px', borderRadius: 999, border: 'none', background: videoDubEnabled ? '#10b981' : '#334155', color: '#fff', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
                      >
                        {dubbingId === id ? '...' : videoDubEnabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                    <div style={{ position: 'relative' }}>
                      <select
                        className="dp-cat-select"
                        style={{ width: '100%', background: '#1e293b', color: '#fff', borderColor: '#334155', appearance: 'none', paddingRight: 30 }}
                        value={videoDubEnabled && videoDubLang ? videoDubLang : ''}
                        onChange={(e) => handleToggleVideoDub(v, e.target.value)}
                      >
                        <option value="" disabled hidden>Language</option>
                        <option value="en">{v?.originalLanguage === 'en' ? 'English (Original)' : 'English'}</option>
                        <option value="ta">{v?.originalLanguage === 'ta' ? 'தமிழ் (Original)' : 'தமிழ்'}</option>
                        <option value="hi">{v?.originalLanguage === 'hi' ? 'हिंदी (Original)' : 'हिंदी'}</option>
                      </select>
                      <ChevronDown size={15} color="#cbd5e1" style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                    </div>
                  </div>
                )}
              </div>
            );

            return (
              <div
                style={{
                  display: 'flex',
                  alignItems: isMobileReel ? 'center' : 'flex-end',
                  justifyContent: 'center',
                  gap: isMobileReel ? 0 : 22,
                  width: '100%',
                  maxWidth: isMobileReel ? 420 : 1120,
                  marginTop: isMobileReel ? 46 : 44,
                }}
                onWheel={(e) => {
                  if (Math.abs(e.deltaY) < 12) return;
                  if (e.deltaY > 0 && activeVideoIdx < filteredVideos.length - 1) {
                    setReelSubMenuOpen(false);
                    setReelDubMenuOpen(false);
                    setActiveVideoIdx((i) => i + 1);
                  } else if (e.deltaY < 0 && activeVideoIdx > 0) {
                    setReelSubMenuOpen(false);
                    setReelDubMenuOpen(false);
                    setActiveVideoIdx((i) => i - 1);
                  }
                }}
              >
                {/* Left Column (Desktop Only): Author, Title, Description, Buy Button */}
                {!isMobileReel && (
                  <div style={{ width: 280, color: '#fff', display: 'flex', flexDirection: 'column', gap: 10, paddingBottom: 72 }}>
                    {authorMetaBlock}
                  </div>
                )}

                {/* Center Column: Clean 9:16 Video Frame */}
                <div
                  className="dp-reel-stage"
                  style={{
                    width: isMobileReel ? '100%' : 410,
                    height: isMobileReel ? 'calc(100dvh - 76px)' : 'calc(100vh - 88px)',
                    maxHeight: isMobileReel ? 'none' : 740,
                    position: 'relative',
                    flexShrink: 0,
                    borderRadius: 14,
                    overflow: 'hidden',
                    background: '#000',
                  }}
                >
                  <video
                    ref={reelVideoRef}
                    key={mediaUrl}
                    src={mediaUrl}
                    className="dp-reel-video"
                    controls
                    autoPlay
                    loop
                    playsInline
                    preload="auto"
                    muted={Boolean(dubUrl)}
                    onLoadStart={() => setVideoLoading(true)}
                    onLoadedData={() => setVideoLoading(false)}
                    onCanPlay={() => setVideoLoading(false)}
                    onWaiting={() => setVideoLoading(true)}
                    onPlaying={() => setVideoLoading(false)}
                    onError={() => {
                      setVideoLoading(false);
                      setVideoError('Could not load this video.');
                    }}
                    onPlay={() => {
                      if (reelDubAudioRef.current && dubUrl && reelVideoRef.current) {
                        try {
                          if (!reelDubAudioRef.current.duration || reelVideoRef.current.currentTime < reelDubAudioRef.current.duration) {
                            reelDubAudioRef.current.currentTime = reelVideoRef.current.currentTime;
                          }
                        } catch {}
                        reelDubAudioRef.current.play().catch(() => {});
                      }
                    }}
                    onPause={() => { if (reelDubAudioRef.current) reelDubAudioRef.current.pause(); }}
                    onTimeUpdate={(e) => {
                      const t = e.currentTarget.currentTime || 0;
                      const prevT = lastReelTimeRef.current;
                      lastReelTimeRef.current = t;
                      if (videoSubEnabled && videoLang !== 'orig') setVideoTimeSec(t);
                      const audEl = reelDubAudioRef.current;
                      if (audEl && dubUrl && audEl.duration) {
                        if (t < 0.8 && prevT > 2.0) {
                          try { audEl.currentTime = t; } catch {}
                          if (!e.currentTarget.paused) audEl.play().catch(() => {});
                        } else if (!audEl.paused) {
                          if (t >= audEl.duration) audEl.pause();
                          else if (Math.abs((audEl.currentTime || 0) - t) > 0.35) {
                            try { audEl.currentTime = t; } catch {}
                          }
                        }
                      }
                    }}
                  />
                  {dubUrl && <audio ref={reelDubAudioRef} src={dubUrl} preload="auto" autoPlay />}
                  {videoLoading && (
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(2,6,23,0.45)', color: '#fff', fontSize: 13, fontWeight: 700, pointerEvents: 'none', zIndex: 4 }}>
                      Loading video...
                    </div>
                  )}
                  {(activeCap || translatingId === id || dubbingId === id || videoError) && (
                    <div style={{ position: 'absolute', left: 14, right: isMobileReel ? 68 : 14, bottom: isMobileReel ? 168 : 58, background: 'rgba(0,0,0,0.82)', color: '#fff', padding: '7px 12px', borderRadius: 8, fontSize: 13, fontWeight: 600, textAlign: 'center', zIndex: 5 }}>
                      {dubbingId === id
                        ? 'Generating AI voice dubbing...'
                        : translatingId === id
                          ? 'Generating AI subtitles...'
                          : activeCap || videoError}
                    </div>
                  )}

                  {/* Mobile Overlay: Author/Title bottom-left + Action Rail bottom-right (matches mobile app) */}
                  {isMobileReel && (
                    <>
                      <div
                        style={{
                          position: 'absolute',
                          left: 0,
                          right: 0,
                          bottom: 0,
                          height: 210,
                          background: 'linear-gradient(transparent, rgba(0,0,0,0.78))',
                          pointerEvents: 'none',
                          zIndex: 3,
                        }}
                      />
                      <div
                        style={{
                          position: 'absolute',
                          left: 12,
                          right: 70,
                          bottom: 52,
                          color: '#fff',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                          zIndex: 5,
                        }}
                      >
                        {authorMetaBlock}
                      </div>
                      <div
                        style={{
                          position: 'absolute',
                          right: 10,
                          bottom: 62,
                          color: '#fff',
                          zIndex: 6,
                        }}
                      >
                        {actionRail}
                      </div>
                    </>
                  )}
                </div>

                {/* Right Column (Desktop Only): Instagram-style Vertical Action Rail */}
                {!isMobileReel && (
                  <div style={{ width: 280, position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', paddingBottom: 72, color: '#fff' }}>
                    {actionRail}
                  </div>
                )}

                {/* Fixed Middle-Right Circular Up/Down Navigation Arrows */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    position: 'fixed',
                    right: isMobileReel ? 12 : 24,
                    top: isMobileReel ? '36%' : '50%',
                    transform: 'translateY(-50%)',
                    zIndex: 100005,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: isMobileReel ? 8 : 12,
                  }}
                >
                  <button
                    type="button"
                    disabled={activeVideoIdx <= 0}
                    onClick={() => {
                      setReelSubMenuOpen(false);
                      setReelDubMenuOpen(false);
                      setActiveVideoIdx((i) => Math.max(0, i - 1));
                    }}
                    title="Previous Reel"
                    style={{
                      width: isMobileReel ? 36 : 44,
                      height: isMobileReel ? 36 : 44,
                      borderRadius: '999px',
                      border: '1px solid rgba(255,255,255,0.14)',
                      background: 'rgba(30, 41, 59, 0.9)',
                      color: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: activeVideoIdx <= 0 ? 'not-allowed' : 'pointer',
                      opacity: activeVideoIdx <= 0 ? 0.35 : 1,
                      boxShadow: '0 6px 16px rgba(0,0,0,0.35)',
                    }}
                  >
                    <ChevronUp size={isMobileReel ? 18 : 22} />
                  </button>
                  <button
                    type="button"
                    disabled={activeVideoIdx >= filteredVideos.length - 1}
                    onClick={() => {
                      setReelSubMenuOpen(false);
                      setReelDubMenuOpen(false);
                      setActiveVideoIdx((i) => Math.min(filteredVideos.length - 1, i + 1));
                    }}
                    title="Next Reel"
                    style={{
                      width: isMobileReel ? 36 : 44,
                      height: isMobileReel ? 36 : 44,
                      borderRadius: '999px',
                      border: '1px solid rgba(255,255,255,0.14)',
                      background: 'rgba(30, 41, 59, 0.9)',
                      color: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: activeVideoIdx >= filteredVideos.length - 1 ? 'not-allowed' : 'pointer',
                      opacity: activeVideoIdx >= filteredVideos.length - 1 ? 0.35 : 1,
                      boxShadow: '0 6px 16px rgba(0,0,0,0.35)',
                    }}
                  >
                    <ChevronDown size={isMobileReel ? 18 : 22} />
                  </button>
                </div>
              </div>
            );
          })()}

          {reelShareData && (
            <div
              onClick={() => setReelShareData(null)}
              style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.65)', zIndex: 100015, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 16, padding: 20, width: '100%', maxWidth: 400, color: '#fff', display: 'flex', flexDirection: 'column', gap: 12 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 16 }}>Share Product Link</strong>
                  <button type="button" onClick={() => setReelShareData(null)} style={{ border: 'none', background: 'transparent', color: '#94a3b8', cursor: 'pointer' }}><X size={18} /></button>
                </div>
                <div style={{ fontSize: 13, color: '#cbd5e1', fontWeight: 600 }}>{reelShareData.productName}</div>
                <input
                  type="text"
                  readOnly
                  value={reelShareData.url}
                  onFocus={(e) => e.target.select()}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 8, border: '1px solid #334155', background: '#1e293b', color: '#93c5fd', fontSize: 12.5 }}
                />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard?.writeText(reelShareData.url);
                        setToast({ type: 'success', text: 'Product link copied!' });
                      } catch {}
                    }}
                    style={{ flex: 1, padding: '9px 12px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
                  >
                    Copy Link
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(reelShareData.text)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ flex: 1, padding: '9px 12px', borderRadius: 8, background: '#16a34a', color: '#fff', fontSize: 13, fontWeight: 700, textDecoration: 'none', textAlign: 'center' }}
                  >
                    WhatsApp
                  </a>
                </div>
              </div>
            </div>
          )}

          {showVideoUpload && (
            <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.65)', zIndex: 100010, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
              <form onSubmit={handleUploadReviewVideo} style={{ background: '#fff', borderRadius: 16, padding: 22, width: '100%', maxWidth: 440, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Upload Review Video</h3>
                  <button type="button" onClick={() => setShowVideoUpload(false)} style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}><X size={18} /></button>
                </div>
                <input type="file" accept="video/*" required onChange={(e) => setUploadFile(e.target.files?.[0] || null)} />
                {uploadPreviewUrl && (
                  <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', background: '#020617', height: 185, border: '1px solid #cbd5e1' }}>
                    <video
                      src={uploadPreviewUrl}
                      controls
                      muted
                      playsInline
                      preload="metadata"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </div>
                )}
                <input type="text" required placeholder="Video title" value={uploadTitle} onChange={(e) => setUploadTitle(e.target.value)} style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }} />
                <textarea placeholder="Short description (optional)" value={uploadDesc} onChange={(e) => setUploadDesc(e.target.value)} rows={2} style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }} />
                <select value={uploadCat} onChange={(e) => setUploadCat(e.target.value)} className="dp-cat-select">
                  {['HemoHIM', 'Health Care', 'Beauty', 'Personal Care', 'Food'].map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    placeholder="Search & select product..."
                    value={uploadProdQuery}
                    onFocus={() => setUploadProdListOpen(true)}
                    onChange={(e) => {
                      setUploadProdQuery(e.target.value);
                      setUploadProdListOpen(true);
                    }}
                    style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                  />
                  {uploadProdListOpen && (
                    <div style={{ position: 'absolute', left: 0, right: 0, bottom: '100%', marginBottom: 4, maxHeight: 190, overflowY: 'auto', background: '#fff', border: '1px solid #cbd5e1', borderRadius: 10, boxShadow: '0 10px 25px rgba(15,23,42,0.18)', zIndex: 30 }}>
                      {catalog
                        .filter((p) => {
                          const q = uploadProdQuery.trim().toLowerCase();
                          if (!q) return true;
                          return String(p.name || '').toLowerCase().includes(q) || String(p.id || '').toLowerCase().includes(q);
                        })
                        .map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setUploadProdId(p.id);
                              setUploadProdQuery(p.name || p.id);
                              setUploadProdListOpen(false);
                            }}
                            style={{ width: '100%', textAlign: 'left', padding: '8px 12px', border: 'none', borderBottom: '1px solid #f1f5f9', background: String(uploadProdId) === String(p.id) ? '#eff6ff' : '#fff', color: '#0f172a', fontSize: 12.5, fontWeight: String(uploadProdId) === String(p.id) ? 700 : 500, cursor: 'pointer' }}
                          >
                            {p.name}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
                <button type="submit" className="dp-checkout-btn" disabled={uploadingVideo}>
                  {uploadingVideo ? 'Uploading...' : 'Post Review Video'}
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {subTab === 'history' && (
        <div className="dp-history-wrap">
          <div className="dp-history-banner">
            <span>Total Warehouse Purchases Paid:</span>
            <strong>₹{formatInr(totalSpent)}</strong>
          </div>

          <div className="dp-table-wrap">
            <table className="dp-table">
              <thead>
                <tr>
                  <th>CHALLAN &amp; ORDER</th>
                  <th>CONSIGNMENT ITEMS</th>
                  <th style={{ paddingRight: '24px' }}>DEPOSIT RECEIPT</th>
                  <th style={{ textAlign: 'center', whiteSpace: 'nowrap', paddingLeft: '20px', paddingRight: '20px' }}>
                    DEPOSIT PAID<br />(DP)
                  </th>
                  <th>DOCUMENT</th>
                </tr>
              </thead>
              <tbody>
                {purchases.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>
                      No warehouse stock deposits recorded yet.
                    </td>
                  </tr>
                ) : (
                  purchases.map((po) => (
                    <tr key={po.purchaseOrderId || po.id}>
                      <td>
                        <div style={{ fontWeight: 800, color: '#08267e' }}>DC-{po.purchaseOrderId}</div>
                        <div style={{ fontSize: 12, color: '#64748b' }}>
                          {po.purchasedAt ? new Date(po.purchasedAt).toLocaleString('en-IN') : 'Recent'}
                        </div>
                        {po.centralHubLocation && (
                          <div style={{ fontSize: 11.5, color: '#0369a1', marginTop: 4 }}>
                            <strong>Hub Pickup ({String(po.pickupStatus || 'READY_FOR_PICKUP').replace(/_/g, ' ')}):</strong>{' '}
                            {po.centralHubName ? `${po.centralHubName} — ` : ''}{po.centralHubLocation}
                            {po.pickupCode ? ` · Code: ${po.pickupCode}` : ''}
                          </div>
                        )}
                      </td>
                      <td>
                        {(po.items || []).map((it, idx) => (
                          <div key={idx} style={{ fontSize: 12.5 }}>
                            <strong>{it.productName}</strong> × {it.quantity} (₹{formatInr(it.unitDpPrice)})
                          </div>
                        ))}
                      </td>
                      <td>
                        <div>{String(po.paymentMethod || 'ONLINE_UPI').replace(/_/g, ' ')}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>SDR-{po.paymentReference}</div>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 800 }}>
                        ₹{formatInr(po.totalAmount)}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="dp-secondary-btn"
                          style={{ padding: '6px 10px', fontSize: '12px' }}
                          onClick={() => setChallanOrder(po)}
                        >
                          <FileText size={13} />
                          <span>Challan &amp; Receipt</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {challanOrder && (
        <DeliveryChallanModal
          order={challanOrder}
          distributor={distributor}
          onClose={() => setChallanOrder(null)}
        />
      )}
    </div>
  );
}
