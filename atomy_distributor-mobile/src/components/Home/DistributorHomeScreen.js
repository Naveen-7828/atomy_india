import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Image,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, formatInr } from '../../constants/theme';

export default function DistributorHomeScreen({
  distributor,
  stats = {},
  orders = [],
  inventory = [],
  tickets = [],
  team = null,
  isSubstitute = false,
  isOnLeave = false,
  isStandby = false,
  refreshing = false,
  onRefresh,
  onToggleLeave,
  onToast,
  onNavigate,
  onOpenPickupOtp,
}) {
  const distributorId = distributor?.distributorId || distributor?.id || '';
  const dismissKey = `atomy_dismissed_home_orders_${distributorId || 'default'}`;
  const [dismissedOrderIds, setDismissedOrderIds] = useState([]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(dismissKey);
        if (active && raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setDismissedOrderIds(parsed);
        }
      } catch {}
    })();
    return () => {
      active = false;
    };
  }, [dismissKey]);

  const handleDismissHomeOrder = async (orderId) => {
    if (!orderId) return;
    const next = Array.from(new Set([...dismissedOrderIds, orderId]));
    setDismissedOrderIds(next);
    try {
      await AsyncStorage.setItem(dismissKey, JSON.stringify(next));
    } catch {}
    onToast && onToast(`Removed #${orderId} from Home`, 'info');
  };
  const productImageMap = useMemo(() => {
    const map = new Map();
    (inventory || []).forEach((item) => {
      const pid = String(item.productId || item.id || '').trim();
      const img = item.image || item.imageUrl || item.img || item.thumbnail || '';
      if (pid && img) map.set(pid, img);
    });
    return map;
  }, [inventory]);

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const monthPrefix = todayStr.slice(0, 7);

  const activeNonCancelledOrders = orders.filter(
    (o) => !String(o.orderStatus || '').toUpperCase().includes('CANCEL')
  );
  const todaysOrdersList = activeNonCancelledOrders.filter((o) =>
    String(o.createdAt || '').startsWith(todayStr)
  );
  const todayRevenue =
    stats.todayRevenue != null
      ? Number(stats.todayRevenue)
      : todaysOrdersList.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
  const todayOrders =
    stats.todayOrders != null ? Number(stats.todayOrders) : todaysOrdersList.length;

  const monthlyRevenue =
    stats.monthlyRevenue != null
      ? Number(stats.monthlyRevenue)
      : activeNonCancelledOrders
          .filter((o) => String(o.createdAt || '').startsWith(monthPrefix))
          .reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
  const commissionRate = Number(
    distributor?.commissionRate ?? stats?.commissionRate ?? distributor?.commissionPercent ?? 8
  );
  const monthlyCommission = (monthlyRevenue * commissionRate) / 100;

  const pendingOrdersList = orders.filter((o) => {
    const st = String(o.orderStatus || '').toUpperCase();
    const isDeliv = st === 'DELIVERED' || st === 'COLLECTED' || String(o.pickupStatus || '').toUpperCase() === 'COLLECTED';
    return !isDeliv && !st.includes('CANCEL');
  });
  const pickupPendingCount = pendingOrdersList.filter(
    (o) => String(o.fulfillmentType || '').toUpperCase() === 'STORE_PICKUP'
  ).length;
  const courierPendingCount = pendingOrdersList.length - pickupPendingCount;

  const lowStockCount = inventory.filter((item) => {
    const qty = Number(item.stockQuantity ?? 0);
    const threshold = Number(item.lowStockThreshold ?? 10);
    return qty <= threshold;
  }).length;

  const openTicketsCount = tickets.filter((t) => {
    const s = String(t.status || '').toUpperCase();
    return s !== 'RESOLVED' && s !== 'CLOSED';
  }).length;

  const dismissedSet = new Set(dismissedOrderIds);
  const priorityOrders = pendingOrdersList.filter((o) => !dismissedSet.has(o.orderId));
  const substituteName =
    team?.coManagers?.[0]?.contactPerson ||
    team?.substitute?.contactPerson ||
    distributor?.delegatedToName ||
    'Substitute Partner';

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
    >
      {/* 1. Duty & Delegation Status Banner */}
      <View
        style={[
          styles.dutyBanner,
          isStandby
            ? styles.dutyBannerStandby
            : isOnLeave
              ? styles.dutyBannerLeave
              : styles.dutyBannerActive,
        ]}
      >
        <View style={styles.dutyBannerLeft}>
          <View style={styles.dutyStatusRow}>
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor: isStandby
                    ? COLORS.textMuted
                    : isOnLeave
                      ? COLORS.amber
                      : COLORS.emerald,
                },
              ]}
            />
            <Text style={styles.dutyStatusTitle}>
              {isSubstitute
                ? isStandby
                  ? 'Hub Status: Standby (Primary Active)'
                  : 'Hub Status: Active Substitute Cover'
                : isOnLeave
                  ? 'Hub Status: On Leave (View-Only)'
                  : 'Hub Status: Active Duty (Primary)'}
            </Text>
          </View>
          <Text style={styles.hubNameText} numberOfLines={1}>
            {distributor?.businessName || 'Atomy Regional Hub'}
          </Text>
          <Text style={styles.subPartnerText} numberOfLines={1}>
            {isSubstitute
              ? `Primary Hub: ${distributor?.parentHubName || distributor?.businessName || 'Regional Hub'}`
              : `Substitute Standby: ${substituteName}`}
          </Text>
        </View>
      </View>

      {/* 2. 2x2 KPI Summary Grid */}
      <View style={styles.kpiGrid}>
        <TouchableOpacity
          style={styles.kpiCard}
          onPress={() => onNavigate && onNavigate('finance')}
          activeOpacity={0.85}
        >
          <View style={styles.kpiTopRow}>
            <Text style={styles.kpiLabel}>Today&apos;s Revenue</Text>
            <View style={[styles.kpiIconCircle, { backgroundColor: COLORS.emeraldBg }]}>
              <Ionicons name="trending-up" size={15} color={COLORS.emeraldDark} />
            </View>
          </View>
          <Text style={styles.kpiValue} numberOfLines={1}>
            ₹ {formatInr(todayRevenue)}
          </Text>
          <Text style={styles.kpiSub}>
            {todayOrders} {todayOrders === 1 ? 'order' : 'orders'} today
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.kpiCard}
          onPress={() => onNavigate && onNavigate('orders')}
          activeOpacity={0.85}
        >
          <View style={styles.kpiTopRow}>
            <Text style={styles.kpiLabel}>Pending Dispatches</Text>
            <View style={[styles.kpiIconCircle, { backgroundColor: COLORS.primaryLight }]}>
              <Ionicons name="cube-outline" size={15} color={COLORS.primary} />
            </View>
          </View>
          <Text style={styles.kpiValue}>{pendingOrdersList.length} Orders</Text>
          <Text style={styles.kpiSub}>
            {courierPendingCount} Courier • {pickupPendingCount} Pickup
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.kpiCard}
          onPress={() => onNavigate && onNavigate('orders')}
          activeOpacity={0.85}
        >
          <View style={styles.kpiTopRow}>
            <Text style={styles.kpiLabel}>Today&apos;s Orders</Text>
            <View style={[styles.kpiIconCircle, { backgroundColor: COLORS.emeraldBg }]}>
              <Ionicons name="receipt-outline" size={15} color={COLORS.emeraldDark} />
            </View>
          </View>
          <Text style={styles.kpiValue} numberOfLines={1}>
            {todayOrders} {todayOrders === 1 ? 'Order' : 'Orders'}
          </Text>
          <Text style={styles.kpiSub}>₹ {formatInr(todayRevenue)} today</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.kpiCard}
          onPress={() => onNavigate && onNavigate('inventory')}
          activeOpacity={0.85}
        >
          <View style={styles.kpiTopRow}>
            <Text style={styles.kpiLabel}>Low Stock Alerts</Text>
            <View style={[styles.kpiIconCircle, { backgroundColor: COLORS.amberBg }]}>
              <Ionicons name="warning-outline" size={15} color={COLORS.amber} />
            </View>
          </View>
          <Text style={[styles.kpiValue, lowStockCount > 0 && { color: '#B45309' }]}>
            {lowStockCount} SKUs
          </Text>
          <Text style={[styles.kpiSub, lowStockCount > 0 && { color: COLORS.amber, fontWeight: '700' }]}>
            Tap to restock
          </Text>
        </TouchableOpacity>
      </View>

      {/* 3. Quick Actions Row */}
      <Text style={styles.sectionTitle}>Quick Actions</Text>
      <View style={styles.quickActionsRow}>
        <TouchableOpacity
          style={[styles.quickTile, styles.quickTileHighlight]}
          onPress={() => onNavigate && onNavigate('orders', { filter: 'PICKUP' })}
          activeOpacity={0.8}
        >
          <View style={styles.quickIconBox}>
            <Ionicons name="qr-code-outline" size={22} color={COLORS.primary} />
          </View>
          <Text style={styles.quickLabel}>Verify{'\n'}Pickup OTP</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.quickTile}
          onPress={() => onNavigate && onNavigate('orders', { filter: 'COURIER' })}
          activeOpacity={0.8}
        >
          <View style={styles.quickIconBox}>
            <Ionicons name="navigate-outline" size={22} color={COLORS.textDark} />
          </View>
          <Text style={styles.quickLabel}>Update{'\n'}Tracking</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.quickTile}
          onPress={() => onNavigate && onNavigate('inventory')}
          activeOpacity={0.8}
        >
          <View style={styles.quickIconBox}>
            <Ionicons name="layers-outline" size={22} color={COLORS.textDark} />
          </View>
          <Text style={styles.quickLabel}>Adjust{'\n'}Stock</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.quickTile}
          onPress={() => onNavigate && onNavigate('support')}
          activeOpacity={0.8}
        >
          {openTicketsCount > 0 && (
            <View style={styles.quickBadge}>
              <Text style={styles.quickBadgeText}>{openTicketsCount}</Text>
            </View>
          )}
          <View style={styles.quickIconBox}>
            <Ionicons name="headset-outline" size={22} color={COLORS.textDark} />
          </View>
          <Text style={styles.quickLabel}>Support{'\n'}Tickets</Text>
        </TouchableOpacity>
      </View>

      {/* 4. Needs Action Priority Orders */}
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>Needs Action</Text>
        <TouchableOpacity onPress={() => onNavigate && onNavigate('orders')}>
          <Text style={styles.viewAllLink}>View All →</Text>
        </TouchableOpacity>
      </View>

      {priorityOrders.length === 0 ? (
        <View style={styles.emptyActionCard}>
          <Ionicons name="checkmark-circle" size={28} color={COLORS.emerald} />
          <Text style={styles.emptyActionText}>All caught up! No pending dispatches right now.</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.actionOrdersSheet}
          nestedScrollEnabled
          showsVerticalScrollIndicator
        >
          {priorityOrders.map((ord, idx) => {
            const isPickup = String(ord.fulfillmentType || '').toUpperCase() === 'STORE_PICKUP';
            const isLast = idx === priorityOrders.length - 1;
            const items = Array.isArray(ord.items) ? ord.items : [];
            const prodImg =
              items
                .map(
                  (it) =>
                    it.image ||
                    it.imageUrl ||
                    it.img ||
                    it.thumbnail ||
                    productImageMap.get(String(it.productId || '').trim())
                )
                .find(Boolean) || null;

            return (
              <TouchableOpacity
                key={ord.orderId}
                activeOpacity={0.75}
                onPress={() => onNavigate && onNavigate('orders', { orderId: ord.orderId })}
                style={[styles.actionOrderRow, !isLast && styles.actionOrderRowDivider]}
              >
                <View style={styles.actionOrderFlexRow}>
                  {prodImg ? (
                    <Image source={{ uri: prodImg }} style={styles.actionOrderThumb} resizeMode="cover" />
                  ) : (
                    <View style={styles.actionOrderThumbFallback}>
                      <Ionicons name="cube-outline" size={18} color={COLORS.primary} />
                    </View>
                  )}

                  <View style={{ flex: 1, gap: 6 }}>
                    <View style={styles.actionOrderTop}>
                      <View style={styles.actionOrderIdRow}>
                        <Text style={styles.actionOrderId} numberOfLines={1}>
                          #{ord.orderId}
                        </Text>
                        <View style={[styles.typePill, isPickup ? styles.pillBlue : styles.pillAmber]}>
                          <Text style={[styles.typePillText, isPickup ? styles.pillBlueText : styles.pillAmberText]}>
                            {isPickup ? 'Store Pickup' : 'Home Delivery'}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.actionBtnsGroup}>
                        {isPickup ? (
                          <TouchableOpacity
                            style={[styles.verifyOtpBtn, isStandby && { opacity: 0.5 }]}
                            disabled={isStandby || (isOnLeave && !isSubstitute)}
                            onPress={() => onOpenPickupOtp && onOpenPickupOtp(ord)}
                          >
                            <Text style={styles.verifyOtpBtnText}>Verify OTP</Text>
                          </TouchableOpacity>
                        ) : (
                          <TouchableOpacity
                            style={styles.manageOrderBtn}
                            onPress={() => onNavigate && onNavigate('orders', { orderId: ord.orderId })}
                          >
                            <Text style={styles.manageOrderBtnText}>Manage</Text>
                          </TouchableOpacity>
                        )}

                        <TouchableOpacity
                          style={styles.dismissOrderBtn}
                          accessibilityLabel="Remove order from Home"
                          onPress={(e) => {
                            e?.stopPropagation?.();
                            handleDismissHomeOrder(ord.orderId);
                          }}
                        >
                          <Ionicons name="trash-outline" size={14} color={COLORS.rose} />
                        </TouchableOpacity>
                      </View>
                    </View>

                    <View style={styles.actionOrderBottom}>
                      <View style={styles.statusInline}>
                        <View style={[styles.smallDot, { backgroundColor: isPickup ? COLORS.emerald : COLORS.amber }]} />
                        <Text style={styles.actionStatusText}>
                          {isPickup ? (ord.pickupStatus || 'Ready for Pickup') : (ord.orderStatus || 'Preparing')}
                        </Text>
                      </View>
                      <Text style={styles.actionAmount}>₹ {formatInr(ord.totalAmount)}</Text>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 100,
  },
  dutyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    marginBottom: 14,
    gap: 10,
  },
  dutyBannerActive: {
    backgroundColor: COLORS.emeraldBg,
    borderColor: COLORS.emeraldBorder,
  },
  dutyBannerLeave: {
    backgroundColor: COLORS.amberBg,
    borderColor: COLORS.amberBorder,
  },
  dutyBannerStandby: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
  },
  dutyBannerLeft: {
    flex: 1,
    minWidth: 0,
  },
  dutyStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dutyStatusTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.textDark,
  },
  hubNameText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.textDark,
    marginBottom: 2,
  },
  subPartnerText: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  leaveBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.emeraldDark,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    flexShrink: 0,
  },
  resumeBtn: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  leaveBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.emeraldDark,
  },
  resumeBtnText: {
    color: '#FFFFFF',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
    marginBottom: 18,
  },
  kpiCard: {
    width: '48.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  kpiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 4,
  },
  kpiLabel: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textBody,
  },
  kpiIconCircle: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.textDark,
    marginBottom: 3,
  },
  kpiSub: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textDark,
    marginBottom: 10,
  },
  viewAllLink: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primary,
    marginBottom: 10,
  },
  quickActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 18,
  },
  quickTile: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    position: 'relative',
  },
  quickTileHighlight: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primaryBorder,
  },
  quickIconBox: {
    marginBottom: 6,
  },
  quickLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textDark,
    textAlign: 'center',
    lineHeight: 14,
  },
  quickBadge: {
    position: 'absolute',
    top: -6,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    zIndex: 5,
  },
  quickBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  emptyActionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  emptyActionText: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  actionOrdersSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    maxHeight: 280,
    overflow: 'hidden',
  },
  actionOrderRow: {
    padding: 14,
  },
  actionOrderRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  actionOrderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  actionOrderIdRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  actionOrderId: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.textDark,
  },
  actionOrderFlexRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  actionOrderThumb: {
    width: 46,
    height: 46,
    borderRadius: 10,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actionOrderThumbFallback: {
    width: 46,
    height: 46,
    borderRadius: 10,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionProdName: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textBody,
  },
  typePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  pillBlue: {
    backgroundColor: COLORS.primaryLight,
  },
  pillAmber: {
    backgroundColor: COLORS.amberBg,
  },
  typePillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  pillBlueText: {
    color: COLORS.primary,
  },
  pillAmberText: {
    color: COLORS.amber,
  },
  verifyOtpBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 14,
  },
  verifyOtpBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  manageOrderBtn: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  manageOrderBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  actionOrderBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smallDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  actionStatusText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textBody,
  },
  actionAmount: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.textDark,
  },
  actionBtnsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dismissOrderBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: COLORS.roseBg,
    borderWidth: 1,
    borderColor: COLORS.roseBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
