import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';
import {
  BEST_PRODUCTS,
  ALL_PRODUCTS,
  FOOD_ESSENTIAL_PRODUCTS,
  HAIR_BODY_PRODUCTS,
  HEALTH_ESSENTIAL_PRODUCTS,
} from '../../data/mockData';
import { onCatalogUpdate, resolveTargetCategoryKey } from '../../services/catalogSyncService';
import LandingProductCard from '../Products/LandingProductCard';
import { useResponsiveLayout } from '../../utils/responsive';

// Authentic Website Filter Tabs (ALL, BEST, NEW, RECOMMENDATION)
const TABS = ['ALL', 'BEST', 'NEW', 'RECOMMENDATION'];

function BestProductsSection({
  onAddToCart,
  onProductClick,
  cartItems = [],
  favorites = [],
  onToggleFavorite,
  isMember = false,
  onJoinMemberPress,
}) {
  const { gridColumns, gridItemWidth } = useResponsiveLayout();
  const [activeTab, setActiveTab] = useState('ALL');
  const [visibleLimit, setVisibleLimit] = useState(10); // 5 rows x 2 products = 10 limit
  const [catalogTick, setCatalogTick] = useState(0);
  const tabsScrollRef = useRef(null);

  // Subscribe to live catalog synchronization
  useEffect(() => {
    return onCatalogUpdate(() => {
      setCatalogTick((t) => t + 1);
    });
  }, []);

  // Helper to shuffle the BEST products with 1..N ranks matching the website
  const getShuffledBest = () => {
    const originalBest = BEST_PRODUCTS.filter(
      (item) =>
        (item.categoryTab && Array.isArray(item.categoryTab) && item.categoryTab.includes('BEST')) ||
        Boolean(item.isBest) ||
        Boolean(item.badge && String(item.badge).toUpperCase().includes('BEST'))
    );
    const sourceList = originalBest.length > 0 ? originalBest : BEST_PRODUCTS.slice(0, 5);
    if (sourceList.length <= 1) {
      return sourceList.map((p, idx) => ({ ...p, rank: idx + 1 }));
    }

    const shuffled = [...sourceList];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    if (shuffled.every((item, idx) => item.id === sourceList[idx]?.id)) {
      [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
    }

    return shuffled.map((p, idx) => ({
      ...p,
      rank: idx + 1,
    }));
  };

  const [shuffledBestProducts, setShuffledBestProducts] = useState(() => getShuffledBest());

  // Comprehensive multi-factor category filtering accurately mirroring website logic
  const filteredProducts = useMemo(() => {
    if (activeTab === 'ALL') {
      return BEST_PRODUCTS;
    }

    if (activeTab === 'BEST') {
      const bestList = BEST_PRODUCTS.filter(
        (item) =>
          (item.categoryTab && Array.isArray(item.categoryTab) && item.categoryTab.includes('BEST')) ||
          Boolean(item.isBest) ||
          Boolean(item.badge && String(item.badge).toUpperCase().includes('BEST'))
      );
      return bestList.length > 0 ? bestList : BEST_PRODUCTS.slice(0, 5);
    }

    if (activeTab === 'NEW') {
      const newList = BEST_PRODUCTS.filter(
        (item) =>
          (item.categoryTab && Array.isArray(item.categoryTab) && item.categoryTab.includes('NEW')) ||
          Boolean(item.isNew) ||
          Boolean(item.badge && String(item.badge).toUpperCase().includes('NEW'))
      );
      if (newList.length > 0) return newList;
      // Resilient fallback from all catalog items
      const fromAll = (ALL_PRODUCTS || []).filter(
        (item) =>
          Boolean(item.isNew) ||
          Boolean(item.badge && String(item.badge).toUpperCase().includes('NEW'))
      );
      return fromAll.length > 0 ? fromAll.slice(0, 10) : BEST_PRODUCTS.slice(5, 9);
    }

    if (activeTab === 'RECOMMENDATION') {
      const recList = BEST_PRODUCTS.filter(
        (item) =>
          (item.categoryTab && Array.isArray(item.categoryTab) && item.categoryTab.includes('RECOMMENDATION')) ||
          Boolean(item.isRecommended)
      );
      return recList.length > 0 ? recList : BEST_PRODUCTS.slice(9);
    }

    if (activeTab === 'HEALTH') {
      const bestHealth = BEST_PRODUCTS.filter((item) => {
        const cat = resolveTargetCategoryKey(item);
        return (
          cat === 'health' ||
          cat === 'hemohim' ||
          (item.categoryTab && Array.isArray(item.categoryTab) && item.categoryTab.includes('HEALTH'))
        );
      });
      const allHealth = (ALL_PRODUCTS || []).filter((item) => {
        const cat = resolveTargetCategoryKey(item);
        return cat === 'health' || cat === 'hemohim';
      });
      const seen = new Set();
      const combined = [];
      [...bestHealth, ...allHealth].forEach((p) => {
        if (!seen.has(p.id)) {
          seen.add(p.id);
          combined.push(p);
        }
      });
      return combined.length > 0 ? combined : (HEALTH_ESSENTIAL_PRODUCTS || []);
    }

    if (activeTab === 'BEAUTY') {
      const bestBeauty = BEST_PRODUCTS.filter((item) => {
        const cat = resolveTargetCategoryKey(item);
        return (
          cat === 'beauty' ||
          (item.categoryTab && Array.isArray(item.categoryTab) && item.categoryTab.includes('BEAUTY'))
        );
      });
      const allBeauty = (ALL_PRODUCTS || []).filter((item) => {
        const cat = resolveTargetCategoryKey(item);
        return cat === 'beauty';
      });
      const seen = new Set();
      const combined = [];
      [...bestBeauty, ...allBeauty].forEach((p) => {
        if (!seen.has(p.id)) {
          seen.add(p.id);
          combined.push(p);
        }
      });
      return combined;
    }

    if (activeTab === 'LIVING') {
      const bestLiving = BEST_PRODUCTS.filter((item) => {
        const cat = resolveTargetCategoryKey(item);
        return (
          cat === 'personal_care' ||
          cat === 'home' ||
          (item.categoryTab && Array.isArray(item.categoryTab) && item.categoryTab.includes('LIVING'))
        );
      });
      const allLiving = (ALL_PRODUCTS || []).filter((item) => {
        const cat = resolveTargetCategoryKey(item);
        return cat === 'personal_care' || cat === 'home';
      });
      const hairBody = HAIR_BODY_PRODUCTS || [];
      const seen = new Set();
      const combined = [];
      [...bestLiving, ...allLiving, ...hairBody].forEach((p) => {
        if (!seen.has(p.id)) {
          seen.add(p.id);
          combined.push(p);
        }
      });
      return combined;
    }

    if (activeTab === 'FOOD') {
      const bestFood = BEST_PRODUCTS.filter((item) => {
        const cat = resolveTargetCategoryKey(item);
        return (
          cat === 'food' ||
          (item.categoryTab && Array.isArray(item.categoryTab) && item.categoryTab.includes('FOOD'))
        );
      });
      const allFood = (ALL_PRODUCTS || []).filter((item) => {
        const cat = resolveTargetCategoryKey(item);
        return cat === 'food';
      });
      const foodEssentials = FOOD_ESSENTIAL_PRODUCTS || [];
      const seen = new Set();
      const combined = [];
      [...bestFood, ...allFood, ...foodEssentials].forEach((p) => {
        if (!seen.has(p.id)) {
          seen.add(p.id);
          combined.push(p);
        }
      });
      return combined;
    }

    return BEST_PRODUCTS;
  }, [activeTab, catalogTick]);

  const handleTabChange = (tab, index) => {
    if (tab === 'BEST') {
      setShuffledBestProducts(getShuffledBest());
    }
    setActiveTab(tab);
    setVisibleLimit(10); // Reset to first 5 rows (10 products)

    // Smooth scroll tab into view if needed
    if (tabsScrollRef.current && typeof index === 'number') {
      const offset = Math.max(0, index * 85 - 60);
      tabsScrollRef.current.scrollTo({ x: offset, animated: true });
    }
  };

  const targetList = activeTab === 'BEST' ? shuffledBestProducts : filteredProducts;
  const displayedProducts = targetList.slice(0, visibleLimit);
  const hasMore = targetList.length > visibleLimit;
  const isExpanded = visibleLimit > 10;

  return (
    <View style={styles.sectionContainer}>
      {/* Section Header */}
      <View style={styles.headerBlock}>
        <Text style={styles.mainTitle}>{'Shopping Mall\nBEST'}</Text>
        <Text style={styles.subTitle}>Absolute Quality Absolute Price</Text>
      </View>

      {/* Compact Filter Tabs matching website (ALL, BEST, NEW, RECOMMENDATION) */}
      <View style={styles.tabsWrapper}>
        <View style={styles.tabsRow}>
          {TABS.map((tab, idx) => {
            const isActive = activeTab === tab;
            return (
              <TouchableOpacity
                key={tab}
                style={[styles.tabPill, isActive && styles.tabPillActive]}
                activeOpacity={0.75}
                onPress={() => handleTabChange(tab, idx)}
              >
                <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                  {tab === 'ALL' ? 'All' : tab}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Responsive Product Grid (2 cols phone, 3 cols tablet, 4 cols desktop) */}
      <View style={styles.productsGrid}>
        {Array.from({ length: Math.ceil(displayedProducts.length / gridColumns) }, (_, rowIdx) => {
          const rowItems = displayedProducts.slice(rowIdx * gridColumns, rowIdx * gridColumns + gridColumns);
          const emptySlots = gridColumns - rowItems.length;
          return (
            <View key={`row-${rowIdx}`} style={styles.gridRow}>
              {rowItems.map((product) => {
                const isFav = favorites.includes(product.id);
                const isInCart = cartItems.some((c) => c.id === product.id);
                return (
                  <View key={product.id} style={[styles.gridItem, { width: gridItemWidth }]}>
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
              {Array.from({ length: emptySlots }, (_, emptyIdx) => (
                <View key={`empty-${rowIdx}-${emptyIdx}`} style={[styles.gridItem, { width: gridItemWidth }]} />
              ))}
            </View>
          );
        })}
      </View>

      {/* "More" / "Less" Buttons for extra rows */}
      {hasMore && !isExpanded && (
        <Pressable
          style={({ pressed, hovered }) => [
            styles.moreBtn,
            (pressed || hovered) && styles.moreBtnActive,
            pressed && styles.moreBtnPressed,
          ]}
          onPress={() => setVisibleLimit((prev) => prev + 10)}
          accessibilityRole="button"
          accessibilityLabel="Show more products"
        >
          {({ pressed, hovered }) => (
            <Text style={[styles.moreBtnText, (pressed || hovered) && styles.moreBtnTextActive]}>
              More
            </Text>
          )}
        </Pressable>
      )}

      {hasMore && isExpanded && (
        <View style={styles.moreLessBtnRow}>
          <Pressable
            style={({ pressed, hovered }) => [
              styles.moreBtn,
              styles.halfBtn,
              (pressed || hovered) && styles.moreBtnActive,
              pressed && styles.moreBtnPressed,
            ]}
            onPress={() => setVisibleLimit((prev) => prev + 10)}
            accessibilityRole="button"
            accessibilityLabel="Show more products"
          >
            {({ pressed, hovered }) => (
              <Text style={[styles.moreBtnText, (pressed || hovered) && styles.moreBtnTextActive]}>
                More
              </Text>
            )}
          </Pressable>
          <Pressable
            style={({ pressed, hovered }) => [
              styles.moreBtn,
              styles.halfBtn,
              (pressed || hovered) && styles.moreBtnActive,
              pressed && styles.moreBtnPressed,
            ]}
            onPress={() => setVisibleLimit(10)}
            accessibilityRole="button"
            accessibilityLabel="Show less products"
          >
            {({ pressed, hovered }) => (
              <Text style={[styles.moreBtnText, (pressed || hovered) && styles.moreBtnTextActive]}>
                Less
              </Text>
            )}
          </Pressable>
        </View>
      )}

      {!hasMore && isExpanded && (
        <Pressable
          style={({ pressed, hovered }) => [
            styles.moreBtn,
            (pressed || hovered) && styles.moreBtnActive,
            pressed && styles.moreBtnPressed,
          ]}
          onPress={() => setVisibleLimit(10)}
          accessibilityRole="button"
          accessibilityLabel="Show less products"
        >
          {({ pressed, hovered }) => (
            <Text style={[styles.moreBtnText, (pressed || hovered) && styles.moreBtnTextActive]}>
              Less
            </Text>
          )}
        </Pressable>
      )}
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
    marginBottom: 12,
    alignItems: 'center',
  },
  mainTitle: {
    fontSize: 22.5,
    lineHeight: 29,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  subTitle: {
    fontSize: 13.5,
    color: '#111827',
    marginTop: 4,
    textAlign: 'center',
  },
  tabsWrapper: {
    marginBottom: 14,
  },
  tabsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    paddingHorizontal: 10,
    gap: 6,
    alignItems: 'center',
  },
  tabPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tabPillActive: {
    backgroundColor: '#08267E',
    borderColor: '#08267E',
    shadowColor: '#08267E',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 4,
  },
  tabText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
    letterSpacing: 0.2,
  },
  tabTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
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
  moreBtn: {
    marginHorizontal: 14,
    marginTop: 18,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#08267E',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreBtnActive: {
    backgroundColor: '#08267E',
    borderColor: '#08267E',
  },
  moreBtnPressed: {
    transform: [{ scale: 0.985 }],
  },
  moreBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#08267E',
    letterSpacing: 0.3,
  },
  moreBtnTextActive: {
    color: '#FFFFFF',
  },
  moreLessBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 14,
    marginTop: 18,
    gap: 12,
  },
  halfBtn: {
    flex: 1,
    marginHorizontal: 0,
    marginTop: 0,
  },
});

export default React.memo(BestProductsSection);
