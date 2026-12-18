import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  Image,
  Animated,
  Easing,
} from 'react-native';
import Svg, { Path, SvgXml } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORIES } from '../../data/mockData';
import { COLORS } from '../../constants/theme';
import SafeSvgUri from '../Common/SafeSvgUri';
import { CATEGORY_SVG_XML_MAP } from '../../assets/category_icons/categoryIcons';

const CATEGORY_IMAGE_MAP = {
  personal_care: require('../../assets/category_icons/personal_care.jpg'),
  beauty: require('../../assets/category_icons/beauty.jpg'),
  food: require('../../assets/category_icons/food.jpg'),
  home: require('../../assets/category_icons/home.jpg'),
  health: require('../../assets/category_icons/health.jpg'),
  etc: require('../../assets/category_icons/etc.jpg'),
  others: require('../../assets/category_icons/etc.jpg'),
  all_products: require('../../assets/category_icons/all_products.jpg'),
};

const HEMOHIM_WORDMARK_SVG = `<svg viewBox="0 0 120 90" xmlns="http://www.w3.org/2000/svg">
  <text x="60" y="42" text-anchor="middle" fill="#e54835" font-family="sans-serif" font-weight="900" font-size="30" letter-spacing="0.5">HЄMO</text>
  <text x="60" y="73" text-anchor="middle" fill="#e54835" font-family="sans-serif" font-weight="900" font-size="29" letter-spacing="1">HIM</text>
</svg>`;

function CategoryIcon({ item, size = 34 }) {
  if (item.id === 'hemohim') {
    return (
      <View style={styles.hemohimGlassTile}>
        <SvgXml xml={HEMOHIM_WORDMARK_SVG} width={size + 14} height={size + 8} />
      </View>
    );
  }

  const imageSource = CATEGORY_IMAGE_MAP[item.id];
  if (imageSource) {
    return (
      <Image
        source={imageSource}
        style={[
          styles.categoryImage,
          Platform.OS === 'web' && { imageRendering: 'auto' },
        ]}
        resizeMode="contain"
      />
    );
  }

  const localSvgXml = CATEGORY_SVG_XML_MAP[item.id];
  if (localSvgXml) {
    return (
      <SvgXml
        xml={localSvgXml}
        width={size}
        height={size}
      />
    );
  }

  const fallback = (
    <Ionicons
      name={item.fallbackIcon || 'grid-outline'}
      size={size - 4}
      color={item.color || COLORS.primary}
    />
  );

  if (!item.icon) {
    return fallback;
  }

  return (
    <SafeSvgUri
      uri={item.icon}
      width={size}
      height={size}
      fallback={fallback}
    />
  );
}

