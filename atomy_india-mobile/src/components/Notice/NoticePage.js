import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  AppState,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fetchPublishedNoticesApi } from '../../services/api';
import AtomyFooter from '../Navigation/AtomyFooter';

const CATEGORIES = [
  { id: 'ALL', label: 'All' },
  { id: 'PRIVILEGE', label: 'Privileges & Trips', bg: '#FFFBEB', color: '#B45309', border: '#FDE68A', icon: 'airplane-outline' },
  { id: 'PRODUCT', label: 'Product', bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE', icon: 'cube-outline' },
  { id: 'OFFER', label: 'Offer', bg: '#F0FDF4', color: '#15803D', border: '#BBF7D0', icon: 'pricetag-outline' },
  { id: 'EVENT', label: 'Event', bg: '#FAF5FF', color: '#7E22CE', border: '#E9D5FF', icon: 'calendar-outline' },
  { id: 'WARNING', label: 'Warning', bg: '#FEF2F2', color: '#B91C1C', border: '#FECACA', icon: 'warning-outline' },
  { id: 'COMPANY', label: 'Company', bg: '#F1F5F9', color: '#08267E', border: '#CBD5E1', icon: 'business-outline' },
];

function getCatMeta(catId) {
  return CATEGORIES.find((c) => c.id === catId) || CATEGORIES[CATEGORIES.length - 1];
}

function formatNoticeDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function NoticePage({
  onNavigateHome,
  onNavigateBack,
  onCartPress,
  cartCount = 0,
}) {
  const [notices, setNotices] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('ALL');

  const loadNotices = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const data = await fetchPublishedNoticesApi();
      setNotices(Array.isArray(data) ? data : []);
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotices(false);
    const poll = setInterval(() => loadNotices(true), 20000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') loadNotices(true);
    });
    return () => {
      clearInterval(poll);
      sub?.remove?.();
    };
  }, [loadNotices]);

  const filteredNotices = useMemo(() => {
    if (activeCategory === 'ALL') return notices;
    return notices.filter((n) => n.category === activeCategory);
  }, [notices, activeCategory]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      <View>
        {/* 1. Page Header Title & Breadcrumb */}
        <View style={styles.titleSection}>
          <Text style={styles.pageMainTitle}>Notice</Text>
          <View style={styles.breadcrumbBar}>
            <TouchableOpacity onPress={onNavigateHome} activeOpacity={0.7}>
              <Text style={styles.breadLink}>Home</Text>
            </TouchableOpacity>
            <Text style={styles.breadSep}>&gt;</Text>
            <Text style={styles.breadActive}>Notice</Text>
          </View>
        </View>

        {/* 2. Category Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pillsRow}
        >
          {CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat.id;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[styles.filterPill, isActive && styles.filterPillActive]}
                onPress={() => setActiveCategory(cat.id)}
                activeOpacity={0.8}
              >
                <Text style={[styles.filterPillText, isActive && styles.filterPillTextActive]}>
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* 3. Live Published Notices List */}
        {isLoading ? (
          <View style={styles.emptyCard}>
            <ActivityIndicator size="small" color="#08267E" style={{ marginBottom: 10 }} />
            <Text style={styles.emptyText}>Loading official notices...</Text>
          </View>
        ) : filteredNotices.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="newspaper-outline" size={44} color="#94A3B8" style={{ marginBottom: 12 }} />
            <Text style={styles.emptyText}>No notices currently published.</Text>
          </View>
        ) : (
          <View style={styles.listWrap}>
            {filteredNotices.map((notice) => {
              const meta = getCatMeta(notice.category);
              const isWarning = notice.category === 'WARNING';
              return (
                <View
                  key={notice.id}
                  style={[
                    styles.noticeCard,
                    notice.pinned && styles.noticeCardPinned,
                    isWarning && styles.noticeCardWarning,
                  ]}
                >
                  <View style={styles.cardTopRow}>
                    <View style={styles.badgesWrap}>
                      {notice.pinned && (
                        <View style={styles.pinBadge}>
                          <Ionicons name="pin" size={11} color="#B45309" />
                          <Text style={styles.pinBadgeText}>Pinned</Text>
                        </View>
                      )}
                      <View
                        style={[
                          styles.catBadge,
                          { backgroundColor: meta.bg, borderColor: meta.border },
                        ]}
                      >
                        <Ionicons name={meta.icon || 'business-outline'} size={11} color={meta.color} />
                        <Text style={[styles.catBadgeText, { color: meta.color }]}>{meta.label}</Text>
                      </View>
                    </View>
                    <Text style={styles.dateText}>
                      {formatNoticeDate(notice.updatedAt || notice.createdAt)}
                    </Text>
                  </View>

                  <Text style={styles.noticeTitle}>{notice.title}</Text>
                  <Text style={styles.noticeBody}>{notice.message}</Text>
                </View>
              );
            })}
          </View>
        )}
      </View>

      {/* 4. Footer */}
      <AtomyFooter onNavigateHome={onNavigateHome} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  contentContainer: {
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  titleSection: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 18,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pageMainTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
  },
  breadcrumbBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  breadLink: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  breadSep: {
    fontSize: 12,
    color: '#94A3B8',
  },
  breadActive: {
    fontSize: 13,
    fontWeight: '700',
    color: '#08267E',
  },
  pillsRow: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 13,
    paddingVertical: 6.5,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  filterPillActive: {
    backgroundColor: '#08267E',
    borderColor: '#08267E',
  },
  filterPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },
  listWrap: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  noticeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 15,
  },
  noticeCardPinned: {
    borderLeftWidth: 4,
    borderLeftColor: '#08267E',
    backgroundColor: '#FAFCFF',
  },
  noticeCardWarning: {
    borderLeftWidth: 4,
    borderLeftColor: '#DC2626',
    backgroundColor: '#FFFAFA',
  },
  cardTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  badgesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  pinBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  pinBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#B45309',
  },
  catBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  catBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  dateText: {
    fontSize: 11.5,
    color: '#64748B',
  },
  noticeTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
    lineHeight: 21,
  },
  noticeBody: {
    fontSize: 13.5,
    color: '#334155',
    lineHeight: 20,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginHorizontal: 16,
    marginVertical: 28,
    paddingVertical: 60,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 15,
    color: '#64748B',
    textAlign: 'center',
    fontWeight: '500',
  },
});
