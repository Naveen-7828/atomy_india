import React, { useState, useMemo, useEffect } from 'react';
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

export default function DistributorMembershipsScreen({
  members = [],
  customers = [],
  orders = [],
  distributor,
  refreshing = false,
  onRefresh,
  registerBackHandler,
}) {
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState('ALL');
  const [selectedMember, setSelectedMember] = useState(null);

  useEffect(() => {
    if (!registerBackHandler) return undefined;
    registerBackHandler(() => {
      if (selectedMember) {
        setSelectedMember(null);
        return true;
      }
      return false;
    });
    return () => registerBackHandler(null);
  }, [selectedMember, registerBackHandler]);

  const pin = distributor?.primaryPincode || distributor?.parentHubPincode || '';

  const territoryMembers = useMemo(() => {
    const myPins = new Set(
      [
        distributor?.primaryPincode,
        distributor?.parentHubPincode,
        distributor?.pincode,
        ...(Array.isArray(distributor?.assignedPincodes) ? distributor.assignedPincodes : []),
      ]
        .filter(Boolean)
        .map((p) => String(p).trim())
    );

    const territoryEmails = new Set(
      [
        ...(orders || []).map((o) => String(o.customerEmail || '').trim().toLowerCase()),
        ...(customers || []).map((c) => String(c.email || '').trim().toLowerCase()),
      ].filter(Boolean)
    );

    const filteredByTerritory = (members || []).filter((m) => {
      const mPin = String(m.pincode || m.pin || '').trim();
      const email = String(m.email || m.customerEmail || '').trim().toLowerCase();
      if (myPins.size > 0 && myPins.has(mPin)) return true;
      if (email && territoryEmails.has(email)) return true;
      return myPins.size === 0 && territoryEmails.size === 0;
    });

    const dedup = new Map();
    for (const m of filteredByTerritory) {
      const key = String(m.email || m.customerEmail || m.id || '').trim().toLowerCase();
      if (!key) continue;
      if (!dedup.has(key)) dedup.set(key, m);
    }
    return Array.from(dedup.values());
  }, [members, orders, customers, distributor]);

  const filtered = useMemo(() => {
    return territoryMembers.filter((m) => {
      const plan = String(m.plan || '').toUpperCase();
      const status = String(m.status || '').toUpperCase();
      if (planFilter === 'ACTIVE' && status !== 'ACTIVE') return false;
      if (planFilter === 'ANNUAL' && plan !== 'ANNUAL') return false;
      if (planFilter === 'MONTHLY' && plan !== 'MONTHLY') return false;
      if (planFilter === 'EXPIRED' && status !== 'EXPIRED') return false;

      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${m.customerName || m.name || ''} ${m.email || m.customerEmail || ''} ${m.phone || ''} ${m.pincode || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [territoryMembers, planFilter, search]);

  const activeCount = territoryMembers.filter((m) => String(m.status || '').toUpperCase() === 'ACTIVE').length;
  const annualCount = territoryMembers.filter((m) => String(m.plan || '').toUpperCase() === 'ANNUAL').length;
  const monthlyCount = territoryMembers.filter((m) => String(m.plan || '').toUpperCase() === 'MONTHLY').length;

  if (selectedMember) {
    const isActive = String(selectedMember.status || '').toUpperCase() === 'ACTIVE';
    const history = Array.isArray(selectedMember.purchaseHistory) ? selectedMember.purchaseHistory : [];

    return (
      <View style={styles.container}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.detailContent}>
          <View style={styles.detailCard}>
            <View style={styles.detailHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailName}>{selectedMember.customerName || selectedMember.name || 'Member'}</Text>
                <Text style={styles.detailSub}>{selectedMember.email || selectedMember.customerEmail || '—'}</Text>
                {selectedMember.phone ? <Text style={styles.detailSub}>{selectedMember.phone}</Text> : null}
              </View>
              <View style={[styles.statusPill, isActive ? styles.pillGreen : styles.pillRose]}>
                <Text style={[styles.statusPillText, { color: isActive ? COLORS.emeraldDark : COLORS.rose }]}>
                  {selectedMember.status || 'ACTIVE'}
                </Text>
              </View>
            </View>

            <View style={styles.detailGrid}>
              <View style={styles.detailCell}>
                <Text style={styles.cellLbl}>Plan</Text>
                <Text style={styles.cellVal}>{selectedMember.plan || 'ANNUAL'}</Text>
              </View>
              <View style={styles.detailCell}>
                <Text style={styles.cellLbl}>Start Date</Text>
                <Text style={styles.cellVal}>{selectedMember.startDate || '—'}</Text>
              </View>
              <View style={styles.detailCell}>
                <Text style={styles.cellLbl}>Expiry Date</Text>
                <Text style={styles.cellVal}>{selectedMember.expiryDate || '—'}</Text>
              </View>
              <View style={styles.detailCell}>
                <Text style={styles.cellLbl}>Territory PIN</Text>
                <Text style={styles.cellVal}>{selectedMember.pincode || pin || '—'}</Text>
              </View>
            </View>
          </View>

          <View style={styles.detailCard}>
            <Text style={styles.sectionHeading}>Subscription &amp; Renewal History ({history.length})</Text>
            {history.length === 0 ? (
              <Text style={styles.emptySub}>Enrolled in {selectedMember.plan || 'Annual'} plan.</Text>
            ) : (
              history.map((h, i) => (
                <View key={i} style={styles.histRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.memberName}>{h.plan || selectedMember.plan} Plan</Text>
                    <Text style={styles.memberSub}>{h.date || h.purchasedAt || '—'}</Text>
                  </View>
                  <Text style={styles.numText}>₹ {formatInr(h.amount || 0)}</Text>
                </View>
              ))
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
        <View style={styles.kpiGrid}>
          <View style={[styles.kpiCard, { backgroundColor: '#EEF2FF', borderColor: '#C7D2FE' }]}>
            <Text style={[styles.kpiTitle, { color: COLORS.primary }]}>Total Members</Text>
            <Text style={styles.kpiVal}>{territoryMembers.length}</Text>
            <Text style={styles.kpiSub}>PIN {pin || 'Hub'}</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
            <Text style={[styles.kpiTitle, { color: '#15803D' }]}>Active Plans</Text>
            <Text style={[styles.kpiVal, { color: '#15803D' }]}>{activeCount}</Text>
            <Text style={styles.kpiSub}>Valid benefits</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: '#FEFCE8', borderColor: '#FDE047' }]}>
            <Text style={[styles.kpiTitle, { color: '#A16207' }]}>Annual Plans</Text>
            <Text style={[styles.kpiVal, { color: '#B45309' }]}>{annualCount}</Text>
            <Text style={styles.kpiSub}>Yearly tier</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: '#F8FAFC', borderColor: COLORS.border }]}>
            <Text style={[styles.kpiTitle, { color: COLORS.textBody }]}>Monthly Plans</Text>
            <Text style={styles.kpiVal}>{monthlyCount}</Text>
            <Text style={styles.kpiSub}>Monthly tier</Text>
          </View>
        </View>

        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search member name, email, phone, PIN..."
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

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0, flexShrink: 0 }}
          contentContainerStyle={styles.chipsRow}
        >
          {[
            { id: 'ALL', label: `All (${territoryMembers.length})` },
            { id: 'ACTIVE', label: 'Active' },
            { id: 'ANNUAL', label: 'Annual' },
            { id: 'MONTHLY', label: 'Monthly' },
            { id: 'EXPIRED', label: 'Expired' },
          ].map((c) => {
            const active = planFilter === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setPlanFilter(c.id)}
              >
                <Text style={[styles.chipText, active && { color: '#FFFFFF' }]}>{c.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {filtered.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="ribbon-outline" size={40} color={COLORS.textLight} />
            <Text style={styles.emptyTitle}>No Membership Accounts</Text>
            <Text style={styles.emptySub}>Territory members enrolled in Atomy plans will appear here.</Text>
          </View>
        ) : (
          <View style={styles.tableCard}>
            <ScrollView horizontal showsHorizontalScrollIndicator style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}>
              <View style={{ flex: 1 }}>
                <View style={styles.tableHeaderRow}>
                  <Text style={[styles.thCell, { width: 165 }]}>MEMBER</Text>
                  <Text style={[styles.thCell, { width: 180 }]}>CONTACT</Text>
                  <Text style={[styles.thCell, { width: 95 }]}>PLAN</Text>
                  <Text style={[styles.thCell, { width: 95 }]}>STATUS</Text>
                  <Text style={[styles.thCell, { width: 105 }]}>EXPIRY</Text>
                  <Text style={[styles.thCell, { width: 80, textAlign: 'right' }]}>ACTION</Text>
                </View>

                <ScrollView style={styles.tableBodyScroll} nestedScrollEnabled showsVerticalScrollIndicator>
                {filtered.map((m, idx) => {
                  const isActive = String(m.status || '').toUpperCase() === 'ACTIVE';
                  return (
                    <TouchableOpacity
                      key={m.id || m.email || idx}
                      style={styles.tableRow}
                      onPress={() => setSelectedMember(m)}
                    >
                      <View style={[styles.tdCell, { width: 165 }]}>
                        <Text style={styles.memberName} numberOfLines={1}>
                          {m.customerName || m.name || 'Atomy Member'}
                        </Text>
                        <Text style={styles.memberSub}>PIN {m.pincode || pin || '—'}</Text>
                      </View>
                      <View style={[styles.tdCell, { width: 180 }]}>
                        <Text style={styles.memberSub} numberOfLines={1}>{m.email || m.customerEmail || '—'}</Text>
                        <Text style={styles.memberSub}>{m.phone || '—'}</Text>
                      </View>
                      <View style={[styles.tdCell, { width: 95 }]}>
                        <View style={styles.planPill}>
                          <Text style={styles.planPillText}>{m.plan || 'ANNUAL'}</Text>
                        </View>
                      </View>
                      <View style={[styles.tdCell, { width: 95 }]}>
                        <View style={[styles.statusPill, isActive ? styles.pillGreen : styles.pillRose]}>
                          <Text style={[styles.statusPillText, { color: isActive ? COLORS.emeraldDark : COLORS.rose }]}>
                            {m.status || 'ACTIVE'}
                          </Text>
                        </View>
                      </View>
                      <View style={[styles.tdCell, { width: 105 }]}>
                        <Text style={styles.numText}>{m.expiryDate || '—'}</Text>
                      </View>
                      <View style={[styles.tdCell, { width: 80, alignItems: 'flex-end' }]}>
                        <View style={styles.viewBtn}>
                          <Text style={styles.viewBtnText}>View</Text>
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
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: COLORS.textDark },
  chipsRow: { gap: 8, marginBottom: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, backgroundColor: COLORS.borderLight },
  chipActive: { backgroundColor: COLORS.primary },
  chipText: { fontSize: 12.5, fontWeight: '700', color: COLORS.textBody },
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
  memberName: { fontSize: 13.5, fontWeight: '800', color: COLORS.textDark },
  memberSub: { fontSize: 11.5, color: COLORS.textMuted, marginTop: 1 },
  planPill: { alignSelf: 'flex-start', backgroundColor: COLORS.primaryLight, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  planPillText: { fontSize: 10.5, fontWeight: '800', color: COLORS.primary },
  statusPill: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  pillGreen: { backgroundColor: COLORS.emeraldBg },
  pillRose: { backgroundColor: COLORS.roseBg },
  statusPillText: { fontSize: 10.5, fontWeight: '800' },
  numText: { fontSize: 12.5, fontWeight: '700', color: COLORS.textDark },
  viewBtn: { backgroundColor: COLORS.primaryLight, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  viewBtnText: { fontSize: 11.5, fontWeight: '800', color: COLORS.primary },

  detailTopBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  backText: { fontSize: 13.5, fontWeight: '800', color: COLORS.primary },
  detailContent: { padding: 14, paddingBottom: 110, gap: 12 },
  detailCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  detailHeaderRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  detailName: { fontSize: 16, fontWeight: '800', color: COLORS.textDark },
  detailSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  detailGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  detailCell: { width: '47%', backgroundColor: COLORS.background, padding: 10, borderRadius: 10 },
  cellLbl: { fontSize: 10.5, fontWeight: '700', color: COLORS.textMuted, textTransform: 'uppercase' },
  cellVal: { fontSize: 13.5, fontWeight: '800', color: COLORS.textDark, marginTop: 2 },
  sectionHeading: { fontSize: 14, fontWeight: '800', color: COLORS.textDark, marginBottom: 10 },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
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
