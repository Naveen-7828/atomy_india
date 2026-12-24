import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Image,
  Modal,
  Dimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, formatInr } from '../../constants/theme';
import { fetchDistributorNotices } from '../../services/distributorApi';

let dismissedNoticeSessionDistId = null;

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
  const [noticeDismissed, setNoticeDismissed] = useState(
    () => dismissedNoticeSessionDistId === (distributorId || 'default')
  );
  const [lateAlertDismissed, setLateAlertDismissed] = useState(false);
  const [publishedNotices, setPublishedNotices] = useState([]);
  const [activeNoticeSlide, setActiveNoticeSlide] = useState(0);
  const latestNotice = publishedNotices[0] || null;
  const noticeCardWidth = Math.min(Dimensions.get('window').width - 40, 360);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const cached = await AsyncStorage.getItem('atomy_dist_notices_list_cache');
        if (active && cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) setPublishedNotices(parsed);
        }
      } catch {}
      try {
        const list = await fetchDistributorNotices();
        if (active && Array.isArray(list) && list.length > 0) {
          const published = list.filter((n) => String(n.status || 'PUBLISHED').toUpperCase() === 'PUBLISHED');
          setPublishedNotices(published);
          try {
            await AsyncStorage.setItem('atomy_dist_notices_list_cache', JSON.stringify(published));
          } catch {}
        }
      } catch {}
    })();
    return () => { active = false; };
  }, [refreshing]);

  useEffect(() => {
    if (refreshing) {
      dismissedNoticeSessionDistId = null;
      setNoticeDismissed(false);
    }
  }, [refreshing]);

  const handleDismissNoticeBanner = () => {
    dismissedNoticeSessionDistId = distributorId || 'default';
    setNoticeDismissed(true);
  };

  const delayedOrdersCount = useMemo(() => {
    return orders.filter((o) => {
      const st = String(o.orderStatus || '').toUpperCase();
      if (st.includes('DELIVER') || st.includes('CANCEL') || st.includes('COLLECT')) return false;
      const base = new Date(o.createdAt || Date.now());
      return Date.now() > base.getTime() + 2 * 24 * 60 * 60 * 1000;
    }).length;
  }, [orders]);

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
    <View style={{ flex: 1 }}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
      >
      {/* 1. Duty & Delegation Status Banner (hidden for now) */}
      {false && (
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
      )}

      {/* Notice & Monthly Privileges / Foreign Trips Banner */}
      {!noticeDismissed && (
        <View
          style={{
            backgroundColor: '#EFF6FF',
            borderWidth: 1,
            borderColor: '#BFDBFE',
            borderRadius: 14,
            padding: 12,
            marginBottom: 12,
            gap: 8,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  backgroundColor: '#08267E',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="airplane" size={16} color="#FDE68A" />
              </View>
              <Text style={{ fontSize: 13, fontWeight: '800', color: '#08267E', flex: 1 }}>
                {latestNotice?.title || 'Monthly Privileges & Foreign Trips for Top-Selling & Target-Finishing Distributors'}
              </Text>
            </View>
            <TouchableOpacity onPress={handleDismissNoticeBanner} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close" size={18} color="#475569" />
            </TouchableOpacity>
          </View>
          <Text style={{ fontSize: 12, color: '#475569', lineHeight: 17 }}>
            {latestNotice?.message ||
              'Every month, our highest selling distributors and target-finishing hubs unlock exclusive VIP privileges and sponsored foreign trips.'}
          </Text>
          <TouchableOpacity
            style={{
              alignSelf: 'flex-start',
              backgroundColor: '#08267E',
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 8,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
            }}
            onPress={() => onNavigate && onNavigate('notices')}
            activeOpacity={0.85}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>View Notice Board</Text>
            <Ionicons name="arrow-forward" size={13} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      )}

      {/* Late Orders Alert Banner */}
      {delayedOrdersCount > 0 && !lateAlertDismissed && (
        <View
          style={{
            backgroundColor: '#FEF2F2',
            borderWidth: 1,
            borderColor: '#FECACA',
            borderRadius: 14,
            padding: 12,
            marginBottom: 12,
            gap: 8,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#DC2626' }} />
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#991B1B', flex: 1 }}>
                {delayedOrdersCount} Late {delayedOrdersCount === 1 ? 'Order' : 'Orders'} overdue (past 2-day SLA).
              </Text>
            </View>
            <TouchableOpacity onPress={() => setLateAlertDismissed(true)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close" size={18} color="#991B1B" />
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={{
              alignSelf: 'flex-start',
              backgroundColor: '#DC2626',
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 8,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
            }}
            onPress={() => onNavigate && onNavigate('orders')}
            activeOpacity={0.85}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>View Late Orders</Text>
            <Ionicons name="arrow-forward" size={13} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      )}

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
          onPress={() => onNavigate && onNavigate('orders', { filter: 'PENDING' })}
          activeOpacity={0.8}
        >
          <View style={styles.quickIconBox}>
            <Ionicons name="key-outline" size={22} color={COLORS.primary} />
          </View>
          <Text style={styles.quickLabel}>Verify{'\n'}Delivery PIN</Text>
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
        <TouchableOpacity
          style={styles.viewAllBtn}
          onPress={() => onNavigate && onNavigate('orders')}
          activeOpacity={0.8}
        >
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

      {/* Centered Big Customer-style Notice Ad Carousel Modal -> Opens Notice Board */}
      <Modal
        visible={Boolean(publishedNotices.length > 0 && !noticeDismissed)}
        transparent
        animationType="fade"
        onRequestClose={handleDismissNoticeBanner}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(15, 23, 42, 0.58)',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 20,
          }}
        >
          <View
            style={{
              width: noticeCardWidth,
              backgroundColor: '#FFFFFF',
              borderRadius: 18,
              borderWidth: 1.5,
              borderColor: '#93C5FD',
              shadowColor: '#08267E',
              shadowOpacity: 0.3,
              shadowRadius: 20,
              shadowOffset: { width: 0, height: 10 },
              elevation: 14,
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                backgroundColor: '#08267E',
                paddingHorizontal: 16,
                paddingVertical: 11,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800', letterSpacing: 0.5 }}>
                📢 NEW CENTRAL NOTICE {publishedNotices.length > 1 ? `(${Math.min(activeNoticeSlide + 1, publishedNotices.length)}/${publishedNotices.length})` : ''}
              </Text>
              <TouchableOpacity
                onPress={handleDismissNoticeBanner}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 8,
                  backgroundColor: 'rgba(255,255,255,0.22)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="close" size={16} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => {
                const offsetX = e.nativeEvent.contentOffset.x;
                if (noticeCardWidth > 0) {
                  setActiveNoticeSlide(Math.round(offsetX / noticeCardWidth));
                }
              }}
            >
              {publishedNotices.map((notice, idx) => (
                <TouchableOpacity
                  key={notice.id || idx}
                  activeOpacity={0.95}
                  onPress={() => onNavigate && onNavigate('notices')}
                  style={{ width: noticeCardWidth }}
                >
                  {Boolean(notice.imageUrl) && (
                    <Image
                      source={{ uri: notice.imageUrl }}
                      style={{ width: '100%', height: 185, resizeMode: 'cover' }}
                    />
                  )}
                  <View style={{ padding: 16, gap: 12 }}>
                    <Text style={{ fontSize: 17, fontWeight: '800', color: '#0F172A', lineHeight: 22 }} numberOfLines={2}>
                      {notice.title}
                    </Text>
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => onNavigate && onNavigate('notices')}
                      style={{
                        alignSelf: 'flex-start',
                        backgroundColor: '#08267E',
                        paddingHorizontal: 16,
                        paddingVertical: 10,
                        borderRadius: 10,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '700', color: '#FFFFFF' }}>
                        Click to view details
                      </Text>
                      <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {publishedNotices.length > 1 && (
              <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, paddingBottom: 12 }}>
                {publishedNotices.map((n, idx) => (
                  <View
                    key={n.id || idx}
                    style={{
                      width: idx === activeNoticeSlide ? 18 : 7,
                      height: 7,
                      borderRadius: 999,
                      backgroundColor: idx === activeNoticeSlide ? '#08267E' : '#CBD5E1',
                    }}
                  />
                ))}
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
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
  viewAllBtn: {
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 10,
  },
  viewAllLink: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primary,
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
    maxHeight: 360,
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
