import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';
import { updateDistributorSettings } from '../../services/distributorApi';

export default function DistributorHubSettingsScreen({
  distributor,
  team = null,
  isSubstitute = false,
  isOnLeave = false,
  onToggleLeave,
  onSettingsSaved,
  onLogout,
  onToast,
}) {
  const [contactPerson, setContactPerson] = useState(distributor?.contactPerson || '');
  const [phone, setPhone] = useState(distributor?.phone || '');
  const [address, setAddress] = useState(distributor?.hubAddress || distributor?.address || '');
  const [defaultCourierPartner, setDefaultCourierPartner] = useState(
    distributor?.defaultCourierPartner || 'Blue Dart Express'
  );
  const [lowStockThreshold, setLowStockThreshold] = useState(
    String(distributor?.lowStockThreshold ?? 10)
  );
  const [doorstepDeliveryEnabled, setDoorstepDeliveryEnabled] = useState(
    distributor?.doorstepDeliveryEnabled ?? true
  );
  const [hubPickupEnabled, setHubPickupEnabled] = useState(
    distributor?.hubPickupEnabled ?? true
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setContactPerson(distributor?.contactPerson || '');
    setPhone(distributor?.phone || '');
    setAddress(distributor?.hubAddress || distributor?.address || '');
    setDefaultCourierPartner(distributor?.defaultCourierPartner || 'Blue Dart Express');
    setLowStockThreshold(String(distributor?.lowStockThreshold ?? 10));
    setDoorstepDeliveryEnabled(distributor?.doorstepDeliveryEnabled ?? true);
    setHubPickupEnabled(distributor?.hubPickupEnabled ?? true);
  }, [
    distributor?.contactPerson,
    distributor?.phone,
    distributor?.hubAddress,
    distributor?.defaultCourierPartner,
    distributor?.lowStockThreshold,
    distributor?.doorstepDeliveryEnabled,
    distributor?.hubPickupEnabled,
  ]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateDistributorSettings(
        distributor?.distributorId || distributor?.id,
        {
          contactPerson: contactPerson.trim(),
          phone: phone.trim(),
          hubAddress: address.trim(),
          defaultCourierPartner: defaultCourierPartner.trim() || 'Blue Dart Express',
          lowStockThreshold: Math.max(1, parseInt(lowStockThreshold, 10) || 10),
          doorstepDeliveryEnabled,
          hubPickupEnabled,
        },
        distributor?.email || ''
      );
      onToast && onToast('Hub settings saved to backend!', 'success');
      onSettingsSaved && onSettingsSaved();
    } catch (err) {
      onToast && onToast(err.message || 'Could not update settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
      {/* Hub Identity Card */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{distributor?.businessName || 'Atomy Regional Hub'}</Text>
        <Text style={styles.cardSub}>
          ID: {distributor?.distributorId || distributor?.id} • PIN {distributor?.primaryPincode || '—'}
        </Text>
        <View style={styles.roleBadge}>
          <Ionicons name="shield-checkmark" size={14} color={COLORS.primary} />
          <Text style={styles.roleBadgeText}>
            {isSubstitute ? 'Substitute (Backup) Partner' : 'Primary Regional Hub Manager'}
          </Text>
        </View>
      </View>

      {/* Team & Delegation Card */}
      <View style={styles.card}>
        <Text style={styles.sectionHeading}>Hub Team &amp; Delegation</Text>
        <View style={styles.teamRow}>
          <Text style={styles.teamRole}>Primary Manager</Text>
          <Text style={styles.teamName}>
            {team?.primaryManager?.contactPerson || team?.primary?.contactPerson || distributor?.parentHubName || distributor?.contactPerson || '—'}
          </Text>
        </View>
        <View style={styles.teamRow}>
          <Text style={styles.teamRole}>Substitute Backup</Text>
          <Text style={styles.teamName}>
            {team?.coManagers?.[0]?.contactPerson || team?.substitute?.contactPerson || distributor?.delegatedToName || 'Not Assigned'}
          </Text>
        </View>

        {!isSubstitute && (
          <TouchableOpacity
            style={[styles.dutyBtn, isOnLeave && { backgroundColor: COLORS.primary }]}
            onPress={() => onToggleLeave && onToggleLeave(!isOnLeave)}
          >
            <Text style={[styles.dutyBtnText, isOnLeave && { color: '#FFFFFF' }]}>
              {isOnLeave ? 'Resume Active Duty' : 'Switch to On Leave (Delegate to Substitute)'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Editable Logistics Profile */}
      <View style={styles.card}>
        <Text style={styles.sectionHeading}>Hub Contact &amp; Address</Text>
        <Text style={styles.label}>Manager Name</Text>
        <TextInput style={styles.input} value={contactPerson} onChangeText={setContactPerson} />

        <Text style={styles.label}>Phone Number</Text>
        <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />

        <Text style={styles.label}>Hub Address</Text>
        <TextInput
          style={[styles.input, { height: 74, textAlignVertical: 'top', paddingTop: 10 }]}
          value={address}
          onChangeText={setAddress}
          multiline
        />

        <Text style={styles.label}>Default Courier Partner</Text>
        <TextInput
          style={styles.input}
          value={defaultCourierPartner}
          onChangeText={setDefaultCourierPartner}
          placeholder="Blue Dart Express"
        />

        <Text style={styles.label}>Default Low Stock Alert Threshold</Text>
        <TextInput
          style={styles.input}
          value={lowStockThreshold}
          onChangeText={setLowStockThreshold}
          keyboardType="number-pad"
        />

        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Doorstep Courier Delivery Enabled</Text>
          <Switch
            value={doorstepDeliveryEnabled}
            onValueChange={setDoorstepDeliveryEnabled}
            trackColor={{ true: COLORS.primary }}
          />
        </View>
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Direct Hub Self-Pickup Enabled</Text>
          <Switch
            value={hubPickupEnabled}
            onValueChange={setHubPickupEnabled}
            trackColor={{ true: COLORS.emerald }}
          />
        </View>

        <TouchableOpacity
          style={[styles.saveBtn, saving && { opacity: 0.7 }]}
          disabled={saving}
          onPress={handleSave}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.saveBtnText}>Save Hub Settings</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Sign Out */}
      <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
        <Ionicons name="log-out-outline" size={18} color={COLORS.rose} />
        <Text style={styles.logoutText}>Sign Out of Partner App</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { padding: 14, paddingBottom: 105 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  cardTitle: { fontSize: 17, fontWeight: '900', color: COLORS.textDark },
  cardSub: { fontSize: 12.5, color: COLORS.textMuted, marginTop: 3 },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    marginTop: 10,
  },
  roleBadgeText: { fontSize: 12, fontWeight: '800', color: COLORS.primary },
  sectionHeading: { fontSize: 15, fontWeight: '800', color: COLORS.textDark, marginBottom: 12 },
  teamRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  switchLabel: { fontSize: 13, fontWeight: '600', color: COLORS.textDark, flex: 1, paddingRight: 10 },
  teamRole: { fontSize: 12.5, color: COLORS.textMuted, fontWeight: '600' },
  teamName: { fontSize: 13, color: COLORS.textDark, fontWeight: '800' },
  dutyBtn: {
    marginTop: 12,
    backgroundColor: COLORS.amberBg,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  dutyBtnText: { fontSize: 12.5, fontWeight: '800', color: COLORS.amber },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textBody, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
    fontSize: 13.5,
    color: COLORS.textDark,
    marginBottom: 12,
    backgroundColor: COLORS.background,
  },
  saveBtn: {
    backgroundColor: COLORS.primary,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.roseBg,
    borderWidth: 1,
    borderColor: COLORS.roseBorder,
    borderRadius: 12,
    paddingVertical: 13,
    marginTop: 4,
  },
  logoutText: { fontSize: 14, fontWeight: '800', color: COLORS.rose },
});
