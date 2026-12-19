import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  Image,
  useWindowDimensions,
  Share,
  Modal,
  Linking,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import { COLORS } from '../../constants/theme';
import { ALL_PRODUCTS } from '../../data/mockData';
import { OFFICIAL_DISTRIBUTOR_PRICES } from '../../data/officialDistributorPrices';
import LandingProductCard from '../Products/LandingProductCard';
import {
  getProductDetailConfig,
  getGenericName,
  getOfficialProductDetails,
} from '../../data/productDetailsData';
import { getProductYoutubeVideo } from '../../data/productYoutubeVideos';
import { getHighResImageUrl } from '../../utils/imageUtils';
import { fetchProductReviewsApi } from '../../services/api';
import { getProductStats } from '../../services/productStatsService';
import { resolveTargetCategoryKey } from '../../services/catalogSyncService';

function formatInr(val) {
  return Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function extractHtmlVideoUrls(html) {
  if (!html || typeof html !== 'string') return [];
  const urls = new Set();
  const srcRegex = /<(?:video|source)[^>]+src=["']([^"']+)["']/gi;
  let m;
  while ((m = srcRegex.exec(html)) !== null) {
    if (m[1]) urls.add(m[1]);
  }
  return Array.from(urls);
}

const NativeHtmlBrochure = React.memo(({ html }) => {
  const [webHeight, setWebHeight] = useState(420);
  const wrappedHtml = useMemo(() => {
    const clean = String(html || '');
    return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
<style>
  html, body { margin: 0; padding: 0; background: #ffffff; overflow-x: hidden; font-family: -apple-system, BlinkMacSystemFont, sans-serif; font-size: 13.5px; line-height: 1.55; color: #1e293b; }
  *, *::before, *::after { max-width: 100% !important; box-sizing: border-box !important; }
  .pdp-mobile-html-brochure { width: 100%; padding: 8px; word-break: break-word; overflow-wrap: anywhere; }
  img { width: 100% !important; height: auto !important; display: block !important; margin: 0 auto; }
  video, iframe { width: 100% !important; max-width: 100% !important; height: auto !important; border-radius: 8px; display: block !important; margin: 12px auto; }
  table { width: 100% !important; table-layout: fixed !important; border-collapse: collapse; }
  td, th { word-break: break-word !important; overflow-wrap: anywhere !important; }
</style>
</head>
<body>
  <div class="pdp-mobile-html-brochure">${clean}</div>
  <script>
    function reportHeight() {
      var h = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
      if (window.ReactNativeWebView && h > 0) {
        window.ReactNativeWebView.postMessage(String(h));
      }
    }
    window.addEventListener('load', reportHeight);
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(reportHeight).observe(document.body);
    }
    setTimeout(reportHeight, 400);
    setTimeout(reportHeight, 1200);
  </script>
</body>
</html>`;
  }, [html]);

  return (
    <View style={{ width: '100%', height: webHeight, backgroundColor: '#FFFFFF' }}>
      <WebView
        originWhitelist={['*']}
        source={{ html: wrappedHtml }}
        style={{ width: '100%', height: webHeight, backgroundColor: '#FFFFFF' }}
        scrollEnabled={false}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        javaScriptEnabled
        onMessage={(e) => {
          const parsed = Number(e?.nativeEvent?.data);
          if (parsed > 80 && parsed !== webHeight) {
            setWebHeight(parsed + 16);
          }
        }}
      />
    </View>
  );
});

function formatInrWhole(val) {
  return Number(val || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 0,
  });
}

const LOCAL_BROCHURES = {
  'detail_d00101_clean.jpg': require('../../../assets/brochures/detail_d00101_clean.jpg'),
  'detail_d00101_0001.jpg': require('../../../assets/brochures/detail_d00101_clean.jpg'),
  'detail_d00102_0001.jpg': require('../../../assets/brochures/detail_d00101_clean.jpg'),
  'detail_d00104_0001.jpg': require('../../../assets/brochures/detail_d00101_clean.jpg'),
};

function resolveBrochureSource(uri) {
  if (!uri) return null;
  if (typeof uri !== 'string') return uri;
  const cleanUri = getHighResImageUrl(uri);
  const fileName = cleanUri.split('/').pop().split('?')[0];
  if (LOCAL_BROCHURES[fileName]) {
    return LOCAL_BROCHURES[fileName];
  }
  return { uri: cleanUri };
}

const AutoHeightBrochureImage = React.memo(({ uri, onPressZoom }) => {
  const [aspectRatio, setAspectRatio] = useState(null);
  const cleanUri = useMemo(() => getHighResImageUrl(uri), [uri]);
  const imageSource = useMemo(() => resolveBrochureSource(cleanUri), [cleanUri]);

  useEffect(() => {
    let isMounted = true;
    if (Platform.OS === 'web') return;
    if (imageSource) {
      if (typeof imageSource === 'number') {
        const resolved = Image.resolveAssetSource(imageSource);
        if (resolved && resolved.width && resolved.height) {
          if (isMounted) setAspectRatio(resolved.width / resolved.height);
          return;
        }
      }
      if (imageSource.uri) {
        Image.getSize(
          imageSource.uri,
          (width, height) => {
            if (isMounted && width > 0 && height > 0) {
              setAspectRatio(width / height);
            }
          },
          () => {
            if (isMounted) setAspectRatio(1.0);
          }
        );
      }
    }
    return () => {
      isMounted = false;
    };
  }, [imageSource]);

  const webImgSrc =
    Platform.OS === 'web'
      ? typeof imageSource === 'string'
        ? imageSource
        : imageSource?.uri || imageSource?.default || cleanUri
      : null;

  return (
    <TouchableOpacity
      activeOpacity={0.92}
      onPress={() => onPressZoom && onPressZoom(imageSource)}
      style={styles.brochureImageWrapper}
    >
      {Platform.OS === 'web' && webImgSrc ? (
        <img
          src={webImgSrc}
          alt="Product brochure"
          style={{ width: '100%', height: 'auto', display: 'block', backgroundColor: '#FFFFFF' }}
        />
      ) : (
        <Image
          source={imageSource}
          style={[
            styles.brochureImage,
            aspectRatio ? { aspectRatio } : { height: 220 },
          ]}
          resizeMode="contain"
          onLoad={(e) => {
            const src = e.nativeEvent?.source;
            if (src?.width > 0 && src?.height > 0) {
              setAspectRatio(src.width / src.height);
            }
          }}
        />
      )}
    </TouchableOpacity>
  );
});

export default function ProductDetailPage({
  product,
  isMember = false,
  isFavorite = false,
  favorites = [],
  cartCount = 0,
  onNavigateBack,
  onNavigateCart,
  onAddToCart,
  onBuyNow,
  onToggleFavorite,
  onJoinMemberPress,
  onSelectRelatedProduct,
  onViewAllCategory,
  initialTab = 'details',
}) {
  if (!product) return null;

  const [currentImgIdx, setCurrentImgIdx] = useState(0);
  const [activeTab, setActiveTab] = useState(initialTab || 'details'); // 'details' | 'review' | 'payment' | 'return'
  const [isProductInfoOpen, setIsProductInfoOpen] = useState(true);
  const [expandedSpecRows, setExpandedSpecRows] = useState({});
  const [isExpandedBrochure, setIsExpandedBrochure] = useState(false);
  const [isImgModalOpen, setIsImgModalOpen] = useState(false);
  const [modalImgIdx, setModalImgIdx] = useState(0);
  const [zoomBrochureSource, setZoomBrochureSource] = useState(null);
  const [isTaxModalOpen, setIsTaxModalOpen] = useState(false);
  const [isEducationCentreOpen, setIsEducationCentreOpen] = useState(false);
  const [isSelfPickUpOpen, setIsSelfPickUpOpen] = useState(false);

  const scrollRef = useRef(null);
  const { width: screenWidth } = useWindowDimensions();
  const modalImgSize = Math.max(240, screenWidth - 20);
  const zoomImgWidth = Math.min(screenWidth, 750);

  useEffect(() => {
    setCurrentImgIdx(0);
    setExpandedSpecRows({});
    setActiveTab(initialTab || 'details');
    if (initialTab === 'review') {
      setTimeout(() => {
        scrollRef.current?.scrollTo({ y: 750, animated: true });
      }, 250);
    }
  }, [product?.id, initialTab]);

  // Official product details data
  const config = useMemo(() => getProductDetailConfig(product), [product]);
  const officialData = config?.officialData || getOfficialProductDetails(product.id, product.name);
  const genericName = useMemo(() => getGenericName(product), [product]);
  const priceData = OFFICIAL_DISTRIBUTOR_PRICES[product.id] || null;
  const videoInfo = useMemo(() => getProductYoutubeVideo(product), [product]);

  const toggleSpecRow = (rowKey) => {
    setExpandedSpecRows((prev) => ({
      ...prev,
      [rowKey]: !prev[rowKey],
    }));
  };

  const renderSpecRow = (rowKey, label, value, isLast = false) => {
    if (!value) return null;
    const isRowExpanded = !!expandedSpecRows[rowKey];
    const displayValue = Array.isArray(value)
      ? value.map((item) => `• ${String(item).replace(/^-\s*/, '')}`).join('\n')
      : String(value);

    return (
      <TouchableOpacity
        key={rowKey}
        activeOpacity={0.85}
        onPress={() => toggleSpecRow(rowKey)}
        style={[styles.specTableRow, isLast && { borderBottomWidth: 0 }]}
      >
        <View style={styles.specTableTh}>
          <Text style={styles.specThText}>{label}</Text>
        </View>
        <View style={styles.specTableTd}>
          <Text
            style={styles.specTdText}
            numberOfLines={isRowExpanded ? undefined : 6}
            ellipsizeMode="tail"
          >
            {displayValue}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  // Prices and PV
  const rawPrice = Number(product.price) || (priceData ? priceData.dpPrice : 1000);

  // Explicit database discount percent (0 means NO promotional retail discount)
  const dbDiscount = product.discountPercent !== undefined && product.discountPercent !== null && product.discountPercent !== ''
    ? Number(String(product.discountPercent).replace(/[^0-9]/g, ''))
    : 0;

  // Accurate MRP from database
  let mrp = Number(product.originalPrice || product.mrp);
  if (!mrp || mrp <= rawPrice) {
    if (priceData && priceData.mrp && priceData.mrp > rawPrice) {
      mrp = priceData.mrp;
    } else {
      mrp = rawPrice;
    }
  }

  // Official Member DP Wholesale Price (respects live Admin discounted price updates)
  const explicitDp = Number(product.dpPrice || product.distributorPrice || 0);
  const isAdminDiscounted = dbDiscount > 0 && mrp > rawPrice;
  const dpPrice =
    isAdminDiscounted && (!explicitDp || (priceData?.dpPrice && explicitDp === priceData.dpPrice))
      ? rawPrice
      : explicitDp > 0
      ? explicitDp
      : priceData?.dpPrice || rawPrice;

  const pv = Number(product.pv !== undefined ? product.pv : (priceData?.pv || 0)) || Math.round(rawPrice * 4.5);
  const activePrice = isMember ? dpPrice : rawPrice;

  // Real offer condition matching website
  const hasOffer = isMember
    ? (mrp > dpPrice)
    : (dbDiscount > 0 && mrp > activePrice);

  const discountPercent = dbDiscount > 0
    ? dbDiscount
    : (hasOffer ? Math.round(((mrp - activePrice) / mrp) * 100) : 0);
  const savingsAmount = hasOffer ? mrp - activePrice : 0;

  // Tax calculations matching website
  const isReducedGst =
    product.gstReduced ||
    (Array.isArray(product.tags) &&
      product.tags.some((t) => String(t).toUpperCase().includes('GST REDUCED')));
  const gstRate = isReducedGst ? 5 : 18;
  const unitGstBase = activePrice / (1 + gstRate / 100);
  const unitGst = activePrice - unitGstBase;

  // Real dynamic reviews & live rating calculation from backend
  const [liveReviews, setLiveReviews] = useState(Array.isArray(product?.reviews) ? product.reviews : []);

  useEffect(() => {
    if (!product?.id) return;
    let isMounted = true;
    fetchProductReviewsApi(product.id)
      .then((data) => {
        if (Array.isArray(data) && isMounted && data.length > 0) {
          setLiveReviews(data);
        }
      })
      .catch(() => { });
    return () => {
      isMounted = false;
    };
  }, [product?.id]);

  const productReviews = liveReviews.length > 0 ? liveReviews : (Array.isArray(product?.reviews) ? product.reviews : []);
  const reviewsCount = productReviews.length || (Number(product?.reviewsCount) > 0 ? Number(product.reviewsCount) : 0);
  const avgRatingNum = productReviews.length > 0
    ? productReviews.reduce((acc, r) => acc + (Number(r.rating) || 5), 0) / productReviews.length
    : product?.rating
      ? Number(product.rating)
      : 0;
  const ratingValue = reviewsCount > 0 ? (avgRatingNum > 0 ? avgRatingNum.toFixed(1) : product?.rating || '5.0') : '0.0';

  const starDistribution = useMemo(() => {
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    productReviews.forEach((r) => {
      const star = Math.max(1, Math.min(5, Math.round(Number(r.rating) || 5)));
      counts[star] = (counts[star] || 0) + 1;
    });
    const total = productReviews.length;
    return [5, 4, 3, 2, 1].map((star) => ({
      star,
      count: counts[star],
      percent: total > 0 ? Math.round((counts[star] / total) * 100) : 0,
    }));
  }, [productReviews]);

  // Regional delivery inventory status
  const isOutOfDelivery = Boolean(
    product && (product.inStock === false || (product.stockQuantity !== undefined && Number(product.stockQuantity) < 2))
  );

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

  // Multi-angle gallery images with crisp high resolution
  const galleryImages = useMemo(() => {
    const list = [];
    const officialGallery = Array.isArray(officialData?.galleryImages) ? officialData.galleryImages : [];
    const productGallery = Array.isArray(product?.galleryImages) ? product.galleryImages : [];

    // Prioritize official gallery studio shots if available, or product gallery
    const candidateImages = productGallery.length > 1
      ? productGallery
      : officialGallery.length > 0
        ? officialGallery
        : productGallery;

    candidateImages.forEach((img) => {
      const clean = getHighResImageUrl(img);
      if (clean && !list.includes(clean)) list.push(clean);
    });

    const cleanProductImg = getHighResImageUrl(product?.image || product?.img);
    if (cleanProductImg && !list.includes(cleanProductImg)) {
      list.unshift(cleanProductImg);
    }

    // Guarantee multi-view thumbnails matching official web style even if single image
    if (list.length === 1 && cleanProductImg) {
      list.push(cleanProductImg);
      list.push(cleanProductImg);
      list.push(cleanProductImg);
    }

    if (list.length === 0) {
      list.push('https://image.atomy.com/IN/goods/D00101/org/085/260326000051085.jpg');
      list.push('https://image.atomy.com/IN/goods/D00101/D00101_01.jpg');
      list.push('https://image.atomy.com/IN/goods/D00101/D00101_02.jpg');
    }
    return list;
  }, [product, officialData]);

  const activeMainImg = getHighResImageUrl(galleryImages[currentImgIdx] || galleryImages[0]);

  const [isViewAllHovered, setIsViewAllHovered] = useState(false);
  const [isExpandHovered, setIsExpandHovered] = useState(false);

  const productCategoryKey = useMemo(() => {
    return resolveTargetCategoryKey(product) || (product?.category || '').toLowerCase() || 'all_products';
  }, [product]);

  // Related products list strictly matching the selected product's category
  const relatedProducts = useMemo(() => {
    const currentId = String(product.id || '');
    const getCat = (p) => resolveTargetCategoryKey(p) || (p?.category || '').toLowerCase();
    let matches = ALL_PRODUCTS.filter(
      (p) => String(p.id) !== currentId && getCat(p) === productCategoryKey
    );
    if (matches.length === 0 && productCategoryKey === 'hemohim') {
      matches = ALL_PRODUCTS.filter(
        (p) => String(p.id) !== currentId && getCat(p) === 'health'
      );
    }
    return matches.slice(0, 8);
  }, [product, productCategoryKey]);

  const handlePrevImage = () => {
    setCurrentImgIdx((prev) => (prev > 0 ? prev - 1 : 0));
  };

  const handleNextImage = () => {
    setCurrentImgIdx((prev) => (prev < galleryImages.length - 1 ? prev + 1 : prev));
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Check out ${product.name} on Atomy India: ₹ ${formatInr(activePrice)} (+${pv.toLocaleString()} PV)`,
      });
    } catch (e) { }
  };

  return (
    <View style={styles.root}>
      {/* 1. Official Cyan Top Navbar */}
      <View style={styles.headerBar}>
        <TouchableOpacity
          style={styles.headerBtn}
          onPress={onNavigateBack}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
        </TouchableOpacity>

        <Text style={styles.headerTitle} numberOfLines={1}>
          Product Details
        </Text>

        <View style={styles.headerActionsRight}>
          <TouchableOpacity
            style={styles.headerBtn}
            onPress={handleShare}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="share-social-outline" size={20} color="#FFFFFF" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.headerBtn}
            onPress={() => onToggleFavorite && onToggleFavorite(product)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons
              name={isFavorite ? 'heart' : 'heart-outline'}
              size={22}
              color={isFavorite ? '#EF4444' : '#FFFFFF'}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.headerCartBtn}
            onPress={onNavigateCart}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="cart-outline" size={23} color="#FFFFFF" />
            {cartCount > 0 && (
              <View style={styles.cartBadge}>
                <Text style={styles.cartBadgeText}>{cartCount > 99 ? '99+' : cartCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.mainScrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 2. Seamless Hero Image Area (Direct on White Page) */}
        <View style={styles.heroImageSection}>
          {/* GST Reduced Badge */}
          {product.gstReduced && (
            <View style={styles.gstBadgePill}>
              <Text style={styles.gstBadgePillText}>GST REDUCED (5%)</Text>
            </View>
          )}

          {/* Prev Arrow Overlay */}
          {currentImgIdx > 0 && (
            <TouchableOpacity style={styles.imgNavBtnPrev} onPress={handlePrevImage} activeOpacity={0.8}>
              <Ionicons name="chevron-back" size={22} color="#334155" />
            </TouchableOpacity>
          )}

          {/* Hero Image (view modal opens only via the expand button) */}
          <View style={styles.heroImageTouchable}>
            <Image
              key={`hero-${currentImgIdx}-${activeMainImg}`}
              source={{ uri: activeMainImg }}
              style={styles.heroImage}
              resizeMode="contain"
            />
          </View>

          {/* Next Arrow Overlay */}
          {currentImgIdx < galleryImages.length - 1 && (
            <TouchableOpacity style={styles.imgNavBtnNext} onPress={handleNextImage} activeOpacity={0.8}>
              <Ionicons name="chevron-forward" size={22} color="#334155" />
            </TouchableOpacity>
          )}

          {/* Pagination Pill (e.g. 1/6) */}
          <View style={styles.imgCounterPill}>
            <Text style={styles.imgCounterPillText}>
              {currentImgIdx + 1}/{galleryImages.length}
            </Text>
          </View>

          {/* Fullscreen Expand Button */}
          <TouchableOpacity
            style={styles.imgExpandBtn}
            onPress={() => {
              setModalImgIdx(currentImgIdx);
              setIsImgModalOpen(true);
            }}
            activeOpacity={0.8}
          >
            <Ionicons name="expand-outline" size={17} color="#475569" />
          </TouchableOpacity>
        </View>

        {/* Thumbnail Strip */}
        {galleryImages.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.thumbStrip}
          >
            {galleryImages.map((uri, idx) => {
              const isSelected = idx === currentImgIdx;
              return (
                <TouchableOpacity
                  key={`thumb-${idx}-${uri}`}
                  style={[styles.thumbItem, isSelected && styles.thumbItemActive]}
                  onPress={() => setCurrentImgIdx(idx)}
                  activeOpacity={0.8}
                >
                  <Image source={{ uri }} style={styles.thumbImg} resizeMode="contain" />
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* 3. Product Details Area */}
        <View style={styles.pageBodyContent}>
          {/* Top Review Rating & Tools Row */}
          <View style={styles.topMetaRow}>
            <TouchableOpacity
              style={styles.reviewSummaryLeft}
              onPress={() => {
                setActiveTab('review');
                scrollRef.current?.scrollTo({ y: 750, animated: true });
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="star" size={15} color={reviewsCount > 0 ? '#DE7921' : '#94A3B8'} />
              <Text style={styles.ratingNum}>{ratingValue}</Text>
              <Text style={styles.reviewsCountText}>
                {reviewsCount} no(s) <Text style={styles.reviewUnderline}>Review</Text>
              </Text>
            </TouchableOpacity>

            <View style={styles.actionIconsRight}>
              <TouchableOpacity
                style={styles.iconToolBtn}
                onPress={() => onToggleFavorite && onToggleFavorite(product)}
              >
                <Ionicons
                  name={isFavorite ? 'heart' : 'heart-outline'}
                  size={20}
                  color={isFavorite ? '#EF4444' : '#1E293B'}
                />
              </TouchableOpacity>
              <TouchableOpacity style={styles.iconToolBtn} onPress={handleShare}>
                <Ionicons name="share-social-outline" size={20} color="#1E293B" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Free Delivery Bordered Pill & Dynamic Hashtags (from Admin section) */}
          {(() => {
            const isFreeDeliv = Boolean(product.freeDelivery || product.isFreeDelivery);
            const tagList = Array.isArray(product.tags)
              ? product.tags
              : typeof product.tags === 'string' && product.tags.trim()
                ? product.tags.split(',').map((t) => t.trim()).filter(Boolean)
                : [];
            const cleanTags = tagList
              .map((t) => (String(t).startsWith('#') ? String(t) : `#${String(t)}`))
              .filter((t) => {

                const upper = String(t).toUpperCase().replace(/^#/, '').trim();

                if (upper.includes('FREE DELIVERY') || upper.includes('FREE_DELIVERY')) return false;

                const blacklist = [

                  'HOME', 'ORALCARE', 'HAIRCARE', 'NEWARRIVAL', 'MAKEUPESSENTIAL', 'BRIGHTENING',

                  'SUNPROTECTION', 'DAILYCARE', 'POPULAR', 'NEW LAUNCH', 'BEST SELLER', 'BEAUTY',

                  'HEALTH', 'PERSONAL CARE', 'OTHERS'

                ];

                return !blacklist.includes(upper);

              });

            if (!isFreeDeliv && cleanTags.length === 0) return null;

            return (
              <View style={styles.badgeLine}>
                {isFreeDeliv ? (
                  <View style={styles.freeDelivPillWrap}>
                    <Text style={styles.freeDelivPill}>Free Delivery</Text>
                  </View>
                ) : null}
                {cleanTags.map((tag, idx) => {
                  const isGst = tag.toUpperCase().includes('GST');
                  return (
                    <View
                      key={idx}
                      style={[styles.hashtagPillWrap, isGst && styles.gstHashtagPillWrap]}
                    >
                      <Text
                        style={[styles.hashtagPillText, isGst && styles.gstHashtagPillText]}
                      >
                        {tag}
                      </Text>
                    </View>
                  );
                })}
              </View>
            );
          })()}

          {/* Official Product Title */}
          <Text style={styles.officialTitle}>{product.name}</Text>

          {/* 4. EXACT PRICE ROW MATCHING USER SCREENSHOT: ₹2,701 3884 ⓘ [ ₹1183 off ] */}
          <View style={styles.customPriceHeroRow}>
            <Text style={styles.heroCurrentPrice}>₹{formatInrWhole(activePrice)}</Text>

            {hasOffer && (
              <View style={styles.mrpAndInfoWrap}>
                <Text style={styles.heroMrpStrikethrough}>{formatInrWhole(mrp)}</Text>

                {/* Touch info icon to trigger the Price & Tax Breakdown Modal */}
                <TouchableOpacity
                  style={styles.infoIconCircleBtn}
                  onPress={() => setIsTaxModalOpen(true)}
                  activeOpacity={0.7}
                  hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                >
                  <Text style={styles.infoIconChar}>ⓘ</Text>
                </TouchableOpacity>
              </View>
            )}

            {hasOffer && (
              <View style={styles.slantedDiscountTag}>
                <Text style={styles.slantedDiscountTagText}>
                  ₹{formatInrWhole(savingsAmount)} off
                </Text>
              </View>
            )}

            <View style={styles.pvBadgePill}>
              <Ionicons name="sparkles" size={13} color="#08267E" />
              <Text style={styles.pvBadgePillText}>{pv.toLocaleString('en-IN')} PV</Text>
            </View>
          </View>

          {/* 5. Membership DP Hint right below the price row */}
          <View style={styles.pvAndMemberSection}>
            {!isMember ? (
              <TouchableOpacity
                onPress={onJoinMemberPress}
                activeOpacity={0.8}
                style={styles.joinMemberHintWrap}
              >
                <Text style={styles.joinMemberHintText}>
                  Join Membership to get the Distributor Price
                </Text>
                <Ionicons name="chevron-forward" size={14} color="#16a34a" />
              </TouchableOpacity>
            ) : (
              <View style={styles.activeMemberAppliedWrap}>
                <Ionicons name="checkmark-circle" size={14} color="#059669" />
                <Text style={styles.activeMemberAppliedText}>
                  Distributor Price Applied (Member Benefit)
                </Text>
              </View>
            )}
          </View>

          {/* Product Number Line */}
          <Text style={styles.productNumberLine}>Product number {product.id || 'D00101'}</Text>

          {/* 6. SOCIAL PROOF STATS: SYNCHRONIZED REAL-TIME WITH FAVORITES & CARDS */}
          {(() => {
            const stats = getProductStats(product, isFavorite, favorites);
            return (
              <View style={styles.verticalStatsList}>
                <View style={styles.verticalStatRow}>
                  <View style={styles.statIconWrap}>
                    <Ionicons name="document-text" size={17} color="#08267E" />
                  </View>
                  <Text style={styles.verticalStatLabel}>
                    <Text style={styles.verticalStatBold}>{stats.purchased.toLocaleString('en-IN')}</Text> Purchased
                  </Text>
                </View>

                <View style={styles.verticalStatRow}>
                  <View style={styles.statIconWrap}>
                    <Ionicons name="bag" size={17} color="#08267E" />
                  </View>
                  <Text style={styles.verticalStatLabel}>
                    <Text style={styles.verticalStatBold}>{stats.addedToCart.toLocaleString('en-IN')}</Text> Added to cart
                  </Text>
                </View>
              </View>
            );
          })()}

          {/* Regional Delivery Hub & Inventory Status */}
          <View style={[styles.regionalStockBanner, isOutOfDelivery ? styles.regionalStockOut : styles.regionalStockIn]}>
            <Ionicons
              name={isOutOfDelivery ? 'alert-circle' : 'location'}
              size={15}
              color={isOutOfDelivery ? '#DC2626' : '#16A34A'}
              style={{ marginRight: 6 }}
            />
            <Text style={[styles.regionalStockText, isOutOfDelivery ? styles.regionalStockTextOut : styles.regionalStockTextIn]}>
              {isOutOfDelivery
                ? `Out of stock in your area (PIN ${product.regionalPincode || '110001'} • ${product.regionalHubName || 'Regional Hub'})`
                : `In Stock at ${product.regionalHubName || 'Central Logistics Hub'} (PIN ${product.regionalPincode || '110001'}) • Fast Regional Dispatch`}
            </Text>
          </View>

          {/* Quantity Selector */}
        </View>

        {/* 7. 4-Tab Navigation Bar (Equal Spacing between all sections) */}
        <View style={styles.tabsBar}>
          {[
            { id: 'details', label: 'Details' },
            { id: 'review', label: `Review(${reviewsCount})` },
            { id: 'payment', label: 'Payment/Delivery' },
            { id: 'return', label: 'Return/Exchange' },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.tabNavBtn, active && styles.tabNavBtnActive]}
                onPress={() => setActiveTab(tab.id)}
                activeOpacity={0.8}
              >
                <Text
                  style={[styles.tabNavBtnText, active && styles.tabNavBtnTextActive]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 8. Tab Content Body */}
        <View style={styles.tabContentPanel}>
          {/* TAB 1: DETAILS */}
          {activeTab === 'details' && (
            <View style={styles.tabPane}>
              <TouchableOpacity
                style={styles.accordionHeader}
                onPress={() => setIsProductInfoOpen(!isProductInfoOpen)}
                activeOpacity={0.8}
              >
                <Text style={styles.accordionTitle}>Product information</Text>
                <Ionicons
                  name={isProductInfoOpen ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color="#64748B"
                />
              </TouchableOpacity>

              {isProductInfoOpen && (
                <View style={styles.specsTableContainer}>
                  <View style={styles.specsTable}>
                    {/* Generic Name (Rendered first for Beauty / Cosmetics / Skincare) */}
                    {isGenericNameFirst &&
                      renderSpecRow('generic_name', 'Generic Name', config.specs?.genericName || genericName)}

                    {/* Brand Exported By */}
                    {renderSpecRow(
                      'brand',
                      'Brand Exported By',
                      config.specs?.brandExportedBy ||
                        'Atomy Co., Ltd., 2148-21, Baekjemunhwa-ro, Gongju-si, Chungcheongnam-do (South Korea)'
                    )}

                    {/* Manufacturer Name & Address */}
                    {renderSpecRow(
                      'manufacturer',
                      'Manufacturer Name and address',
                      config.specs?.manufacturer ||
                        'Kolmar Korea Co., Ltd., 12-11, Deokgogae-gil, Jeonui-myeon, Sejong-si, Republic of Korea'
                    )}

                    {/* Imported & Marketed by */}
                    {renderSpecRow(
                      'imported',
                      'Imported and Marketed by',
                      config.specs?.importedMarketedBy ||
                        'Atomy Enterprise India Pvt. Ltd.\nL-19, LGF, Kalkaji, New Delhi-110 019, India'
                    )}

                    {/* Country of origin */}
                    {renderSpecRow(
                      'origin',
                      'Country of origin',
                      config.specs?.countryOfOrigin || 'Republic of Korea'
                    )}

                    {/* Generic Name (Rendered after Country of Origin for Non-Beauty) */}
                    {!isGenericNameFirst &&
                      renderSpecRow('generic_name', 'Generic Name', config.specs?.genericName || genericName)}

                    {/* Directions / How to use */}
                    {renderSpecRow('directions', 'Directions', config.specs?.directions)}

                    {/* Net Volume / Quantity */}
                    {renderSpecRow(
                      'net_volume',
                      'Net Volume / Quantity',
                      config.specs?.netVolume ||
                        officialData?.volumeDesc ||
                        'Standard Factory Sealed Retail Pack'
                    )}

                    {/* Product Type */}
                    {renderSpecRow(
                      'product_type',
                      'Product Type',
                      config.specs?.productType || 'Consumer Daily Essential'
                    )}

                    {/* Storage Advice */}
                    {renderSpecRow(
                      'storage',
                      'Storage Advice',
                      config.specs?.storage ||
                        'Store in a cool, dry place away from direct sunlight.'
                    )}

                    {/* Caution */}
                    {renderSpecRow('cautions', 'Caution', config.specs?.cautions)}

                    {/* Expiration */}
                    {renderSpecRow('expiration', 'Expiration', config.specs?.expiration)}

                    {/* License Number / FSSAI / CDSCO */}
                    {renderSpecRow(
                      'license',
                      config.specs?.licenseLabel ||
                        (config.specs?.licenseNumber?.startsWith('FSSAI')
                          ? 'FSSAI Lic. No.'
                          : 'License / Reg. No.'),
                      config.specs?.licenseNumber
                    )}

                    {/* Ingredients */}
                    {renderSpecRow('ingredients', 'Ingredients', config.specs?.ingredients)}

                    {/* Contact Us */}
                    {renderSpecRow(
                      'contact',
                      'For feedback or complaints, Contact us at',
                      config.specs?.contact ||
                        'Atomy Enterprise India Pvt. Ltd.\nAddress: 801-802, 8th floor, Magnum Tower – 2, Sector – 58, Golf Course Ext. Road, Gurgaon 122 011, Haryana, India\nEmail us at: atomy_in@atomypark.com\nTel.No.: +91-124- 695-9000',
                      !videoInfo?.youtubeUrl
                    )}

                    {/* Video link */}
                    {videoInfo?.youtubeUrl && (
                      <View style={[styles.specTableRow, { borderBottomWidth: 0 }]}>
                        <View style={[styles.specTableTh, styles.specVideoTh]}>
                          <Text style={[styles.specThText, styles.specVideoThText]}>Video link :</Text>
                        </View>
                        <View style={styles.specTableTd}>
                          <TouchableOpacity
                            activeOpacity={0.7}
                            onPress={() => Linking.openURL(videoInfo.youtubeUrl)}
                            style={styles.specVideoLinkBtn}
                          >
                            <Ionicons name="logo-youtube" size={18} color="#FF0000" style={{ marginRight: 6, flexShrink: 0 }} />
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <Text style={styles.specVideoLinkUrl}>
                                {videoInfo.youtubeUrl}
                              </Text>
                              {videoInfo.videoTitle && (
                                <Text style={styles.specVideoLinkSub}>
                                  {videoInfo.videoTitle}
                                </Text>
                              )}
                            </View>
                            <Ionicons name="open-outline" size={14} color="#08267E" style={{ marginLeft: 6, flexShrink: 0 }} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}
                  </View>

                  {/* Expanded Brochure / Website Official HTML + Video Content */}
                  {isExpandedBrochure && (() => {
                    if (officialData?.goodsDescHtml) {
                      if (Platform.OS === 'web') {
                        return (
                          <View style={styles.brochureImagesContainer}>
                            <style>{`
                              .pdp-mobile-html-brochure,
                              .pdp-mobile-html-brochure * {
                                max-width: 100% !important;
                                box-sizing: border-box !important;
                              }
                              .pdp-mobile-html-brochure {
                                width: 100%;
                                overflow-x: hidden;
                                padding: 8px;
                                background: #ffffff;
                                font-family: inherit;
                                font-size: 13.5px;
                                line-height: 1.55;
                                color: #1e293b;
                                word-break: break-word;
                                overflow-wrap: anywhere;
                              }
                              .pdp-mobile-html-brochure img {
                                width: 100% !important;
                                height: auto !important;
                                display: block !important;
                                margin: 0 auto;
                              }
                              .pdp-mobile-html-brochure video,
                              .pdp-mobile-html-brochure iframe {
                                width: 100% !important;
                                max-width: 100% !important;
                                height: auto !important;
                                border-radius: 8px;
                                display: block !important;
                                margin: 12px auto;
                              }
                              .pdp-mobile-html-brochure table {
                                width: 100% !important;
                                table-layout: fixed !important;
                                border-collapse: collapse;
                              }
                              .pdp-mobile-html-brochure td,
                              .pdp-mobile-html-brochure th {
                                word-break: break-word !important;
                                overflow-wrap: anywhere !important;
                              }
                            `}</style>
                            <div
                              className="pdp-mobile-html-brochure"
                              dangerouslySetInnerHTML={{ __html: officialData.goodsDescHtml }}
                            />
                          </View>
                        );
                      }
                      return (
                        <View style={styles.brochureImagesContainer}>
                          <NativeHtmlBrochure html={officialData.goodsDescHtml} />
                        </View>
                      );
                    }

                    const embeddedVideoUrls = extractHtmlVideoUrls(officialData?.goodsDescHtml);
                    const validBrochures = (officialData?.brochureImages || [])
                      .filter((bUri) => {
                        const lower = (bUri || '').toLowerCase();
                        if (lower.endsWith('.mp4') || lower.endsWith('.webm')) return false;
                        if (lower.includes('dc-alogo1-blue.png') || lower.includes('dc-quality-seal.png')) return false;
                        if (lower.includes('detail_d00217_0001.png')) return false;
                        if (lower.includes('detail_d01513_0001.jpg')) return false;
                        if (lower.includes('detail_d04086_0001.jpg')) return false;
                        return true;
                      })
                      .map((bUri) => getHighResImageUrl(bUri));

                    const displayImages = validBrochures.length > 0 ? validBrochures : galleryImages;

                    return (displayImages && displayImages.length > 0) || embeddedVideoUrls.length > 0 ? (
                      <View style={styles.brochureImagesContainer}>
                        {embeddedVideoUrls.map((vUrl, vIdx) => (
                          <TouchableOpacity
                            key={`embedded-vid-${vIdx}`}
                            activeOpacity={0.85}
                            onPress={() => Linking.openURL(vUrl)}
                            style={styles.nativeVideoLinkCard}
                          >
                            <Ionicons name="play-circle" size={24} color="#08267E" />
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <Text style={styles.nativeVideoTitle}>Watch Product Video {embeddedVideoUrls.length > 1 ? vIdx + 1 : ''}</Text>
                              <Text style={styles.nativeVideoSub} numberOfLines={1}>{vUrl}</Text>
                            </View>
                            <Ionicons name="open-outline" size={16} color="#08267E" />
                          </TouchableOpacity>
                        ))}
                        {displayImages.length > 0 && (
                          <View style={styles.brochureZoomHint}>
                            <Ionicons name="search-outline" size={14} color="#08267E" />
                            <Text style={styles.brochureZoomHintText}>
                              Tap any brochure section to view in High-Definition Zoom
                            </Text>
                          </View>
                        )}
                        {displayImages.map((bUri, bIdx) => (
                          <AutoHeightBrochureImage
                            key={`brochure-${bIdx}`}
                            uri={bUri}
                            onPressZoom={(src) => setZoomBrochureSource(src)}
                          />
                        ))}
                      </View>
                    ) : null;
                  })()}

                  <Pressable
                    onHoverIn={() => setIsExpandHovered(true)}
                    onHoverOut={() => setIsExpandHovered(false)}
                    onPress={() => setIsExpandedBrochure(!isExpandedBrochure)}
                    style={({ pressed, hovered }) => {
                      const active = hovered || isExpandHovered || pressed;
                      return [
                        styles.expandDetailsBtn,
                        Platform.OS === 'web' && { transition: 'all 0.2s ease', cursor: 'pointer' },
                        active && styles.expandDetailsBtnActive,
                      ];
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={isExpandedBrochure ? 'Collapse product details' : 'Expand product details'}
                  >
                    {({ pressed, hovered }) => {
                      const active = hovered || isExpandHovered || pressed;
                      return (
                        <View style={styles.expandDetailsBtnInner}>
                          <Text
                            style={[
                              styles.expandDetailsBtnText,
                              active && styles.expandDetailsBtnTextActive,
                            ]}
                          >
                            {isExpandedBrochure ? 'Show Less Details' : 'Expand Product Details'}
                          </Text>
                          <Ionicons
                            name={isExpandedBrochure ? 'chevron-up' : 'chevron-down'}
                            size={16}
                            color={active ? '#FFFFFF' : '#08267E'}
                          />
                        </View>
                      );
                    }}
                  </Pressable>
                </View>
              )}
            </View>
          )}

          {/* TAB 2: REVIEW */}
          {activeTab === 'review' && (
            <View style={styles.tabPane}>
              {reviewsCount > 0 ? (
                <>
                  <View style={styles.reviewsSummaryHeader}>
                    <Text style={styles.overallScore}>{ratingValue}</Text>
                    <View style={styles.starsRow}>
                      {[...Array(5)].map((_, i) => (
                        <Ionicons key={i} name="star" size={17} color="#F59E0B" />
                      ))}
                    </View>
                    <Text style={styles.totalRatingsText}>
                      Based on {reviewsCount} Verified Customer Review{reviewsCount > 1 ? 's' : ''}
                    </Text>

                    <View style={styles.ratingsBarsList}>
                      {starDistribution.map(({ star, percent }) => (
                        <View key={star} style={styles.barRow}>
                          <Text style={styles.barRowLabel}>{star} Star</Text>
                          <View style={styles.barTrack}>
                            <View style={[styles.barFill, { width: `${percent}%` }]} />
                          </View>
                          <Text style={styles.barRowPercent}>{percent}%</Text>
                        </View>
                      ))}
                    </View>
                  </View>

                  <View style={styles.reviewsStream}>
                    {productReviews.map((r, idx) => (
                      <View key={r.id || idx} style={styles.singleReviewCard}>
                        <View style={styles.reviewTopRow}>
                          <Text style={styles.reviewerName}>
                            {r.customerName || r.author || r.reviewer || r.name || 'Verified Customer'}
                          </Text>
                          <View style={styles.verifiedBadge}>
                            <Ionicons name="checkmark-circle" size={13} color="#10B981" />
                            <Text style={styles.verifiedBadgeText}>Verified Customer</Text>
                          </View>
                        </View>
                        {r.title ? (
                          <Text style={styles.reviewHeadlineText}>{r.title}</Text>
                        ) : null}
                        <View style={styles.reviewStarsRow}>
                          <View style={styles.reviewStars}>
                            {[...Array(Number(r.rating) || 5)].map((_, i) => (
                              <Ionicons key={i} name="star" size={13} color="#F59E0B" />
                            ))}
                          </View>
                          <Text style={styles.reviewDateText}>
                            {r.formattedDate || r.date || 'Recent'}
                          </Text>
                        </View>
                        <Text style={styles.reviewBody}>
                          {r.comment || r.body || r.text || ''}
                        </Text>
                      </View>
                    ))}
                  </View>
                </>
              ) : (
                <View style={styles.emptyReviewsContainer}>
                  <View style={styles.emptyReviewsIconCircle}>
                    <Ionicons name="chatbubbles-outline" size={38} color="#94A3B8" />
                  </View>
                  <Text style={styles.emptyReviewsTitle}>No Reviews Yet</Text>
                  <Text style={styles.emptyReviewsDesc}>
                    There are currently no reviews for this product. Be the first verified customer to share your experience!
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* TAB 3: PAYMENT / DELIVERY */}
          {activeTab === 'payment' && (
            <View style={styles.tabPane}>
              {/* 1. Standard Doorstep Delivery (Within 48 Hours / 2 Days) */}
              <View style={styles.deliveryInfoCard}>
                <View style={styles.deliveryCardHeader}>
                  <View style={styles.deliveryIconBadge}>
                    <Ionicons name="bicycle-outline" size={20} color="#08267E" />
                  </View>
                  <View style={styles.deliveryHeaderTextWrap}>
                    <Text style={styles.deliveryCardTitle}>PIN Code Doorstep Delivery</Text>
                    <View style={styles.deliveryTimePill}>
                      <Ionicons name="time-outline" size={13} color="#08267E" />
                      <Text style={styles.deliveryTimePillText}>Within 48 Hours (2 Days)</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.deliveryBullets}>
                  <View style={styles.deliveryBulletRow}>
                    <Ionicons name="checkmark-circle" size={16} color="#08267E" style={styles.deliveryBulletIcon} />
                    <Text style={styles.deliveryBulletText}>
                      Delivered directly within <Text style={styles.deliveryBold}>48 hours (within 2 days)</Text> across all serviceable PIN codes from your nearest regional hub.
                    </Text>
                  </View>
                  <View style={styles.deliveryBulletRow}>
                    <Ionicons name="checkmark-circle" size={16} color="#08267E" style={styles.deliveryBulletIcon} />
                    <Text style={styles.deliveryBulletText}>
                      Free doorstep delivery on orders above <Text style={styles.deliveryBold}>₹ 4,500.00</Text>.
                    </Text>
                  </View>
                </View>
              </View>

              {/* 2. Direct Hub Pickup (No Delivery Fee • Collect Within 1 Day) */}
              <View style={[styles.deliveryInfoCard, styles.pickupInfoCard]}>
                <View style={styles.deliveryCardHeader}>
                  <View style={[styles.deliveryIconBadge, styles.pickupIconBadge]}>
                    <Ionicons name="storefront-outline" size={20} color="#047857" />
                  </View>
                  <View style={styles.deliveryHeaderTextWrap}>
                    <Text style={styles.deliveryCardTitle}>Direct Hub Pickup</Text>
                    <View style={[styles.deliveryTimePill, styles.pickupBadgePill]}>
                      <Ionicons name="pricetag-outline" size={13} color="#047857" />
                      <Text style={[styles.deliveryTimePillText, styles.pickupBadgeText]}>
                        No Delivery Fee • Collect in 1 Day
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.deliveryBullets}>
                  <View style={styles.deliveryBulletRow}>
                    <Ionicons name="checkmark-circle" size={16} color="#059669" style={styles.deliveryBulletIcon} />
                    <Text style={styles.deliveryBulletText}>
                      <Text style={styles.deliveryBold}>₹ 0 Delivery Fee</Text> regardless of order value when you choose Direct Hub Pickup.
                    </Text>
                  </View>
                  <View style={styles.deliveryBulletRow}>
                    <Ionicons name="checkmark-circle" size={16} color="#059669" style={styles.deliveryBulletIcon} />
                    <Text style={styles.deliveryBulletText}>
                      Orders are packed and ready for collection <Text style={styles.deliveryBold}>within 1 day (24 hours)</Text> — please visit your assigned hub directly to pick up your order.
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          )}

          {/* TAB 4: RETURN / EXCHANGE */}
          {activeTab === 'return' && (
            <View style={styles.tabPane}>
              <View style={styles.atomyBlock}>
                <Text style={styles.atomyTitle}>Return / Exchange Policy</Text>
                <Text style={styles.atomyListItem}>
                  • 30-Day Money-Back Guarantee for sealed products in original saleable condition.
                </Text>
                <Text style={styles.atomyListItem}>
                  • Contact Customer Support at 0124-695-9000 or email atomy_in@atomypark.com to
                  initiate return pickup.
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* 9. RELATED PRODUCTS SECTION (Down Where the Related Product List is) */}
        {relatedProducts.length > 0 && (
          <View style={styles.relatedSection}>
            <View style={styles.relatedHeaderRow}>
              <View style={styles.relatedHeaderTextCol}>
                <Text style={styles.relatedSectionTitle}>Related Products</Text>
                <Text style={styles.relatedSectionSubtitle}>
                  Customers who viewed this item also explored
                </Text>
              </View>
              {onViewAllCategory && (
                <Pressable
                  onHoverIn={() => setIsViewAllHovered(true)}
                  onHoverOut={() => setIsViewAllHovered(false)}
                  onPress={() => onViewAllCategory(productCategoryKey)}
                  style={({ pressed, hovered }) => {
                    const active = hovered || isViewAllHovered || pressed;
                    return [
                      styles.relatedViewAllBtn,
                      Platform.OS === 'web' && { transition: 'all 0.2s ease', cursor: 'pointer' },
                      active && styles.relatedViewAllBtnActive,
                    ];
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="View all products in this category"
                >
                  {({ pressed, hovered }) => {
                    const active = hovered || isViewAllHovered || pressed;
                    return (
                      <Text
                        style={[
                          styles.relatedViewAllText,
                          active && styles.relatedViewAllTextActive,
                        ]}
                      >
                        View All
                      </Text>
                    );
                  }}
                </Pressable>
              )}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.relatedScrollContent}
            >
              {relatedProducts.map((relProd) => (
                <LandingProductCard
                  key={relProd.id}
                  product={{
                    ...relProd,
                    image: relProd.image || relProd.img,
                  }}
                  isMember={isMember}
                  isFavorite={favorites.includes(relProd.id)}
                  onToggleFavorite={onToggleFavorite}
                  onAddToCart={onAddToCart}
                  onPress={(p) => {
                    if (onSelectRelatedProduct) {
                      onSelectRelatedProduct(p);
                    }
                    scrollRef.current?.scrollTo({ y: 0, animated: true });
                  }}
                  onJoinMemberPress={onJoinMemberPress}
                  cardWidth={Math.max(162, Math.floor((Math.min(screenWidth, 640) - 44) / 2))}
                />
              ))}
            </ScrollView>
          </View>
        )}

        <View style={{ height: 110 }} />
      </ScrollView>

      {/* 10. Official Sticky Bottom Purchase Bar */}
      <View style={styles.stickyBottomBar}>
        <View style={styles.bottomPriceCol}>
          <Text style={styles.bottomPriceVal}>₹ {formatInr(activePrice)}</Text>
          <Text style={styles.bottomPvVal}>+{pv.toLocaleString('en-IN')} PV</Text>
        </View>

        <View style={styles.bottomBtnsRow}>
          <TouchableOpacity
            style={[styles.bottomCartBtn, isOutOfDelivery ? styles.bottomBtnDisabled : null]}
            onPress={() => {
              if (isOutOfDelivery) {
                Alert.alert(
                  'Out of Stock',
                  `This item is not in stock for delivery to PIN ${product.regionalPincode || '110001'}.`
                );
                return;
              }
              onAddToCart && onAddToCart(product, 1);
            }}
            activeOpacity={0.85}
          >
            <Ionicons name="cart-outline" size={18} color={isOutOfDelivery ? '#94A3B8' : '#08267E'} />
            <Text style={[styles.bottomCartBtnText, isOutOfDelivery && styles.bottomBtnTextDisabled]}>Cart</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.bottomBuyBtn, isOutOfDelivery && styles.bottomBuyBtnDisabled]}
            onPress={() => {
              if (isOutOfDelivery) {
                Alert.alert(
                  'Out of Stock',
                  `This item is not in stock for delivery to PIN ${product.regionalPincode || '110001'}.`
                );
                return;
              }
              try {
                if (onBuyNow) onBuyNow(product, 1);
              } catch (err) {
                console.warn('Buy now navigation error:', err);
              }
            }}
            activeOpacity={0.88}
          >
            <Text style={styles.bottomBuyBtnText}>{isOutOfDelivery ? 'Out of Stock' : 'Buy Now'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* PRICE & TAX BREAKDOWN POPUP MODAL (Triggered when touching the 'ⓘ' icon) */}
      <Modal visible={isTaxModalOpen} animationType="fade" transparent>
        <TouchableOpacity
          style={styles.modalBackdropOverlay}
          activeOpacity={1}
          onPress={() => setIsTaxModalOpen(false)}
        >
          <View style={styles.taxModalCard} onStartShouldSetResponder={() => true}>
            <View style={styles.taxModalHeader}>
              <View style={styles.taxModalHeaderLeft}>
                <Ionicons name="receipt-outline" size={20} color="#08267E" />
                <Text style={styles.taxModalTitle}>Price & Tax Breakdown</Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsTaxModalOpen(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            <View style={styles.taxModalBody}>
              {hasOffer && (
                <View style={styles.modalBreakdownRow}>
                  <Text style={styles.modalBreakdownLabel}>Maximum Retail Price (MRP)</Text>
                  <Text style={styles.modalBreakdownValue}>₹ {formatInr(mrp)}</Text>
                </View>
              )}

              {hasOffer && (
                <View style={styles.modalBreakdownRow}>
                  <Text style={[styles.modalBreakdownLabel, { color: '#059669' }]}>
                    Discount Savings ({discountPercent}% OFF)
                  </Text>
                  <Text style={[styles.modalBreakdownValue, { color: '#059669', fontWeight: '800' }]}>
                    - ₹ {formatInr(savingsAmount)}
                  </Text>
                </View>
              )}

              <View style={styles.modalDivider} />

              <View style={styles.modalBreakdownRow}>
                <Text style={styles.modalBreakdownLabel}>
                  {isMember ? 'Distributor Price (Base)' : 'Base Price (Excl. Tax)'}
                </Text>
                <Text style={[styles.modalBreakdownValue, { fontWeight: '800' }]}>
                  ₹ {formatInr(unitGstBase)}
                </Text>
              </View>

              <View style={styles.modalBreakdownRow}>
                <Text style={styles.modalBreakdownLabel}>
                  Goods & Services Tax ({gstRate === 5 ? 'GST 5%' : 'GST 18%'})
                </Text>
                <Text style={styles.modalBreakdownValue}>₹ {formatInr(unitGst)}</Text>
              </View>

              <View style={[styles.modalBreakdownRow, styles.modalTotalRow]}>
                <Text style={styles.modalTotalLabel}>Total Price (Incl. Tax)</Text>
                <Text style={styles.modalTotalValue}>₹ {formatInr(activePrice)}</Text>
              </View>
            </View>

            <View style={styles.taxModalNoteWrap}>
              <Ionicons name="information-circle-outline" size={16} color="#64748B" />
              <Text style={styles.taxModalNoteText}>
                All consumer taxes are officially assessed under Central & State GST rules.
              </Text>
            </View>

            <TouchableOpacity
              style={styles.taxModalCloseBtn}
              onPress={() => setIsTaxModalOpen(false)}
              activeOpacity={0.88}
            >
              <Text style={styles.taxModalCloseBtnText}>Got it</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* FULLSCREEN IMAGE MODAL */}
      <Modal visible={isImgModalOpen} animationType="fade" transparent>
        <View style={styles.imageModalBackdrop}>
          <View style={styles.imageModalHeader}>
            <Text style={styles.imageModalTitle}>
              {modalImgIdx + 1} / {galleryImages.length}
            </Text>
            <TouchableOpacity
              style={styles.imageModalCloseBtn}
              onPress={() => setIsImgModalOpen(false)}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              activeOpacity={0.8}
            >
              <Ionicons name="close" size={22} color="#0F172A" />
            </TouchableOpacity>
          </View>

          <View style={styles.imageModalCenter}>
            {modalImgIdx > 0 && (
              <TouchableOpacity
                style={styles.modalNavBtnPrev}
                onPress={() => setModalImgIdx((prev) => Math.max(0, prev - 1))}
                hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                activeOpacity={0.8}
              >
                <Ionicons name="chevron-back" size={24} color="#08267E" />
              </TouchableOpacity>
            )}

            <Image
              key={`modal-img-${modalImgIdx}-${galleryImages[modalImgIdx] || activeMainImg}`}
              source={{ uri: galleryImages[modalImgIdx] || activeMainImg }}
              style={[styles.imageModalMainImg, { width: modalImgSize, height: modalImgSize }]}
              resizeMode="contain"
            />

            {modalImgIdx < galleryImages.length - 1 && (
              <TouchableOpacity
                style={styles.modalNavBtnNext}
                onPress={() => setModalImgIdx((prev) => Math.min(galleryImages.length - 1, prev + 1))}
                hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                activeOpacity={0.8}
              >
                <Ionicons name="chevron-forward" size={24} color="#08267E" />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>

      {/* HD FULLSCREEN BROCHURE ZOOM MODAL */}
      <Modal
        visible={!!zoomBrochureSource}
        animationType="fade"
        transparent
        onRequestClose={() => setZoomBrochureSource(null)}
      >
        <View style={styles.zoomModalBackdrop}>
          <View style={styles.zoomModalHeader}>
            <View style={styles.zoomModalTitleRow}>
              <Ionicons name="expand-outline" size={18} color="#FFFFFF" />
              <Text style={styles.zoomModalTitle}>HD Brochure Zoom</Text>
            </View>
            <TouchableOpacity
              onPress={() => setZoomBrochureSource(null)}
              style={styles.zoomModalCloseBtn}
            >
              <Ionicons name="close" size={24} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          <ScrollView
            style={styles.zoomModalScroll}
            contentContainerStyle={styles.zoomModalScrollContent}
            maximumZoomScale={4}
            minimumZoomScale={1}
            showsVerticalScrollIndicator={false}
            showsHorizontalScrollIndicator={false}
          >
            {zoomBrochureSource && (
              <Image
                source={zoomBrochureSource}
                style={[styles.zoomModalImage, { width: zoomImgWidth, height: zoomImgWidth * (3730 / 750) }]}
                resizeMode="contain"
              />
            )}
          </ScrollView>
          <View style={styles.zoomModalFooter}>
            <Text style={styles.zoomModalFooterText}>
              Pinch or scroll to inspect ultra-sharp details
            </Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  headerBar: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerBtn: {
    padding: 4,
  },
  headerTitle: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 16.5,
    fontWeight: '800',
    marginLeft: 10,
    letterSpacing: -0.3,
  },
  headerActionsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerCartBtn: {
    position: 'relative',
    padding: 4,
  },
  cartBadge: {
    position: 'absolute',
    top: 0,
    right: -4,
    backgroundColor: '#EF4444',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  cartBadgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '900',
  },
  mainScrollView: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    paddingBottom: 20,
  },

  // Hero Image Section
  heroImageSection: {
    backgroundColor: '#FFFFFF',
    width: '100%',
    aspectRatio: 1.15,
    maxHeight: 420,
    minHeight: 240,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  gstBadgePill: {
    position: 'absolute',
    top: 14,
    left: 16,
    backgroundColor: '#08267E',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 4,
    zIndex: 5,
  },
  gstBadgePillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  heroImageTouchable: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroImage: {
    width: '92%',
    height: '92%',
  },
  imgNavBtnPrev: {
    position: 'absolute',
    left: 14,
    top: '50%',
    marginTop: -20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 6,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  imgNavBtnNext: {
    position: 'absolute',
    right: 14,
    top: '50%',
    marginTop: -20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 6,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  imgCounterPill: {
    position: 'absolute',
    bottom: 12,
    left: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 12,
  },
  imgCounterPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  imgExpandBtn: {
    position: 'absolute',
    bottom: 12,
    right: 16,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Thumbnails
  thumbStrip: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
  },
  thumbItem: {
    width: 60,
    height: 60,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 3,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbItemActive: {
    borderColor: '#08267E',
    backgroundColor: '#EEF2FF',
    borderWidth: 2,
  },
  thumbImg: {
    width: 52,
    height: 52,
  },

  // Page Body Content
  pageBodyContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    backgroundColor: '#FFFFFF',
  },
  topMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  reviewSummaryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  ratingNum: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  reviewsCountText: {
    fontSize: 13,
    color: '#64748B',
  },
  reviewUnderline: {
    textDecorationLine: 'underline',
    color: '#08267E',
    fontWeight: '600',
  },
  actionIconsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconToolBtn: {
    padding: 6,
    backgroundColor: '#F8FAFC',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  badgeLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  freeDelivPillWrap: {
    borderWidth: 1,
    borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  freeDelivPill: {
    fontSize: 11,
    fontWeight: '700',
    color: '#08267E',
  },
  hashtagPillWrap: {
    borderWidth: 1,
    borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  hashtagPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#08267E',
  },
  gstHashtagPillWrap: {
    borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF',
  },
  gstHashtagPillText: {
    color: '#08267E',
  },
  regionalStockBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 10,
    marginBottom: 6,
  },
  regionalStockIn: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  regionalStockOut: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  regionalStockText: {
    fontSize: 11.5,
    fontWeight: '600',
    flex: 1,
  },
  regionalStockTextIn: {
    color: '#166534',
  },
  regionalStockTextOut: {
    color: '#991B1B',
  },
  officialTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    lineHeight: 26,
    letterSpacing: -0.4,
    marginBottom: 10,
  },

  // CUSTOM PRICE HERO ROW MATCHING SCREENSHOT: ₹2,701 3884 ⓘ [ ₹1183 off ]
  customPriceHeroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    paddingVertical: 6,
  },
  heroCurrentPrice: {
    fontSize: 28,
    fontWeight: '900',
    color: '#1E293B',
    letterSpacing: -0.5,
  },
  mrpAndInfoWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  heroMrpStrikethrough: {
    fontSize: 18,
    fontWeight: '600',
    color: '#94A3B8',
    textDecorationLine: 'line-through',
  },
  infoIconCircleBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.2,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  infoIconChar: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#64748B',
    marginTop: -1,
  },
  slantedDiscountTag: {
    backgroundColor: '#15803D', // Green offer badge matching mobile theme
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 3,
    transform: [{ skewX: '-10deg' }], // Stylish slanted cut
  },
  slantedDiscountTagText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: -0.2,
    transform: [{ skewX: '10deg' }], // Unskew text for clarity
  },
  dpPricePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 4,
  },
  dpPricePillText: {
    color: '#059669',
    fontSize: 12,
    fontWeight: '800',
  },

  // PV and Membership Section right below Price Row
  pvAndMemberSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 6,
    marginBottom: 10,
    paddingVertical: 4,
  },
  pvBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  pvBadgePillText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#08267E',
  },
  joinMemberHintWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  joinMemberHintText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#16a34a',
  },
  activeMemberAppliedWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  activeMemberAppliedText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
  },

  productNumberLine: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 10,
  },

  // HORIZONTAL STATS ROW
  verticalStatsList: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    flexWrap: 'wrap',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#F1F5F9',
    columnGap: 20,
    rowGap: 6,
    marginBottom: 12,
  },
  verticalStatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statIconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  verticalStatLabel: {
    fontSize: 12,
    color: '#475569',
  },
  verticalStatBold: {
    fontWeight: '800',
    color: '#0F172A',
  },

  shippingDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 14,
  },
  shipLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  shipVal: {
    fontSize: 12,
    color: '#0F172A',
    fontWeight: '600',
  },

  // Quantity Stepper
  qtySectionWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginBottom: 14,
  },
  qtyLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  officialStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  stepperBtn: {
    width: 36,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  stepperValBox: {
    minWidth: 38,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },

  // Tabs Bar
  tabsBar: {
    flexDirection: 'row',
    width: '100%',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    marginTop: 6,
  },
  tabNavBtn: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabNavBtnActive: {
    borderBottomWidth: 2.5,
    borderBottomColor: '#08267E',
  },
  tabNavBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    textAlign: 'center',
  },
  tabNavBtnTextActive: {
    color: '#08267E',
    fontWeight: '900',
  },

  // Tab Content Panel
  tabContentPanel: {
    paddingHorizontal: 16,
    paddingTop: 16,
    backgroundColor: '#FFFFFF',
  },
  tabPane: {
    gap: 12,
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  accordionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  specsTableContainer: {
    marginTop: 10,
  },
  specsTable: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    overflow: 'hidden',
  },
  specTableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  specTableTh: {
    width: '35%',
    minWidth: 0,
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRightWidth: 1,
    borderRightColor: '#E2E8F0',
    justifyContent: 'center',
  },
  specThText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
    lineHeight: 19,
    flexShrink: 1,
    ...(Platform.OS === 'web' ? { overflowWrap: 'anywhere', wordBreak: 'break-word' } : {}),
  },
  specTableTd: {
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
    backgroundColor: '#FFFFFF',
    padding: 10,
    justifyContent: 'center',
  },
  specTdText: {
    fontSize: 13,
    fontWeight: '400',
    color: '#1E293B',
    lineHeight: 19,
    flexShrink: 1,
    ...(Platform.OS === 'web' ? { overflowWrap: 'anywhere', wordBreak: 'break-word' } : {}),
  },
  nativeVideoLinkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    margin: 10,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  nativeVideoTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#08267E',
  },
  nativeVideoSub: {
    fontSize: 11.5,
    color: '#475569',
    marginTop: 2,
  },
  brochureImagesContainer: {
    width: '100%',
    maxWidth: 750,
    alignSelf: 'center',
    marginTop: 14,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  brochureZoomHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#EEF2FF',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#C7D2FE',
  },
  brochureZoomHintText: {
    fontSize: 11,
    color: '#08267E',
    fontWeight: '600',
  },
  brochureImageWrapper: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  brochureImage: {
    width: '100%',
    backgroundColor: '#FFFFFF',
  },
  zoomModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
  },
  zoomModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 44,
    paddingBottom: 12,
    backgroundColor: '#0F172A',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  zoomModalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  zoomModalTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  zoomModalCloseBtn: {
    padding: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  zoomModalScroll: {
    flex: 1,
  },
  zoomModalScrollContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  zoomModalImage: {
    width: '100%',
  },
  zoomModalFooter: {
    backgroundColor: '#0F172A',
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  zoomModalFooterText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '500',
  },
  expandDetailsBtn: {
    marginTop: 12,
    paddingVertical: 11,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#08267E',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
  expandDetailsBtnActive: {
    backgroundColor: '#08267E',
    borderColor: '#08267E',
  },
  expandDetailsBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  expandDetailsBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#08267E',
    letterSpacing: 0.2,
  },
  expandDetailsBtnTextActive: {
    color: '#FFFFFF',
  },
  // Video Link in Product Information
  specVideoTh: {
    backgroundColor: '#FEF2F2',
  },
  specVideoThText: {
    color: '#991B1B',
  },
  specVideoLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  specVideoLinkUrl: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#08267E',
    textDecorationLine: 'underline',
  },
  specVideoLinkSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
  videoInfoFooterBar: {
    marginTop: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderLeftWidth: 4,
    borderLeftColor: '#FF0000',
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  videoInfoFooterLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  videoInfoFooterLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  videoInfoFooterCenter: {
    flex: 1,
  },
  videoInfoFooterUrl: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#08267E',
    textDecorationLine: 'underline',
  },
  videoInfoFooterTitle: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 1,
  },

  // Review Tab
  reviewsSummaryHeader: {
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  overallScore: {
    fontSize: 32,
    fontWeight: '900',
    color: '#0F172A',
  },
  starsRow: {
    flexDirection: 'row',
    gap: 3,
    marginVertical: 4,
  },
  totalRatingsText: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 10,
  },
  ratingsBarsList: {
    width: '100%',
    gap: 6,
    paddingHorizontal: 10,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  barRowLabel: {
    width: 44,
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  barTrack: {
    flex: 1,
    height: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: '#F59E0B',
  },
  barRowPercent: {
    width: 32,
    fontSize: 11,
    color: '#64748B',
    textAlign: 'right',
  },
  reviewsStream: {
    marginTop: 10,
    gap: 10,
  },
  singleReviewCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  reviewTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  reviewerName: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  verifiedBadgeText: {
    fontSize: 10.5,
    color: '#10B981',
    fontWeight: '700',
  },
  reviewHeadlineText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  reviewStarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  reviewStars: {
    flexDirection: 'row',
    gap: 2,
  },
  reviewDateText: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '500',
  },
  reviewBody: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 17,
  },

  // Policy Tabs
  atomyBlock: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  atomyTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
  },
  deliveryInfoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    shadowColor: '#08267E',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  pickupInfoCard: {
    borderColor: '#A7F3D0',
    backgroundColor: '#F8FFFC',
    shadowColor: '#059669',
  },
  deliveryCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  deliveryIconBadge: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickupIconBadge: {
    backgroundColor: '#ECFDF5',
  },
  deliveryHeaderTextWrap: {
    flex: 1,
    gap: 5,
  },
  deliveryCardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  deliveryTimePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  deliveryTimePillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#08267E',
  },
  pickupBadgePill: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  pickupBadgeText: {
    color: '#047857',
  },
  deliveryBullets: {
    gap: 9,
  },
  deliveryBulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  deliveryBulletIcon: {
    marginTop: 2,
  },
  deliveryBulletText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 20,
    color: '#334155',
    fontWeight: '500',
  },
  deliveryBold: {
    fontWeight: '800',
    color: '#0F172A',
  },
  atomyListItem: {
    fontSize: 11.5,
    color: '#475569',
    lineHeight: 18,
    marginBottom: 4,
  },
  zoneTableContainer: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 6,
    overflow: 'hidden',
    marginTop: 6,
  },
  zoneTableRowHeader: {
    flexDirection: 'row',
    backgroundColor: '#EEF2FF',
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  zoneTableRow: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  zoneTableCell: {
    fontSize: 11,
    color: '#334155',
  },
  zoneTableNote: {
    fontSize: 10.5,
    color: '#10B981',
    fontWeight: '700',
    marginTop: 6,
  },
  policyAccordionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  policyAccordionTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  policyAccordionBody: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: -4,
  },

  // 9. RELATED PRODUCTS SECTION
  relatedSection: {
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
  },
  relatedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  relatedHeaderTextCol: {
    flex: 1,
  },
  relatedViewAllBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#08267E',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  relatedViewAllBtnActive: {
    backgroundColor: '#08267E',
    borderColor: '#08267E',
  },
  relatedViewAllText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#08267E',
  },
  relatedViewAllTextActive: {
    color: '#FFFFFF',
  },
  relatedSectionTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  relatedSectionSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  relatedScrollContent: {
    paddingHorizontal: 16,
    gap: 12,
    paddingBottom: 6,
  },

  // Sticky Bottom Bar
  stickyBottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 8,
  },
  bottomPriceCol: {
    justifyContent: 'center',
    flexShrink: 1,
    marginRight: 8,
  },
  bottomPriceVal: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
  },
  bottomPvVal: {
    fontSize: 11,
    fontWeight: '800',
    color: '#08267E',
  },
  bottomBtnsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  bottomCartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#08267E',
  },
  bottomCartBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#08267E',
  },
  bottomBuyBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#08267E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBuyBtnText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  bottomBtnDisabled: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
  },
  bottomBtnTextDisabled: {
    color: '#94A3B8',
  },
  bottomBuyBtnDisabled: {
    backgroundColor: '#94A3B8',
  },

  // TAX BREAKDOWN POPUP MODAL STYLES
  modalBackdropOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  taxModalCard: {
    width: '100%',
    maxWidth: 390,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 10,
  },
  taxModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  taxModalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  taxModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  taxModalBody: {
    paddingVertical: 14,
    gap: 8,
  },
  modalBreakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  modalBreakdownLabel: {
    flex: 1,
    flexShrink: 1,
    fontSize: 12.5,
    color: '#475569',
    lineHeight: 18,
  },
  modalBreakdownValue: {
    flexShrink: 0,
    fontSize: 13.5,
    color: '#0F172A',
    fontWeight: '600',
    textAlign: 'right',
  },
  modalDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 4,
  },
  modalTotalRow: {
    borderTopWidth: 1.5,
    borderTopColor: '#E2E8F0',
    paddingTop: 8,
    marginTop: 4,
  },
  modalTotalLabel: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
  },
  modalTotalValue: {
    fontSize: 16,
    fontWeight: '900',
    color: '#08267E',
  },
  taxModalNoteWrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
    marginBottom: 16,
  },
  taxModalNoteText: {
    flex: 1,
    fontSize: 11.5,
    color: '#64748B',
    lineHeight: 16,
  },
  taxModalCloseBtn: {
    backgroundColor: '#08267E',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  taxModalCloseBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },

  // Fullscreen Modal
  imageModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'space-between',
    paddingTop: 32,
    paddingBottom: 20,
  },
  imageModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  imageModalTitle: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '800',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  imageModalCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  imageModalCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  imageModalMainImg: {
    width: '92%',
    aspectRatio: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 0, 0, 0.25)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 6,
  },
  modalNavBtnPrev: {
    position: 'absolute',
    left: 14,
    zIndex: 10,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 5,
    elevation: 3,
  },
  modalNavBtnNext: {
    position: 'absolute',
    right: 14,
    zIndex: 10,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 5,
    elevation: 3,
  },
  modalThumbStripWrap: {
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  modalThumbStrip: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  modalThumbItem: {
    width: 52,
    height: 52,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 2,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  modalThumbItemActive: {
    borderColor: '#08267E',
    borderWidth: 2,
    backgroundColor: '#FFFFFF',
  },
  modalThumbImg: {
    width: 44,
    height: 44,
  },

  // Empty Reviews State
  emptyReviewsContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 20,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginVertical: 10,
  },
  emptyReviewsIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  emptyReviewsTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
  },
  emptyReviewsDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 280,
  },
});
