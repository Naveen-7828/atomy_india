import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, formatInr } from '../../constants/theme';

const getOrderTimestamp = (order) => {
  if (!order) return Date.now();
  const raw = order.createdAt || order.date || order.orderDate;
  if (raw) {
    const d = new Date(raw);
    if (!isNaN(d.getTime())) return d.getTime();
  }
  if (order.orderId && /^ORD-(\d{4})(\d{2})(\d{2})/i.test(order.orderId)) {
    const m = order.orderId.match(/^ORD-(\d{4})(\d{2})(\d{2})/i);
    if (m) {
      return new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10), 12, 0).getTime();
    }
  }
  return Date.now();
};

export default function DistributorFinanceScreen({
  distributor,
  orders = [],
  refreshing = false,
  onRefresh,
}) {
  const [activeSubTab, setActiveSubTab] = useState('overview'); // 'overview' | 'payouts'
  const [payoutCycle, setPayoutCycle] = useState('WEEKLY'); // 'WEEKLY' | 'MONTHLY'
  const [timeRange, setTimeRange] = useState('ALL'); // 'ALL' | 'TODAY' | 'WEEK' | 'MONTH' | 'CUSTOM'
  const [customFromDate, setCustomFromDate] = useState('');
  const [customToDate, setCustomToDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'PAID' | 'REFUNDED' | 'CANCELLED'
  const [openDropdown, setOpenDropdown] = useState(null); // null | 'TIME' | 'STATUS'
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectedOrder, setInspectedOrder] = useState(null);

  const commRate = Number(distributor?.commissionRate ?? distributor?.commissionPercent ?? 8.0);

  const validPins = useMemo(() => {
    const s = new Set(Array.isArray(distributor?.assignedPincodes) ? distributor.assignedPincodes.map(String) : []);
    if (distributor?.primaryPincode) s.add(String(distributor.primaryPincode).trim());
    return s;
  }, [distributor]);

  const territoryOrders = useMemo(() => {
    if (validPins.size === 0) return orders || [];
    return (orders || []).filter((o) => {
      const p = String(o.pincode || o.shippingAddress?.pincode || '').trim();
      return p ? validPins.has(p) : true;
    });
  }, [orders, validPins]);

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const sevenDaysAgo = startOfToday - 7 * 86400000;
  const thirtyDaysAgo = startOfToday - 30 * 86400000;

  // Master Financial Computations matching website DistributorFinancePage.jsx
  const financeStats = useMemo(() => {
    let todayGrossSales = 0;
    let todayOrdersCount = 0;
    let overallGrossSales = 0;
    let totalRefundedAmount = 0;
    let centralPayoutReceived = 0;
    let settledPayoutCount = 0;
    let pendingCentralPayout = 0;
    let pendingPayoutCount = 0;

    const methodTotals = {
      ONLINE_UPI: 0,
      CREDIT_DEBIT_CARD: 0,
      NET_BANKING: 0,
      CASH_ON_DELIVERY: 0,
    };

    territoryOrders.forEach((order) => {
      const amt = Number(order.totalAmount) || 0;
      const orderTs = getOrderTimestamp(order);
      const isToday = orderTs >= startOfToday;
      const st = String(order.orderStatus || '').toUpperCase();
      const retSt = String(order.returnStatus || '').toUpperCase();
      const isCancelledOrRefunded =
        st === 'CANCELLED' ||
        st === 'REFUNDED' ||
        retSt === 'REFUNDED' ||
        String(order.paymentStatus || '').toUpperCase() === 'REFUNDED';

      if (!isCancelledOrRefunded) {
        overallGrossSales += amt;
        const deliveryFee = Number(order.shippingFee) || 0;
        const productAmt = Math.max(0, amt - deliveryFee);
        const dpAmt = Math.round(productAmt * 0.8 * 100) / 100;
        const profitAmt = Math.max(0, productAmt - dpAmt);
        const orderComm = Math.round(((amt * commRate) / 100) * 100) / 100;
        const orderPayout = dpAmt + profitAmt + orderComm + deliveryFee;

        const isSettled =
          st === 'DELIVERED' ||
          st === 'COLLECTED' ||
          String(order.pickupStatus || '').toUpperCase() === 'COLLECTED' ||
          String(order.payoutStatus || '').toUpperCase() === 'SETTLED';

        if (isSettled) {
          centralPayoutReceived += orderPayout;
          settledPayoutCount += 1;
        } else {
          pendingCentralPayout += orderPayout;
          pendingPayoutCount += 1;
        }

        if (isToday) {
          todayGrossSales += amt;
          todayOrdersCount += 1;
        }

        const m = String(order.paymentMethod || 'ONLINE_UPI').toUpperCase();
        if (methodTotals[m] !== undefined) methodTotals[m] += amt;
        else methodTotals.ONLINE_UPI += amt;
      } else {
        totalRefundedAmount += amt;
      }
    });

    const netRealizedRevenue = Math.max(0, overallGrossSales - totalRefundedAmount);
    const partnerCommissionEarned = (netRealizedRevenue * commRate) / 100;

    return {
      todayGrossSales,
      todayOrdersCount,
      overallOrdersCount: territoryOrders.length,
      overallGrossSales,
      centralPayoutReceived,
      settledPayoutCount,
      pendingCentralPayout,
      pendingPayoutCount,
      netRealizedRevenue,
      partnerCommissionEarned,
      methodTotals,
    };
  }, [territoryOrders, startOfToday, commRate]);

  // Weekly / Monthly Central Payout Periods
  const payoutPeriods = useMemo(() => {
    const groups = new Map();
    territoryOrders.forEach((order) => {
      const st = String(order.orderStatus || '').toUpperCase();
      const retSt = String(order.returnStatus || '').toUpperCase();
      const isRefunded =
        st === 'REFUNDED' ||
        retSt === 'REFUNDED' ||
        st === 'CANCELLED' ||
        String(order.paymentStatus || '').toUpperCase() === 'REFUNDED';
      if (isRefunded) return;

      const ts = getOrderTimestamp(order);
      const d = new Date(ts);
      let key = '';
      let label = '';
      let sortTs = 0;

      if (payoutCycle === 'MONTHLY') {
        key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        label = d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
        sortTs = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
      } else {
        const day = d.getDay();
        const diffToMonday = day === 0 ? -6 : 1 - day;
        const weekStart = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diffToMonday);
        const weekEnd = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 6);
        key = `${weekStart.getFullYear()}-${String(weekStart.getMonth() + 1).padStart(2, '0')}-${String(weekStart.getDate()).padStart(2, '0')}`;
        const fmt = (dt) => dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
        label = `${fmt(weekStart)} – ${fmt(weekEnd)} ${weekEnd.getFullYear()}`;
        sortTs = weekStart.getTime();
      }

      if (!groups.has(key)) {
        groups.set(key, {
          key,
          label,
          sortTs,
          ordersCount: 0,
          settledCount: 0,
          dpTotal: 0,
          profitTotal: 0,
          commissionTotal: 0,
          deliveryFeeTotal: 0,
          totalPayout: 0,
        });
      }

      const g = groups.get(key);
      const deliveryFee = Number(order.shippingFee) || 0;
      const grossAmt = Number(order.totalAmount) || 0;
      const productAmt = Math.max(0, grossAmt - deliveryFee);
      const dpAmt = Math.round(productAmt * 0.8 * 100) / 100;
      const profitAmt = Math.max(0, productAmt - dpAmt);
      const commAmt = Math.round(((grossAmt * commRate) / 100) * 100) / 100;
      const orderPayout = dpAmt + profitAmt + commAmt + deliveryFee;

      const isSettled =
        st === 'DELIVERED' ||
        st === 'COLLECTED' ||
        String(order.pickupStatus || '').toUpperCase() === 'COLLECTED' ||
        String(order.payoutStatus || '').toUpperCase() === 'SETTLED';

      g.ordersCount += 1;
      if (isSettled) g.settledCount += 1;
      g.dpTotal += dpAmt;
      g.profitTotal += profitAmt;
      g.commissionTotal += commAmt;
      g.deliveryFeeTotal += deliveryFee;
      g.totalPayout += orderPayout;
    });

    return Array.from(groups.values()).sort((a, b) => b.sortTs - a.sortTs);
  }, [territoryOrders, payoutCycle, commRate]);

  // Filtered Ledger Orders
  const filteredLedgerOrders = useMemo(() => {
    return territoryOrders.filter((order) => {
      const ts = getOrderTimestamp(order);
      if (timeRange === 'TODAY' && ts < startOfToday) return false;
      if (timeRange === 'WEEK' && ts < sevenDaysAgo) return false;
      if (timeRange === 'MONTH' && ts < thirtyDaysAgo) return false;
      if (timeRange === 'CUSTOM') {
        if (customFromDate.trim()) {
          const fromMs = new Date(`${customFromDate.trim()}T00:00:00`).getTime();
          if (!isNaN(fromMs) && ts < fromMs) return false;
        }
        if (customToDate.trim()) {
          const toMs = new Date(`${customToDate.trim()}T23:59:59`).getTime();
          if (!isNaN(toMs) && ts > toMs) return false;
        }
      }

      const st = String(order.orderStatus || '').toUpperCase();
      const retSt = String(order.returnStatus || '').toUpperCase();
      const isRef =
        st === 'REFUNDED' ||
        retSt === 'REFUNDED' ||
        st === 'CANCELLED' ||
        String(order.paymentStatus || '').toUpperCase() === 'REFUNDED';

      if (statusFilter === 'PAID' && isRef) return false;
      if (statusFilter === 'REFUNDED' && !isRef) return false;
      if (statusFilter === 'CANCELLED' && st !== 'CANCELLED') return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const hay = `${order.orderId || ''} ${order.customerName || ''} ${order.customerEmail || ''} ${order.customerPhone || ''} ${order.pincode || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [territoryOrders, timeRange, customFromDate, customToDate, statusFilter, searchQuery, startOfToday, sevenDaysAgo, thirtyDaysAgo]);

  return (
    <View style={styles.container}>
      {/* Sub-Tabs Matching Website */}
      <View style={styles.subTabsBar}>
        <TouchableOpacity
          style={[styles.subTabBtn, activeSubTab === 'overview' && styles.subTabBtnActive]}
          onPress={() => setActiveSubTab('overview')}
          activeOpacity={0.85}
        >
          <Ionicons
            name="document-text-outline"
            size={15}
            color={activeSubTab === 'overview' ? '#FFFFFF' : COLORS.textBody}
          />
          <Text style={[styles.subTabText, activeSubTab === 'overview' && { color: '#FFFFFF' }]}>
            Ledger &amp; Audit
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.subTabBtn, activeSubTab === 'payouts' && styles.subTabBtnActive]}
          onPress={() => setActiveSubTab('payouts')}
          activeOpacity={0.85}
        >
          <Ionicons
            name="cash-outline"
            size={15}
            color={activeSubTab === 'payouts' ? '#FFFFFF' : COLORS.textBody}
          />
          <Text style={[styles.subTabText, activeSubTab === 'payouts' && { color: '#FFFFFF' }]}>
            Payouts
          </Text>
          {financeStats.pendingPayoutCount > 0 && (
            <View style={[styles.subTabBadge, activeSubTab === 'payouts' && { backgroundColor: '#FFFFFF' }]}>
              <Text style={[styles.subTabBadgeText, activeSubTab === 'payouts' && { color: COLORS.primary }]}>
                {financeStats.pendingPayoutCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
      >
        {/* 6 Website KPI Cards */}
        <View style={styles.kpiGrid}>
          <View style={[styles.kpiCard, { borderTopColor: '#2563EB' }]}>
            <Text style={styles.kpiTitle}>TODAY'S SALE</Text>
            <Text style={styles.kpiVal} numberOfLines={1}>₹{formatInr(financeStats.todayGrossSales)}</Text>
            <Text style={styles.kpiSub}>{financeStats.todayOrdersCount} order(s) today</Text>
          </View>

          <View style={[styles.kpiCard, { borderTopColor: '#7C3AED' }]}>
            <Text style={styles.kpiTitle}>TERRITORY ORDERS</Text>
            <Text style={styles.kpiVal}>{financeStats.overallOrdersCount}</Text>
            <Text style={styles.kpiSub}>PIN {distributor?.primaryPincode || 'Hub'}</Text>
          </View>

          <View style={[styles.kpiCard, { borderTopColor: '#059669' }]}>
            <Text style={styles.kpiTitle}>OVERALL SALE (GROSS)</Text>
            <Text style={styles.kpiVal} numberOfLines={1}>₹{formatInr(financeStats.overallGrossSales)}</Text>
            <Text style={styles.kpiSub}>Cumulative volume</Text>
          </View>

          <View style={[styles.kpiCard, { borderTopColor: '#10B981' }]}>
            <Text style={styles.kpiTitle}>CENTRAL PAYOUT RECEIVED</Text>
            <Text style={[styles.kpiVal, { color: '#059669' }]} numberOfLines={1}>
              ₹{formatInr(financeStats.centralPayoutReceived)}
            </Text>
            <Text style={styles.kpiSub}>{financeStats.settledPayoutCount} settled</Text>
          </View>

          <View style={[styles.kpiCard, { borderTopColor: '#D97706' }]}>
            <Text style={styles.kpiTitle}>PARTNER COMMISSION ({commRate}%)</Text>
            <Text style={[styles.kpiVal, { color: '#059669' }]} numberOfLines={1}>
              ₹{formatInr(financeStats.partnerCommissionEarned)}
            </Text>
            <Text style={styles.kpiSub}>On net realized sales</Text>
          </View>

          <View style={[styles.kpiCard, { borderTopColor: '#4F46E5' }]}>
            <Text style={styles.kpiTitle}>PENDING CENTRAL PAYOUT</Text>
            <Text style={[styles.kpiVal, { color: '#4F46E5' }]} numberOfLines={1}>
              ₹{formatInr(financeStats.pendingCentralPayout)}
            </Text>
            <Text style={styles.kpiSub}>{financeStats.pendingPayoutCount} in pipeline</Text>
          </View>
        </View>

        {activeSubTab === 'payouts' ? (
          <>
            {/* Weekly / Monthly Toggle */}
            <View style={styles.payoutHeaderCard}>
              <Text style={styles.sectionHeading}>Central Payout Cycles</Text>
              <View style={styles.cycleToggle}>
                {['WEEKLY', 'MONTHLY'].map((c) => {
                  const active = payoutCycle === c;
                  return (
                    <TouchableOpacity
                      key={c}
                      style={[styles.cycleBtn, active && styles.cycleBtnActive]}
                      onPress={() => setPayoutCycle(c)}
                    >
                      <Text style={[styles.cycleBtnText, active && { color: '#FFFFFF' }]}>
                        {c === 'WEEKLY' ? 'Weekly' : 'Monthly'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {payoutPeriods.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="wallet-outline" size={34} color={COLORS.textLight} />
                <Text style={styles.emptyText}>No payout periods recorded yet.</Text>
              </View>
            ) : (
              payoutPeriods.map((p) => (
                <View key={p.key} style={styles.payoutPeriodCard}>
                  <View style={styles.payoutPeriodTop}>
                    <Text style={styles.payoutPeriodLabel}>{p.label}</Text>
                    <View style={styles.payoutStatusBadge}>
                      <Text style={styles.payoutStatusText}>
                        {p.settledCount}/{p.ordersCount} settled
                      </Text>
                    </View>
                  </View>

                  <View style={styles.payoutBreakdownGrid}>
                    <View style={styles.payoutBreakItem}>
                      <Text style={styles.payoutBreakLabel}>DP Cost (80%)</Text>
                      <Text style={styles.payoutBreakVal}>₹{formatInr(p.dpTotal)}</Text>
                    </View>
                    <View style={styles.payoutBreakItem}>
                      <Text style={styles.payoutBreakLabel}>Retail Profit</Text>
                      <Text style={styles.payoutBreakVal}>₹{formatInr(p.profitTotal)}</Text>
                    </View>
                    <View style={styles.payoutBreakItem}>
                      <Text style={styles.payoutBreakLabel}>Commission ({commRate}%)</Text>
                      <Text style={[styles.payoutBreakVal, { color: '#059669' }]}>+₹{formatInr(p.commissionTotal)}</Text>
                    </View>
                    <View style={styles.payoutBreakItem}>
                      <Text style={styles.payoutBreakLabel}>Delivery Fee</Text>
                      <Text style={styles.payoutBreakVal}>₹{formatInr(p.deliveryFeeTotal)}</Text>
                    </View>
                  </View>

                  <View style={styles.payoutTotalRow}>
                    <Text style={styles.payoutTotalLabel}>Total Central Payout</Text>
                    <Text style={styles.payoutTotalVal}>₹{formatInr(p.totalPayout)}</Text>
                  </View>
                </View>
              ))
            )}
          </>
        ) : (
          <>
            {/* Payment Method Distribution Strip */}
            <View style={styles.distCard}>
              <Text style={styles.distHeading}>Payment Channel Settlement</Text>
              <View style={styles.distGrid}>
                {[
                  { label: 'UPI / QR', val: financeStats.methodTotals.ONLINE_UPI, color: '#2563EB' },
                  { label: 'Cards', val: financeStats.methodTotals.CREDIT_DEBIT_CARD, color: '#7C3AED' },
                  { label: 'Net Banking', val: financeStats.methodTotals.NET_BANKING, color: '#059669' },
                  { label: 'COD / Hub', val: financeStats.methodTotals.CASH_ON_DELIVERY, color: '#D97706' },
                ].map((m) => (
                  <View key={m.label} style={styles.distItem}>
                    <Text style={[styles.distLabel, { color: m.color }]}>{m.label}</Text>
                    <Text style={styles.distVal}>₹{formatInr(m.val)}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Time Range & Status Dropdowns in Same Row */}
            {(() => {
              const TIME_OPTIONS = [
                { id: 'TODAY', label: 'Today' },
                { id: 'WEEK', label: 'Last 7 Days' },
                { id: 'MONTH', label: 'Last 30 Days' },
              ];
              const STATUS_OPTIONS = [
                { id: 'PAID', label: 'Paid / Settled' },
                { id: 'REFUNDED', label: 'Refunded' },
                { id: 'CANCELLED', label: 'Cancelled' },
              ];
              const periodDisplay =
                timeRange === 'ALL'
                  ? 'Period'
                  : timeRange === 'CUSTOM'
                    ? `${customFromDate || '...'} to ${customToDate || '...'}`
                    : TIME_OPTIONS.find((t) => t.id === timeRange)?.label || 'Period';
              const statusDisplay =
                statusFilter === 'ALL'
                  ? 'Status'
                  : STATUS_OPTIONS.find((s) => s.id === statusFilter)?.label || 'Status';

              return (
                <>
                  <View style={styles.dropdownsRow}>
                    <TouchableOpacity
                      style={[styles.dropdownBtn, timeRange !== 'ALL' && styles.dropdownBtnActive]}
                      onPress={() => setOpenDropdown('TIME')}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[styles.dropdownVal, timeRange !== 'ALL' && { color: COLORS.primary }]}
                        numberOfLines={1}
                      >
                        {periodDisplay}
                      </Text>
                      <Ionicons name="chevron-down" size={16} color={COLORS.primary} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.dropdownBtn, statusFilter !== 'ALL' && styles.dropdownBtnActive]}
                      onPress={() => setOpenDropdown('STATUS')}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[styles.dropdownVal, statusFilter !== 'ALL' && { color: COLORS.primary }]}
                        numberOfLines={1}
                      >
                        {statusDisplay}
                      </Text>
                      <Ionicons name="chevron-down" size={16} color={COLORS.primary} />
                    </TouchableOpacity>
                  </View>

                  <Modal
                    visible={Boolean(openDropdown)}
                    transparent
                    animationType="none"
                    onRequestClose={() => setOpenDropdown(null)}
                  >
                    {Boolean(openDropdown) && (
                    <TouchableOpacity
                      style={styles.modalBackdrop}
                      activeOpacity={1}
                      onPress={() => setOpenDropdown(null)}
                    >
                      <TouchableOpacity activeOpacity={1} style={styles.dropdownModalCard} onPress={() => {}}>
                        <View style={styles.dropdownModalHeader}>
                          <Text style={styles.dropdownModalTitle}>
                            {openDropdown === 'TIME' ? 'Select Period' : 'Select Order Status'}
                          </Text>
                          {((openDropdown === 'TIME' && timeRange !== 'ALL') ||
                            (openDropdown === 'STATUS' && statusFilter !== 'ALL')) && (
                            <TouchableOpacity
                              onPress={() => {
                                if (openDropdown === 'TIME') {
                                  setTimeRange('ALL');
                                  setCustomFromDate('');
                                  setCustomToDate('');
                                } else {
                                  setStatusFilter('ALL');
                                }
                                setOpenDropdown(null);
                              }}
                            >
                              <Text style={styles.dropdownResetText}>Reset</Text>
                            </TouchableOpacity>
                          )}
                        </View>

                        {(openDropdown === 'TIME' ? TIME_OPTIONS : STATUS_OPTIONS).map((opt) => {
                          const isSelected = openDropdown === 'TIME' ? timeRange === opt.id : statusFilter === opt.id;
                          return (
                            <TouchableOpacity
                              key={opt.id}
                              style={[styles.dropdownOptRow, isSelected && styles.dropdownOptRowActive]}
                              onPress={() => {
                                if (openDropdown === 'TIME') setTimeRange(opt.id);
                                else setStatusFilter(opt.id);
                                setOpenDropdown(null);
                              }}
                            >
                              <Text style={[styles.dropdownOptText, isSelected && styles.dropdownOptTextActive]}>
                                {opt.label}
                              </Text>
                              {isSelected && <Ionicons name="checkmark" size={17} color={COLORS.primary} />}
                            </TouchableOpacity>
                          );
                        })}

                        {openDropdown === 'TIME' && (
                          <View style={styles.manualPeriodBox}>
                            <Text style={styles.manualPeriodTitle}>Manual Period (This to That)</Text>
                            <View style={styles.manualInputsRow}>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.manualInputLabel}>From</Text>
                                <TextInput
                                  style={styles.manualInput}
                                  placeholder="YYYY-MM-DD"
                                  placeholderTextColor="#94A3B8"
                                  value={customFromDate}
                                  onChangeText={setCustomFromDate}
                                />
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.manualInputLabel}>To</Text>
                                <TextInput
                                  style={styles.manualInput}
                                  placeholder="YYYY-MM-DD"
                                  placeholderTextColor="#94A3B8"
                                  value={customToDate}
                                  onChangeText={setCustomToDate}
                                />
                              </View>
                            </View>
                            <TouchableOpacity
                              style={styles.manualApplyBtn}
                              onPress={() => {
                                if (customFromDate.trim() || customToDate.trim()) {
                                  setTimeRange('CUSTOM');
                                }
                                setOpenDropdown(null);
                              }}
                            >
                              <Text style={styles.manualApplyText}>Apply Manual Period</Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </TouchableOpacity>
                    </TouchableOpacity>
                    )}
                  </Modal>
                </>
              );
            })()}

            {/* Search Bar */}
            <View style={styles.searchBar}>
              <Ionicons name="search-outline" size={17} color={COLORS.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search Order ID, customer, phone, or PIN..."
                placeholderTextColor={COLORS.textLight}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
            </View>

            {/* Transaction Ledger Table */}
            <View style={styles.tableCard}>
              <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ flexGrow: 1 }}>
                <View style={{ flex: 1 }}>
                  <View style={styles.tableHeaderRow}>
                    <Text style={[styles.thCell, { width: 150 }]}>ORDER ID</Text>
                    <Text style={[styles.thCell, { width: 135 }]}>CUSTOMER</Text>
                    <Text style={[styles.thCell, { width: 100, textAlign: 'right' }]}>AMOUNT</Text>
                    <Text style={[styles.thCell, { width: 100, textAlign: 'right' }]}>COMMISSION</Text>
                    <Text style={[styles.thCell, { width: 135, textAlign: 'center' }]}>STATUS</Text>
                  </View>

                  {filteredLedgerOrders.length === 0 ? (
                    <View style={styles.emptyBox}>
                      <Text style={styles.emptyText}>No transactions match your filters.</Text>
                    </View>
                  ) : (
                    filteredLedgerOrders.map((ord) => {
                      const st = String(ord.orderStatus || 'PLACED').toUpperCase();
                      const isCancelled = st.includes('CANCEL') || st.includes('REFUND');
                      const amt = Number(ord.totalAmount || 0);
                      const comm = isCancelled ? 0 : Math.round(((amt * commRate) / 100) * 100) / 100;
                      return (
                        <TouchableOpacity
                          key={ord.orderId}
                          style={styles.tableRow}
                          activeOpacity={0.75}
                          onPress={() => setInspectedOrder(ord)}
                        >
                          <View style={[styles.tdCell, { width: 150 }]}>
                            <Text style={styles.ordId}>#{ord.orderId}</Text>
                            <Text style={styles.ordSub}>
                              {ord.createdAt ? String(ord.createdAt).split('T')[0] : 'Recent'}
                            </Text>
                          </View>
                          <View style={[styles.tdCell, { width: 135 }]}>
                            <Text style={styles.ordId} numberOfLines={1}>
                              {ord.customerName || ord.customerEmail || 'Customer'}
                            </Text>
                          </View>
                          <View style={[styles.tdCell, { width: 100, alignItems: 'flex-end' }]}>
                            <Text style={styles.ordId}>₹{formatInr(amt)}</Text>
                          </View>
                          <View style={[styles.tdCell, { width: 100, alignItems: 'flex-end' }]}>
                            <Text style={[styles.ordId, { color: isCancelled ? COLORS.rose : COLORS.emeraldDark }]}>
                              {isCancelled ? '₹0.00' : `+₹${formatInr(comm)}`}
                            </Text>
                          </View>
                          <View style={[styles.tdCell, { width: 135, alignItems: 'center' }]}>
                            <View style={[styles.statusPill, isCancelled ? styles.pillRose : styles.pillGreen]}>
                              <Text
                                style={[styles.statusPillText, { color: isCancelled ? COLORS.rose : COLORS.emeraldDark }]}
                                numberOfLines={1}
                              >
                                {st}
                              </Text>
                            </View>
                          </View>
                        </TouchableOpacity>
                      );
                    })
                  )}
                </View>
              </ScrollView>
            </View>
          </>
        )}
      </ScrollView>

      {/* Order Financial Breakdown Modal */}
      <Modal
        visible={Boolean(inspectedOrder)}
        transparent
        animationType="fade"
        onRequestClose={() => setInspectedOrder(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Settlement Breakdown</Text>
              <TouchableOpacity onPress={() => setInspectedOrder(null)}>
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            {inspectedOrder && (() => {
              const amt = Number(inspectedOrder.totalAmount || 0);
              const fee = Number(inspectedOrder.shippingFee || 0);
              const prodAmt = Math.max(0, amt - fee);
              const dp = Math.round(prodAmt * 0.8 * 100) / 100;
              const profit = Math.max(0, prodAmt - dp);
              const comm = Math.round(((amt * commRate) / 100) * 100) / 100;
              const totalPayout = dp + profit + comm + fee;
              return (
                <View style={{ gap: 8 }}>
                  <Text style={styles.modalSub}>
                    #{inspectedOrder.orderId} • {inspectedOrder.customerName || 'Customer'}
                  </Text>
                  <View style={styles.modalRow}>
                    <Text style={styles.modalLbl}>Gross Order Amount</Text>
                    <Text style={styles.modalVal}>₹{formatInr(amt)}</Text>
                  </View>
                  <View style={styles.modalRow}>
                    <Text style={styles.modalLbl}>DP Product Cost (80%)</Text>
                    <Text style={styles.modalVal}>₹{formatInr(dp)}</Text>
                  </View>
                  <View style={styles.modalRow}>
                    <Text style={styles.modalLbl}>Retail Margin</Text>
                    <Text style={styles.modalVal}>₹{formatInr(profit)}</Text>
                  </View>
                  <View style={styles.modalRow}>
                    <Text style={styles.modalLbl}>Hub Commission ({commRate}%)</Text>
                    <Text style={[styles.modalVal, { color: '#059669' }]}>+₹{formatInr(comm)}</Text>
                  </View>
                  <View style={styles.modalRow}>
                    <Text style={styles.modalLbl}>Delivery Fee</Text>
                    <Text style={styles.modalVal}>₹{formatInr(fee)}</Text>
                  </View>
                  <View style={[styles.modalRow, styles.modalTotalRow]}>
                    <Text style={styles.modalTotalLbl}>Total Central Payout</Text>
                    <Text style={styles.modalTotalVal}>₹{formatInr(totalPayout)}</Text>
                  </View>
                </View>
              );
            })()}
          </View>
        </View>
      </Modal>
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
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subTabBtnActive: { backgroundColor: COLORS.primary },
  subTabText: { fontSize: 12.5, fontWeight: '800', color: COLORS.textBody },
  subTabBadge: {
    backgroundColor: COLORS.primary,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  subTabBadgeText: { fontSize: 10, fontWeight: '800', color: '#FFFFFF' },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1, padding: 14, paddingBottom: 105 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  kpiCard: {
    width: '48.4%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderTopWidth: 3,
  },
  kpiTitle: { fontSize: 10, fontWeight: '800', color: '#64748B', letterSpacing: 0.3, marginBottom: 4 },
  kpiVal: { fontSize: 16.5, fontWeight: '900', color: COLORS.textDark },
  kpiSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 3 },
  distCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  distHeading: { fontSize: 12.5, fontWeight: '800', color: COLORS.primary, marginBottom: 8 },
  distGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  distItem: {
    width: '48.4%',
    backgroundColor: '#F8FAFC',
    borderRadius: 9,
    padding: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  distLabel: { fontSize: 10.5, fontWeight: '800' },
  distVal: { fontSize: 13.5, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  dropdownsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  dropdownBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  dropdownBtnActive: {
    borderColor: COLORS.primary,
    backgroundColor: '#F8FAFF',
  },
  dropdownVal: { fontSize: 13, fontWeight: '800', color: '#0F172A', flex: 1 },
  dropdownModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  dropdownModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  dropdownModalTitle: { fontSize: 14.5, fontWeight: '800', color: '#0F172A' },
  dropdownResetText: { fontSize: 12.5, fontWeight: '800', color: COLORS.primary },
  manualPeriodBox: {
    marginTop: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  manualPeriodTitle: { fontSize: 12, fontWeight: '800', color: '#334155', marginBottom: 8 },
  manualInputsRow: { flexDirection: 'row', gap: 10 },
  manualInputLabel: { fontSize: 10.5, fontWeight: '700', color: '#64748B', marginBottom: 4 },
  manualInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12.5,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  manualApplyBtn: {
    marginTop: 10,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  manualApplyText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
  dropdownOptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  dropdownOptRowActive: { backgroundColor: '#EEF2FF' },
  dropdownOptText: { fontSize: 13.5, fontWeight: '600', color: '#334155' },
  dropdownOptTextActive: { fontWeight: '800', color: COLORS.primary },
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
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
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
  payoutHeaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionHeading: { fontSize: 14.5, fontWeight: '800', color: COLORS.textDark },
  cycleToggle: { flexDirection: 'row', gap: 6 },
  cycleBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.borderLight,
  },
  cycleBtnActive: { backgroundColor: COLORS.primary },
  cycleBtnText: { fontSize: 11.5, fontWeight: '700', color: COLORS.textBody },
  payoutPeriodCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  payoutPeriodTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  payoutPeriodLabel: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  payoutStatusBadge: { backgroundColor: '#DCFCE7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  payoutStatusText: { fontSize: 10.5, fontWeight: '800', color: '#15803D' },
  payoutBreakdownGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  payoutBreakItem: {
    width: '48.4%',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 8,
  },
  payoutBreakLabel: { fontSize: 10.5, color: '#64748B', fontWeight: '600' },
  payoutBreakVal: { fontSize: 13, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  payoutTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  payoutTotalLabel: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  payoutTotalVal: { fontSize: 15, fontWeight: '900', color: COLORS.primary },
  emptyBox: { padding: 28, alignItems: 'center', gap: 6 },
  emptyText: { fontSize: 13, color: COLORS.textMuted, fontWeight: '600' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  modalTitle: { fontSize: 15.5, fontWeight: '800', color: '#0F172A' },
  modalSub: { fontSize: 12.5, fontWeight: '700', color: COLORS.primary, marginBottom: 4 },
  modalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  modalLbl: { fontSize: 12.5, color: '#475569' },
  modalVal: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  modalTotalRow: {
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    marginTop: 6,
    paddingTop: 8,
  },
  modalTotalLbl: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  modalTotalVal: { fontSize: 15, fontWeight: '900', color: COLORS.primary },
});
