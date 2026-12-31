import React, { useState, useEffect } from 'react';
import {
  Building2,
  MapPin,
  Mail,
  Phone,
  Lock,
  ShieldCheck,
  CheckCircle2,
  Save,
  User,
  KeyRound,
  Check,
  LogOut,
  Users,
  Calendar,
  AlertTriangle,
  RefreshCw,
  Eye,
  EyeOff,
  Volume2,
  Headphones,
  Truck,
  Package,
  Clock,
  Sliders
} from 'lucide-react';
import {
  fetchHubTeam,
  inviteHubSubstitute,
  updateHubLeaveStatus,
  requestAdminForgotPasswordOtp,
  resetAdminPassword,
  updateDistributorSettings
} from '../../services/distributorService';
import { playOrderAlertSound, playSupportAlertSound } from '../../services/soundAlerts';
import { normalizeIndianMobile, isValidIndianMobile } from '../../utils/phoneUtils';
import CustomDropdown from '../common/CustomDropdown';
import '../Admin/AdminDashboard.css';

export default function DistributorSettingsPage({
  distributor,
  soundSettings: propSoundSettings,
  onUpdateSoundSettings,
  showToast: propShowToast,
  onSaveSettings,
  onLogout
}) {
  const [hubAddress, setHubAddress] = useState(distributor?.hubAddress || '');
  const [contactPerson, setContactPerson] = useState(distributor?.contactPerson || '');
  const [phone, setPhone] = useState(distributor?.phone || '');
  const [isSaved, setIsSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Regional Logistics & Fulfillment Settings
  const distId = distributor?.effectiveHubId || distributor?.distributorId || 'DIST-635002';

  const standardCouriers = [
    'Blue Dart Express'
  ];

  const standardDurations = [
    '1 – 2 Days',
    'Within 24 Hours',
    '2 – 3 Days',
    '3 – 5 Days'
  ];

  const [logisticsSettings, setLogisticsSettings] = useState(() => {
    let saved = null;
    try {
      const local = localStorage.getItem(`atomy_hub_logistics_${distId}`);
      if (local) saved = JSON.parse(local);
    } catch { }
    return {
      defaultCourierPartner: distributor?.defaultCourierPartner || saved?.defaultCourierPartner || 'Blue Dart Express',
      deliveryDuration: distributor?.deliveryDuration || saved?.deliveryDuration || '1 – 2 Days',
      doorstepDeliveryEnabled: distributor?.doorstepDeliveryEnabled !== false && saved?.doorstepDeliveryEnabled !== false,
      hubPickupEnabled: distributor?.hubPickupEnabled !== false && saved?.hubPickupEnabled !== false,
      lowStockThreshold: distributor?.lowStockThreshold || saved?.lowStockThreshold || 10,
      dispatchSla: distributor?.dispatchSla || saved?.dispatchSla || 'Within 24-48 Hours'
    };
  });

  const isCustomCourierInitial = !standardCouriers.includes(logisticsSettings.defaultCourierPartner);
  const [selectedCourierType, setSelectedCourierType] = useState(isCustomCourierInitial ? '__CUSTOM__' : logisticsSettings.defaultCourierPartner);
  const [customCourierName, setCustomCourierName] = useState(isCustomCourierInitial ? logisticsSettings.defaultCourierPartner : '');

  const isCustomDurationInitial = !standardDurations.includes(logisticsSettings.deliveryDuration);
  const [selectedDurationType, setSelectedDurationType] = useState(isCustomDurationInitial ? '__CUSTOM_DURATION__' : logisticsSettings.deliveryDuration);
  const [customDurationValue, setCustomDurationValue] = useState(isCustomDurationInitial ? logisticsSettings.deliveryDuration : '');

  const [isLogisticsSaved, setIsLogisticsSaved] = useState(false);
  const [showInviteSubForm, setShowInviteSubForm] = useState(false);
  const [subInviteForm, setSubInviteForm] = useState({ contactPerson: '', email: '', phone: '', password: '' });
  const [invitingSub, setInvitingSub] = useState(false);

  const handleInviteSubstituteSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!subInviteForm.contactPerson.trim() || !subInviteForm.email.trim() || !subInviteForm.phone.trim()) {
      if (propShowToast) propShowToast('Please fill in Substitute Name, Email, and Phone.', 'error');
      return;
    }
    setInvitingSub(true);
    try {
      await inviteHubSubstitute(distId, {
        contactPerson: subInviteForm.contactPerson.trim(),
        email: subInviteForm.email.trim(),
        phone: normalizeIndianMobile(subInviteForm.phone),
        password: subInviteForm.password.trim() || 'Admin@123'
      });
      setShowInviteSubForm(false);
      setSubInviteForm({ contactPerson: '', email: '', phone: '', password: '' });
      const freshTeam = await fetchHubTeam(distId).catch(() => null);
      if (freshTeam && typeof setTeamData === 'function') {
        setTeamData(freshTeam);
      }
      if (propShowToast) propShowToast('Substitute invite sent for Super Admin approval!', 'success');
    } catch (err) {
      if (propShowToast) propShowToast(err.message || 'Failed to invite substitute', 'error');
    } finally {
      setInvitingSub(false);
    }
  };
  const [isSavingLogistics, setIsSavingLogistics] = useState(false);

  const handleCourierSelect = (val) => {
    setSelectedCourierType(val);
    if (val === '__CUSTOM__') {
      const name = customCourierName.trim() || 'Local Regional Courier';
      setLogisticsSettings(prev => ({ ...prev, defaultCourierPartner: name }));
    } else {
      setLogisticsSettings(prev => ({ ...prev, defaultCourierPartner: val }));
    }
  };

  const handleCustomCourierChange = (e) => {
    const val = e.target.value;
    setCustomCourierName(val);
    setLogisticsSettings(prev => ({ ...prev, defaultCourierPartner: val.trim() || 'Local Regional Courier' }));
  };

  const handleDurationSelect = (val) => {
    setSelectedDurationType(val);
    if (val === '__CUSTOM_DURATION__') {
      const dur = customDurationValue.trim() || '1 – 2 Days';
      setLogisticsSettings(prev => ({ ...prev, deliveryDuration: dur }));
    } else {
      setLogisticsSettings(prev => ({ ...prev, deliveryDuration: val }));
    }
  };

  const handleCustomDurationChange = (e) => {
    const val = e.target.value;
    setCustomDurationValue(val);
    setLogisticsSettings(prev => ({ ...prev, deliveryDuration: val.trim() || '1 – 2 Days' }));
  };

  const handleSaveLogistics = async (e) => {
    if (e) e.preventDefault();
    setIsSavingLogistics(true);
    const finalCourier = selectedCourierType === '__CUSTOM__'
      ? (customCourierName.trim() || 'Local Regional Courier')
      : selectedCourierType;
    const finalDuration = selectedDurationType === '__CUSTOM_DURATION__'
      ? (customDurationValue.trim() || '1 – 2 Days')
      : selectedDurationType;

    const payloadToSave = {
      ...logisticsSettings,
      defaultCourierPartner: finalCourier,
      deliveryDuration: finalDuration,
      hubAddress,
      contactPerson,
      phone: normalizeIndianMobile(phone)
    };

    try {
      await updateDistributorSettings(distId, payloadToSave);
      setLogisticsSettings(payloadToSave);
      setIsLogisticsSaved(true);
      if (propShowToast) {
        propShowToast('✓ Regional logistics and courier settings saved successfully!');
      }
      setTimeout(() => setIsLogisticsSaved(false), 3000);
      if (onSaveSettings) {
        onSaveSettings();
      }
    } catch (err) {
      if (propShowToast) {
        propShowToast(`Logistics saved locally: ${err.message}`);
      }
    } finally {
      setIsSavingLogistics(false);
    }
  };

  // Real-Time Audio Alert Settings
  const [localSoundSettings, setLocalSoundSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('atomy_distributor_sound_settings');
      return saved ? JSON.parse(saved) : {
        orderSoundEnabled: true,
        supportSoundEnabled: true,
        volume: 0.85
      };
    } catch {
      return { orderSoundEnabled: true, supportSoundEnabled: true, volume: 0.85 };
    }
  });

  const effectiveSoundSettings = propSoundSettings || localSoundSettings;

  const updateSoundSetting = (key, value) => {
    const updated = { ...effectiveSoundSettings, [key]: value };
    if (onUpdateSoundSettings) {
      onUpdateSoundSettings(updated);
    }
    setLocalSoundSettings(updated);
    try {
      localStorage.setItem('atomy_distributor_sound_settings', JSON.stringify(updated));
    } catch { }
  };

  const handleTestOrderSound = () => {
    playOrderAlertSound(effectiveSoundSettings.volume);
    if (propShowToast) {
      propShowToast('🔔 Sound Tested: High-impact order fanfare played');
    }
  };

  const handleTestSupportSound = () => {
    playSupportAlertSound(effectiveSoundSettings.volume);
    if (propShowToast) {
      propShowToast('🎧 Sound Tested: Customer support inquiry chime played');
    }
  };

  // Secure Email Password Reset Flow (Brevo 2FA)
  const [showPasswordResetFlow, setShowPasswordResetFlow] = useState(false);
  const [resetStep, setResetStep] = useState(1); // 1: Send OTP, 2: Enter OTP & New Password, 3: Success
  const [resetOtp, setResetOtp] = useState('');
  const [resetNewPass, setResetNewPass] = useState('');
  const [resetConfirmPass, setResetConfirmPass] = useState('');
  const [showResetPass, setShowResetPass] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    let timer;
    if (resendCooldown > 0) {
      timer = setInterval(() => setResendCooldown(prev => (prev <= 1 ? 0 : prev - 1)), 1000);
    }
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleStartPasswordReset = async () => {
    setShowPasswordResetFlow(true);
    setResetStep(1);
    setResetError('');
    setResetSuccess('');
    setResetOtp('');
    setResetNewPass('');
    setResetConfirmPass('');
    const target = distributor?.email || distributor?.distributorId;
    if (!target) {
      setResetError('No registered email address found for this account.');
      return;
    }
    setResetLoading(true);
    try {
      const res = await requestAdminForgotPasswordOtp(target);
      setResetSuccess(res.message || `Verification code sent to ${distributor?.email || 'your email'}.`);
      setResetStep(2);
      setResendCooldown(60);
    } catch (err) {
      setResetError(err.message || 'Failed to dispatch verification code. Please try again.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleConfirmPasswordReset = async (e) => {
    if (e) e.preventDefault();
    if (!resetOtp.trim() || resetOtp.trim().length !== 6) {
      setResetError('Please enter the 6-digit verification code.');
      return;
    }
    if (!resetNewPass || resetNewPass.length < 6) {
      setResetError('New password must be at least 6 characters long.');
      return;
    }
    if (resetNewPass !== resetConfirmPass) {
      setResetError('Passwords do not match.');
      return;
    }
    setResetLoading(true);
    setResetError('');
    try {
      const target = distributor?.email || distributor?.distributorId;
      await resetAdminPassword(target, resetOtp.trim(), resetNewPass.trim());
      setResetStep(3);
    } catch (err) {
      setResetError(err.message || 'Failed to update password. Please check the verification code.');
    } finally {
      setResetLoading(false);
    }
  };

  // Sign out confirmation modal state
  const [showSignOutModal, setShowSignOutModal] = useState(false);

  // Model 1: Team & Delegation State
  const [teamData, setTeamData] = useState(null);
  const [isLoadingTeam, setIsLoadingTeam] = useState(false);
  const [isOnLeave, setIsOnLeave] = useState(Boolean(distributor?.onLeave || distributor?.status === 'ON_LEAVE'));
  const [selectedDelegatee, setSelectedDelegatee] = useState(distributor?.delegatedToName || '');
  const [isUpdatingLeave, setIsUpdatingLeave] = useState(false);

  // Leave Reason State
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaveReasonCategory, setLeaveReasonCategory] = useState('Personal / Family Leave');
  const [leaveReasonNotes, setLeaveReasonNotes] = useState('');
  const [currentLeaveReason, setCurrentLeaveReason] = useState(distributor?.leaveReason || '');

  useEffect(() => {
    if (distributor) {
      setHubAddress(distributor.hubAddress || '');
      setContactPerson(distributor.contactPerson || '');
      setPhone(distributor.phone || '');
      setIsOnLeave(Boolean(distributor.onLeave || distributor.status === 'ON_LEAVE'));
      setSelectedDelegatee(distributor.delegatedToName || '');
      setCurrentLeaveReason(distributor.leaveReason || '');

      loadTeam();
    }
  }, [distributor]);

  const loadTeam = async () => {
    if (!distributor?.distributorId) return;
    setIsLoadingTeam(true);
    try {
      const data = await fetchHubTeam(distributor.distributorId);
      setTeamData(data);
      if (data?.coManagers?.length > 0 && !selectedDelegatee) {
        setSelectedDelegatee(data.coManagers[0].contactPerson || data.coManagers[0].businessName);
      }
    } catch (err) {
      console.warn('Failed to fetch hub team:', err.message);
      // Fallback local co-manager state if backend is sleeping
      setTeamData({
        effectiveHubId: distributor.effectiveHubId || distributor.distributorId,
        primaryManager: {
          distributorId: distributor.effectiveHubId || 'DIST-635002',
          businessName: distributor.businessName || 'Selva Regional Hub',
          contactPerson: distributor.contactPerson || 'Selva Kumar',
          email: distributor.email || 'selvakumarc029@gmail.com',
          phone: distributor.phone || '+91 95388 53454',
          distributorRole: 'PRIMARY_MANAGER'
        },
        coManagers: [
          {
            distributorId: (distributor.effectiveHubId || 'DIST-635002') + '-SUB1',
            businessName: (distributor.businessName || 'Regional Hub') + ' (Co-Manager)',
            contactPerson: 'Hub Co-Manager',
            email: 'subdistributor@gmail.com',
            phone: '+91 98400 12345',
            distributorRole: 'SUB_DISTRIBUTOR'
          }
        ]
      });
    } finally {
      setIsLoadingTeam(false);
    }
  };

  // Called when primary clicks the button on the card
  const handleToggleLeave = () => {
    if (isOnLeave) {
      // Resume active duty directly
      handleResumeActiveDuty();
    } else {
      // Open modal to specify the reason for taking leave
      setShowLeaveModal(true);
    }
  };

  // Confirm taking leave with reason
  const handleConfirmTakeLeave = async (e) => {
    if (e) e.preventDefault();
    setIsUpdatingLeave(true);
    const effectiveReason = leaveReasonNotes.trim()
      ? `${leaveReasonCategory}: ${leaveReasonNotes.trim()}`
      : leaveReasonCategory;

    try {
      await updateHubLeaveStatus(distributor.distributorId, {
        onLeave: true,
        delegatedToId: teamData?.coManagers?.[0]?.distributorId || 'SUB-1',
        delegatedToName: selectedDelegatee || 'Hub Co-Manager',
        leaveReason: effectiveReason
      });

      setIsOnLeave(true);
      setCurrentLeaveReason(effectiveReason);
      setShowLeaveModal(false);
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3000);

      try {
        const syncChannel = new BroadcastChannel('atomy_sync_channel');
        syncChannel.postMessage({
          type: 'HUB_HANDOVER_STATUS_CHANGED',
          onLeave: true,
          primaryName: distributor?.contactPerson || distributor?.businessName,
          hubId: distributor?.effectiveHubId || distributor?.distributorId,
          leaveReason: effectiveReason
        });
      } catch (e) { }

      if (onSaveSettings) onSaveSettings();
    } catch (err) {
      setErrorMsg('Failed to update leave status: ' + err.message);
    } finally {
      setIsUpdatingLeave(false);
    }
  };

  // Resume active duty (end leave)
  const handleResumeActiveDuty = async () => {
    setIsUpdatingLeave(true);
    try {
      await updateHubLeaveStatus(distributor.distributorId, {
        onLeave: false,
        delegatedToId: null,
        delegatedToName: null,
        leaveReason: null
      });

      setIsOnLeave(false);
      setCurrentLeaveReason('');
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3000);

      try {
        const syncChannel = new BroadcastChannel('atomy_sync_channel');
        syncChannel.postMessage({
          type: 'HUB_HANDOVER_STATUS_CHANGED',
          onLeave: false,
          primaryName: distributor?.contactPerson || distributor?.businessName,
          hubId: distributor?.effectiveHubId || distributor?.distributorId,
          leaveReason: null
        });
      } catch (e) { }

      if (onSaveSettings) onSaveSettings();
    } catch (err) {
      setErrorMsg('Failed to update leave status: ' + err.message);
    } finally {
      setIsUpdatingLeave(false);
    }
  };

  const isSubDistributor = distributor?.distributorRole === 'SUB_DISTRIBUTOR';
  const assignedPins = distributor?.assignedPincodes || [distributor?.primaryPincode].filter(Boolean);

  const handleSubmitProfile = async (e) => {
    e.preventDefault();

    if (phone && phone.trim()) {
      const cleanPhone = normalizeIndianMobile(phone);
      if (!isValidIndianMobile(cleanPhone)) {
        if (cleanPhone.length > 0 && !/^[6-9]/.test(cleanPhone)) {
          setErrorMsg('Mobile number must start with 6, 7, 8, or 9.');
        } else {
          setErrorMsg('Please enter a valid 10-digit Indian mobile number.');
        }
        return;
      }
    }

    setErrorMsg('');
    const cleanPhone = phone ? normalizeIndianMobile(phone) : '';
    const updatedPayload = {
      hubAddress,
      contactPerson,
      phone: cleanPhone
    };

    const targetDistId = distributor?.distributorId || distributor?.id || distId;
    const targetEmail = distributor?.email || '';

    try {
      await updateDistributorSettings(targetDistId, updatedPayload, targetEmail);
    } catch (err) {
      console.warn('Backend update failed:', err);
    }

    setPhone(cleanPhone);

    if (onSaveSettings) {
      onSaveSettings(updatedPayload);
    }

    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  return (
    <div className="admin-tab-content distributor-settings-tab">
      {/* 1. Content Heading Row */}
      <div className="content-heading-row with-filter">
        <div>
          <h2 className="content-title">
            {isSubDistributor ? 'Personal Profile Settings' : 'Regional Hub Settings & Partner Profile'}
          </h2>
          <p className="content-subtitle">
            {isSubDistributor
              ? `Manage your personal contact credentials, phone, and console password as Temporary Substitute for ${distributor?.parentHubName || 'Regional Hub'}.`
              : 'Manage your regional fulfillment center details, contact coordinates, security credentials, and view authorized territory PIN codes.'}
          </p>
        </div>
      </div>

      {/* 2. Success Alert */}
      {isSaved && (
        <div style={{
          padding: '14px 18px',
          background: '#dcfce7',
          border: '1px solid #bbf7d0',
          borderRadius: '10px',
          color: '#15803d',
          fontSize: '13.5px',
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          marginBottom: '20px'
        }}>
          <CheckCircle2 size={18} />
          <span>Regional Hub profile and contact settings updated successfully!</span>
        </div>
      )}

      {errorMsg && (
        <div style={{
          padding: '14px 18px',
          background: '#fee2e2',
          border: '1px solid #fca5a5',
          borderRadius: '10px',
          color: '#dc2626',
          fontSize: '13.5px',
          fontWeight: 600,
          marginBottom: '20px'
        }}>
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 3. Split Two Column Cards */}
      <div className="settings-grid-layout">
        {/* Left Column: Profile Form & Audio Alert Settings */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div className="admin-card" style={{ padding: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '20px', paddingBottom: '14px', borderBottom: '1px solid #f1f5f9', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Building2 size={20} color="#08267e" />
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                  {isSubDistributor ? 'My Personal Profile Coordinates' : 'Fulfillment Hub Profile Coordinates'}
                </h3>
              </div>
              {(distributor?.ficdId || distributor?.distributorId) && (
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#08267e', background: '#eef2ff', border: '1px solid #c7d2fe', padding: '4px 10px', borderRadius: '999px' }}>
                  ID: {distributor.ficdId || distributor.distributorId}
                </span>
              )}
            </div>

            <form onSubmit={handleSubmitProfile} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {!isSubDistributor && (
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                    Business Legal Enterprise Name
                  </label>
                  <input
                    type="text"
                    disabled
                    value={distributor?.businessName || ''}
                    style={{ width: '100%', padding: '10px 14px', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '14px', color: '#64748b', boxSizing: 'border-box' }}
                  />
                  <span style={{ fontSize: '11.5px', color: '#94a3b8', marginTop: '4px', display: 'block' }}>
                    Verified enterprise distributor name registered with Atomy India Headquarters.
                  </span>
                </div>
              )}

              <div className="settings-fields-row">
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                    {isSubDistributor ? 'Substitute ID (Login ID)' : 'Distributor ID (Login ID)'}
                  </label>
                  <input
                    type="text"
                    disabled
                    value={distributor?.ficdId || distributor?.distributorId || ''}
                    style={{ width: '100%', padding: '10px 14px', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '14px', color: '#08267e', boxSizing: 'border-box', fontWeight: 700 }}
                  />
                  <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', display: 'block' }}>
                    Primary ID — you can sign in using this ID or your registered email.
                  </span>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                    {isSubDistributor ? 'Login Email (Account ID)' : 'Primary PIN Code'}
                  </label>
                  <input
                    type="text"
                    disabled
                    value={isSubDistributor ? (distributor?.email || '') : (distributor?.primaryPincode || '')}
                    style={{ width: '100%', padding: '10px 14px', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '14px', color: isSubDistributor ? '#334155' : '#08267e', boxSizing: 'border-box', fontWeight: 600 }}
                  />
                </div>
              </div>

              <div className="settings-fields-row">
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                    {isSubDistributor ? 'Full Name *' : 'Contact Representative *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    style={{ width: '100%', padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '14px', boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                    {isSubDistributor ? 'Contact Phone Number *' : 'Dispatch Phone Number *'}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="10-digit mobile number"
                    maxLength={15}
                    value={phone}
                    onChange={(e) => setPhone(normalizeIndianMobile(e.target.value))}
                    style={{ width: '100%', padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '14px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              {!isSubDistributor && (
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                    Official Hub Dispatch Address
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={hubAddress}
                    onChange={(e) => setHubAddress(e.target.value)}
                    style={{ width: '100%', padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13.5px', fontFamily: 'inherit', boxSizing: 'border-box' }}
                    placeholder="Physical warehouse or depot address where local couriers pick up dispatches"
                  />
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px', paddingTop: '14px', borderTop: '1px solid #f1f5f9' }}>
                <button
                  type="submit"
                  className="quick-action-pill-btn"
                  style={{ padding: '10px 22px', fontSize: '14px', background: '#08267e', color: '#ffffff', border: 'none', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}
                >
                  <Save size={16} />
                  <span>{isSubDistributor ? 'Save Profile Settings' : 'Save Hub Profile'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Regional Fulfillment & Logistics Card */}
          <div className="admin-card settings-card" style={{ padding: '24px' }}>
            <div className="settings-card-header" style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: '#eef2ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Truck size={22} color="#08267e" />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                  Regional Fulfillment &amp; Logistics Rules
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '13px', color: '#64748b' }}>
                  Default regional courier partner, estimated delivery duration, delivery modes, and rack stock warning threshold
                </p>
              </div>
            </div>

            <div className="settings-body-form" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Preferred Courier Selection with Dropdown Indication & Manual Entry */}
              <div className="setting-field-group">
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                  Default Regional Courier Partner
                </label>
                <CustomDropdown
                  value={selectedCourierType}
                  onChange={handleCourierSelect}
                  options={[
                    { value: 'Blue Dart Express', label: 'Blue Dart Express (Priority Partner)' },
                    { value: '__CUSTOM__', label: 'Other / Custom Regional Courier (Enter Manually)' }
                  ]}
                  placeholder="Select Regional Courier Partner..."
                  fullWidth={true}
                />

                {/* Manual Courier Name Entry Option */}
                {selectedCourierType === '__CUSTOM__' && (
                  <div style={{ marginTop: '10px', padding: '12px 14px', background: '#f8fafc', borderRadius: '8px', border: '1.5px solid #08267e' }}>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#08267e', marginBottom: '6px' }}>
                      Enter Custom Courier / Transport Company Name
                    </label>
                    <input
                      type="text"
                      value={customCourierName}
                      onChange={handleCustomCourierChange}
                      placeholder="e.g. Navata Road Transport, KPN Parcel, Local Van Service..."
                      style={{
                        width: '100%',
                        padding: '9px 12px',
                        border: '1px solid #c7d2fe',
                        borderRadius: '6px',
                        fontSize: '13.5px',
                        color: '#0f172a',
                        background: '#ffffff',
                        boxSizing: 'border-box',
                        outline: 'none'
                      }}
                    />
                    <span style={{ fontSize: '11px', color: '#08267e', marginTop: '4px', display: 'block' }}>
                      This custom carrier name will be saved and printed on your territory customer receipts and dispatch tracking.
                    </span>
                  </div>
                )}

                <span style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px', display: 'block' }}>
                  Pre-selected when creating dispatch tracking for customers in your territory (PIN {distributor?.primaryPincode || '635002'}).
                </span>
              </div>

              {/* Estimated Delivery Duration with Dropdown Indication & Manual Entry */}
              <div className="setting-field-group">
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                  Estimated Delivery Duration
                </label>
                <input
                  type="text"
                  required
                  placeholder="10-digit mobile number"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => {
                    let digits = e.target.value.replace(/\D/g, '');
                    if (digits && !['6', '7', '8', '9'].includes(digits[0])) return;
                    setPhone(digits.slice(0, 10));
                  }}
                  style={{ width: '100%', padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '14px', boxSizing: 'border-box' }}
                />

                {/* Manual Delivery Duration Entry Option */}
                {selectedDurationType === '__CUSTOM_DURATION__' && (
                  <div style={{ marginTop: '10px', padding: '12px 14px', background: '#f0fdf4', borderRadius: '8px', border: '1.5px solid #16a34a' }}>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#15803d', marginBottom: '6px' }}>
                      Enter Custom Delivery Duration
                    </label>
                    <input
                      type="text"
                      value={customDurationValue}
                      onChange={handleCustomDurationChange}
                      placeholder="e.g. 2 - 4 Business Days, Within 36 Hours..."
                      style={{
                        width: '100%',
                        padding: '9px 12px',
                        border: '1px solid #86efac',
                        borderRadius: '6px',
                        fontSize: '13.5px',
                        color: '#0f172a',
                        background: '#ffffff',
                        boxSizing: 'border-box',
                        outline: 'none'
                      }}
                    />
                    <span style={{ fontSize: '11px', color: '#16a34a', marginTop: '4px', display: 'block' }}>
                      Displays as the estimated delivery timeline on the customer's checkout summary and order details.
                    </span>
                  </div>
                )}

                <span style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px', display: 'block' }}>
                  Standard delivery timeline communicated to customers ordering from this hub.
                </span>
              </div>

              {/* Doorstep Delivery Toggle */}
              <div className="setting-toggle-row" style={{ padding: '12px 0', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div className="setting-info-block" style={{ maxWidth: '80%' }}>
                  <div className="setting-title" style={{ fontSize: '13.5px', fontWeight: 600, color: '#0f172a' }}>
                    Doorstep Courier Delivery Service
                  </div>
                  <div className="setting-desc" style={{ fontSize: '12px', color: '#64748b' }}>
                    Enable direct parcel dispatch to customers' shipping addresses in your territory via {logisticsSettings.defaultCourierPartner}
                  </div>
                </div>
                <label className="switch" aria-label="Toggle Doorstep Courier Delivery">
                  <input
                    type="checkbox"
                    checked={logisticsSettings.doorstepDeliveryEnabled}
                    onChange={(e) => setLogisticsSettings(prev => ({ ...prev, doorstepDeliveryEnabled: e.target.checked }))}
                  />
                  <span className="slider round"></span>
                </label>
              </div>

              {/* Direct Hub Pickup Toggle */}
              <div className="setting-toggle-row" style={{ padding: '12px 0', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div className="setting-info-block" style={{ maxWidth: '80%' }}>
                  <div className="setting-title" style={{ fontSize: '13.5px', fontWeight: 600, color: '#0f172a' }}>
                    Direct Hub Pickup (Self-Pickup)
                  </div>
                  <div className="setting-desc" style={{ fontSize: '12px', color: '#64748b' }}>
                    Allow customers to collect packed items directly from your physical hub counter free of delivery charges
                  </div>
                </div>
                <label className="switch" aria-label="Toggle Direct Hub Pickup">
                  <input
                    type="checkbox"
                    checked={logisticsSettings.hubPickupEnabled}
                    onChange={(e) => setLogisticsSettings(prev => ({ ...prev, hubPickupEnabled: e.target.checked }))}
                  />
                  <span className="slider round"></span>
                </label>
              </div>

              {/* Local Rack Low-Stock Alert Limit */}
              <div className="setting-field-group" style={{ paddingTop: '14px', borderTop: '1px solid #f1f5f9' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                  Local Rack Low Stock Warning Limit (units)
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <input
                    type="number"
                    min="1"
                    max="500"
                    value={logisticsSettings.lowStockThreshold}
                    onChange={(e) => setLogisticsSettings(prev => ({ ...prev, lowStockThreshold: Math.max(1, parseInt(e.target.value) || 1) }))}
                    style={{
                      width: '100px',
                      padding: '8px 12px',
                      border: '1px solid #cbd5e1',
                      borderRadius: '8px',
                      fontSize: '14px',
                      color: '#0f172a',
                      fontWeight: 600
                    }}
                  />
                  <span style={{ fontSize: '12px', color: '#64748b' }}>
                    Alerts on regional inventory when physical rack units fall below this threshold.
                  </span>
                </div>
              </div>

              {/* Save Logistics Button */}
              <div style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '12px' }}>
                {isLogisticsSaved && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#16a34a', fontSize: '13px', fontWeight: 600 }}>
                    <Check size={16} />
                    <span>Logistics settings saved!</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleSaveLogistics}
                  disabled={isSavingLogistics}
                  className="admin-btn admin-btn-primary"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '9px 18px',
                    background: '#08267e',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    fontWeight: 600,
                    fontSize: '13.5px',
                    cursor: isSavingLogistics ? 'not-allowed' : 'pointer',
                    boxShadow: '0 2px 6px rgba(8, 38, 126, 0.25)'
                  }}
                >
                  <Save size={16} />
                  <span>{isSavingLogistics ? 'Saving...' : 'Save Store & Logistics Settings'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Real-Time Strong Audio Alerts Card */}
          <div className="admin-card settings-card" style={{ padding: '24px' }}>
            <div className="settings-card-header">
              <Volume2 size={22} color="#08267e" />
              <div>
                <h3>Real-Time Strong Audio Alerts</h3>
                <p>High-impact synthesizer chimes when orders and customer inquiries arrive</p>
              </div>
            </div>

            <div className="settings-body-form">
              <div className="setting-toggle-row">
                <div className="setting-info-block">
                  <div className="setting-title">New Order Arrival Chime</div>
                  <div className="setting-desc">Ascending 4-tone melodic fanfare (E5 &rarr; G#5 &rarr; B5 &rarr; E6) on new order placement</div>
                </div>
                <label className="switch" aria-label="Toggle New Order Arrival Chime">
                  <input
                    type="checkbox"
                    checked={effectiveSoundSettings.orderSoundEnabled}
                    onChange={(e) => updateSoundSetting('orderSoundEnabled', e.target.checked)}
                  />
                  <span className="slider round"></span>
                </label>
              </div>

              <div className="setting-toggle-row">
                <div className="setting-info-block">
                  <div className="setting-title">Customer Support Ticket Chime</div>
                  <div className="setting-desc">Urgent dual-pulse emergency alert (A5 &rarr; D6) when an inquiry is submitted</div>
                </div>
                <label className="switch" aria-label="Toggle Customer Support Ticket Chime">
                  <input
                    type="checkbox"
                    checked={effectiveSoundSettings.supportSoundEnabled}
                    onChange={(e) => updateSoundSetting('supportSoundEnabled', e.target.checked)}
                  />
                  <span className="slider round"></span>
                </label>
              </div>

              <div className="setting-field-group">
                <label>Chime Volume Level: <strong>{Math.round(effectiveSoundSettings.volume * 100)}%</strong></label>
                <input
                  type="range"
                  min="0.1"
                  max="1.0"
                  step="0.05"
                  value={effectiveSoundSettings.volume}
                  onChange={(e) => updateSoundSetting('volume', parseFloat(e.target.value))}
                  className="volume-slider"
                />
              </div>

              <div className="test-buttons-row">
                <button type="button" className="test-action-btn" onClick={handleTestOrderSound}>
                  <Volume2 size={15} />
                  <span>Test Order Sound Now</span>
                </button>
                <button type="button" className="test-action-btn" onClick={handleTestSupportSound}>
                  <Headphones size={15} />
                  <span>Test Support Sound Now</span>
                </button>
              </div>
            </div>
          </div>

          {/* Security & Account Session Card (At the End of the Page) */}
          <div className="admin-card settings-card" style={{ padding: '24px' }}>
            {/* Security & Password Reset via Email Procedure */}
            <div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', marginBottom: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <KeyRound size={17} color="#08267e" />
                  <span>Security &amp; Console Password</span>
                </div>
                <span style={{ fontSize: '11.5px', padding: '2px 8px', borderRadius: '12px', background: '#f0fdf4', color: '#16a34a', border: '1px solid #bbf7d0', fontWeight: 600 }}>
                  Email 2FA Protected
                </span>
              </div>

              {!showPasswordResetFlow ? (
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '14px', flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: '220px' }}>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '2px' }}>
                      Console Password Recovery Procedure
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>
                      To update your password, request a 6-digit verification code to registered email <strong>{distributor?.email || 'your official email'}</strong>.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleStartPasswordReset}
                    disabled={resetLoading}
                    style={{
                      background: '#ffffff',
                      color: '#08267e',
                      border: '1px solid #c7d2fe',
                      padding: '8px 16px',
                      borderRadius: '6px',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <Mail size={14} />
                    <span>{resetLoading ? 'Sending OTP...' : 'Send Password Reset OTP'}</span>
                  </button>
                </div>
              ) : (
                <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '16px' }}>
                  {resetError && (
                    <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '8px 12px', borderRadius: '6px', fontSize: '12.5px', marginBottom: '12px' }}>
                      {resetError}
                    </div>
                  )}
                  {resetSuccess && resetStep !== 3 && (
                    <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#15803d', padding: '8px 12px', borderRadius: '6px', fontSize: '12.5px', marginBottom: '12px' }}>
                      {resetSuccess}
                    </div>
                  )}

                  {resetStep === 2 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div style={{ fontSize: '12.5px', color: '#475569' }}>
                        Enter the 6-digit verification code sent to <strong>{distributor?.email}</strong> and choose a new password:
                      </div>
                      <div className="settings-fields-row">
                        <div>
                          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                            6-Digit OTP Code
                          </label>
                          <input
                            type="text"
                            maxLength={6}
                            placeholder="• • • • • •"
                            value={resetOtp}
                            onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, ''))}
                            style={{ width: '100%', padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '16px', fontWeight: 'bold', letterSpacing: '4px', textAlign: 'center', boxSizing: 'border-box' }}
                          />
                        </div>
                        <div>
                          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                            New Password (min 6 chars)
                          </label>
                          <div style={{ position: 'relative' }}>
                            <input
                              type={showResetPass ? 'text' : 'password'}
                              placeholder="Enter new password"
                              value={resetNewPass}
                              onChange={(e) => setResetNewPass(e.target.value)}
                              style={{ width: '100%', padding: '9px 36px 9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13.5px', boxSizing: 'border-box' }}
                            />
                            <button
                              type="button"
                              onClick={() => setShowResetPass(!showResetPass)}
                              style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
                            >
                              {showResetPass ? <EyeOff size={15} /> : <Eye size={15} />}
                            </button>
                          </div>
                        </div>
                        <div>
                          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                            Confirm New Password
                          </label>
                          <input
                            type={showResetPass ? 'text' : 'password'}
                            placeholder="Confirm new password"
                            value={resetConfirmPass}
                            onChange={(e) => setResetConfirmPass(e.target.value)}
                            style={{ width: '100%', padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13.5px', boxSizing: 'border-box' }}
                          />
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px' }}>
                        <button
                          type="button"
                          onClick={() => setShowPasswordResetFlow(false)}
                          style={{ background: 'none', border: 'none', color: '#64748b', fontSize: '12.5px', cursor: 'pointer' }}
                        >
                          Cancel
                        </button>
                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                          <button
                            type="button"
                            onClick={handleStartPasswordReset}
                            disabled={resendCooldown > 0 || resetLoading}
                            style={{ background: 'none', border: 'none', color: resendCooldown > 0 ? '#94a3b8' : '#08267e', fontSize: '12px', fontWeight: 600, cursor: resendCooldown > 0 ? 'default' : 'pointer' }}
                          >
                            {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend OTP'}
                          </button>
                          <button
                            type="button"
                            onClick={handleConfirmPasswordReset}
                            disabled={resetLoading || resetOtp.length !== 6 || resetNewPass.length < 6}
                            style={{ background: '#08267e', color: '#ffffff', border: 'none', padding: '8px 18px', borderRadius: '6px', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer' }}
                          >
                            {resetLoading ? 'Updating Password...' : 'Save New Password'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {resetStep === 3 && (
                    <div style={{ textAlign: 'center', padding: '10px 0' }}>
                      <CheckCircle2 size={32} color="#16a34a" style={{ margin: '0 auto 8px' }} />
                      <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                        Password Updated Successfully!
                      </div>
                      <div style={{ fontSize: '12.5px', color: '#64748b', marginTop: '4px', marginBottom: '12px' }}>
                        A confirmation notification has been sent via email to {distributor?.email}.
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowPasswordResetFlow(false)}
                        style={{ background: '#08267e', color: '#ffffff', border: 'none', padding: '6px 16px', borderRadius: '6px', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer' }}
                      >
                        Done
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Account Session & Sign Out */}
            {onLogout && (
              <div style={{ marginTop: '20px', paddingTop: '18px', borderTop: '1px solid #e2e8f0' }}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px',
                  background: '#fef2f2',
                  border: '1px solid #fee2e2',
                  borderRadius: '10px',
                  padding: '16px 18px'
                }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#991b1b', fontWeight: 700, fontSize: '14px', marginBottom: '4px' }}>
                      <LogOut size={16} color="#dc2626" />
                      <span>Hub Account Session</span>
                    </div>
                    <div style={{ fontSize: '12.5px', color: '#64748b', maxWidth: '380px', lineHeight: 1.4 }}>
                      Terminate current session and sign out of this Regional Logistics Hub console.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSignOutModal(true)}
                    style={{
                      padding: '9px 18px',
                      background: '#dc2626',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      fontWeight: 700,
                      fontSize: '13px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '7px',
                      boxShadow: '0 2px 8px rgba(220, 38, 38, 0.25)',
                      transition: 'background 0.2s ease'
                    }}
                    onMouseOver={(e) => e.currentTarget.style.background = '#b91c1c'}
                    onMouseOut={(e) => e.currentTarget.style.background = '#dc2626'}
                  >
                    <LogOut size={15} />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Authorized Territory Coverage & Model 1 Operations */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

          {isSubDistributor ? (
            /* Locked Hub Information for Temporary Substitute */
            <div className="admin-card substitute-locked-hub-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
                <Building2 size={20} color="#08267e" />
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                  Assigned Regional Hub Details (Locked)
                </h3>
              </div>

              <div style={{ background: '#f8fafc', padding: '14px 16px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '16px' }}>
                <div style={{ fontSize: '13.5px', marginBottom: '8px', color: '#1e293b' }}>
                  <strong>Parent Franchise:</strong> {distributor?.parentHubName || 'Regional Logistics Hub'}
                </div>
                <div style={{ fontSize: '13.5px', marginBottom: '8px', color: '#1e293b' }}>
                  <strong>Territory PIN Code:</strong> <span style={{ color: '#08267e', fontWeight: 700 }}>{distributor?.primaryPincode}</span>
                </div>
                <div style={{ fontSize: '13.5px', marginBottom: '8px', color: '#1e293b' }}>
                  <strong>Operational Role:</strong> Temporary Substitute (Standby Relief Manager)
                </div>
                <div style={{ fontSize: '13px', color: '#475569', lineHeight: 1.45 }}>
                  <strong>Warehouse Depot Address:</strong> {distributor?.hubAddress || 'Official Regional Depot'}
                </div>
              </div>

              <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', padding: '12px 14px', borderRadius: '8px', fontSize: '12.5px', color: '#047857', lineHeight: 1.5 }}>
                ✓ <strong>Shared Hub Franchise:</strong> When the Primary Distributor is on leave, you take full command of this hub's stock, orders, and pickups. The depot address, commission rates, and territory licenses are managed by the Primary Hub owner.
              </div>
            </div>
          ) : (
            <>
              {/* Model 1: Operational Status & Leave Delegation */}
              <div className="admin-card" style={{ padding: '24px', borderLeft: isOnLeave ? '4px solid #f59e0b' : '4px solid #10b981' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Calendar size={20} color={isOnLeave ? '#d97706' : '#059669'} />
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                      Operational Status &amp; Leave Delegation
                    </h3>
                  </div>
                  <span style={{
                    fontSize: '11.5px',
                    fontWeight: 700,
                    padding: '3px 8px',
                    borderRadius: '6px',
                    background: isOnLeave ? '#fef3c7' : '#dcfce7',
                    color: isOnLeave ? '#b45309' : '#15803d',
                    border: isOnLeave ? '1px solid #fde68a' : '1px solid #bbf7d0'
                  }}>
                    {isOnLeave ? '🌴 ON LEAVE' : '🟢 ACTIVE DUTY'}
                  </span>
                </div>

                <p style={{ fontSize: '13px', color: '#475569', lineHeight: 1.5, margin: '0 0 14px' }}>
                  {isOnLeave
                    ? `Hub operations are currently delegated to ${selectedDelegatee || 'Co-Manager'}. Dispatches and customer pickups are being fulfilled under shared stock.`
                    : 'Primary manager is on active duty. Dispatches and pickups are running normally under SLA.'}
                </p>

                {isOnLeave && (
                  <div style={{ background: '#fef3c7', border: '1px solid #fde68a', padding: '11px 14px', borderRadius: '8px', fontSize: '13px', color: '#92400e', marginBottom: '14px' }}>
                    <div style={{ fontWeight: 700, marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span>🌴 Stated Reason for Leave:</span>
                    </div>
                    <div style={{ color: '#78350f', fontWeight: 600 }}>
                      {currentLeaveReason || distributor?.leaveReason || 'Personal / Family Leave'}
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {teamData?.coManagers && teamData.coManagers.length > 0 && (
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                        Designated Co-Manager / Standby Delegate
                      </label>
                      <CustomDropdown
                        value={selectedDelegatee}
                        onChange={(val) => setSelectedDelegatee(val)}
                        options={teamData.coManagers.map(c => ({
                          value: c.contactPerson || c.businessName,
                          label: c.contactPerson || c.businessName,
                          sublabel: c.email
                        }))}
                        placeholder="Select Co-Manager / Standby Delegate"
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleToggleLeave}
                    disabled={isUpdatingLeave}
                    style={{
                      padding: '10px 16px',
                      borderRadius: '8px',
                      border: 'none',
                      background: isOnLeave ? '#10b981' : '#f59e0b',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '13.5px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      marginTop: '4px'
                    }}
                  >
                    {isUpdatingLeave ? (
                      <RefreshCw size={16} className="animate-spin" />
                    ) : isOnLeave ? (
                      <>
                        <CheckCircle2 size={16} />
                        <span>Resume Active Duty (End Leave)</span>
                      </>
                    ) : (
                      <>
                        <Calendar size={16} />
                        <span>Take Leave &amp; Delegate Hub to Co-Manager</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Model 1: Hub Co-Managers & Shared Staff */}
              <div className="admin-card" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
                  <Users size={20} color="#08267e" />
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                    Hub Co-Managers (Model 1: Shared Hub)
                  </h3>
                </div>
                <p style={{ fontSize: '12.5px', color: '#64748b', margin: '0 0 14px', lineHeight: 1.5 }}>
                  Authorized managers who share the <strong>exact same physical inventory</strong>, customer directory, and order queues for PIN <strong>{distributor?.primaryPincode}</strong>:
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {/* Primary Manager */}
                  <div style={{ padding: '10px 14px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                          {teamData?.primaryManager?.contactPerson || distributor?.contactPerson || 'Primary Manager'}
                        </span>
                        <span style={{ fontSize: '10.5px', background: '#eef2ff', color: '#08267e', padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>
                          PRIMARY FRANCHISE
                        </span>
                      </div>
                      <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                        {teamData?.primaryManager?.email || distributor?.email}
                      </span>
                    </div>
                    <span style={{ fontSize: '11px', color: '#08267e', fontWeight: 600 }}>Hub Owner</span>
                  </div>

                  {/* Co-Managers */}
                  {teamData?.coManagers && teamData.coManagers.length > 0 ? (
                    teamData.coManagers.map(sub => {
                      const subStatus = String(sub.status || '').toUpperCase();
                      const isPending = subStatus === 'PENDING_APPROVAL';
                      const isRejected = subStatus === 'REJECTED';
                      return (
                        <div
                          key={sub.distributorId}
                          style={{
                            padding: '10px 14px',
                            background: isPending ? '#fffbeb' : (isRejected ? '#fef2f2' : '#ecfdf5'),
                            borderRadius: '8px',
                            border: `1px solid ${isPending ? '#fde68a' : (isRejected ? '#fecaca' : '#a7f3d0')}`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '10px',
                            flexWrap: 'wrap'
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '13px', fontWeight: 700, color: isPending ? '#92400e' : (isRejected ? '#991b1b' : '#065f46') }}>
                                {sub.contactPerson || sub.businessName}
                              </span>
                              <span style={{ fontSize: '10.5px', background: isPending ? '#fef3c7' : (isRejected ? '#fee2e2' : '#d1fae5'), color: isPending ? '#b45309' : (isRejected ? '#dc2626' : '#047857'), padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>
                                {isPending ? 'PENDING SUPER ADMIN APPROVAL' : (isRejected ? 'DECLINED' : 'CO-MANAGER')}
                              </span>
                            </div>
                            <span style={{ fontSize: '11.5px', color: isPending ? '#b45309' : (isRejected ? '#b91c1c' : '#047857') }}>
                              {sub.email} &bull; {sub.phone}
                            </span>
                          </div>
                          <span style={{ fontSize: '11px', color: isPending ? '#b45309' : (isRejected ? '#dc2626' : '#059669'), fontWeight: 700 }}>
                            {isPending ? 'Awaiting Permission' : (isRejected ? 'Access Denied' : 'Shared Stock')}
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ padding: '14px', background: '#f8fafc', borderRadius: '10px', border: '1px dashed #cbd5e1', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ textAlign: 'center', fontSize: '12px', color: '#64748b' }}>
                        No substitute / co-manager onboarded for this PIN yet. Share the self-registration link via WhatsApp / Email so they can apply, or submit details below (requires Super Admin approval).
                      </div>
                      {(() => {
                        const hubName = distributor?.businessName || `Hub ${distId}`;
                        const pin = distributor?.primaryPincode || '';
                        const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
                        const adminOrigin = isLocal
                          ? (import.meta.env.VITE_ADMIN_URL || 'https://atomy-india-admin.vercel.app').replace(/\/+$/, '')
                          : window.location.origin;
                        const subInviteUrl = `${adminOrigin}/?subInvite=1&hubId=${encodeURIComponent(distId)}&hubName=${encodeURIComponent(hubName)}&pin=${encodeURIComponent(pin)}&hubAddress=${encodeURIComponent(hubAddress || distributor?.hubAddress || '')}`;
                        const shareMsg = `You are invited to join ${hubName} (PIN: ${pin}) as Co-Manager / Substitute on Forge India Connect.\nFill out the form to request Super Admin access:\n${subInviteUrl}`;
                        return (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' }}>
                            <a
                              href={`https://wa.me/?text=${encodeURIComponent(shareMsg)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ padding: '8px 12px', borderRadius: '8px', background: '#16a34a', color: '#fff', fontSize: '12px', fontWeight: 700, textDecoration: 'none' }}
                            >
                              Send via WhatsApp
                            </a>
                            <a
                              href={`mailto:?subject=${encodeURIComponent(`Co-Manager Invite — ${hubName}`)}&body=${encodeURIComponent(shareMsg)}`}
                              style={{ padding: '8px 12px', borderRadius: '8px', background: '#0284c7', color: '#fff', fontSize: '12px', fontWeight: 700, textDecoration: 'none' }}
                            >
                              Send via Email
                            </a>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await navigator.clipboard?.writeText(subInviteUrl);
                                  if (propShowToast) propShowToast('Substitute invite link copied!', 'success');
                                } catch {}
                              }}
                              style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', color: '#0f172a', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                            >
                              Copy Invite Link
                            </button>
                          </div>
                        );
                      })()}
                      {!showInviteSubForm ? (
                        <button
                          type="button"
                          onClick={() => setShowInviteSubForm(true)}
                          style={{
                            alignSelf: 'center',
                            padding: '9px 16px',
                            borderRadius: '8px',
                            border: 'none',
                            background: '#08267e',
                            color: '#ffffff',
                            fontSize: '12.5px',
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          + Invite Your Substitute
                        </button>
                      ) : (
                        <form onSubmit={handleInviteSubstituteSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
                          <input
                            type="text"
                            required
                            placeholder="Substitute Full Name"
                            value={subInviteForm.contactPerson}
                            onChange={(e) => setSubInviteForm(prev => ({ ...prev, contactPerson: e.target.value }))}
                            style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                          />
                          <input
                            type="email"
                            required
                            placeholder="Substitute Email Address"
                            value={subInviteForm.email}
                            onChange={(e) => setSubInviteForm(prev => ({ ...prev, email: e.target.value }))}
                            style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                          />
                          <input
                            type="tel"
                            required
                            placeholder="10-digit Mobile Number"
                            value={subInviteForm.phone}
                            onChange={(e) => setSubInviteForm(prev => ({ ...prev, phone: e.target.value }))}
                            style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                          />
                          <input
                            type="text"
                            placeholder="Login Password (default: Admin@123)"
                            value={subInviteForm.password}
                            onChange={(e) => setSubInviteForm(prev => ({ ...prev, password: e.target.value }))}
                            style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                          />
                          <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                            <button
                              type="submit"
                              disabled={invitingSub}
                              style={{ flex: 1, padding: '9px 12px', borderRadius: '8px', border: 'none', background: '#08267e', color: '#fff', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}
                            >
                              {invitingSub ? 'Submitting...' : 'Send for Super Admin Approval'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowInviteSubForm(false)}
                              style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', color: '#475569', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer' }}
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Card: Managed Territory PINs */}
          <div className="admin-card" style={{ padding: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
              <MapPin size={20} color="#08267e" />
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                Authorized PIN Code Zone
              </h3>
            </div>
            <p style={{ fontSize: '12.5px', color: '#64748b', margin: '0 0 16px' }}>
              Your Regional Hub is the exclusive fulfillment center for all consumer orders placed in your assigned Indian postal territory:
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 14px',
                  background: '#eef2ff',
                  color: '#08267e',
                  borderRadius: '8px',
                  fontSize: '13.5px',
                  fontWeight: 700,
                  border: '1px solid #c7d2fe'
                }}
              >
                <MapPin size={15} color="#08267e" />
                <span>PIN: {distributor?.primaryPincode || '110001'} ({distributor?.city || 'Regional Hub'}, {distributor?.state || 'India'})</span>
              </div>
            </div>

            <div style={{ marginTop: '16px', padding: '12px 14px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                Territory expansions or additional PIN code assignments must be approved by the Atomy India Super Administrator.
              </span>
            </div>
          </div>

          {/* Card: Verification Badge */}
          <div className="admin-card" style={{ padding: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
              <ShieldCheck size={20} color="#16a34a" />
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                Verified Partner Status
              </h3>
            </div>
            <div style={{ fontSize: '13px', color: '#475569', lineHeight: 1.6 }}>
              This account holds verified Regional Logistics Distributor status under Atomy India. Commission payouts are automatically credited per delivery confirmation.
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '14px', color: '#16a34a', fontWeight: 700, fontSize: '13px' }}>
              <CheckCircle2 size={16} />
              <span>Full SLA Dispatch Clearance Active</span>
            </div>
          </div>

        </div>
      </div>

      {/* Sign Out Confirmation Modal */}
      {showSignOutModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '20px'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            maxWidth: '440px',
            width: '100%',
            padding: '28px',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.2)',
            animation: 'fadeIn 0.2s ease-out'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
              <div style={{
                width: '44px',
                height: '44px',
                borderRadius: '50%',
                background: '#fee2e2',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#dc2626',
                flexShrink: 0
              }}>
                <LogOut size={22} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>
                  Confirm Sign Out
                </h3>
                <span style={{ fontSize: '12.5px', color: '#64748b' }}>
                  Regional Hub Logistics Console
                </span>
              </div>
            </div>

            <p style={{ fontSize: '14px', color: '#475569', lineHeight: 1.5, margin: '0 0 24px 0' }}>
              Are you sure you want to sign out? You will need to log back in with your PIN credentials to access hub inventory and orders.
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setShowSignOutModal(false)}
                style={{
                  padding: '9px 18px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#475569',
                  fontWeight: 600,
                  fontSize: '13.5px',
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSignOutModal(false);
                  if (onLogout) onLogout();
                }}
                style={{
                  padding: '9px 20px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#dc2626',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '13.5px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 2px 8px rgba(220, 38, 38, 0.25)'
                }}
              >
                <LogOut size={15} />
                <span>Yes, Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Take Leave & Reason Modal */}
      {showLeaveModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '20px'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            maxWidth: '500px',
            width: '100%',
            padding: '28px',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.2)',
            animation: 'fadeIn 0.2s ease-out'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
              <div style={{
                width: '44px',
                height: '44px',
                borderRadius: '50%',
                background: '#fef3c7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#d97706',
                flexShrink: 0
              }}>
                <Calendar size={22} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>
                  Specify Reason for Taking Leave
                </h3>
                <span style={{ fontSize: '12.5px', color: '#64748b' }}>
                  Handover Hub to Co-Manager ({selectedDelegatee || 'Designated Co-Manager'})
                </span>
              </div>
            </div>

            <p style={{ fontSize: '13px', color: '#475569', lineHeight: 1.5, margin: '0 0 18px 0' }}>
              When you take leave, hub dispatch authority and live order alerts will immediately unlock for your Co-Manager. Please specify the reason for record and compliance:
            </p>

            <form onSubmit={handleConfirmTakeLeave}>
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                  Leave Category *
                </label>
                <CustomDropdown
                  value={leaveReasonCategory}
                  onChange={(val) => setLeaveReasonCategory(val)}
                  options={[
                    '🌴 Personal / Family Leave',
                    '🏥 Medical / Health Emergency',
                    '✈️ Vacation / Scheduled Time Off',
                    '🎓 Official Atomy Training & Conferences',
                    '🛠️ Facility / Depot Maintenance',
                    '🚗 Urgent Travel / Out of Station',
                    '📋 Other Operational Reason'
                  ]}
                  triggerStyle={{ background: '#f8fafc' }}
                />
              </div>

              <div style={{ marginBottom: '22px' }}>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                  Additional Notes / Specific Reason (Optional)
                </label>
                <textarea
                  rows={3}
                  value={leaveReasonNotes}
                  onChange={(e) => setLeaveReasonNotes(e.target.value)}
                  placeholder="e.g. Attending Atomy India regional leadership summit in Chennai from 11th to 14th Nov..."
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '13px',
                    color: '#0f172a',
                    fontFamily: 'inherit',
                    resize: 'vertical',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setShowLeaveModal(false)}
                  style={{
                    padding: '9px 18px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#475569',
                    fontWeight: 600,
                    fontSize: '13.5px',
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingLeave}
                  style={{
                    padding: '9px 20px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#f59e0b',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '13.5px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 2px 8px rgba(245, 158, 11, 0.25)'
                  }}
                >
                  {isUpdatingLeave ? (
                    <RefreshCw size={15} className="animate-spin" />
                  ) : (
                    <Calendar size={15} />
                  )}
                  <span>Confirm &amp; Delegate Hub</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
