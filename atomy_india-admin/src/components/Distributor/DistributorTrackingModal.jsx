import React, { useState, useEffect } from 'react';
import {
  Truck,
  X,
  AlertCircle,
  Building2,
  CheckCircle2,
  ShieldCheck,
  KeyRound,
  Mail,
  RefreshCw,
  Send,
  Clock,
  User,
  Phone,
  Check,
  MapPin,
  ExternalLink,
  Map as MapIcon
} from 'lucide-react';
import DeliveryStatusStepper from '../Orders/DeliveryStatusStepper';
import CustomDropdown from '../common/CustomDropdown';
import { sendPickupOtp, verifyPickupOtp } from '../../services/distributorService';
import '../Admin/AdminDashboard.css';
import './DistributorTrackingModal.css';

export default function DistributorTrackingModal({ order, distributor, onClose, onUpdateSuccess }) {
  const getInitialCourier = () => {
    if (order?.tracking?.courierPartner) return order.tracking.courierPartner;
    if (order?.courier && !order.courier.includes('(Assigned)')) return order.courier;
    if (distributor?.defaultCourierPartner) return distributor.defaultCourierPartner;
    try {
      const distId = distributor?.effectiveHubId || distributor?.distributorId || order?.assignedDistributorId;
      if (distId) {
        const cached = localStorage.getItem(`atomy_hub_logistics_${distId}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed.defaultCourierPartner) return parsed.defaultCourierPartner;
        }
      }
    } catch { }
    return 'Blue Dart Express';
  };

  const [courierPartner, setCourierPartner] = useState(getInitialCourier);
  const isPickup = Boolean(
    order && (
      order.fulfillmentType === 'STORE_PICKUP' ||
      order.shippingMethod === 'STORE_PICKUP' ||
      order.isPickup === true ||
      (order.pickupStatus && order.pickupStatus !== 'NONE') ||
      (typeof order.shippingAddress === 'string' && order.shippingAddress.toLowerCase().includes('direct store pickup')) ||
      (order.hubName && !order.courier)
    )
  );

  const resolveDynamicLocation = (ord, dist, pickup) => {
    const existing = ord?.tracking?.currentLocation;
    const isHardcodedGurugram = existing && (
      existing.toLowerCase().includes('gurugram') ||
      existing.toLowerCase().includes('order processing center')
    );

    // If existing tracking location has a real custom update that isn't the Gurugram default, respect it
    if (existing && !isHardcodedGurugram) {
      return existing;
    }

    if (pickup) {
      const hubName = dist?.businessName || dist?.hubName || ord?.assignedDistributorName || ord?.hubName;
      const hubAddr = dist?.hubAddress || ord?.hubAddress;
      const pin = dist?.primaryPincode || ord?.pincode || '635002';

      if (hubName && hubAddr) {
        return `${hubName} — ${hubAddr}`;
      }
      if (hubAddr) {
        return `${hubAddr}`;
      }
      if (hubName) {
        return `${hubName} Counter (PIN: ${pin})`;
      }
      return `Regional Hub Pickup Counter (PIN: ${pin})`;
    }

    // Standard courier delivery
    const distName = dist?.businessName || dist?.hubName || ord?.assignedDistributorName;
    const city = dist?.city || ord?.city || 'Regional';
    const pin = dist?.primaryPincode || ord?.pincode || '635002';
    return `${distName ? distName + ' — ' : ''}${city} Logistics Hub (PIN: ${pin})`;
  };

  const resolveVerificationNote = (ord, dist) => {
    if (ord?.pickupNote) return ord.pickupNote;
    const hubName = dist?.businessName || dist?.hubName || ord?.assignedDistributorName || ord?.hubName || 'Hub';
    return `Verified Customer at ${hubName} Counter via OTP`;
  };

  const [verificationNote, setVerificationNote] = useState(() =>
    resolveVerificationNote(order, distributor)
  );

  const [currentLocation, setCurrentLocation] = useState(() =>
    resolveDynamicLocation(order, distributor, isPickup)
  );

  const [trackingNumber, setTrackingNumber] = useState(
    order?.tracking?.trackingNumber || order?.trackingNumber || (isPickup ? `PICKUP-${order?.orderId || order?.id || 'COUNTER'}` : '')
  );

  const resolveStatus = (ord) => {
    return ord?.orderStatus || ord?.status || ord?.tracking?.currentStatus || 'PLACED';
  };

  const [currentStatus, setCurrentStatus] = useState(() => resolveStatus(order));

  // OTP State Management for Hub Counter Handover
  const [otpValue, setOtpValue] = useState('');
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [maskedEmail, setMaskedEmail] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpSuccessMessage, setOtpSuccessMessage] = useState('');
  const [otpErrorMessage, setOtpErrorMessage] = useState('');
  const [isOtpVerified, setIsOtpVerified] = useState(
    Boolean(
      order?.pickupVerifiedAt ||
      order?.pickupStatus === 'COLLECTED' ||
      resolveStatus(order) === 'DELIVERED'
    )
  );

  useEffect(() => {
    let timer;
    if (otpCooldown > 0) {
      timer = setInterval(() => {
        setOtpCooldown((c) => Math.max(0, c - 1));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [otpCooldown]);

  useEffect(() => {
    if (order) {
      const resolved = resolveStatus(order);
      setCurrentStatus(resolved);
      setIsOtpVerified(
        Boolean(
          order?.pickupVerifiedAt ||
          order?.pickupStatus === 'COLLECTED' ||
          resolved === 'DELIVERED'
        )
      );
      if (order?.tracking?.courierPartner || order?.courier) {
        setCourierPartner(order?.tracking?.courierPartner || order?.courier);
      }
      if (order?.tracking?.trackingNumber || order?.trackingNumber) {
        setTrackingNumber(order?.tracking?.trackingNumber || order?.trackingNumber);
      }
      const resolvedLoc = resolveDynamicLocation(order, distributor, isPickup);
      if (order?.tracking?.currentLocation) {
        const isHardcodedGurugram = order.tracking.currentLocation.toLowerCase().includes('gurugram') ||
          order.tracking.currentLocation.toLowerCase().includes('order processing center');
        if (!isHardcodedGurugram) {
          setCurrentLocation(order.tracking.currentLocation);
        } else {
          setCurrentLocation(resolvedLoc);
        }
      } else {
        setCurrentLocation(resolvedLoc);
      }
      if (order?.pickupNote) {
        setVerificationNote(order.pickupNote);
      } else {
        setVerificationNote(resolveVerificationNote(order, distributor));
      }
      if (order?.estimatedDeliveryDate || order?.estimatedDelivery) {
        setEstimatedDelivery(order.estimatedDeliveryDate || order.estimatedDelivery);
      }
    }
  }, [order?.orderStatus, order?.status, order?.tracking?.currentStatus, order?.orderId, order?.id, distributor?.hubAddress, distributor?.businessName]);

  const [estimatedDelivery, setEstimatedDelivery] = useState(
    order?.estimatedDeliveryDate || order?.estimatedDelivery || 'Within 2 Days (Nearby Hub)'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showAreaMap, setShowAreaMap] = useState(false);

  const deliveryAddressQuery = (() => {
    const addr = order?.shippingAddress;
    let rawStreet = '';
    if (addr && typeof addr === 'object') {
      rawStreet = String(addr.address || addr.fullAddress || addr.street || addr.addressLine1 || addr.line1 || '').trim();
    } else if (typeof addr === 'string' && addr.trim()) {
      rawStreet = addr.trim();
    } else if (order?.address && typeof order.address === 'object') {
      rawStreet = String(order.address.address || order.address.fullAddress || order.address.street || '').trim();
    }
    const areaCity = (addr && typeof addr === 'object' ? addr.city : '') || order?.city || distributor?.city || '';
    const areaState = (addr && typeof addr === 'object' ? addr.state : '') || order?.state || distributor?.state || '';
    const areaPin = (addr && typeof addr === 'object' ? addr.pincode : '') || order?.pincode || distributor?.primaryPincode || '';

    return [
      rawStreet.length >= 3 ? rawStreet : '',
      areaCity,
      areaState,
      areaPin,
      'India'
    ].filter(Boolean).join(', ');
  })();

  const hubOriginQuery = [
    distributor?.hubAddress,
    distributor?.city || order?.city,
    distributor?.state || order?.state,
    distributor?.primaryPincode || order?.pincode,
    'India'
  ].filter(Boolean).join(', ');

  const googleMapsDirectionsUrl = deliveryAddressQuery
    ? `https://www.google.com/maps/dir/?api=1&${hubOriginQuery ? `origin=${encodeURIComponent(hubOriginQuery)}&` : ''}destination=${encodeURIComponent(deliveryAddressQuery)}&travelmode=driving`
    : '';
  const googleMapsEmbedUrl = deliveryAddressQuery
    ? (hubOriginQuery
      ? `https://maps.google.com/maps?saddr=${encodeURIComponent(hubOriginQuery)}&daddr=${encodeURIComponent(deliveryAddressQuery)}&output=embed`
      : `https://maps.google.com/maps?q=${encodeURIComponent(deliveryAddressQuery)}&t=&z=15&ie=UTF8&iwloc=&output=embed`)
    : '';

  const customCourier = distributor?.defaultCourierPartner && distributor.defaultCourierPartner !== 'Blue Dart Express'
    ? distributor.defaultCourierPartner
    : null;

  const courierOptions = customCourier
    ? ['Blue Dart Express', customCourier, 'Other Courier (Manual Entry)']
    : ['Blue Dart Express', 'Other Courier (Manual Entry)'];

  // Trigger customer's fixed 4-digit PIN delivery to customer's registered email via Brevo
  const handleSendOtp = async () => {
    setOtpErrorMessage('');
    setOtpSuccessMessage('');
    setIsSendingOtp(true);
    try {
      const orderId = order.orderId || order.id;
      const distId = distributor?.distributorId || distributor?.id || order?.assignedDistributorId;
      const res = await sendPickupOtp(orderId, distId);
      setOtpSent(true);
      setMaskedEmail(res.maskedEmail || order.customerEmail || 'registered email');
      setOtpSuccessMessage(res.message || `Customer's fixed 4-digit PIN sent to ${res.maskedEmail || order.customerEmail}`);
      setOtpCooldown(30); // 30-second cooldown
    } catch (err) {
      setOtpErrorMessage(err.message || 'Failed to send PIN to customer email. Please try again.');
    } finally {
      setIsSendingOtp(false);
    }
  };

  // Verify entered 4-digit customer PIN against backend
  const handleVerifyOtp = async () => {
    const cleanOtp = otpValue.trim();
    if (!cleanOtp || cleanOtp.length !== 4) {
      setOtpErrorMessage('Please enter the customer\'s 4-digit delivery/pickup PIN.');
      return;
    }
    setOtpErrorMessage('');
    setIsVerifyingOtp(true);
    try {
      const orderId = order.orderId || order.id;
      const distId = distributor?.distributorId || distributor?.id || order?.assignedDistributorId;
      const res = await verifyPickupOtp(orderId, cleanOtp, distId);

      setIsOtpVerified(true);
      setCurrentStatus('DELIVERED');
      setOtpSuccessMessage('✅ 4-Digit Customer PIN Verified! Handover recorded.');

      if (onUpdateSuccess) {
        await onUpdateSuccess(orderId, {
          orderStatus: 'DELIVERED',
          currentStatus: 'DELIVERED',
          ...(isPickup ? { pickupStatus: 'COLLECTED' } : {}),
          pickupVerifiedAt: new Date().toISOString(),
          pickupVerifiedBy: distId,
          ...(res.order || {})
        });
      }
    } catch (err) {
      setOtpErrorMessage(err.message || 'Invalid 4-digit customer PIN. Please re-check.');
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!isPickup && !trackingNumber.trim()) {
      setErrorMsg('Please provide a valid AWB / Tracking number.');
      return;
    }

    // Anti-False Handover Enforcement: If marking DELIVERED, 4-digit customer PIN MUST be verified
    if (currentStatus === 'DELIVERED' && !isOtpVerified) {
      setErrorMsg('⚠️ Anti-Fraud Protection: Handover requires the customer\'s 4-digit PIN verification first.');
      return;
    }

    setIsSubmitting(true);
    try {
      const cleanTracking = isPickup
        ? (trackingNumber.trim() || `PICKUP-${order?.orderId || order?.id || 'HUB'}`)
        : trackingNumber.trim();
      const cleanCourier = isPickup
        ? 'Regional Hub Self-Pickup'
        : courierPartner.trim();

      const payload = {
        courierPartner: cleanCourier,
        trackingNumber: cleanTracking,
        currentStatus,
        orderStatus: currentStatus,
        pickupStatus: currentStatus === 'DELIVERED' ? 'COLLECTED' : currentStatus === 'READY_FOR_PICKUP' ? 'READY_FOR_PICKUP' : 'PENDING_PACKING',
        initialLocation: currentLocation.trim(),
        currentLocation: currentLocation.trim(),
        estimatedDelivery: isPickup ? 'Direct Counter Pickup' : estimatedDelivery.trim(),
        pickupNote: isPickup ? verificationNote.trim() : null
      };

      onClose();
      if (onUpdateSuccess) {
        await onUpdateSuccess(order.orderId || order.id, payload);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update tracking details.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop-overlay tracking-modal-overlay" onClick={onClose} style={{ zIndex: 10000000 }}>
      <div className="atomy-modal-box wide" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '880px', width: '95%' }}>
        <div className="atomy-modal-header">
          <div className="modal-title-cluster">
            {isPickup ? (
              <>
                <Building2 size={22} color="#16a34a" />
                <div>
                  <h3 style={{ color: '#15803d' }}>Hub Self-Pickup Handover: {order?.orderId || order?.id}</h3>
                  <div style={{ fontSize: '11px', color: '#166534', fontWeight: 600 }}>In-Store Customer Counter Handover</div>
                </div>
              </>
            ) : (
              <>
                <Truck size={20} color="#08267e" />
                <h3>Shipment Tracking: {order?.orderId || order?.id}</h3>
              </>
            )}
          </div>
          <button className="atomy-modal-close" onClick={onClose} type="button" title="Close">
            &times;
          </button>
        </div>

        <form onSubmit={handleSubmit} className="atomy-modal-body" style={{ padding: '24px 28px' }}>
          {isPickup && (
            <div style={{
              padding: '14px 18px',
              background: '#f0fdf4',
              border: '1.5px solid #86efac',
              borderRadius: '10px',
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Building2 size={24} color="#16a34a" />
                <div>
                  <strong style={{ color: '#15803d', fontSize: '13.5px' }}>Hub Store Self-Pickup Order</strong>
                  <div style={{ fontSize: '12px', color: '#334155', marginTop: '2px' }}>
                    Customer collects parcel directly at your hub counter. Handover requires the customer's 4-digit personal PIN.
                  </div>
                </div>
              </div>
              <div style={{
                background: isOtpVerified ? '#dcfce7' : '#fef3c7',
                color: isOtpVerified ? '#166534' : '#92400e',
                border: `1px solid ${isOtpVerified ? '#86efac' : '#fde68a'}`,
                padding: '4px 10px',
                borderRadius: '6px',
                fontSize: '11.5px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}>
                {isOtpVerified ? <Check size={13} /> : <ShieldCheck size={13} />}
                {isOtpVerified ? 'OTP VERIFIED & HANDED OVER' : 'OTP HANDOVER PENDING'}
              </div>
            </div>
          )}

          {errorMsg && (
            <div style={{ padding: '10px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', color: '#b91c1c', fontSize: '13px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertCircle size={16} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Customer Contact & Verification Strip for Counter Staff */}
          {isPickup && (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '12px',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '12px 16px',
              marginBottom: '16px'
            }}>
              <div>
                <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Customer Name</div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                  <User size={13} color="#08267e" />
                  {order?.customerName || order?.user?.fullName || order?.shippingName || 'Customer'}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Registered Email (For OTP)</div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                  <Mail size={13} color="#08267e" />
                  {order?.customerEmail || 'No email attached'}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Phone Number</div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                  <Phone size={13} color="#08267e" />
                  {order?.customerPhone || order?.shippingPhone || order?.phone || 'Not provided'}
                </div>
              </div>
            </div>
          )}

          {/* Live Animated Delivery Stepper matching Customer & Super Admin Experience */}
          <DeliveryStatusStepper
            order={{
              ...order,
              orderStatus: currentStatus,
              status: currentStatus,
              courier: courierPartner,
              trackingNumber: trackingNumber,
              tracking: {
                ...(order?.tracking || {}),
                courierPartner: courierPartner,
                trackingNumber: trackingNumber,
                currentStatus: currentStatus,
                currentLocation: currentLocation,
                estimatedDelivery: estimatedDelivery
              }
            }}
          />

          {/* Shipping / Pickup Stage Update */}
          {isPickup ? (
            <>
              {/* Counter Handover Anti-False Pickup OTP Verification Box */}
              <div style={{
                marginTop: '18px',
                marginBottom: '18px',
                border: '1.5px solid #86efac',
                borderRadius: '10px',
                background: '#ffffff',
                overflow: 'hidden',
                boxShadow: '0 4px 14px rgba(22, 163, 74, 0.08)'
              }}>
                <div style={{
                  padding: '12px 18px',
                  background: 'linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%)',
                  borderBottom: '1px solid #bbf7d0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ShieldCheck size={18} color="#15803d" />
                    <strong style={{ fontSize: '13.5px', color: '#15803d' }}>
                      Counter Handover OTP Verification (Anti-Fraud Security)
                    </strong>
                  </div>
                  <span style={{ fontSize: '11px', background: '#dcfce7', color: '#166534', padding: '3px 8px', borderRadius: '4px', fontWeight: 700 }}>
                    Strict Identity Check
                  </span>
                </div>

                <div style={{ padding: '16px 18px' }}>
                  {isOtpVerified ? (
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '12px 16px',
                      background: '#f0fdf4',
                      border: '1.5px solid #86efac',
                      borderRadius: '8px',
                      color: '#15803d'
                    }}>
                      <CheckCircle2 size={24} color="#16a34a" />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '14px' }}>Parcel Handover Confirmed &amp; Delivered</div>
                        <div style={{ fontSize: '12px', color: '#334155', marginTop: '2px' }}>
                          Customer identity successfully verified via 6-digit Email OTP. Status is Stage 4: DELIVERED.
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div style={{ fontSize: '12.5px', color: '#475569', marginBottom: '14px' }}>
                        Ask the customer for their <strong>4-digit permanent delivery/pickup PIN</strong> and enter it below. If the customer forgot their PIN, click <strong>Send Fixed PIN to Email</strong> to email it to <strong>{order?.customerEmail}</strong>.
                      </div>

                      <div style={{
                        background: '#f8fafc',
                        border: '1.5px dashed #08267e',
                        borderRadius: '8px',
                        padding: '14px 18px'
                      }}>
                        {otpSent && (
                          <div style={{ fontSize: '12px', color: '#08267e', fontWeight: 600, marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Mail size={14} />
                            Fixed 4-digit PIN sent to {maskedEmail || order?.customerEmail}. Ask customer for their PIN:
                          </div>
                        )}

                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <input
                            type="text"
                            value={otpValue}
                            onChange={(e) => setOtpValue(e.target.value.replace(/\D/g, '').slice(0, 4))}
                            placeholder="4-digit PIN"
                            maxLength={4}
                            autoFocus
                            style={{
                              width: '150px',
                              padding: '10px 14px',
                              fontSize: '18px',
                              letterSpacing: '6px',
                              fontWeight: 800,
                              textAlign: 'center',
                              fontFamily: 'monospace',
                              border: '2px solid #08267e',
                              borderRadius: '8px',
                              outline: 'none',
                              background: '#ffffff',
                              color: '#0f172a'
                            }}
                          />

                          <button
                            type="button"
                            onClick={handleVerifyOtp}
                            disabled={isVerifyingOtp || otpValue.trim().length !== 4}
                            style={{
                              background: otpValue.trim().length === 4 ? '#16a34a' : '#94a3b8',
                              color: '#ffffff',
                              border: 'none',
                              borderRadius: '8px',
                              padding: '10px 20px',
                              fontSize: '13.5px',
                              fontWeight: 700,
                              cursor: (isVerifyingOtp || otpValue.trim().length !== 4) ? 'not-allowed' : 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '8px'
                            }}
                          >
                            {isVerifyingOtp ? (
                              <>
                                <RefreshCw size={14} className="spinner" />
                                Verifying PIN...
                              </>
                            ) : (
                              <>
                                <CheckCircle2 size={16} />
                                Verify &amp; Confirm Handover
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={handleSendOtp}
                            disabled={isSendingOtp || otpCooldown > 0}
                            style={{
                              background: '#ffffff',
                              color: otpCooldown > 0 ? '#94a3b8' : '#08267e',
                              border: `1.5px solid ${otpCooldown > 0 ? '#cbd5e1' : '#08267e'}`,
                              borderRadius: '8px',
                              padding: '9px 14px',
                              fontSize: '12.5px',
                              fontWeight: 600,
                              cursor: (isSendingOtp || otpCooldown > 0) ? 'not-allowed' : 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px'
                            }}
                          >
                            <KeyRound size={14} />
                            {isSendingOtp ? 'Sending PIN...' : (otpCooldown > 0 ? `Resend PIN (${otpCooldown}s)` : 'Send Fixed PIN to Email')}
                          </button>
                        </div>
                      </div>

                      {/* Live Feedback Messages */}
                      {otpErrorMessage && (
                        <div style={{ marginTop: '10px', padding: '8px 12px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', color: '#b91c1c', fontSize: '12.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <AlertCircle size={15} />
                          <span>{otpErrorMessage}</span>
                        </div>
                      )}

                      {otpSuccessMessage && (
                        <div style={{ marginTop: '10px', padding: '8px 12px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '6px', color: '#15803d', fontSize: '12.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <CheckCircle2 size={15} />
                          <span>{otpSuccessMessage}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Fulfillment Stage Selection */}
              <div className="modal-form-group" style={{ marginBottom: '18px', marginTop: '14px' }}>
                <label style={{ fontWeight: 700, fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span>Hub Pickup Fulfillment Stage</span>
                  <span style={{ fontSize: '11.5px', color: '#16a34a', fontWeight: 'bold' }}>
                    Direct Counter Collection Flow
                  </span>
                </label>
                <CustomDropdown
                  value={currentStatus}
                  onChange={(nextVal) => {
                    if (nextVal === 'DELIVERED' && !isOtpVerified) {
                      setOtpErrorMessage('Handover requires OTP verification! Please verify OTP at counter first.');
                      return;
                    }
                    setCurrentStatus(nextVal);
                  }}
                  options={[
                    { value: 'PLACED', label: 'Stage 1: PLACED (Payment Confirmed)' },
                    { value: 'PROCESSING', label: 'Stage 2: PREPARING (Hub Staff Packing Items)' },
                    { value: 'READY_FOR_PICKUP', label: 'Stage 3: READY TO PICK UP (Package Waiting at Counter)' },
                    { value: 'DELIVERED', label: `Stage 4: DELIVERED / COLLECTED ${isOtpVerified ? '(Handed Over)' : '(Requires OTP Verification)'}`, disabled: !isOtpVerified }
                  ]}
                  triggerStyle={{
                    border: '1.5px solid #16a34a',
                    background: '#f0fdf4',
                    color: '#15803d',
                    fontWeight: 700
                  }}
                />

                {/* Quick Action One-Click Pills for Subadmin */}
                <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                  <button
                    type="button"
                    onClick={() => setCurrentStatus('READY_FOR_PICKUP')}
                    style={{
                      background: currentStatus === 'READY_FOR_PICKUP' ? '#dcfce7' : '#ffffff',
                      border: '1.5px solid #16a34a',
                      color: '#15803d',
                      fontWeight: 700,
                      fontSize: '12px',
                      padding: '6px 12px',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px'
                    }}
                  >
                    <CheckCircle2 size={13} /> Mark Ready for Pickup
                  </button>
                  {isOtpVerified && (
                    <button
                      type="button"
                      onClick={() => setCurrentStatus('DELIVERED')}
                      style={{
                        background: currentStatus === 'DELIVERED' ? '#eef2ff' : '#ffffff',
                        border: '1.5px solid #08267e',
                        color: '#08267e',
                        fontWeight: 700,
                        fontSize: '12px',
                        padding: '6px 12px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px'
                      }}
                    >
                      <CheckCircle2 size={13} /> Confirm Customer Handover
                    </button>
                  )}
                </div>
              </div>

              <div className="modal-row-2">
                <div className="modal-form-group">
                  <label>Pickup Counter Location</label>
                  <input
                    type="text"
                    value={currentLocation}
                    onChange={(e) => setCurrentLocation(e.target.value)}
                    placeholder="e.g. Regional Hub Counter, Rayakotta Road"
                  />
                </div>
                <div className="modal-form-group">
                  <label>Customer Handover Verification Note</label>
                  <input
                    type="text"
                    value={verificationNote}
                    onChange={(e) => setVerificationNote(e.target.value)}
                    placeholder="e.g. Verified by Customer OTP at counter"
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              {deliveryAddressQuery && (
                <div style={{
                  marginTop: '16px',
                  marginBottom: '16px',
                  background: '#f8fafc',
                  border: '1.5px solid #bfdbfe',
                  borderRadius: '10px',
                  padding: '14px 16px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', flex: '1 1 260px' }}>
                      <MapPin size={18} color="#08267e" style={{ marginTop: '2px', flexShrink: 0 }} />
                      <div>
                        <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#08267e', textTransform: 'uppercase' }}>
                          Customer Delivery Location
                        </div>
                        <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#0f172a', marginTop: '2px' }}>
                          {deliveryAddressQuery}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => setShowAreaMap((v) => !v)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '7px 12px',
                          borderRadius: '8px',
                          border: '1.5px solid #08267e',
                          background: showAreaMap ? '#08267e' : '#ffffff',
                          color: showAreaMap ? '#ffffff' : '#08267e',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        <MapIcon size={14} />
                        <span>{showAreaMap ? 'Hide Route Map' : 'Show Directions Map'}</span>
                      </button>
                      <a
                        href={googleMapsDirectionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '7px 12px',
                          borderRadius: '8px',
                          background: '#0284c7',
                          color: '#ffffff',
                          fontSize: '12px',
                          fontWeight: 700,
                          textDecoration: 'none'
                        }}
                      >
                        <ExternalLink size={14} />
                        <span>Get Directions (Google Maps)</span>
                      </a>
                    </div>
                  </div>
                  {showAreaMap && googleMapsEmbedUrl && (
                    <div style={{ marginTop: '12px', borderRadius: '8px', overflow: 'hidden', border: '1px solid #cbd5e1' }}>
                      <iframe
                        title="Customer Delivery Area Map"
                        src={googleMapsEmbedUrl}
                        width="100%"
                        height="220"
                        style={{ border: 0, display: 'block' }}
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Home Delivery 4-Digit Customer PIN Verification Box */}
              <div style={{
                marginTop: '14px',
                marginBottom: '18px',
                border: '1.5px solid #bfdbfe',
                borderRadius: '10px',
                background: '#ffffff',
                overflow: 'hidden',
                boxShadow: '0 4px 14px rgba(8, 38, 126, 0.06)'
              }}>
                <div style={{
                  padding: '12px 18px',
                  background: 'linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%)',
                  borderBottom: '1px solid #bfdbfe',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexWrap: 'wrap'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ShieldCheck size={18} color="#08267e" />
                    <strong style={{ fontSize: '13.5px', color: '#08267e' }}>
                      Doorstep Delivery OTP / PIN Verification
                    </strong>
                  </div>
                  <span style={{
                    fontSize: '11px',
                    background: isOtpVerified ? '#dcfce7' : '#fef3c7',
                    color: isOtpVerified ? '#166534' : '#92400e',
                    padding: '3px 8px',
                    borderRadius: '4px',
                    fontWeight: 700
                  }}>
                    {isOtpVerified ? 'PIN Verified' : 'Required Before DELIVERED'}
                  </span>
                </div>

                <div style={{ padding: '14px 18px' }}>
                  {isOtpVerified ? (
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '10px 14px',
                      background: '#f0fdf4',
                      border: '1.5px solid #86efac',
                      borderRadius: '8px',
                      color: '#15803d'
                    }}>
                      <CheckCircle2 size={22} color="#16a34a" />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '13.5px' }}>Customer Delivery PIN Verified</div>
                        <div style={{ fontSize: '12px', color: '#334155', marginTop: '2px' }}>
                          Order is verified and marked DELIVERED.
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div style={{ fontSize: '12.5px', color: '#475569', marginBottom: '12px' }}>
                        Ask the customer for their <strong>4-digit personal PIN</strong> at the doorstep and verify below to confirm the right customer and mark this order as <strong>DELIVERED</strong>.
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <input
                          type="text"
                          value={otpValue}
                          onChange={(e) => setOtpValue(e.target.value.replace(/\D/g, '').slice(0, 4))}
                          placeholder="4-digit PIN"
                          maxLength={4}
                          style={{
                            width: '160px',
                            padding: '9px 12px',
                            fontSize: '15px',
                            letterSpacing: '3px',
                            fontWeight: 800,
                            textAlign: 'center',
                            fontFamily: 'monospace',
                            border: '2px solid #08267e',
                            borderRadius: '8px',
                            outline: 'none',
                            background: '#ffffff',
                            color: '#0f172a'
                          }}
                        />
                        <button
                          type="button"
                          onClick={handleVerifyOtp}
                          disabled={isVerifyingOtp || otpValue.trim().length !== 4}
                          style={{
                            background: otpValue.trim().length === 4 ? '#16a34a' : '#94a3b8',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '9px 18px',
                            fontSize: '13px',
                            fontWeight: 700,
                            cursor: (isVerifyingOtp || otpValue.trim().length !== 4) ? 'not-allowed' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px'
                          }}
                        >
                          <CheckCircle2 size={15} />
                          <span>{isVerifyingOtp ? 'Verifying...' : 'Verify PIN & Mark Delivered'}</span>
                        </button>
                      </div>
                      {otpErrorMessage && (
                        <div style={{ marginTop: '10px', padding: '8px 12px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', color: '#b91c1c', fontSize: '12.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <AlertCircle size={15} />
                          <span>{otpErrorMessage}</span>
                        </div>
                      )}
                      {otpSuccessMessage && (
                        <div style={{ marginTop: '10px', padding: '8px 12px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '6px', color: '#15803d', fontSize: '12.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <CheckCircle2 size={15} />
                          <span>{otpSuccessMessage}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="modal-form-group" style={{ marginBottom: '18px', marginTop: '14px' }}>
                <label style={{ fontWeight: 700, fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span>Fulfillment &amp; Delivery Stage</span>
                  <span style={{ fontSize: '11.5px', color: '#08267e', fontWeight: 'normal' }}>
                    Select a stage to preview vehicle movement animation
                  </span>
                </label>
                <CustomDropdown
                  value={currentStatus}
                  onChange={(nextVal) => {
                    if (nextVal === 'DELIVERED' && !isOtpVerified) {
                      setOtpErrorMessage('Doorstep delivery requires verifying the customer\'s 4-digit PIN first.');
                      return;
                    }
                    setCurrentStatus(nextVal);
                  }}
                  options={[
                    { value: 'PLACED', label: 'Stage 1: PLACED (Payment Confirmed)' },
                    { value: 'PROCESSING', label: 'Stage 2: PROCESSING (Warehouse Packing)' },
                    { value: 'SHIPPED', label: 'Stage 3: SHIPPED (In Transit - Blue Dart Line-haul)' },
                    { value: 'OUT_FOR_DELIVERY', label: 'Stage 4: OUT FOR DELIVERY (Executive on Bike)' },
                    { value: 'DELIVERED', label: `Stage 5: DELIVERED ${isOtpVerified ? '(PIN Verified)' : '(Requires 4-Digit PIN)'}`, disabled: !isOtpVerified }
                  ]}
                  triggerStyle={{
                    border: '1.5px solid #08267e',
                    background: '#f0fdf4',
                    color: '#08267e',
                    fontWeight: 700
                  }}
                />
              </div>

              {currentStatus === 'DELIVERED' && (
                <div style={{
                  marginBottom: '16px',
                  padding: '14px 16px',
                  borderRadius: '10px',
                  border: '1.5px solid #86efac',
                  background: isOtpVerified ? '#f0fdf4' : '#f8fafc'
                }}>
                  {isOtpVerified ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#15803d', fontWeight: 700, fontSize: '13px' }}>
                      <CheckCircle2 size={18} color="#16a34a" />
                      <span>Customer 4-digit delivery PIN verified!</span>
                    </div>
                  ) : (
                    <>
                      <div style={{ fontSize: '12.5px', color: '#334155', fontWeight: 600, marginBottom: '8px' }}>
                        Verify Customer's 4-Digit Delivery PIN before marking Delivered:
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <input
                          type="text"
                          value={otpValue}
                          onChange={(e) => setOtpValue(e.target.value.replace(/\D/g, '').slice(0, 4))}
                          placeholder="4-digit PIN"
                          maxLength={4}
                          style={{
                            width: '130px',
                            padding: '8px 12px',
                            fontSize: '16px',
                            letterSpacing: '5px',
                            fontWeight: 800,
                            textAlign: 'center',
                            fontFamily: 'monospace',
                            border: '2px solid #08267e',
                            borderRadius: '8px',
                            background: '#ffffff'
                          }}
                        />
                        <button
                          type="button"
                          onClick={handleVerifyOtp}
                          disabled={isVerifyingOtp || otpValue.trim().length !== 4}
                          style={{
                            background: otpValue.trim().length === 4 ? '#16a34a' : '#94a3b8',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '9px 16px',
                            fontSize: '13px',
                            fontWeight: 700,
                            cursor: (isVerifyingOtp || otpValue.trim().length !== 4) ? 'not-allowed' : 'pointer'
                          }}
                        >
                          {isVerifyingOtp ? 'Verifying...' : 'Verify PIN & Deliver'}
                        </button>
                        <button
                          type="button"
                          onClick={handleSendOtp}
                          disabled={isSendingOtp || otpCooldown > 0}
                          style={{
                            background: '#ffffff',
                            color: otpCooldown > 0 ? '#94a3b8' : '#08267e',
                            border: `1.5px solid ${otpCooldown > 0 ? '#cbd5e1' : '#08267e'}`,
                            borderRadius: '8px',
                            padding: '8px 12px',
                            fontSize: '12px',
                            fontWeight: 600,
                            cursor: (isSendingOtp || otpCooldown > 0) ? 'not-allowed' : 'pointer'
                          }}
                        >
                          {isSendingOtp ? 'Sending...' : (otpCooldown > 0 ? `Resend (${otpCooldown}s)` : 'Send Fixed PIN to Email')}
                        </button>
                      </div>
                      {otpErrorMessage && (
                        <div style={{ marginTop: '8px', color: '#b91c1c', fontSize: '12px', fontWeight: 600 }}>{otpErrorMessage}</div>
                      )}
                      {otpSuccessMessage && (
                        <div style={{ marginTop: '8px', color: '#15803d', fontSize: '12px', fontWeight: 600 }}>{otpSuccessMessage}</div>
                      )}
                    </>
                  )}
                </div>
              )}

              <div className="modal-row-2">
                <div className="modal-form-group">
                  <label>Courier Service Partner</label>
                  <input
                    type="text"
                    value={courierPartner}
                    onChange={(e) => setCourierPartner(e.target.value)}
                    list="dist-courier-list"
                    required
                  />
                  <datalist id="dist-courier-list">
                    {courierOptions.map((opt) => (
                      <option key={opt} value={opt} />
                    ))}
                  </datalist>
                </div>
                <div className="modal-form-group">
                  <label>AWB Tracking Number</label>
                  <input
                    type="text"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="e.g. BD222696173IN"
                    required
                  />
                </div>
              </div>

              <div className="modal-row-2">
                <div className="modal-form-group">
                  <label>Current Location Hub</label>
                  <input
                    type="text"
                    value={currentLocation}
                    onChange={(e) => setCurrentLocation(e.target.value)}
                    placeholder="e.g. Regional Hub, Rayakotta Road"
                  />
                </div>
                <div className="modal-form-group">
                  <label>Estimated Delivery</label>
                  <input
                    type="text"
                    value={estimatedDelivery}
                    onChange={(e) => setEstimatedDelivery(e.target.value)}
                    placeholder="e.g. Within 2 Days (Nearby Hub)"
                  />
                </div>
              </div>
            </>
          )}

          <div className="modal-actions-right" style={{ marginTop: '24px', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '12px' }}>
            <button type="button" className="atomy-btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="atomy-btn-primary"
              disabled={isSubmitting || (isPickup && currentStatus === 'DELIVERED' && !isOtpVerified)}
            >
              {isSubmitting ? 'Saving...' : (isPickup ? 'Save Pickup Status' : 'Save Logistics')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
