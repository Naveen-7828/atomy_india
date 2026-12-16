import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Platform,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, formatInr } from '../../constants/theme';
import VerticalDeliveryStepper from './VerticalDeliveryStepper';
import {
  updateDistributorOrderStatus,
  updateDistributorPaymentStatus,
  updateDistributorOrderTracking,
  updateDistributorPickupStatus,
  sendPickupOtp,
  verifyPickupOtp,
  processDistributorRefund,
  processDistributorReplacement,
} from '../../services/distributorApi';
import { fetchCurrentGpsLocation } from '../../services/locationService';

const COURIER_STAGES = [
  { value: 'PLACED', label: 'PLACED' },
  { value: 'PROCESSING', label: 'PROCESSING' },
  { value: 'SHIPPED', label: 'SHIPPED' },
  { value: 'OUT_FOR_DELIVERY', label: 'OUT FOR DELIVERY' },
  { value: 'DELIVERED', label: 'DELIVERED' },
  { value: 'CANCELLED', label: 'CANCELLED' },
];

const PICKUP_STAGES = [
  { value: 'PLACED', label: 'PLACED' },
  { value: 'PROCESSING', label: 'PREPARING' },
  { value: 'READY_FOR_PICKUP', label: 'READY FOR PICKUP' },
  { value: 'DELIVERED', label: 'DELIVERED (OTP)' },
  { value: 'CANCELLED', label: 'CANCELLED' },
];

const STEPPER_STEPS = [
  { key: 'PLACED', label: 'Placed' },
  { key: 'PROCESSING', label: 'Packed' },
  { key: 'MID', labelCourier: 'Shipped', labelPickup: 'Ready' },
  { key: 'DELIVERED', label: 'Delivered' },
];

function isDeliveredOrderStatus(status, pickupStatus = '') {
  const st = String(status || '').toUpperCase().trim();
  const pk = String(pickupStatus || '').toUpperCase().trim();
  if (pk === 'COLLECTED' || pk === 'DELIVERED') return true;
  if (st === 'OUT_FOR_DELIVERY' || st.includes('OUT_FOR')) return false;
  return st === 'DELIVERED' || st === 'COLLECTED';
}

function getStepIndex(order) {
  const st = String(order?.orderStatus || 'PLACED').toUpperCase();
  const pk = String(order?.pickupStatus || '').toUpperCase();
  if (st.includes('CANCEL')) return -1;
  if (isDeliveredOrderStatus(st, pk)) return 3;
  if (st === 'OUT_FOR_DELIVERY' || st === 'SHIPPED' || st === 'READY_FOR_PICKUP' || pk === 'READY_FOR_PICKUP') return 2;
  if (st === 'PROCESSING' || st === 'PREPARING') return 1;
  return 0;
}

function getStatusColors(status) {
  const st = String(status || 'PLACED').toUpperCase();
  if (isDeliveredOrderStatus(st)) {
    return { bg: COLORS.emeraldBg, border: COLORS.emeraldBorder, text: COLORS.emeraldDark };
  }
  if (st.includes('CANCEL') || st.includes('REFUND')) {
    return { bg: COLORS.roseBg, border: COLORS.roseBorder, text: COLORS.rose };
  }
  if (st.includes('SHIP') || st.includes('OUT_FOR') || st.includes('READY')) {
    return { bg: COLORS.primaryLight, border: COLORS.primaryBorder, text: COLORS.primary };
  }
  return { bg: COLORS.amberBg, border: COLORS.amberBorder, text: COLORS.amber };
}

function formatDateShort(raw) {
  if (!raw) return 'Recent';
  const d = new Date(raw);
  if (isNaN(d.getTime())) return String(raw).split('T')[0];
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatDateTimeIST(raw) {
  if (!raw) return 'Recent';
  const d = new Date(raw);
  if (isNaN(d.getTime())) return String(raw);
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatOrderTimeOnly(raw) {
  if (!raw) return '';
  const d = new Date(raw);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }).toLowerCase();
}

function getOrderSla(order) {
  if (!order) return { isDelayed: false, targetDateStr: '', label: 'On Schedule' };
  const st = String(order.orderStatus || '').toUpperCase();
  const base = order.createdAt ? new Date(order.createdAt) : new Date();
  const text = `${order.shippingAddress || ''} ${order.city || ''} ${order.state || ''}`.toLowerCase();
  const isRemote = /forest|mountain|hills?|ghat|ooty|nilgiris|kodaikanal|yercaud|munnar|wayanad|shimla|manali|ladakh/i.test(text);
  const slaHours = isRemote ? 72 : 48;
  const baseMs = isNaN(base.getTime()) ? Date.now() : base.getTime();
  const target = new Date(baseMs + slaHours * 60 * 60 * 1000);
  const targetDateStr = `${target.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}, ${target.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }).toLowerCase()}`;

  if (isDeliveredOrderStatus(st, order.pickupStatus)) {
    return { isDelayed: false, isDone: true, targetDateStr, label: 'Delivered' };
  }
  if (st.includes('CANCEL')) {
    return { isDelayed: false, isCancelled: true, targetDateStr, label: 'Cancelled' };
  }
  const now = new Date();
  const diffMs = now.getTime() - target.getTime();
  if (diffMs > 0) {
    const overHours = Math.max(1, Math.floor(diffMs / (1000 * 60 * 60)));
    const overLabel = overHours < 48 ? `${overHours}h` : `${Math.floor(overHours / 24)}d ${overHours % 24}h`;
    return { isDelayed: true, targetDateStr, label: `Overdue (${overLabel})` };
  }
  const remMs = Math.max(0, target.getTime() - now.getTime());
  const remHours = Math.floor(remMs / (1000 * 60 * 60));
  const remMins = Math.floor((remMs % (1000 * 60 * 60)) / (1000 * 60));
  return { isDelayed: false, targetDateStr, label: remMs < 60000 ? 'Due now' : `${remHours}h ${remMins}m left` };
}

function parseTrackingCheckpoints(ord) {
  const tracking = ord?.tracking || {};
  if (Array.isArray(tracking.events) && tracking.events.length > 0) return tracking.events;
  if (Array.isArray(tracking.checkpoints) && tracking.checkpoints.length > 0) return tracking.checkpoints;
  if (tracking.checkpointsJson) {
    try {
      const parsed = JSON.parse(tracking.checkpointsJson);
      if (Array.isArray(parsed)) return parsed;
    } catch {}
  }
  if (Array.isArray(ord?.trackingHistory) && ord.trackingHistory.length > 0) return ord.trackingHistory;
  return [];
}

