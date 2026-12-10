import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';
import useKeyboardHeight from '../../hooks/useKeyboardHeight';
import {
  loginDistributorApi,
  registerDistributorApi,
  requestDistributorForgotOtp,
  verifyDistributorOtp,
  resetDistributorPassword,
} from '../../services/distributorApi';

const LOGO_IMG = require('../../../assets/logo.png');

export default function DistributorLoginScreen({ onLoginSuccess }) {
  // 'landing' | 'signin' | 'register' | 'forgot'
  const [mode, setMode] = useState('landing');
  const keyboardHeight = useKeyboardHeight();

  // Sign In state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // New Distributor Onboarding (Personal + Hub Details)
  const [isSubRole, setIsSubRole] = useState(false);
  const [contactPerson, setContactPerson] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [primaryPincode, setPrimaryPincode] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [hubAddress, setHubAddress] = useState('');

  // Forgot Password state
  const [forgotStep, setForgotStep] = useState(1);
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [resolvedEmail, setResolvedEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPass, setNewPass] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const switchMode = (next) => {
    setMode(next);
    setErrorMsg('');
    setInfoMsg('');
  };

  const handleLogin = async () => {
    setErrorMsg('');
    setInfoMsg('');
    const id = identifier.trim();
    if (!id || !password) {
      setErrorMsg('Please enter your Distributor ID / Official Email and password.');
      return;
    }

    setIsLoading(true);
    try {
      const authUser = await loginDistributorApi(id, password);
      if (onLoginSuccess) onLoginSuccess(authUser);
    } catch (err) {
      setErrorMsg(err.message || 'Invalid credentials. Access denied.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async () => {
    setErrorMsg('');
    setInfoMsg('');
    if (!contactPerson.trim() || !regEmail.trim() || !regPhone.trim() || regPassword.length < 6) {
      setErrorMsg('Complete all Personal Details (name, email, phone, and min 6-char password).');
      return;
    }
    if (!businessName.trim() || !/^\d{6}$/.test(primaryPincode.trim()) || !city.trim() || !stateName.trim()) {
      setErrorMsg('Complete all Hub Details (hub name, 6-digit PIN code, city, and state).');
      return;
    }

    setIsLoading(true);
    try {
      const authUser = await registerDistributorApi({
        contactPerson,
        email: regEmail,
        phone: regPhone,
        password: regPassword,
        businessName,
        primaryPincode,
        city,
        state: stateName,
        hubAddress,
        isSubDistributor: isSubRole,
      });
      setInfoMsg('Hub registered successfully! Signing you in...');
      if (onLoginSuccess) onLoginSuccess(authUser);
    } catch (err) {
      setErrorMsg(err.message || 'Registration failed. Please verify your details.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendOtp = async () => {
    setErrorMsg('');
    setInfoMsg('');
    if (!forgotIdentifier.trim()) {
      setErrorMsg('Enter your registered email or Distributor ID.');
      return;
    }
    setIsLoading(true);
    try {
      const res = await requestDistributorForgotOtp(forgotIdentifier);
      setResolvedEmail(res.email || forgotIdentifier.trim());
      setInfoMsg(res.message || '6-digit verification code sent to your email.');
      setForgotStep(2);
    } catch (err) {
      setErrorMsg(err.message || 'Could not send verification code.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async () => {
    setErrorMsg('');
    setInfoMsg('');
    if (!otpCode.trim() || newPass.length < 6) {
      setErrorMsg('Enter the 6-digit OTP and a new password (min 6 chars).');
      return;
    }
    setIsLoading(true);
    try {
      const targetEmail = resolvedEmail || forgotIdentifier.trim();
      await verifyDistributorOtp(targetEmail, otpCode);
      await resetDistributorPassword(targetEmail, otpCode, newPass);
      setInfoMsg('Password updated! Sign in with your new password.');
      setMode('signin');
      setForgotStep(1);
      setIdentifier(targetEmail);
      setPassword('');
    } catch (err) {
      setErrorMsg(err.message || 'OTP verification failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const webInputOverride = Platform.OS === 'web' ? { outlineStyle: 'none' } : {};

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            Platform.OS === 'android' && keyboardHeight > 0 && { paddingBottom: keyboardHeight + 24 },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Seamless Full-Width Brand Header */}
          <View style={styles.brandHero}>
            <View style={styles.heroGlowTopRight} />
            <View style={styles.heroGlowBottomLeft} />
            <View style={styles.logoCircle}>
              <Image source={LOGO_IMG} style={styles.logoImg} resizeMode="contain" />
            </View>
            <Text style={styles.brandTitle}>
              FORGE <Text style={styles.brandGold}>INDIA</Text> CONNECT
            </Text>
            <View style={styles.partnerPill}>
              <Ionicons name="shield-checkmark" size={13} color="#FBBF24" />
              <Text style={styles.partnerPillText}>REGIONAL DISTRIBUTOR &amp; SUBSTITUTE APP</Text>
            </View>
          </View>

          {/* MODE 1: LANDING WELCOME SCREEN (Seamless, no outer box) */}
          {mode === 'landing' && (
            <View style={styles.pageBody}>
              <View style={styles.welcomeBadge}>
                <View style={styles.welcomeDot} />
                <Text style={styles.welcomeBadgeText}>LIVE PARTNER OPERATIONS PORTAL</Text>
              </View>

              <Text style={styles.landingTitle}>Manage Your Atomy Regional Hub</Text>
              <Text style={styles.landingSub}>
                One unified mobile workspace for Primary Hub Managers and Substitute Partners.
              </Text>

              <View style={styles.highlightsList}>
                <View style={styles.highlightRow}>
                  <View style={[styles.highlightIcon, { backgroundColor: '#EEF2FF' }]}>
                    <Ionicons name="qr-code-outline" size={20} color="#4F46E5" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.highlightTitle}>Orders &amp; Store Pickup OTP</Text>
                    <Text style={styles.highlightDesc}>
                      Dispatch courier parcels &amp; verify counter pickups via OTP
                    </Text>
                  </View>
                </View>

                <View style={styles.rowDivider} />

                <View style={styles.highlightRow}>
                  <View style={[styles.highlightIcon, { backgroundColor: '#ECFDF5' }]}>
                    <Ionicons name="trending-up-outline" size={20} color="#059669" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.highlightTitle}>
                      Live Hub Inventory &amp; <Text style={{ color: '#059669' }}>8% Commission</Text>
                    </Text>
                    <Text style={styles.highlightDesc}>
                      Manage regional SKU stock, settlements &amp; customer inquiries
                    </Text>
                  </View>
                </View>

                <View style={styles.rowDivider} />

                <View style={styles.highlightRow}>
                  <View style={[styles.highlightIcon, { backgroundColor: '#FFFBEB' }]}>
                    <Ionicons name="people-outline" size={20} color="#D97706" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.highlightTitle}>Primary &amp; Substitute Delegation</Text>
                    <Text style={styles.highlightDesc}>
                      Seamless leave handover between Hub Manager &amp; Backup Partner
                    </Text>
                  </View>
                </View>
              </View>

              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => switchMode('signin')}
                activeOpacity={0.85}
              >
                <Ionicons name="log-in-outline" size={19} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Partner Sign In (Login)</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.goldOutlineBtn}
                onPress={() => switchMode('register')}
                activeOpacity={0.85}
              >
                <Ionicons name="person-add-outline" size={19} color="#B45309" />
                <Text style={styles.goldOutlineBtnText}>New Distributor? Register Hub</Text>
              </TouchableOpacity>

              <View style={styles.inlineNoteRow}>
                <Ionicons name="information-circle-outline" size={15} color={COLORS.textMuted} />
                <Text style={styles.inlineNoteText}>
                  Connected to live Atomy India backend. Super Admin logins are disabled in this partner app.
                </Text>
              </View>
            </View>
          )}

          {/* MODE 2, 3 & 4: SIGN IN / REGISTER / FORGOT (Seamless page layout) */}
          {(mode === 'signin' || mode === 'register' || mode === 'forgot') && (
            <View style={styles.pageBody}>
              {/* Top Mode Switcher */}
              {mode !== 'forgot' && (
                <View style={styles.tabSwitchRow}>
                  <TouchableOpacity
                    style={[styles.tabSwitchBtn, mode === 'signin' && styles.tabSwitchBtnActive]}
                    onPress={() => switchMode('signin')}
                  >
                    <Text style={[styles.tabSwitchText, mode === 'signin' && styles.tabSwitchTextActive]}>
                      Sign In
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.tabSwitchBtn, mode === 'register' && styles.tabSwitchBtnActive]}
                    onPress={() => switchMode('register')}
                  >
                    <Text style={[styles.tabSwitchText, mode === 'register' && styles.tabSwitchTextActive]}>
                      New Distributor
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {errorMsg ? (
                <View style={styles.alertError}>
                  <Ionicons name="alert-circle" size={16} color={COLORS.rose} />
                  <Text style={styles.alertErrorText}>{errorMsg}</Text>
                </View>
              ) : null}

              {infoMsg ? (
                <View style={styles.alertInfo}>
                  <Ionicons name="checkmark-circle" size={16} color={COLORS.emeraldDark} />
                  <Text style={styles.alertInfoText}>{infoMsg}</Text>
                </View>
              ) : null}

              {/* SIGN IN FORM */}
              {mode === 'signin' && (
                <>
                  <Text style={styles.cardTitle}>Partner Sign In</Text>
                  <Text style={styles.cardSubtitle}>
                    Enter your Distributor ID (e.g. DIST-635002) or registered email
                  </Text>

                  <Text style={styles.inputLabel}>Distributor ID or Official Email</Text>
                  <View style={styles.inputWrap}>
                    <Ionicons name="person-outline" size={18} color={COLORS.textMuted} />
                    <TextInput
                      style={[styles.input, webInputOverride]}
                      placeholder="DIST-635002 or selva.hub@atomy.in"
                      placeholderTextColor={COLORS.textLight}
                      autoCapitalize="none"
                      keyboardType="email-address"
                      value={identifier}
                      onChangeText={setIdentifier}
                    />
                  </View>

                  <Text style={styles.inputLabel}>Password</Text>
                  <View style={styles.inputWrap}>
                    <Ionicons name="lock-closed-outline" size={18} color={COLORS.textMuted} />
                    <TextInput
                      style={[styles.input, webInputOverride]}
                      placeholder="Enter your password"
                      placeholderTextColor={COLORS.textLight}
                      secureTextEntry={!showPassword}
                      autoComplete="current-password"
                      textContentType="password"
                      value={password}
                      onChangeText={setPassword}
                    />
                    <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                      <Ionicons
                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={19}
                        color={COLORS.textMuted}
                      />
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    style={styles.forgotLink}
                    onPress={() => {
                      switchMode('forgot');
                      setForgotStep(1);
                    }}
                  >
                    <Text style={styles.forgotLinkText}>Forgot Password?</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.primaryBtn, isLoading && styles.btnDisabled]}
                    onPress={handleLogin}
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <>
                        <Text style={styles.primaryBtnText}>Sign In to Hub</Text>
                        <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
                      </>
                    )}
                  </TouchableOpacity>
                </>
              )}

              {/* NEW DISTRIBUTOR REGISTRATION (PERSONAL + HUB DETAILS) */}
              {mode === 'register' && (
                <>
                  <Text style={styles.cardTitle}>Register Regional Partner</Text>
                  <Text style={styles.cardSubtitle}>
                    Enter your personal &amp; regional hub details to activate your partner account
                  </Text>

                  {/* Role Selector */}
                  <View style={styles.roleRow}>
                    <TouchableOpacity
                      style={[styles.roleChip, !isSubRole && styles.roleChipActive]}
                      onPress={() => setIsSubRole(false)}
                    >
                      <Text style={[styles.roleChipText, !isSubRole && styles.roleChipTextActive]}>
                        Primary Hub Manager
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.roleChip, isSubRole && styles.roleChipActive]}
                      onPress={() => setIsSubRole(true)}
                    >
                      <Text style={[styles.roleChipText, isSubRole && styles.roleChipTextActive]}>
                        Substitute Partner
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Section 1: Personal Details */}
                  <Text style={styles.sectionDivider}>1. Personal Details</Text>
                  <Text style={styles.inputLabel}>Full Name *</Text>
                  <View style={styles.inputWrap}>
                    <Ionicons name="person-outline" size={17} color={COLORS.textMuted} />
                    <TextInput
                      style={[styles.input, webInputOverride]}
                      placeholder="e.g. Selva Kumar"
                      placeholderTextColor={COLORS.textLight}
                      value={contactPerson}
                      onChangeText={setContactPerson}
                    />
                  </View>

                  <Text style={styles.inputLabel}>Official Email *</Text>
                  <View style={styles.inputWrap}>
                    <Ionicons name="mail-outline" size={17} color={COLORS.textMuted} />
                    <TextInput
                      style={[styles.input, webInputOverride]}
                      placeholder="e.g. selva.hub@atomy.in"
                      placeholderTextColor={COLORS.textLight}
                      autoCapitalize="none"
                      keyboardType="email-address"
                      value={regEmail}
                      onChangeText={setRegEmail}
                    />
                  </View>

                  <Text style={styles.inputLabel}>Mobile Number *</Text>
                  <View style={styles.inputWrap}>
                    <Ionicons name="call-outline" size={17} color={COLORS.textMuted} />
                    <TextInput
                      style={[styles.input, webInputOverride]}
                      placeholder="10-digit mobile number"
                      placeholderTextColor={COLORS.textLight}
                      keyboardType="phone-pad"
                      maxLength={10}
                      value={regPhone}
                      onChangeText={setRegPhone}
                    />
                  </View>

                  <Text style={styles.inputLabel}>Account Password *</Text>
                  <View style={styles.inputWrap}>
                    <Ionicons name="lock-closed-outline" size={17} color={COLORS.textMuted} />
                    <TextInput
                      style={[styles.input, webInputOverride]}
                      placeholder="Minimum 6 characters"
                      placeholderTextColor={COLORS.textLight}
                      secureTextEntry
                      autoComplete="new-password"
                      textContentType="newPassword"
                      value={regPassword}
                      onChangeText={setRegPassword}
                    />
                  </View>

                  {/* Section 2: Hub Details */}
                  <Text style={styles.sectionDivider}>2. Regional Hub Details</Text>
                  <Text style={styles.inputLabel}>Hub / Business Name *</Text>
                  <View style={styles.inputWrap}>
                    <Ionicons name="storefront-outline" size={17} color={COLORS.textMuted} />
                    <TextInput
                      style={[styles.input, webInputOverride]}
                      placeholder="e.g. Selva Atomy Regional Hub"
                      placeholderTextColor={COLORS.textLight}
                      value={businessName}
                      onChangeText={setBusinessName}
                    />
                  </View>

                  <View style={styles.twoColRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.inputLabel}>Primary PIN Code *</Text>
                      <View style={styles.inputWrap}>
                        <TextInput
                          style={[styles.input, webInputOverride]}
                          placeholder="635002"
                          placeholderTextColor={COLORS.textLight}
                          keyboardType="number-pad"
                          maxLength={6}
                          value={primaryPincode}
                          onChangeText={setPrimaryPincode}
                        />
                      </View>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.inputLabel}>City *</Text>
                      <View style={styles.inputWrap}>
                        <TextInput
                          style={[styles.input, webInputOverride]}
                          placeholder="Krishnagiri"
                          placeholderTextColor={COLORS.textLight}
                          value={city}
                          onChangeText={setCity}
                        />
                      </View>
                    </View>
                  </View>

                  <Text style={styles.inputLabel}>State *</Text>
                  <View style={styles.inputWrap}>
                    <Ionicons name="map-outline" size={17} color={COLORS.textMuted} />
                    <TextInput
                      style={[styles.input, webInputOverride]}
                      placeholder="Tamil Nadu"
                      placeholderTextColor={COLORS.textLight}
                      value={stateName}
                      onChangeText={setStateName}
                    />
                  </View>

                  <Text style={styles.inputLabel}>Hub Street Address (Optional)</Text>
                  <View style={[styles.inputWrap, { height: 64, alignItems: 'flex-start', paddingTop: 10 }]}>
                    <TextInput
                      style={[styles.input, webInputOverride, { height: 48, textAlignVertical: 'top' }]}
                      placeholder="Door No, Street, Landmark"
                      placeholderTextColor={COLORS.textLight}
                      multiline
                      value={hubAddress}
                      onChangeText={setHubAddress}
                    />
                  </View>

                  <TouchableOpacity
                    style={[styles.primaryBtn, isLoading && styles.btnDisabled]}
                    onPress={handleRegister}
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <>
                        <Text style={styles.primaryBtnText}>Register &amp; Open Hub</Text>
                        <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />
                      </>
                    )}
                  </TouchableOpacity>
                </>
              )}

              {/* FORGOT PASSWORD OTP FLOW */}
              {mode === 'forgot' && (
                <>
                  <Text style={styles.cardTitle}>Reset Partner Password</Text>
                  <Text style={styles.cardSubtitle}>
                    Verify your registered email or Distributor ID via 6-digit OTP
                  </Text>

                  {forgotStep === 1 ? (
                    <>
                      <Text style={styles.inputLabel}>Registered Email or Distributor ID</Text>
                      <View style={styles.inputWrap}>
                        <Ionicons name="mail-outline" size={18} color={COLORS.textMuted} />
                        <TextInput
                          style={[styles.input, webInputOverride]}
                          placeholder="DIST-635002 or email"
                          placeholderTextColor={COLORS.textLight}
                          autoCapitalize="none"
                          value={forgotIdentifier}
                          onChangeText={setForgotIdentifier}
                        />
                      </View>
                      <TouchableOpacity
                        style={[styles.primaryBtn, isLoading && styles.btnDisabled]}
                        onPress={handleSendOtp}
                        disabled={isLoading}
                      >
                        {isLoading ? (
                          <ActivityIndicator color="#FFFFFF" />
                        ) : (
                          <Text style={styles.primaryBtnText}>Send Verification OTP</Text>
                        )}
                      </TouchableOpacity>
                    </>
                  ) : (
                    <>
                      <Text style={styles.inputLabel}>6-Digit OTP</Text>
                      <View style={styles.inputWrap}>
                        <Ionicons name="key-outline" size={18} color={COLORS.textMuted} />
                        <TextInput
                          style={[styles.input, webInputOverride]}
                          placeholder="Enter 6-digit OTP"
                          placeholderTextColor={COLORS.textLight}
                          keyboardType="number-pad"
                          maxLength={6}
                          value={otpCode}
                          onChangeText={setOtpCode}
                        />
                      </View>
                      <Text style={styles.inputLabel}>New Password</Text>
                      <View style={styles.inputWrap}>
                        <Ionicons name="lock-closed-outline" size={18} color={COLORS.textMuted} />
                        <TextInput
                          style={[styles.input, webInputOverride]}
                          placeholder="Minimum 6 characters"
                          placeholderTextColor={COLORS.textLight}
                          secureTextEntry
                          autoComplete="new-password"
                          textContentType="newPassword"
                          value={newPass}
                          onChangeText={setNewPass}
                        />
                      </View>
                      <TouchableOpacity
                        style={[styles.primaryBtn, isLoading && styles.btnDisabled]}
                        onPress={handleResetPassword}
                        disabled={isLoading}
                      >
                        {isLoading ? (
                          <ActivityIndicator color="#FFFFFF" />
                        ) : (
                          <Text style={styles.primaryBtnText}>Verify &amp; Reset Password</Text>
                        )}
                      </TouchableOpacity>
                    </>
                  )}
                </>
              )}

              <TouchableOpacity
                style={styles.backLink}
                onPress={() => switchMode('landing')}
              >
                <Text style={styles.backLinkText}>← Back to Partner Welcome</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.primary,
  },
  scrollContent: {
    flexGrow: 1,
    padding: 0,
    backgroundColor: '#FFFFFF',
  },
  brandHero: {
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingTop: 28,
    paddingBottom: 26,
    paddingHorizontal: 20,
    overflow: 'hidden',
    position: 'relative',
  },
  heroGlowTopRight: {
    position: 'absolute',
    top: -40,
    right: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(251, 191, 36, 0.14)',
  },
  heroGlowBottomLeft: {
    position: 'absolute',
    bottom: -35,
    left: -35,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
  },
  logoCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  logoImg: { width: '100%', height: '100%' },
  brandTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  brandGold: { color: '#FBBF24' },
  partnerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 13,
    paddingVertical: 5,
    borderRadius: 20,
    marginTop: 8,
  },
  partnerPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  pageBody: {
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 28,
    backgroundColor: '#FFFFFF',
  },
  welcomeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 10,
  },
  welcomeDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#10B981',
  },
  welcomeBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: 0.4,
  },
  landingTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.textDark,
    letterSpacing: -0.3,
  },
  landingSub: {
    fontSize: 13.5,
    color: COLORS.textMuted,
    marginTop: 5,
    marginBottom: 20,
    lineHeight: 20,
  },
  highlightsList: {
    marginBottom: 24,
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 10,
  },
  rowDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginLeft: 54,
  },
  highlightIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  highlightTitle: { fontSize: 14, fontWeight: '800', color: COLORS.textDark },
  highlightDesc: { fontSize: 12, color: COLORS.textMuted, marginTop: 2, lineHeight: 17 },
  goldOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    height: 50,
    borderRadius: 14,
    marginTop: 2,
  },
  goldOutlineBtnText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#B45309',
  },
  inlineNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 18,
    paddingHorizontal: 4,
  },
  inlineNoteText: {
    flex: 1,
    fontSize: 11.5,
    color: COLORS.textMuted,
    lineHeight: 16,
  },
  tabSwitchRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.borderLight,
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  tabSwitchBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  tabSwitchBtnActive: {
    backgroundColor: COLORS.primary,
  },
  tabSwitchText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textBody,
  },
  tabSwitchTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  cardTitle: {
    fontSize: 18.5,
    fontWeight: '800',
    color: COLORS.textDark,
  },
  cardSubtitle: {
    fontSize: 12.5,
    color: COLORS.textMuted,
    marginTop: 3,
    marginBottom: 14,
    lineHeight: 18,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  roleChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
    alignItems: 'center',
  },
  roleChipActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  roleChipText: { fontSize: 12, fontWeight: '700', color: COLORS.textBody },
  roleChipTextActive: { color: COLORS.primary, fontWeight: '800' },
  sectionDivider: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primary,
    marginTop: 4,
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  alertError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.roseBg,
    borderWidth: 1,
    borderColor: COLORS.roseBorder,
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
  },
  alertErrorText: { flex: 1, fontSize: 12.5, color: COLORS.rose, fontWeight: '600' },
  alertInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.emeraldBg,
    borderWidth: 1,
    borderColor: COLORS.emeraldBorder,
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
  },
  alertInfoText: { flex: 1, fontSize: 12.5, color: COLORS.emeraldDark, fontWeight: '600' },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textBody,
    marginBottom: 5,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 11,
    height: 44,
    marginBottom: 12,
  },
  input: {
    flex: 1,
    fontSize: 13.5,
    color: COLORS.textDark,
  },
  forgotLink: {
    alignSelf: 'flex-end',
    marginBottom: 14,
  },
  forgotLinkText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primary,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    height: 48,
    borderRadius: 12,
    marginBottom: 10,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1.5,
    borderColor: COLORS.primaryBorder,
    height: 48,
    borderRadius: 12,
  },
  btnDisabled: { opacity: 0.7 },
  primaryBtnText: { fontSize: 14.5, fontWeight: '800', color: '#FFFFFF' },
  secondaryBtnText: { fontSize: 14.5, fontWeight: '800', color: COLORS.primary },
  backLink: { alignItems: 'center', marginTop: 12 },
  backLinkText: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  roleNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primaryLight,
    borderRadius: 10,
    padding: 10,
    marginTop: 16,
  },
  roleNoteText: {
    flex: 1,
    fontSize: 11.5,
    color: COLORS.primary,
    lineHeight: 16,
  },
});
