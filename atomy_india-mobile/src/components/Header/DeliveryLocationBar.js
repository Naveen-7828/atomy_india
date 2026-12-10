import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Modal,
  TextInput,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Keyboard,
  Dimensions,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';
import locationService, {
  getShortLocationLabel,
  detectCustomerLiveLocation,
  applyDetectedLocation,
  lookupPostalPincode,
  lookupLocationByName,
  addLocationListener,
} from '../../services/locationService';
import storageService from '../../services/storageService';
import { fetchHubDetails } from '../../services/api';

export default function DeliveryLocationBar({ onLocationChange }) {
  const [pincode, setPincode] = useState(() => storageService.getDeliveryPincode() || '');
  const [city, setCity] = useState(() => storageService.getDeliveryCity() || '');
  const [hubDetails, setHubDetails] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [inputPin, setInputPin] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const modalScrollRef = useRef(null);
  const pinSectionYRef = useRef(0);

  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      const h = e?.endCoordinates?.height || 0;
      setKeyboardHeight(h);
      setTimeout(() => {
        modalScrollRef.current?.scrollTo({
          y: Math.max(0, pinSectionYRef.current - 12),
          animated: true,
        });
      }, 60);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Sync state on mount and listen to broadcasted location changes
  useEffect(() => {
    let initialPin = storageService.getDeliveryPincode() || '';
    let initialCity = storageService.getDeliveryCity() || '';

    if (initialCity && /\(\d{6}\)\s*$/.test(initialCity)) {
      initialCity = initialCity.replace(/\s*\(\d{6}\)\s*$/g, '').trim() || 'Local Area';
    }

    setPincode(initialPin);
    setCity(initialCity);

    // Initial hub lookup only if customer has a pincode
    if (initialPin) {
      fetchHubDetails(initialPin).then((hub) => {
        setHubDetails(hub || { found: false, pincode: initialPin });
      });
    }

    // Auto-detect live GPS location on initial mount in background
    detectCustomerLiveLocation({ force: false }).then((loc) => {
      if (loc && loc.pincode) {
        setPincode(loc.pincode);
        setCity(loc.city || 'Local Area');
        fetchHubDetails(loc.pincode).then((hub) => {
          setHubDetails(hub || { found: false, pincode: loc.pincode });
        });
      }
    });

    const unsubscribe = addLocationListener((data) => {
      if (data?.pincode) {
        setPincode(data.pincode);
        setCity(data.city || 'Local Area');
        setHubDetails(data.hubDetails || { found: false, pincode: data.pincode });
        if (onLocationChange) onLocationChange(data);
      }
    });

    return () => unsubscribe();
  }, []);

  // Detect Live GPS Location
  const handleDetectLiveLocation = async () => {
    setIsDetecting(true);
    setLookupError('');
    setStatusMessage('Acquiring live GPS location...');

    try {
      const loc = await detectCustomerLiveLocation({ force: true });
      if (loc && loc.pincode) {
        setPincode(loc.pincode);
        setCity(loc.city || 'Local Area');
        const hub = await fetchHubDetails(loc.pincode);
        setHubDetails(hub || { found: false, pincode: loc.pincode });
        setStatusMessage(`✓ Connected to ${loc.city || 'Area'} (${loc.pincode})`);
        setTimeout(() => {
          setStatusMessage('');
          setIsModalOpen(false);
        }, 1200);
      } else {
        setLookupError('Could not detect exact location. Please enter your 6-digit PIN.');
      }
    } catch (err) {
      setLookupError('Location access failed. Please enter your 6-digit PIN.');
    } finally {
      setIsDetecting(false);
    }
  };

  // Apply PIN code or city/area name from manual input
  const handleApplyPincode = async (targetPin) => {
    const raw = String(targetPin || inputPin || '').trim();
    if (!raw) {
      setLookupError('Please enter a 6-digit PIN code or city/area name.');
      return;
    }

    const isPin = /^\d{6}$/.test(raw);
    if (!isPin && /^\d+$/.test(raw)) {
      setLookupError('Please enter a valid 6-digit Indian PIN code.');
      return;
    }

    setIsDetecting(true);
    setLookupError('');
    setStatusMessage('Resolving postal area and regional hub...');

    try {
      const postal = isPin
        ? await lookupPostalPincode(raw)
        : await lookupLocationByName(raw);

      if (!postal || !postal.pincode) {
        setLookupError('Location not found. Please enter a valid 6-digit PIN code.');
        setStatusMessage('');
        return;
      }

      const resolvedPin = postal.pincode;
      const chosenCity = postal.areaName || raw;
      const chosenState = postal.state || 'Tamil Nadu';

      const res = await applyDetectedLocation({
        pincode: resolvedPin,
        city: chosenCity,
        state: chosenState,
        method: 'manual',
      });

      setPincode(resolvedPin);
      setCity(chosenCity);
      setHubDetails(res?.hubDetails || { found: false, pincode: resolvedPin });

      setStatusMessage(`✓ Connected to ${chosenCity} (${resolvedPin})`);
      setTimeout(() => {
        setStatusMessage('');
        setIsModalOpen(false);
        setInputPin('');
      }, 1000);
    } catch (err) {
      setLookupError('Failed to resolve location. Please try a 6-digit PIN code.');
    } finally {
      setIsDetecting(false);
    }
  };

  const shortLabel = getShortLocationLabel(pincode, city);

  return (
    <>
      {/* Authentic Mobile Location Bar: 
          "Current Area: Krishnagiri (635002)    Change ˅" */}
      <TouchableOpacity
        style={styles.locationStrip}
        activeOpacity={0.8}
        onPress={() => setIsModalOpen(true)}
      >
        <View style={styles.stripLeft}>
          <Ionicons name="location-sharp" size={15} color="#08267E" style={styles.stripIcon} />
          <Text style={styles.stripText} numberOfLines={1}>
            <Text style={styles.stripLabel}>Current Area: </Text>
            <Text style={styles.stripLocationBold}>{shortLabel}</Text>
          </Text>
        </View>

        <View style={styles.stripRight}>
          <Text style={styles.changeText}>Change</Text>
          <Ionicons name="chevron-down" size={14} color="#08267E" />
        </View>
      </TouchableOpacity>

      {/* Location & Hub Selector Modal */}
      <Modal
        visible={isModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsModalOpen(false)}
      >
        <View style={[styles.modalOverlay, Platform.OS === 'android' && keyboardHeight > 0 && { paddingBottom: keyboardHeight }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setIsModalOpen(false)}
          />
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={{ width: '100%' }}
            pointerEvents="box-none"
          >
            <View
              style={[
                styles.modalContent,
                Platform.OS === 'android' && keyboardHeight > 0 && {
                  maxHeight: Math.max(220, Dimensions.get('window').height - keyboardHeight - 56),
                },
              ]}
            >
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderLeft}>
                <Ionicons name="location" size={18} color="#08267E" />
                <Text style={styles.modalTitle}>Choose Current Delivery Area</Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsModalOpen(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView
              ref={modalScrollRef}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={styles.modalScroll}
            >
              <Text style={styles.modalSubtitle}>
                Select your area to connect to the nearest Atomy India Regional Logistics Hub for 2-Day SLA delivery and authentic distributor wholesale pricing.
              </Text>

              {/* 1. Live GPS Location Button */}
              <TouchableOpacity
                style={[styles.detectBtn, isDetecting && styles.detectBtnDisabled]}
                activeOpacity={0.85}
                disabled={isDetecting}
                onPress={handleDetectLiveLocation}
              >
                {isDetecting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 8 }} />
                ) : (
                  <Ionicons name="navigate-circle-outline" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
                )}
                <Text style={styles.detectBtnText}>
                  {isDetecting ? 'Detecting Live Location...' : 'Use Current Live Location (GPS)'}
                </Text>
              </TouchableOpacity>

              {/* Feedback / Status */}
              {statusMessage ? (
                <View style={styles.statusBox}>
                  <Ionicons name="checkmark-circle" size={15} color="#16a34a" />
                  <Text style={styles.statusText}>{statusMessage}</Text>
                </View>
              ) : null}

              {lookupError ? (
                <View style={styles.errorBox}>
                  <Ionicons name="alert-circle" size={15} color="#dc2626" />
                  <Text style={styles.errorText}>{lookupError}</Text>
                </View>
              ) : null}

              {/* 2. Manual PIN Code or Area Input */}
              <View
                style={styles.pinInputSection}
                onLayout={(e) => {
                  pinSectionYRef.current = e.nativeEvent.layout.y;
                }}
              >
                <Text style={styles.inputLabel}>Or Enter 6-Digit PIN Code / City</Text>
                <View style={styles.inputRow}>
                  <TextInput
                    style={styles.pinInput}
                    placeholder="e.g. 635002 or Dharmapuri"
                    placeholderTextColor="#94A3B8"
                    keyboardType="default"
                    autoCapitalize="words"
                    returnKeyType="done"
                    maxLength={40}
                    value={inputPin}
                    onFocus={() => {
                      setTimeout(() => {
                        modalScrollRef.current?.scrollTo({
                          y: Math.max(0, pinSectionYRef.current - 12),
                          animated: true,
                        });
                      }, 120);
                    }}
                    onChangeText={(txt) => {
                      setInputPin(txt);
                      setLookupError('');
                    }}
                    onSubmitEditing={() => handleApplyPincode()}
                  />
                  <TouchableOpacity
                    style={[styles.applyBtn, inputPin.trim().length > 0 && styles.applyBtnActive]}
                    onPress={() => handleApplyPincode()}
                    disabled={isDetecting}
                  >
                    <Text style={[styles.applyBtnText, inputPin.trim().length > 0 && styles.applyBtnTextActive]}>
                      Apply
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* 3. Active Regional Hub Card */}
              {hubDetails?.found ? (
                <View style={styles.hubInfoCard}>
                  <View style={styles.hubHeaderRow}>
                    <View style={styles.hubStatusDot} />
                    <Text style={styles.hubBadgeText}>CONNECTED REGIONAL LOGISTICS HUB</Text>
                  </View>
                  <Text style={styles.hubNameText}>{hubDetails.hubName}</Text>
                  <Text style={styles.hubAddressText}>📍 {hubDetails.hubAddress}</Text>
                  <View style={styles.hubMetaRow}>
                    <Text style={styles.hubMetaItem}>
                      👤 Manager: <Text style={styles.hubMetaBold}>{hubDetails.contactPerson}</Text>
                    </Text>
                    <Text style={styles.hubMetaItem}>
                      ⚡ SLA: <Text style={styles.hubMetaBold}>2-Day SLA (Nearby Hub)</Text>
                    </Text>
                  </View>
                  {hubDetails?.coManagerName && (
                    <View style={styles.coManagerRow}>
                      <Ionicons name="shield-checkmark" size={12} color="#08267E" />
                      <Text style={styles.coManagerText}>
                        Standby Hub Co-Manager: <Text style={styles.hubMetaBold}>{hubDetails.coManagerName}</Text>
                      </Text>
                    </View>
                  )}
                </View>
              ) : pincode ? (
                <View style={[styles.hubInfoCard, { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }]}>
                  <View style={styles.hubHeaderRow}>
                    <View style={[styles.hubStatusDot, { backgroundColor: '#D97706' }]} />
                    <Text style={[styles.hubBadgeText, { color: '#B45309' }]}>
                      NO REGIONAL HUB AT PIN {pincode}
                    </Text>
                  </View>
                  <Text style={styles.hubAddressText}>
                    No Atomy Regional Logistics Hub is currently assigned to PIN {pincode}. You can still browse or enter another PIN code above.
                  </Text>
                </View>
              ) : null}
            </ScrollView>
          </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  locationStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EEF2FF',
    borderBottomWidth: 1,
    borderBottomColor: '#C7D2FE',
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  stripLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  stripIcon: {
    marginRight: 6,
  },
  stripText: {
    fontSize: 13,
    color: '#334155',
  },
  stripLabel: {
    color: '#08267E',
    fontWeight: '500',
  },
  stripLocationBold: {
    color: '#08267E',
    fontWeight: '700',
  },
  stripRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingLeft: 6,
  },
  changeText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#08267E',
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    maxHeight: '85%',
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  modalScroll: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  modalSubtitle: {
    fontSize: 12,
    lineHeight: 17,
    color: '#64748B',
    marginBottom: 14,
  },
  detectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#08267E',
    borderRadius: 9,
    paddingVertical: 11,
    paddingHorizontal: 16,
    marginBottom: 12,
    shadowColor: '#08267E',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 2,
  },
  detectBtnDisabled: {
    backgroundColor: '#94A3B8',
  },
  detectBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 10,
    marginBottom: 12,
    gap: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#16a34a',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 10,
    marginBottom: 12,
    gap: 6,
  },
  errorText: {
    fontSize: 12,
    color: '#dc2626',
  },
  pinInputSection: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pinInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  applyBtn: {
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  applyBtnActive: {
    backgroundColor: '#08267E',
  },
  applyBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#94A3B8',
  },
  applyBtnTextActive: {
    color: '#FFFFFF',
  },
  hubInfoCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  hubHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  hubStatusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#22C55E',
  },
  hubBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#059669',
    letterSpacing: 0.5,
  },
  hubNameText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 3,
  },
  hubAddressText: {
    fontSize: 11.5,
    color: '#64748B',
    lineHeight: 16,
    marginBottom: 8,
  },
  hubMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F6',
  },
  hubMetaItem: {
    fontSize: 11,
    color: '#475569',
  },
  hubMetaBold: {
    fontWeight: '700',
    color: '#0F172A',
  },
  coManagerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F6',
  },
  coManagerText: {
    fontSize: 11,
    color: '#08267E',
  },
});

