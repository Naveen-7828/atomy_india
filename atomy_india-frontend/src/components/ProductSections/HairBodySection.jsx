import React, { useState, useRef, useEffect } from 'react';
import { ShoppingCart, Heart, ChevronLeft, ChevronRight } from 'lucide-react';
import { HAIR_BODY_PRODUCTS, GST_BADGE_IMAGE } from '../../data/mockData';
import { onCatalogUpdate } from '../../services/catalogSyncService';
import { getProductStats, isProductFavorited } from '../../services/productStatsService';
import ProductPriceDisplay from './ProductPriceDisplay';
import ProductCornerRibbon, { getProductRibbonInfo } from './ProductCornerRibbon';
import MobileSliderDots from './MobileSliderDots';
import { handleProductImageError } from '../../utils/imageFallback';
import './ProductSection.css';

export default function HairBodySection({
  onAddToCart,
  onProductClick,
  isMember = false,
  favorites = [],
  onToggleFavorite
}) {
  const [, setCatalogTick] = useState(0);
  const sliderRef = useRef(null);

  useEffect(() => {
    return onCatalogUpdate(() => {
      setCatalogTick(t => t + 1);
    });
  }, []);

  const toggleLike = (id) => {
    setLikedProducts((prev) => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const scrollSlider = (direction) => {
    if (sliderRef.current) {
      const scrollAmount = direction === 'left' ? -300 : 300;
      sliderRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  return (
    <section className="product-showcase-section">
      <div className="container">
        {/* Section Header */}
        <div className="section-header-block">
          <h2 className="section-main-title">Hair & Body Essential</h2>
          <p className="section-sub-title">Essential Quality for Head-to-Toe Wellness</p>
        </div>

        {/* Product Carousel Slider (4 columns layout) */}
        <div className="product-carousel-wrapper">
          <button
            className="product-nav-arrow prev"
            onClick={() => scrollSlider('left')}
            aria-label="Scroll left"
          >
            <ChevronLeft size={22} />
          </button>

          <div className="product-cards-slider hair-body-cards" ref={sliderRef}>
            {HAIR_BODY_PRODUCTS.map((product) => {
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
                          .filter(tag => !tag.toUpperCase().includes('FREE DELIVERY'))
                          .map((tag, tIdx) => (
                            <span key={tIdx}>{tag}</span>
                          ))}
                      </div>
                    )}

                    <div className="product-card-footer-row">
                      <div className="product-footer-left">
                        {product.freeDelivery && (
                          <span className="free-delivery-badge">Free Delivery</span>
                        )}
                      </div>

                      <button
                        type="button"
                        className="product-cart-quick-btn"
                        disabled={isOutOfStock}
                        style={isOutOfStock ? { opacity: 0.5, cursor: 'not-allowed', background: '#94a3b8' } : {}}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isOutOfStock) return;
                          onAddToCart && onAddToCart(product);
                        }}
                        aria-label={isOutOfStock ? `${product.name} is out of stock in your area` : `Add ${product.name} to cart`}
                        title={isOutOfStock ? "Out of Stock in your area" : "Add to Cart"}
                      >
                        <ShoppingCart size={22} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            className="product-nav-arrow next"
            onClick={() => scrollSlider('right')}
            aria-label="Scroll right"
          >
            <ChevronRight size={22} />
          </button>
        </div>
        <MobileSliderDots sliderRef={sliderRef} count={HAIR_BODY_PRODUCTS.length} itemStep={180} />
      </div>
    </section>
  );
}
