import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  RefreshControl,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, formatInr } from '../../constants/theme';

export default function DistributorCustomersScreen({
  customers = [],
  members = [],
  orders = [],
  inventory = [],
  distributor,
  selectedCustomer: controlledCustomer,
  onSelectCustomer,
  refreshing = false,
  onRefresh,
  onInspectOrder,
  registerBackHandler,
}) {
  const [search, setSearch] = useState('');
  const [internalCustomer, setInternalCustomer] = useState(null);
  const selectedCustomer = onSelectCustomer ? controlledCustomer : internalCustomer;
  const setSelectedCustomer = onSelectCustomer || setInternalCustomer;
  const pin = distributor?.primaryPincode || distributor?.parentHubPincode || 'Territory';

  const productImageMap = useMemo(() => {
    const map = new Map();
    (inventory || []).forEach((item) => {
      const pid = String(item.productId || item.id || '').trim();
      const img = item.image || item.imageUrl || item.img || item.thumbnail || '';
      if (pid && img) map.set(pid, img);
    });
    return map;
  }, [inventory]);

  useEffect(() => {
    if (!registerBackHandler) return undefined;
    registerBackHandler(() => {
      if (selectedCustomer) {
        setSelectedCustomer(null);
        return true;
      }
      return false;
    });
    return () => registerBackHandler(null);
  }, [selectedCustomer, registerBackHandler]);

  const memberMap = useMemo(() => {
    const map = new Map();
    (members || []).forEach((m) => {
      const email = String(m.email || m.customerEmail || '').trim().toLowerCase();
      if (email) map.set(email, m);
    });
    return map;
  }, [members]);

  const filtered = useMemo(() => {
    return (customers || []).filter((c) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      const hay = `${c.name || c.fullName || ''} ${c.email || ''} ${c.phone || ''} ${c.pincode || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [customers, search]);

  const activeBuyersCount = useMemo(
    () => customers.filter((c) => Number(c.totalOrders ?? c.orderCount ?? c.ordersCount ?? 0) > 0).length,
    [customers]
  );

  const memberCount = useMemo(
    () =>
      customers.filter(
        (c) => c.isMember || (c.email && memberMap.has(String(c.email).trim().toLowerCase()))
      ).length,
    [customers, memberMap]
  );

  if (selectedCustomer) {
    const emailKey = String(selectedCustomer.email || '').trim().toLowerCase();
    const mem = memberMap.get(emailKey);
    const custOrders = (orders || []).filter(
      (o) => String(o.customerEmail || '').trim().toLowerCase() === emailKey
    );
    const totalOrders = Number(
      selectedCustomer.totalOrders ?? selectedCustomer.orderCount ?? custOrders.length ?? 0
    );
    const totalSpent = Number(selectedCustomer.totalSpent ?? selectedCustomer.totalSpend ?? 0);

    return (
      <View style={styles.container}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.detailContent}>
          <View style={styles.detailCard}>
            <View style={styles.profileRow}>
              <View style={styles.avatarLg}>
                <Text style={styles.avatarLgText}>
                  {String(selectedCustomer.name || selectedCustomer.email || 'C').charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailName}>{selectedCustomer.name || 'Customer'}</Text>
                <Text style={styles.detailSub}>{selectedCustomer.email || '—'}</Text>
                {selectedCustomer.phone ? <Text style={styles.detailSub}>{selectedCustomer.phone}</Text> : null}
              </View>
              <View style={[styles.tierPill, mem ? styles.tierMember : styles.tierGuest]}>
                <Text style={[styles.tierText, mem ? { color: COLORS.emeraldDark } : { color: COLORS.textBody }]}>
                  {mem ? `${mem.plan || 'MEMBER'}` : 'Guest'}
                </Text>
              </View>
            </View>

            <View style={styles.detailStatsRow}>
              <View style={[styles.detailStatBox, { flex: 0.85 }]}>
                <Text style={styles.detailStatVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                  {totalOrders}
                </Text>
                <Text style={styles.detailStatLbl}>Orders</Text>
              </View>
              <View style={[styles.detailStatBox, { flex: 1.5 }]}>
                <Text style={styles.detailStatVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                  ₹ {formatInr(totalSpent)}
                </Text>
                <Text style={styles.detailStatLbl}>Total Spent</Text>
              </View>
              <View style={[styles.detailStatBox, { flex: 0.95 }]}>
                <Text style={styles.detailStatVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                  {selectedCustomer.pincode || pin}
                </Text>
                <Text style={styles.detailStatLbl}>Territory PIN</Text>
              </View>
            </View>
          </View>

          <View style={[styles.detailCard, { flex: 1 }]}>
            <Text style={styles.sectionHeading}>Customer Order History ({custOrders.length})</Text>
            {custOrders.length === 0 ? (
              <Text style={styles.emptySub}>No order records available for this customer.</Text>
            ) : (
              custOrders.map((ord) => {
                const items = Array.isArray(ord.items) ? ord.items : [];
                const firstItem = items[0] || {};
                const extraCount = Math.max(0, items.length - 1);
                const prodName =
                  firstItem.productName ||
                  firstItem.name ||
                  (firstItem.productId ? `Product ${firstItem.productId}` : 'Atomy Order');
                const prodImg =
                  firstItem.image ||
                  firstItem.imageUrl ||
                  firstItem.img ||
                  firstItem.thumbnail ||
                  productImageMap.get(String(firstItem.productId || '').trim()) ||
                  null;

                return (
                  <TouchableOpacity
                    key={ord.orderId}
                    style={styles.orderMiniRow}
                    onPress={() => onInspectOrder && onInspectOrder(ord.orderId)}
                  >
                    {prodImg ? (
                      <Image source={{ uri: prodImg }} style={styles.orderThumb} resizeMode="cover" />
                    ) : (
                      <View style={styles.orderThumbFallback}>
                        <Ionicons name="cube-outline" size={18} color={COLORS.primary} />
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.orderProdName} numberOfLines={1}>
                        {prodName}
                        {extraCount > 0 ? ` (+${extraCount} more)` : ''}
                      </Text>
                      <Text style={styles.orderMiniId} numberOfLines={1}>
                        #{ord.orderId} • {ord.orderStatus || 'PLACED'}
                      </Text>
                    </View>
                    <Text style={styles.orderMiniAmt}>₹ {formatInr(ord.totalAmount)}</Text>
                    <Ionicons name="chevron-forward" size={15} color={COLORS.primary} />
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
      >
        {/* 2x2 Website Gradient KPIs */}
        <View style={styles.kpiGrid}>
          <View style={[styles.kpiCard, { backgroundColor: '#EEF2FF', borderColor: '#C7D2FE' }]}>
            <Text style={[styles.kpiTitle, { color: COLORS.primary }]}>Total Customers</Text>
            <Text style={styles.kpiVal}>{customers.length}</Text>
            <Text style={styles.kpiSub}>PIN {pin}</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
            <Text style={[styles.kpiTitle, { color: '#15803D' }]}>Active Buyers</Text>
            <Text style={[styles.kpiVal, { color: '#15803D' }]}>{activeBuyersCount}</Text>
            <Text style={styles.kpiSub}>Placed 1+ orders</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: '#FEFCE8', borderColor: '#FDE047' }]}>
            <Text style={[styles.kpiTitle, { color: '#A16207' }]}>Atomy Members</Text>
            <Text style={[styles.kpiVal, { color: '#B45309' }]}>{memberCount}</Text>
            <Text style={styles.kpiSub}>Verified plans</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: '#F8FAFC', borderColor: COLORS.border }]}>
            <Text style={[styles.kpiTitle, { color: COLORS.textBody }]}>Guest Buyers</Text>
            <Text style={styles.kpiVal}>{Math.max(0, customers.length - memberCount)}</Text>
            <Text style={styles.kpiSub}>Non-member</Text>
          </View>
        </View>

        {/* Search */}
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name, phone, email, or PIN..."
            placeholderTextColor={COLORS.textLight}
            value={search}
            onChangeText={setSearch}
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={16} color={COLORS.textLight} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Website Mobile Horizontal Table */}
        {filtered.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="people-outline" size={40} color={COLORS.textLight} />
            <Text style={styles.emptyTitle}>No Territory Customers</Text>
            <Text style={styles.emptySub}>Customers who register or order in PIN {pin} will appear here.</Text>
          </View>
        ) : (
          <View style={styles.tableCard}>
            <ScrollView horizontal showsHorizontalScrollIndicator style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}>
              <View style={{ flex: 1 }}>
                <View style={styles.tableHeaderRow}>
                  <Text style={[styles.thCell, { width: 170 }]}>CUSTOMER</Text>
                  <Text style={[styles.thCell, { width: 180 }]}>CONTACT</Text>
                  <Text style={[styles.thCell, { width: 100 }]}>TIER</Text>
                  <Text style={[styles.thCell, { width: 80, textAlign: 'center' }]}>ORDERS</Text>
                  <Text style={[styles.thCell, { width: 110, textAlign: 'right' }]}>TOTAL SPENT</Text>
                  <Text style={[styles.thCell, { width: 85, textAlign: 'right' }]}>ACTION</Text>
                </View>

                <ScrollView style={styles.tableBodyScroll} nestedScrollEnabled showsVerticalScrollIndicator>
                {filtered.map((cust, idx) => {
                  const name = cust.name || cust.fullName || cust.email || 'Customer';
                  const emailKey = String(cust.email || '').trim().toLowerCase();
                  const mem = memberMap.get(emailKey);
                  const isMember = Boolean(cust.isMember || mem);
                  const ordersCount = Number(cust.totalOrders ?? cust.orderCount ?? cust.ordersCount ?? 0);
                  const spend = Number(cust.totalSpent ?? cust.totalSpend ?? 0);

                  return (
                    <TouchableOpacity
                      key={cust.id || cust.email || idx}
                      style={styles.tableRow}
                      onPress={() => setSelectedCustomer(cust)}
                    >
                      <View style={[styles.tdCell, { width: 170 }]}>
                        <Text style={styles.custName} numberOfLines={1}>{name}</Text>
                        <Text style={styles.custSub}>PIN {cust.pincode || pin}</Text>
                      </View>

                      <View style={[styles.tdCell, { width: 180 }]}>
                        <Text style={styles.custSub} numberOfLines={1}>{cust.email || '—'}</Text>
                        <Text style={styles.custSub}>{cust.phone || '—'}</Text>
                      </View>

                      <View style={[styles.tdCell, { width: 100 }]}>
                        <View style={[styles.tierPill, isMember ? styles.tierMember : styles.tierGuest]}>
                          <Text style={[styles.tierText, isMember ? { color: COLORS.emeraldDark } : { color: COLORS.textBody }]}>
                            {mem ? (mem.plan || 'MEMBER') : isMember ? 'Member' : 'Guest'}
                          </Text>
                        </View>
                      </View>

                      <View style={[styles.tdCell, { width: 80, alignItems: 'center' }]}>
                        <Text style={styles.numText}>{ordersCount}</Text>
                      </View>

                      <View style={[styles.tdCell, { width: 110, alignItems: 'flex-end' }]}>
                        <Text style={styles.numText}>₹ {formatInr(spend)}</Text>
                      </View>

                      <View style={[styles.tdCell, { width: 85, alignItems: 'flex-end' }]}>
                        <View style={styles.inspectBtn}>
                          <Text style={styles.inspectBtnText}>View</Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })}
                </ScrollView>
              </View>
            </ScrollView>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1, padding: 14, paddingBottom: 92 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  kpiCard: { width: '48.4%', borderRadius: 14, padding: 12, borderWidth: 1 },
  kpiTitle: { fontSize: 11.5, fontWeight: '800', marginBottom: 4 },
  kpiVal: { fontSize: 20, fontWeight: '900', color: COLORS.textDark },
  kpiSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    marginBottom: 12,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: COLORS.textDark },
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
  custName: { fontSize: 13.5, fontWeight: '800', color: COLORS.textDark },
  custSub: { fontSize: 11.5, color: COLORS.textMuted, marginTop: 1 },
  numText: { fontSize: 13, fontWeight: '800', color: COLORS.textDark },
  tierPill: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  tierMember: { backgroundColor: COLORS.emeraldBg },
  tierGuest: { backgroundColor: COLORS.borderLight },
  tierText: { fontSize: 10.5, fontWeight: '800' },
  inspectBtn: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  inspectBtnText: { fontSize: 11.5, fontWeight: '800', color: COLORS.primary },

  detailTopBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  backText: { fontSize: 13.5, fontWeight: '800', color: COLORS.primary },
  detailContent: { flexGrow: 1, padding: 14, paddingBottom: 92, gap: 12 },
  detailCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarLg: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLgText: { fontSize: 18, fontWeight: '900', color: '#FFFFFF' },
  detailName: { fontSize: 16, fontWeight: '800', color: COLORS.textDark },
  detailSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  detailStatsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  detailStatBox: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailStatVal: { fontSize: 13.5, fontWeight: '900', color: COLORS.textDark, textAlign: 'center' },
  detailStatLbl: { fontSize: 10.5, color: COLORS.textMuted, marginTop: 3, textAlign: 'center' },
  sectionHeading: { fontSize: 14, fontWeight: '800', color: COLORS.textDark, marginBottom: 10 },
  orderMiniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  orderThumb: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  orderThumbFallback: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderProdName: { fontSize: 13, fontWeight: '800', color: COLORS.textDark },
  orderMiniId: { fontSize: 11.5, fontWeight: '600', color: COLORS.textMuted, marginTop: 2 },
  orderMiniMeta: { fontSize: 11.5, color: COLORS.textMuted, marginTop: 1 },
  orderMiniAmt: { fontSize: 13.5, fontWeight: '800', color: COLORS.primary },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textDark },
  emptySub: { fontSize: 12.5, color: COLORS.textMuted, textAlign: 'center' },
});
