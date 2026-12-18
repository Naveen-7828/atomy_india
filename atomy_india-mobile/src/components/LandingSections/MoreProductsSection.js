import React, { useState, useEffect, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Platform } from 'react-native';
import { ALL_PRODUCTS } from '../../data/mockData';
import { onCatalogUpdate } from '../../services/catalogSyncService';
import LandingProductCard from '../Products/LandingProductCard';

const ROW_REVEAL_STEP_PX = 250;
const HEADER_OFFSET_PX = 40;

function AnimatedProductRow({ children }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1,
      duration: 180,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [anim]);

  return (
    <Animated.View
      style={[
        styles.gridRow,
        {
          opacity: anim,
          transform: [
            {
              translateY: anim.interpolate({
                inputRange: [0, 1],
                outputRange: [14, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

function MoreProductsSection({
  onAddToCart,
  onProductClick,
  cartItems = [],
  favorites = [],
  onToggleFavorite,
  isMember = false,
  onJoinMemberPress,
  registerScrollListener,
}) {
  const [catalogTick, setCatalogTick] = useState(0);
  const [visibleRowCount, setVisibleRowCount] = useState(0);
  const visibleRowCountRef = useRef(0);
  const sectionTopYRef = useRef(null);

  useEffect(() => {
    return onCatalogUpdate(() => {
      setCatalogTick((t) => t + 1);
    });
  }, []);

  const rows = useMemo(() => {
    const list = ALL_PRODUCTS || [];
    const grouped = [];
    for (let i = 0; i < list.length; i += 2) {
      grouped.push(list.slice(i, i + 2));
    }
    return grouped;
  }, [catalogTick]);

  useEffect(() => {
    if (!registerScrollListener) return undefined;

    const handleScroll = (scrollY, viewportHeight) => {
      if (sectionTopYRef.current == null || viewportHeight <= 0) return;
      if (visibleRowCountRef.current >= rows.length) return;

      const scrollBottom = scrollY + viewportHeight;
      const triggerTop = sectionTopYRef.current + HEADER_OFFSET_PX;
      if (scrollBottom < triggerTop) return;

      const nextCount = Math.min(
        rows.length,
        Math.max(1, Math.floor((scrollBottom - triggerTop) / ROW_REVEAL_STEP_PX) + 1)
      );

      if (nextCount > visibleRowCountRef.current) {
        const steppedCount = visibleRowCountRef.current + 1;
        visibleRowCountRef.current = steppedCount;
        setVisibleRowCount(steppedCount);
      }
    };

    registerScrollListener(handleScroll);
    return () => registerScrollListener(null);
  }, [registerScrollListener, rows.length]);

  const visibleRows = rows.slice(0, visibleRowCount);

  return (
    <View
      style={styles.sectionContainer}
      onLayout={(e) => {
        sectionTopYRef.current = e.nativeEvent.layout.y;
      }}
    >
      <View style={styles.headerBlock}>
        <Text style={styles.mainTitle}>More Products For You</Text>
      </View>

      <View style={styles.productsGrid}>
        {visibleRows.map((rowItems, rowIdx) => (
          <AnimatedProductRow key={`more-row-${rowIdx}`}>
            {rowItems.map((product) => {
              const isFav = favorites.includes(product.id);
              const isInCart = cartItems.some((c) => c.id === product.id);
              return (
                <View key={product.id} style={styles.gridItem}>
                  <LandingProductCard
                    product={product}
                    isInCart={isInCart}
                    isFavorite={isFav}
                    onToggleFavorite={onToggleFavorite}
                    onAddToCart={onAddToCart}
                    onPress={onProductClick}
                    isMember={isMember}
                    onJoinMemberPress={onJoinMemberPress}
                    cardWidth="100%"
                  />
                </View>
              );
            })}
            {rowItems.length === 1 && <View style={styles.gridItem} />}
          </AnimatedProductRow>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionContainer: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerBlock: {
    paddingHorizontal: 16,
    marginBottom: 14,
    alignItems: 'center',
  },
  mainTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  productsGrid: {
    paddingHorizontal: 14,
    rowGap: 14,
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-between',
  },
  gridItem: {
    width: '48.5%',
  },
});

export default React.memo(MoreProductsSection);
