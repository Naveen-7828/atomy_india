import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';

const BLOCKED_PAGES = [
  'Overview & Metrics',
  'Inventory & Stock Management',
  'Customer Orders & Logistics Dispatches',
  'Customer Directory & Contact Details',
  'Customer Support Escalations',
  'Membership Accounts & Tier Approvals',
  'Finance & Remittance Settlements',
];

export default function StandbyLockoutScreen({
  distributor = {},
  team = null,
  refreshing = false,
  onRefresh,
  onOpenSettings,
}) {
  const primaryManager = team?.primaryManager || {};
  const primaryName =
    primaryManager.contactPerson ||
    distributor.primaryManagerName ||
    'Primary Hub Manager';
  const primaryEmail = primaryManager.email || '';
  const hubName =
    distributor.parentHubName ||
    distributor.businessName ||
    'Regional Logistics Hub';
  const pin = distributor.primaryPincode || distributor.parentHubPincode || '—';

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          colors={[COLORS.primary]}
          tintColor={COLORS.primary}
        />
      }
    >
      <View style={styles.card}>
        <View style={styles.shieldCircle}>
          <Ionicons name="shield-checkmark" size={34} color="#D97706" />
        </View>

        <View style={styles.statusPill}>
          <Ionicons name="lock-closed" size={13} color="#92400E" />
          <Text style={styles.statusPillText}>
            Standby Relief Mode Active — All Operations Locked
          </Text>
        </View>

        <Text style={styles.title}>Primary Distributor is Currently Active</Text>

        <Text style={styles.desc}>
          Primary Distributor <Text style={styles.descBold}>{primaryName}</Text> is
          currently on active duty managing this hub. As the Temporary Substitute /
          Co-Manager, all hub operational pages are locked while the Primary
          Distributor is active.
        </Text>

        {/* Hub & Role Summary */}
        <View style={styles.summaryBox}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Regional Hub Franchise</Text>
            <View style={styles.summaryValRow}>
              <Ionicons name="business" size={14} color={COLORS.primary} />
              <Text style={styles.summaryValue}>{hubName}</Text>
            </View>
            <Text style={styles.summarySub}>Territory PIN: {pin}</Text>
          </View>

          <View style={styles.summaryDivider} />

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Primary Manager on Duty</Text>
            <View style={styles.summaryValRow}>
              <View style={styles.greenDot} />
              <Text style={[styles.summaryValue, { color: '#15803D' }]}>
                {primaryName} (Active)
              </Text>
            </View>
            {primaryEmail ? (
              <Text style={styles.summarySub}>{primaryEmail}</Text>
            ) : null}
          </View>

          <View style={styles.summaryDivider} />

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Your Account & Status</Text>
            <View style={styles.summaryValRow}>
              <Ionicons name="time-outline" size={14} color="#B45309" />
              <Text style={[styles.summaryValue, { color: '#B45309' }]}>
                {distributor.contactPerson || 'Substitute Partner'} (Standby)
              </Text>
            </View>
            <Text style={styles.summarySub}>
              Account ID: {distributor.distributorId || '—'}
            </Text>
          </View>
        </View>

        {/* Blocked Pages List */}
        <View style={styles.blockedBox}>
          <Text style={styles.blockedHeading}>
            Hub Operational Pages Blocked in Standby Mode:
          </Text>
          <View style={styles.blockedList}>
            {BLOCKED_PAGES.map((pageLabel) => (
              <View key={pageLabel} style={styles.blockedChip}>
                <Ionicons name="lock-closed" size={12} color="#D97706" />
                <Text style={styles.blockedChipText}>{pageLabel}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Actions */}
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={onOpenSettings}
          activeOpacity={0.85}
        >
          <Ionicons name="person-circle-outline" size={18} color="#FFFFFF" />
          <Text style={styles.primaryBtnText}>Manage My Profile Settings</Text>
          <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryBtn}
          onPress={onRefresh}
          activeOpacity={0.8}
        >
          <Ionicons name="refresh" size={16} color={COLORS.primary} />
          <Text style={styles.secondaryBtnText}>Refresh Live Status</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 16,
    paddingBottom: 96,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  shieldCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 14,
  },
  statusPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#92400E',
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.textDark,
    textAlign: 'center',
    marginBottom: 8,
  },
  desc: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textBody,
    textAlign: 'center',
    marginBottom: 16,
  },
  descBold: {
    fontWeight: '800',
    color: COLORS.textDark,
  },
  summaryBox: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    marginBottom: 14,
  },
  summaryRow: {
    paddingVertical: 4,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 8,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 3,
  },
  summaryValRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  summaryValue: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.textDark,
    flexShrink: 1,
  },
  summarySub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  greenDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#16A34A',
  },
  blockedBox: {
    width: '100%',
    backgroundColor: '#FFFBEB',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 12,
    marginBottom: 18,
  },
  blockedHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400E',
    marginBottom: 8,
  },
  blockedList: {
    gap: 6,
  },
  blockedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  blockedChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#78350F',
    flexShrink: 1,
  },
  primaryBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 10,
    marginBottom: 10,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  secondaryBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  secondaryBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
