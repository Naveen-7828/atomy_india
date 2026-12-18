import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Image,
  ScrollView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';
import { FOOD_ESSENTIAL_PRODUCTS } from '../../data/mockData';
import { getHighResImageUrl } from '../../utils/imageUtils';

function formatInr(val) {
  return Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function FoodEssentialSection({
  onAddToCart,
  onProductClick,
  favorites = [],
  onToggleFavorite,
  isMember = false,
  onJoinMemberPress,
}) {
  const { width: screenWidth } = useWindowDimensions();
  const cardWidth = Math.max(260, Math.min(screenWidth - 48, 340));
  const itemCardOffset = cardWidth + 14;
  const scrollRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [hoveredId, setHoveredId] = useState(null);

  const scrollToIndex = (idx) => {
    const clamped = Math.max(0, Math.min(FOOD_ESSENTIAL_PRODUCTS.length - 1, idx));
    setActiveIndex(clamped);
    scrollRef.current?.scrollTo({
      x: clamped * itemCardOffset,
      animated: true,
    });
  };

  return (
    <View style={styles.sectionContainer}>
      {/* Section Header matching Image 2 */}
      <View style={styles.headerBlock}>
        <Text style={styles.mainTitle}>Food Essential</Text>
        <Text style={styles.subTitle}>The Foundation of Your Daily Wellness</Text>
      </View>

      {/* Horizontal Side-Scrolling Circular Cards over a Single Fixed Peach Background */}
      <View style={styles.sliderWrapper}>
        <View style={styles.foodSplitBg} pointerEvents="none" />
        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.productsList}
          onScroll={(e) => {
            const offsetX = e.nativeEvent.contentOffset.x;
            const idx = Math.min(
              Math.max(0, FOOD_ESSENTIAL_PRODUCTS.length - 1),
              Math.max(0, Math.round(offsetX / itemCardOffset))
            );
            if (idx !== activeIndex) {
              setActiveIndex(idx);
            }
          }}
          scrollEventThrottle={16}
        >
          {FOOD_ESSENTIAL_PRODUCTS.map((product) => {
            const isFav = favorites.includes(product.id);

            return (
              <View
                key={product.id}
                style={[styles.productRowCard, { width: cardWidth }]}
              >
              {/* Product Card Click Area */}
              <Pressable
                onPress={() => onProductClick && onProductClick(product)}
                onHoverIn={() => setHoveredId(product.id)}
                onHoverOut={() => setHoveredId((prev) => (prev === product.id ? null : prev))}
                style={({ pressed }) => [styles.cardContent, pressed && { opacity: 0.92 }]}
              >
                {/* 1. Large Circular Image matching Image 2 */}
                <View style={styles.circleImageWrapper}>
                  <View style={styles.circleImageContainer}>
                    <Image
                      source={{ uri: getHighResImageUrl(product.image || product.img) }}
                      style={[
                        styles.circleImage,
                        Platform.OS === 'web' && { transition: 'transform 0.35s ease' },
                        hoveredId === product.id && styles.circleImageHovered,
                      ]}
                      resizeMode="cover"
                    />
                  </View>

                  {/* Favorite Heart Button */}
                  <TouchableOpacity
                    style={styles.heartBtn}
                    activeOpacity={0.7}
                    onPress={() => onToggleFavorite && onToggleFavorite(product)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityLabel="Toggle Favorite"
                  >
                    <Ionicons
                      name={isFav ? 'heart' : 'heart-outline'}
                      size={19}
                      color={isFav ? '#EF4444' : '#64748B'}
                    />
                  </TouchableOpacity>

                  {/* 2. Colored Title Banner Pill Strip across bottom of circle matching Image 2 */}
                  <View
                    style={[
                      styles.tagStrip,
                      { backgroundColor: product.tagColor || '#C29B38' },
                    ]}
                  >
                    <Text style={styles.tagStripText} numberOfLines={1}>
                      {product.tag || product.name}
                    </Text>
                  </View>
                </View>

                {/* 3. Product Title below image */}
                <Text style={styles.productName} numberOfLines={2}>
                  {product.name}
                </Text>

                {/* 4. Product Price */}
                <Text style={styles.productPrice}>
                  ₹ {formatInr(product.originalPrice || product.price)}
                </Text>

                {/* 5. Member Notice / Distributor Price matching Image 2 */}
                {!isMember ? (
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => onJoinMemberPress && onJoinMemberPress(product)}
                    style={styles.noticeWrap}
                  >
                    <Text style={styles.loginNoticeText}>
                      Distributor price and PV information will be shown after login
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.memberBenefitWrap}>
                    <Text style={styles.memberPriceText}>
                      Distributor Price: ₹ {formatInr(product.dpPrice || product.price)}
                    </Text>
                    <Text style={styles.memberPvText}>
                      • {Number(product.pv || 3000).toLocaleString('en-IN')} PV
                    </Text>
                  </View>
                )}
              </Pressable>

              {/* 6. Quick Action: Add to Cart Button */}
              <TouchableOpacity
                style={styles.btnCart}
                activeOpacity={0.85}
                onPress={() => onAddToCart && onAddToCart(product)}
                accessibilityLabel={`Add ${product.name} to cart`}
              >
                <Ionicons name="cart-outline" size={17} color="#FFFFFF" />
                <Text style={styles.btnCartText}>Add to Cart</Text>
              </TouchableOpacity>
              </View>
            );
          })}
        </ScrollView>

        {activeIndex < FOOD_ESSENTIAL_PRODUCTS.length - 1 && (
          <TouchableOpacity
            style={styles.floatingRightArrow}
            onPress={() => scrollToIndex(activeIndex + 1)}
            activeOpacity={0.85}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Scroll next"
          >
            <Ionicons name="chevron-forward" size={18} color="#08267E" />
          </TouchableOpacity>
        )}
        {activeIndex > 0 && (
          <TouchableOpacity
            style={styles.floatingLeftArrow}
            onPress={() => scrollToIndex(activeIndex - 1)}
            activeOpacity={0.85}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Scroll previous"
          >
            <Ionicons name="chevron-back" size={18} color="#08267E" />
          </TouchableOpacity>
        )}
      </View>

      {FOOD_ESSENTIAL_PRODUCTS.length > 1 && (
        <View style={styles.dotsRow}>
          {FOOD_ESSENTIAL_PRODUCTS.map((product, idx) => (
            <TouchableOpacity
              key={`food-dot-${product.id || idx}`}
              activeOpacity={0.7}
              onPress={() => scrollToIndex(idx)}
              style={[styles.dot, idx === activeIndex && styles.dotActive]}
              accessibilityLabel={`Go to food product ${idx + 1}`}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionContainer: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerBlock: {
    paddingHorizontal: 16,
    marginBottom: 8,
    alignItems: 'center',
  },
  mainTitle: {
    fontSize: 23,
    lineHeight: 30,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  subTitle: {
    fontSize: 13.5,
    color: '#475569',
    marginTop: 4,
    textAlign: 'center',
  },
  sliderWrapper: {
    position: 'relative',
  },
  productsList: {
    paddingHorizontal: 16,
    gap: 14,
    alignItems: 'stretch',
  },
  productRowCard: {
    position: 'relative',
    backgroundColor: 'transparent',
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 24,
    paddingHorizontal: 16,
  },
  floatingRightArrow: {
    position: 'absolute',
    right: 6,
    top: 112,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 5,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    zIndex: 10,
  },
  floatingLeftArrow: {
    position: 'absolute',
    left: 6,
    top: 112,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 5,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    zIndex: 10,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#CBD5E1',
  },
  dotActive: {
    width: 22,
    backgroundColor: '#08267E',
  },
  foodSplitBg: {
    position: 'absolute',
    top: 120,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFE4CC',
  },
  cardContent: {
    alignItems: 'center',
    width: '100%',
    zIndex: 2,
  },
  // Circular Image Presentation matching Image 2
  circleImageWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  circleImageContainer: {
    width: 220,
    height: 220,
    borderRadius: 110,
    overflow: 'hidden',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  circleImage: {
    width: '100%',
    height: '100%',
  },
  circleImageHovered: {
    transform: [{ scale: 1.08 }],
  },
  heartBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
  // Colored Title Banner Pill Strip across bottom of circle matching Image 2
  tagStrip: {
    position: 'absolute',
    bottom: -6,
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderRadius: 6,
    maxWidth: 240,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 4,
    zIndex: 3,
  },
  tagStripText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  // Typography below circle
  productName: {
    fontSize: 16.5,
    fontWeight: '700',
    color: '#1E293B',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 6,
    lineHeight: 22,
    paddingHorizontal: 12,
  },
  productPrice: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 6,
  },
  noticeWrap: {
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  loginNoticeText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#08267E',
    textAlign: 'center',
    lineHeight: 18,
  },
  memberBenefitWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    gap: 4,
    flexWrap: 'wrap',
  },
  memberPriceText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#059669',
  },
  memberPvText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#08267E',
  },
  // Add to cart action button
  btnCart: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 8,
    zIndex: 2,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  btnCartText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
