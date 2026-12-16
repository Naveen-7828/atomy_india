import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';
import { fetchDistributorNotices } from '../../services/distributorApi';

const CATEGORY_META = {
  PRIVILEGE: { label: 'Privileges & Trips', bg: '#FFFBEB', color: '#B45309', border: '#FDE68A', icon: 'airplane-outline' },
  PRODUCT: { label: 'Product', bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE', icon: 'cube-outline' },
  OFFER: { label: 'Offer', bg: '#F0FDF4', color: '#15803D', border: '#BBF7D0', icon: 'pricetag-outline' },
  EVENT: { label: 'Event', bg: '#FAF5FF', color: '#7E22CE', border: '#E9D5FF', icon: 'calendar-outline' },
  WARNING: { label: 'Alert', bg: '#FEF2F2', color: '#B91C1C', border: '#FECACA', icon: 'warning-outline' },
  COMPANY: { label: 'Company', bg: '#F1F5F9', color: '#08267E', border: '#CBD5E1', icon: 'business-outline' },
};

function getCatMeta(cat) {
  return CATEGORY_META[String(cat || '').toUpperCase()] || CATEGORY_META.COMPANY;
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function DistributorNoticesScreen() {
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const loadNotices = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await fetchDistributorNotices();
      setNotices(Array.isArray(data) ? data : []);
    } catch {
      setNotices([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadNotices(false);
  }, [loadNotices]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notices.filter((n) => {
      if (categoryFilter !== 'ALL' && n.category !== categoryFilter) return false;
      if (q) {
        const m1 = (n.title || '').toLowerCase().includes(q);
        const m2 = (n.message || '').toLowerCase().includes(q);
        if (!m1 && !m2) return false;
      }
      return true;
    });
  }, [notices, searchQuery, categoryFilter]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadNotices(true)} colors={[COLORS.primary]} />}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Notice &amp; Announcements</Text>
        <Text style={styles.subtitle}>
          Monthly top-seller privileges, foreign trip qualifications, and official company updates.
        </Text>
      </View>

      {/* Monthly Privileges & Foreign Trips Spotlight */}
      <View style={styles.spotlight}>
        <View style={styles.spotlightHead}>
          <View style={styles.spotlightIcon}>
            <Ionicons name="airplane" size={20} color="#FDE68A" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.spotlightTitle}>Monthly Privileges &amp; Foreign Trips</Text>
            <Text style={styles.spotlightSub}>
              Every month, top-selling and target-finishing distributors unlock exclusive rewards.
            </Text>
          </View>
        </View>

        <View style={styles.perkCard}>
          <Text style={styles.perkTitle}>Highest Selling Distributors</Text>
          <Text style={styles.perkDesc}>
            VIP privileges, priority warehouse dispatch, leadership recognition, and sponsored foreign trips.
          </Text>
        </View>

        <View style={styles.perkCard}>
          <Text style={styles.perkTitle}>Target-Finishing Distributors</Text>
          <Text style={styles.perkDesc}>
            Distributors completing their monthly target qualify for special privileges, bonuses, and foreign trip eligibility.
          </Text>
        </View>
      </View>

      {/* Search & Filters */}
      <View style={styles.searchBox}>
        <Ionicons name="search" size={16} color="#64748B" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search announcements..."
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {Boolean(searchQuery) && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={16} color="#64748B" />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        <TouchableOpacity
          style={[styles.filterChip, categoryFilter === 'ALL' && styles.filterChipActive]}
          onPress={() => setCategoryFilter('ALL')}
        >
          <Text style={[styles.filterChipText, categoryFilter === 'ALL' && styles.filterChipTextActive]}>
            All ({notices.length})
          </Text>
        </TouchableOpacity>
        {Object.entries(CATEGORY_META).map(([id, meta]) => {
          const count = notices.filter((n) => n.category === id).length;
          const active = categoryFilter === id;
          return (
            <TouchableOpacity
              key={id}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setCategoryFilter(id)}
            >
              <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                {meta.label} ({count})
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Notices List */}
      {loading ? (
        <View style={styles.emptyBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.emptyText}>Loading announcements...</Text>
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="megaphone-outline" size={30} color="#94A3B8" />
          <Text style={styles.emptyText}>No announcements published yet.</Text>
        </View>
      ) : (
        filtered.map((n) => {
          const meta = getCatMeta(n.category);
          return (
            <View
              key={n.id}
              style={[
                styles.card,
                n.pinned && styles.cardPinned,
                n.category === 'PRIVILEGE' && styles.cardPrivilege,
              ]}
            >
              <View style={styles.cardTop}>
                <Text style={styles.cardTitle}>{n.title}</Text>
                <View style={[styles.catBadge, { backgroundColor: meta.bg, borderColor: meta.border }]}>
                  <Text style={[styles.catBadgeText, { color: meta.color }]}>{meta.label}</Text>
                </View>
              </View>
              <Text style={styles.cardMsg}>{n.message}</Text>
              <View style={styles.cardMeta}>
                <Text style={styles.cardDate}>Published: {formatDate(n.updatedAt || n.createdAt)}</Text>
                {Boolean(n.expiryDate) && <Text style={styles.cardDate}>Valid until: {n.expiryDate}</Text>}
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 14, paddingBottom: 110, gap: 12 },
  header: { gap: 4 },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.primary },
  subtitle: { fontSize: 12.5, color: '#475569', lineHeight: 18 },
  spotlight: {
    backgroundColor: '#08267E',
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  spotlightHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  spotlightIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  spotlightTitle: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  spotlightSub: { fontSize: 12, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  perkCard: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 10,
    padding: 10,
  },
  perkTitle: { fontSize: 13.5, fontWeight: '700', color: '#FDE68A' },
  perkDesc: { fontSize: 12, color: 'rgba(255,255,255,0.9)', marginTop: 2, lineHeight: 17 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: '#0F172A' },
  filterRow: { gap: 8, paddingVertical: 2 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  filterChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  filterChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  filterChipTextActive: { color: '#FFFFFF' },
  emptyBox: { padding: 36, alignItems: 'center', gap: 10 },
  emptyText: { fontSize: 13, color: '#64748B' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  cardPinned: { borderLeftWidth: 4, borderLeftColor: '#08267E' },
  cardPrivilege: { borderLeftWidth: 4, borderLeftColor: '#D97706', backgroundColor: '#FFFDF7' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  cardTitle: { flex: 1, fontSize: 15, fontWeight: '800', color: '#0F172A' },
  catBadge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  catBadgeText: { fontSize: 11, fontWeight: '700' },
  cardMsg: { fontSize: 13, color: '#000000', lineHeight: 19 },
  cardMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 6,
  },
  cardDate: { fontSize: 11.5, color: '#64748B' },
});
