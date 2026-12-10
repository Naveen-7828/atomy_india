import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, formatInr } from '../../constants/theme';

export default function DistributorFinanceScreen({
  distributor,
  orders = [],
  refreshing = false,
  onRefresh,
}) {
  const [subTab, setSubTab] = useState('overview'); // overview | queue | rules
  const [timeRange, setTimeRange] = useState('ALL'); // ALL | TODAY | WEEK | MONTH
  const [search, setSearch] = useState('');

  const commRate = Number(distributor?.commissionRate ?? distributor?.commissionPercent ?? 8);

  const rangedOrders = useMemo(() => {
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const weekAgo = startToday - 7 * 86400000;
    const monthAgo = startToday - 30 * 86400000;

    return (orders || []).filter((o) => {
      if (timeRange !== 'ALL') {
        const ts = o.createdAt ? new Date(o.createdAt).getTime() : Date.now();
        if (timeRange === 'TODAY' && ts < startToday) return false;
        if (timeRange === 'WEEK' && ts < weekAgo) return false;
        if (timeRange === 'MONTH' && ts < monthAgo) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${o.orderId || ''} ${o.customerName || ''} ${o.customerEmail || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, timeRange, search]);

  const financeStats = useMemo(() => {
    let gross = 0;
    let netCommission = 0;
    let refunded = 0;
    let deliveredCount = 0;
    let pendingCount = 0;

    rangedOrders.forEach((o) => {
      const amt = Number(o.totalAmount || 0);
      const st = String(o.orderStatus || '').toUpperCase();
      if (st.includes('CANCEL') || st.includes('REFUND')) {
        refunded += amt;
      } else {
        gross += amt;
        netCommission += Number(o.distributorCommission ?? (amt * commRate) / 100);
        if (st === 'DELIVERED' || st === 'COLLECTED' || String(o.pickupStatus || '').toUpperCase() === 'COLLECTED') deliveredCount++;
        else pendingCount++;
      }
    });
    return { gross, netCommission, refunded, deliveredCount, pendingCount };
  }, [rangedOrders, commRate]);

  return (
    <View style={styles.container}>
      {/* Website Sub-Tabs */}
      <View style={styles.subTabsBar}>
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'queue', label: 'Settlement Queue' },
          { id: 'rules', label: 'Commission Rules' },
        ].map((t) => {
          const active = subTab === t.id;
          return (
            <TouchableOpacity
              key={t.id}
              style={[styles.subTabBtn, active && styles.subTabBtnActive]}
              onPress={() => setSubTab(t.id)}
            >
              <Text style={[styles.subTabText, active && { color: '#FFFFFF' }]}>{t.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
      >
        {subTab === 'rules' ? (
          <View style={styles.card}>
            <Text style={styles.sectionHeading}>Territory Commission &amp; Settlement Rules</Text>
            <Text style={styles.ruleLine}>
              • Regional Hub Margin: <Text style={styles.bold}>{commRate}%</Text> on non-cancelled orders in PIN {distributor?.primaryPincode || 'Territory'}.
            </Text>
            <Text style={styles.ruleLine}>
              • Store Pickup &amp; Courier orders earn identical territory commission upon completion.
            </Text>
            <Text style={styles.ruleLine}>
              • Cancelled or refunded orders reconcile hub commission to ₹ 0.00 automatically.
            </Text>
            <Text style={styles.ruleLine}>
              • Weekly settlements are remitted directly to the verified hub bank account.
            </Text>
          </View>
        ) : (
          <>
            {/* 2x2 KPI Gradient Cards */}
            <View style={styles.kpiGrid}>
              <View style={[styles.kpiCard, { backgroundColor: '#EEF2FF', borderColor: '#C7D2FE' }]}>
                <Text style={[styles.kpiTitle, { color: COLORS.primary }]}>Gross Territory Sales</Text>
                <Text style={styles.kpiVal}>₹ {formatInr(financeStats.gross)}</Text>
                <Text style={styles.kpiSub}>{rangedOrders.length} orders</Text>
              </View>
              <View style={[styles.kpiCard, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
                <Text style={[styles.kpiTitle, { color: '#15803D' }]}>Net Hub Commission</Text>
                <Text style={[styles.kpiVal, { color: '#15803D' }]}>₹ {formatInr(financeStats.netCommission)}</Text>
                <Text style={styles.kpiSub}>{commRate}% Hub Margin</Text>
              </View>
              <View style={[styles.kpiCard, { backgroundColor: '#FEFCE8', borderColor: '#FDE047' }]}>
                <Text style={[styles.kpiTitle, { color: '#A16207' }]}>Settled / In Transit</Text>
                <Text style={[styles.kpiVal, { color: '#B45309' }]}>
                  {financeStats.deliveredCount} / {financeStats.pendingCount}
                </Text>
                <Text style={styles.kpiSub}>Completed vs Active</Text>
              </View>
              <View style={[styles.kpiCard, { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' }]}>
                <Text style={[styles.kpiTitle, { color: '#B91C1C' }]}>Refunded / Cancelled</Text>
                <Text style={[styles.kpiVal, { color: COLORS.rose }]}>₹ {formatInr(financeStats.refunded)}</Text>
                <Text style={styles.kpiSub}>Reconciled</Text>
              </View>
            </View>

            {/* Time Range Pills + Search */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ flexGrow: 0, flexShrink: 0 }}
              contentContainerStyle={styles.chipsRow}
            >
              {[
                { id: 'ALL', label: 'All Time' },
                { id: 'TODAY', label: 'Today' },
                { id: 'WEEK', label: 'Last 7 Days' },
                { id: 'MONTH', label: 'Last 30 Days' },
              ].map((r) => {
                const active = timeRange === r.id;
                return (
                  <TouchableOpacity
                    key={r.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setTimeRange(r.id)}
                  >
                    <Text style={[styles.chipText, active && { color: '#FFFFFF' }]}>{r.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={styles.searchBar}>
              <Ionicons name="search-outline" size={17} color={COLORS.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search Order ID or customer..."
                placeholderTextColor={COLORS.textLight}
                value={search}
                onChangeText={setSearch}
              />
            </View>

            {/* Website Mobile Horizontal Ledger Table */}
            <View style={styles.tableCard}>
              <ScrollView horizontal showsHorizontalScrollIndicator style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}>
                <View style={{ flex: 1 }}>
                  <View style={styles.tableHeaderRow}>
                    <Text style={[styles.thCell, { width: 150 }]}>ORDER ID</Text>
                    <Text style={[styles.thCell, { width: 140 }]}>CUSTOMER</Text>
                    <Text style={[styles.thCell, { width: 105, textAlign: 'right' }]}>AMOUNT</Text>
                    <Text style={[styles.thCell, { width: 105, textAlign: 'right' }]}>COMMISSION</Text>
                    <Text style={[styles.thCell, { width: 145, textAlign: 'center' }]}>STATUS</Text>
                  </View>

                  <ScrollView style={styles.tableBodyScroll} nestedScrollEnabled showsVerticalScrollIndicator>
                  {rangedOrders.map((ord) => {
                    const st = String(ord.orderStatus || 'PLACED').toUpperCase();
                    const isCancelled = st.includes('CANCEL') || st.includes('REFUND');
                    const amt = Number(ord.totalAmount || 0);
                    const comm = isCancelled ? 0 : Number(ord.distributorCommission ?? (amt * commRate) / 100);
                    return (
                      <View key={ord.orderId} style={styles.tableRow}>
                        <View style={[styles.tdCell, { width: 150 }]}>
                          <Text style={styles.ordId}>#{ord.orderId}</Text>
                          <Text style={styles.ordSub}>
                            {ord.createdAt ? String(ord.createdAt).split('T')[0] : 'Recent'}
                          </Text>
                        </View>
                        <View style={[styles.tdCell, { width: 140 }]}>
                          <Text style={styles.ordId} numberOfLines={1}>
                            {ord.customerName || ord.customerEmail || 'Customer'}
                          </Text>
                        </View>
                        <View style={[styles.tdCell, { width: 105, alignItems: 'flex-end' }]}>
                          <Text style={styles.ordId}>₹ {formatInr(amt)}</Text>
                        </View>
                        <View style={[styles.tdCell, { width: 105, alignItems: 'flex-end' }]}>
                          <Text style={[styles.ordId, { color: isCancelled ? COLORS.rose : COLORS.emeraldDark }]}>
                            {isCancelled ? '₹ 0.00' : `+ ₹ ${formatInr(comm)}`}
                          </Text>
                        </View>
                        <View style={[styles.tdCell, { width: 145, alignItems: 'center' }]}>
                          <View style={[styles.statusPill, isCancelled ? styles.pillRose : styles.pillGreen]}>
                            <Text
                              style={[styles.statusPillText, { color: isCancelled ? COLORS.rose : COLORS.emeraldDark }]}
                              numberOfLines={1}
                            >
                              {st}
                            </Text>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                  </ScrollView>
                </View>
              </ScrollView>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  subTabsBar: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  subTabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.borderLight,
    alignItems: 'center',
  },
  subTabBtnActive: { backgroundColor: COLORS.primary },
  subTabText: { fontSize: 12, fontWeight: '800', color: COLORS.textBody },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1, padding: 14, paddingBottom: 92 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  kpiCard: { width: '48.4%', borderRadius: 14, padding: 12, borderWidth: 1 },
  kpiTitle: { fontSize: 11.5, fontWeight: '800', marginBottom: 4 },
  kpiVal: { fontSize: 18, fontWeight: '900', color: COLORS.textDark },
  kpiSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  chipsRow: { gap: 8, marginBottom: 10 },
  chip: { paddingHorizontal: 13, paddingVertical: 6, borderRadius: 20, backgroundColor: COLORS.borderLight },
  chipActive: { backgroundColor: COLORS.primary },
  chipText: { fontSize: 12, fontWeight: '700', color: COLORS.textBody },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
    marginBottom: 12,
  },
  searchInput: { flex: 1, fontSize: 13, color: COLORS.textDark },
  tableCard: {
    flex: 1,
    minHeight: 280,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  tableBodyScroll: {
    flex: 1,
    maxHeight: 520,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  thCell: { fontSize: 10.5, fontWeight: '800', color: COLORS.textMuted },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  tdCell: { justifyContent: 'center', paddingRight: 8 },
  ordId: { fontSize: 12.5, fontWeight: '800', color: COLORS.textDark },
  ordSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 1 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  pillGreen: { backgroundColor: COLORS.emeraldBg },
  pillRose: { backgroundColor: COLORS.roseBg },
  statusPillText: { fontSize: 10, fontWeight: '800' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sectionHeading: { fontSize: 15, fontWeight: '800', color: COLORS.textDark, marginBottom: 12 },
  ruleLine: { fontSize: 13, color: COLORS.textBody, lineHeight: 20, marginBottom: 8 },
  bold: { fontWeight: '800', color: COLORS.primary },
});
