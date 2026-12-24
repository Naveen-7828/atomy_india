import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  BackHandler,
  ActivityIndicator,
  Platform,
  Modal,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';

import { COLORS } from './src/constants/theme';
import {
  loadDistributorSession,
  saveDistributorSession,
  clearDistributorSession,
  fetchDistributorProfile,
  fetchDistributorStats,
  fetchDistributorOrders,
  fetchDistributorInventory,
  fetchDistributorCustomers,
  fetchAllMembersFromBackend,
  fetchDistributorTickets,
  fetchHubTeam,
  updateHubLeaveStatus,
} from './src/services/distributorApi';
import {
  initNotificationPermissions,
  triggerNewOrderNotification,
} from './src/services/soundAlerts';
import { subscribeLiveSync } from './src/services/liveSyncService';
import { buildDistributorNotifications } from './src/utils/notificationBuilder';

import DistributorLoginScreen from './src/components/Auth/DistributorLoginScreen';
import DistributorHeader from './src/components/Layout/DistributorHeader';
import CurvedBottomNav from './src/components/Layout/CurvedBottomNav';
import MenuDrawerModal from './src/components/Layout/MenuDrawerModal';
import StandbyLockoutScreen from './src/components/Layout/StandbyLockoutScreen';
import DistributorHomeScreen from './src/components/Home/DistributorHomeScreen';
import DistributorOrdersScreen from './src/components/Orders/DistributorOrdersScreen';
import DistributorInventoryScreen from './src/components/Inventory/DistributorInventoryScreen';
import DistributorPurchaseScreen from './src/components/Inventory/DistributorPurchaseScreen';
import DistributorCustomersScreen from './src/components/Customers/DistributorCustomersScreen';
import DistributorMembershipsScreen from './src/components/Memberships/DistributorMembershipsScreen';
import DistributorFinanceScreen from './src/components/Finance/DistributorFinanceScreen';
import DistributorSupportScreen from './src/components/Support/DistributorSupportScreen';
import DistributorHubSettingsScreen from './src/components/Hub/DistributorHubSettingsScreen';
import DistributorNotificationsScreen from './src/components/Notifications/DistributorNotificationsScreen';
import DistributorReferScreen from './src/components/Refer/DistributorReferScreen';
import DistributorNoticesScreen from './src/components/Notices/DistributorNoticesScreen';

const SCREEN_TITLES = {
  home: 'Hub Overview',
  orders: 'Customer Orders',
  inventory: 'Hub Inventory',
  purchase: 'Purchase Stock',
  customers: 'Customer Details',
  memberships: 'Membership Accounts',
  finance: 'Finance & Settlements',
  refer: 'Refer & Network',
  notices: 'Notice & Announcements',
  support: 'Customer Support',
  notifications: 'Notifications',
  settings: 'Hub Settings',
};

