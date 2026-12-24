import React, { useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';

const FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'ORDERS', label: 'Orders' },
  { id: 'INVENTORY', label: 'Stock' },
  { id: 'SUPPORT', label: 'Support' },
  { id: 'HISTORY', label: 'Read' },
];

export default function DistributorNotificationsScreen({
  notifications = [],
  refreshing = false,
  onRefresh,
  onMarkAsRead,
  onDeleteNotification,
  onNavigate,
}) {
  const [filter, setFilter] = useState('ALL');

  const counts = useMemo(() => {
    const unread = notifications.filter((n) => !n.read);
    return {
      ALL: unread.length,
      ORDERS: unread.filter((n) => n.category === 'ORDERS').length,
      INVENTORY: unread.filter((n) => n.category === 'INVENTORY').length,
      SUPPORT: unread.filter((n) => n.category === 'SUPPORT').length,
      HISTORY: notifications.filter((n) => n.read).length,
    };
  }, [notifications]);

  const filteredList = useMemo(() => {
    return notifications.filter((n) => {
      if (filter === 'HISTORY') return n.read;
      if (n.read) return false;
      if (filter === 'ALL') return true;
      return n.category === filter;
    });
  }, [notifications, filter]);

  const isHistory = filter === 'HISTORY';

  return (
    <View style={styles.container}>
      {/* Filter Pills */}
      <View style={styles.filterBarWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {FILTERS.map((f) => {
            const active = filter === f.id;
            const cnt = counts[f.id] || 0;
            return (
              <TouchableOpacity
                key={f.id}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => setFilter(f.id)}
                activeOpacity={0.8}
              >
                <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                  {f.label} ({cnt})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
      >
        {filteredList.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name={isHistory ? 'archive-outline' : 'notifications-off-outline'} size={40} color={COLORS.textLight} />
            <Text style={styles.emptyTitle}>
              {isHistory ? 'No Read History' : 'No Unread Notifications'}
            </Text>
            <Text style={styles.emptySub}>
              {isHistory
                ? 'Notifications you mark as read appear here.'
                : 'New orders, dispatches, deliveries, low-stock alerts, and tickets appear here.'}
            </Text>
          </View>
        ) : (
          filteredList.map((a) => (
            <View key={a.id} style={styles.card}>
              <TouchableOpacity
                style={styles.cardMainTap}
                activeOpacity={0.8}
                onPress={() => {
                  if (!a.read && onMarkAsRead) onMarkAsRead(a.id);
                  if (onNavigate) {
                    onNavigate(a.target, a.orderId ? { orderId: a.orderId } : undefined);
                  }
                }}
              >
                <View style={[styles.iconCircle, { backgroundColor: a.bg }]}>
                  <Ionicons name={a.icon} size={20} color={a.color} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={[styles.badgePill, { backgroundColor: a.badgeBg }]}>
                    <Text style={[styles.badgeText, { color: a.badgeColor }]}>{a.badge}</Text>
                  </View>
                  <Text style={styles.title}>{a.title}</Text>
                  <Text style={styles.sub}>{a.sub}</Text>
                </View>
              </TouchableOpacity>

              <View style={styles.cardActionsCol}>
                <TouchableOpacity
                  style={styles.iconActionBtn}
                  onPress={() => onDeleteNotification && onDeleteNotification(a.id)}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  accessibilityLabel="Delete notification"
                >
                  <Ionicons name="trash-outline" size={18} color="#DC2626" />
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  filterBarWrap: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingTop: 10,
    paddingBottom: 8,
  },
  filterScroll: {
    paddingHorizontal: 14,
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterPillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },
  scroll: { flex: 1 },
  scrollContent: { padding: 14, paddingBottom: 105 },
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
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
  },
  cardMainTap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  badgePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 4,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  title: { fontSize: 13.5, fontWeight: '800', color: COLORS.textDark },
  sub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2, lineHeight: 17 },
  cardActionsCol: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingLeft: 4,
  },
  iconActionBtn: {
    padding: 4,
  },
});
