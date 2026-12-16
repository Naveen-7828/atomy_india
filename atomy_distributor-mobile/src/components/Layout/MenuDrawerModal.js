import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';

export default function MenuDrawerModal({
  visible,
  onClose,
  activeScreen,
  distributor,
  isSubstitute = false,
  isOnLeave = false,
  isStandby = false,
  badges = {},
  onSelectScreen,
  onToggleLeave,
  onLogout,
}) {
  const menuItems = [
    { id: 'home', label: 'Overview', icon: 'grid-outline' },
    { id: 'orders', label: 'Customer Orders', icon: 'cart-outline', hasAlertDot: (badges.delayedOrders || 0) > 0 },
    { id: 'inventory', label: 'Inventory', icon: 'cube-outline', badge: badges.lowStock > 0 ? `${badges.lowStock} Low` : 0, badgeBg: COLORS.amberBg, badgeTextColor: COLORS.amber },
    { id: 'purchase', label: 'Purchase Stock', icon: 'bag-add-outline' },
    { id: 'customers', label: 'Customer Details', icon: 'people-outline' },
    { id: 'memberships', label: 'Membership Accounts', icon: 'ribbon-outline' },
    { id: 'finance', label: 'Finance & Settlements', icon: 'cash-outline' },
    { id: 'refer', label: 'Refer & Network', icon: 'git-branch-outline' },
    { id: 'notices', label: 'Notice & Announcements', icon: 'megaphone-outline' },
    { id: 'support', label: 'Customer Support', icon: 'headset-outline', badge: badges.openTickets || 0, badgeColor: COLORS.primary },
    { id: 'notifications', label: 'Notifications', icon: 'notifications-outline', badge: badges.unreadNotifs || 0, badgeColor: COLORS.primary },
    { id: 'settings', label: 'Hub Settings', icon: 'settings-outline' },
  ];

  const pin = distributor?.primaryPincode || distributor?.parentHubPincode || 'Territory';
  const hubName = distributor?.businessName || 'Atomy Regional Hub';

  const statusText = isSubstitute
    ? isStandby
      ? 'Standby Mode (Substitute)'
      : 'Covering Hub (Substitute)'
    : isOnLeave
      ? 'On Leave (Delegated)'
      : 'Active Duty (Primary)';

  const statusBg = isSubstitute
    ? isStandby
      ? '#475569'
      : '#059669'
    : isOnLeave
      ? '#D97706'
      : '#10B981';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <SafeAreaView style={styles.drawerPanel} edges={['top', 'bottom']}>
          {/* Navy Header Card */}
          <View style={styles.drawerHeaderCard}>
            <View style={styles.drawerHeaderTop}>
              <Text style={styles.drawerBrand}>FORGE INDIA CONNECT</Text>
              <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            <Text style={styles.drawerHubName} numberOfLines={1}>
              {hubName} • PIN {pin}
            </Text>
            <View style={[styles.statusPill, { backgroundColor: statusBg }]}>
              <Text style={styles.statusPillText}>{statusText}</Text>
            </View>
          </View>

          {/* Menu Items */}
          <ScrollView style={styles.menuScroll} contentContainerStyle={styles.menuScrollContent}>
            {menuItems.map((item) => {
              const isActive = activeScreen === item.id;
              const isLocked = isStandby && item.id !== 'settings';
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.menuRow, isActive && styles.menuRowActive, isLocked && { opacity: 0.55 }]}
                  onPress={() => {
                    onSelectScreen && onSelectScreen(item.id);
                    onClose && onClose();
                  }}
                  activeOpacity={0.75}
                >
                  <View style={styles.menuRowLeft}>
                    <Ionicons
                      name={isLocked ? 'lock-closed-outline' : item.icon}
                      size={20}
                      color={isActive ? COLORS.primary : COLORS.textBody}
                    />
                    <Text style={[styles.menuRowLabel, isActive && styles.menuRowLabelActive]}>
                      {item.label}
                    </Text>
                  </View>

                  {isLocked ? (
                    <View style={[styles.menuBadge, { backgroundColor: COLORS.amberBg }]}>
                      <Text style={[styles.menuBadgeText, { color: COLORS.amber }]}>Locked</Text>
                    </View>
                  ) : item.hasAlertDot ? (
                    <View
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 5,
                        backgroundColor: '#DC2626',
                      }}
                    />
                  ) : item.badge ? (
                    <View
                      style={[
                        styles.menuBadge,
                        { backgroundColor: item.badgeBg || COLORS.primaryLight },
                      ]}
                    >
                      <Text
                        style={[
                          styles.menuBadgeText,
                          { color: item.badgeTextColor || COLORS.primary },
                        ]}
                      >
                        {item.badge}
                      </Text>
                    </View>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    flexDirection: 'row',
  },
  drawerPanel: {
    width: '80%',
    maxWidth: 320,
    backgroundColor: '#FFFFFF',
    height: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 14,
  },
  drawerHeaderCard: {
    backgroundColor: COLORS.primary,
    margin: 12,
    borderRadius: 16,
    padding: 16,
  },
  drawerHeaderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  drawerBrand: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  drawerHubName: {
    fontSize: 12,
    color: '#E0E7FF',
    fontWeight: '600',
    marginBottom: 10,
  },
  statusPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  menuScroll: {
    flex: 1,
  },
  menuScrollContent: {
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 2,
  },
  menuRowActive: {
    backgroundColor: COLORS.primaryLight,
  },
  menuRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuRowLabel: {
    fontSize: 14.5,
    fontWeight: '600',
    color: COLORS.textBody,
  },
  menuRowLabelActive: {
    color: COLORS.primary,
    fontWeight: '800',
  },
  menuBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  menuBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  drawerFooter: {
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    padding: 14,
  },
  dutyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  dutyLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textDark,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  signOutText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.rose,
  },
});
