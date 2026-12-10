import React from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';

const LOGO_IMG = require('../../../assets/logo.png');

export default function DistributorHeader({
  distributor,
  avatarUri = null,
  unreadNotifications = 0,
  onNotificationsPress,
  onAvatarPress,
}) {
  const pin = distributor?.primaryPincode || distributor?.parentHubPincode || 'Territory';
  const name = distributor?.contactPerson || distributor?.businessName || 'Partner';
  const initial = String(name).trim().charAt(0).toUpperCase() || 'D';
  const isSub = String(distributor?.distributorRole || '').toUpperCase() === 'SUB_DISTRIBUTOR';
  const resolvedAvatar = avatarUri || distributor?.profileImage || distributor?.avatarUrl || null;

  return (
    <View style={styles.headerContainer}>
      <View style={styles.headerRow}>
        <View style={styles.brandGroup}>
          <View style={styles.logoCircle}>
            <Image source={LOGO_IMG} style={styles.logoImg} resizeMode="contain" />
          </View>
          <View style={styles.brandTextCol}>
            <Text style={styles.brandTitle} numberOfLines={1}>
              FORGE <Text style={styles.brandGold}>INDIA</Text> CONNECT
            </Text>
            <Text style={styles.brandSub} numberOfLines={1}>
              {isSub ? 'SUBSTITUTE PARTNER' : 'REGIONAL HUB PARTNER'} • PIN {pin}
            </Text>
          </View>
        </View>

        <View style={styles.rightActions}>
          <TouchableOpacity
            style={styles.bellBtn}
            onPress={onNotificationsPress}
            activeOpacity={0.75}
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={26} color="#FFFFFF" />
            {unreadNotifications > 0 && (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.avatarCircle}
            onPress={onAvatarPress}
            activeOpacity={0.8}
            accessibilityLabel="Hub Settings"
          >
            {resolvedAvatar ? (
              <Image source={{ uri: resolvedAvatar }} style={styles.avatarImg} resizeMode="cover" />
            ) : (
              <Text style={styles.avatarText}>{initial}</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    backgroundColor: COLORS.primary,
    paddingTop: Platform.OS === 'ios' ? 14 : 16,
    paddingBottom: 16,
    paddingHorizontal: 14,
    minHeight: 74,
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 6,
    zIndex: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  menuBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  brandGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  logoCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
    flexShrink: 0,
  },
  logoImg: {
    width: '100%',
    height: '100%',
  },
  brandTextCol: {
    flex: 1,
    minWidth: 0,
  },
  brandTitle: {
    fontSize: 16.5,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  brandGold: {
    color: '#FBBF24',
  },
  brandSub: {
    fontSize: 11,
    fontWeight: '700',
    color: '#C7D2FE',
    letterSpacing: 0.4,
    marginTop: 1,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  bellBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
  },
  bellBadgeText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.primary,
  },
});