export default function App() {
  const [booting, setBooting] = useState(true);
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [stats, setStats] = useState({});
  const [orders, setOrders] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [members, setMembers] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [team, setTeam] = useState(null);

  const [activeScreen, setActiveScreen] = useState('home');
  const [navHistory, setNavHistory] = useState([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [ordersFilter, setOrdersFilter] = useState('ALL');
  const [focusOrderId, setFocusOrderId] = useState(null);
  const [focusOrderReturnScreen, setFocusOrderReturnScreen] = useState(null);
  const [focusedCustomer, setFocusedCustomer] = useState(null);
  const [externalOtpOrder, setExternalOtpOrder] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState([]);
  const [deletedNotifIds, setDeletedNotifIds] = useState([]);

  const [toast, setToast] = useState(null);
  const [profileAvatarUri, setProfileAvatarUri] = useState(null);
  const toastTimerRef = useRef(null);
  const knownOrderIdsRef = useRef(null);

  const showToast = useCallback((message, type = 'info') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  // Restore saved session
  useEffect(() => {
    (async () => {
      const saved = await loadDistributorSession();
      if (saved && saved.role === 'DISTRIBUTOR_ADMIN') {
        setSession(saved);
        setProfile(saved);
      }
      setBooting(false);
    })();
  }, []);

  const distributorId =
    profile?.distributorId || profile?.id || session?.distributorId || session?.id || '';
  const distributorEmail = profile?.email || session?.email || '';

  useEffect(() => {
    if (!distributorId) {
      setProfileAvatarUri(null);
      return;
    }
    AsyncStorage.getItem(`atomy_hub_avatar_${distributorId}`)
      .then((uri) => setProfileAvatarUri(uri || null))
      .catch(() => {});
  }, [distributorId]);

  const syncAllData = useCallback(
    async (silent = false) => {
      if (!distributorId) return;
      if (!silent) setRefreshing(true);
      try {
        const [profRes, teamRes] = await Promise.allSettled([
          fetchDistributorProfile(distributorId, distributorEmail),
          fetchHubTeam(distributorId),
        ]);

        const latestProfile =
          profRes.status === 'fulfilled' && profRes.value
            ? { ...(profile || session || {}), ...profRes.value }
            : profile || session || {};
        const latestTeam = teamRes.status === 'fulfilled' && teamRes.value ? teamRes.value : team;

        if (profRes.status === 'fulfilled' && profRes.value) {
          setProfile((prev) => ({ ...(prev || {}), ...profRes.value }));
        }
        if (teamRes.status === 'fulfilled' && teamRes.value) {
          setTeam(teamRes.value);
        }

        const isSubNow =
          String(latestProfile?.distributorRole || '').toUpperCase() === 'SUB_DISTRIBUTOR';
        const isSubActiveNow =
          latestTeam?.primaryManager?.onLeave !== undefined
            ? Boolean(latestTeam.primaryManager.onLeave)
            : Boolean(latestProfile?.isSubstituteActive);
        if (isSubNow && !isSubActiveNow) {
          return;
        }

        const [statsRes, ordRes, invRes, custRes, memRes, tktRes] =
          await Promise.allSettled([
            fetchDistributorStats(distributorId),
            fetchDistributorOrders(distributorId),
            fetchDistributorInventory(distributorId),
            fetchDistributorCustomers(distributorId),
            fetchAllMembersFromBackend(),
            fetchDistributorTickets(distributorId),
          ]);

        if (statsRes.status === 'fulfilled' && statsRes.value) {
          setStats(statsRes.value);
        }
        if (ordRes.status === 'fulfilled' && Array.isArray(ordRes.value)) {
          const incomingOrders = ordRes.value;
          const incomingIds = new Set(incomingOrders.map((o) => String(o.orderId || o.id)));
          if (knownOrderIdsRef.current === null) {
            knownOrderIdsRef.current = incomingIds;
          } else {
            const newOrders = incomingOrders.filter(
              (o) => !knownOrderIdsRef.current.has(String(o.orderId || o.id))
            );
            knownOrderIdsRef.current = incomingIds;
            if (newOrders.length > 0) {
              triggerNewOrderNotification(newOrders[0]);
              showToast(
                newOrders.length === 1
                  ? `New Order Placed: #${newOrders[0].orderId || newOrders[0].id}`
                  : `${newOrders.length} New Orders Received!`,
                'success'
              );
            }
          }
          setOrders(incomingOrders);
        }
        if (invRes.status === 'fulfilled' && Array.isArray(invRes.value)) {
          setInventory(invRes.value);
        }
        if (custRes.status === 'fulfilled' && Array.isArray(custRes.value)) {
          setCustomers(custRes.value);
        }
        if (memRes.status === 'fulfilled' && Array.isArray(memRes.value)) {
          setMembers(memRes.value);
        }
        if (tktRes.status === 'fulfilled' && Array.isArray(tktRes.value)) {
          setTickets(tktRes.value);
        }
      } finally {
        if (!silent) setRefreshing(false);
      }
    },
    [distributorId, distributorEmail]
  );

  useEffect(() => {
    if (!session) {
      knownOrderIdsRef.current = null;
      return;
    }
    initNotificationPermissions();
    syncAllData(false);
    const interval = setInterval(() => syncAllData(true), 8000);
    const unsubscribeLiveSync = subscribeLiveSync((event) => {
      if (
        event?.type === 'ORDER_UPDATED' ||
        event?.type === 'INVENTORY_UPDATED' ||
        event?.type === 'PRODUCT_UPDATED' ||
        event?.type === 'DISTRIBUTOR_UPDATED' ||
        event?.type === 'NOTICE_UPDATED' ||
        event?.type === 'TICKET_UPDATED' ||
        event?.type === 'MEMBERSHIP_UPDATED'
      ) {
        syncAllData(true);
      }
    });
    return () => {
      clearInterval(interval);
      unsubscribeLiveSync();
    };
  }, [session, syncAllData]);

  // Synchronous Android BackHandler
  const activeScreenRef = useRef(activeScreen);
  const navHistoryRef = useRef(navHistory);
  const menuOpenRef = useRef(menuOpen);
  const subBackHandlerRef = useRef(null);
  const lastBackPressRef = useRef(0);
  activeScreenRef.current = activeScreen;
  navHistoryRef.current = navHistory;
  menuOpenRef.current = menuOpen;

  const registerSubBackHandler = useCallback((fn) => {
    subBackHandlerRef.current = fn;
  }, []);

  const navigateTo = (screenId, opts = {}) => {
    if (screenId === 'menu') {
      setMenuOpen(true);
      return;
    }
    if (opts.filter) {
      setOrdersFilter(opts.filter);
    } else if (screenId === 'orders' && activeScreenRef.current !== 'orders') {
      setOrdersFilter('ALL');
    }
    if (opts.orderId) {
      setFocusOrderId(opts.orderId);
      setFocusOrderReturnScreen(opts.returnScreen || null);
      setOrdersFilter('ALL');
    } else if (screenId === 'orders') {
      setFocusOrderId(null);
      setFocusOrderReturnScreen(null);
    }
    if (screenId === 'customers' && !opts.keepCustomer) {
      setFocusedCustomer(null);
    }
    if (screenId === activeScreenRef.current) return;

    if (screenId === 'home') {
      setNavHistory([]);
      setFocusedCustomer(null);
      setFocusOrderReturnScreen(null);
      setActiveScreen('home');
      return;
    }

    setNavHistory((prev) => [...prev, activeScreenRef.current]);
    setActiveScreen(screenId);
  };

  const handleBack = () => {
    if (menuOpenRef.current) {
      setMenuOpen(false);
      return true;
    }
    if (typeof subBackHandlerRef.current === 'function') {
      const handled = subBackHandlerRef.current();
      if (handled) return true;
    }
    const hist = navHistoryRef.current;
    if (hist.length > 0) {
      const next = [...hist];
      const prevScreen = next.pop();
      navHistoryRef.current = next;
      setNavHistory(next);
      setActiveScreen(prevScreen || 'home');
      return true;
    }
    if (activeScreenRef.current !== 'home') {
      setActiveScreen('home');
      return true;
    }
    const now = Date.now();
    if (now - lastBackPressRef.current < 2000) {
      return false;
    }
    lastBackPressRef.current = now;
    showToast('Press back again to exit', 'info');
    return true;
  };

  const handleBackRef = useRef(handleBack);
  handleBackRef.current = handleBack;

  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => handleBackRef.current());
    return () => {
      try {
        sub && typeof sub.remove === 'function' && sub.remove();
      } catch {}
    };
  }, []);

  const handleLoginSuccess = async (authUser) => {
    await saveDistributorSession(authUser);
    setSession(authUser);
    setProfile(authUser);
    setActiveScreen('home');
    setNavHistory([]);
  };

  const handleRequestLogout = () => {
    setMenuOpen(false);
    setLogoutConfirmOpen(true);
  };

  const handleLogout = async () => {
    setLogoutConfirmOpen(false);
    await clearDistributorSession();
    try {
      const keys = await AsyncStorage.getAllKeys();
      const noticeKeys = keys.filter((k) => k.startsWith('atomy_dist_notice_dismissed_'));
      if (noticeKeys.length > 0) await AsyncStorage.multiRemove(noticeKeys);
    } catch {}
    setSession(null);
    setProfile(null);
    setOrders([]);
    setInventory([]);
    setCustomers([]);
    setMembers([]);
    setTickets([]);
    setActiveScreen('home');
    setNavHistory([]);
  };

  const distributor = profile || session || {};
  const isSubstitute =
    String(distributor.distributorRole || '').toUpperCase() === 'SUB_DISTRIBUTOR';
  const isOnLeave = Boolean(distributor.onLeave ?? distributor.isOnLeave);
  const isSubActive =
    team?.primaryManager?.onLeave !== undefined
      ? Boolean(team.primaryManager.onLeave)
      : Boolean(distributor.isSubstituteActive);
  const isStandby = isSubstitute && !isSubActive;
  const isReadOnly = isSubstitute ? isStandby : isOnLeave;

  const handleToggleLeave = async (nextOnLeave) => {
    if (isSubstitute) return;
    const firstSub = team?.coManagers?.[0];
    try {
      await updateHubLeaveStatus(distributorId, {
        onLeave: nextOnLeave,
        delegatedToId: firstSub?.distributorId || firstSub?.id || distributor.delegatedToId || '',
        delegatedToName: firstSub?.contactPerson || distributor.delegatedToName || '',
      });
      setProfile((prev) => ({ ...(prev || {}), onLeave: nextOnLeave, isOnLeave: nextOnLeave }));
      showToast(
        nextOnLeave
          ? 'Hub marked On Leave — Substitute Partner now has control.'
          : 'Welcome back! Active Duty resumed.',
        'success'
      );
      syncAllData(true);
    } catch (err) {
      showToast(err.message || 'Could not update duty status', 'error');
    }
  };

  const pendingOrdersCount = orders.filter((o) => {
    const st = String(o.orderStatus || '').toUpperCase();
    return !st.includes('DELIVER') && !st.includes('CANCEL') && !st.includes('COLLECT');
  }).length;

  const delayedOrdersCount = orders.filter((o) => {
    const st = String(o.orderStatus || '').toUpperCase();
    if (st.includes('DELIVER') || st.includes('CANCEL') || st.includes('COLLECT')) return false;
    const base = new Date(o.createdAt || Date.now());
    return Date.now() > base.getTime() + 2 * 24 * 60 * 60 * 1000;
  }).length;

  const lowStockCount = inventory.filter(
    (i) => Number(i.stockQuantity ?? 0) <= Number(i.lowStockThreshold ?? 10)
  ).length;

  const openTicketsCount = tickets.filter((t) => {
    const s = String(t.status || '').toUpperCase();
    return s !== 'RESOLVED' && s !== 'CLOSED';
  }).length;

  const distNotifKey = `atomy_dist_notif_state_${distributor?.distributorId || distributor?.id || 'default'}`;

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(distNotifKey);
        if (!active || !raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.readIds)) setReadNotifIds(parsed.readIds);
        if (Array.isArray(parsed.deletedIds)) setDeletedNotifIds(parsed.deletedIds);
      } catch {}
    })();
    return () => { active = false; };
  }, [distNotifKey]);

  const persistNotifState = useCallback((nextRead, nextDeleted) => {
    AsyncStorage.setItem(
      distNotifKey,
      JSON.stringify({ readIds: nextRead, deletedIds: nextDeleted })
    ).catch(() => {});
  }, [distNotifKey]);

  const notifications = useMemo(
    () =>
      buildDistributorNotifications({
        orders,
        inventory,
        tickets,
        readIds: readNotifIds,
        deletedIds: deletedNotifIds,
      }),
    [orders, inventory, tickets, readNotifIds, deletedNotifIds]
  );

  const unreadNotificationsList = useMemo(
    () => notifications.filter((n) => !n.read),
    [notifications]
  );
  const unreadNotifsCount = unreadNotificationsList.length;

  const handleMarkNotifRead = useCallback((id) => {
    setReadNotifIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      persistNotifState(next, deletedNotifIds);
      return next;
    });
  }, [deletedNotifIds, persistNotifState]);

  const handleRestoreNotifRead = useCallback((id) => {
    setReadNotifIds((prev) => {
      const next = prev.filter((x) => x !== id);
      persistNotifState(next, deletedNotifIds);
      return next;
    });
  }, [deletedNotifIds, persistNotifState]);

  const handleMarkAllNotifsRead = useCallback(() => {
    const allIds = Array.from(new Set([...readNotifIds, ...notifications.map((n) => n.id)]));
    setReadNotifIds(allIds);
    persistNotifState(allIds, deletedNotifIds);
    showToast('All notifications marked as read', 'success');
  }, [readNotifIds, notifications, deletedNotifIds, persistNotifState, showToast]);

  const handleDeleteNotif = useCallback((id) => {
    setDeletedNotifIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      persistNotifState(readNotifIds, next);
      return next;
    });
  }, [readNotifIds, persistNotifState]);

  const handleClearAllNotifs = useCallback((scope = 'UNREAD') => {
    const targetIds = notifications
      .filter((n) => (scope === 'HISTORY' ? n.read : !n.read))
      .map((n) => n.id);
    const nextDeleted = Array.from(new Set([...deletedNotifIds, ...targetIds]));
    setDeletedNotifIds(nextDeleted);
    persistNotifState(readNotifIds, nextDeleted);
    showToast(scope === 'HISTORY' ? 'Read history cleared' : 'Notifications cleared', 'info');
  }, [notifications, deletedNotifIds, readNotifIds, persistNotifState, showToast]);

  if (booting) {
    return (
      <SafeAreaProvider>
        <View style={styles.bootWrap}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </SafeAreaProvider>
    );
  }

  if (!session) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" backgroundColor={COLORS.primary} />
        <DistributorLoginScreen onLoginSuccess={handleLoginSuccess} />
      </SafeAreaProvider>
    );
  }

  const bottomActiveTab = activeScreen;

  return (
    <SafeAreaProvider>
      <StatusBar style="light" backgroundColor={COLORS.primary} />
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <DistributorHeader
          distributor={distributor}
          avatarUri={profileAvatarUri}
          unreadNotifications={unreadNotifsCount}
          onNotificationsPress={() => setNotifDropdownOpen((v) => !v)}
          onAvatarPress={() => navigateTo('settings')}
        />

        {/* Sub-Screen Title & Back Bar */}
        {activeScreen !== 'home' && (
          <View style={styles.subHeader}>
            <TouchableOpacity style={styles.backBtn} onPress={handleBack}>
              <Ionicons name="arrow-back" size={19} color={COLORS.primary} />
            </TouchableOpacity>
            <Text style={styles.subHeaderTitle}>{SCREEN_TITLES[activeScreen] || 'Hub'}</Text>
            {isReadOnly && (
              <View style={styles.readOnlyPill}>
                <Text style={styles.readOnlyText}>View-Only</Text>
              </View>
            )}
          </View>
        )}

        {/* Active Screen */}
        <View style={styles.contentArea}>
          {isStandby && activeScreen !== 'settings' ? (
            <StandbyLockoutScreen
              distributor={distributor}
              team={team}
              refreshing={refreshing}
              onRefresh={() => {
                syncAllData(false);
                showToast('Checking Primary Distributor live status...', 'info');
              }}
              onOpenSettings={() => navigateTo('settings')}
            />
          ) : (
            <>
              {activeScreen === 'home' && (
            <DistributorHomeScreen
              distributor={distributor}
              stats={stats}
              orders={orders}
              inventory={inventory}
              tickets={tickets}
              team={team}
              isSubstitute={isSubstitute}
              isOnLeave={isOnLeave}
              isStandby={isStandby}
              refreshing={refreshing}
              onRefresh={() => syncAllData(false)}
              onToggleLeave={handleToggleLeave}
              onInventoryUpdated={() => syncAllData(true)}
              onToast={showToast}
              onNavigate={navigateTo}
              onOpenPickupOtp={(ord) => {
                setExternalOtpOrder(ord);
                navigateTo('orders', { filter: 'PICKUP' });
              }}
            />
          )}

          {activeScreen === 'orders' && (
            <DistributorOrdersScreen
              distributorId={distributorId}
              distributor={distributor}
              orders={orders}
              initialFilter={ordersFilter}
              focusOrderId={focusOrderId}
              onClearFocusOrder={() => {
                setFocusOrderId(null);
                setFocusOrderReturnScreen(null);
              }}
              onReturnFromFocusOrder={
                focusOrderReturnScreen
                  ? () => {
                      const target = focusOrderReturnScreen;
                      setFocusOrderId(null);
                      setFocusOrderReturnScreen(null);
                      setNavHistory((prev) => prev.filter((s) => s !== target));
                      setActiveScreen(target);
                    }
                  : null
              }
              externalOtpOrder={externalOtpOrder}
              onClearExternalOtpOrder={() => setExternalOtpOrder(null)}
              isReadOnly={isReadOnly}
              refreshing={refreshing}
              onRefresh={() => syncAllData(false)}
              onOrderUpdated={() => syncAllData(true)}
              onToast={showToast}
              registerBackHandler={registerSubBackHandler}
            />
          )}

          {activeScreen === 'inventory' && (
            <DistributorInventoryScreen
              distributorId={distributorId}
              hubPincode={distributor?.primaryPincode || ''}
              inventory={inventory}
              isReadOnly={isReadOnly}
              refreshing={refreshing}
              onRefresh={() => syncAllData(false)}
              onInventoryUpdated={() => syncAllData(true)}
              onToast={showToast}
              registerBackHandler={registerSubBackHandler}
            />
          )}

          {activeScreen === 'purchase' && (
            <DistributorPurchaseScreen
              distributorId={distributorId}
              distributor={distributor}
              isReadOnly={isReadOnly}
              onInventoryUpdated={() => syncAllData(true)}
              onToast={showToast}
              registerBackHandler={registerSubBackHandler}
            />
          )}

          {activeScreen === 'customers' && (
            <DistributorCustomersScreen
              customers={customers}
              members={members}
              orders={orders}
              inventory={inventory}
              distributor={distributor}
              selectedCustomer={focusedCustomer}
              onSelectCustomer={setFocusedCustomer}
              refreshing={refreshing}
              onRefresh={() => syncAllData(false)}
              onInspectOrder={(orderId) => navigateTo('orders', { orderId, returnScreen: 'customers' })}
              registerBackHandler={registerSubBackHandler}
            />
          )}

          {activeScreen === 'memberships' && (
            <DistributorMembershipsScreen
              members={members}
              customers={customers}
              orders={orders}
              distributor={distributor}
              refreshing={refreshing}
              onRefresh={() => syncAllData(false)}
              registerBackHandler={registerSubBackHandler}
            />
          )}

          {activeScreen === 'finance' && (
            <DistributorFinanceScreen
              distributor={distributor}
              orders={orders}
              refreshing={refreshing}
              onRefresh={() => syncAllData(false)}
            />
          )}

          {activeScreen === 'refer' && (
            <DistributorReferScreen
              distributor={distributor}
              isStandby={isStandby}
              isOnLeave={isOnLeave}
              onToast={showToast}
              registerBackHandler={registerSubBackHandler}
            />
          )}

          {activeScreen === 'notices' && (
            <DistributorNoticesScreen />
          )}

          {activeScreen === 'support' && (
            <DistributorSupportScreen
              distributor={distributor}
              tickets={tickets}
              orders={orders}
              isReadOnly={isReadOnly}
              refreshing={refreshing}
              onRefresh={() => syncAllData(false)}
              onTicketsUpdated={() => syncAllData(true)}
              onToast={showToast}
              registerBackHandler={registerSubBackHandler}
            />
          )}

          {activeScreen === 'notifications' && (
            <DistributorNotificationsScreen
              notifications={notifications}
              refreshing={refreshing}
              onRefresh={() => syncAllData(false)}
              onMarkAsRead={handleMarkNotifRead}
              onRestoreRead={handleRestoreNotifRead}
              onMarkAllAsRead={handleMarkAllNotifsRead}
              onDeleteNotification={handleDeleteNotif}
              onClearAllNotifications={handleClearAllNotifs}
              onNavigate={navigateTo}
            />
          )}

          {activeScreen === 'settings' && (
            <DistributorHubSettingsScreen
              distributor={distributor}
              avatarUri={profileAvatarUri}
              onAvatarChanged={setProfileAvatarUri}
              team={team}
              isSubstitute={isSubstitute}
              isOnLeave={isOnLeave}
              onToggleLeave={handleToggleLeave}
              onSettingsSaved={() => syncAllData(true)}
              onLogout={handleRequestLogout}
              onToast={showToast}
            />
          )}
            </>
          )}
        </View>

        {/* Curved Floating Bottom Nav with Centered Raised Home Button */}
        <View style={styles.bottomNavHost}>
          <CurvedBottomNav
            activeTab={bottomActiveTab}
            pendingOrdersCount={pendingOrdersCount}
            onTabPress={(tabId) => navigateTo(tabId)}
          />
        </View>

        {/* Slide-Out Menu Bar Drawer */}
        <MenuDrawerModal
          visible={menuOpen}
          onClose={() => setMenuOpen(false)}
          activeScreen={activeScreen}
          distributor={distributor}
          isSubstitute={isSubstitute}
          isOnLeave={isOnLeave}
          isStandby={isStandby}
          badges={{
            pendingOrders: pendingOrdersCount,
            delayedOrders: delayedOrdersCount,
            lowStock: lowStockCount,
            openTickets: openTicketsCount,
            unreadNotifs: unreadNotifsCount,
          }}
          onSelectScreen={(id) => navigateTo(id)}
          onToggleLeave={handleToggleLeave}
          onLogout={handleRequestLogout}
        />

        {/* Notification Quick Dropdown Modal */}
        <Modal
          visible={notifDropdownOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setNotifDropdownOpen(false)}
        >
          <TouchableOpacity
            style={styles.notifDropdownBackdrop}
            activeOpacity={1}
            onPress={() => setNotifDropdownOpen(false)}
          >
            <TouchableOpacity
              activeOpacity={1}
              style={styles.notifDropdownCard}
              onPress={() => {}}
            >
              <View style={styles.notifDropHead}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={styles.notifDropTitle}>Notifications</Text>
                  <View style={styles.notifDropCountPill}>
                    <Text style={styles.notifDropCountText}>{unreadNotifsCount} Unread</Text>
                  </View>
                </View>
                <TouchableOpacity onPress={() => setNotifDropdownOpen(false)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="close" size={20} color="#64748B" />
                </TouchableOpacity>
              </View>

              {unreadNotifsCount > 0 && (
                <View style={styles.notifDropActionBar}>
                  <TouchableOpacity style={styles.notifDropActionBtn} onPress={handleMarkAllNotifsRead}>
                    <Ionicons name="checkmark-done-outline" size={14} color={COLORS.primary} />
                    <Text style={styles.notifDropActionText}>Mark all read</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.notifDropActionBtn, { backgroundColor: '#FEF2F2', borderColor: '#FECACA' }]}
                    onPress={() => handleClearAllNotifs('UNREAD')}
                  >
                    <Ionicons name="trash-outline" size={13} color="#DC2626" />
                    <Text style={[styles.notifDropActionText, { color: '#DC2626' }]}>Clear all</Text>
                  </TouchableOpacity>
                </View>
              )}

              <ScrollView style={{ maxHeight: 300 }} showsVerticalScrollIndicator={false}>
                {unreadNotificationsList.length === 0 ? (
                  <View style={styles.notifDropEmpty}>
                    <Ionicons name="checkmark-circle-outline" size={32} color="#10B981" />
                    <Text style={styles.notifDropEmptyText}>All caught up! No unread alerts.</Text>
                  </View>
                ) : (
                  unreadNotificationsList.slice(0, 6).map((n) => (
                    <View key={n.id} style={styles.notifDropItem}>
                      <TouchableOpacity
                        style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 9 }}
                        activeOpacity={0.8}
                        onPress={() => {
                          handleMarkNotifRead(n.id);
                          setNotifDropdownOpen(false);
                          navigateTo(n.target, n.orderId ? { orderId: n.orderId } : undefined);
                        }}
                      >
                        <View style={[styles.notifDropIcon, { backgroundColor: n.bg }]}>
                          <Ionicons name={n.icon} size={16} color={n.color} />
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <View style={[styles.notifDropBadge, { backgroundColor: n.badgeBg }]}>
                            <Text style={[styles.notifDropBadgeText, { color: n.badgeColor }]}>{n.badge}</Text>
                          </View>
                          <Text style={styles.notifDropItemTitle} numberOfLines={1}>{n.title}</Text>
                          <Text style={styles.notifDropItemSub} numberOfLines={2}>{n.sub}</Text>
                        </View>
                      </TouchableOpacity>
                      <View style={{ flexDirection: 'row', gap: 6, marginLeft: 4 }}>
                        <TouchableOpacity onPress={() => handleMarkNotifRead(n.id)} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                          <Ionicons name="checkmark-circle-outline" size={18} color="#059669" />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => handleDeleteNotif(n.id)} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                          <Ionicons name="trash-outline" size={17} color="#DC2626" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))
                )}
              </ScrollView>

              <TouchableOpacity
                style={styles.notifDropFooterBtn}
                onPress={() => {
                  setNotifDropdownOpen(false);
                  navigateTo('notifications');
                }}
              >
                <Text style={styles.notifDropFooterText}>View All Notifications</Text>
                <Ionicons name="arrow-forward" size={15} color="#FFFFFF" />
              </TouchableOpacity>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>

        {/* Logout Confirmation Modal */}
        <Modal
          visible={logoutConfirmOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setLogoutConfirmOpen(false)}
        >
          <View style={styles.logoutBackdrop}>
            <View style={styles.logoutCard}>
              <View style={styles.logoutIconCircle}>
                <Ionicons name="log-out-outline" size={26} color={COLORS.rose} />
              </View>
              <Text style={styles.logoutTitle}>Do you want to log out?</Text>
              <Text style={styles.logoutSub}>
                You will need to sign in again to manage your Regional Hub.
              </Text>
              <View style={styles.logoutActions}>
                <TouchableOpacity
                  style={styles.logoutCancelBtn}
                  onPress={() => setLogoutConfirmOpen(false)}
                >
                  <Text style={styles.logoutCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.logoutConfirmBtn} onPress={handleLogout}>
                  <Text style={styles.logoutConfirmText}>Yes, Log Out</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Toast Banner */}
        {toast && (
          <View
            style={[
              styles.toastBox,
              toast.type === 'error'
                ? styles.toastError
                : toast.type === 'success'
                  ? styles.toastSuccess
                  : styles.toastInfo,
            ]}
          >
            <Ionicons
              name={
                toast.type === 'error'
                  ? 'alert-circle'
                  : toast.type === 'success'
                    ? 'checkmark-circle'
                    : 'information-circle'
              }
              size={18}
              color="#FFFFFF"
            />
            <Text style={styles.toastText}>{toast.message}</Text>
          </View>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  bootWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  root: {
    flex: 1,
    backgroundColor: COLORS.primary,
  },
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subHeaderTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textDark,
  },
  readOnlyPill: {
    backgroundColor: COLORS.amberBg,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  readOnlyText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.amber,
  },
  contentArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  bottomNavHost: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 50,
  },
  toastBox: {
    position: 'absolute',
    bottom: 92,
    alignSelf: 'center',
    width: '90%',
    maxWidth: 380,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 12,
    zIndex: 999,
  },
  toastSuccess: { backgroundColor: COLORS.emeraldDark },
  toastError: { backgroundColor: COLORS.rose },
  toastInfo: { backgroundColor: COLORS.primary },
  toastText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  logoutBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  logoutCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 22,
    alignItems: 'center',
  },
  logoutIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.roseBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  logoutTitle: {
    fontSize: 17.5,
    fontWeight: '800',
    color: COLORS.textDark,
    marginBottom: 6,
    textAlign: 'center',
  },
  logoutSub: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 20,
  },
  logoutActions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  logoutCancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: COLORS.borderLight,
    alignItems: 'center',
  },
  logoutCancelText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textDark,
  },
  logoutConfirmBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: COLORS.rose,
    alignItems: 'center',
  },
  logoutConfirmText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  notifDropdownBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    paddingTop: 64,
    paddingHorizontal: 14,
    alignItems: 'flex-end',
  },
  notifDropdownCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 16,
  },
  notifDropHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  notifDropTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  notifDropCountPill: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  notifDropCountText: { fontSize: 11, fontWeight: '800', color: COLORS.primary },
  notifDropActionBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 8,
    marginBottom: 6,
  },
  notifDropActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 7,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  notifDropActionText: { fontSize: 11, fontWeight: '700', color: COLORS.primary },
  notifDropEmpty: { paddingVertical: 24, alignItems: 'center', gap: 6 },
  notifDropEmptyText: { fontSize: 12.5, fontWeight: '600', color: '#64748B' },
  notifDropItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  notifDropIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  notifDropBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
    marginBottom: 2,
  },
  notifDropBadgeText: { fontSize: 9.5, fontWeight: '800' },
  notifDropItemTitle: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  notifDropItemSub: { fontSize: 11, color: '#64748B', marginTop: 1 },
  notifDropFooterBtn: {
    marginTop: 10,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  notifDropFooterText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
});
