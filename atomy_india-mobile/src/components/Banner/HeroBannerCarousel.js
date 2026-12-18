import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  useWindowDimensions,
  FlatList,
  Image,
  TouchableOpacity,
  Animated,
  Easing,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { HERO_SLIDES } from '../../data/mockData';
import { COLORS } from '../../constants/theme';

// Staggered animated text overlay that hides when inactive and smoothly appears with a time-lapse delay when active
function SlideTextOverlay({ item, isActive, isCategoryBanner = false }) {
  const subtitleAnim = useRef(new Animated.Value(0)).current;
  const titleAnim = useRef(new Animated.Value(0)).current;
  const arrowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isActive) {
      // Start hidden
      subtitleAnim.setValue(0);
      titleAnim.setValue(0);
      arrowAnim.setValue(0);

      // Staggered entrance animation: subtitle first, title second, arrow third
      Animated.parallel([
        Animated.timing(subtitleAnim, {
          toValue: 1,
          duration: 480,
          delay: 180, // brief time-lapse before appearing
          easing: Easing.out(Easing.cubic),
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(titleAnim, {
          toValue: 1,
          duration: 520,
          delay: 320, // staggered time-lapse
          easing: Easing.out(Easing.cubic),
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(arrowAnim, {
          toValue: 1,
          duration: 450,
          delay: 480, // arrow glides in
          easing: Easing.out(Easing.cubic),
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();
    } else {
      // Hide smoothly when slide transitions away
      Animated.parallel([
        Animated.timing(subtitleAnim, {
          toValue: 0,
          duration: 160,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(titleAnim, {
          toValue: 0,
          duration: 160,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(arrowAnim, {
          toValue: 0,
          duration: 160,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();
    }
  }, [isActive]);

  const subtitleTranslateY = subtitleAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [10, 0],
  });

  const titleTranslateY = titleAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [12, 0],
  });

  const arrowTranslateX = arrowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-8, 0],
  });

  return (
    <View style={[styles.textOverlay, isCategoryBanner && styles.textOverlayCompact]} pointerEvents="none">
      {item.subtitle ? (
        <Animated.View
          style={{
            opacity: subtitleAnim,
            transform: [{ translateY: subtitleTranslateY }],
          }}
        >
          <Text
            style={[
              styles.slideSubtitle,
              isCategoryBanner && styles.slideSubtitleCompact,
              { color: item.textColor || '#222222' },
            ]}
            numberOfLines={2}
          >
            {item.subtitle}
          </Text>
        </Animated.View>
      ) : null}

      {item.title ? (
        <Animated.View
          style={{
            opacity: titleAnim,
            transform: [{ translateY: titleTranslateY }],
          }}
        >
          <Text
            style={[
              styles.slideTitle,
              isCategoryBanner && styles.slideTitleCompact,
              { color: item.textColor || '#222222' },
            ]}
            numberOfLines={2}
          >
            {item.title}
          </Text>
        </Animated.View>
      ) : null}

      {item.desc && !isCategoryBanner ? (
        <Animated.View
          style={{
            opacity: titleAnim,
            transform: [{ translateY: titleTranslateY }],
          }}
        >
          <Text
            style={[
              styles.slideDesc,
              { color: item.textColor || '#555555' },
            ]}
            numberOfLines={2}
          >
            {item.desc}
          </Text>
        </Animated.View>
      ) : null}

      <Animated.View
        style={[
          styles.arrowIndicatorWrap,
          {
            opacity: arrowAnim,
            transform: [{ translateX: arrowTranslateX }],
          },
        ]}
      >
        <View
          style={[
            styles.arrowStem,
            { backgroundColor: item.textColor || '#222222' },
          ]}
        />
        <Ionicons
          name="arrow-forward"
          size={15}
          color={item.textColor || '#222222'}
          style={styles.arrowIcon}
        />
      </Animated.View>
    </View>
  );
}

export default function HeroBannerCarousel({
  slides = HERO_SLIDES,
  onSlidePress,
  onOpenAllSlides,
  isCategoryBanner = false,
}) {
  const { width: screenWidth } = useWindowDimensions();
  const bannerHeight = Math.min(480, Math.round(screenWidth * (400 / 720)));
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const flatListRef = useRef(null);

  // Auto-slide effect every 4.5 seconds (respects pause state)
  useEffect(() => {
    if (slides.length <= 1 || isPaused) return;

    const interval = setInterval(() => {
      const nextIndex = (activeIndex + 1) % slides.length;
      setActiveIndex(nextIndex);
      flatListRef.current?.scrollToIndex({
        index: nextIndex,
        animated: true,
      });
    }, 4500);

    return () => clearInterval(interval);
  }, [activeIndex, slides.length, isPaused]);

  const handleMomentumScrollEnd = (e) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const index = Math.round(offsetX / Math.max(1, screenWidth));
    if (index >= 0 && index < slides.length) {
      setActiveIndex(index);
    }
  };

  const renderSlideItem = ({ item, index }) => {
    const isActive = index === activeIndex;
    const rawImg = item.img || item.image;
    const imgSource = typeof rawImg === 'string' ? { uri: rawImg } : rawImg;
    const useBlurFill = item.fitMode !== 'cover' && !item.hasTextOverlay && typeof rawImg === 'string';

    return (
      <TouchableOpacity
        style={[
          styles.slideContainer,
          {
            width: screenWidth,
            height: bannerHeight,
            backgroundColor: item.bg || '#F1F5F9',
          },
        ]}
        activeOpacity={0.92}
        onPress={() => onSlidePress && onSlidePress(item)}
      >
        {useBlurFill && (
          <Image
            source={imgSource}
            style={styles.bannerBlurBg}
            resizeMode="cover"
            blurRadius={18}
          />
        )}

        {/* Mobile Banner: Blur-Fill for custom/square/portrait images, edge-to-edge cover for 720x400 banners */}
        <Image
          source={imgSource}
          style={[
            styles.bannerImage,
            {
              width: screenWidth,
              height: bannerHeight,
            },
            isCategoryBanner && { transform: [{ scale: 1.28 }] },
          ]}
          resizeMode={useBlurFill ? 'contain' : 'cover'}
        />

        {/* Text Overlay for ad slides with smooth time-lapse hide & appear transition */}
        {item.hasTextOverlay && (
          <SlideTextOverlay item={item} isActive={isActive} isCategoryBanner={isCategoryBanner} />
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.carouselOuter}>
      <View style={[styles.carouselWrapper, { width: screenWidth, height: bannerHeight }]}>
        <FlatList
          ref={flatListRef}
          data={slides}
          extraData={activeIndex}
          renderItem={renderSlideItem}
          keyExtractor={(item) => String(item.id)}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={handleMomentumScrollEnd}
          getItemLayout={(_, index) => ({
            length: screenWidth,
            offset: screenWidth * index,
            index,
          })}
        />

        {/* Floating Control Box matching reference screenshot: [2/9  ||  [=]] */}
        <View style={styles.controlBox}>
          {/* Slide Counter */}
          <Text style={styles.controlCounterText}>
            {activeIndex + 1}/{slides.length}
          </Text>
        </View>
      </View>

      {slides.length > 1 && (
        <View style={styles.dotsRow}>
          {slides.map((slide, idx) => {
            const isActive = idx === activeIndex;
            return (
              <TouchableOpacity
                key={`hero-dot-${slide.id || idx}`}
                activeOpacity={0.7}
                onPress={() => {
                  setActiveIndex(idx);
                  flatListRef.current?.scrollToIndex({ index: idx, animated: true });
                }}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                style={[styles.dot, isActive && styles.dotActive]}
                accessibilityLabel={`Go to banner ${idx + 1}`}
              />
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  carouselOuter: {
    width: '100%',
    backgroundColor: '#FFFFFF',
  },
  carouselWrapper: {
    width: '100%',
    backgroundColor: '#E2E8F0',
    position: 'relative',
    overflow: 'hidden',
  },
  slideContainer: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  bannerBlurBg: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
    opacity: 0.9,
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  textOverlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 20,
    width: '48%',
    justifyContent: 'center',
    zIndex: 5,
  },
  textOverlayCompact: {
    left: 16,
    width: '44%',
  },
  slideSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 4,
    letterSpacing: -0.2,
  },
  slideSubtitleCompact: {
    fontSize: 10.5,
    marginBottom: 3,
  },
  slideTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 23,
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  slideTitleCompact: {
    fontSize: 15,
    lineHeight: 19,
    marginBottom: 4,
  },
  slideDesc: {
    fontSize: 10.5,
    fontWeight: '400',
    color: '#475569',
    lineHeight: 14,
    marginBottom: 8,
  },
  arrowIndicatorWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  arrowStem: {
    width: 26,
    height: 1.8,
  },
  arrowIcon: {
    marginLeft: -4,
  },
  controlBox: {
    position: 'absolute',
    bottom: 10,
    right: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.65)', // Dark translucent pill matching reference image
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    zIndex: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 3,
  },
  controlCounterText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingTop: 10,
    paddingBottom: 4,
    backgroundColor: '#FFFFFF',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#CBD5E1',
  },
  dotActive: {
    width: 20,
    backgroundColor: '#08267E',
  },
});
