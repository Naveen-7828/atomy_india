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
  Image,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';
import { updateDistributorSettings } from '../../services/distributorApi';
import { playOrderAlertSound } from '../../services/soundAlerts';
import { fetchCurrentGpsLocation } from '../../services/locationService';
import useKeyboardHeight from '../../hooks/useKeyboardHeight';

const COURIER_PRESETS = ['Blue Dart Express', 'Delhivery', 'DTDC'];

export default function DistributorHubSettingsScreen({
  distributor,
  avatarUri = null,
  onAvatarChanged,
  team = null,
  isSubstitute = false,
  isOnLeave = false,
  onToggleLeave,
  onSettingsSaved,
  onLogout,
  onToast,
}) {
  const distributorId = distributor?.distributorId || distributor?.id || 'hub';
  const keyboardHeight = useKeyboardHeight();
  const [localAvatar, setLocalAvatar] = useState(
    avatarUri || distributor?.profileImage || distributor?.avatarUrl || null
  );
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isEditingLogistics, setIsEditingLogistics] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [fetchingGps, setFetchingGps] = useState(false);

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
    setLocalAvatar(avatarUri || distributor?.profileImage || distributor?.avatarUrl || null);
  }, [avatarUri, distributor?.profileImage, distributor?.avatarUrl]);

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

  const handlePickAvatar = async () => {
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (perm?.status !== 'granted') {
          onToast && onToast('Please allow photo library access to set a profile picture.', 'info');
          return;
        }
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
        base64: true,
      });
      if (res.canceled || !res.assets || res.assets.length === 0) return;

      const asset = res.assets[0];
      const nextUri = asset.base64
        ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
        : asset.uri;

      if (!nextUri) return;
      setLocalAvatar(nextUri);
      await AsyncStorage.setItem(`atomy_hub_avatar_${distributorId}`, nextUri);
      onAvatarChanged && onAvatarChanged(nextUri);
      onToast && onToast('Profile picture updated!', 'success');
    } catch (err) {
      onToast && onToast(err?.message || 'Could not select image', 'error');
    }
  };

  const handleRemoveAvatar = async () => {
    setLocalAvatar(null);
    try {
      await AsyncStorage.removeItem(`atomy_hub_avatar_${distributorId}`);
    } catch {}
    onAvatarChanged && onAvatarChanged(null);
    onToast && onToast('Profile picture removed.', 'info');
  };

  const handleCancelProfileEdit = () => {
    setContactPerson(distributor?.contactPerson || '');
    setPhone(distributor?.phone || '');
    setAddress(distributor?.hubAddress || distributor?.address || '');
    setFocusedField(null);
    setIsEditingProfile(false);
  };

  const handleCancelLogisticsEdit = () => {
    setDefaultCourierPartner(distributor?.defaultCourierPartner || 'Blue Dart Express');
    setLowStockThreshold(String(distributor?.lowStockThreshold ?? 10));
    setDoorstepDeliveryEnabled(distributor?.doorstepDeliveryEnabled ?? true);
    setHubPickupEnabled(distributor?.hubPickupEnabled ?? true);
    setFocusedField(null);
    setIsEditingLogistics(false);
  };

  const handleSave = async (section = 'all') => {
    setSaving(true);
    try {
      await updateDistributorSettings(
        distributorId,
        {
          contactPerson: contactPerson.trim(),
          phone: phone.trim(),
          hubAddress: address.trim(),
          defaultCourierPartner: defaultCourierPartner.trim() || 'Blue Dart Express',
          lowStockThreshold: Math.max(1, parseInt(lowStockThreshold, 10) || 10),
          doorstepDeliveryEnabled,
          hubPickupEnabled,
          ...(localAvatar ? { profileImage: localAvatar } : {}),
        },
        distributor?.email || ''
      );
      if (section === 'profile') setIsEditingProfile(false);
      if (section === 'logistics') setIsEditingLogistics(false);
      if (section === 'all') {
        setIsEditingProfile(false);
        setIsEditingLogistics(false);
      }
      setFocusedField(null);
      onToast && onToast('Profile & Hub settings saved!', 'success');
      onSettingsSaved && onSettingsSaved();
    } catch (err) {
      onToast && onToast(err.message || 'Could not update settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTestSound = async () => {
    await playOrderAlertSound(0.95);
    onToast && onToast('Order alert sound played!', 'info');
  };

  const handleFetchGpsAddress = async () => {
    setFetchingGps(true);
    try {
      const loc = await fetchCurrentGpsLocation();
      if (loc?.formattedAddress) {
        setAddress(loc.formattedAddress);
        onToast && onToast('GPS location fetched & Hub Address filled!', 'success');
      }
    } catch (err) {
      onToast && onToast(err?.message || 'Could not fetch GPS location', 'error');
    } finally {
      setFetchingGps(false);
    }
  };

  const displayName = contactPerson || distributor?.contactPerson || distributor?.businessName || 'Partner';
  const initial = String(displayName).trim().charAt(0).toUpperCase() || 'D';
  const pin = distributor?.primaryPincode || distributor?.parentHubPincode || '—';
  const commRate = Number(distributor?.commissionRate ?? distributor?.commissionPercent ?? 7.5);
  const primaryMgr =
    team?.primaryManager?.contactPerson ||
    team?.primary?.contactPerson ||
    distributor?.parentHubName ||
    distributor?.contactPerson ||
    '—';
  const subMgr =
    team?.coManagers?.[0]?.contactPerson ||
    team?.substitute?.contactPerson ||
    distributor?.delegatedToName ||
    'Not Assigned';

  const webNoOutline = Platform.OS === 'web' ? { outlineStyle: 'none' } : null;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.scrollContent,
        Platform.OS === 'android' && keyboardHeight > 0 && { paddingBottom: keyboardHeight + 24 },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      {/* 1. Profile Hero Card with Profile Picture Upload */}
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <TouchableOpacity
            style={styles.avatarRing}
            onPress={handlePickAvatar}
            activeOpacity={0.85}
            accessibilityLabel="Change profile picture"
          >
            {localAvatar ? (
              <Image source={{ uri: localAvatar }} style={styles.avatarPhoto} resizeMode="cover" />
            ) : (
              <Text style={styles.avatarInitial}>{initial}</Text>
            )}
            <View style={styles.cameraBadge}>
              <Ionicons name="camera" size={12} color="#FFFFFF" />
            </View>
          </TouchableOpacity>

          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.heroBusiness} numberOfLines={1}>
              {distributor?.businessName || 'Atomy Regional Hub'}
            </Text>
            <Text style={styles.heroManager} numberOfLines={1}>
              {displayName} • {distributorId}
            </Text>
            {distributor?.email ? (
              <Text style={styles.heroEmail} numberOfLines={1}>
                {distributor.email}
              </Text>
            ) : null}
            <View style={styles.photoActionRow}>
              <TouchableOpacity style={styles.photoActionBtn} onPress={handlePickAvatar}>
                <Ionicons name="image-outline" size={12} color="#DBEAFE" />
                <Text style={styles.photoActionText}>
                  {localAvatar ? 'Change Photo' : 'Set Profile Photo'}
                </Text>
              </TouchableOpacity>
              {localAvatar ? (
                <TouchableOpacity style={styles.photoRemoveBtn} onPress={handleRemoveAvatar}>
                  <Text style={styles.photoRemoveText}>Remove</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        </View>

        <View style={styles.heroPillsRow}>
          <View style={styles.heroRolePill}>
            <Ionicons name="shield-checkmark" size={13} color="#93C5FD" />
            <Text style={styles.heroRoleText}>
              {isSubstitute ? 'Substitute Backup' : 'Primary Hub Partner'}
            </Text>
          </View>
          <View style={[styles.heroDutyPill, isOnLeave ? styles.heroDutyLeave : styles.heroDutyActive]}>
            <View style={[styles.dutyDot, { backgroundColor: isOnLeave ? '#F59E0B' : '#10B981' }]} />
            <Text style={[styles.heroDutyText, { color: isOnLeave ? '#FEF3C7' : '#D1FAE5' }]}>
              {isOnLeave ? 'On Leave' : 'Active Duty'}
            </Text>
          </View>
        </View>

        <View style={styles.heroMetricsBar}>
          <View style={styles.heroMetricItem}>
            <Text style={styles.heroMetricVal}>{commRate}%</Text>
            <Text style={styles.heroMetricLbl}>Hub Margin</Text>
          </View>
          <View style={styles.heroMetricDivider} />
          <View style={styles.heroMetricItem}>
            <Text style={styles.heroMetricVal}>{pin}</Text>
            <Text style={styles.heroMetricLbl}>Territory PIN</Text>
          </View>
          <View style={styles.heroMetricDivider} />
          <View style={styles.heroMetricItem}>
            <Text style={styles.heroMetricVal}>
              {doorstepDeliveryEnabled && hubPickupEnabled
                ? 'Both'
                : doorstepDeliveryEnabled
                ? 'Courier'
                : hubPickupEnabled
                ? 'Pickup'
                : 'Paused'}
            </Text>
            <Text style={styles.heroMetricLbl}>Fulfillment</Text>
          </View>
        </View>
      </View>

      {/* 2. Duty & Team Delegation */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <View style={[styles.sectionIconBox, { backgroundColor: '#EEF2FF' }]}>
            <Ionicons name="people-outline" size={17} color={COLORS.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Duty &amp; Team Delegation</Text>
            <Text style={styles.sectionSub}>Manage primary coverage and substitute handover</Text>
          </View>
        </View>

        <View style={styles.infoRow}>
          <View style={styles.infoLeft}>
            <Ionicons name="person-circle-outline" size={18} color={COLORS.primary} />
            <Text style={styles.infoLabel}>Primary Manager</Text>
          </View>
          <Text style={styles.infoVal}>{primaryMgr}</Text>
        </View>

        <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
          <View style={styles.infoLeft}>
            <Ionicons name="swap-horizontal-outline" size={18} color={COLORS.emeraldDark} />
            <Text style={styles.infoLabel}>Substitute Backup</Text>
          </View>
          <Text style={styles.infoVal}>{subMgr}</Text>
        </View>

        {!isSubstitute && (
          <TouchableOpacity
            style={[styles.dutyActionBtn, isOnLeave && styles.dutyActionBtnResume]}
            onPress={() => onToggleLeave && onToggleLeave(!isOnLeave)}
            activeOpacity={0.82}
          >
            <Ionicons
              name={isOnLeave ? 'radio-button-on' : 'calendar-outline'}
              size={17}
              color={isOnLeave ? '#FFFFFF' : '#92400E'}
            />
            <Text style={[styles.dutyActionText, isOnLeave && { color: '#FFFFFF' }]}>
              {isOnLeave ? 'Resume Active Duty Now' : 'Go On Leave (Delegate to Substitute)'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* 3. Hub Contact & Address (Locked until Edit clicked) */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <View style={[styles.sectionIconBox, { backgroundColor: '#ECFDF5' }]}>
            <Ionicons name="business-outline" size={17} color={COLORS.emeraldDark} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Hub Contact &amp; Address</Text>
            <Text style={styles.sectionSub}>Shown on customer invoices and pickup slips</Text>
          </View>
          {!isEditingProfile ? (
            <TouchableOpacity
              style={styles.editPillBtn}
              onPress={() => setIsEditingProfile(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="create-outline" size={14} color={COLORS.primary} />
              <Text style={styles.editPillText}>Edit</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {!isEditingProfile ? (
          <View style={styles.readOnlyBlock}>
            <View style={styles.readOnlyRow}>
              <Ionicons name="person-outline" size={16} color={COLORS.textMuted} />
              <View style={styles.readOnlyTextCol}>
                <Text style={styles.readOnlyLbl}>Manager Name</Text>
                <Text style={styles.readOnlyVal}>{contactPerson || '—'}</Text>
              </View>
            </View>
            <View style={styles.readOnlyRow}>
              <Ionicons name="call-outline" size={16} color={COLORS.textMuted} />
              <View style={styles.readOnlyTextCol}>
                <Text style={styles.readOnlyLbl}>Phone Number</Text>
                <Text style={styles.readOnlyVal}>{phone || '—'}</Text>
              </View>
            </View>
            <View style={[styles.readOnlyRow, { borderBottomWidth: 0, paddingBottom: 2 }]}>
              <Ionicons name="location-outline" size={16} color={COLORS.textMuted} />
              <View style={styles.readOnlyTextCol}>
                <Text style={styles.readOnlyLbl}>Hub Address</Text>
                <Text style={styles.readOnlyVal}>{address || '—'}</Text>
              </View>
            </View>
          </View>
        ) : (
          <View>
            <Text style={styles.fieldLabel}>Manager Name</Text>
            <View style={[styles.inputBox, focusedField === 'name' && styles.inputBoxFocused]}>
              <Ionicons name="person-outline" size={16} color={COLORS.textMuted} />
              <TextInput
                style={[styles.inputField, webNoOutline]}
                value={contactPerson}
                onChangeText={setContactPerson}
                onFocus={() => setFocusedField('name')}
                onBlur={() => setFocusedField(null)}
                placeholder="Full Name"
                placeholderTextColor={COLORS.textLight}
              />
            </View>

            <Text style={styles.fieldLabel}>Phone Number</Text>
            <View style={[styles.inputBox, focusedField === 'phone' && styles.inputBoxFocused]}>
              <Ionicons name="call-outline" size={16} color={COLORS.textMuted} />
              <TextInput
                style={[styles.inputField, webNoOutline]}
                value={phone}
                onChangeText={setPhone}
                onFocus={() => setFocusedField('phone')}
                onBlur={() => setFocusedField(null)}
                keyboardType="phone-pad"
                placeholder="+91 98765 43210"
                placeholderTextColor={COLORS.textLight}
              />
            </View>

            <View style={styles.fieldLabelRow}>
              <Text style={styles.fieldLabel}>Hub Address</Text>
              <TouchableOpacity
                style={styles.gpsBtn}
                onPress={handleFetchGpsAddress}
                disabled={fetchingGps}
                activeOpacity={0.8}
              >
                {fetchingGps ? (
                  <ActivityIndicator size="small" color={COLORS.primary} />
                ) : (
                  <Ionicons name="locate-outline" size={14} color={COLORS.primary} />
                )}
                <Text style={styles.gpsBtnText}>{fetchingGps ? 'Fetching GPS...' : 'Use GPS'}</Text>
              </TouchableOpacity>
            </View>
            <View
              style={[
                styles.inputBox,
                styles.inputBoxMultiline,
                focusedField === 'address' && styles.inputBoxFocused,
              ]}
            >
              <Ionicons name="location-outline" size={16} color={COLORS.textMuted} style={{ marginTop: 2 }} />
              <TextInput
                style={[styles.inputField, styles.inputFieldMultiline, webNoOutline]}
                value={address}
                onChangeText={setAddress}
                onFocus={() => setFocusedField('address')}
                onBlur={() => setFocusedField(null)}
                multiline
                placeholder="Street, Area, City, PIN"
                placeholderTextColor={COLORS.textLight}
              />
            </View>

            <View style={styles.editActionsRow}>
              <TouchableOpacity
                style={styles.cancelBtn}
                disabled={saving}
                onPress={handleCancelProfileEdit}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtnInline, saving && { opacity: 0.7 }]}
                disabled={saving}
                onPress={() => handleSave('profile')}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle-outline" size={17} color="#FFFFFF" />
                    <Text style={styles.saveBtnText}>Save Profile</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      {/* 4. Logistics & Alerts (Edit lock for Courier & Stock Threshold) */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <View style={[styles.sectionIconBox, { backgroundColor: '#FEF3C7' }]}>
            <Ionicons name="options-outline" size={17} color="#B45309" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Logistics &amp; Alerts</Text>
            <Text style={styles.sectionSub}>Courier defaults, stock thresholds &amp; sound alerts</Text>
          </View>
          {!isEditingLogistics ? (
            <TouchableOpacity
              style={styles.editPillBtn}
              onPress={() => setIsEditingLogistics(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="create-outline" size={14} color={COLORS.primary} />
              <Text style={styles.editPillText}>Edit</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {!isEditingLogistics ? (
          <View style={styles.readOnlyBlock}>
            <View style={styles.readOnlyRow}>
              <Ionicons name="car-outline" size={16} color={COLORS.textMuted} />
              <View style={styles.readOnlyTextCol}>
                <Text style={styles.readOnlyLbl}>Default Courier Partner</Text>
                <Text style={styles.readOnlyVal}>{defaultCourierPartner || 'Blue Dart Express'}</Text>
              </View>
            </View>
            <View style={styles.readOnlyRow}>
              <Ionicons name="alert-circle-outline" size={16} color={COLORS.textMuted} />
              <View style={styles.readOnlyTextCol}>
                <Text style={styles.readOnlyLbl}>Low Stock Alert Threshold</Text>
                <Text style={styles.readOnlyVal}>{lowStockThreshold || '10'} units</Text>
              </View>
            </View>
            <View style={styles.readOnlyRow}>
              <Ionicons name="home-outline" size={16} color={COLORS.textMuted} />
              <View style={styles.readOnlyTextCol}>
                <Text style={styles.readOnlyLbl}>Doorstep Home Delivery</Text>
                <Text style={[styles.readOnlyVal, { color: doorstepDeliveryEnabled ? COLORS.emeraldDark : COLORS.rose }]}>
                  {doorstepDeliveryEnabled ? 'Enabled' : 'Disabled'}
                </Text>
              </View>
            </View>
            <View style={[styles.readOnlyRow, { borderBottomWidth: 0 }]}>
              <Ionicons name="storefront-outline" size={16} color={COLORS.textMuted} />
              <View style={styles.readOnlyTextCol}>
                <Text style={styles.readOnlyLbl}>Direct Hub Self-Pickup</Text>
                <Text style={[styles.readOnlyVal, { color: hubPickupEnabled ? COLORS.emeraldDark : COLORS.rose }]}>
                  {hubPickupEnabled ? 'Enabled' : 'Disabled'}
                </Text>
              </View>
            </View>
          </View>
        ) : (
          <View>
            <Text style={styles.fieldLabel}>Default Courier Partner</Text>
            <View style={styles.presetRow}>
              {COURIER_PRESETS.map((preset) => {
                const active = defaultCourierPartner.trim().toLowerCase() === preset.toLowerCase();
                return (
                  <TouchableOpacity
                    key={preset}
                    style={[styles.presetChip, active && styles.presetChipActive]}
                    onPress={() => setDefaultCourierPartner(preset)}
                  >
                    <Text style={[styles.presetChipText, active && { color: '#FFFFFF' }]}>{preset}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={[styles.inputBox, focusedField === 'courier' && styles.inputBoxFocused]}>
              <Ionicons name="car-outline" size={16} color={COLORS.textMuted} />
              <TextInput
                style={[styles.inputField, webNoOutline]}
                value={defaultCourierPartner}
                onChangeText={setDefaultCourierPartner}
                onFocus={() => setFocusedField('courier')}
                onBlur={() => setFocusedField(null)}
                placeholder="Blue Dart Express"
                placeholderTextColor={COLORS.textLight}
              />
            </View>

            <Text style={styles.fieldLabel}>Low Stock Alert Threshold</Text>
            <View style={[styles.inputBox, focusedField === 'threshold' && styles.inputBoxFocused]}>
              <Ionicons name="alert-circle-outline" size={16} color={COLORS.textMuted} />
              <TextInput
                style={[styles.inputField, webNoOutline]}
                value={lowStockThreshold}
                onChangeText={setLowStockThreshold}
                onFocus={() => setFocusedField('threshold')}
                onBlur={() => setFocusedField(null)}
                keyboardType="number-pad"
                placeholder="10"
                placeholderTextColor={COLORS.textLight}
              />
              <Text style={styles.unitTag}>units</Text>
            </View>

            <View style={styles.toggleRow}>
              <View style={styles.toggleTextCol}>
                <Text style={styles.toggleTitle}>Doorstep Home Delivery</Text>
                <Text style={styles.toggleSub}>Accept courier orders in PIN {pin}</Text>
              </View>
              <Switch
                value={doorstepDeliveryEnabled}
                onValueChange={setDoorstepDeliveryEnabled}
                trackColor={{ false: '#CBD5E1', true: '#93C5FD' }}
                thumbColor={doorstepDeliveryEnabled ? COLORS.primary : '#F8FAFC'}
              />
            </View>

            <View style={styles.toggleRow}>
              <View style={styles.toggleTextCol}>
                <Text style={styles.toggleTitle}>Direct Hub Self-Pickup</Text>
                <Text style={styles.toggleSub}>Allow OTP counter collection at hub</Text>
              </View>
              <Switch
                value={hubPickupEnabled}
                onValueChange={setHubPickupEnabled}
                trackColor={{ false: '#CBD5E1', true: '#A7F3D0' }}
                thumbColor={hubPickupEnabled ? COLORS.emeraldDark : '#F8FAFC'}
              />
            </View>

            <View style={styles.editActionsRow}>
              <TouchableOpacity
                style={styles.cancelBtn}
                disabled={saving}
                onPress={handleCancelLogisticsEdit}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtnInline, saving && { opacity: 0.7 }]}
                disabled={saving}
                onPress={() => handleSave('logistics')}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle-outline" size={17} color="#FFFFFF" />
                    <Text style={styles.saveBtnText}>Save Logistics</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        <TouchableOpacity style={styles.testSoundRow} onPress={handleTestSound} activeOpacity={0.75}>
          <View style={styles.toggleTextCol}>
            <Text style={styles.toggleTitle}>New Order Alert Chime</Text>
            <Text style={styles.toggleSub}>Tap to test order sound &amp; vibration</Text>
          </View>
          <View style={styles.testPill}>
            <Ionicons name="volume-high-outline" size={15} color={COLORS.primary} />
            <Text style={styles.testPillText}>Test Sound</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* 5. Sign Out & Version */}
      <TouchableOpacity style={styles.logoutBtn} onPress={onLogout} activeOpacity={0.8}>
        <Ionicons name="log-out-outline" size={18} color={COLORS.rose} />
        <Text style={styles.logoutText}>Sign Out of Partner App</Text>
      </TouchableOpacity>

      <Text style={styles.footerVersion}>
        Forge India Connect Partner • v1.0.0
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { padding: 14, paddingBottom: 108 },
  heroCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 4,
  },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatarRing: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    position: 'relative',
  },
  avatarPhoto: {
    width: '100%',
    height: '100%',
    borderRadius: 31,
  },
  avatarInitial: { fontSize: 23, fontWeight: '900', color: COLORS.primary },
  cameraBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBusiness: { fontSize: 17, fontWeight: '900', color: '#FFFFFF' },
  heroManager: { fontSize: 12.5, fontWeight: '700', color: '#C7D2FE', marginTop: 2 },
  heroEmail: { fontSize: 11.5, color: '#93C5FD', marginTop: 1 },
  photoActionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 7 },
  photoActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 14,
  },
  photoActionText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  photoRemoveBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 14,
    backgroundColor: 'rgba(239,68,68,0.22)',
  },
  photoRemoveText: { fontSize: 11, fontWeight: '700', color: '#FECACA' },

  heroPillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  heroRolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  heroRoleText: { fontSize: 11.5, fontWeight: '700', color: '#FFFFFF' },
  heroDutyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  heroDutyActive: { backgroundColor: 'rgba(16, 185, 129, 0.22)' },
  heroDutyLeave: { backgroundColor: 'rgba(245, 158, 11, 0.25)' },
  dutyDot: { width: 7, height: 7, borderRadius: 4 },
  heroDutyText: { fontSize: 11.5, fontWeight: '800' },
  heroMetricsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    paddingVertical: 10,
    marginTop: 14,
  },
  heroMetricItem: { flex: 1, alignItems: 'center' },
  heroMetricVal: { fontSize: 14.5, fontWeight: '900', color: '#FFFFFF' },
  heroMetricLbl: { fontSize: 10.5, fontWeight: '600', color: '#C7D2FE', marginTop: 2 },
  heroMetricDivider: { width: 1, height: 26, backgroundColor: 'rgba(255,255,255,0.2)' },

  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  sectionIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textDark },
  sectionSub: { fontSize: 11.5, color: COLORS.textMuted, marginTop: 1 },
  editPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 18,
  },
  editPillText: { fontSize: 12, fontWeight: '800', color: COLORS.primary },

  readOnlyBlock: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  readOnlyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  readOnlyTextCol: { flex: 1, minWidth: 0 },
  readOnlyLbl: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted },
  readOnlyVal: { fontSize: 13.5, fontWeight: '700', color: COLORS.textDark, marginTop: 2 },

  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  infoLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoLabel: { fontSize: 13, fontWeight: '600', color: COLORS.textMuted },
  infoVal: { fontSize: 13.5, fontWeight: '800', color: COLORS.textDark },
  dutyActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
    backgroundColor: COLORS.amberBg,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    borderRadius: 11,
    paddingVertical: 11,
  },
  dutyActionBtnResume: {
    backgroundColor: COLORS.emeraldDark,
    borderColor: COLORS.emeraldDark,
  },
  dutyActionText: { fontSize: 13, fontWeight: '800', color: '#92400E' },

  fieldLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textBody, marginBottom: 6 },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
  },
  gpsBtnText: { fontSize: 11.5, fontWeight: '800', color: COLORS.primary },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 12,
    backgroundColor: COLORS.background,
    overflow: 'hidden',
  },
  inputBoxFocused: {
    borderColor: COLORS.primary,
    borderWidth: 1.5,
    backgroundColor: '#FFFFFF',
  },
  inputBoxMultiline: {
    height: 80,
    alignItems: 'flex-start',
    paddingVertical: 10,
  },
  inputField: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    fontSize: 13.5,
    color: COLORS.textDark,
    fontWeight: '600',
    paddingVertical: 0,
  },
  inputFieldMultiline: {
    textAlignVertical: 'top',
    height: '100%',
  },
  unitTag: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted },

  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  presetChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: COLORS.borderLight,
  },
  presetChipActive: { backgroundColor: COLORS.primary },
  presetChipText: { fontSize: 11.5, fontWeight: '700', color: COLORS.textBody },

  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  toggleTextCol: { flex: 1, paddingRight: 10 },
  toggleTitle: { fontSize: 13.5, fontWeight: '700', color: COLORS.textDark },
  toggleSub: { fontSize: 11.5, color: COLORS.textMuted, marginTop: 1 },

  editActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: { fontSize: 13.5, fontWeight: '700', color: COLORS.textBody },
  saveBtnInline: {
    flex: 1.6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    height: 44,
    borderRadius: 11,
  },
  saveBtnText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },

  testSoundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  testPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 18,
  },
  testPillText: { fontSize: 12, fontWeight: '800', color: COLORS.primary },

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
    marginTop: 2,
  },
  logoutText: { fontSize: 14, fontWeight: '800', color: COLORS.rose },
  footerVersion: {
    textAlign: 'center',
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 14,
    fontWeight: '600',
  },
});
