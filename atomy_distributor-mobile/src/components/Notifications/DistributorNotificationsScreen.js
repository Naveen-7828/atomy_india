import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';

export default function DistributorNotificationsScreen({
  orders = [],
  inventory = [],
  tickets = [],
  refreshing = false,
  onRefresh,
  onNavigate,
}) {
  const alerts = useMemo(() => {
    const list = [];

    (orders || []).forEach((o) => {
      const st = String(o.orderStatus || '').toUpperCase();
      const isDeliv = st === 'DELIVERED' || st === 'COLLECTED' || String(o.pickupStatus || '').toUpperCase() === 'COLLECTED';
      if (!isDeliv && !st.includes('CANCEL')) {
        const isPickup = String(o.fulfillmentType || '').toUpperCase() === 'STORE_PICKUP';
        list.push({
          id: `ord-${o.orderId}`,
          icon: isPickup ? 'key-outline' : 'cube-outline',
          color: COLORS.primary,
          bg: COLORS.primaryLight,
          title: isPickup ? `Store Pickup Pending (#${o.orderId})` : `Courier Dispatch Pending (#${o.orderId})`,
          sub: `${o.customerName || 'Customer'} • Status: ${o.orderStatus || 'PLACED'}`,
          target: 'orders',
        });
      }
    });

    (inventory || []).forEach((item) => {
      const qty = Number(item.stockQuantity ?? 0);
      const thr = Number(item.lowStockThreshold ?? 10);
      if (qty <= thr) {
        list.push({
          id: `inv-${item.productId}`,
          icon: 'warning-outline',
          color: COLORS.amber,
          bg: COLORS.amberBg,
          title: `Low Stock Alert: ${item.productName || item.productId}`,
          sub: `Only ${qty} units remaining (threshold: ${thr})`,
          target: 'inventory',
        });
      }
    });

    (tickets || []).forEach((t) => {
      const s = String(t.status || '').toUpperCase();
      if (s !== 'RESOLVED' && s !== 'CLOSED') {
        list.push({
          id: `tkt-${t.ticketId || t.id}`,
          icon: 'headset-outline',
          color: COLORS.rose,
          bg: COLORS.roseBg,
          title: `Open Support Ticket: ${t.subject || t.ticketId}`,
          sub: `${t.customerName || t.customerEmail || 'Customer'}`,
          target: 'support',
        });
      }
    });

    return list;
  }, [orders, inventory, tickets]);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
    >
      {alerts.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="notifications-off-outline" size={40} color={COLORS.textLight} />
          <Text style={styles.emptyTitle}>No Active Alerts</Text>
          <Text style={styles.emptySub}>New orders, pickups, low-stock warnings, and tickets appear here.</Text>
        </View>
      ) : (
        alerts.map((a) => (
          <TouchableOpacity
            key={a.id}
            style={styles.card}
            activeOpacity={0.8}
            onPress={() => onNavigate && onNavigate(a.target)}
          >
            <View style={[styles.iconCircle, { backgroundColor: a.bg }]}>
              <Ionicons name={a.icon} size={20} color={a.color} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{a.title}</Text>
              <Text style={styles.sub}>{a.sub}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textLight} />
          </TouchableOpacity>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: COLORS.background },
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
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 13.5, fontWeight: '800', color: COLORS.textDark },
  sub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
});
