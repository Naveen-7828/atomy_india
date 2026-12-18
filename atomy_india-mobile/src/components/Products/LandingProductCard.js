import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Circle } from 'react-native-svg';
import { COLORS } from '../../constants/theme';
import { GST_BADGE_IMAGE } from '../../data/mockData';
import { OFFICIAL_DISTRIBUTOR_PRICES } from '../../data/officialDistributorPrices';
import { getHighResImageUrl, FALLBACK_PRODUCT_IMG } from '../../utils/imageUtils';
import ProductRatingRow from './ProductRatingRow';
import { getProductStats } from '../../services/productStatsService';

function formatInr(val) {
  return Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function LandingProductCard({
  product,
  onPress,
  onAddToCart,
  isInCart = false,
  isFavorite = false,
  onToggleFavorite,
  cardWidth = 176,
  isMember = false,
  onJoinMemberPress,
  onReviewClick,
}) {
  const [isCartHovered, setIsCartHovered] = useState(false);
  const isPercentWidth = typeof cardWidth === 'string' && cardWidth.includes('%');
  const resolvedWidth = isPercentWidth ? cardWidth : Math.max(Number(cardWidth) || 176, 160);
  const official = product?.id && OFFICIAL_DISTRIBUTOR_PRICES ? OFFICIAL_DISTRIBUTOR_PRICES[product.id] : null;
  const rawPrice = Number(product.price) || (official ? official.dpPrice : 0);

  // Explicit database discount percent (0 means NO promotional retail discount)
  const dbDiscount = product.discountPercent !== undefined && product.discountPercent !== null && product.discountPercent !== ''
    ? Number(String(product.discountPercent).replace(/[^0-9]/g, ''))
    : 0;

  // Accurate MRP from database
  let mrp = Number(product.originalPrice || product.mrp);
  if (!mrp || mrp <= rawPrice) {
    if (official && official.mrp && official.mrp > rawPrice) {
      mrp = official.mrp;
    } else {
      mrp = rawPrice;
    }
  }

  // Official Member DP Wholesale Price (respects live Admin discounted price updates)
  const explicitDp = Number(product.dpPrice || product.distributorPrice || 0);
  const isAdminDiscounted = dbDiscount > 0 && mrp > rawPrice;
  const dpPrice =
    isAdminDiscounted && (!explicitDp || (official?.dpPrice && explicitDp === official.dpPrice))
      ? rawPrice
      : explicitDp > 0
        ? explicitDp
        : official?.dpPrice || rawPrice;

  // Point Value (PV)
  const pv = Number(product.pv !== undefined ? product.pv : (official?.pv || 0)) || Math.round(rawPrice * 4.5);

  // Active selling price: Member gets wholesale DP, guest gets retail price
  const activePrice = isMember ? dpPrice : rawPrice;

  // Real offer condition matching website: only if DB has explicit promotional discount or member getting DP discount
  const hasOffer = isMember
    ? (mrp > dpPrice)
    : (dbDiscount > 0 && mrp > activePrice);

  const discountPercent = dbDiscount > 0
    ? dbDiscount
    : (hasOffer ? Math.round(((mrp - activePrice) / mrp) * 100) : 0);

  const productTags = Array.isArray(product.tags)
    ? product.tags
    : typeof product.tags === 'string' && product.tags.trim()
      ? product.tags.split(',').map((t) => t.trim()).filter(Boolean)
      : [];

  // Regional Hub Inventory Resolution
  const stockQty = product.stockQuantity !== undefined ? Number(product.stockQuantity) : 50;
  const isOutOfStock = product.inStock === false || stockQty < 2;

  const stats = getProductStats(product, isFavorite);
  const likesCount = stats.likes;
  const isGstReduced = Boolean(
    product.gstReduced ||
    (Array.isArray(product.tags) && product.tags.some((t) => String(t).toUpperCase().includes('GST')))
  );

  const rawImg = product.image || product.img || '';
  const [retryStep, setRetryStep] = useState(0);
  const [imgLoaded, setImgLoaded] = useState(false);

  useEffect(() => {
    setRetryStep(0);
    setImgLoaded(false);
  }, [rawImg]);

  const resolvedImgUri = !rawImg
    ? FALLBACK_PRODUCT_IMG
    : retryStep === 0
      ? getHighResImageUrl(rawImg)
      : retryStep === 1
        ? getHighResImageUrl(rawImg, true)
        : FALLBACK_PRODUCT_IMG;

  return (
    <TouchableOpacity
      style={[
        styles.card,
        { width: resolvedWidth },
        isPercentWidth && { width: '100%', marginRight: 0, flex: 1 },
      ]}
      activeOpacity={0.88}
      onPress={() => onPress && onPress(product)}
    >
      {/* Product Image Area */}
      <View style={styles.imageWrapper}>
        {/* GST Reduced Flag */}
        {isGstReduced && GST_BADGE_IMAGE ? (
          <Image
            source={{ uri: GST_BADGE_IMAGE }}
            style={styles.gstBadge}
            resizeMode="contain"
          />
        ) : null}

        {/* Favorite Heart Button */}
        <TouchableOpacity
          style={styles.heartBtn}
          activeOpacity={0.7}
          onPress={() => onToggleFavorite && onToggleFavorite(product)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons
            name={isFavorite ? 'heart' : 'heart-outline'}
            size={18}
            color={isFavorite ? '#EF4444' : '#94A3B8'}
          />
        </TouchableOpacity>

        {/* Product Photo */}
        {!imgLoaded && (
          <View
            style={{
              position: 'absolute',
              top: 12,
              bottom: 12,
              left: 12,
              right: 12,
              borderRadius: 10,
              backgroundColor: '#F1F5F9',
            }}
          />
        )}
        <Image
          source={{ uri: resolvedImgUri }}
          style={[styles.productImg, isOutOfStock && styles.productImgOutOfStock]}
          resizeMode="contain"
          onLoad={() => setImgLoaded(true)}
          onError={() => {
            if (retryStep < 2) {
              setRetryStep((s) => s + 1);
            } else {
              setImgLoaded(true);
            }
          }}
        />

        {/* Out of Stock Overlay matching authentic website */}
        {isOutOfStock && (
          <View style={styles.outOfStockOverlay}>
            <View style={styles.outOfStockBadge}>
              <Text style={styles.outOfStockBadgeText}>OUT OF STOCK</Text>
            </View>
          </View>
        )}

        {/* Floating Cart Button on Product Image (expands to blue "Add to Cart" pill on hover/press) */}
        <Pressable
          onHoverIn={() => setIsCartHovered(true)}
          onHoverOut={() => setIsCartHovered(false)}
          style={({ pressed, hovered }) => {
            const isExpanded = (hovered || isCartHovered || pressed) && !isOutOfStock;
            const isActive = isInCart && !isOutOfStock;
            return [
              styles.imageCartBtn,
              Platform.OS === 'web' && { transition: 'all 0.2s ease', cursor: isOutOfStock ? 'not-allowed' : 'pointer' },
              (isActive || isExpanded) && styles.imageCartBtnInCart,
              isExpanded && styles.imageCartBtnExpanded,
              isOutOfStock && styles.imageCartBtnDisabled,
            ];
          }}
          onPress={() => {
            if (isOutOfStock) return;
            onAddToCart && onAddToCart(product);
          }}
          disabled={isOutOfStock}
          accessibilityLabel={isOutOfStock ? "Out of stock" : isInCart ? "Already in cart" : "Add to cart"}
        >
          {({ pressed, hovered }) => {
            const isExpanded = (hovered || isCartHovered || pressed) && !isOutOfStock;
            const active = (isInCart || isExpanded) && !isOutOfStock;
            const iconColor = isOutOfStock ? '#64748B' : active ? '#FFFFFF' : '#08267E';
            return (
              <View style={styles.imageCartBtnInner}>
                {isOutOfStock ? (
                  <Ionicons name="ban-outline" size={18} color="#64748B" />
                ) : (
                  <Svg
                    width={16}
                    height={16}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke={iconColor}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <Circle cx="8" cy="21" r="1" fill={iconColor} stroke={iconColor} />
                    <Circle cx="19" cy="21" r="1" fill={iconColor} stroke={iconColor} />
                    <Path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
                  </Svg>
                )}
                {isExpanded && (
                  <Text style={styles.imageCartBtnExpandedText} numberOfLines={1}>
                    {isInCart ? 'In Cart' : 'Add to Cart'}
                  </Text>
                )}
              </View>
            );
          }}
        </Pressable>
      </View>

      {/* Product Information - Authentically matching website */}
      <View style={styles.infoWrapper}>
        <Text style={styles.productName} numberOfLines={2}>
          {product.name}
        </Text>

        {/* Dynamic Database Star Ratings & Reviews Count */}
        <ProductRatingRow
          product={product}
          onPress={() => {
            if (onReviewClick) {
              onReviewClick(product);
            } else if (onPress) {
              onPress(product, 'review');
            }
          }}
        />

        {/* Price Strike Row (like website) */}
        {hasOffer ? (
          <View style={styles.priceRow}>
            <View style={styles.mrpStrikeGroup}>
              <Text style={styles.mrpLabel} maxFontSizeMultiplier={1.1}>MRP</Text>
              <Text
                style={styles.originalPrice}
                numberOfLines={1}
                maxFontSizeMultiplier={1.1}
              >
                {`₹\u00A0${formatInr(mrp)}`}
              </Text>
            </View>
            {isMember ? (
              <View style={styles.dpBadge}>
                <Text style={styles.dpBadgeText} maxFontSizeMultiplier={1.1}>Distributor Price</Text>
              </View>
            ) : (
              <View style={styles.discountBadgeWrap}>
                <Text style={styles.discountBadge} maxFontSizeMultiplier={1.1}>{discountPercent}% off</Text>
              </View>
            )}
          </View>
        ) : null}

        {/* Main Selling Price (with .00 like website) */}
        <View style={styles.mainPriceRow}>
          {!hasOffer && <Text style={styles.mrpLabelStandalone} maxFontSizeMultiplier={1.1}>MRP </Text>}
          <Text
            style={[styles.mainPrice, isMember && styles.mainPriceMember]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            maxFontSizeMultiplier={1.15}
          >
            {`₹\u00A0${formatInr(activePrice)}`}
          </Text>
        </View>

        {/* PV Note (visible directly below price like in website) */}
        <Text style={styles.pvNote}>
          {pv.toLocaleString('en-IN')} PV
        </Text>

        {/* Synchronized Like Counter with Heart Icon */}
        <TouchableOpacity
          style={styles.likesRow}
          activeOpacity={0.7}
          onPress={() => onToggleFavorite && onToggleFavorite(product)}
        >
          <Ionicons
            name={isFavorite ? 'heart' : 'heart-outline'}
            size={13}
            color={isFavorite ? '#E53935' : '#111827'}
          />
          <Text style={styles.likesText}>
            {isFavorite ? 'Wishlisted' : 'Wishlist'}
          </Text>
        </TouchableOpacity>

        {/* Regional Hub Inventory Status: Only show for Out of Stock items */}
        {isOutOfStock ? (
          <View style={styles.oosNoticeRow}>
            <Ionicons name="alert-circle" size={11} color="#DC2626" />
            <Text style={styles.oosNoticeText}>
              Out of stock at {product.regionalHubName || 'this hub'}
            </Text>
          </View>
        ) : null}

        <View style={styles.cardBottomFooter}>
          {/* Non-Member Unlock Hint Banner matching authentic website */}
          {!isMember ? (
            <TouchableOpacity
              style={styles.lockedDpBanner}
              activeOpacity={0.7}
              onPress={() => onJoinMemberPress && onJoinMemberPress(product)}
            >
              <Ionicons name="lock-closed" size={10} color="#15803D" />
              <Text style={styles.lockedDpText} numberOfLines={2}>
                Join Membership for Distributor Price
              </Text>
            </TouchableOpacity>
          ) : null}

          {/* Dynamic Badges & Hashtags (Configured by Admin) */}
          {(() => {
            const isFreeDeliv = Boolean(product.freeDelivery || product.isFreeDelivery);
            const cleanTags = productTags
              .map((t) => (t.startsWith('#') ? t : `#${t}`))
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
              <View style={styles.tagsRow}>
                {isFreeDeliv ? (
                  <View style={styles.freeDeliveryBadge}>
                    <Text style={styles.freeDeliveryText}>Free Delivery</Text>
                  </View>
                ) : null}
                {cleanTags.map((tag, idx) => {
                  const isGst = tag.toUpperCase().includes('GST');
                  return (
                    <Text key={idx} style={[styles.tagText, isGst && styles.tagGstText]}>
                      {tag}
                    </Text>
                  );
                })}
              </View>
            );
          })()}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    marginRight: 12,
    alignSelf: 'stretch',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  imageWrapper: {
    width: '100%',
    height: 165,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    padding: 8,
  },
  productImg: {
    width: '100%',
    height: '100%',
  },
  rankBadge: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: COLORS.primary, // Official Atomy Cyan Blue from website
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderBottomRightRadius: 8,
    zIndex: 2,
  },
  rankText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
    fontStyle: 'italic',
  },
  imageCartBtn: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#08267E',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#08267E',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 3,
    zIndex: 10,
  },
  imageCartBtnInCart: {
    backgroundColor: '#08267E',
    borderColor: '#08267E',
  },
  imageCartBtnExpanded: {
    width: 'auto',
    paddingHorizontal: 10,
    borderRadius: 18,
    shadowColor: '#08267E',
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  imageCartBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  imageCartBtnExpandedText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
    ...(Platform.OS === 'web' ? { whiteSpace: 'nowrap' } : {}),
  },
  gstBadge: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    width: 44,
    height: 44,
    zIndex: 2,
  },
  heartBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  infoWrapper: {
    flex: 1,
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 10,
  },
  cardBottomFooter: {
    marginTop: 'auto',
  },
  productName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1E293B',
    lineHeight: 17.5,
    minHeight: 35,
    marginBottom: 3, // No artificial gap between product name and content
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 5,
    rowGap: 3,
    marginTop: 2,
    marginBottom: 6,
    flexWrap: 'wrap',
  },
  mrpStrikeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexShrink: 0,
  },
  mrpLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  originalPrice: {
    fontSize: 11,
    color: '#64748B',
    textDecorationLine: 'line-through',
  },
  discountBadgeWrap: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 3.5,
  },
  discountBadge: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#15803D',
  },
  dpBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
    borderWidth: 0.5,
    borderColor: '#A7F3D0',
  },
  dpBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#059669',
  },
  mainPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 8, // Line spacing to PV note
  },
  mrpLabelStandalone: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    marginRight: 4,
  },
  mainPrice: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  mainPriceMember: {
    color: '#059669',
  },
  pvNote: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 10, // Line spacing to membership unlock banner
  },
  lockedDpBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 5,
    marginBottom: 9, // Line spacing to tags / delivery
    borderWidth: 0.8,
    borderColor: '#BBF7D0',
  },
  lockedDpText: {
    fontSize: 9.2,
    fontWeight: '700',
    color: '#15803D',
    lineHeight: 12.5,
    flex: 1,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  pvPill: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 4,
    borderWidth: 0.8,
    borderColor: '#BFDBFE',
  },
  pvText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primary,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 7,
  },
  tagText: {
    fontSize: 10.5,
    color: '#64748B',
    fontWeight: '500',
  },
  tagGstText: {
    color: '#64748B',
    fontWeight: '700',
  },
  freeDeliveryBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    marginBottom: 5,
  },
  freeDeliveryText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#475569',
  },
  productImgOutOfStock: {
    opacity: 0.45,
  },
  outOfStockOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
  },
  outOfStockBadge: {
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  outOfStockBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  imageCartBtnDisabled: {
    backgroundColor: '#E2E8F0',
    borderColor: '#CBD5E1',
    opacity: 0.65,
  },
  oosNoticeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
    marginBottom: 4,
  },
  oosNoticeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#DC2626',
    flex: 1,
  },
  likesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
    marginBottom: 4,
  },
  likesText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
});

export default React.memo(LandingProductCard);
