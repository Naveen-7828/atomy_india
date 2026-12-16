import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  ShoppingCart,
  Heart,
  Share2,
  Printer,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  CheckCircle2,
  Star,
  FileText,
  ShoppingBag,
  Maximize2,
  X,
  ZoomIn,
  ZoomOut,
  ArrowLeft,
  Truck,
  ShieldCheck,
  RotateCcw,
  CreditCard,
  PackageCheck,
  AlertCircle,
  Phone,
  Mail,
  Clock,
  MapPin,
  MessageSquare,
  Bell
} from 'lucide-react';
import {
  GST_BADGE_IMAGE,
  getRelatedProducts
} from '../../data/mockData';
import { getProductDetailConfig, getGenericName } from '../../data/productDetailsData';
import { getProductYoutubeVideo } from '../../data/productYoutubeVideos';
import { calculateProductPricing } from '../../services/membershipService';
import { getProductStats, recordProductAddedToCart } from '../../services/productStatsService';
import { calculateProductTax, isProductGstReduced } from '../../services/taxService';
import { fetchHubDetails, registerStockInterest, fetchCustomerStockInterests } from '../../services/api';
import { MenuToggleIcon } from '../FloatingToolbar/FloatingToolbar';
import './ProductDetailPage.css';

export default function ProductDetailPage({
  product,
  onAddToCart,
  onBuyNow,
  onNavigateHome,
  onNavigateBack,
  onSelectCategory,
  onProductClick,
  onNavigateFavorites,
  onNavigateOrders,
  onOpenQuickOrder,
  onNavigateContact,
  onOpenRecentlyViewed,
  favorites = [],
  onToggleFavorite,
  isMember = false,
  cartItems = [],
  initialTab = 'details'
}) {
  const isInCart = Boolean(
    cartItems &&
    cartItems.some(
      (item) =>
        String(item.id) === String(product?.id) ||
        (product?.code && String(item.code || item.itemCode) === String(product?.code || product?.itemCode))
    )
  );
  const [liveReviews, setLiveReviews] = useState(Array.isArray(product?.reviews) ? product.reviews : []);
  const [interestSubmitted, setInterestSubmitted] = useState(false);
  const [interestSubmitting, setInterestSubmitting] = useState(false);
  const [interestMessage, setInterestMessage] = useState('');
  const [showInterestEmailBox, setShowInterestEmailBox] = useState(false);
  const [interestEmailInput, setInterestEmailInput] = useState('');

  const storedCustomer = useMemo(() => {
    try {
      const raw = localStorage.getItem('currentUser');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    setInterestSubmitted(false);
    setInterestMessage('');
    setShowInterestEmailBox(false);
    const email = storedCustomer?.email;
    const pid = String(product?.id || product?.code || '').trim();
    if (!email || !pid) return;
    fetchCustomerStockInterests(email).then((list) => {
      if (Array.isArray(list) && list.some((r) => String(r.productId) === pid)) {
        setInterestSubmitted(true);
      }
    });
  }, [product?.id, product?.code, storedCustomer?.email]);

  const handleNotifyMeSubmit = async (overrideEmail) => {
    const emailToUse = String(overrideEmail || storedCustomer?.email || interestEmailInput || '').trim();
    if (!emailToUse || !emailToUse.includes('@')) {
      setShowInterestEmailBox(true);
      return;
    }
    setInterestSubmitting(true);
    try {
      const pinToUse = (() => {
        try { return localStorage.getItem('atomy_customer_pincode') || storedCustomer?.pincode || ''; } catch { return ''; }
      })();
      const res = await registerStockInterest({
        productId: String(product?.id || product?.code || ''),
        productName: product?.name || 'Product',
        customerEmail: emailToUse,
        customerName: storedCustomer?.name || storedCustomer?.fullName || emailToUse.split('@')[0],
        pincode: pinToUse,
      });
      setInterestSubmitted(true);
      setShowInterestEmailBox(false);
      setInterestMessage(res.message || "Interest recorded! We'll notify you once the distributor restocks this item.");
    } catch (err) {
      setInterestMessage(err.message || 'Unable to save request right now.');
    } finally {
      setInterestSubmitting(false);
    }
  };

  useEffect(() => {
    if (!product?.id) return;
    let isMounted = true;
    const fetchReviews = async () => {
      try {
        const rawApiBase = (import.meta.env.VITE_API_BASE_URL || 'https://atomy-india-368j.onrender.com/api').trim().replace(/\/+$/, '');
        const API_BASE = rawApiBase.endsWith('/api') ? rawApiBase : `${rawApiBase}/api`;
        const res = await fetch(`${API_BASE}/customer/reviews?productId=${encodeURIComponent(product.id)}`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && isMounted && data.length > 0) {
            setLiveReviews(data);
          }
        }
      } catch (err) {
        console.warn('Could not fetch reviews:', err);
      }
    };
    fetchReviews();
    return () => { isMounted = false; };
  }, [product?.id]);

  const productReviews = liveReviews.length > 0 ? liveReviews : (Array.isArray(product?.reviews) ? product.reviews : []);
  const reviewsCount = productReviews.length || (Number(product?.reviewsCount) > 0 ? Number(product.reviewsCount) : 0);
  const avgRatingNum = productReviews.length > 0
    ? (productReviews.reduce((acc, r) => acc + (Number(r.rating) || 5), 0) / productReviews.length)
    : (product?.rating ? Number(product.rating) : 0);
  const ratingValue = reviewsCount > 0 ? (avgRatingNum > 0 ? avgRatingNum.toFixed(1) : (product?.rating || '5.0')) : '0.0';

  const starDistribution = useMemo(() => {
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    productReviews.forEach(r => {
      const star = Math.max(1, Math.min(5, Math.round(Number(r.rating) || 5)));
      counts[star] = (counts[star] || 0) + 1;
    });
    const total = productReviews.length;
    return [5, 4, 3, 2, 1].map(star => ({
      star,
      count: counts[star],
      percent: total > 0 ? Math.round((counts[star] / total) * 100) : 0
    }));
  }, [productReviews]);

  const [currentImgIdx, setCurrentImgIdx] = useState(0);
  const [isImgModalOpen, setIsImgModalOpen] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [qty, setQty] = useState(1);
  const startingTab = initialTab === 'review' || (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === 'review')
    ? 'review'
    : (initialTab || 'details');
  const [activeTab, setActiveTab] = useState(startingTab); // 'details' | 'review' | 'payment' | 'return'
  const [isProductInfoOpen, setIsProductInfoOpen] = useState(true);
  const [isLiked, setIsLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(product?.likes || 224);
  const [toast, setToast] = useState(null);
  const [isExpandedDetails, setIsExpandedDetails] = useState(false);
  const [showFloatingCard, setShowFloatingCard] = useState(false);
  const [isPdpQuickMenuOpen, setIsPdpQuickMenuOpen] = useState(false);
  const [isEducationCentreOpen, setIsEducationCentreOpen] = useState(false);
  const [isSelfPickUpOpen, setIsSelfPickUpOpen] = useState(false);
  const [showTaxBreakdown, setShowTaxBreakdown] = useState(false);

  const [activePin, setActivePin] = useState(() => {
    return (typeof localStorage !== 'undefined' ? localStorage.getItem('atomy_customer_delivery_pincode') : '') || '635002';
  });
  const [hubDetails, setHubDetails] = useState(null);
  const [liveStockInfo, setLiveStockInfo] = useState(null);

  useEffect(() => {
    const handlePinChange = (e) => {
      if (e?.detail?.pincode) {
        setActivePin(String(e.detail.pincode).trim());
      }
    };
    window.addEventListener('atomy_pincode_changed', handlePinChange);
    return () => window.removeEventListener('atomy_pincode_changed', handlePinChange);
  }, []);

  useEffect(() => {
    let isMounted = true;
    const pin = (activePin || (typeof localStorage !== 'undefined' ? localStorage.getItem('atomy_customer_delivery_pincode') : '') || '').trim();
    if (!pin) return;

    fetchHubDetails(pin)
      .then(info => {
        if (isMounted) setHubDetails(info);
      })
      .catch(() => {
        if (isMounted) setHubDetails({ found: false, hubName: 'No Regional Hub Available', isDeliverable: false });
      });

    if (product?.id) {
      const rawApiBase = (import.meta.env.VITE_API_BASE_URL || 'https://atomy-india-368j.onrender.com/api').trim().replace(/\/+$/, '');
      const API_BASE = rawApiBase.endsWith('/api') ? rawApiBase : `${rawApiBase}/api`;
      fetch(`${API_BASE}/products/${encodeURIComponent(product.id)}?pincode=${encodeURIComponent(pin)}`)
        .then(res => res.ok ? res.json() : null)
        .then(data => {
          if (isMounted && data) {
            setLiveStockInfo(data);
          }
        })
        .catch(() => {});
    }

    return () => { isMounted = false; };
  }, [activePin, product?.id]);

  const relatedSliderRef = useRef(null);
  const tabsSectionRef = useRef(null);
  const pdpQuickMenuRef = useRef(null);

  // Close quick menu on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (pdpQuickMenuRef.current && !pdpQuickMenuRef.current.contains(e.target)) {
        setIsPdpQuickMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      if (!tabsSectionRef.current) return;
      const rect = tabsSectionRef.current.getBoundingClientRect();
      const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;

      if (isMobile) {
        // On mobile, show after hero and hide once reaching the end of product information / related products
        const isPastHero = rect.top <= 320;
        const isBeforeRelated = rect.bottom > 80;
        setShowFloatingCard(isPastHero && isBeforeRelated);
      } else {
        // On desktop, activate when entering tabs section (CSS sticky stretches down column and stops above related products)
        setShowFloatingCard(rect.top <= 140);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Dynamic product configuration and official specifications based on category/product identity
  const config = getProductDetailConfig(product);
  const officialData = config?.officialData;
  const videoInfo = getProductYoutubeVideo(product);

  // On Atomy India official site, Beauty / Cosmetics / Makeup products have Generic Name FIRST in the table
  const categoryStr = ((product?.category || '') + ' ' + (product?.name || '')).toLowerCase();
  const isGenericNameFirst = categoryStr.includes('beauty') ||
                             categoryStr.includes('skincare') ||
                             categoryStr.includes('cosmetic') ||
                             categoryStr.includes('makeup') ||
                             categoryStr.includes('eyeliner') ||
                             categoryStr.includes('concealer') ||
                             categoryStr.includes('air pact') ||
                             categoryStr.includes('evening care') ||
                             categoryStr.includes('sunscreen') ||
                             categoryStr.includes('the fame') ||
                             categoryStr.includes('absolute');

  // Gallery images (admin-configured gallery, official multi-angle studio shots, or primary cover)
  const galleryImages = (
    (Array.isArray(product?.galleryImages) && product.galleryImages.length > 0)
      ? product.galleryImages
      : (officialData?.galleryImages && officialData.galleryImages.length > 0
          ? officialData.galleryImages
          : [product?.image, product?.image, product?.image, product?.image])
  ).filter(Boolean);

  useEffect(() => {
    setCurrentImgIdx(0);
    setQty(1);
    const searchTab = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('tab') : null;
    const targetTab = initialTab === 'review' || searchTab === 'review' ? 'review' : (initialTab || 'details');
    setActiveTab(targetTab);
    setIsLiked(false);
    setLikesCount(product?.likes || 224);
    setIsProductInfoOpen(true);
    setIsExpandedDetails(false);

    if (targetTab === 'review') {
      setTimeout(() => {
        if (tabsSectionRef.current) {
          const topOffset = tabsSectionRef.current.getBoundingClientRect().top + window.pageYOffset - 50;
          window.scrollTo({ top: topOffset, behavior: 'smooth' });
        }
      }, 150);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [product?.id, initialTab]);

  useEffect(() => {
    const handleJumpToReviewEvent = (e) => {
      const p = e?.detail?.product;
      if (!p || !product || String(p.id) === String(product.id)) {
        handleJumpToReviews();
      }
    };
    window.addEventListener('atomy:open-product-review', handleJumpToReviewEvent);
    return () => window.removeEventListener('atomy:open-product-review', handleJumpToReviewEvent);
  }, [product]);

  if (!product) {
    return (
      <div className="pdp-not-found container">
        <h2>Product Not Found</h2>
        <button className="atomy-btn-primary" onClick={onNavigateHome}>
          Return to Shopping Mall
        </button>
      </div>
    );
  }

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const isFavorite = favorites.some((f) => f.id === product?.id);

  // Dynamic persistent stats (Likes strictly tied to customer favorites; purchased & addedToCart to actions)
  const [stats, setStats] = useState(() => getProductStats(product, isFavorite));

  useEffect(() => {
    setStats(getProductStats(product, isFavorite));
  }, [product?.id, isFavorite]);

  useEffect(() => {
    const handleStatsSync = () => {
      setStats(getProductStats(product, isFavorite));
    };
    window.addEventListener('atomy:product-stats-updated', handleStatsSync);
    return () => window.removeEventListener('atomy:product-stats-updated', handleStatsSync);
  }, [product, isFavorite]);

  const handleToggleLike = () => {
    if (onToggleFavorite && product) {
      onToggleFavorite(product);
    }
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: product.name,
        text: `Check out ${product.name} on Atomy India`,
        url: window.location.href
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      showToast('Product link copied to clipboard!');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleJumpToReviews = () => {
    setActiveTab('review');
    if (tabsSectionRef.current) {
      const topOffset = tabsSectionRef.current.getBoundingClientRect().top + window.pageYOffset - 50;
      window.scrollTo({ top: topOffset, behavior: 'smooth' });
    }
  };

  const handleTabClick = (tabKey) => {
    setActiveTab(tabKey);
    if (tabsSectionRef.current) {
      const topOffset = tabsSectionRef.current.getBoundingClientRect().top + window.pageYOffset - 50;
      window.scrollTo({ top: topOffset, behavior: 'smooth' });
    }
  };

  const pricing = calculateProductPricing(product, isMember);
  const unitPrice = pricing.activePrice;
  const currentPin = (activePin || (typeof localStorage !== 'undefined' ? localStorage.getItem('atomy_customer_delivery_pincode') : '') || '').trim();

  // Determine current hub information and deliverability
  const currentHubName = (hubDetails && hubDetails.found ? hubDetails.hubName : null) ||
    liveStockInfo?.regionalHubName ||
    (product?.regionalPincode === currentPin ? product?.regionalHubName : null) ||
    'No Regional Hub Available';

  const hasActiveHub = Boolean(hubDetails && hubDetails.found && hubDetails.isDeliverable !== false) ||
    Boolean(liveStockInfo?.regionalHubId && liveStockInfo.regionalHubId !== 'CENTRAL_HUB' && liveStockInfo.regionalHubName !== 'No Regional Hub Available');

  const availableStock = liveStockInfo?.stockQuantity !== undefined
    ? Number(liveStockInfo.stockQuantity)
    : (product?.stockQuantity !== undefined ? Number(product.stockQuantity) : 0);

  // Always keep at least 1 unit in reserve. If stock is 50, maximum orderable is 49.
  // When stock is <= 1 (e.g. 49 sold), maxOrderable is 0 -> Out of Stock!
  const maxOrderable = Math.max(0, availableStock - 1);

  const isCentralHub = (liveStockInfo?.regionalHubId === 'CENTRAL_HUB') ||
    (currentHubName && currentHubName.toLowerCase().includes('central'));

  const isOutOfDelivery = !hasActiveHub ||
    isCentralHub ||
    currentHubName === 'No Regional Hub Available' ||
    (liveStockInfo ? (liveStockInfo.inStock === false || availableStock < 2) : (product?.inStock === false || availableStock < 2));

  const maxStock = isOutOfDelivery ? 0 : maxOrderable;
  const effectiveQty = isOutOfDelivery ? 0 : Math.min(qty, Math.max(1, maxStock));
  const totalPrice = unitPrice * effectiveQty;
  const itemPv = pricing.pv || product.pv || officialData?.pv || 6700;
  const totalPv = itemPv * effectiveQty;

  // Lock body scroll and listen for Escape / Arrow keys when modal is open
  const resolveProductHashtags = (prod) => {
    if (!prod) return [];
    const tagSet = new Set();
    const blacklist = new Set([
      'HOME', 'ORALCARE', 'HAIRCARE', 'NEWARRIVAL', 'MAKEUPESSENTIAL', 'BRIGHTENING',
      'SUNPROTECTION', 'DAILYCARE', 'POPULAR', 'NEW LAUNCH', 'BEST SELLER', 'BEAUTY',
      'HEALTH', 'PERSONAL CARE', 'OTHERS', 'FREE DELIVERY', 'FREEDELIVERY'
    ]);

    const raw = Array.isArray(prod.tags)
      ? prod.tags
      : typeof prod.tags === 'string' && prod.tags.trim()
        ? prod.tags.split(',')
        : [];

    raw.forEach(t => {
      if (t && typeof t === 'string' && t.trim()) {
        const clean = t.trim();
        const upper = clean.toUpperCase().replace(/^#/, '').trim();
        if (upper.includes('FREE DELIVERY') || upper.includes('FREE_DELIVERY')) return;
        if (blacklist.has(upper)) return;
        tagSet.add(clean.startsWith('#') ? clean : `#${clean}`);
      }
    });

    return Array.from(tagSet);
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!isImgModalOpen) return;
      if (e.key === 'Escape') {
        setIsImgModalOpen(false);
        setIsZoomed(false);
      } else if (e.key === 'ArrowLeft') {
        setIsZoomed(false);
        setCurrentImgIdx((prev) => (prev > 0 ? prev - 1 : 0));
      } else if (e.key === 'ArrowRight') {
        setIsZoomed(false);
        setCurrentImgIdx((prev) => (prev < galleryImages.length - 1 ? prev + 1 : prev));
      }
    };

    if (isImgModalOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isImgModalOpen, galleryImages.length]);

  // Next / Prev image navigation in hero box (boundary-aware matching screenshot)
  const handlePrevImage = () => {
    setCurrentImgIdx((prev) => (prev > 0 ? prev - 1 : 0));
  };

  const handleNextImage = () => {
    setCurrentImgIdx((prev) => (prev < galleryImages.length - 1 ? prev + 1 : prev));
  };

  const handleModalPrev = () => {
    setIsZoomed(false);
    setCurrentImgIdx((prev) => (prev > 0 ? prev - 1 : 0));
  };

  const handleModalNext = () => {
    setIsZoomed(false);
    setCurrentImgIdx((prev) => (prev < galleryImages.length - 1 ? prev + 1 : prev));
  };

  // Related products dynamically resolved by category (matches Screenshot 4)
  const relatedProducts = getRelatedProducts(product);

  const scrollRelated = (direction) => {
    if (relatedSliderRef.current) {
      const scrollAmount = direction === 'left' ? -260 * 2 : 260 * 2;
      relatedSliderRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  return (
    <div className="pdp-page-wrapper">
      {/* 1. Breadcrumbs Bar (matches User Screenshot 1: Home > HemoHIM) */}
      <div className="pdp-breadcrumb-bar">
        <div className="container">
          <nav className="pdp-breadcrumbs">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigateHome && onNavigateHome();
              }}
            >
              Home
            </a>
            <span className="crumb-arrow">&gt;</span>
            <span className="crumb-current">{product.name}</span>
          </nav>
        </div>
      </div>

      {/* 2. Main Showcase & Purchasing Area */}
      <section className="pdp-main-section">
        <div className="container pdp-grid-container">

          {/* Left Column: Product Gallery & Trust Guarantees */}
          <div className="pdp-gallery-column">
            <div className="pdp-main-image-card">
              {/* GST Reduced Badge (matches Screenshot 1) */}
              {product.gstReduced && (
                <img
                  src={GST_BADGE_IMAGE}
                  alt="GST Reduced"
                  className="pdp-gst-badge"
                />
              )}

              {/* Veg / Non-Veg Indicator Badge */}
              {product.isVeg && (
                <span className="pdp-flag-veg" title="Vegetarian" aria-label="Vegetarian">
                  <svg width="22" height="22" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <rect x="1" y="1" width="16" height="16" rx="3" fill="#ffffff" stroke="#16a34a" strokeWidth="1.6" />
                    <circle cx="9" cy="9" r="4.2" fill="#16a34a" />
                  </svg>
                </span>
              )}
              {product.isNonVeg && (
                <span className="pdp-flag-nonveg" title="Non-Vegetarian" aria-label="Non-Vegetarian">
                  <svg width="22" height="22" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <rect x="1" y="1" width="16" height="16" rx="3" fill="#ffffff" stroke="#dc2626" strokeWidth="1.6" />
                    <circle cx="9" cy="9" r="4.2" fill="#dc2626" />
                  </svg>
                </span>
              )}

              {isOutOfDelivery && (
                <div style={{
                  position: 'absolute',
                  top: '12px',
                  left: '12px',
                  background: '#ef4444',
                  color: '#ffffff',
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '4px 10px',
                  borderRadius: '4px',
                  zIndex: 4,
                  letterSpacing: '0.5px',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.25)'
                }}>
                  OUT OF STOCK
                </div>
              )}

              {/* Prev / Next Arrow Buttons overlay on image (matching Image 1 design) */}
              {currentImgIdx > 0 && (
                <button
                  type="button"
                  className="pdp-img-nav-btn prev"
                  onClick={handlePrevImage}
                  aria-label="Previous image"
                >
                  <ChevronLeft size={24} strokeWidth={1.5} />
                </button>
              )}

              <img
                src={galleryImages[currentImgIdx] || product.image}
                alt={product.name}
                className="pdp-hero-image"
                onClick={() => {
                  setIsImgModalOpen(true);
                  setIsZoomed(false);
                }}
                style={{ cursor: 'pointer', opacity: isOutOfDelivery ? 0.65 : 1, filter: isOutOfDelivery ? 'grayscale(20%)' : 'none' }}
                title="Click to view enlarged image"
              />

              {currentImgIdx < galleryImages.length - 1 && (
                <button
                  type="button"
                  className="pdp-img-nav-btn next"
                  onClick={handleNextImage}
                  aria-label="Next image"
                >
                  <ChevronRight size={24} strokeWidth={1.5} />
                </button>
              )}

              {/* Image pagination indicator e.g. 3/4 (matches Image 1) */}
              <div className="pdp-img-counter-pill">
                {currentImgIdx + 1}/{galleryImages.length}
              </div>

              {/* Fullscreen / expand button (matches Image 1) */}
              <button
                type="button"
                className="pdp-img-expand-btn"
                title="View Product Images"
                onClick={() => {
                  setIsImgModalOpen(true);
                  setIsZoomed(false);
                }}
                aria-label="Zoom Image"
              >
                <Maximize2 size={20} strokeWidth={1.75} />
              </button>
            </div>

            {/* Thumbnail Strip */}
            <div className="pdp-thumbnails-strip">
              {galleryImages.map((thumb, idx) => (
                <div
                  key={idx}
                  className={`pdp-thumb-item ${currentImgIdx === idx ? 'active' : ''}`}
                  onClick={() => setCurrentImgIdx(idx)}
                >
                  <img src={thumb} alt={`View ${idx + 1}`} />
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Main Info & Sticky Qty Purchase Block */}
          <div className="pdp-buy-column">

            {/* Top Review Rating & Action Icons (Print, Heart, Share) (matches Screenshot 1) */}
            <div className="pdp-top-meta-row">
              <div className="pdp-review-summary-left">
                <Star size={16} fill={reviewsCount > 0 ? "#de7921" : "none"} color="#de7921" stroke="#de7921" />
                <span className="pdp-rating-num">{ratingValue}</span>
                <span className="pdp-reviews-count-text">
                  {reviewsCount} no(s){' '}
                  <button
                    type="button"
                    className="pdp-review-link-btn"
                    onClick={handleJumpToReviews}
                  >
                    Review
                  </button>
                </span>
              </div>

              <div className="pdp-action-icons-right">
                <button
                  type="button"
                  className="pdp-icon-tool-btn"
                  onClick={handlePrint}
                  title="Print Product Page"
                  aria-label="Print"
                >
                  <Printer size={26} strokeWidth={1.8} />
                </button>
                <button
                  type="button"
                  className={`pdp-icon-tool-btn ${isFavorite ? 'liked' : ''}`}
                  onClick={handleToggleLike}
                  title={isFavorite ? "Remove from Favorites" : "Save to Favorites"}
                  aria-label="Favorites"
                >
                  <Heart
                    size={26}
                    strokeWidth={1.8}
                    fill={isFavorite ? "#e53935" : "none"}
                    color={isFavorite ? "#e53935" : "#1e293b"}
                  />
                </button>
                <button
                  type="button"
                  className="pdp-icon-tool-btn"
                  onClick={handleShare}
                  title="Share Product"
                  aria-label="Share"
                >
                  <Share2 size={26} strokeWidth={1.8} />
                </button>
              </div>
            </div>

            {/* Free Delivery Bordered Badge & Product Hashtags (Admin Configured) */}
            {(() => {
              const isFreeDeliv = Boolean(
                product.freeDelivery === true || 
                product.isFreeDelivery === true
              );
              const hashtags = resolveProductHashtags(product);
              const hasAnyBadge = isFreeDeliv || hashtags.length > 0;

              if (!hasAnyBadge) return null;

              return (
                <div className="pdp-badge-line">
                  {isFreeDeliv && (
                    <span className="pdp-free-deliv-pill">Free Delivery</span>
                  )}
                  {hashtags.map((tag, tIdx) => {
                    const lower = tag.toLowerCase();
                    const isGst = lower.includes('gst');
                    const isFree = lower.includes('free delivery') || lower.includes('free_delivery');
                    if (isFree) return null;
                    return (
                      <span
                        key={tIdx}
                        className={`pdp-hashtag-pill ${isGst ? 'tag-gst' : ''}`}
                      >
                        {tag}
                      </span>
                    );
                  })}
                </div>
              );
            })()}

            {/* Product Title (matches Screenshot 1) */}
            <h1 className="pdp-official-title notranslate" translate="no">{product.name}</h1>

            {/* Official Price & Tax Breakdown Block (Matches Atomy India Specifications) */}
            {(() => {
              const origVal = pricing.mrp;
              const discVal = pricing.discountPercent;
              const hasOffer = pricing.hasOffer;
              const { rate: gstRate, base: unitGstBase, gst: unitGst } = calculateProductTax(unitPrice, product);

              return (
                <div className="pdp-official-pricing-card">
                  {hasOffer && (
                    <div className="pdp-mrp-discount-row" style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '0 0 6px' }}>
                      <span style={{ fontSize: '13px', color: '#64748b' }}>MRP:</span>
                      <span style={{ textDecoration: 'line-through', color: '#94a3b8', fontSize: '14px', fontWeight: '500' }}>
                        ₹ {origVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </span>
                      <span style={{
                        background: isMember ? '#ecfdf5' : '#fee2e2',
                        color: isMember ? '#059669' : '#dc2626',
                        fontSize: '11.5px',
                        fontWeight: '700',
                        padding: '2px 8px',
                        borderRadius: '4px'
                      }}>
                        {isMember ? 'DP Price' : `${discVal}% OFF`}
                      </span>
                    </div>
                  )}

                  {/* Top Line: Price & (Including Tax) toggle with arrow of Image 2 */}
                  <div className="pdp-tax-headline-row">
                    <span className="pdp-price-amount-hero">
                      ₹ {unitPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <button
                      type="button"
                      className="pdp-including-tax-toggle-btn"
                      onClick={() => setShowTaxBreakdown(prev => !prev)}
                      title={showTaxBreakdown ? "Hide Tax Breakdown" : "View Tax Breakdown (Base Price, GST, Total)"}
                      aria-expanded={showTaxBreakdown}
                    >
                      <span className="pdp-including-tax-label">
                        (Including Tax)
                      </span>
                      <span className="pdp-tax-arrow-box">
                        {showTaxBreakdown ? <ChevronUp size={13} strokeWidth={2.5} /> : <ChevronDown size={13} strokeWidth={2.5} />}
                      </span>
                    </button>
                  </div>

                  {/* 3-Row Tax & Base Breakdown Table (Collapsible, hidden inside Include Tax button) */}
                  {showTaxBreakdown && (
                    <div className="pdp-tax-breakdown-list animate-fade-in">
                      <div className="pdp-tax-breakdown-line">
                        <span className="pdp-tax-line-title">
                          {isMember ? 'Distributor price' : 'Base Price'}
                        </span>
                        <span className="pdp-tax-line-amount">
                          <strong>₹ {unitGstBase.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                          <span className="pdp-tax-excl-note"> (Excluding Tax)</span>
                        </span>
                      </div>

                      <div className="pdp-tax-breakdown-line">
                        <span className="pdp-tax-line-title">{gstRate === 5 ? 'GST (5%)' : 'GST'}</span>
                        <span className="pdp-tax-line-amount">
                          ₹ {unitGst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>

                      <div className="pdp-tax-breakdown-line">
                        <span className="pdp-tax-line-title">Total Price</span>
                        <span className="pdp-tax-line-amount">
                          ₹ {unitPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* PV Value Pushed Down onto its own row */}
                  <div className="pdp-pv-headline-row">
                    <span className="pdp-pv-amount-hero">
                      {itemPv.toLocaleString('en-IN')} PV
                    </span>
                    <span className="pdp-pv-info-icon" title="Point Value (PV) earned upon purchase">
                      ⓘ
                    </span>
                  </div>

                  {/* Simple text hint like on the home page */}
                  {!isMember ? (
                    <p
                      className="product-pv-note locked-pv-hint"
                      style={{
                        color: '#16a34a',
                        fontSize: '16.5px',
                        fontWeight: '700',
                        letterSpacing: '-0.2px',
                        margin: '12px 0 4px',
                        cursor: 'pointer',
                        display: 'inline-block'
                      }}
                      onClick={() => {
                        window.dispatchEvent(new CustomEvent('atomy:navigate-view', { detail: { view: 'membership' } }));
                      }}
                      title="Click to view Atomy Distributor Membership page"
                    >
                      Join Membership to get the Distributor Price
                    </p>
                  ) : (
                    <div style={{ marginTop: '8px' }}>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        background: '#ecfdf5',
                        color: '#059669',
                        fontSize: '12.5px',
                        fontWeight: '600',
                        padding: '3px 8px',
                        borderRadius: '4px'
                      }}>
                        ★ Active Member Price Applied
                      </span>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Product Number */}
            <p className="pdp-product-number-line">
              Product number {product.id || 'D00101'}
            </p>

            {/* Social Proof Counter Stats (matches Screenshot 2 with cyan icons) */}
            <div className="pdp-stats-indicators-row">
              <div
                className="stat-indicator-item"
                onClick={handleToggleLike}
                style={{ cursor: 'pointer' }}
                title={isFavorite ? "Remove from Favorites" : "Save to Favorites"}
              >
                <Heart size={16} color={isFavorite ? "#e53935" : "#08267e"} fill={isFavorite ? "#e53935" : "none"} />
                <span>{isFavorite ? 'In Your Wishlist' : 'Add to Wishlist'}</span>
              </div>
              <div className="stat-indicator-item">
                <FileText size={16} color="#08267e" />
                <span>{stats.purchased.toLocaleString('en-IN')} Purchased</span>
              </div>
              <div className="stat-indicator-item">
                <ShoppingBag size={16} color="#08267e" />
                <span>{stats.addedToCart.toLocaleString('en-IN')} Added to cart</span>
              </div>
            </div>

            {/* Shipping Details Row (matches Screenshot 1) */}
            <div className="pdp-shipping-details-row">
              <span className="ship-label">Shipping details</span>
              <span className="ship-val">Free delivery for orders above ₹ 4,500.00</span>
            </div>

            {/* Sticky Qty Card & Action Buttons (Exact Match to Screenshots 1 & 2) */}
            <div className="pdp-sticky-purchase-wrapper">
              <div className="pdp-qty-section-title">Qty</div>

              {/* Light Gray Container Box (Exact Match to User Reference Screenshot) */}
              <div className="pdp-qty-gray-box">
                <div className="pdp-qty-item-name">{product.name}</div>
                <div className="pdp-qty-stepper-price-row">
                  {/* Stepper with - and + */}
                  <div className="pdp-official-stepper">
                    <button
                      type="button"
                      className="stepper-btn-minus"
                      onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                      disabled={qty <= 1 || isOutOfDelivery}
                      style={(qty <= 1 || isOutOfDelivery) ? { opacity: 0.4, cursor: 'not-allowed' } : {}}
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>
                    <span className="stepper-val-box" style={isOutOfDelivery ? { color: '#ef4444' } : {}}>
                      {isOutOfDelivery ? 0 : qty}
                    </span>
                    <button
                      type="button"
                      className="stepper-btn-plus"
                      onClick={() => {
                        if (isOutOfDelivery) return;
                        if (qty >= maxStock) {
                          alert(`Maximum orderable quantity reached (${maxStock} units). 1 unit must always remain in stock.`);
                          return;
                        }
                        setQty((prev) => Math.min(maxStock, prev + 1));
                      }}
                      disabled={qty >= maxStock || isOutOfDelivery}
                      style={(qty >= maxStock || isOutOfDelivery) ? { opacity: 0.4, cursor: 'not-allowed' } : {}}
                      aria-label="Increase quantity"
                      title={isOutOfDelivery ? "Out of Stock (less than 2 in stock)" : (qty >= maxStock ? `Max limit reached (${maxStock} units)` : "Increase quantity")}
                    >
                      +
                    </button>
                  </div>

                  {/* Price & PV stack on right (scales with quantity) */}
                  <div className="pdp-qty-price-pv-stack">
                    <div className="pdp-qty-box-price">
                      <span className="pdp-rupee-sign">₹</span>
                      {totalPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </div>
                    {totalPv > 0 && (
                      <div className="pdp-qty-box-pv">
                        {totalPv.toLocaleString('en-IN')} PV
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Total Product Price Summary Row */}
              <div className="pdp-total-price-summary-row">
                <div className="pdp-total-label-stacked">
                  <span>Total Product</span>
                  <span>Price</span>
                </div>
                <div className="pdp-total-amount-box">
                  <span className="units-count">{qty} Unit(s)</span>
                  <span className="pdp-units-divider">|</span>
                  <span className="bold-total-price">
                    <span className="pdp-rupee-sign-lg">₹</span>
                    {totalPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              {/* Total PV Summary Row */}
              <div className="pdp-total-pv-summary-row">
                <span className="total-label">Total PV</span>
                <div className="total-pv-box">
                  {totalPv.toLocaleString('en-IN')} PV
                </div>
              </div>

              {/* Regional Stock Availability Banner */}
              <div style={{
                margin: '12px 0',
                padding: '10px 14px',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '12.5px',
                fontWeight: 600,
                background: isOutOfDelivery ? '#fef2f2' : '#f0fdf4',
                color: isOutOfDelivery ? '#991b1b' : '#166534',
                border: isOutOfDelivery ? '1px solid #fecaca' : '1px solid #bbf7d0'
              }}>
                <MapPin size={15} color={isOutOfDelivery ? '#ef4444' : '#16a34a'} />
                {isOutOfDelivery ? (
                  <span>Unavailable in your area (PIN {currentPin} • {currentHubName}). Sorry, we do not have a hub in this location.</span>
                ) : (
                  <span>In Stock at {currentHubName} (PIN {currentPin}) • Fast Regional Dispatch</span>
                )}
              </div>

              {/* Action Buttons: Add to Cart and Buy Now in the same row */}
              {isOutOfDelivery ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '4px' }}>
                  <button
                    type="button"
                    disabled={interestSubmitting || interestSubmitted}
                    onClick={() => handleNotifyMeSubmit()}
                    style={{
                      width: '100%',
                      padding: '13px 18px',
                      borderRadius: '10px',
                      border: 'none',
                      background: interestSubmitted ? '#059669' : '#08267e',
                      color: '#ffffff',
                      fontSize: '14px',
                      fontWeight: 700,
                      cursor: interestSubmitted ? 'default' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      boxShadow: '0 4px 12px rgba(8, 38, 126, 0.22)',
                    }}
                  >
                    <Bell size={17} />
                    <span>
                      {interestSubmitted
                        ? "✓ I'm Interested (You will be notified when available)"
                        : (interestSubmitting ? 'Sending Interest to Distributor...' : "I'm Interested • Notify Me When Available")}
                    </span>
                  </button>

                  {showInterestEmailBox && !interestSubmitted && (
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <input
                        type="email"
                        value={interestEmailInput}
                        onChange={(e) => setInterestEmailInput(e.target.value)}
                        placeholder="Enter your email for restock notification"
                        style={{
                          flex: 1,
                          padding: '10px 12px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          fontSize: '13px',
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => handleNotifyMeSubmit(interestEmailInput)}
                        style={{
                          padding: '10px 16px',
                          borderRadius: '8px',
                          border: 'none',
                          background: '#08267e',
                          color: '#ffffff',
                          fontSize: '13px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        Notify Me
                      </button>
                    </div>
                  )}

                  {interestMessage && (
                    <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#047857', background: '#ecfdf5', padding: '8px 12px', borderRadius: '8px', border: '1px solid #a7f3d0' }}>
                      {interestMessage}
                    </div>
                  )}
                </div>
              ) : (
                <div className="pdp-floating-action-buttons">
                  <button
                    type="button"
                    className={`pdp-cart-btn ${isInCart ? 'already-in-cart' : ''}`}
                    style={isInCart ? { background: '#08267e', borderColor: '#08267e', color: '#ffffff' } : {}}
                    onClick={() => onAddToCart && onAddToCart(product, effectiveQty)}
                  >
                    <ShoppingCart size={18} />
                    <span>{isInCart ? 'Already in Cart' : 'Add to Cart'}</span>
                  </button>

                  <button
                    type="button"
                    className="pdp-buy-now-btn"
                    onClick={() => onBuyNow && onBuyNow(product, effectiveQty)}
                  >
                    Buy Now
                  </button>
                </div>
              )}
            </div>

          </div>
        </div>
      </section>

      {/* Persistent Container: Sticky Tab Bar persists across Tabs AND Related Products till the last */}
      <div className="pdp-sticky-tabs-container">
        {/* Full-width Sticky Tabs Bar (Persists till the last of the page) */}
        <div className="pdp-tabs-sticky-bar-wrapper">
          <div className="container">
            <div className="pdp-tab-headers-bar">
              <div className="pdp-tabs-nav-group">
                <button
                  type="button"
                  className={`pdp-tab-nav-btn ${activeTab === 'details' ? 'active' : ''}`}
                  onClick={() => handleTabClick('details')}
                >
                  Details
                </button>
                <button
                  type="button"
                  className={`pdp-tab-nav-btn ${activeTab === 'review' ? 'active' : ''}`}
                  onClick={() => handleTabClick('review')}
                >
                  Review({reviewsCount})
                </button>
                <button
                  type="button"
                  className={`pdp-tab-nav-btn ${activeTab === 'payment' ? 'active' : ''}`}
                  onClick={() => handleTabClick('payment')}
                >
                  Payment/Delivery
                </button>
                <button
                  type="button"
                  className={`pdp-tab-nav-btn ${activeTab === 'return' ? 'active' : ''}`}
                  onClick={() => handleTabClick('return')}
                >
                  Return/Exchange
                </button>
              </div>

              {/* Quick Menu Toggle on Corner of Details Bar (matches Header Corner) */}
              <div className="pdp-tabs-quick-corner" ref={pdpQuickMenuRef}>
                <button
                  type="button"
                  className={`quick-menu-corner-pill ${isPdpQuickMenuOpen ? 'active' : ''}`}
                  onClick={() => setIsPdpQuickMenuOpen(!isPdpQuickMenuOpen)}
                  aria-expanded={isPdpQuickMenuOpen}
                  aria-label="Quick Menu"
                  title="Quick Access Services"
                >
                  <span className="quick-menu-pulse-badge" aria-hidden="true">
                    <span className="pulse-ping"></span>
                    <span className="pulse-dot"></span>
                  </span>
                  <span className="quick-menu-pill-text">Quick Menu</span>
                  <MenuToggleIcon isOpen={isPdpQuickMenuOpen} size={18} />
                </button>

                {/* Quick Menu Dropdown Box */}
                {isPdpQuickMenuOpen && (
                  <div className="quick-menu-corner-dropdown animate-fade">
                    <button
                      type="button"
                      className="quick-menu-corner-item"
                      onClick={() => {
                        setIsPdpQuickMenuOpen(false);
                        if (onNavigateOrders) onNavigateOrders();
                        else window.dispatchEvent(new CustomEvent('atomy:open-orders'));
                      }}
                    >
                      <img
                        src="/images/floating/order_delivery.svg"
                        alt="Order / Delivery"
                        className="quick-menu-corner-icon"
                      />
                      <span>Order / Delivery</span>
                    </button>

                    <button
                      type="button"
                      className="quick-menu-corner-item"
                      onClick={() => {
                        setIsPdpQuickMenuOpen(false);
                        if (onOpenQuickOrder) onOpenQuickOrder();
                        else window.dispatchEvent(new CustomEvent('atomy:open-quick-order'));
                      }}
                    >
                      <img
                        src="/images/floating/quick_order.svg"
                        alt="Quick Order"
                        className="quick-menu-corner-icon"
                      />
                      <span>Quick Order</span>
                    </button>

                    {/* Favorites Page Link */}
                    <button
                      type="button"
                      className="quick-menu-corner-item"
                      onClick={() => {
                        setIsPdpQuickMenuOpen(false);
                        onNavigateFavorites && onNavigateFavorites();
                      }}
                    >
                      <Heart
                        size={20}
                        className="quick-menu-corner-lucide"
                        style={{ color: favorites.length > 0 ? '#e53935' : '#64748b', fill: favorites.length > 0 ? '#e53935' : 'none' }}
                      />
                      <span>Favorites {favorites.length > 0 ? `(${favorites.length})` : ''}</span>
                    </button>

                    <button
                      type="button"
                      className="quick-menu-corner-item"
                      onClick={() => {
                        setIsPdpQuickMenuOpen(false);
                        if (onNavigateContact) onNavigateContact();
                        else window.dispatchEvent(new CustomEvent('atomy:open-contact'));
                      }}
                    >
                      <img
                        src="/images/floating/find_centre.svg"
                        alt="Find Centre"
                        className="quick-menu-corner-icon"
                      />
                      <span>Contact Us / Find Centre</span>
                    </button>

                    <button
                      type="button"
                      className="quick-menu-corner-item"
                      onClick={() => {
                        setIsPdpQuickMenuOpen(false);
                        if (onOpenRecentlyViewed) onOpenRecentlyViewed();
                        else window.dispatchEvent(new CustomEvent('atomy:open-recent'));
                      }}
                    >
                      <Clock size={20} className="quick-menu-corner-lucide" />
                      <span>Recently Viewed Products</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 3. 4-Tab Information Section (Exact match to User Screenshots) */}
        <section className="pdp-tabs-section" ref={tabsSectionRef}>
          <div className="container">
            {/* 3/4 + 1/4 Grid Layout (matches User Screenshots) */}
            <div className="pdp-details-layout-grid">
            {/* Left Column (approx 3/4): Main Tabbed Information & Details */}
            <div className="pdp-details-main-col">
              <div className="pdp-tab-content-panel">

            {/* TAB 1: DETAILS (Exact match to Screenshot 2 & 3) */}
            {activeTab === 'details' && (
              <div className="tab-pane animate-fade">
                {/* Accordion Heading: Product information (matches Screenshot 2 & 3) */}
                <div
                  className="pdp-accordion-header"
                  onClick={() => setIsProductInfoOpen(!isProductInfoOpen)}
                >
                  <h3 className="accordion-title">Product information</h3>
                  <button type="button" className="accordion-toggle-btn" aria-label="Toggle details">
                    {isProductInfoOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                  </button>
                </div>

                {/* Collapsible Content: Official Unified Specifications & Information Table */}
                {isProductInfoOpen && (
                  <div className="pdp-product-info-table-container">
                    <table className="pdp-official-specs-table">
                      <tbody>
                        {isGenericNameFirst && (
                          <tr>
                            <th>Generic Name</th>
                            <td>{config.specs?.genericName || getGenericName(product)}</td>
                          </tr>
                        )}
                        {config.specs?.brandExportedBy && (
                          <tr>
                            <th>Brand Exported By</th>
                            <td style={{ whiteSpace: 'pre-line' }}>{config.specs.brandExportedBy}</td>
                          </tr>
                        )}
                        {config.specs?.manufacturer && (
                          <tr>
                            <th>Manufacturer Name and address</th>
                            <td style={{ whiteSpace: 'pre-line' }}>{config.specs.manufacturer}</td>
                          </tr>
                        )}
                        {config.specs?.importedMarketedBy && (
                          <tr>
                            <th>Imported and Marketed by</th>
                            <td style={{ whiteSpace: 'pre-line' }}>{config.specs.importedMarketedBy}</td>
                          </tr>
                        )}
                        <tr>
                          <th>Country of origin</th>
                          <td>{config.specs?.countryOfOrigin || "Republic of Korea"}</td>
                        </tr>
                        {!isGenericNameFirst && (
                          <tr>
                            <th>Generic Name</th>
                            <td>{config.specs?.genericName || getGenericName(product)}</td>
                          </tr>
                        )}
                        {config.specs?.directions && (
                          <tr>
                            <th>Directions</th>
                            <td>{config.specs.directions}</td>
                          </tr>
                        )}
                        {config.specs?.netVolume && (
                          <tr>
                            <th>Net Volume / Quantity</th>
                            <td>{config.specs.netVolume}</td>
                          </tr>
                        )}
                        {config.specs?.productType && (
                          <tr>
                            <th>Product Type</th>
                            <td>{config.specs.productType}</td>
                          </tr>
                        )}
                        {config.specs?.storage && (
                          <tr>
                            <th>Storage Advice</th>
                            <td>{config.specs.storage}</td>
                          </tr>
                        )}
                        {config.specs?.cautions && (
                          <tr>
                            <th>Caution</th>
                            <td>
                              <div className="specs-caution-list">
                                {Array.isArray(config.specs.cautions) ? (
                                  config.specs.cautions.map((caution, idx) => (
                                    <div key={idx} className="spec-caution-item">
                                      {caution.startsWith('-') ? caution : `- ${caution}`}
                                    </div>
                                  ))
                                ) : (
                                  <div className="spec-caution-item">{config.specs.cautions}</div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                        {config.specs?.expiration && (
                          <tr>
                            <th>Expiration</th>
                            <td>{config.specs.expiration}</td>
                          </tr>
                        )}
                        {config.specs?.licenseNumber && (
                          <tr>
                            <th>{config.specs?.licenseLabel || (config.specs?.licenseNumber?.startsWith('FSSAI') ? 'FSSAI Lic. No.' : 'License / Reg. No.')}</th>
                            <td>{config.specs.licenseNumber}</td>
                          </tr>
                        )}
                        {config.specs?.ingredients && (
                          <tr>
                            <th>Ingredients</th>
                            <td style={{ fontSize: '13px', lineHeight: '1.6', color: '#475569' }}>
                              {config.specs.ingredients}
                            </td>
                          </tr>
                        )}
                        {config.specs?.contact && (
                          <tr className="pdp-specs-contact-row">
                            <th>For feedback or complaints, Contact us at</th>
                            <td style={{ whiteSpace: 'pre-line' }}>
                              {config.specs.contact}
                            </td>
                          </tr>
                        )}
                        {videoInfo && (
                          <tr className="pdp-specs-video-row">
                            <th>Video link :</th>
                            <td>
                              <div className="pdp-video-info-cell">
                                <a
                                  href={videoInfo.youtubeUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="pdp-video-link-anchor"
                                  title={videoInfo.videoTitle}
                                >
                                  <svg className="pdp-yt-icon" viewBox="0 0 24 24" width="20" height="20" fill="#FF0000" style={{ verticalAlign: 'middle', marginRight: '6px', flexShrink: 0 }}>
                                    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                                  </svg>
                                  <span className="pdp-video-link-url">{videoInfo.youtubeUrl}</span>
                                  {videoInfo.videoTitle && (
                                    <span className="pdp-video-link-title"> ({videoInfo.videoTitle})</span>
                                  )}
                                  <span className="pdp-video-link-arrow"> ↗</span>
                                </a>
                              </div>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>

                    {/* EXPANDED OFFICIAL ATOMY PRODUCT BROCHURE */}
                    {isExpandedDetails && (
                      <div className="pdp-expanded-presentation animate-fade">
                        {officialData?.goodsDescHtml ? (
                          <div
                            className="pdp-official-html-brochure"
                            dangerouslySetInnerHTML={{ __html: officialData.goodsDescHtml }}
                          />
                        ) : (
                          officialData?.brochureImages && officialData.brochureImages.length > 0 && (
                            <div className="pdp-official-brochure-container">
                              <div className="pdp-brochure-images-stack">
                                {officialData.brochureImages
                                  .filter((imgUrl) => {
                                    const lower = (imgUrl || '').toLowerCase();
                                    if (lower.endsWith('.mp4') || lower.endsWith('.webm')) return false;
                                    if (/_000[123]\.gif/i.test(lower)) return false;
                                    if (lower.includes('detail_d00217_0001.png')) return false;
                                    if (lower.includes('detail_d01513_0001.jpg')) return false;
                                    if (lower.includes('detail_d04086_0001.jpg')) return false;
                                    return true;
                                  })
                                  .map((imgUrl, idx) => (
                                    <img
                                      key={idx}
                                      src={imgUrl}
                                      alt={`${product.name} official detail page ${idx + 1}`}
                                      className="pdp-official-brochure-img"
                                      loading="lazy"
                                      onError={(e) => {
                                        e.currentTarget.style.display = 'none';
                                      }}
                                    />
                                  ))}
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    )}

                    {/* Official Expand / Fold Product Details Button at the very bottom under full information */}
                    <div className="pdp-expand-toggle-wrapper">
                      <button
                        type="button"
                        className="pdp-expand-details-btn"
                        onClick={() => setIsExpandedDetails(!isExpandedDetails)}
                      >
                        <em>{isExpandedDetails ? 'Fold product details ∧' : 'Expand product details ∨'}</em>
                      </button>
                    </div>

                  </div>
                )}
              </div>
            )}

            {/* TAB 2: REVIEW */}
            {activeTab === 'review' && (
              <div className="tab-pane animate-fade">
                {productReviews.length > 0 ? (
                  <>
                    <div className="reviews-summary-header">
                      <div className="rating-overview">
                        <div className="overall-score">{ratingValue}</div>
                        <div className="stars-row">
                          {[...Array(5)].map((_, i) => (
                            <Star
                              key={i}
                              size={18}
                              fill={i < Math.round(Number(ratingValue) || 0) ? "#f59e0b" : "none"}
                              color="#f59e0b"
                              stroke="#f59e0b"
                            />
                          ))}
                        </div>
                        <div className="total-ratings-text">Based on {productReviews.length} Verified Customer Reviews</div>
                      </div>

                      <div className="ratings-bars-list">
                        {starDistribution.map(({ star, percent }) => (
                          <div key={star} className="bar-row">
                            <span>{star} Star</span>
                            <div className="bar-track">
                              <div className="bar-fill" style={{ width: `${percent}%` }}></div>
                            </div>
                            <span>{percent}%</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="customer-reviews-stream">
                      {productReviews.map((rev, idx) => (
                        <div key={rev.id || idx} className="single-review-card">
                          <div className="review-top-row">
                            <span className="reviewer-name">{rev.customerName || rev.author || rev.reviewerName || 'Verified Customer'}</span>
                            <span className="verified-badge"><CheckCircle2 size={13} /> Verified Customer</span>
                            <span className="review-date">{rev.formattedDate || rev.date || 'Recent'}</span>
                          </div>
                          {rev.title && (
                            <div className="review-headline-title">{rev.title}</div>
                          )}
                          <div className="review-stars">
                            {[...Array(5)].map((_, i) => (
                              <Star
                                key={i}
                                size={14}
                                fill={i < (Number(rev.rating) || 5) ? "#f59e0b" : "none"}
                                color="#f59e0b"
                                stroke="#f59e0b"
                              />
                            ))}
                          </div>
                          <p className="review-body">{rev.comment || rev.reviewBody || rev.text}</p>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="empty-reviews-state">
                    <div className="empty-reviews-icon-circle">
                      <MessageSquare size={34} color="#94A3B8" />
                    </div>
                    <h3 className="empty-reviews-title">No Reviews Yet</h3>
                    <p className="empty-reviews-desc">
                      There are currently no reviews for this product. Be the first verified customer to share your experience!
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: PAYMENT / DELIVERY (Exact match to original site in.atomy.com) */}
            {activeTab === 'payment' && (
              <div className="tab-pane animate-fade atomy-original-policy-pane">
                <div className="atomy-original-block">
                  <div className="atomy-original-header-row">
                    <h4 className="atomy-original-title">Delivery Period</h4>
                    <a
                      href="https://in.atomy.com/support/faq"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="atomy-original-faq-link"
                    >
                      View FAQ
                    </a>
                  </div>
                  <ul className="atomy-original-list">
                    <li>- Depending on the destination, Delivery may take 0-2 working days* after receiving payment.</li>
                    <li>- Delivery time may vary depending on the location and circumstance.</li>
                    <li>- Weekends and public holidays are exempt from the Delivery period.</li>
                  </ul>
                  <p className="atomy-original-subnote">
                    * Due to unexpected weather, incorrect Pincode, Force Mejeure etc. deliveries may get delayed.
                  </p>
                </div>

                <div className="atomy-original-block">
                  <h4 className="atomy-original-title">Delivery Coverage</h4>
                  <ul className="atomy-original-list">
                    <li>- To know available Pin Code for delivery, Please contact to Customer Care at 0124 695 9000 or write to atomy_in@atomypark.com</li>
                    <li>- No PO box address allowed</li>
                  </ul>
                </div>

                <div className="atomy-original-block">
                  <h4 className="atomy-original-title">Delivery Fee</h4>
                  <div className="atomy-original-table-container">
                    <table className="atomy-original-charges-table">
                      <thead>
                        <tr>
                          <th colSpan="4" className="charges-table-main-title">
                            Delivery Charges (in INR) Within India
                          </th>
                        </tr>
                        <tr className="charges-table-col-header">
                          <th>Destination/Region</th>
                          <th>Zone Code</th>
                          <th>≤ 500 g</th>
                          <th>Every Additional 500 g</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>Intra-city</td>
                          <td>A</td>
                          <td>40</td>
                          <td>28</td>
                        </tr>
                        <tr>
                          <td>Intra-Region</td>
                          <td>B</td>
                          <td>46</td>
                          <td>40</td>
                        </tr>
                        <tr>
                          <td>Metro</td>
                          <td>C</td>
                          <td>48</td>
                          <td>44</td>
                        </tr>
                        <tr>
                          <td>Rest of India</td>
                          <td>D</td>
                          <td>69</td>
                          <td>52</td>
                        </tr>
                        <tr>
                          <td>J&amp;K</td>
                          <td>E</td>
                          <td>75</td>
                          <td>58</td>
                        </tr>
                        <tr>
                          <td>North East</td>
                          <td>F</td>
                          <td>75</td>
                          <td>58</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <div className="atomy-original-notes-block" style={{ marginTop: '12px' }}>
                    <p className="atomy-original-subnote">* Free delivery for orders above ₹ 4,500</p>
                    <p className="atomy-original-subnote">* Delivery charges mentioned above excludes GST, additional 18% GST applicable.</p>
                  </div>
                </div>

                {/* Change Delivery Address */}
                <div className="atomy-original-block">
                  <h4 className="atomy-original-title">Change Delivery Address</h4>

                  <div className="atomy-original-sub-section">
                    <h5 className="atomy-original-subtitle">Express Delivery</h5>
                    <p className="atomy-original-p">No changes in address allowed for Express Delivery</p>
                  </div>

                  <div className="atomy-original-sub-section" style={{ marginTop: '14px' }}>
                    <h5 className="atomy-original-subtitle">Normal Delivery</h5>
                    <p className="atomy-original-p">
                      - Changes in Delivery address # shall only possible till cancellation period timelines, after that changes in Delivery address not possible.
                    </p>
                    <p className="atomy-original-p">
                      # Changes in Delivery address possible if there is no Shipping State change
                    </p>
                    <p className="atomy-original-p">
                      For Delivery address change contact to Customer Support Centre (Between 09:00 to 17:30 till the next working day)
                    </p>
                  </div>
                </div>

                {/* Delivery Type */}
                <div className="atomy-original-block">
                  <h4 className="atomy-original-title">Delivery Type</h4>

                  <div className="atomy-original-sub-section">
                    <h5 className="atomy-original-subtitle">Express Delivery *</h5>
                    <p className="atomy-original-p">
                      a) Orders placed between 00:00 am till 15:00 pm shall be processed on the same day except Sunday and National Holidays
                    </p>
                    <p className="atomy-original-p">
                      b) Orders placed between 15:01 pm till 23:59 pm shall be processed on the next working day.
                    </p>
                    <p className="atomy-original-p">
                      - Timelines mentioned above are indicative and may change depending on number of orders, availability of products, Delivery partners Pin-code serviceability
                    </p>
                  </div>

                  <div className="atomy-original-sub-section" style={{ marginTop: '14px' }}>
                    <h5 className="atomy-original-subtitle">Normal Delivery:-</h5>
                    <p className="atomy-original-p">
                      a) Shipment dispatch shall be done on next working day after Cancellation timelines defined under Order Cancellation section
                    </p>
                  </div>
                </div>

                {/* Accordions: Education Centre Delivery & Self Pick Up */}
                <div className="atomy-original-accordions-container">
                  <div className="atomy-original-accordion-item">
                    <button
                      type="button"
                      className="atomy-original-accordion-btn"
                      onClick={() => setIsEducationCentreOpen(!isEducationCentreOpen)}
                    >
                      <span>Education Centre Delivery</span>
                      {isEducationCentreOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </button>
                    {isEducationCentreOpen && (
                      <div className="atomy-original-accordion-body animate-fade">
                        <p className="atomy-original-p">
                          - Free delivery for orders delivered to the designated affiliated Education Centre regardless of the purchase amount.
                        </p>
                        <p className="atomy-original-p">
                          - Members can collect their orders from the Education Centre during its operational working hours.
                        </p>
                        <p className="atomy-original-p">
                          - Please present your registered Member ID / Order Number and valid government-issued photo ID upon collection.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="atomy-original-accordion-item">
                    <button
                      type="button"
                      className="atomy-original-accordion-btn"
                      onClick={() => setIsSelfPickUpOpen(!isSelfPickUpOpen)}
                    >
                      <span>Self Pick Up</span>
                      {isSelfPickUpOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </button>
                    {isSelfPickUpOpen && (
                      <div className="atomy-original-accordion-body animate-fade">
                        <p className="atomy-original-p">
                          - Self pick up option is available at designated Atomy India Main Hub / Distribution Centers.
                        </p>
                        <p className="atomy-original-p">
                          - Operational hours: Monday to Friday (10:00 AM to 5:00 PM), excluding Sunday & National Holidays.
                        </p>
                        <p className="atomy-original-p">
                          - Please bring your photo ID and order invoice / confirmation receipt for verification upon pickup.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: RETURN / EXCHANGE (Exact match to original site in.atomy.com) */}
            {activeTab === 'return' && (
              <div className="tab-pane animate-fade atomy-original-policy-pane">
                <div className="atomy-original-block">
                  <h4 className="atomy-original-title">Return / Exchange</h4>
                  <ul className="atomy-original-list">
                    <li>
                      - For Return/Exchange, Please visit{' '}
                      <a
                        href="https://in.atomy.com/common/footerTermsInfo?isHtml=Y&tabIndex=2&subTabIndex=4"
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: '#08267e', textDecoration: 'underline' }}
                      >
                        here
                      </a>.
                    </li>
                  </ul>
                </div>
              </div>
            )}

          </div>
        </div>

        {/* Right Column (approx 1/4): Floating Sticky Purchase Card (matches User Screenshots 1 & 2) */}
        <div className={`pdp-details-sticky-col ${showFloatingCard ? 'visible' : ''}`}>
              <div className="pdp-floating-purchase-card">
                <div className="pdp-qty-section-title">Qty</div>

                {/* Light Gray Container Box (Exact Match to User Reference Screenshot) */}
                <div className="pdp-qty-gray-box">
                  <div className="pdp-qty-item-name">{product.name}</div>
                  <div className="pdp-qty-stepper-price-row">
                    {/* Stepper with - and + */}
                    <div className="pdp-official-stepper">
                      <button
                        type="button"
                        className="stepper-btn-minus"
                        onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                        disabled={qty <= 1 || isOutOfDelivery}
                        style={(qty <= 1 || isOutOfDelivery) ? { opacity: 0.4, cursor: 'not-allowed' } : {}}
                        aria-label="Decrease quantity"
                      >
                        −
                      </button>
                      <span className="stepper-val-box" style={isOutOfDelivery ? { color: '#ef4444' } : {}}>
                        {isOutOfDelivery ? 0 : qty}
                      </span>
                      <button
                        type="button"
                        className="stepper-btn-plus"
                        onClick={() => {
                          if (isOutOfDelivery) return;
                          if (qty >= maxStock) {
                            alert(`Maximum orderable quantity reached (${maxStock} units). 1 unit must always remain in stock.`);
                            return;
                          }
                          setQty((prev) => Math.min(maxStock, prev + 1));
                        }}
                        disabled={qty >= maxStock || isOutOfDelivery}
                        style={(qty >= maxStock || isOutOfDelivery) ? { opacity: 0.4, cursor: 'not-allowed' } : {}}
                        aria-label="Increase quantity"
                        title={isOutOfDelivery ? "Out of Stock (less than 2 in stock)" : (qty >= maxStock ? `Max limit reached (${maxStock} units)` : "Increase quantity")}
                      >
                        +
                      </button>
                    </div>

                    {/* Price & PV stack on right (scales with quantity) */}
                    <div className="pdp-qty-price-pv-stack">
                      <div className="pdp-qty-box-price">
                        <span className="pdp-rupee-sign">₹</span>
                        {totalPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </div>
                      {totalPv > 0 && (
                        <div className="pdp-qty-box-pv">
                          {totalPv.toLocaleString('en-IN')} PV
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Total Product Price Summary Row */}
                <div className="pdp-total-price-summary-row">
                  <div className="pdp-total-label-stacked">
                    <span>Total Product</span>
                    <span>Price</span>
                  </div>
                  <div className="pdp-total-amount-box">
                    <span className="units-count">{qty} Unit(s)</span>
                    <span className="pdp-units-divider">|</span>
                    <span className="bold-total-price">
                      <span className="pdp-rupee-sign-lg">₹</span>
                      {totalPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

                {/* Total PV Summary Row */}
                <div className="pdp-total-pv-summary-row">
                  <span className="total-label">Total PV</span>
                  <div className="total-pv-box">
                    {totalPv.toLocaleString('en-IN')} PV
                  </div>
                </div>

                {/* Action Buttons: Add to Cart and Buy Now in the same row */}
                <div className="pdp-floating-action-buttons">
                  <button
                    type="button"
                    className={`pdp-cart-btn ${isInCart ? 'already-in-cart' : ''}`}
                    disabled={isOutOfDelivery}
                    style={
                      isOutOfDelivery
                        ? { background: '#cbd5e1', cursor: 'not-allowed', color: '#64748b' }
                        : (isInCart ? { background: '#08267e', borderColor: '#08267e', color: '#ffffff' } : {})
                    }
                    onClick={() => {
                      if (isOutOfDelivery) return;
                      onAddToCart && onAddToCart(product, effectiveQty);
                    }}
                  >
                    <ShoppingCart size={18} />
                    <span>{isOutOfDelivery ? 'Unavailable' : (isInCart ? 'Already in Cart' : 'Add to Cart')}</span>
                  </button>

                  <button
                    type="button"
                    className="pdp-buy-now-btn"
                    disabled={isOutOfDelivery}
                    style={isOutOfDelivery ? { background: '#94a3b8', cursor: 'not-allowed' } : {}}
                    onClick={() => {
                      if (isOutOfDelivery) return;
                      onBuyNow && onBuyNow(product, effectiveQty);
                    }}
                  >
                    {isOutOfDelivery ? 'Unavailable' : 'Buy Now'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Related Products Section (Exact Match to User Screenshot 4) */}
      {relatedProducts && relatedProducts.length > 0 && (
        <section className="pdp-related-section">
          <div className="container">
            <div className="related-header">
              <h3 className="related-main-title">Related Products</h3>
              <p className="related-sub-title">The following products are our recommendations.</p>
            </div>

            <div className="related-carousel-container">
              {/* Circular Left / Right Navigation Buttons */}
              <button
                type="button"
                className="related-arrow-btn left"
                onClick={() => scrollRelated('left')}
                aria-label="Previous recommendations"
              >
                <ChevronLeft size={22} />
              </button>

              <div className="related-cards-track" ref={relatedSliderRef}>
                {relatedProducts.map((item) => {
                  const itemPricing = calculateProductPricing(item, isMember);
                  return (
                    <div key={item.id} className="related-product-card">
                      {/* Square Image Box with Quick Cart in bottom right */}
                      <div className="related-img-box">
                        <img
                          src={item.image}
                          alt={item.name}
                          className="related-card-img"
                          onClick={() => onProductClick && onProductClick(item)}
                        />
                        <button
                          type="button"
                          className="related-quick-cart-btn"
                          onClick={() => {
                            onAddToCart && onAddToCart(item, 1);
                            showToast(`Added ${item.name} to cart!`);
                          }}
                          title="Add to Cart"
                          aria-label={`Add ${item.name} to cart`}
                        >
                          <ShoppingCart size={16} />
                        </button>
                      </div>

                      {/* Product Name, Price, Distributor Note, and Likes */}
                      <div className="related-info-box">
                        <h4
                          className="related-item-title"
                          title={item.name}
                          onClick={() => onProductClick && onProductClick(item)}
                        >
                          {item.name}
                        </h4>

                        <div className="related-item-price">
                          ₹ {itemPricing.activePrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          {isMember && <span style={{ fontSize: '11px', color: '#059669', marginLeft: '6px', fontWeight: '700' }}>DP</span>}
                        </div>

                        <p className="product-pv-note">
                          {(itemPricing.pv || item.pv || 4000).toLocaleString('en-IN')} PV
                        </p>

                        {(() => {
                          const isItemLiked = (favorites || []).some(f => String(f.id) === String(item.id));
                          return (
                            <div
                              className="related-likes-line"
                              style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleFavorite && onToggleFavorite(item);
                              }}
                              title={isItemLiked ? "Remove from wishlist" : "Add to wishlist"}
                            >
                              <Heart size={13} color={isItemLiked ? "#e53935" : "#64748b"} fill={isItemLiked ? "#e53935" : "none"} />
                              <span>{isItemLiked ? 'Wishlisted' : 'Wishlist'}</span>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                className="related-arrow-btn right"
                onClick={() => scrollRelated('right')}
                aria-label="Next recommendations"
              >
                <ChevronRight size={22} />
              </button>
            </div>
          </div>
        </section>
      )}
      </div>

      {/* View Product Img Section / Modal (matches User Screenshot 2) */}
      {isImgModalOpen && (
        <div
          className="pdp-img-modal-overlay"
          onClick={() => {
            setIsImgModalOpen(false);
            setIsZoomed(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-label="View Product Image"
        >
          <div
            className="pdp-img-modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Close X Button */}
            <button
              type="button"
              className="pdp-modal-close-btn"
              onClick={() => {
                setIsImgModalOpen(false);
                setIsZoomed(false);
              }}
              title="Close image viewer (Esc)"
              aria-label="Close"
            >
              <X size={26} strokeWidth={1.5} />
            </button>

            {/* Main Image Stage with Side Arrows and Zoom */}
            <div className="pdp-modal-stage">
              {currentImgIdx > 0 && (
                <button
                  type="button"
                  className="pdp-modal-nav-btn prev"
                  onClick={handleModalPrev}
                  aria-label="Previous image"
                  title="Previous image"
                >
                  <ChevronLeft size={28} strokeWidth={1.5} />
                </button>
              )}

              <div
                className={`pdp-modal-img-viewport ${isZoomed ? 'zoomed' : ''}`}
                onClick={() => setIsZoomed(!isZoomed)}
                title={isZoomed ? "Click to zoom out" : "Click to zoom in"}
              >
                <img
                  src={galleryImages[currentImgIdx] || product.image}
                  alt={product.name}
                  className="pdp-modal-img"
                />
              </div>

              {currentImgIdx < galleryImages.length - 1 && (
                <button
                  type="button"
                  className="pdp-modal-nav-btn next"
                  onClick={handleModalNext}
                  aria-label="Next image"
                  title="Next image"
                >
                  <ChevronRight size={28} strokeWidth={1.5} />
                </button>
              )}

              {/* Magnifier / Zoom button at bottom-right corner */}
              <button
                type="button"
                className="pdp-modal-zoom-btn"
                onClick={() => setIsZoomed(!isZoomed)}
                title={isZoomed ? "Zoom Out" : "Zoom In"}
                aria-label="Toggle zoom"
              >
                {isZoomed ? (
                  <ZoomOut size={24} strokeWidth={1.5} />
                ) : (
                  <ZoomIn size={24} strokeWidth={1.5} />
                )}
              </button>
            </div>

            {/* Thumbnails row at bottom of modal (Active has black border matching Image 2) */}
            <div className="pdp-modal-thumbs-row">
              {galleryImages.map((thumb, idx) => (
                <div
                  key={idx}
                  className={`pdp-modal-thumb-box ${currentImgIdx === idx ? 'active' : ''}`}
                  onClick={() => {
                    setCurrentImgIdx(idx);
                    setIsZoomed(false);
                  }}
                  title={`View angle ${idx + 1}`}
                >
                  <img src={thumb} alt={`View angle ${idx + 1}`} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Floating Professional Toast Notification */}
      {toast && (
        <div className="toast-notification-card toast-type-success" role="status">
          <div className="toast-card-left">
            <div className="toast-icon-badge toast-badge-success">
              <CheckCircle2 size={18} strokeWidth={2.5} />
            </div>
            <div className="toast-card-body">
              <span className="toast-card-title">Success</span>
              <p className="toast-card-message">{toast}</p>
            </div>
          </div>
          <button
            type="button"
            className="toast-card-close-btn"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
          >
            <X size={15} strokeWidth={2.4} />
          </button>
          <div className="toast-card-progress-bar"></div>
        </div>
      )}
    </div>
  );
}