export default function DistributorOrdersScreen({
  distributorId,
  distributor = {},
  orders = [],
  initialFilter = 'ALL',
  focusOrderId = null,
  onClearFocusOrder,
  onReturnFromFocusOrder = null,
  externalOtpOrder = null,
  onClearExternalOtpOrder,
  isReadOnly = false,
  refreshing = false,
  onRefresh,
  onOrderUpdated,
  onToast,
  registerBackHandler,
}) {
  const [filter, setFilter] = useState(initialFilter || 'ALL');
  const [search, setSearch] = useState('');
  const [selectedOrderDetail, setSelectedOrderDetail] = useState(() =>
    focusOrderId ? orders.find((o) => String(o.orderId || o.id) === String(focusOrderId)) || null : null
  );
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [trackingStatusMenuOpen, setTrackingStatusMenuOpen] = useState(false);
  const [busyId, setBusyId] = useState(null);

  // Pickup OTP modal
  const [otpModalOrder, setOtpModalOrder] = useState(externalOtpOrder);
  const [otpInput, setOtpInput] = useState('');
  const [otpSending, setOtpSending] = useState(false);

  // Live Tracking Viewer modal (read-only live tracking for ALL orders)
  const [liveTrackOrder, setLiveTrackOrder] = useState(null);

  // Edit Courier Tracking modal (from Order Details -> Update Logistics Tracking)
  const [trackingOrder, setTrackingOrder] = useState(null);
  const [trackingCourier, setTrackingCourier] = useState('Blue Dart Express');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [trackingLocation, setTrackingLocation] = useState('');
  const [trackingEstDelivery, setTrackingEstDelivery] = useState('Within 2 Days (Nearby Hub)');
  const [trackingStatus, setTrackingStatus] = useState('SHIPPED');
  const [fetchingTrackingGps, setFetchingTrackingGps] = useState(false);

  const handleFetchTrackingGps = async () => {
    setFetchingTrackingGps(true);
    try {
      const loc = await fetchCurrentGpsLocation();
      if (loc?.formattedAddress) {
        setTrackingLocation(loc.formattedAddress);
        onToast && onToast('GPS checkpoint location fetched!', 'success');
      }
    } catch (err) {
      onToast && onToast(err?.message || 'Could not fetch GPS location', 'error');
    } finally {
      setFetchingTrackingGps(false);
    }
  };

  // Sync external OTP trigger from Home screen
  useEffect(() => {
    if (externalOtpOrder) {
      setSelectedOrderDetail(externalOtpOrder);
      setOtpModalOrder(externalOtpOrder);
      onClearExternalOtpOrder && onClearExternalOtpOrder();
    }
  }, [externalOtpOrder]);

  // Direct open Order Detail when navigated from Home Needs Action
  useEffect(() => {
    if (focusOrderId) {
      const match = orders.find((o) => String(o.orderId || o.id) === String(focusOrderId));
      if (match) setSelectedOrderDetail(match);
    }
  }, [focusOrderId, orders]);

  // Keep selectedOrderDetail fresh after updates
  useEffect(() => {
    if (selectedOrderDetail) {
      const id = selectedOrderDetail.orderId || selectedOrderDetail.id;
      const fresh = orders.find((o) => String(o.orderId || o.id) === String(id));
      if (fresh) {
        setSelectedOrderDetail((prev) => ({ ...(prev || {}), ...fresh }));
      }
    }
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return (orders || []).filter((o) => {
      const st = String(o.orderStatus || '').toUpperCase();
      const isPickup = String(o.fulfillmentType || '').toUpperCase() === 'STORE_PICKUP';

      if (filter === 'PICKUP' && !isPickup) return false;
      if (filter === 'COURIER' && isPickup) return false;
      if (filter === 'PENDING' && (isDeliveredOrderStatus(st, o.pickupStatus) || st.includes('CANCEL'))) {
        return false;
      }
      if (filter === 'DELIVERED' && !isDeliveredOrderStatus(st, o.pickupStatus)) {
        return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        const pin = o.pincode || o.shippingPincode || '';
        const hay = `${o.orderId || ''} ${o.customerName || ''} ${o.customerEmail || ''} ${pin}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, filter, search]);

  const handleCloseDetail = () => {
    setSelectedOrderDetail(null);
    if (focusOrderId && onReturnFromFocusOrder) {
      onReturnFromFocusOrder();
      return;
    }
    onClearFocusOrder && onClearFocusOrder();
  };

  useEffect(() => {
    if (!registerBackHandler) return undefined;
    registerBackHandler(() => {
      if (selectedOrderDetail) {
        handleCloseDetail();
        return true;
      }
      return false;
    });
    return () => registerBackHandler(null);
  }, [selectedOrderDetail, focusOrderId, onReturnFromFocusOrder, registerBackHandler]);

  const handleStatusUpdate = async (orderId, nextStatus) => {
    if (isReadOnly) {
      onToast && onToast('View-only mode: Primary/Substitute delegation active.', 'info');
      return;
    }
    setBusyId(orderId);
    try {
      await updateDistributorOrderStatus(orderId, distributorId, nextStatus);
      onToast && onToast(`Order #${orderId} updated to ${nextStatus}`, 'success');
      setSelectedOrderDetail((prev) =>
        prev && String(prev.orderId || prev.id) === String(orderId)
          ? { ...prev, orderStatus: nextStatus }
          : prev
      );
      onOrderUpdated && onOrderUpdated();
    } catch (err) {
      onToast && onToast(err.message || 'Failed to update status', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handlePickupReady = async (orderId) => {
    if (isReadOnly) return;
    setBusyId(orderId);
    try {
      await updateDistributorPickupStatus(orderId, distributorId, 'READY_FOR_PICKUP');
      onToast && onToast(`Order #${orderId} marked Ready for Pickup`, 'success');
      setSelectedOrderDetail((prev) =>
        prev && String(prev.orderId || prev.id) === String(orderId)
          ? { ...prev, pickupStatus: 'READY_FOR_PICKUP', orderStatus: 'READY_FOR_PICKUP' }
          : prev
      );
      onOrderUpdated && onOrderUpdated();
    } catch (err) {
      onToast && onToast(err.message || 'Failed to update pickup status', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSendOtp = async (order) => {
    if (isReadOnly) return;
    setOtpSending(true);
    try {
      const res = await sendPickupOtp(order.orderId, distributorId);
      onToast && onToast(res.message || 'Pickup OTP sent to customer email!', 'success');
    } catch (err) {
      onToast && onToast(err.message || 'Failed to send pickup OTP', 'error');
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpModalOrder || otpInput.trim().length !== 4) {
      onToast && onToast('Please enter the customer\'s 4-digit PIN.', 'error');
      return;
    }
    setBusyId(otpModalOrder.orderId);
    try {
      await verifyPickupOtp(otpModalOrder.orderId, otpInput.trim(), distributorId);
      onToast && onToast(`Order #${otpModalOrder.orderId} verified & handed over!`, 'success');
      const verifiedId = otpModalOrder.orderId;
      setSelectedOrderDetail((prev) =>
        prev && String(prev.orderId || prev.id) === String(verifiedId)
          ? { ...prev, orderStatus: 'DELIVERED', pickupStatus: 'COLLECTED' }
          : prev
      );
      setOtpModalOrder(null);
      setOtpInput('');
      onOrderUpdated && onOrderUpdated();
    } catch (err) {
      onToast && onToast(err.message || 'Invalid Pickup OTP', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const openTrackingForOrder = (ord) => {
    const defaultPartner =
      ord?.tracking?.courierPartner ||
      ord?.courierName ||
      distributor?.defaultCourierPartner ||
      'Blue Dart Express';
    const distName = distributor?.businessName || ord?.assignedDistributorName || '';
    const city = distributor?.city || ord?.city || 'Regional';
    const pin = distributor?.primaryPincode || ord?.pincode || '';
    const defaultLoc =
      ord?.tracking?.currentLocation ||
      `${distName ? distName + ' — ' : ''}${city} Logistics Hub${pin ? ` (PIN: ${pin})` : ''}`;

    setTrackingCourier(defaultPartner);
    setTrackingNumber(ord?.tracking?.trackingNumber || ord?.trackingNumber || '');
    setTrackingLocation(defaultLoc);
    setTrackingEstDelivery(ord?.tracking?.estimatedDelivery || ord?.estimatedDelivery || 'Within 2 Days (Nearby Hub)');
    setTrackingStatus(String(ord?.orderStatus || ord?.tracking?.currentStatus || 'SHIPPED').toUpperCase());
    setTrackingOrder(ord);
  };

  const handleSaveTracking = async () => {
    if (!trackingOrder) return;
    const nextSt = trackingStatus || trackingOrder.orderStatus || 'SHIPPED';
    if (nextSt === 'DELIVERED' && !isDeliveredOrderStatus(trackingOrder.orderStatus, trackingOrder.pickupStatus)) {
      const ordToVerify = trackingOrder;
      setTrackingOrder(null);
      setOtpInput('');
      setOtpModalOrder(ordToVerify);
      onToast && onToast('Please verify the customer\'s 4-digit PIN to mark DELIVERED.', 'info');
      return;
    }
    setBusyId(trackingOrder.orderId);
    const partner = trackingCourier.trim() || 'Blue Dart Express';
    const loc = trackingLocation.trim();
    const num = trackingNumber.trim();
    const est = trackingEstDelivery.trim() || 'Within 2 Days (Nearby Hub)';
    try {
      await updateDistributorOrderTracking(trackingOrder.orderId, distributorId, {
        courierPartner: partner,
        courierName: partner,
        trackingNumber: num,
        initialLocation: loc,
        currentLocation: loc,
        estimatedDelivery: est,
        currentStatus: nextSt,
        orderStatus: nextSt,
      });
      const updatedOrderId = trackingOrder.orderId;
      setSelectedOrderDetail((prev) =>
        prev && String(prev.orderId || prev.id) === String(updatedOrderId)
          ? {
              ...prev,
              orderStatus: nextSt,
              tracking: {
                ...(prev.tracking || {}),
                courierPartner: partner,
                trackingNumber: num,
                currentLocation: loc,
                estimatedDelivery: est,
                currentStatus: nextSt,
                updatedAt: new Date().toISOString(),
              },
            }
          : prev
      );
      onToast && onToast(`Live tracking updated for #${trackingOrder.orderId}`, 'success');
      setTrackingOrder(null);
      onOrderUpdated && onOrderUpdated();
    } catch (err) {
      onToast && onToast(err.message || 'Failed to save tracking', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handlePrintOrOpenInvoice = (ord) => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      onToast && onToast(`Tax Invoice INV-${ord.orderId} ready (PDF export on web).`, 'info');
      return;
    }
    const totalAmt = Number(ord.totalAmount || 0);
    const shipFee = Number(ord.shippingFee || 0);
    const merch = Math.max(0, totalAmt - shipFee);
    const taxable = (merch / 1.18).toFixed(2);
    const gst = (merch - parseFloat(taxable)).toFixed(2);
    const items = Array.isArray(ord.items) ? ord.items : [];
    const rows = items
      .map(
        (it, i) =>
          `<tr><td>${i + 1}</td><td>${it.productName || it.name || it.productId}</td><td>${it.quantity || 1}</td><td>₹ ${Number(it.unitPrice ?? it.price ?? 0).toFixed(2)}</td><td>₹ ${(Number(it.unitPrice ?? it.price ?? 0) * Number(it.quantity || 1)).toFixed(2)}</td></tr>`
      )
      .join('');
    const html = `<html><head><title>INV-${ord.orderId}</title><style>body{font-family:Arial,sans-serif;padding:24px;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left;font-size:13px}th{background:#f1f5f9}</style></head><body><h2>ATOMY INDIA — TAX INVOICE</h2><p><strong>Invoice:</strong> INV-${ord.orderId} | <strong>Date:</strong> ${formatDateShort(ord.createdAt)}</p><p><strong>Customer:</strong> ${ord.customerName || 'Customer'} (${ord.customerPhone || ''} ${ord.customerEmail || ''})<br/><strong>Address:</strong> ${[ord.shippingAddress, ord.city, ord.state, ord.pincode].filter(Boolean).join(', ')}</p><table><thead><tr><th>#</th><th>Product</th><th>Qty</th><th>Unit Price</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table><p style="margin-top:16px"><strong>Taxable Net:</strong> ₹ ${taxable} | <strong>GST (18%):</strong> ₹ ${gst} | <strong>Grand Total:</strong> ₹ ${totalAmt.toFixed(2)}</p></body></html>`;
    const win = window.open('', '_blank', 'width=820,height=720');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      setTimeout(() => win.print(), 300);
    }
  };

  const handleQuickRefund = async (orderId) => {
    if (isReadOnly) return;
    setBusyId(orderId);
    try {
      await processDistributorRefund(orderId, distributorId, { reason: 'Processed by Regional Hub Partner' });
      setSelectedOrderDetail((prev) =>
        prev && String(prev.orderId || prev.id) === String(orderId)
          ? { ...prev, orderStatus: 'CANCELLED', paymentStatus: 'REFUNDED' }
          : prev
      );
      onToast && onToast(`Refund processed for #${orderId}`, 'success');
      onOrderUpdated && onOrderUpdated();
    } catch (err) {
      onToast && onToast(err.message || 'Refund failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickReplacement = async (orderId) => {
    if (isReadOnly) return;
    setBusyId(orderId);
    try {
      await processDistributorReplacement(orderId, distributorId, { reason: 'Transit replacement dispatched by Hub' });
      onToast && onToast(`Replacement issued for #${orderId}`, 'success');
      onOrderUpdated && onOrderUpdated();
    } catch (err) {
      onToast && onToast(err.message || 'Replacement failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkCashPaid = async (orderId) => {
    if (isReadOnly) return;
    setBusyId(orderId);
    try {
      await updateDistributorPaymentStatus(orderId, distributorId, 'PAID');
      setSelectedOrderDetail((prev) =>
        prev && String(prev.orderId || prev.id) === String(orderId)
          ? { ...prev, paymentStatus: 'PAID' }
          : prev
      );
      onToast && onToast(`Cash payment confirmed (PAID) for #${orderId}!`, 'success');
      onOrderUpdated && onOrderUpdated();
    } catch (err) {
      onToast && onToast(err.message || 'Could not update payment status', 'error');
    } finally {
      setBusyId(null);
    }
  };

  // ===================== ORDER DETAIL / INSPECTION VIEW =====================
  const renderOrderDetail = (ord) => {
    const isPickup = String(ord.fulfillmentType || '').toUpperCase() === 'STORE_PICKUP';
    const stUpper = String(ord.orderStatus || 'PLACED').toUpperCase();
    const isDelivered = isDeliveredOrderStatus(stUpper, ord.pickupStatus);
    const isCancelled = stUpper.includes('CANCEL') || stUpper.includes('REFUND');
    const isBusy = busyId === ord.orderId;
    const statusColors = getStatusColors(stUpper);
    const items = Array.isArray(ord.items) && ord.items.length > 0 ? ord.items : [];
    const totalAmt = Number(ord.totalAmount || 0);
    const commission = Number(ord.distributorCommission ?? totalAmt * 0.08);
    const stageOptions = isPickup ? PICKUP_STAGES : COURIER_STAGES;
    const tracking = ord.tracking || {};
    const checkpoints = parseTrackingCheckpoints(ord);
    const sla = getOrderSla(ord);
    const shipFee = Number(ord.shippingFee || 0);
    const merchSubtotal = Math.max(0, totalAmt - shipFee);
    const taxableNet = merchSubtotal / 1.18;
    const gstAmount = merchSubtotal - taxableNet;

    return (
      <View style={styles.container}>
        {/* Detail Action Bar (no duplicate Back button — top subHeader handles Back) */}
        <View style={[styles.detailTopBar, { justifyContent: 'flex-end' }]}>
          <TouchableOpacity style={styles.detailTrackBtn} onPress={() => setLiveTrackOrder(ord)}>
            <Ionicons name="locate-outline" size={14} color="#FFFFFF" />
            <Text style={styles.detailTrackBtnText}>Live Tracking</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.listScroll}
          contentContainerStyle={styles.detailContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
        >
          {/* Headline Card */}
          <View style={styles.detailCard}>
            <View style={styles.detailHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailOrderId}>#{ord.orderId}</Text>
                <Text style={styles.detailDate}>
                  Placed {formatDateShort(ord.createdAt)} • {isPickup ? 'Store Pickup' : 'Blue Dart Courier'}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <View style={[styles.statusPill, { backgroundColor: statusColors.bg, borderColor: statusColors.border }]}>
                  <Text style={[styles.statusPillText, { color: statusColors.text }]}>{stUpper}</Text>
                </View>
                <Text style={[styles.slaTag, sla.isDelayed && { color: COLORS.rose }]}>{sla.label}</Text>
              </View>
            </View>
          </View>

          {/* Animated Vertical Live Tracking Stepper */}
          <VerticalDeliveryStepper order={ord} />

          {/* Cancellation Banner */}
          {Boolean(isCancelled || ord.cancelReason || ord.cancellationReason) && (
            <View style={styles.cancelBanner}>
              <Ionicons name="alert-circle" size={18} color={COLORS.rose} />
              <View style={{ flex: 1 }}>
                <Text style={styles.cancelBannerTitle}>Order {stUpper}</Text>
                <Text style={styles.cancelBannerSub}>
                  {ord.cancelReason || ord.cancellationReason || 'Cancelled / Refunded'}
                </Text>
              </View>
            </View>
          )}

          {/* Store Pickup Counter Banner */}
          {isPickup && !isCancelled && (
            <View style={styles.pickupBanner}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <Ionicons name="storefront-outline" size={18} color={COLORS.emeraldDark} />
                <Text style={styles.pickupBannerTitle}>Direct Hub Self-Pickup Order</Text>
              </View>
              <Text style={styles.pickupBannerSub}>
                Customer will collect at the hub counter. Mark Ready for Pickup and verify the 6-digit Pickup OTP at handover.
              </Text>
              {!isDelivered && !isReadOnly && (
                <View style={styles.pickupBtnRow}>
                  <TouchableOpacity style={styles.outlineBtn} disabled={isBusy} onPress={() => handlePickupReady(ord.orderId)}>
                    <Text style={styles.outlineBtnText}>Ready for Pickup</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.primaryBtn}
                    disabled={isBusy}
                    onPress={() => {
                      setOtpInput('');
                      setOtpModalOrder(ord);
                    }}
                  >
                    <Ionicons name="key-outline" size={14} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>Verify Pickup OTP</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {/* Order Details: Customer & Address */}
          <View style={styles.detailCard}>
            <Text style={styles.sectionHeading}>Customer &amp; Delivery Details</Text>
            <View style={styles.infoRow}>
              <Ionicons name="person-outline" size={15} color={COLORS.primary} />
              <Text style={styles.infoMain}>{ord.customerName || 'Customer'}</Text>
            </View>
            {ord.customerPhone ? (
              <View style={styles.infoRow}>
                <Ionicons name="call-outline" size={15} color={COLORS.textMuted} />
                <Text style={styles.infoSub}>{ord.customerPhone}</Text>
              </View>
            ) : null}
            {ord.customerEmail ? (
              <View style={styles.infoRow}>
                <Ionicons name="mail-outline" size={15} color={COLORS.textMuted} />
                <Text style={styles.infoSub}>{ord.customerEmail}</Text>
              </View>
            ) : null}
            <View style={[styles.infoRow, { alignItems: 'flex-start', marginTop: 4 }]}>
              <Ionicons name="location-outline" size={15} color={COLORS.textMuted} style={{ marginTop: 2 }} />
              <Text style={styles.infoSub}>
                {[ord.shippingAddress, ord.city, ord.state, ord.pincode ? `PIN: ${ord.pincode}` : ''].filter(Boolean).join(', ') || 'Registered Hub Territory'}
              </Text>
            </View>
            {!isPickup && (() => {
              const rawStreet = typeof ord.shippingAddress === 'string'
                ? ord.shippingAddress.trim()
                : String(ord.shippingAddress?.address || ord.shippingAddress?.street || '').trim();
              const areaCity = ord.city || distributor?.city || '';
              const areaState = ord.state || distributor?.state || '';
              const areaPin = ord.pincode || distributor?.primaryPincode || '';
              const destQuery = [rawStreet.length >= 3 ? rawStreet : '', areaCity, areaState, areaPin, 'India'].filter(Boolean).join(', ');
              const hubOrigin = [distributor?.hubAddress, distributor?.city || areaCity, distributor?.state || areaState, distributor?.primaryPincode || areaPin, 'India'].filter(Boolean).join(', ');
              if (!destQuery) return null;
              const dirUrl = `https://www.google.com/maps/dir/?api=1&${hubOrigin ? `origin=${encodeURIComponent(hubOrigin)}&` : ''}destination=${encodeURIComponent(destQuery)}&travelmode=driving`;
              return (
                <TouchableOpacity
                  style={{
                    marginTop: 10,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    backgroundColor: '#0284C7',
                    paddingVertical: 9,
                    paddingHorizontal: 14,
                    borderRadius: 9,
                  }}
                  onPress={() => Linking.openURL(dirUrl).catch(() => onToast && onToast('Unable to open Google Maps', 'error'))}
                  activeOpacity={0.85}
                >
                  <Ionicons name="navigate" size={15} color="#FFFFFF" />
                  <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' }}>
                    Get Directions (Google Maps)
                  </Text>
                </TouchableOpacity>
              );
            })()}
          </View>

          {/* Order Items */}
          <View style={styles.detailCard}>
            <Text style={styles.sectionHeading}>Order Items ({items.length || 1})</Text>
            {items.length === 0 ? (
              <Text style={styles.infoSub}>Order Total: ₹ {formatInr(totalAmt)}</Text>
            ) : (
              items.map((it, idx) => {
                const qty = Number(it.quantity ?? it.qty ?? 1);
                const price = Number(it.unitPrice ?? it.price ?? 0);
                return (
                  <View key={it.productId || idx} style={[styles.itemRow, idx > 0 && styles.itemRowBorder]}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemName}>{it.productName || it.name || it.productId || 'Atomy Product'}</Text>
                      <Text style={styles.itemMeta}>
                        {it.productId ? `${it.productId} • ` : ''}Qty {qty} × ₹ {formatInr(price)}
                      </Text>
                    </View>
                    <Text style={styles.itemSubtotal}>₹ {formatInr(price * qty)}</Text>
                  </View>
                );
              })
            )}

            <View style={styles.summaryDivider} />
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLbl}>Order Total</Text>
              <Text style={styles.summaryTotal}>₹ {formatInr(totalAmt)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLbl}>Hub Commission</Text>
              <Text style={[styles.summaryVal, { color: COLORS.emeraldDark }]}>+ ₹ {formatInr(commission)}</Text>
            </View>
          </View>

          {/* Update Order Status Card (Website Dropdown + Tracking + Refund/Replace) */}
          <View style={styles.detailCard}>
            <Text style={styles.sectionHeading}>Update Order Status</Text>
            {isReadOnly ? (
              <Text style={styles.infoSub}>View-only mode: Primary/Substitute delegation active.</Text>
            ) : (
              <>
                <TouchableOpacity
                  style={styles.dropdownTrigger}
                  disabled={isBusy}
                  onPress={() => setStatusMenuOpen(!statusMenuOpen)}
                >
                  <Text style={styles.dropdownTriggerText}>
                    {stageOptions.find((s) => s.value === stUpper)?.label || stUpper}
                  </Text>
                  <Ionicons name={statusMenuOpen ? 'chevron-up' : 'chevron-down'} size={16} color={COLORS.primary} />
                </TouchableOpacity>

                {statusMenuOpen && (
                  <View style={styles.dropdownMenu}>
                    {stageOptions.map((stage) => {
                      const active = stUpper === stage.value;
                      return (
                        <TouchableOpacity
                          key={stage.value}
                          style={[styles.dropdownItem, active && styles.dropdownItemSelected]}
                          onPress={() => {
                            setStatusMenuOpen(false);
                            if (stage.value === 'DELIVERED') {
                              setOtpInput('');
                              setOtpModalOrder(ord);
                              return;
                            }
                            if (isPickup && stage.value === 'READY_FOR_PICKUP') {
                              handlePickupReady(ord.orderId);
                              return;
                            }
                            handleStatusUpdate(ord.orderId, stage.value);
                          }}
                        >
                          <Text
                            style={[
                              styles.dropdownItemText,
                              active && { color: COLORS.primary, fontWeight: '800' },
                              stage.value === 'CANCELLED' && { color: COLORS.rose },
                            ]}
                          >
                            {stage.label}
                          </Text>
                          {active && <Ionicons name="checkmark" size={15} color={COLORS.primary} />}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                <View style={[styles.actionsWrap, { marginTop: 10 }]}>
                  <TouchableOpacity
                    style={styles.primaryBtn}
                    disabled={isBusy}
                    onPress={() => openTrackingForOrder(ord)}
                  >
                    <Ionicons name="navigate-outline" size={14} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>Update Logistics Tracking</Text>
                  </TouchableOpacity>

                  {isDelivered && String(ord.paymentMethod || '').toUpperCase() === 'CASH_ON_DELIVERY' && String(ord.paymentStatus || '').toUpperCase() !== 'PAID' && (
                    <TouchableOpacity
                      style={[styles.primaryBtn, { backgroundColor: COLORS.emeraldDark }]}
                      disabled={isBusy}
                      onPress={() => handleMarkCashPaid(ord.orderId)}
                    >
                      <Ionicons name="cash-outline" size={14} color="#FFFFFF" />
                      <Text style={styles.primaryBtnText}>Mark Cash Paid (COD)</Text>
                    </TouchableOpacity>
                  )}

                  {!isDelivered && !isCancelled && String(ord.paymentMethod || '').toUpperCase() === 'CASH_ON_DELIVERY' && (
                    <View style={styles.codPendingBanner}>
                      <Ionicons name="cash-outline" size={14} color={COLORS.amber} />
                      <Text style={styles.codPendingText}>
                        COD Cash Collection (PENDING): Deliver / verify Pickup OTP first to mark Cash Paid.
                      </Text>
                    </View>
                  )}

                  {isDelivered && (
                    <>
                      <TouchableOpacity
                        style={styles.outlineBtn}
                        disabled={isBusy}
                        onPress={() => handleQuickReplacement(ord.orderId)}
                      >
                        <Text style={styles.outlineBtnText}>Issue Replacement</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.outlineBtn, { borderColor: COLORS.roseBorder }]}
                        disabled={isBusy}
                        onPress={() => handleQuickRefund(ord.orderId)}
                      >
                        <Text style={[styles.outlineBtnText, { color: COLORS.rose }]}>Process Refund</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              </>
            )}
            {isBusy && <ActivityIndicator size="small" color={COLORS.primary} style={{ marginTop: 10 }} />}
          </View>

          {/* Official GST Tax Invoice & Settlement Card */}
          <View style={styles.detailCard}>
            <View style={[styles.trackCardHeader, { gap: 8 }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.sectionHeading, { marginBottom: 2 }]}>Official GST Tax Invoice</Text>
                <Text style={styles.itemMeta} numberOfLines={2}>
                  INV-{ord.orderId} • GSTIN 33AAACA0101A1Z5
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.primaryBtn, { flexShrink: 0 }]}
                onPress={() => handlePrintOrOpenInvoice(ord)}
              >
                <Ionicons name="print-outline" size={14} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Invoice</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.invoiceGrid}>
              <View style={styles.invoiceCell}>
                <Text style={styles.invoiceLbl}>Taxable Net</Text>
                <Text style={styles.invoiceVal}>₹ {formatInr(taxableNet)}</Text>
              </View>
              <View style={styles.invoiceCell}>
                <Text style={styles.invoiceLbl}>GST (18%)</Text>
                <Text style={styles.invoiceVal}>₹ {formatInr(gstAmount)}</Text>
              </View>
              <View style={styles.invoiceCell}>
                <Text style={styles.invoiceLbl}>Payment</Text>
                {(() => {
                  const isCodInv = String(ord.paymentMethod || '').toUpperCase() === 'CASH_ON_DELIVERY';
                  const invPayStatus =
                    isCodInv && !isDelivered && !isCancelled
                      ? 'PENDING'
                      : String(ord.paymentStatus || (isCodInv ? 'PENDING' : 'PAID')).toUpperCase();
                  return (
                    <Text style={styles.invoiceVal}>
                      {String(ord.paymentMethod || 'ONLINE UPI').replace(/_/g, ' ')}{' '}
                      <Text
                        style={{
                          color: invPayStatus === 'PAID' ? COLORS.emeraldDark : COLORS.amber,
                        }}
                      >
                        ({invPayStatus})
                      </Text>
                    </Text>
                  );
                })()}
              </View>
              <View style={styles.invoiceCell}>
                <Text style={styles.invoiceLbl}>Hub Commission</Text>
                <Text style={[styles.invoiceVal, { color: COLORS.emeraldDark }]}>₹ {formatInr(commission)}</Text>
              </View>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {selectedOrderDetail ? (
        renderOrderDetail(selectedOrderDetail)
      ) : (
        <>
          {/* Website Mobile View: KPIs + Search/Filter + Horizontal Orders Table */}
          <ScrollView
            style={styles.listScroll}
            contentContainerStyle={styles.listContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
          >
            {/* 2x2 Website KPI Cards */}
            <View style={styles.kpiGrid}>
              <View style={[styles.kpiCard, { backgroundColor: '#EEF2FF', borderColor: '#C7D2FE' }]}>
                <Text style={[styles.kpiTitle, { color: COLORS.primary }]}>Total Orders</Text>
                <Text style={styles.kpiVal}>{orders.length}</Text>
                <Text style={styles.kpiSub}>Territory dispatches</Text>
              </View>
              <View style={[styles.kpiCard, { backgroundColor: '#FEFCE8', borderColor: '#FDE047' }]}>
                <Text style={[styles.kpiTitle, { color: '#A16207' }]}>Needs Action</Text>
                <Text style={[styles.kpiVal, { color: '#B45309' }]}>
                  {orders.filter((o) => ['PLACED', 'PROCESSING'].includes(String(o.orderStatus || '').toUpperCase())).length}
                </Text>
                <Text style={styles.kpiSub}>Placed &amp; Packing</Text>
              </View>
              <View style={[styles.kpiCard, { backgroundColor: '#F8FAFC', borderColor: COLORS.border }]}>
                <Text style={[styles.kpiTitle, { color: COLORS.primary }]}>In Transit / Ready</Text>
                <Text style={styles.kpiVal}>
                  {orders.filter((o) => ['SHIPPED', 'OUT_FOR_DELIVERY', 'READY_FOR_PICKUP'].includes(String(o.orderStatus || '').toUpperCase())).length}
                </Text>
                <Text style={styles.kpiSub}>Active fulfillment</Text>
              </View>
              <View style={[styles.kpiCard, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
                <Text style={[styles.kpiTitle, { color: '#15803D' }]}>Delivered</Text>
                <Text style={[styles.kpiVal, { color: '#15803D' }]}>
                  {orders.filter((o) => isDeliveredOrderStatus(o.orderStatus, o.pickupStatus)).length}
                </Text>
                <Text style={styles.kpiSub}>Completed</Text>
              </View>
            </View>

            {/* Search & Filter Chips */}
            <View style={styles.searchBar}>
              <Ionicons name="search-outline" size={18} color={COLORS.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search Order ID, customer name, PIN..."
                placeholderTextColor={COLORS.textLight}
                value={search}
                onChangeText={setSearch}
              />
              {search ? (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <Ionicons name="close-circle" size={17} color={COLORS.textLight} />
                </TouchableOpacity>
              ) : null}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ flexGrow: 0, flexShrink: 0 }}
              contentContainerStyle={styles.chipsRow}
            >
              {[
                { id: 'ALL', label: `All (${orders.length})` },
                { id: 'PENDING', label: 'Pending' },
                { id: 'PICKUP', label: 'Store Pickup' },
                { id: 'COURIER', label: 'Courier' },
                { id: 'DELIVERED', label: 'Delivered' },
              ].map((c) => {
                const active = filter === c.id;
                return (
                  <TouchableOpacity
                    key={c.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setFilter(c.id)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{c.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Horizontal Scrollable Orders Table */}
            {filteredOrders.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="receipt-outline" size={40} color={COLORS.textLight} />
                <Text style={styles.emptyTitle}>No Orders Found</Text>
                <Text style={styles.emptySub}>Try switching the filter or pull down to refresh.</Text>
              </View>
            ) : (
              <View style={styles.tableCard}>
                <ScrollView horizontal showsHorizontalScrollIndicator style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.tableHeaderRow}>
                      <Text style={[styles.thCell, { width: 195 }]}>ORDER ID &amp; DATE</Text>
                      <Text style={[styles.thCell, { width: 165 }]}>CUSTOMER</Text>
                      <Text style={[styles.thCell, { width: 135 }]}>DELIVERY / PIN</Text>
                      <Text style={[styles.thCell, { width: 70, textAlign: 'center' }]}>ITEMS</Text>
                      <Text style={[styles.thCell, { width: 115, textAlign: 'right' }]}>TOTAL &amp; MARGIN</Text>
                      <Text style={[styles.thCell, { width: 165, textAlign: 'center' }]}>PAYMENT</Text>
                      <Text style={[styles.thCell, { width: 135, textAlign: 'center' }]}>STATUS</Text>
                      <Text style={[styles.thCell, { width: 120, textAlign: 'right' }]}>ACTIONS</Text>
                    </View>

                    <View style={styles.tableBodyScroll}>
                    {filteredOrders.map((ord) => {
                      const isPickup = String(ord.fulfillmentType || '').toUpperCase() === 'STORE_PICKUP';
                      const stUpper = String(ord.orderStatus || 'PLACED').toUpperCase();
                      const statusColors = getStatusColors(stUpper);
                      const itemCount = Array.isArray(ord.items) ? ord.items.length : 1;
                      const totalAmt = Number(ord.totalAmount || 0);
                      const margin = Number(ord.distributorCommission ?? totalAmt * 0.08);
                      const sla = getOrderSla(ord);
                      const payMethod = String(ord.paymentMethod || 'ONLINE_UPI').replace(/_/g, ' ');
                      const isCodOrder = String(ord.paymentMethod || '').toUpperCase() === 'CASH_ON_DELIVERY';
                      const isRowDelivered = stUpper === 'DELIVERED' || String(ord.pickupStatus || '').toUpperCase() === 'COLLECTED';
                      const isRowCancelled = stUpper === 'CANCELLED';
                      const payStatus =
                        isCodOrder && !isRowDelivered && !isRowCancelled
                          ? 'PENDING'
                          : String(ord.paymentStatus || (isCodOrder ? 'PENDING' : 'PAID')).toUpperCase();
                      const isPayPaid = payStatus === 'PAID';

                      return (
                        <TouchableOpacity
                          key={ord.orderId}
                          activeOpacity={0.78}
                          style={styles.tableRow}
                          onPress={() => setSelectedOrderDetail(ord)}
                        >
                          <View style={[styles.tdCell, { width: 195 }]}>
                            <View style={styles.orderIdPill}>
                              <Text style={styles.orderIdPillText}>{ord.orderId}</Text>
                            </View>
                            <View style={[styles.deliveryTypeBadge, isPickup && styles.deliveryTypePickup]}>
                              <Ionicons
                                name={isPickup ? 'storefront-outline' : 'car-outline'}
                                size={11}
                                color={isPickup ? '#15803D' : '#475569'}
                              />
                              <Text style={[styles.deliveryTypeText, isPickup && { color: '#15803D' }]}>
                                {isPickup ? 'STORE PICKUP' : 'HOME DELIVERY'}
                              </Text>
                            </View>
                            <View style={styles.dateTimeRow}>
                              <Text style={styles.dateDark}>{formatDateShort(ord.createdAt)}</Text>
                              {ord.createdAt ? (
                                <Text style={styles.timeMuted}>{formatOrderTimeOnly(ord.createdAt)}</Text>
                              ) : null}
                            </View>
                            {sla.targetDateStr ? (
                              <Text style={styles.deadlineLine}>
                                Deadline:{' '}
                                <Text style={[styles.deadlineDate, sla.isDelayed && { color: COLORS.rose }]}>
                                  {sla.targetDateStr}
                                </Text>
                              </Text>
                            ) : null}
                            <View
                              style={[
                                styles.slaPillBadge,
                                sla.isDelayed
                                  ? styles.slaPillDelayed
                                  : sla.isDone
                                    ? styles.slaPillDone
                                    : styles.slaPillNormal,
                              ]}
                            >
                              <Ionicons
                                name={sla.isDelayed ? 'warning-outline' : sla.isDone ? 'checkmark-circle-outline' : 'time-outline'}
                                size={11}
                                color={sla.isDelayed ? COLORS.rose : sla.isDone ? '#15803D' : COLORS.primary}
                              />
                              <Text
                                style={[
                                  styles.slaPillText,
                                  sla.isDelayed
                                    ? { color: COLORS.rose }
                                    : sla.isDone
                                      ? { color: '#15803D' }
                                      : { color: COLORS.primary },
                                ]}
                              >
                                {sla.label}
                              </Text>
                            </View>
                          </View>

                          <View style={[styles.tdCell, { width: 165 }]}>
                            <Text style={styles.custNameCell} numberOfLines={1}>
                              {ord.customerName || 'Customer'}
                            </Text>
                            <Text style={styles.orderMeta} numberOfLines={1}>
                              {ord.customerPhone || ord.customerEmail || '—'}
                            </Text>
                          </View>

                          <View style={[styles.tdCell, { width: 135 }]}>
                            <Text style={styles.custNameCell} numberOfLines={1}>
                              {isPickup ? 'Store Pickup' : (ord.city || 'Courier')} • {ord.pincode || ord.shippingPincode || '—'}
                            </Text>
                            <Text style={[styles.slaTag, sla.isDelayed && { color: COLORS.rose }]}>{sla.label}</Text>
                          </View>

                          <View style={[styles.tdCell, { width: 70, alignItems: 'center' }]}>
                            <View style={styles.itemsCountPill}>
                              <Text style={styles.itemsCountText}>{itemCount} item{itemCount > 1 ? 's' : ''}</Text>
                            </View>
                          </View>

                          <View style={[styles.tdCell, { width: 115, alignItems: 'flex-end' }]}>
                            <Text style={styles.amountText}>₹ {formatInr(totalAmt)}</Text>
                            <Text style={styles.marginText}>+₹ {formatInr(margin)}</Text>
                          </View>

                          <View style={[styles.tdCell, { width: 165, alignItems: 'center' }]}>
                            <View style={[styles.payPill, isPayPaid ? styles.payPillPaid : styles.payPillPending]}>
                              <Text style={[styles.payPillText, { color: isPayPaid ? '#15803D' : '#B45309' }]}>
                                {payMethod} ({payStatus})
                              </Text>
                            </View>
                          </View>

                          <View style={[styles.tdCell, { width: 135, alignItems: 'center' }]}>
                            <View style={[styles.statusPill, { backgroundColor: statusColors.bg, borderColor: statusColors.border }]}>
                              <Text style={[styles.statusPillText, { color: statusColors.text }]}>{stUpper}</Text>
                            </View>
                          </View>

                          <View style={[styles.tdCell, { width: 120, alignItems: 'flex-end' }]}>
                            <View style={styles.tableActionRow}>
                              <TouchableOpacity
                                style={styles.inspectPillBtn}
                                onPress={() => setSelectedOrderDetail(ord)}
                              >
                                <Text style={styles.inspectPillText}>Inspect</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={styles.trackMiniBtn}
                                onPress={() => setLiveTrackOrder(ord)}
                                accessibilityLabel="View Live Tracking"
                              >
                                <Ionicons name="navigate-outline" size={14} color={COLORS.primary} />
                              </TouchableOpacity>
                            </View>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                    </View>
                  </View>
                </ScrollView>
              </View>
            )}
          </ScrollView>
        </>
      )}

      {/* Store Pickup OTP Modal */}
      <Modal
        visible={Boolean(otpModalOrder)}
        transparent
        animationType="slide"
        onRequestClose={() => setOtpModalOrder(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Customer Handover PIN Verification</Text>
              <TouchableOpacity onPress={() => setOtpModalOrder(null)}>
                <Ionicons name="close" size={22} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>
              Order #{otpModalOrder?.orderId} • Ask the customer for their 4-digit personal PIN to verify &amp; mark delivered
            </Text>

            <TextInput
              style={styles.otpInput}
              placeholder="Enter 4-digit PIN"
              placeholderTextColor={COLORS.textLight}
              keyboardType="number-pad"
              maxLength={4}
              value={otpInput}
              onChangeText={(txt) => setOtpInput(txt.replace(/\D/g, '').slice(0, 4))}
            />

            <TouchableOpacity style={styles.modalPrimaryBtn} onPress={handleVerifyOtp}>
              <Text style={styles.modalPrimaryBtnText}>Verify PIN &amp; Complete Handover</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Live Tracking Viewer Modal (Shows ONLY Live Tracking for ALL orders) */}
      <Modal
        visible={Boolean(liveTrackOrder)}
        transparent
        animationType="slide"
        onRequestClose={() => setLiveTrackOrder(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxHeight: '85%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Live Order Tracking</Text>
              <TouchableOpacity onPress={() => setLiveTrackOrder(null)}>
                <Ionicons name="close" size={22} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>Order #{liveTrackOrder?.orderId}</Text>

            {liveTrackOrder && (
              <ScrollView showsVerticalScrollIndicator={false}>
                {!isDeliveredOrderStatus(liveTrackOrder.orderStatus, liveTrackOrder.pickupStatus) &&
                  !String(liveTrackOrder.orderStatus || '').toUpperCase().includes('CANCEL') && (
                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
                    {String(liveTrackOrder.fulfillmentType || '').toUpperCase() !== 'STORE_PICKUP' && (() => {
                      const rawStreet = typeof liveTrackOrder.shippingAddress === 'string'
                        ? liveTrackOrder.shippingAddress.trim()
                        : String(liveTrackOrder.shippingAddress?.address || liveTrackOrder.shippingAddress?.street || '').trim();
                      const areaCity = liveTrackOrder.city || distributor?.city || '';
                      const areaState = liveTrackOrder.state || distributor?.state || '';
                      const areaPin = liveTrackOrder.pincode || distributor?.primaryPincode || '';
                      const destQuery = [rawStreet.length >= 3 ? rawStreet : '', areaCity, areaState, areaPin, 'India'].filter(Boolean).join(', ');
                      const hubOrigin = [distributor?.hubAddress, distributor?.city || areaCity, distributor?.state || areaState, distributor?.primaryPincode || areaPin, 'India'].filter(Boolean).join(', ');
                      if (!destQuery) return null;
                      const dirUrl = `https://www.google.com/maps/dir/?api=1&${hubOrigin ? `origin=${encodeURIComponent(hubOrigin)}&` : ''}destination=${encodeURIComponent(destQuery)}&travelmode=driving`;
                      return (
                        <TouchableOpacity
                          style={{
                            flex: 1,
                            minWidth: 140,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            backgroundColor: '#0284C7',
                            paddingVertical: 9,
                            paddingHorizontal: 12,
                            borderRadius: 9,
                          }}
                          onPress={() => Linking.openURL(dirUrl).catch(() => onToast && onToast('Unable to open Google Maps', 'error'))}
                          activeOpacity={0.85}
                        >
                          <Ionicons name="navigate" size={15} color="#FFFFFF" />
                          <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>Get Directions</Text>
                        </TouchableOpacity>
                      );
                    })()}
                    {!isReadOnly && (
                      <TouchableOpacity
                        style={{
                          flex: 1,
                          minWidth: 150,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          backgroundColor: '#16A34A',
                          paddingVertical: 9,
                          paddingHorizontal: 12,
                          borderRadius: 9,
                        }}
                        onPress={() => {
                          const target = liveTrackOrder;
                          setLiveTrackOrder(null);
                          setOtpInput('');
                          setOtpModalOrder(target);
                        }}
                        activeOpacity={0.85}
                      >
                        <Ionicons name="key-outline" size={15} color="#FFFFFF" />
                        <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>Verify PIN &amp; Deliver</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}

                <VerticalDeliveryStepper order={liveTrackOrder} />

                <View style={[styles.trackInfoBox, { marginTop: 12 }]}>
                  <Text style={styles.trackMeta}>
                    Mode:{' '}
                    <Text style={styles.trackVal}>
                      {String(liveTrackOrder.fulfillmentType || '').toUpperCase() === 'STORE_PICKUP'
                        ? 'Regional Hub Self-Pickup'
                        : liveTrackOrder.tracking?.courierPartner || liveTrackOrder.courierName || 'Blue Dart Express'}
                    </Text>
                  </Text>
                  <Text style={styles.trackMeta}>
                    Tracking / Ref:{' '}
                    <Text style={styles.trackVal}>
                      {liveTrackOrder.tracking?.trackingNumber || liveTrackOrder.trackingNumber || `PICKUP-${liveTrackOrder.orderId}`}
                    </Text>
                  </Text>
                  <Text style={styles.trackMeta}>
                    Location:{' '}
                    <Text style={styles.trackVal}>
                      {liveTrackOrder.tracking?.currentLocation || liveTrackOrder.hubAddress || `${distributor?.city || liveTrackOrder.city || 'Regional'} Hub`}
                    </Text>
                  </Text>
                  <Text style={[styles.trackMeta, { marginBottom: 0 }]}>
                    Est. Delivery:{' '}
                    <Text style={styles.trackVal}>
                      {liveTrackOrder.tracking?.estimatedDelivery || liveTrackOrder.estimatedDelivery || 'Within 2 Days'}
                    </Text>
                  </Text>
                </View>

                <Text style={styles.timelineHeading}>Live Checkpoints</Text>
                {parseTrackingCheckpoints(liveTrackOrder).length === 0 ? (
                  <View style={styles.timelineRow}>
                    <View style={styles.timelineDotActive} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.timelineStatus}>{String(liveTrackOrder.orderStatus || 'PLACED').toUpperCase()}</Text>
                      <Text style={styles.timelineNote}>
                        {liveTrackOrder.tracking?.currentLocation || 'Order active at Regional Hub'} •{' '}
                        {formatDateTimeIST(liveTrackOrder.tracking?.updatedAt || liveTrackOrder.createdAt)}
                      </Text>
                    </View>
                  </View>
                ) : (
                  parseTrackingCheckpoints(liveTrackOrder)
                    .slice()
                    .reverse()
                    .map((cp, idx) => (
                      <View key={idx} style={styles.timelineRow}>
                        <View style={[styles.timelineDot, idx === 0 && styles.timelineDotActive]} />
                        <View style={{ flex: 1 }}>
                          <View style={styles.timelineTopRow}>
                            <Text style={styles.timelineStatus}>{cp.status || liveTrackOrder.orderStatus}</Text>
                            <Text style={styles.timelineTime}>{formatDateTimeIST(cp.timestamp)}</Text>
                          </View>
                          {cp.location ? <Text style={styles.timelineLoc}>{cp.location}</Text> : null}
                          {cp.note ? <Text style={styles.timelineNote}>{cp.note}</Text> : null}
                        </View>
                      </View>
                    ))
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Edit Courier Tracking Modal */}
      <Modal
        visible={Boolean(trackingOrder)}
        transparent
        animationType="slide"
        onRequestClose={() => setTrackingOrder(null)}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Live Shipment Tracking</Text>
                <TouchableOpacity onPress={() => setTrackingOrder(null)}>
                  <Ionicons name="close" size={22} color={COLORS.textMuted} />
                </TouchableOpacity>
              </View>
              <Text style={styles.modalSub}>Order #{trackingOrder?.orderId}</Text>

              {trackingOrder && String(trackingOrder.fulfillmentType || '').toUpperCase() !== 'STORE_PICKUP' && (() => {
                const rawStreet = typeof trackingOrder.shippingAddress === 'string'
                  ? trackingOrder.shippingAddress.trim()
                  : String(trackingOrder.shippingAddress?.address || trackingOrder.shippingAddress?.street || '').trim();
                const areaCity = trackingOrder.city || distributor?.city || '';
                const areaState = trackingOrder.state || distributor?.state || '';
                const areaPin = trackingOrder.pincode || distributor?.primaryPincode || '';
                const destQuery = [rawStreet.length >= 3 ? rawStreet : '', areaCity, areaState, areaPin, 'India'].filter(Boolean).join(', ');
                const hubOrigin = [distributor?.hubAddress, distributor?.city || areaCity, distributor?.state || areaState, distributor?.primaryPincode || areaPin, 'India'].filter(Boolean).join(', ');
                if (!destQuery) return null;
                const dirUrl = `https://www.google.com/maps/dir/?api=1&${hubOrigin ? `origin=${encodeURIComponent(hubOrigin)}&` : ''}destination=${encodeURIComponent(destQuery)}&travelmode=driving`;
                return (
                  <TouchableOpacity
                    style={{
                      marginBottom: 12,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      backgroundColor: '#0284C7',
                      paddingVertical: 9,
                      paddingHorizontal: 14,
                      borderRadius: 9,
                    }}
                    onPress={() => Linking.openURL(dirUrl).catch(() => onToast && onToast('Unable to open Google Maps', 'error'))}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="navigate" size={15} color="#FFFFFF" />
                    <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' }}>
                      Get Directions to Customer (Google Maps)
                    </Text>
                  </TouchableOpacity>
                );
              })()}

              <Text style={styles.fieldLabel}>Courier Partner</Text>
              <View style={styles.courierPillsRow}>
                {['Blue Dart Express', 'Delhivery', 'DTDC'].map((cp) => (
                  <TouchableOpacity
                    key={cp}
                    style={[styles.courierPill, trackingCourier === cp && styles.courierPillActive]}
                    onPress={() => setTrackingCourier(cp)}
                  >
                    <Text style={[styles.courierPillText, trackingCourier === cp && { color: '#FFFFFF' }]}>{cp}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                style={styles.fieldInput}
                value={trackingCourier}
                onChangeText={setTrackingCourier}
                placeholder="Blue Dart Express"
              />

              <Text style={styles.fieldLabel}>AWB / Tracking ID</Text>
              <TextInput
                style={styles.fieldInput}
                value={trackingNumber}
                onChangeText={setTrackingNumber}
                placeholder="e.g. BD504029587IN"
              />

              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
                <Text style={[styles.fieldLabel, { marginBottom: 0 }]}>Current Hub / Checkpoint Location</Text>
                <TouchableOpacity
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    backgroundColor: COLORS.primaryLight,
                    paddingHorizontal: 9,
                    paddingVertical: 4,
                    borderRadius: 14,
                  }}
                  onPress={handleFetchTrackingGps}
                  disabled={fetchingTrackingGps}
                >
                  {fetchingTrackingGps ? (
                    <ActivityIndicator size="small" color={COLORS.primary} />
                  ) : (
                    <Ionicons name="locate-outline" size={14} color={COLORS.primary} />
                  )}
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: COLORS.primary }}>
                    {fetchingTrackingGps ? 'Fetching...' : 'Use GPS'}
                  </Text>
                </TouchableOpacity>
              </View>
              <TextInput
                style={styles.fieldInput}
                value={trackingLocation}
                onChangeText={setTrackingLocation}
                placeholder="e.g. Krishnagiri Logistics Hub"
              />

              <Text style={styles.fieldLabel}>Estimated Delivery</Text>
              <TextInput
                style={styles.fieldInput}
                value={trackingEstDelivery}
                onChangeText={setTrackingEstDelivery}
                placeholder="Within 2 Days (Nearby Hub)"
              />

              <Text style={styles.fieldLabel}>Shipment Status</Text>
              <TouchableOpacity
                style={[styles.dropdownTrigger, { marginBottom: 10 }]}
                onPress={() => setTrackingStatusMenuOpen(!trackingStatusMenuOpen)}
              >
                <Text style={styles.dropdownTriggerText}>
                  {COURIER_STAGES.find((s) => s.value === trackingStatus)?.label || trackingStatus}
                </Text>
                <Ionicons
                  name={trackingStatusMenuOpen ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={COLORS.primary}
                />
              </TouchableOpacity>

              {trackingStatusMenuOpen && (
                <View style={[styles.dropdownMenu, { marginBottom: 12 }]}>
                  {COURIER_STAGES.map((st) => {
                    const active = trackingStatus === st.value;
                    return (
                      <TouchableOpacity
                        key={st.value}
                        style={[styles.dropdownItem, active && styles.dropdownItemSelected]}
                        onPress={() => {
                          setTrackingStatusMenuOpen(false);
                          if (st.value === 'DELIVERED' && !isDeliveredOrderStatus(trackingOrder?.orderStatus, trackingOrder?.pickupStatus)) {
                            const ordToVerify = trackingOrder;
                            setTrackingOrder(null);
                            setOtpInput('');
                            setOtpModalOrder(ordToVerify);
                            return;
                          }
                          setTrackingStatus(st.value);
                        }}
                      >
                        <Text
                          style={[
                            styles.dropdownItemText,
                            active && { color: COLORS.primary, fontWeight: '800' },
                            st.value === 'CANCELLED' && { color: COLORS.rose },
                          ]}
                        >
                          {st.label}
                        </Text>
                        {active && <Ionicons name="checkmark" size={15} color={COLORS.primary} />}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              <TouchableOpacity style={styles.modalPrimaryBtn} onPress={handleSaveTracking}>
                <Text style={styles.modalPrimaryBtnText}>Save Live Tracking</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  topFilters: {
    backgroundColor: '#FFFFFF',
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 14,
    marginBottom: 10,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: COLORS.textDark },
  chipsRow: { gap: 8, marginBottom: 12 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  kpiCard: { width: '48.4%', borderRadius: 14, padding: 12, borderWidth: 1 },
  kpiTitle: { fontSize: 11.5, fontWeight: '800', marginBottom: 4 },
  kpiVal: { fontSize: 20, fontWeight: '900', color: COLORS.textDark },
  kpiSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  tableCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  tableBodyScroll: {
    width: '100%',
  },
  payPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  payPillPaid: { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' },
  payPillPending: { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' },
  payPillText: { fontSize: 11.5, fontWeight: '800', textAlign: 'center' },
  tableHeaderRow: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  thCell: { fontSize: 12, fontWeight: '800', color: COLORS.textMuted },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  tdCell: { justifyContent: 'center', paddingRight: 8 },
  orderIdPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
    marginBottom: 4,
  },
  orderIdPillText: { fontSize: 13, fontWeight: '800', color: COLORS.primary },
  deliveryTypeBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    marginBottom: 4,
  },
  deliveryTypePickup: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  deliveryTypeText: { fontSize: 11, fontWeight: '800', color: '#475569' },
  dateTimeRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 2 },
  dateDark: { fontSize: 12.5, fontWeight: '700', color: COLORS.textDark },
  timeMuted: { fontSize: 12, color: COLORS.textMuted },
  deadlineLine: { fontSize: 12, color: COLORS.textBody, marginBottom: 4 },
  deadlineDate: { fontWeight: '800', color: COLORS.primary },
  slaPillBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  slaPillDelayed: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  slaPillDone: { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' },
  slaPillNormal: { backgroundColor: '#EEF2FF', borderColor: '#C7D2FE' },
  slaPillText: { fontSize: 12, fontWeight: '800' },
  custNameCell: { fontSize: 14, fontWeight: '700', color: COLORS.textDark },
  itemsCountPill: { backgroundColor: COLORS.borderLight, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  marginText: { fontSize: 12, fontWeight: '700', color: COLORS.emeraldDark, marginTop: 1 },
  tableActionRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  inspectPillBtn: { backgroundColor: COLORS.primaryLight, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  inspectPillText: { fontSize: 13, fontWeight: '800', color: COLORS.primary },
  trackMiniBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FAFAFC',
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
  },
  dropdownTriggerText: { fontSize: 13.5, fontWeight: '800', color: COLORS.primary },
  dropdownMenu: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    marginTop: 6,
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  dropdownItemSelected: { backgroundColor: '#F8FAFC' },
  dropdownItemText: { fontSize: 12.5, fontWeight: '700', color: COLORS.textDark },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: COLORS.borderLight,
  },
  chipActive: { backgroundColor: COLORS.primary },
  chipText: { fontSize: 13.5, fontWeight: '700', color: COLORS.textBody },
  chipTextActive: { color: '#FFFFFF' },
  listScroll: { flex: 1 },
  listContent: { flexGrow: 1, padding: 14, paddingBottom: 92 },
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
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
  },
  orderHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  orderIdText: { fontSize: 14, fontWeight: '800', color: COLORS.textDark },
  orderMeta: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  typeBadge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10 },
  badgeBlue: { backgroundColor: COLORS.primaryLight },
  badgeAmber: { backgroundColor: COLORS.amberBg },
  typeBadgeText: { fontSize: 11, fontWeight: '800' },
  textBlue: { color: COLORS.primary },
  textAmber: { color: COLORS.amber },
  orderDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  statusPillText: { fontSize: 12, fontWeight: '800' },
  amountRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemsCountText: { fontSize: 13, color: COLORS.textMuted, fontWeight: '600' },
  amountText: { fontSize: 16, fontWeight: '900', color: COLORS.textDark },

  // Detail View Styles
  detailTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  detailBackBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detailBackText: { fontSize: 13.5, fontWeight: '800', color: COLORS.primary },
  detailTrackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  detailTrackBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  detailContent: { padding: 14, paddingBottom: 110, gap: 12 },
  detailCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  detailHeaderRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  detailOrderId: { fontSize: 16, fontWeight: '900', color: COLORS.textDark },
  detailDate: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  stepperWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  stepItem: { alignItems: 'center', flex: 1 },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  stepDotDone: { backgroundColor: COLORS.emerald },
  stepLabel: { fontSize: 10.5, fontWeight: '700', color: COLORS.textMuted },
  stepLabelDone: { color: COLORS.textDark },
  cancelBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.roseBg,
    borderWidth: 1,
    borderColor: COLORS.roseBorder,
    borderRadius: 12,
    padding: 12,
  },
  cancelBannerTitle: { fontSize: 13, fontWeight: '800', color: COLORS.rose },
  cancelBannerSub: { fontSize: 12, color: COLORS.textBody, marginTop: 2 },
  pickupBanner: {
    backgroundColor: COLORS.emeraldBg,
    borderWidth: 1,
    borderColor: COLORS.emeraldBorder,
    borderRadius: 14,
    padding: 14,
  },
  pickupBannerTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.emeraldDark },
  pickupBannerSub: { fontSize: 12, color: COLORS.textBody, lineHeight: 17 },
  pickupBtnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  sectionHeading: { fontSize: 14, fontWeight: '800', color: COLORS.textDark, marginBottom: 10 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 5 },
  infoMain: { fontSize: 14, fontWeight: '700', color: COLORS.textDark },
  infoSub: { fontSize: 12.5, color: COLORS.textBody, flex: 1, lineHeight: 18 },
  itemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, gap: 10 },
  itemRowBorder: { borderTopWidth: 1, borderTopColor: COLORS.borderLight },
  itemName: { fontSize: 13.5, fontWeight: '700', color: COLORS.textDark },
  itemMeta: { fontSize: 11.5, color: COLORS.textMuted, marginTop: 2 },
  itemSubtotal: { fontSize: 13.5, fontWeight: '800', color: COLORS.textDark },
  summaryDivider: { borderTopWidth: 1, borderTopColor: COLORS.border, marginVertical: 10 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  summaryLbl: { fontSize: 12.5, color: COLORS.textMuted, fontWeight: '600' },
  summaryTotal: { fontSize: 15.5, fontWeight: '900', color: COLORS.textDark },
  summaryVal: { fontSize: 13.5, fontWeight: '800' },
  trackCardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  trackInfoBox: {
    backgroundColor: COLORS.background,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    marginBottom: 12,
  },
  trackMeta: { fontSize: 12.5, color: COLORS.textMuted, marginBottom: 4 },
  trackVal: { fontWeight: '700', color: COLORS.textDark },
  slaTag: { fontSize: 10.5, fontWeight: '700', color: COLORS.emeraldDark },
  timelineHeading: { fontSize: 12.5, fontWeight: '800', color: COLORS.textDark, marginBottom: 8 },
  timelineRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10 },
  timelineDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.border, marginTop: 4 },
  timelineDotActive: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.emerald, marginTop: 4 },
  timelineTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  timelineStatus: { fontSize: 12.5, fontWeight: '800', color: COLORS.textDark },
  timelineTime: { fontSize: 11, color: COLORS.textMuted },
  timelineLoc: { fontSize: 12, fontWeight: '600', color: COLORS.primary, marginTop: 1 },
  timelineNote: { fontSize: 11.5, color: COLORS.textMuted, marginTop: 1 },
  invoiceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    backgroundColor: COLORS.background,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  invoiceCell: { width: '47%' },
  invoiceLbl: { fontSize: 10.5, fontWeight: '700', color: COLORS.textMuted, textTransform: 'uppercase' },
  invoiceVal: { fontSize: 13, fontWeight: '800', color: COLORS.textDark, marginTop: 2 },
  courierPillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  courierPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.borderLight,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  courierPillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  courierPillText: { fontSize: 11.5, fontWeight: '700', color: COLORS.textDark },
  stageGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stagePill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.borderLight,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stagePillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  stagePillDanger: { backgroundColor: COLORS.roseBg, borderColor: COLORS.roseBorder },
  stagePillText: { fontSize: 11.5, fontWeight: '800', color: COLORS.textDark },
  stagePillTextActive: { color: '#FFFFFF' },

  actionsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: '#FFFFFF',
  },
  outlineBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: COLORS.primary,
  },
  primaryBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.textDark },
  modalSub: { fontSize: 12.5, color: COLORS.textMuted, marginBottom: 14 },
  sendOtpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 10,
    paddingVertical: 10,
    marginBottom: 12,
  },
  sendOtpBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  otpInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    height: 48,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 6,
    color: COLORS.textDark,
    marginBottom: 14,
  },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textBody, marginBottom: 4 },
  fieldInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    height: 42,
    paddingHorizontal: 12,
    fontSize: 13.5,
    color: COLORS.textDark,
    marginBottom: 12,
  },
  modalPrimaryBtn: {
    backgroundColor: COLORS.primary,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  modalPrimaryBtnText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  codPendingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.amberBg,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    width: '100%',
  },
  codPendingText: { flex: 1, fontSize: 11.5, fontWeight: '700', color: '#92400E' },
});
