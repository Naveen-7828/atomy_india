import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';
import { OFFICIAL_DISTRIBUTOR_PRICES } from '../../data/officialDistributorPrices';
import { getHighResImageUrl, FALLBACK_PRODUCT_IMG } from '../../utils/imageUtils';
import ProductRatingRow from './ProductRatingRow';
import { getProductStats } from '../../services/productStatsService';
import { useResponsiveLayout } from '../../utils/responsive';

function formatInr(val) {
  return Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function ProductCard({
  product,
  onPress,
  onAddToCart,
  isFavorite = false,
  onToggleFavorite,
  isMember = false,
  onJoinMemberPress,
  onReviewClick,
}) {
  const { twoColCardWidth } = useResponsiveLayout();
  const rawImg = product?.image || product?.img || '';
  const [retryStep, setRetryStep] = useState(0);
  const [imgLoaded, setImgLoaded] = useState(false);

  useEffect(() => {
    setRetryStep(0);
    setImgLoaded(false);
  }, [rawImg]);

  if (!product) return null;

  const stats = getProductStats(product, isFavorite);
  const likesCount = stats.likes;

  const official = product?.id && OFFICIAL_DISTRIBUTOR_PRICES ? OFFICIAL_DISTRIBUTOR_PRICES[product.id] : null;
  const rawPrice = Number(product.price) || (official ? official.dpPrice : 1000);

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

  const imageSource = !rawImg
    ? { uri: FALLBACK_PRODUCT_IMG }
    : retryStep === 0
    ? { uri: getHighResImageUrl(rawImg) }
    : retryStep === 1
    ? { uri: getHighResImageUrl(rawImg, true) }
    : { uri: FALLBACK_PRODUCT_IMG };

  return (
    <TouchableOpacity
      style={[styles.card, { width: twoColCardWidth }]}
      activeOpacity={0.88}
      onPress={() => onPress && onPress(product)}
    >
      {/* Product Image & Badges */}
      <View style={styles.imageContainer}>
        {!imgLoaded && (
          <View
            style={{
              position: 'absolute',
              top: 10,
              bottom: 10,
              left: 10,
              right: 10,
              borderRadius: 10,
              backgroundColor: '#F1F5F9',
            }}
          />
        )}
        <Image
          source={imageSource}
          style={styles.productImage}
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

        {/* Promo / Category Badge */}
        {product.badge && (
          <View style={styles.badgePill}>
            <Text style={styles.badgeText}>{product.badge}</Text>
          </View>
        )}

        {/* Favorite Heart Button */}
        <TouchableOpacity
          style={styles.favButton}
          activeOpacity={0.7}
          onPress={() => onToggleFavorite && onToggleFavorite(product)}
        >
          <Ionicons
            name={isFavorite ? 'heart' : 'heart-outline'}
            size={18}
            color={isFavorite ? COLORS.danger : COLORS.textMuted}
          />
        </TouchableOpacity>
      </View>

      {/* Product Details */}
      <View style={styles.detailsContainer}>
        {/* PV Badge */}
        <View style={styles.pvBadge}>
          <Text style={styles.pvText}>
            {pv.toLocaleString('en-IN')} PV
          </Text>
        </View>

        {/* Product Name */}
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

        {/* Price Row */}
        {hasOffer && (
          <View style={styles.strikeRow}>
            <Text style={styles.mrpLabel}>MRP</Text>
            <Text style={styles.mrpPrice}>₹{formatInr(mrp)}</Text>
            {isMember ? (
              <View style={styles.dpBadge}>
                <Text style={styles.dpBadgeText}>Distributor Price</Text>
              </View>
            ) : (
              <View style={styles.discountBadge}>
                <Text style={styles.discountBadgeText}>{discountPercent}% off</Text>
              </View>
            )}
          </View>
        )}

        <View style={styles.priceRow}>
          <Text style={[styles.memberPrice, isMember && styles.memberPriceGreen]}>
            ₹{formatInr(activePrice)}
          </Text>
        </View>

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

        {/* Dynamic Badges & Hashtags (Configured by Admin) */}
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
            <View style={styles.tagsRow}>
              {isFreeDeliv ? (
                <View style={styles.freeDeliveryBadge}>
                  <Text style={styles.freeDeliveryText}>Free Delivery</Text>
                </View>
              ) : null}
              {cleanTags.slice(0, 2).map((tag, idx) => {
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

        {/* Non-Member Unlock Hint */}
        {!isMember && (
          <TouchableOpacity
            style={styles.lockedDpBanner}
            activeOpacity={0.7}
            onPress={() => onJoinMemberPress && onJoinMemberPress(product)}
          >
            <Ionicons name="lock-closed" size={9} color="#92400E" />
            <Text style={styles.lockedDpText} numberOfLines={2}>
              Join for Distributor Price
            </Text>
          </TouchableOpacity>
        )}

        {/* Add to Cart Quick Button */}
        <TouchableOpacity
          style={styles.addToCartBtn}
          activeOpacity={0.8}
          onPress={() => onAddToCart && onAddToCart(product)}
        >
          <Ionicons name="cart-outline" size={15} color="#FFFFFF" />
          <Text style={styles.addToCartText}>Add to Cart</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  imageContainer: {
    width: '100%',
    aspectRatio: 1.05,
    backgroundColor: '#FFFFFF',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  badgePill: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: COLORS.navy,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  favButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  detailsContainer: {
    padding: 10,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  pvBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginBottom: 6,
  },
  pvText: {
    color: COLORS.pvBlue,
    fontSize: 10,
    fontWeight: '800',
  },
  productName: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textDark,
    lineHeight: 16.5,
    minHeight: 33,
    marginBottom: 4,
  },
  strikeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: 4,
    rowGap: 3,
    marginBottom: 2,
  },
  mrpLabel: {
    fontSize: 10,
    color: '#94A3B8',
    fontWeight: '600',
  },
  mrpPrice: {
    fontSize: 11,
    color: COLORS.textMuted,
    textDecorationLine: 'line-through',
  },
  dpBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  dpBadgeText: {
    fontSize: 9,
    color: '#059669',
    fontWeight: '800',
  },
  discountBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
  },
  discountBadgeText: {
    fontSize: 9,
    color: '#15803D',
    fontWeight: '800',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginBottom: 6,
  },
  memberPrice: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  memberPriceGreen: {
    color: '#059669',
  },
  lockedDpBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 4,
    marginBottom: 8,
  },
  lockedDpText: {
    fontSize: 10,
    color: '#92400E',
    fontWeight: '700',
    flex: 1,
  },
  addToCartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: COLORS.primary,
    paddingVertical: 7,
    borderRadius: 6,
  },
  addToCartText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginBottom: 6,
  },
  tagText: {
    fontSize: 9.5,
    color: '#64748B',
    fontWeight: '500',
  },
  tagGstText: {
    color: '#64748B',
    fontWeight: '700',
  },
  freeDeliveryBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  freeDeliveryText: {
    fontSize: 9,
    fontWeight: '600',
    color: '#475569',
  },
  likesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
    marginBottom: 4,
  },
  likesText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
});
