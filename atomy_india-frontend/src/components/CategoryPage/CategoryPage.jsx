import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ShoppingCart, Heart, ArrowLeft, X, Sparkles, ArrowRight, Check, Lock } from 'lucide-react';
import { CATEGORIES, CATEGORY_CONFIGS, ALL_CATALOG_PRODUCTS, GST_BADGE_IMAGE } from '../../data/mockData';
import { getCategoryBanners } from '../../services/bannerService';
import { onCatalogUpdate } from '../../services/catalogSyncService';
import { getProductStats, isProductFavorited } from '../../services/productStatsService';
import { CarouselPauseIcon, CarouselPlayIcon, CarouselLayersIcon } from '../common/CarouselControlsIcons';
import ProductPriceDisplay from '../ProductSections/ProductPriceDisplay';
import ProductCornerRibbon, { getProductRibbonInfo } from '../ProductSections/ProductCornerRibbon';
import '../HeroSlider/HeroSlider.css';
import './CategoryPage.css';

const FALLBACK_PRODUCT_IMAGE = "https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg";
const SVG_FALLBACK_IMAGE = "data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300' viewBox='0 0 300 300'%3E%3Crect width='300' height='300' fill='%23f5f6f8'/%3E%3Cpath d='M100 180 L130 140 L160 170 L200 120 L230 180 Z' fill='%23d0d5dd'/%3E%3Ccircle cx='125' cy='120' r='15' fill='%23d0d5dd'/%3E%3Ctext x='50%25' y='75%25' dominant-baseline='middle' text-anchor='middle' font-family='sans-serif' font-size='13' fill='%23888888'%3EAtomy Product%3C/text%3E%3C/svg%3E";

const renderDietaryIndicator = (product) => {
  if (product.isVeg) {
    return (
      <span className="cate-flag-veg" title="Vegetarian" aria-label="Vegetarian">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="1" y="1" width="16" height="16" rx="3" fill="#ffffff" stroke="#16a34a" strokeWidth="1.6" />
          <circle cx="9" cy="9" r="4.2" fill="#16a34a" />
        </svg>
      </span>
    );
  }
  if (product.isNonVeg) {
    return (
      <span className="cate-flag-nonveg" title="Non-Vegetarian" aria-label="Non-Vegetarian">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="1" y="1" width="16" height="16" rx="3" fill="#ffffff" stroke="#dc2626" strokeWidth="1.6" />
          <circle cx="9" cy="9" r="4.2" fill="#dc2626" />
        </svg>
      </span>
    );
  }
  return null;
};

