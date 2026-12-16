import React, { useState, useRef, useEffect } from 'react';
import { ShoppingCart, Heart, ChevronLeft, ChevronRight, ChevronDown, ChevronUp } from 'lucide-react';
import { BEST_PRODUCTS, GST_BADGE_IMAGE } from '../../data/mockData';
import { onCatalogUpdate } from '../../services/catalogSyncService';
import { getProductStats, isProductFavorited } from '../../services/productStatsService';
import ProductPriceDisplay from './ProductPriceDisplay';
import ProductCornerRibbon, { getProductRibbonInfo } from './ProductCornerRibbon';
import { handleProductImageError } from '../../utils/imageFallback';
import './ProductSection.css';

export default function BestProductsSection({
  onAddToCart,
  onProductClick,
  isMember = false,
  favorites = [],
  onToggleFavorite,
  cartItems = []
}) {
  const [activeTab, setActiveTab] = useState('ALL');
  const [, setCatalogTick] = useState(0);

  // Helper to shuffle the BEST products so the order differs from the ALL view
  const getShuffledBest = () => {
    const originalBest = BEST_PRODUCTS.filter(item => 
      item.categoryTab && Array.isArray(item.categoryTab) && item.categoryTab.includes('BEST')
    );
    if (originalBest.length <= 1) return originalBest;

    const shuffled = [...originalBest];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    // Ensure shuffled order differs from original if length > 1
    if (shuffled.every((item, idx) => item.id === originalBest[idx]?.id)) {
      [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
    }

    return shuffled.map((p, idx) => ({
      ...p,
      rank: idx + 1
    }));
  };

  const [shuffledBestProducts, setShuffledBestProducts] = useState(() => getShuffledBest());
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window !== 'undefined') return window.innerWidth <= 768;
    return false;
  });
  const [isMobileExpanded, setIsMobileExpanded] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const sliderRef = useRef(null);
  const tabsRef = useRef(null);

  useEffect(() => {
    return onCatalogUpdate(() => {
      setCatalogTick(t => t + 1);
    });
  }, []);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Reset expansion and scroll when switching category tabs
  useEffect(() => {
    setIsMobileExpanded(false);
    if (sliderRef.current) {
      sliderRef.current.scrollTo({ left: 0, behavior: 'smooth' });
    }
  }, [activeTab]);

  const handleTabClick = (tab) => {
    if (tab === 'BEST') {
      setShuffledBestProducts(getShuffledBest());
    }
    setActiveTab(tab);
  };

  const tabs = ['ALL', 'BEST', 'NEW', 'RECOMMENDATION'];

  const filteredProducts = BEST_PRODUCTS.filter((item) => {
    if (activeTab === 'ALL') return true;
    if (item.categoryTab && Array.isArray(item.categoryTab) && item.categoryTab.includes(activeTab)) return true;
    if (item.category && item.category.toUpperCase() === activeTab) return true;
    return false;
  }).map((item, idx) => ({
    ...item,
    rank: idx + 1
  }));

  const productsToDisplay = activeTab === 'BEST' ? shuffledBestProducts : filteredProducts;

  const scrollSlider = (direction) => {
    if (sliderRef.current) {
      const scrollAmount = direction === 'left' ? -300 : 300;
      sliderRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  const handleTabsScroll = () => {
    if (tabsRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = tabsRef.current;
      setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 10);
    }
  };

  const scrollTabsRight = () => {
    if (tabsRef.current) {
      tabsRef.current.scrollBy({ left: 160, behavior: 'smooth' });
    }
  };

  // On mobile: limit to 10 products (5 rows of 2), remaining shown via View More button
  const visibleProducts = isMobile && !isMobileExpanded
    ? productsToDisplay.slice(0, 10)
    : productsToDisplay;

  const hiddenCount = productsToDisplay.length - 10;

  return (
    <section className="product-showcase-section">
      <div className="container">
        {/* Section Header */}
        <div className="section-header-block">
          <h2 className="section-main-title">Shopping Mall BEST</h2>
          <p className="section-sub-title">Absolute Quality Absolute Price</p>
        </div>

        {/* Filter Tabs */}
        <div className="filter-tabs-wrapper">
          <div
            className="filter-tabs-container"
            ref={tabsRef}
            onScroll={handleTabsScroll}
          >
            {tabs.map((tab) => (
              <button
                key={tab}
                className={`filter-tab-pill ${activeTab === tab ? 'active' : ''}`}
                onClick={() => handleTabClick(tab)}
              >
                {tab === 'ALL' ? 'All' : tab}
              </button>
            ))}
          </div>
        </div>

        {/* Product Display: 2-in-a-row grid on mobile, slider on desktop */}
        <div className="product-carousel-wrapper">
          {!isMobile && (
            <button
              className="product-nav-arrow prev"
              onClick={() => scrollSlider('left')}
              aria-label="Scroll left"
            >
              <ChevronLeft size={22} />
            </button>
          )}

          <div
            className={`product-cards-slider best-products-display ${isMobile ? 'mobile-two-col-grid' : 'desktop-slider'}`}
            ref={sliderRef}
          >
            {visibleProducts.map((product, index) => {
              const pId = String(product.id || product.code || '').toLowerCase().trim();
              const isLiked = (favorites || []).some((f) => String(f.id || f.code || '').toLowerCase().trim() === pId) || isProductFavorited(pId);
              const stats = getProductStats(product, isLiked);
              const likesCount = stats.likes;
              const isOutOfStock = product.inStock === false || (product.stockQuantity !== undefined && product.stockQuantity < 2);
              const { showRibbon } = getProductRibbonInfo(product, isMember);

              return (
                <div key={product.id} className="product-card" style={isOutOfStock ? { opacity: 0.6 } : {}}>
                  {/* Product Image Box */}
                  <div className="product-img-wrap">
                    {isOutOfStock && (
                      <div style={{
                        position: 'absolute',
                        top: '8px',
                        left: '8px',
                        background: '#ef4444',
                        color: '#ffffff',
                        fontSize: '10px',
                        fontWeight: 700,
                        padding: '3px 7px',
                        borderRadius: '4px',
                        zIndex: 3,
                        letterSpacing: '0.4px',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                      }}>
                        OUT OF STOCK
                      </div>
                    )}
                    {product.gstReduced && (
                      <img
                        src={GST_BADGE_IMAGE}
                        alt="GST Reduced"
                        className="product-gst-badge"
                      />
                    )}
                    <img
                      src={product.image}
                      alt={product.name}
                      className="product-img"
                      loading="lazy"
                      onError={handleProductImageError}
                      onClick={() => onProductClick && onProductClick(product)}
                      style={{ cursor: 'pointer', opacity: isOutOfStock ? 0.6 : 1, filter: isOutOfStock ? 'grayscale(20%)' : 'none' }}
                    />
                    {/* Corner Triangle Accent: 2 Parallel Lines & Red Offer / DP Price text */}
                    <ProductCornerRibbon product={product} isMember={isMember} />
                  </div>

                  {/* Product Details */}
                  <div className="product-info-wrap">
                    <h3
                      className="product-title notranslate"
                      translate="no"
                      title={product.name}
                      onClick={() => onProductClick && onProductClick(product)}
                      style={{ cursor: 'pointer' }}
                    >
                      {product.name}
                    </h3>
                    <ProductPriceDisplay product={product} isMember={isMember} hidePercentBadge={showRibbon} />

                    {/* Showcase Only - Non-clickable likes indicator */}
                    <div className="product-meta-row">
                      <div className="likes-counter" style={{ cursor: 'default', pointerEvents: 'none', userSelect: 'none' }}>
                        <Heart
                          size={14}
                          fill={isLiked ? "#e53935" : "none"}
                          color={isLiked ? "#e53935" : "#111827"}
                        />
                        <span>{isLiked ? 'Wishlisted' : 'Wishlist'}</span>
                      </div>
                    </div>

                    {Boolean(product.tags) && (
                      <div className="product-tags-row">
                        {(Array.isArray(product.tags)
                          ? product.tags
                          : typeof product.tags === 'string'
                            ? product.tags.split(',').map(t => t.trim()).filter(Boolean)
                            : []
                        )
                          .map(t => String(t).trim())
                          .filter(tag => {
                            const upper = tag.toUpperCase().replace(/^#/, '').trim();
                            if (upper.includes('FREE DELIVERY') || upper.includes('FREE_DELIVERY')) return false;
                            if (upper.includes('GST') || upper.includes('REDUCED')) return false;
                            const blacklist = [
                              'HOME', 'ORALCARE', 'HAIRCARE', 'NEWARRIVAL', 'MAKEUPESSENTIAL', 'BRIGHTENING',
                              'SUNPROTECTION', 'DAILYCARE', 'POPULAR', 'NEW LAUNCH', 'BEST SELLER', 'BEAUTY',
                              'HEALTH', 'PERSONAL CARE', 'OTHERS'
                            ];
                            return !blacklist.includes(upper);
                          })
                          .map((tag, tIdx) => (
                            <span key={tIdx}>{tag.startsWith('#') ? tag : `#${tag}`}</span>
                          ))}
                      </div>
                    )}

                    <div className="product-card-footer-row">
                      <div className="product-footer-left">
                        {product.freeDelivery && (
                          <span className="free-delivery-badge">Free Delivery</span>
                        )}
                      </div>

                      {(() => {
                        const isInCart = Boolean(
                          cartItems &&
                          cartItems.some(
                            (item) =>
                              String(item.id) === String(product.id) ||
                              (product.code && String(item.code || item.itemCode) === String(product.code || product.itemCode))
                          )
                        );
                        return isOutOfStock ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onProductClick && onProductClick(product);
                            }}
                            style={{
                              padding: '5px 10px',
                              borderRadius: '999px',
                              border: '1px solid #93c5fd',
                              background: '#eff6ff',
                              color: '#08267e',
                              fontSize: '11px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              whiteSpace: 'nowrap',
                            }}
                            title="Out of Stock — Click to tap I'm Interested & get notified"
                          >
                            I&apos;m Interested
                          </button>
                        ) : (
                          <button
                            type="button"
                            className={`product-cart-quick-btn ${isInCart ? 'in-cart' : ''}`}
                            style={
                              isInCart
                                ? { background: '#08267e', borderColor: '#08267e', color: '#ffffff' }
                                : {}
                            }
                            onClick={(e) => {
                              e.stopPropagation();
                              onAddToCart && onAddToCart(product);
                            }}
                            aria-label={isInCart ? `${product.name} is already in cart` : `Add ${product.name} to cart`}
                            title={isInCart ? "Already in Cart" : "Add to Cart"}
                          >
                            <ShoppingCart size={18} />
                          </button>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {!isMobile && (
            <button
              className="product-nav-arrow next"
              onClick={() => scrollSlider('right')}
              aria-label="Scroll right"
            >
              <ChevronRight size={22} />
            </button>
          )}
        </div>

        {/* Mobile View More / Show Less Button below the 10 products (5 rows) */}
        {isMobile && filteredProducts.length > 10 && (
          <div className="best-products-more-container">
            <button
              type="button"
              className="best-products-more-btn"
              onClick={() => setIsMobileExpanded(prev => !prev)}
            >
              <span>
                {isMobileExpanded
                  ? 'Show Less'
                  : `View More Products (+${hiddenCount})`}
              </span>
              {isMobileExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