export default function CategoryBar({
  categories = CATEGORIES,
  selectedCategoryId = null,
  onSelectCategory,
  refreshKey = 0,
}) {
  const scrollViewRef = useRef(null);
  const [showScrollHint, setShowScrollHint] = useState(true);
  const [containerWidth, setContainerWidth] = useState(360);
  const [contentWidth, setContentWidth] = useState(640);
  const scrollX = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0.3)).current;

  const TRACK_WIDTH = 64;
  const maxScroll = Math.max(1, contentWidth - containerWidth);
  const thumbWidth = Math.max(20, Math.min(44, Math.round(TRACK_WIDTH * (containerWidth / Math.max(containerWidth, contentWidth)))));
  const thumbTranslateX = scrollX.interpolate({
    inputRange: [0, maxScroll],
    outputRange: [0, TRACK_WIDTH - thumbWidth],
    extrapolate: 'clamp',
  });

  // Reset arrow indicator whenever returning to home or refreshing the app
  useEffect(() => {
    setShowScrollHint(true);
    scrollViewRef.current?.scrollTo({ x: 0, animated: false });
  }, [refreshKey]);

  // Pulsing glow light animation
  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 1,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(glowAnim, {
          toValue: 0.3,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: Platform.OS !== 'web',
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, []);

  // If user moves/scrolls the category bar, arrow disappears immediately
  const handleScroll = (event) => {
    const x = event.nativeEvent.contentOffset.x;
    if (x > 5 && showScrollHint) {
      setShowScrollHint(false);
    } else if (x <= 5 && !showScrollHint) {
      setShowScrollHint(true);
    }
  };

  const handleScrollBeginDrag = () => {
    if (showScrollHint) {
      setShowScrollHint(false);
    }
  };

  // If user clicks the arrow, reach all the way to the end so no icon is hidden
  const handleScrollRight = () => {
    setShowScrollHint(false);
    if (scrollViewRef.current?.scrollToEnd) {
      scrollViewRef.current.scrollToEnd({ animated: true });
    } else {
      scrollViewRef.current?.scrollTo({ x: 9999, animated: true });
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        ref={scrollViewRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width || 360)}
        onContentSizeChange={(w) => setContentWidth(w || 640)}
        onScroll={handleScroll}
        onScrollBeginDrag={handleScrollBeginDrag}
        scrollEventThrottle={16}
        contentContainerStyle={styles.scrollContent}
      >
        {categories.map((cat) => {
          const isSelected = selectedCategoryId === cat.id;

          return (
            <TouchableOpacity
              key={cat.id}
              style={[
                styles.categoryItem,
                isSelected && styles.categoryItemSelected,
              ]}
              activeOpacity={0.7}
              onPress={() => onSelectCategory && onSelectCategory(cat.id)}
              accessibilityLabel={`Category: ${cat.name}`}
            >
              {/* Icon Container Circle */}
              <View
                style={[
                  styles.iconCircle,
                  isSelected && styles.iconCircleSelected,
                ]}
              >
                <CategoryIcon item={cat} size={30} />
              </View>

              {/* Category Title */}
              <Text
                style={[
                  styles.categoryName,
                  isSelected && styles.categoryNameSelected,
                ]}
                numberOfLines={2}
              >
                {cat.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Floating Sharp Double Arrow (No background box/circle, White & Grey, Disappears on click or move) */}
      {showScrollHint && (
        <TouchableOpacity
          style={styles.scrollHintContainer}
          activeOpacity={0.7}
          onPress={handleScrollRight}
          accessibilityLabel="Scroll more categories"
        >
          <Animated.View
            style={[
              styles.sharpArrowBadge,
              {
                opacity: glowAnim,
                transform: [
                  {
                    scale: glowAnim.interpolate({
                      inputRange: [0.3, 1],
                      outputRange: [0.92, 1.08],
                    }),
                  },
                ],
              },
            ]}
          >
            <Svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <Path
                d="M5 5 L12 12 L5 19"
                stroke="#64748B"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Path
                d="M12.5 5 L19.5 12 L12.5 19"
                stroke="#08267E"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </Animated.View>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingVertical: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
    position: 'relative',
  },
  scrollContent: {
    paddingLeft: 12,
    paddingRight: 32,
    alignItems: 'flex-start',
    gap: 12,
  },
  categoryItem: {
    alignItems: 'center',
    width: 72,
  },
  categoryItemSelected: {
    transform: [{ scale: 1.02 }],
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 15,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    overflow: 'hidden',
  },
  categoryImage: {
    width: 68,
    height: 68,
  },
  hemohimGlassTile: {
    width: 54,
    height: 54,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    borderWidth: 1.5,
    borderColor: 'rgba(148, 163, 184, 0.38)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  iconCircleSelected: {
    borderColor: COLORS.primary,
    backgroundColor: '#EEF2FF',
    borderWidth: 2,
  },
  categoryName: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#334155',
    textAlign: 'center',
    letterSpacing: -0.2,
    lineHeight: 15,
  },
  categoryNameSelected: {
    color: COLORS.primary,
    fontWeight: '900',
  },
  scrollHintContainer: {
    position: 'absolute',
    right: 2,
    top: 0,
    bottom: 0,
    width: 36,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
    backgroundColor: 'transparent',
  },
  sharpArrowBadge: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderRadius: 14,
    paddingHorizontal: 4,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
    elevation: 2,
  },
});