export default function CategoryPage({
  categoryId = 'health',
  onSelectCategory,
  onAddToCart,
  onProductClick,
  onNavigateHome,
  onNavigateBack,
  isMember = false,
  favorites = [],
  onToggleFavorite,
  cartItems = [],
  onNavigateMembership
}) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [activeSubcategory, setActiveSubcategory] = useState('All');
  const [sortBy, setSortBy] = useState('POPULAR');
  const [isSortDropdownOpen, setIsSortDropdownOpen] = useState(false);
  const [isBannerPlaying, setIsBannerPlaying] = useState(true);
  const [isViewAllBannersOpen, setIsViewAllBannersOpen] = useState(false);
  const [, setCatalogTick] = useState(0);
  const [, setFavTick] = useState(0);

  useEffect(() => {
    return onCatalogUpdate(() => {
      setCatalogTick(t => t + 1);
    });
  }, []);

  useEffect(() => {
    const handleFavUpdate = () => setFavTick(t => t + 1);
    window.addEventListener('atomy:favorites-updated', handleFavUpdate);
    window.addEventListener('atomy:product-stats-updated', handleFavUpdate);
    return () => {
      window.removeEventListener('atomy:favorites-updated', handleFavUpdate);
      window.removeEventListener('atomy:product-stats-updated', handleFavUpdate);
    };
  }, []);

  const checkIsLiked = (product) => {
    if (!product) return false;
    const pId = String(product.id || product.code || '').toLowerCase().trim();
    const inProp = (favorites || []).some((f) => {
      const fId = String(f.id || f.code || '').toLowerCase().trim();
      return fId && fId === pId;
    });
    return inProp || isProductFavorited(pId);
  };

  // Fallback to health if categoryId not found
  const categoryKey = categoryId ? categoryId.toLowerCase().replace(/[\s-]+/g, '_') : 'health';
  const categoryData = CATEGORY_CONFIGS[categoryKey] || CATEGORY_CONFIGS.health;

  // Guarantee that all_products has all catalog products available
  if (categoryKey === 'all_products' && (!categoryData.allProducts || categoryData.allProducts.length === 0)) {
    categoryData.allProducts = [...ALL_CATALOG_PRODUCTS];
  }

  const [liveCatBanners, setLiveCatBanners] = useState(() => getCategoryBanners(categoryKey));

  useEffect(() => {
    const handleUpdate = () => setLiveCatBanners(getCategoryBanners(categoryKey));
    setLiveCatBanners(getCategoryBanners(categoryKey));
    window.addEventListener('atomy:cat-banners-updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener('atomy:cat-banners-updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, [categoryKey]);

  const banners = liveCatBanners && liveCatBanners.length > 0
    ? liveCatBanners
    : (categoryData.banners && categoryData.banners.length > 0
        ? categoryData.banners
        : (categoryData.banner ? [categoryData.banner] : []));

  const hasMultipleBanners = banners.length > 1;
  const extendedBanners = hasMultipleBanners
    ? [banners[banners.length - 1], ...banners, banners[0]]
    : banners;

  const [bannerTrackIdx, setBannerTrackIdx] = useState(hasMultipleBanners ? 1 : 0);
  const [isBannerTransitionEnabled, setIsBannerTransitionEnabled] = useState(true);

  // Real 0-based index for counter and pagination indicators
  const realBannerIdx = hasMultipleBanners
    ? (bannerTrackIdx === 0
        ? banners.length - 1
        : bannerTrackIdx === banners.length + 1
          ? 0
          : bannerTrackIdx - 1)
    : 0;

  const bestSliderRef = useRef(null);
  const recSliderRef = useRef(null);
  const allProductsSectionRef = useRef(null);
  const topCategoryRef = useRef(null);

  // Reset to 'All' when category changes
  useEffect(() => {
    setActiveSubcategory('All');
  }, [categoryId]);

  // Handle clicking any category item (sub): directs to All () section down below; clicking All returns normal
  const handleSubcategoryClick = (sub) => {
    setActiveSubcategory(sub);

    if (sub === 'All') {
      // Return to normal: smooth scroll back to the top of the category page
      if (topCategoryRef.current) {
        topCategoryRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else {
      // Direct to the All () section down below
      setTimeout(() => {
        if (allProductsSectionRef.current) {
          const navOffset = 120; // Accounts for sticky header & sticky tabs bar
          const elementPosition = allProductsSectionRef.current.getBoundingClientRect().top;
          const offsetPosition = elementPosition + window.pageYOffset - navOffset;
          window.scrollTo({
            top: offsetPosition,
            behavior: 'smooth'
          });
        }
      }, 50);
    }
  };

  // Mouse drag-to-scroll state for Best Product slider
  const [isMouseDown, setIsMouseDown] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeftPos, setScrollLeftPos] = useState(0);

  // Mouse drag-to-scroll state for Recommendation Product slider
  const [isRecMouseDown, setIsRecMouseDown] = useState(false);
  const [recStartX, setRecStartX] = useState(0);
  const [recScrollLeftPos, setRecScrollLeftPos] = useState(0);

  const handleImageError = (e) => {
    if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) {
      e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
    } else {
      e.currentTarget.src = SVG_FALLBACK_IMAGE;
    }
  };

  // Helper to format discount content and authentic prices
  const renderPricing = (product, hidePercentBadge = false) => {
    return <ProductPriceDisplay product={product} isMember={isMember} hidePercentBadge={hidePercentBadge} />;
  };

  // Helper to resolve and render product hashtags (#GST REDUCED, #FREE DELIVERY, etc.)
  const renderProductTags = (product) => {
    if (!product) return null;
    const tagSet = new Set();

    // 1. Existing tags from catalog or backend
    if (Array.isArray(product.tags)) {
      product.tags.forEach(t => {
        if (t) {
          const clean = String(t).trim();
          tagSet.add(clean.startsWith('#') ? clean : `#${clean}`);
        }
      });
    } else if (typeof product.tags === 'string' && product.tags.trim()) {
      product.tags.split(',').forEach(t => {
        const clean = t.trim();
        if (clean) tagSet.add(clean.startsWith('#') ? clean : `#${clean}`);
      });
    }

    const blacklist = new Set([

      'HOME', 'ORALCARE', 'HAIRCARE', 'NEWARRIVAL', 'MAKEUPESSENTIAL', 'BRIGHTENING',

      'SUNPROTECTION', 'DAILYCARE', 'POPULAR', 'NEW LAUNCH', 'BEST SELLER', 'BEAUTY',

      'HEALTH', 'PERSONAL CARE', 'OTHERS', 'FREE DELIVERY', 'FREEDELIVERY'

    ]);

    const tags = Array.from(tagSet).filter(t => {

      const upper = t.toUpperCase().replace(/^#/, '').trim();

      return !blacklist.has(upper) && !upper.includes('FREE DELIVERY');

    });
    const isFreeDeliv = Boolean(product.freeDelivery || product.isFreeDelivery);
    if (tags.length === 0 && !isFreeDeliv) return null;

    return (
      <div className="cate-product-tags-row">
        {isFreeDeliv && (
          <span className="free-delivery-badge" style={{ marginRight: '6px', fontSize: '11px' }}>
            Free Delivery
          </span>
        )}
        {tags.map((tag, tIdx) => {
          const lower = tag.toLowerCase();
          const isGst = lower.includes('gst');
          return (
            <span
              key={tIdx}
              className={`cate-product-tag ${isGst ? 'tag-gst' : ''}`}
            >
              {tag}
            </span>
          );
        })}
      </div>
    );
  };

  // Reset states when category changes
  useEffect(() => {
    setIsBannerTransitionEnabled(false);
    setBannerTrackIdx(hasMultipleBanners ? 1 : 0);
    setActiveSubcategory('All');
    if (bestSliderRef.current) {
      bestSliderRef.current.scrollLeft = 0;
    }
    if (recSliderRef.current) {
      recSliderRef.current.scrollLeft = 0;
    }
    const timer = setTimeout(() => {
      setIsBannerTransitionEnabled(true);
    }, 50);
    return () => clearTimeout(timer);
  }, [categoryKey, hasMultipleBanners]);

  // Seamless clockwise loop on transition end
  const handleBannerTransitionEnd = () => {
    if (!hasMultipleBanners) return;
    if (bannerTrackIdx >= banners.length + 1) {
      setIsBannerTransitionEnabled(false);
      setBannerTrackIdx(1);
      setTimeout(() => {
        setIsBannerTransitionEnabled(true);
      }, 50);
    } else if (bannerTrackIdx <= 0) {
      setIsBannerTransitionEnabled(false);
      setBannerTrackIdx(banners.length);
      setTimeout(() => {
        setIsBannerTransitionEnabled(true);
      }, 50);
    }
  };

  // Auto-advance banner slides every 4.5 seconds in forward / clockwise direction
  useEffect(() => {
    if (!hasMultipleBanners || !isBannerPlaying) return;
    const interval = setInterval(() => {
      setIsBannerTransitionEnabled(true);
      setBannerTrackIdx((prev) => prev + 1);
    }, 4500);
    return () => clearInterval(interval);
  }, [hasMultipleBanners, isBannerPlaying]);

  const handleNextBanner = () => {
    if (!hasMultipleBanners) return;
    setIsBannerTransitionEnabled(true);
    setBannerTrackIdx((prev) => prev + 1);
  };

  const handlePrevBanner = () => {
    if (!hasMultipleBanners) return;
    setIsBannerTransitionEnabled(true);
    setBannerTrackIdx((prev) => prev - 1);
  };

  // Left & Right arrow smooth sliding with continuous loop
  const scrollBestSlider = (direction) => {
    if (!bestSliderRef.current) return;
    const container = bestSliderRef.current;
    const cardStep = 244 * 2; // Scroll 2 cards at a time (card: 228px + gap: 16px)
    const maxScroll = container.scrollWidth - container.clientWidth;

    if (direction === 'right') {
      if (container.scrollLeft >= maxScroll - 20) {
        container.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        container.scrollBy({ left: cardStep, behavior: 'smooth' });
      }
    } else {
      if (container.scrollLeft <= 20) {
        container.scrollTo({ left: maxScroll, behavior: 'smooth' });
      } else {
        container.scrollBy({ left: -cardStep, behavior: 'smooth' });
      }
    }
  };

  // Mouse Drag to Scroll
  const handleMouseDown = (e) => {
    if (!bestSliderRef.current) return;
    setIsMouseDown(true);
    setStartX(e.pageX - bestSliderRef.current.offsetLeft);
    setScrollLeftPos(bestSliderRef.current.scrollLeft);
  };

  const handleMouseLeave = () => {
    setIsMouseDown(false);
  };

  const handleMouseUp = () => {
    setIsMouseDown(false);
  };

  const handleMouseMove = (e) => {
    if (!isMouseDown || !bestSliderRef.current) return;
    const x = e.pageX - bestSliderRef.current.offsetLeft;
    const walk = (x - startX) * 1.2;
    if (Math.abs(walk) > 2) {
      e.preventDefault();
      bestSliderRef.current.scrollLeft = scrollLeftPos - walk;
    }
  };

  // Wheel Horizontal Scroll
  const handleSliderWheel = (e) => {
    if (!bestSliderRef.current) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      bestSliderRef.current.scrollLeft += e.deltaY;
    }
  };

  // Recommendation Slider Left & Right arrow smooth sliding (305px card + 20px gap)
  const scrollRecSlider = (direction) => {
    if (!recSliderRef.current) return;
    const container = recSliderRef.current;
    const cardStep = (305 + 20) * 2; // Scroll 2 cards at a time
    const maxScroll = container.scrollWidth - container.clientWidth;

    if (direction === 'right') {
      if (container.scrollLeft >= maxScroll - 20) {
        container.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        container.scrollBy({ left: cardStep, behavior: 'smooth' });
      }
    } else {
      if (container.scrollLeft <= 20) {
        container.scrollTo({ left: maxScroll, behavior: 'smooth' });
      } else {
        container.scrollBy({ left: -cardStep, behavior: 'smooth' });
      }
    }
  };

  const handleRecMouseDown = (e) => {
    if (!recSliderRef.current) return;
    setIsRecMouseDown(true);
    setRecStartX(e.pageX - recSliderRef.current.offsetLeft);
    setRecScrollLeftPos(recSliderRef.current.scrollLeft);
  };

  const handleRecMouseLeave = () => {
    setIsRecMouseDown(false);
  };

  const handleRecMouseUp = () => {
    setIsRecMouseDown(false);
  };

  const handleRecMouseMove = (e) => {
    if (!isRecMouseDown || !recSliderRef.current) return;
    const x = e.pageX - recSliderRef.current.offsetLeft;
    const walk = (x - recStartX) * 1.2;
    if (Math.abs(walk) > 2) {
      e.preventDefault();
      recSliderRef.current.scrollLeft = recScrollLeftPos - walk;
    }
  };

  const handleRecSliderWheel = (e) => {
    if (!recSliderRef.current) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      recSliderRef.current.scrollLeft += e.deltaY;
    }
  };

  const getSubcategoryCount = (sub) => {
    const allList = (categoryKey === 'all_products' && (!categoryData.allProducts || categoryData.allProducts.length === 0))
      ? ALL_CATALOG_PRODUCTS
      : (categoryData.allProducts || []);
    if (!allList || allList.length === 0) return 0;
    if (sub === 'All') return allList.length;

    const subLower = sub.toLowerCase();
    const subClean = subLower.replace(/[\s_-]+/g, '');
    return allList.filter((p) => {
      const subTopicMatch = p.subTopic && p.subTopic.toLowerCase() === subLower;
      const nameMatch = p.name && p.name.toLowerCase().includes(subLower);
      const tagMatch = p.tags && p.tags.some(t => t.toLowerCase().includes(subLower));
      const catStr = String(p.category || '').toLowerCase().replace(/[\s_-]+/g, '');
      const catMatch = catStr.includes(subClean) || (subClean === 'health' && catStr.includes('hemohim'));
      return subTopicMatch || nameMatch || tagMatch || catMatch;
    }).length;
  };

  // Filter products by subcategory
  const getFilteredProducts = () => {
    let list = (categoryKey === 'all_products' && (!categoryData.allProducts || categoryData.allProducts.length === 0))
      ? [...ALL_CATALOG_PRODUCTS]
      : [...(categoryData.allProducts || [])];

    if (activeSubcategory && activeSubcategory !== 'All') {
      const subLower = activeSubcategory.toLowerCase();
      const subClean = subLower.replace(/[\s_-]+/g, '');
      list = list.filter((p) => {
        const subTopicMatch = p.subTopic && p.subTopic.toLowerCase() === subLower;
        const nameMatch = p.name && p.name.toLowerCase().includes(subLower);
        const tagMatch = p.tags && p.tags.some(t => t.toLowerCase().includes(subLower));
        const catStr = String(p.category || '').toLowerCase().replace(/[\s_-]+/g, '');
        const catMatch = catStr.includes(subClean) || (subClean === 'health' && catStr.includes('hemohim'));
        return subTopicMatch || nameMatch || tagMatch || catMatch;
      });
    }

    if (sortBy === 'PRICE_LOW_HIGH') {
      return list.sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'PRICE_HIGH_LOW') {
      return list.sort((a, b) => b.price - a.price);
    }
    if (sortBy === 'LIKES') {
      const getLikes = (item) => {
        if (typeof item.likes === 'number') return item.likes;
        return parseInt(String(item.likes || '0').replace(/[^0-9]/g, '')) || 0;
      };
      return list.sort((a, b) => getLikes(b) - getLikes(a));
    }
    return list; // POPULAR / default
  };

  const filteredProducts = getFilteredProducts();

  const sortOptions = [
    { label: 'Popular', value: 'POPULAR' },
    { label: 'Review / Likes', value: 'LIKES' },
    { label: 'Price (lowest)', value: 'PRICE_LOW_HIGH' },
    { label: 'Price (highest)', value: 'PRICE_HIGH_LOW' }
  ];

  return (
    <div className="category-landing-page" ref={topCategoryRef}>
      {/* 1. Category Switcher Dropdown Top Bar */}
      <div className="cate-top-bar">
        <div className="cate-top-dropdown-container">
          <button
            type="button"
            className={`cate-top-toggle-btn ${isDropdownOpen ? 'open' : ''}`}
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            aria-expanded={isDropdownOpen}
          >
            <h2>{categoryData.name}</h2>
            <ChevronDown size={22} className="cate-dropdown-arrow" />
          </button>

          {isDropdownOpen && (
            <div className="cate-dropdown-menu">
              <ul>
                {CATEGORIES.map((cat) => {
                  const isSelected = cat.id === categoryData.id;
                  return (
                    <li key={cat.id}>
                      <button
                        type="button"
                        className={`cate-dropdown-item ${isSelected ? 'active' : ''}`}
                        onClick={() => {
                          setIsDropdownOpen(false);
                          onSelectCategory(cat.id);
                        }}
                      >
                        {cat.name}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="container category-container">
        {/* 2. Category Hero Banner (Split Promo Card matching Home HeroSlider) */}
        {banners.length > 0 && (() => {
          const activeBanner = banners[realBannerIdx] || banners[0];
          return (
            <section className="hero-slider-section" style={{ padding: 0, margin: '14px auto 18px' }} aria-label="Category Promotions">
              <div className="hero-card-container">
                <div
                  className="hero-card-ambient-bg"
                  style={{ backgroundImage: `url(${activeBanner.image})` }}
                  aria-hidden="true"
                />
                <div className="hero-card-ambient-overlay" aria-hidden="true" />

                {/* Left Panel */}
                <div className="hero-left-panel">
                  <div key={`${categoryKey}-${realBannerIdx}`} className="hero-left-anim-wrap">
                    <div className="hero-left-badges">
                      <span className="hero-eyebrow-pill">
                        <Sparkles size={11} />
                        <span>{(categoryData.name || categoryKey || 'CATEGORY').toUpperCase()}</span>
                      </span>
                    </div>

                    <h1 className="hero-main-heading">
                      {activeBanner.title || categoryData.name}
                    </h1>
                    <p className="hero-subtext">
                      {activeBanner.subtitle || 'Shop authentic Atomy products with wholesale DP pricing & PV benefits.'}
                    </p>

                    <ul className="hero-left-bullets">
                      <li>
                        <Check size={13} strokeWidth={3} className="hero-check-icon" />
                        <span>Exclusive member privileges &amp; PV rewards</span>
                      </li>
                      <li>
                        <Check size={13} strokeWidth={3} className="hero-check-icon" />
                        <span>Verified Atomy India official products</span>
                      </li>
                    </ul>

                    <div className="hero-cta-row">
                      <button
                        type="button"
                        className="hero-btn-primary"
                        onClick={() => {
                          const el = document.querySelector('.cate-subcategories-bar');
                          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }}
                      >
                        <span>EXPLORE NOW</span>
                        <ArrowRight size={15} strokeWidth={2.5} />
                      </button>

                      <button
                        type="button"
                        className="hero-btn-secondary"
                        onClick={() => onNavigateMembership && onNavigateMembership()}
                      >
                        <span>MEMBERSHIP</span>
                        <Lock size={14} className="hero-lock-icon" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right Panel: Rounded Promo Slider */}
                <div className="hero-right-panel">
                  <div className="hero-promo-carousel-frame">
                    <div
                      className="hero-slider-track"
                      style={{
                        transform: `translateX(-${bannerTrackIdx * 100}%)`,
                        transition: isBannerTransitionEnabled
                          ? 'transform 0.65s cubic-bezier(0.25, 1, 0.4, 1)'
                          : 'none'
                      }}
                      onTransitionEnd={handleBannerTransitionEnd}
                    >
                      {extendedBanners.map((bn, eIdx) => {
                        const itemRealIdx = hasMultipleBanners
                          ? (eIdx === 0
                              ? banners.length - 1
                              : eIdx === banners.length + 1
                                ? 0
                                : eIdx - 1)
                          : 0;
                        const isActive = itemRealIdx === realBannerIdx;
                        return (
                          <div
                            key={eIdx}
                            className={`hero-slide hero-slide-full-img has-mobile-split ${isActive ? 'active' : ''}`}
                            style={{ backgroundColor: '#f1f5f9' }}
                          >
                            <img
                              src={bn.image}
                              alt={bn.title}
                              className="promo-card-full-img is-fit-cover is-object-right hide-on-mobile-split"
                              onError={handleImageError}
                            />
                            <div className="mobile-split-card-inner">
                              <div className="mobile-slide-text-overlay" style={{ color: '#0f172a' }}>
                                {bn.subtitle && <span className="mobile-slide-sub">{bn.subtitle}</span>}
                                <h3 className="mobile-slide-tit">{bn.title}</h3>
                                <span className="mobile-slide-cta">Explore →</span>
                              </div>
                              <div className="mobile-slide-product-thumb">
                                <img
                                  src={bn.image}
                                  alt={bn.title}
                                  className="mobile-thumb-banner"
                                  onError={handleImageError}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {banners.length > 1 && (
                      <>
                        <button className="slider-arrow prev" onClick={handlePrevBanner} aria-label="Previous Slide">
                          <ChevronLeft size={18} />
                        </button>
                        <button className="slider-arrow next" onClick={handleNextBanner} aria-label="Next Slide">
                          <ChevronRight size={18} />
                        </button>
                      </>
                    )}
                  </div>

                  {banners.length > 1 && (
                    <div className="hero-carousel-bottom-bar">
                      <div className="hero-carousel-dots" role="tablist" aria-label="Category banner pagination">
                        {banners.map((bn, idx) => (
                          <button
                            key={idx}
                            type="button"
                            className={`hero-dot-btn ${idx === realBannerIdx ? 'active' : ''}`}
                            onClick={() => {
                              setIsBannerTransitionEnabled(true);
                              setBannerTrackIdx(hasMultipleBanners ? idx + 1 : idx);
                            }}
                            aria-label={`Go to slide ${idx + 1}`}
                          />
                        ))}
                      </div>

                      <div className="slider-controls-badge">
                        <span className="slider-counter">
                          {realBannerIdx + 1}/{banners.length}
                        </span>
                        <button
                          type="button"
                          className="slider-btn-icon"
                          onClick={() => setIsBannerPlaying(!isBannerPlaying)}
                          aria-label={isBannerPlaying ? 'Pause' : 'Play'}
                          title={isBannerPlaying ? 'Pause' : 'Play'}
                        >
                          {isBannerPlaying ? <CarouselPauseIcon size={11} /> : <CarouselPlayIcon size={11} />}
                        </button>
                        <button
                          type="button"
                          className="slider-btn-icon view-all-btn"
                          onClick={() => setIsViewAllBannersOpen(true)}
                          aria-label="View all banners"
                          title="View all banners"
                        >
                          <CarouselLayersIcon size={12} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>
          );
        })()}

        {/* 3. Subcategory Tab Filter (matches user's Image 1) */}
        <div className="cate-subcategories-bar">
          <div className="cate-subcategories-list">
            {(categoryData.subcategories || []).map((sub, idx) => (
              <button
                key={idx}
                type="button"
                className={`cate-sub-tab-btn ${activeSubcategory === sub ? 'active' : ''}`}
                onClick={() => handleSubcategoryClick(sub)}
              >
                {sub}
              </button>
            ))}
          </div>
        </div>

        {/* 4. Best Product Section with Left/Right Slider (matches user's Image 3) */}
        {categoryData.bestProducts && categoryData.bestProducts.length > 0 && (
          <section className="cate-best-section">
            <div className="cate-section-heading">
              <h3><strong>{categoryData.name} Best Product</strong></h3>
            </div>

            <div className="cate-best-slider-wrapper">
              <button
                type="button"
                className="cate-slider-arrow left"
                onClick={() => scrollBestSlider('left')}
                aria-label="Previous Products"
              >
                <ChevronLeft size={24} />
              </button>

              <div
                className={`cate-best-cards-row ${isMouseDown ? 'dragging' : ''}`}
                ref={bestSliderRef}
                onMouseDown={handleMouseDown}
                onMouseLeave={handleMouseLeave}
                onMouseUp={handleMouseUp}
                onMouseMove={handleMouseMove}
                onWheel={handleSliderWheel}
              >
                {categoryData.bestProducts.map((product) => {
                  const isOos = product.inStock === false || (product.stockQuantity !== undefined && product.stockQuantity < 2);
                  const { showRibbon } = getProductRibbonInfo(product, isMember);
                  const isLiked = checkIsLiked(product);
                  const stats = getProductStats(product, isLiked);
                  const likesCount = stats.likes;
                  const isInCart = Boolean(
                    cartItems &&
                    cartItems.some(
                      (item) =>
                        String(item.id) === String(product.id) ||
                        (product.code && String(item.code || item.itemCode) === String(product.code || product.itemCode))
                    )
                  );
                  return (
                  <div key={product.id} className="cate-product-card" style={isOos ? { opacity: 0.6 } : {}}>
                    <div className="cate-product-img-box">
                      {product.gstReduced && (
                        <img
                          src={GST_BADGE_IMAGE}
                          alt="GST Reduce"
                          className="cate-flag-gst"
                        />
                      )}
                      {renderDietaryIndicator(product)}
                      {isOos && (
                        <span style={{
                          position: 'absolute',
                          top: '10px',
                          left: '10px',
                          background: '#ef4444',
                          color: '#ffffff',
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '4px',
                          zIndex: 2,
                          letterSpacing: '0.4px',
                          boxShadow: '0 2px 4px rgba(0,0,0,0.15)'
                        }}>
                          OUT OF STOCK
                        </span>
                      )}
                      <img
                        src={product.image}
                        alt={product.name}
                        className="cate-product-img"
                        onError={handleImageError}
                        loading="lazy"
                        onClick={() => onProductClick && onProductClick(product)}
                        style={isOos ? { opacity: 0.6, filter: 'grayscale(20%)' } : {}}
                      />
                      <ProductCornerRibbon product={product} isMember={isMember} />
                    </div>

                    <div className="cate-product-info">
                      <h4
                        className="cate-product-name notranslate"
                        translate="no"
                        title={product.name}
                        onClick={() => onProductClick && onProductClick(product)}
                      >
                        {product.name}
                      </h4>
                      {renderPricing(product, showRibbon)}

                      <div className="cate-product-meta-row">
                        <div
                          className="cate-likes-counter"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite && onToggleFavorite(product);
                          }}
                          style={{ cursor: 'pointer' }}
                          title={isLiked ? "Remove from wishlist" : "Add to wishlist"}
                        >
                          <Heart
                            size={14}
                            fill={isLiked ? "#e53935" : "none"}
                            color={isLiked ? "#e53935" : "#111827"}
                          />
                          <span className="cate-likes-text">{likesCount} Likes</span>
                        </div>
                      </div>

                      {renderProductTags(product)}

                      <div className="cate-card-footer-row">
                        <div className="cate-footer-left"></div>

                        <button
                          type="button"
                          className={`cate-cart-btn ${isInCart ? 'in-cart' : ''}`}
                          disabled={isOos}
                          style={
                            isOos
                              ? { opacity: 0.4, cursor: 'not-allowed', background: '#94a3b8' }
                              : (isInCart ? { background: '#08267e', borderColor: '#08267e', color: '#ffffff' } : {})
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isOos) return;
                            onAddToCart && onAddToCart(product);
                          }}
                          aria-label={`Add ${product.name} to cart`}
                          title={isOos ? 'Out of Stock' : (isInCart ? 'Already in Cart' : `Add ${product.name} to cart`)}
                        >
                          <ShoppingCart size={18} />
                        </button>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>

              <button
                type="button"
                className="cate-slider-arrow right"
                onClick={() => scrollBestSlider('right')}
                aria-label="Next Products"
              >
                <ChevronRight size={24} />
              </button>
            </div>
          </section>
        )}

        {/* Recommendation Product Section (matches official in.atomy.com in categories that have it) */}
        {categoryData.recommendationProducts && categoryData.recommendationProducts.length > 0 && (
          <section className="cate-best-section cate-recommendation-section">
            <div className="cate-section-heading">
              <h3><strong>{categoryData.name} Recommendation Product</strong></h3>
            </div>

            <div className="cate-best-slider-wrapper">
              <button
                type="button"
                className="cate-slider-arrow left"
                onClick={() => scrollRecSlider('left')}
                aria-label="Previous Recommendation Products"
              >
                <ChevronLeft size={24} />
              </button>

              <div
                className={`cate-best-cards-row ${isRecMouseDown ? 'dragging' : ''}`}
                ref={recSliderRef}
                onMouseDown={handleRecMouseDown}
                onMouseLeave={handleRecMouseLeave}
                onMouseUp={handleRecMouseUp}
                onMouseMove={handleRecMouseMove}
                onWheel={handleRecSliderWheel}
              >
                {categoryData.recommendationProducts.map((product) => {
                  const isOos = product.inStock === false || (product.stockQuantity !== undefined && product.stockQuantity < 2);
                  const { showRibbon } = getProductRibbonInfo(product, isMember);
                  const isLiked = checkIsLiked(product);
                  const stats = getProductStats(product, isLiked);
                  const likesCount = stats.likes;
                  const isInCart = Boolean(
                    cartItems &&
                    cartItems.some(
                      (item) =>
                        String(item.id) === String(product.id) ||
                        (product.code && String(item.code || item.itemCode) === String(product.code || product.itemCode))
                    )
                  );
                  return (
                  <div key={product.id} className="cate-product-card" style={isOos ? { opacity: 0.6 } : {}}>
                    <div className="cate-product-img-box">
                      {product.gstReduced && (
                        <img
                          src={GST_BADGE_IMAGE}
                          alt="GST Reduce"
                          className="cate-flag-gst"
                        />
                      )}
                      {renderDietaryIndicator(product)}
                      {isOos && (
                        <span style={{
                          position: 'absolute',
                          top: '10px',
                          left: '10px',
                          background: '#ef4444',
                          color: '#ffffff',
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '4px',
                          zIndex: 2,
                          letterSpacing: '0.4px',
                          boxShadow: '0 2px 4px rgba(0,0,0,0.15)'
                        }}>
                          OUT OF STOCK
                        </span>
                      )}
                      <img
                        src={product.image}
                        alt={product.name}
                        className="cate-product-img"
                        onError={handleImageError}
                        loading="lazy"
                        onClick={() => onProductClick && onProductClick(product)}
                        style={isOos ? { opacity: 0.6, filter: 'grayscale(20%)' } : {}}
                      />
                      <ProductCornerRibbon product={product} isMember={isMember} />
                    </div>

                    <div className="cate-product-info">
                      <h4
                        className="cate-product-name notranslate"
                        translate="no"
                        title={product.name}
                        onClick={() => onProductClick && onProductClick(product)}
                      >
                        {product.name}
                      </h4>
                      {renderPricing(product, showRibbon)}

                      <div className="cate-product-meta-row">
                        <div
                          className="cate-likes-counter"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite && onToggleFavorite(product);
                          }}
                          style={{ cursor: 'pointer' }}
                          title={isLiked ? "Remove from wishlist" : "Add to wishlist"}
                        >
                          <Heart
                            size={14}
                            fill={isLiked ? "#e53935" : "none"}
                            color={isLiked ? "#e53935" : "#111827"}
                          />
                          <span className="cate-likes-text">{likesCount} Likes</span>
                        </div>
                      </div>

                      {renderProductTags(product)}

                      <div className="cate-card-footer-row">
                        <div className="cate-footer-left"></div>

                        <button
                          type="button"
                          className={`cate-cart-btn ${isInCart ? 'in-cart' : ''}`}
                          disabled={isOos}
                          style={
                            isOos
                              ? { opacity: 0.4, cursor: 'not-allowed', background: '#94a3b8' }
                              : (isInCart ? { background: '#08267e', borderColor: '#08267e', color: '#ffffff' } : {})
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isOos) return;
                            onAddToCart && onAddToCart(product);
                          }}
                          aria-label={`Add ${product.name} to cart`}
                          title={isOos ? 'Out of Stock' : (isInCart ? 'Already in Cart' : `Add ${product.name} to cart`)}
                        >
                          <ShoppingCart size={18} />
                        </button>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>

              <button
                type="button"
                className="cate-slider-arrow right"
                onClick={() => scrollRecSlider('right')}
                aria-label="Next Recommendation Products"
              >
                <ChevronRight size={24} />
              </button>
            </div>
          </section>
        )}

        {/* 5. Main Category Products Catalog Grid */}
        <section className="cate-all-products-section" ref={allProductsSectionRef}>
          {/* Controls Bar: Total Count + Sort Dropdown */}
          <div className="cate-sort-controls-bar">
            <div className="cate-total-count">
              All (<strong>{filteredProducts.length}</strong>)
            </div>

            <div className="cate-sort-dropdown-wrap">
              <button
                type="button"
                className="cate-sort-select-btn"
                onClick={() => setIsSortDropdownOpen(!isSortDropdownOpen)}
              >
                <span>{sortOptions.find((opt) => opt.value === sortBy)?.label || 'Popular'}</span>
                <ChevronDown size={14} />
              </button>

              {isSortDropdownOpen && (
                <div className="cate-sort-dropdown-menu">
                  {sortOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`cate-sort-option ${sortBy === opt.value ? 'selected' : ''}`}
                      onClick={() => {
                        setSortBy(opt.value);
                        setIsSortDropdownOpen(false);
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Grid of All Products */}
          <div className="cate-products-grid">
            {filteredProducts.map((product) => {
              const isOos = product.inStock === false || (product.stockQuantity !== undefined && product.stockQuantity < 2);
              const { showRibbon } = getProductRibbonInfo(product, isMember);
              const isLiked = checkIsLiked(product);
              const stats = getProductStats(product, isLiked);
              const likesCount = stats.likes;
              const isInCart = Boolean(
                cartItems &&
                cartItems.some(
                  (item) =>
                    String(item.id) === String(product.id) ||
                    (product.code && String(item.code || item.itemCode) === String(product.code || product.itemCode))
                )
              );
              return (
              <div key={product.id} className="cate-product-card" style={isOos ? { opacity: 0.6 } : {}}>
                <div className="cate-product-img-box">
                  {product.gstReduced && (
                    <img
                      src={GST_BADGE_IMAGE}
                      alt="GST Reduce"
                      className="cate-flag-gst"
                    />
                  )}
                  {renderDietaryIndicator(product)}
                  {isOos && (
                    <span style={{
                      position: 'absolute',
                      top: '10px',
                      left: '10px',
                      background: '#ef4444',
                      color: '#ffffff',
                      fontSize: '10px',
                      fontWeight: 700,
                      padding: '3px 8px',
                      borderRadius: '4px',
                      zIndex: 2,
                      letterSpacing: '0.4px',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.15)'
                    }}>
                      OUT OF STOCK
                    </span>
                  )}
                  <img
                    src={product.image}
                    alt={product.name}
                    className="cate-product-img"
                    onError={handleImageError}
                    loading="lazy"
                    onClick={() => onProductClick && onProductClick(product)}
                    style={isOos ? { opacity: 0.6, filter: 'grayscale(20%)' } : {}}
                  />
                  <ProductCornerRibbon product={product} isMember={isMember} />
                </div>

                <div className="cate-product-info">
                  <h4
                    className="cate-product-name notranslate"
                    translate="no"
                    title={product.name}
                    onClick={() => onProductClick && onProductClick(product)}
                  >
                    {product.name}
                  </h4>
                  {renderPricing(product, showRibbon)}

                  <div className="cate-product-meta-row">
                    <div
                      className="cate-likes-counter"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite && onToggleFavorite(product);
                      }}
                      style={{ cursor: 'pointer' }}
                      title={isLiked ? "Remove from wishlist" : "Add to wishlist"}
                    >
                      <Heart
                        size={14}
                        fill={isLiked ? "#e53935" : "none"}
                        color={isLiked ? "#e53935" : "#111827"}
                      />
                      <span className="cate-likes-text">{likesCount} Likes</span>
                    </div>
                  </div>

                  {renderProductTags(product)}

                  <div className="cate-card-footer-row">
                    <div className="cate-footer-left"></div>

                    <button
                      type="button"
                      className={`cate-cart-btn ${isInCart ? 'in-cart' : ''}`}
                      disabled={isOos}
                      style={
                        isOos
                          ? { opacity: 0.4, cursor: 'not-allowed', background: '#94a3b8' }
                          : (isInCart ? { background: '#08267e', borderColor: '#08267e', color: '#ffffff' } : {})
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isOos) return;
                        onAddToCart && onAddToCart(product);
                      }}
                      aria-label={`Add ${product.name} to cart`}
                      title={isOos ? 'Out of Stock' : (isInCart ? 'Already in Cart' : `Add ${product.name} to cart`)}
                    >
                      <ShoppingCart size={18} />
                    </button>
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Category Banners View All Modal */}
      {isViewAllBannersOpen && (
        <div
          className="view-all-modal-backdrop"
          onClick={() => setIsViewAllBannersOpen(false)}
        >
          <div
            className="view-all-modal-dialog"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="View all banners"
          >
            <div className="view-all-modal-header">
              <h3 className="view-all-modal-title">View all</h3>
              <button
                type="button"
                className="view-all-modal-close"
                onClick={() => setIsViewAllBannersOpen(false)}
                aria-label="Close"
              >
                <X size={26} strokeWidth={1.8} />
              </button>
            </div>
            <div className="view-all-modal-body">
              <div className="view-all-banners-list">
                {banners.map((bn, idx) => (
                  <div
                    key={idx}
                    className={`view-all-banner-item ${idx === realBannerIdx ? 'active' : ''}`}
                    onClick={() => {
                      setIsBannerTransitionEnabled(true);
                      setBannerTrackIdx(hasMultipleBanners ? idx + 1 : idx);
                      setIsViewAllBannersOpen(false);
                    }}
                  >
                    <div className="view-all-banner-thumb-wrapper">
                      <img
                        src={bn.image}
                        alt={bn.title}
                        className="view-all-banner-thumb"
                        onError={handleImageError}
                      />
                    </div>
                    <div className="view-all-banner-info">
                      <span className="view-all-banner-num">{String(idx + 1).padStart(2, '0')}</span>
                      <h4 className="view-all-banner-title">{bn.title}</h4>
                      {bn.subtitle && <p className="view-all-banner-sub">{bn.subtitle}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
