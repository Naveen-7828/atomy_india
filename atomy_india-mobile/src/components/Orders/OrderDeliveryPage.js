import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  Alert,
  Platform,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Rect, Circle, Line, Text as SvgText, G } from 'react-native-svg';
import { COLORS } from '../../constants/theme';
import { ALL_PRODUCTS } from '../../data/mockData';
import { OFFICIAL_DISTRIBUTOR_PRICES } from '../../data/officialDistributorPrices';
import { addNotification } from '../../services/notificationService';
import { submitProductReviewApi, fetchOrderReviewsApi } from '../../services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

const phoenixLogo = require('../../../assets/logo.png');

// 1. Vector SVG Model: Envelope Mover
function EnvelopeModel({ size = 1 }) {
  return (
    <View style={styles.svgWrap}>
      <Svg width={36 * size} height={26 * size} viewBox="0 0 34 24" fill="none">
        <Line x1="1" y1="8" x2="6" y2="8" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" opacity={0.8} />
        <Line x1="0" y1="12" x2="5" y2="12" stroke="#08267E" strokeWidth="2" strokeLinecap="round" />
        <Line x1="2" y1="16" x2="6" y2="16" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" opacity={0.8} />
        <Rect x="7" y="3" width="25" height="18" rx="3" fill="#08267E" stroke="#08267E" strokeWidth="1.2" />
        <Path d="M8 5L19.5 14L31 5" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx="19.5" cy="14" r="2.2" fill="#fef08a" />
      </Svg>
    </View>
  );
}

// 2. Vector SVG Model: Parcel Carton Box Mover
function ParcelCartonModel({ size = 1 }) {
  return (
    <View style={styles.svgWrap}>
      <Svg width={36 * size} height={32 * size} viewBox="0 0 34 30" fill="none">
        <Path d="M17 2L31 9L17 16L3 9L17 2Z" fill="#f59e0b" stroke="#b45309" strokeWidth="1.2" />
        <Path d="M3 9V22L17 29V16L3 9Z" fill="#d97706" stroke="#92400e" strokeWidth="1.2" />
        <Path d="M31 9V22L17 29V16L31 9Z" fill="#b45309" stroke="#78350f" strokeWidth="1.2" />
        <Path d="M17 2V16" stroke="#ffffff" strokeWidth="2.8" strokeDasharray="2.5 1.5" />
        <Path d="M10 5.5L24 12.5" stroke="#fef3c7" strokeWidth="2.2" />
        <Rect x="21" y="18" width="6" height="4.5" rx="0.5" fill="#ffffff" opacity={0.9} />
      </Svg>
    </View>
  );
}

// 3. Vector SVG Model: Blue Dart Express Van/Truck Mover
function BlueDartTruckModel({ size = 1 }) {
  return (
    <View style={styles.svgWrap}>
      <Svg width={60 * size} height={34 * size} viewBox="0 0 56 32" fill="none">
        <Circle cx="2" cy="19" r="1.5" fill="#94a3b8" opacity={0.6} />
        <Circle cx="0.5" cy="17.5" r="1" fill="#cbd5e1" opacity={0.4} />
        <Rect x="4" y="5" width="32" height="17" rx="2" fill="#08267E" stroke="#08267E" strokeWidth="1.4" />
        <Rect x="6" y="9" width="28" height="5" rx="1" fill="#ffffff" />
        <SvgText x="8" y="12.8" fontSize="3.8" fontWeight="900" fill="#08267E">BLUE DART</SvgText>
        <Path d="M36 10H46L51 16V23H36V10Z" fill="#08267E" stroke="#08267E" strokeWidth="1.4" />
        <Path d="M38 12H44.5L48 16H38V12Z" fill="#EEF2FF" />
        <Circle cx="50" cy="19" r="1.5" fill="#fef08a" />
        <Path d="M51 18.5L55 17V21L51 19.5Z" fill="#fef08a" opacity={0.6} />
        <Rect x="4" y="22" width="46" height="1.8" fill="#1e293b" />
        <Circle cx="13" cy="23.5" r="5" fill="#0f172a" stroke="#334155" strokeWidth="1" />
        <Circle cx="13" cy="23.5" r="2.8" fill="#cbd5e1" />
        <Circle cx="13" cy="23.5" r="1.2" fill="#1e293b" />
        <Circle cx="43" cy="23.5" r="5" fill="#0f172a" stroke="#334155" strokeWidth="1" />
        <Circle cx="43" cy="23.5" r="2.8" fill="#cbd5e1" />
        <Circle cx="43" cy="23.5" r="1.2" fill="#1e293b" />
      </Svg>
    </View>
  );
}

// 4. Vector SVG Model: Delivery Boy on Motorbike Mover
function DeliveryBikeModel({ size = 1 }) {
  return (
    <View style={styles.svgWrap}>
      <Svg width={56 * size} height={38 * size} viewBox="0 0 52 36" fill="none">
        <Line x1="1" y1="20" x2="6" y2="20" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
        <Line x1="3" y1="24" x2="8" y2="24" stroke="#08267E" strokeWidth="2" strokeLinecap="round" />
        <Rect x="13" y="11" width="8" height="10" rx="1.5" fill="#10b981" stroke="#047857" strokeWidth="1.2" />
        <Rect x="15" y="13" width="4" height="4.5" rx="0.5" fill="#ffffff" opacity={0.9} />
        <Circle cx="26" cy="7" r="4.2" fill="#08267E" stroke="#08267E" strokeWidth="1.2" />
        <Path d="M27 6.5H30.5" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
        <Path d="M25 11L27 18L22 22" stroke="#08267E" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <Path d="M25 13L32 16" stroke="#08267E" strokeWidth="2.5" strokeLinecap="round" />
        <Circle cx="33" cy="16" r="1.2" fill="#0f172a" />
        <Path d="M14 26L23 23L32 16L34 22L38 26" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        <Path d="M23 23H29" stroke="#ef4444" strokeWidth="3.5" strokeLinecap="round" />
        <Path d="M35 19L39 18V21L35 20Z" fill="#fef08a" />
        <Circle cx="12" cy="26.5" r="5.2" fill="#0f172a" stroke="#334155" strokeWidth="1" />
        <Circle cx="12" cy="26.5" r="2.8" fill="#cbd5e1" />
        <Circle cx="12" cy="26.5" r="1.2" fill="#1e293b" />
        <Circle cx="40" cy="26.5" r="5.2" fill="#0f172a" stroke="#334155" strokeWidth="1" />
        <Circle cx="40" cy="26.5" r="2.8" fill="#cbd5e1" />
        <Circle cx="40" cy="26.5" r="1.2" fill="#1e293b" />
      </Svg>
    </View>
  );
}

// Check if order is Hub Counter Pickup
// Resolve high quality authentic product image from item, order, or product catalog
function resolveOrderProductImage(item, order) {
  // 1. Direct explicit image
  const direct = item?.image || item?.img || item?.productImage || order?.image || order?.productImage;
  const isGenericPlaceholder = typeof direct === 'string' && direct.includes('260326000051085.jpg');

  if (direct && typeof direct === 'string' && direct.startsWith('http') && !isGenericPlaceholder) {
    return direct;
  }

  // 2. Lookup by product id or code in ALL_PRODUCTS catalog
  const rawId = item?.id || item?.productId || item?.code || order?.productId;
  if (rawId && Array.isArray(ALL_PRODUCTS)) {
    const idClean = String(rawId).trim().toUpperCase();
    const matchId = ALL_PRODUCTS.find(p => String(p.id).trim().toUpperCase() === idClean);
    if (matchId?.img || matchId?.image) return matchId.img || matchId.image;
  }

  // 3. Lookup by product name or title in ALL_PRODUCTS catalog
  const rawName = item?.name || item?.productName || item?.title || order?.title || '';
  const cleanName = String(rawName).toLowerCase().replace(/[*+\-_]/g, ' ').trim();
  if (cleanName && Array.isArray(ALL_PRODUCTS)) {
    // Exact or normalized match
    const exact = ALL_PRODUCTS.find(p => (p.name || '').toLowerCase().trim() === cleanName);
    if (exact?.img || exact?.image) return exact.img || exact.image;

    // Substring match
    const matchSub = ALL_PRODUCTS.find(p => {
      const pName = (p.name || '').toLowerCase().trim();
      return pName.includes(cleanName) || cleanName.includes(pName);
    });
    if (matchSub?.img || matchSub?.image) return matchSub.img || matchSub.image;

    // Token match
    const tokens = cleanName.split(/\s+/).filter(w => w.length > 3);
    if (tokens.length > 0) {
      const tokenMatch = ALL_PRODUCTS.find(p => {
        const pName = (p.name || '').toLowerCase();
        return tokens.every(t => pName.includes(t));
      });
      if (tokenMatch?.img || tokenMatch?.image) return tokenMatch.img || tokenMatch.image;
    }
  }

  if (direct && typeof direct === 'string' && direct.startsWith('http')) {
    return direct;
  }

  return 'https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg';
}

function getStableAwb(orderId, existingTracking) {
  if (existingTracking && typeof existingTracking === 'string' && existingTracking.trim() && !existingTracking.startsWith('ATMY-')) {
    return existingTracking.trim();
  }
  if (!orderId) return 'BD942817260IN';
  let hash = 0;
  for (let i = 0; i < orderId.length; i++) {
    hash = ((hash << 5) - hash) + orderId.charCodeAt(i);
    hash |= 0;
  }
  const positive = Math.abs(hash);
  const num = 100000000 + (positive % 900000000);
  return `BD${num}IN`;
}

function isStorePickupOrder(order) {
  if (!order) return false;
  return Boolean(
    order.fulfillmentType === 'STORE_PICKUP' ||
    order.shippingMethod === 'STORE_PICKUP' ||
    order.isPickup === true ||
    (order.pickupStatus && order.pickupStatus !== 'NONE') ||
    (typeof order.shippingAddress === 'string' && order.shippingAddress.toLowerCase().includes('direct store pickup')) ||
    (order.hubName && !order.courier)
  );
}

// Compute target stage from order status matching website
function computeTargetStage(order) {
  if (!order) return 1;
  const isPickup = isStorePickupOrder(order);
  const orderStatus = String(order.orderStatus || '').toUpperCase().trim();
  const status = String(order.status || '').toUpperCase().trim();
  const pickupStatus = String(order.pickupStatus || '').toUpperCase().trim();
  const trackingStatus = String(order.tracking?.currentStatus || '').toUpperCase().trim();

  // If order explicitly marked cancelled
  if (orderStatus.includes('CANCEL') || status.includes('CANCEL') || trackingStatus.includes('CANCEL')) {
    return 3;
  }

  if (isPickup) {
    // Stage 4: Delivered / Collected (ONLY when confirmed delivered/collected, never matching "Cash on Delivery")
    const isExplicitlyDelivered =
      orderStatus === 'DELIVERED' ||
      orderStatus === 'COLLECTED' ||
      pickupStatus === 'COLLECTED' ||
      pickupStatus === 'DELIVERED' ||
      trackingStatus === 'DELIVERED' ||
      status === 'DELIVERED' ||
      status === 'COLLECTED' ||
      status === 'HANDED_OVER' ||
      status === 'PARCEL COLLECTED';

    if (isExplicitlyDelivered) {
      return 4;
    }
    // Stage 3: Ready for Pickup
    if (
      orderStatus === 'READY_FOR_PICKUP' ||
      orderStatus === 'READY_TO_PICKUP' ||
      pickupStatus === 'READY_FOR_PICKUP' ||
      pickupStatus === 'READY_TO_PICKUP' ||
      trackingStatus === 'READY_FOR_PICKUP' ||
      trackingStatus === 'READY_TO_PICKUP' ||
      status === 'READY FOR PICKUP' ||
      status === 'READY TO PICK UP' ||
      status === 'READY_FOR_PICKUP'
    ) {
      return 3;
    }
    // Stage 2: Preparing / Packing (ONLY when explicitly set by Admin/Distributor)
    if (
      orderStatus === 'PROCESSING' ||
      orderStatus === 'PREPARING' ||
      trackingStatus === 'PROCESSING' ||
      trackingStatus === 'PREPARING' ||
      status === 'PREPARING' ||
      status === 'PREPARING SHIPMENT' ||
      status === 'PROCESSING' ||
      pickupStatus === 'PREPARING' ||
      pickupStatus === 'PACKING' ||
      pickupStatus === 'PACKED'
    ) {
      return 2;
    }
    // Otherwise Stage 1: Order Placed (Default for new orders, PLACED, Cash on Delivery, Payment Completed, PENDING_PACKING)
    return 1;
  }

  // Courier Doorstep Delivery:
  if (orderStatus === 'DELIVERED' || trackingStatus === 'DELIVERED' || status === 'DELIVERED') {
    return 5;
  }
  if (orderStatus === 'OUT_FOR_DELIVERY' || trackingStatus === 'OUT_FOR_DELIVERY' || status === 'OUT FOR DELIVERY') {
    return 4;
  }
  if (
    orderStatus === 'SHIPPED' ||
    orderStatus === 'IN_TRANSIT' ||
    trackingStatus === 'SHIPPED' ||
    trackingStatus === 'IN_TRANSIT' ||
    status === 'IN TRANSIT' ||
    status === 'SHIPPED' ||
    status === 'DISPATCHED'
  ) {
    return 3;
  }
  if (
    orderStatus === 'PROCESSING' ||
    orderStatus === 'PREPARING' ||
    trackingStatus === 'PROCESSING' ||
    trackingStatus === 'PREPARING' ||
    status === 'PREPARING SHIPMENT' ||
    status === 'PROCESSING' ||
    status === 'PREPARING'
  ) {
    return 2;
  }
  // Otherwise Stage 1: Order Placed (Default)
  return 1;
}

// Vertical & Horizontal animated delivery status stepper matching website
function VerticalDeliveryStepper({ order, defaultMode = 'vertical' }) {
  const isCancelled = useMemo(() => {
    const s1 = String(order?.status || '').toLowerCase();
    const s2 = String(order?.orderStatus || '').toLowerCase();
    const s3 = String(order?.tracking?.currentStatus || '').toLowerCase();
    return s1.includes('cancel') || s2.includes('cancel') || s3.includes('cancel');
  }, [order]);

  const isPickup = useMemo(() => isStorePickupOrder(order), [order]);
  const targetStage = useMemo(() => computeTargetStage(order), [order]);
  const [currentStep, setCurrentStep] = useState(1);
  const [lineProgress, setLineProgress] = useState(0);
  const [stepperMode, setStepperMode] = useState(defaultMode); // 'vertical' | 'horizontal'

  // Restart progression when order changes
  useEffect(() => {
    setCurrentStep(1);
    setLineProgress(0);
  }, [order?.id, order?.orderId]);

  // Adjust immediately if target stage is set lower
  useEffect(() => {
    if (currentStep > targetStage) {
      setCurrentStep(targetStage);
      setLineProgress(100);
    }
  }, [targetStage, currentStep]);

  // One by one stage progression with smooth animated delay
  useEffect(() => {
    if (currentStep < targetStage) {
      setLineProgress(0);
      const startTime = Date.now();
      const duration = 1200; // 1.2s delay per stage

      const interval = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const pct = Math.min(100, (elapsed / duration) * 100);
        setLineProgress(pct);

        if (elapsed >= duration) {
          clearInterval(interval);
          setCurrentStep((prev) => Math.min(targetStage, prev + 1));
        }
      }, 40);

      return () => clearInterval(interval);
    } else {
      setLineProgress(100);
    }
  }, [currentStep, targetStage]);

  const pickupStages = [
    {
      num: 1,
      label: 'Order Placed',
      sub: 'Payment Confirmed',
      moverType: 'envelope',
      moverLabel: 'Order Confirmed',
      icon: 'receipt-outline',
    },
    {
      num: 2,
      label: 'Preparing',
      sub: 'Hub Staff Packing Items',
      moverType: 'package',
      moverLabel: 'Packing Goods',
      icon: 'cube-outline',
    },
    {
      num: 3,
      label: 'Ready to Pick Up',
      sub: 'Package Waiting at Hub Counter',
      moverType: 'package',
      moverLabel: 'Available at Counter',
      icon: 'cube-outline',
    },
    {
      num: 4,
      label: 'Delivered',
      sub: 'Verified via OTP & Handed Over',
      moverType: 'done',
      moverLabel: 'Handed to Customer',
      icon: 'checkmark-done-circle',
    },
  ];

  const stages = isCancelled ? [
    {
      num: 1,
      label: 'Order Placed',
      sub: 'Payment Confirmed & Verified',
      moverType: 'envelope',
      moverLabel: 'Order Confirmation Sent',
      icon: 'receipt-outline',
    },
    {
      num: 2,
      label: 'Processing & Check',
      sub: 'Pre-Dispatch Window',
      moverType: 'package',
      moverLabel: 'Review Completed',
      icon: 'cube-outline',
    },
    {
      num: 3,
      label: 'Order Cancelled',
      sub: '100% Refund Initiated',
      moverType: 'done',
      moverLabel: 'Cancellation Recorded',
      icon: 'close-circle-outline',
    },
  ] : isPickup ? pickupStages : [
    {
      num: 1,
      label: 'Order Placed',
      sub: 'Payment Confirmed & Verified',
      moverType: 'envelope',
      moverLabel: 'Order Confirmation Sent',
      icon: 'receipt-outline',
    },
    {
      num: 2,
      label: 'Preparing',
      sub: 'Warehouse Packaging & QC Complete',
      moverType: 'package',
      moverLabel: 'Carton Box Packed',
      icon: 'cube-outline',
    },
    {
      num: 3,
      label: 'In Transit',
      sub: 'Blue Dart Dispatch & Line-Haul',
      moverType: 'truck',
      moverLabel: 'Blue Dart Express In Transit',
      icon: 'airplane-outline',
    },
    {
      num: 4,
      label: 'Out for Delivery',
      sub: 'Arrived at Local Courier Hub',
      moverType: 'bike',
      moverLabel: 'Courier Out on Bike',
      icon: 'bicycle-outline',
    },
    {
      num: 5,
      label: 'Delivered',
      sub: 'Package Delivered at Doorstep',
      moverType: 'done',
      moverLabel: 'Handed to Customer',
      icon: 'checkmark-done-circle',
    },
  ];

  return (
    <View style={styles.verticalStepperWrapper}>
      {/* 1. Live Shipping Status Header */}
      <View style={styles.stepperLiveHeader}>
        <View style={styles.statusHeaderLeftRow}>
          <View style={[styles.livePulseDot, isCancelled && { backgroundColor: '#DC2626' }]} />
          <Text style={[styles.stepperLiveTitle, isCancelled && { color: '#DC2626' }]}>
            {isCancelled ? 'ORDER CANCELLATION & TRANSIT STATUS' : 'LIVE SHIPPING STATUS'}
          </Text>
        </View>
      </View>

      {/* 2. STEPPER VIEW SWITCHER (Horizontal Flow matching website or Vertical Sequence) */}
      {stepperMode === 'horizontal' ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalStepperContent}
        >
          {stages.map((st, idx) => {
            const isCancelledTerminal = Boolean(isCancelled && st.num === 3);
            const isFinalStage = isCancelled ? st.num === 3 : (isPickup ? st.num === 4 : st.num === 5);
            const isDelivered = !isCancelled && (isPickup ? currentStep >= 4 : currentStep >= 5);
            const isCompleted = currentStep > st.num || (st.num === 1 && currentStep >= 1) || (isFinalStage && isDelivered);
            const isCurrent = currentStep === st.num && !(isFinalStage && isDelivered);
            const isLast = idx === stages.length - 1;

            return (
              <React.Fragment key={st.num}>
                <View style={styles.hStageNode}>
                  <View
                    style={[
                      styles.hStageCircle,
                      isCompleted && styles.hStageCircleCompleted,
                      isCurrent && styles.hStageCircleCurrent,
                      isCancelledTerminal && (isCurrent || isCompleted) && { backgroundColor: '#DC2626', borderColor: '#B91C1C' },
                    ]}
                  >
                    {isCancelledTerminal && (isCurrent || isCompleted) ? (
                      <Ionicons name="close" size={17} color="#FFFFFF" />
                    ) : isCompleted ? (
                      <Ionicons name="checkmark-sharp" size={17} color="#FFFFFF" />
                    ) : (
                      <Text style={[styles.hStageNumber, isCurrent && styles.hStageNumberCurrent]}>
                        {st.num}
                      </Text>
                    )}
                    {isCurrent && <View style={[styles.hGlowRing, isCancelledTerminal && { borderColor: '#EF4444' }]} />}
                  </View>
                  <Text
                    style={[
                      styles.hStageTitle,
                      isCurrent && styles.hStageTitleCurrent,
                      isCancelledTerminal && { color: '#DC2626', fontWeight: '800' },
                    ]}
                  >
                    {st.label}
                  </Text>
                  <Text style={styles.hStageSub}>{st.sub}</Text>
                  {isCurrent && (
                    <View
                      style={[
                        styles.hLiveBadge,
                        isCancelledTerminal && { backgroundColor: '#FEE2E2', borderColor: '#FCA5A5', borderWidth: 1 },
                      ]}
                    >
                      <Text style={[styles.hLiveBadgeText, isCancelledTerminal && { color: '#DC2626' }]}>
                        {isCancelledTerminal ? 'CANCELLED & REFUNDED' : isFinalStage ? 'DELIVERED 🎉' : 'IN PROGRESS'}
                      </Text>
                    </View>
                  )}
                  {isFinalStage && isDelivered && !isCurrent && (
                    <View style={[styles.hLiveBadge, { backgroundColor: '#10b981' }]}>
                      <Text style={styles.hLiveBadgeText}>
                        DELIVERED 🎉
                      </Text>
                    </View>
                  )}
                </View>

                {!isLast && (
                  <View style={styles.hConnectorTrack}>
                    <View style={styles.hDottedLine} />
                    <View
                      style={[
                        styles.hFilledLine,
                        {
                          width:
                            currentStep > st.num
                              ? '100%'
                              : currentStep === st.num
                              ? `${lineProgress}%`
                              : '0%',
                        },
                      ]}
                    />

                    {/* Mover Vehicle positioned across line */}
                    {currentStep === st.num && (
                      <View
                        style={[
                          styles.hMoverWrap,
                          {
                            left: `${Math.max(0, Math.min(85, lineProgress))}%`,
                          },
                        ]}
                      >
                        {idx === 0 && <EnvelopeModel size={0.85} />}
                        {idx === 1 && <ParcelCartonModel size={0.85} />}
                        {idx === 2 && <BlueDartTruckModel size={0.8} />}
                        {idx === 3 && <DeliveryBikeModel size={0.8} />}
                      </View>
                    )}
                  </View>
                )}
              </React.Fragment>
            );
          })}
        </ScrollView>
      ) : (
        /* Vertical Sequence with Vector SVG Models along each connector */
        <View style={styles.verticalStagesList}>
          {stages.map((st, idx) => {
            const isCancelledTerminal = Boolean(isCancelled && st.num === 3);
            const isFinalStage = isCancelled ? st.num === 3 : st.num === (isPickup ? 4 : 5);
            const isDeliveredStage = !isCancelled && (isPickup ? currentStep >= 4 : currentStep >= 5);
            const isDone = currentStep > st.num || (isFinalStage && isDeliveredStage);
            const isCurrent = currentStep === st.num && !(isFinalStage && isDeliveredStage);
            const isFuture = currentStep < st.num;
            const isLast = idx === stages.length - 1;

            return (
              <View key={st.num} style={styles.verticalStageBlock}>
                {/* Stage Node Row */}
                <View style={styles.stageNodeRow}>
                  {/* Node Circle */}
                  <View
                    style={[
                      styles.stageCircle,
                      isDone && styles.stageCircleDone,
                      isCurrent && styles.stageCircleCurrent,
                      isFuture && styles.stageCircleFuture,
                      isCancelledTerminal && (isCurrent || isDone) && { backgroundColor: '#DC2626', borderColor: '#B91C1C' },
                    ]}
                  >
                    {isCancelledTerminal && (isCurrent || isDone) ? (
                      <Ionicons name="close" size={15} color="#FFFFFF" />
                    ) : isDone ? (
                      <Ionicons name="checkmark-sharp" size={15} color="#FFFFFF" />
                    ) : (
                      <Text
                        style={[
                          styles.stageNumberText,
                          isCurrent && styles.stageNumberTextCurrent,
                          isFuture && styles.stageNumberTextFuture,
                        ]}
                      >
                        {st.num}
                      </Text>
                    )}
                    {isCurrent && <View style={[styles.stageGlowPulse, isCancelledTerminal && { borderColor: '#EF4444' }]} />}
                  </View>

                  {/* Stage Info */}
                  <View style={styles.stageTextWrap}>
                    <View style={styles.stageTitleRow}>
                      <Text
                        style={[
                          styles.stageTitleText,
                          isCurrent && styles.stageTitleTextCurrent,
                          isDone && styles.stageTitleTextDone,
                          isFuture && styles.stageTitleTextFuture,
                          isCancelledTerminal && { color: '#DC2626', fontWeight: '800' },
                        ]}
                      >
                        {st.label}
                      </Text>

                      {isCurrent && (
                        <View
                          style={[
                            styles.activeStageTag,
                            isCancelledTerminal && { backgroundColor: '#FEE2E2', borderColor: '#FCA5A5', borderWidth: 1 },
                          ]}
                        >
                          <View style={[styles.tinyPulseDot, isCancelledTerminal && { backgroundColor: '#DC2626' }]} />
                          <Text style={[styles.activeStageTagText, isCancelledTerminal && { color: '#DC2626' }]}>
                            {isCancelledTerminal
                              ? 'CANCELLED & REFUNDED'
                              : st.num === (isPickup ? 4 : 5)
                              ? 'DELIVERED 🎉'
                              : 'IN PROGRESS'}
                          </Text>
                        </View>
                      )}

                      {isDone && (
                        <View style={styles.completedTag}>
                          <Text style={styles.completedTagText}>✓ Completed</Text>
                        </View>
                      )}
                    </View>

                    <Text style={styles.stageSubText}>{st.sub}</Text>
                  </View>
                </View>

                {/* Segment Between Stages: Dotted Track + Vector SVG Moving Model */}
                {!isLast && (
                  <View style={styles.connectorSegmentWrapper}>
                    {/* Vertical Dotted Line Column */}
                    <View style={styles.connectorLineColumn}>
                      <View style={styles.verticalDottedTrack} />
                      <View
                        style={[
                          styles.verticalFilledTrack,
                          {
                            height:
                              currentStep > st.num
                                ? '100%'
                                : currentStep === st.num
                                ? `${lineProgress}%`
                                : '0%',
                          },
                        ]}
                      />
                    </View>

                    {/* MOVING VECTOR SVG MODEL (Only active stage, no background, no text content) */}
                    {currentStep === st.num && (
                      <View
                        style={[
                          styles.verticalMoverWrap,
                          {
                            top: 2 + (lineProgress / 100) * 38,
                          },
                        ]}
                      >
                        {idx === 0 && <EnvelopeModel size={0.75} />}
                        {idx === 1 && <ParcelCartonModel size={0.75} />}
                        {idx === 2 && <BlueDartTruckModel size={0.65} />}
                        {idx === 3 && <DeliveryBikeModel size={0.65} />}
                      </View>
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

// Standard Reason Catalog matching customer website (Amazon / Myntra benchmark)
export const MOBILE_CANCELLATION_REASONS = [
  { id: 'mistake', title: 'Order created by mistake', desc: 'Placed order unintentionally or duplicate' },
  { id: 'address', title: 'Need to change delivery address or phone', desc: 'Entered incorrect address/phone details' },
  { id: 'delivery_delay', title: 'Expected delivery date is too long', desc: 'Urgent requirement / delivery too late' },
  { id: 'payment_method', title: 'Want to change payment method / UPI', desc: 'Switch to another card or UPI account' },
  { id: 'better_deal', title: 'Found better price or changed mind', desc: 'Purchasing through alternate distributor' },
  { id: 'coupon_missed', title: 'Forgot to apply coupon discount', desc: 'Re-order with promotional voucher' },
  { id: 'other', title: 'Other reason', desc: 'Distributor or personal circumstance' },
];

export const MOBILE_RETURN_REASONS = [
  { id: 'damaged_transit', title: 'Damaged in transit before delivery', desc: 'Crushed box, broken bottle, spilled liquid on arrival' },
  { id: 'wrong_item', title: 'Wrong product or variant delivered', desc: 'Different SKU, item, or quantity received' },
  { id: 'defective', title: 'Defective pump or dispenser stuck', desc: 'Spray nozzle broken or manufacturing defect' },
  { id: 'missing_item', title: 'Missing item in sealed package', desc: 'Partial shipment or item absent from invoice' },
  { id: 'quality_dissatisfaction', title: '30-Day Satisfaction Guarantee claim', desc: 'Quality did not meet expectations' },
  { id: 'allergic_reaction', title: 'Skin sensitivity or reaction', desc: 'Adverse reaction to cosmetic formula' },
  { id: 'expired', title: 'Expired or near-expiry product', desc: 'Manufacturing date does not meet criteria' },
  { id: 'other', title: 'Other reason', desc: 'Provide details for quality review' },
];

export default function OrderDeliveryPage({
  placedOrders = [],
  onNavigateHome,
  onNavigateBack,
  onCartPress,
  onProductClick,
  onAddToCart,
  cartCount = 0,
}) {
  const [activeFilter, setActiveFilter] = useState('all'); // 'all' | 'processing' | 'in_transit' | 'delivered'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTrackOrder, setSelectedTrackOrder] = useState(null);
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const [activeInvoiceOrder, setActiveInvoiceOrder] = useState(null);
  const [localOrdersOverrides, setLocalOrdersOverrides] = useState({});
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [detailOrder, setDetailOrder] = useState(null);
  const [statusFilters, setStatusFilters] = useState([]);
  const [timeFilter, setTimeFilter] = useState('');
  const [draftStatusFilters, setDraftStatusFilters] = useState([]);
  const [draftTimeFilter, setDraftTimeFilter] = useState('');

  // Mobile Modals State
  const [cancelModalOrder, setCancelModalOrder] = useState(null);
  const [cancelReasonId, setCancelReasonId] = useState('mistake');
  const [cancelNotes, setCancelNotes] = useState('');

  const [replacementModalOrder, setReplacementModalOrder] = useState(null);
  const [resolutionMode, setResolutionMode] = useState('replacement'); // 'replacement' | 'refund'
  const [returnReasonId, setReturnReasonId] = useState('damaged_transit');
  const [actionNotes, setActionNotes] = useState('');
  const [conditionConfirmed, setConditionConfirmed] = useState(true);

  const [isRulesModalOpen, setIsRulesModalOpen] = useState(false);
  const [activeRulesTab, setActiveRulesTab] = useState('cancellation'); // 'cancellation' | 'replacement' | 'refund_guarantee' | 'timelines'
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);

  // Flipkart-Style Rate & Review Modal State
  const [reviewModalOrder, setReviewModalOrder] = useState(null);
  const [reviewProduct, setReviewProduct] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [reviewedOrdersMap, setReviewedOrdersMap] = useState({});

  // Reorder Handler: Buy it again adds order items to cart
  const handleReorderOrder = (order) => {
    const items = (Array.isArray(order.items) && order.items.length > 0)
      ? order.items
      : [{
          id: order.productId || 'D01526',
          name: order.title || order.productName || 'Atomy Product',
          price: order.price || 1020,
          pv: order.pv || 7000,
          quantity: 1,
        }];

    if (onAddToCart) {
      items.forEach((it) => {
        onAddToCart({
          id: it.id || it.productId,
          name: it.name || it.productName || it.title,
          price: it.price,
          pv: it.pv,
          image: it.image || it.img,
          quantity: it.quantity || it.qty || 1,
        });
      });
      Alert.alert(
        'Added to Cart 🛒',
        `Item(s) from Order #${order.id || order.orderId} have been added to your shopping bag.`,
        [
          { text: 'Keep Browsing', style: 'cancel' },
          { text: 'Go to Cart', onPress: onCartPress },
        ]
      );
    } else if (onCartPress) {
      onCartPress();
    }
  };

  // Sync reviews from AsyncStorage, browser localStorage, and backend
  const [sessionDeliveryPin, setSessionDeliveryPin] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        let raw = await AsyncStorage.getItem('atomy_user_session');
        if (!raw && typeof window !== 'undefined' && window.localStorage) {
          raw = window.localStorage.getItem('atomy_user_session');
        }
        if (raw && active) {
          const parsed = JSON.parse(raw);
          const pin = parsed?.deliveryPin || parsed?.user?.deliveryPin || '';
          if (pin) setSessionDeliveryPin(String(pin));
        }
      } catch {}
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadAndSyncReviews = async () => {
      let combined = {};

      // 1. AsyncStorage
      try {
        const savedAsync = await AsyncStorage.getItem('@atomy_reviewed_orders_map');
        if (savedAsync) combined = { ...combined, ...JSON.parse(savedAsync) };
      } catch (e) {}

      // 2. localStorage (browser)
      if (typeof window !== 'undefined' && window.localStorage) {
        try {
          const savedWeb = window.localStorage.getItem('atomy_reviewed_orders_map');
          if (savedWeb) combined = { ...combined, ...JSON.parse(savedWeb) };
        } catch (e) {}
      }

      if (isMounted) {
        setReviewedOrdersMap(combined);
      }

      // 3. Backend sync for placed orders
      if (Array.isArray(placedOrders)) {
        for (const ord of placedOrders) {
          const ordId = ord.id || ord.orderId;
          if (!ordId) continue;
          fetchOrderReviewsApi(ordId)
            .then((reviews) => {
              if (Array.isArray(reviews) && reviews.length > 0 && isMounted) {
                setReviewedOrdersMap((prev) => {
                  const updated = { ...prev, [ordId]: true };
                  reviews.forEach((r) => {
                    if (r.productId) {
                      updated[`${ordId}_${r.productId}`] = r;
                    }
                  });
                  AsyncStorage.setItem('@atomy_reviewed_orders_map', JSON.stringify(updated)).catch(() => {});
                  if (typeof window !== 'undefined' && window.localStorage) {
                    try {
                      window.localStorage.setItem('atomy_reviewed_orders_map', JSON.stringify(updated));
                    } catch (e) {}
                  }
                  return updated;
                });
              }
            })
            .catch(() => {});
        }
      }
    };

    loadAndSyncReviews();

    // 4. Live BroadcastChannel sync between web tab and mobile app
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        const bc = new BroadcastChannel('atomy_sync_channel');
        bc.onmessage = (event) => {
          if (event.data && (event.data.type === 'PRODUCT_UPDATED' || event.data.type === 'REVIEW_SUBMITTED')) {
            loadAndSyncReviews();
          }
        };
        return () => {
          isMounted = false;
          bc.close();
        };
      } catch (e) {}
    }

    return () => {
      isMounted = false;
    };
  }, [placedOrders]);

  const handleOpenReviewModal = (order) => {
    setReviewModalOrder(order);
    const rawFirst = (Array.isArray(order.items) && order.items.length > 0)
      ? order.items[0]
      : {
          id: order.productId || 'D01526',
          name: order.title || order.productName || 'Atomy Product',
          price: order.price || 1020,
          quantity: 1,
          image: order.image || order.productImage || 'https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg'
        };
    const firstItem = {
      ...rawFirst,
      image: resolveOrderProductImage(rawFirst, order),
      img: resolveOrderProductImage(rawFirst, order),
    };
    setReviewProduct(firstItem);
    const prodId = firstItem.id || firstItem.productId || firstItem._id || '';
    const key = `${order.id || order.orderId}_${prodId}`;
    const prev = reviewedOrdersMap[key] || reviewedOrdersMap[order.id || order.orderId];
    if (prev && typeof prev === 'object') {
      setReviewRating(prev.rating || 5);
      setReviewTitle(prev.title || '');
      setReviewComment(prev.comment || '');
    } else {
      setReviewRating(5);
      setReviewTitle('');
      setReviewComment('');
    }
  };

  const handleSubmitReview = async () => {
    if (!reviewProduct) {
      Alert.alert('Selection Error', 'Please select a product to review.');
      return;
    }
    if (!reviewRating || reviewRating < 1 || reviewRating > 5) {
      Alert.alert('Rating Required', 'Please tap the stars to choose your rating (1 to 5 stars).');
      return;
    }
    const effectiveComment = reviewComment.trim() || reviewTitle.trim() || `Rated ${reviewRating} out of 5 stars`;

    setIsSubmittingReview(true);
    try {
      const prodId = reviewProduct.id || reviewProduct.productId || reviewProduct.code || 'D01526';
      const prodName = reviewProduct.name || reviewProduct.productName || reviewProduct.title || 'Atomy Product';
      const ordId = reviewModalOrder.id || reviewModalOrder.orderId || '';

      const payload = {
        productId: prodId,
        productName: prodName,
        orderId: ordId,
        customerEmail: reviewModalOrder.customerEmail || reviewModalOrder.email || 'customer@atomy.in',
        customerName: reviewModalOrder.customerName || reviewModalOrder.shippingAddress?.recipient || 'Verified Buyer',
        rating: reviewRating,
        title: reviewTitle.trim() || 'Verified Purchase Feedback',
        comment: effectiveComment,
      };

      const result = await Promise.race([
        submitProductReviewApi(payload).catch(() => null),
        new Promise((resolve) => setTimeout(() => resolve(null), 4000)),
      ]);

      const reviewData = {
        rating: reviewRating,
        title: reviewTitle.trim() || 'Verified Purchase Feedback',
        comment: effectiveComment,
        date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        verified: true,
      };

      const orderKey = ordId;
      const productOrderKey = `${ordId}_${prodId}`;
      const updatedMap = {
        ...reviewedOrdersMap,
        [orderKey]: reviewData,
        [productOrderKey]: reviewData
      };

      setReviewedOrdersMap(updatedMap);
      await AsyncStorage.setItem('@atomy_reviewed_orders_map', JSON.stringify(updatedMap));

      // Broadcast and synchronize across tabs and storage
      if (typeof window !== 'undefined' && window.localStorage) {
        try {
          window.localStorage.setItem('atomy_reviewed_orders_map', JSON.stringify(updatedMap));
          window.localStorage.setItem('@atomy_reviewed_orders_map', JSON.stringify(updatedMap));
          window.dispatchEvent(new CustomEvent('atomy_review_updated', { detail: payload }));
          if ('BroadcastChannel' in window) {
            const bc = new BroadcastChannel('atomy_sync_channel');
            bc.postMessage({
              type: 'PRODUCT_UPDATED',
              product: { id: prodId, rating: result?.rating || reviewRating, reviewsCount: result?.reviewsCount || 1 },
            });
            bc.close();
          }
        } catch (e) {}
      }

      setReviewModalOrder(null);
      Alert.alert(
        'Review Published 🎉',
        'Thank you! Your verified review and rating has been submitted successfully to the customer catalog.'
      );
    } catch (err) {
      Alert.alert('Submission Notice', err.message || 'Could not submit your review. Please try again.');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  // Sync with localStorage
  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const saved = window.localStorage.getItem('atomy_placed_orders');
        if (saved) {
          const parsed = JSON.parse(saved);
          const overrides = {};
          if (Array.isArray(parsed)) {
            parsed.forEach(o => {
              const id = o.orderId || o.id;
              if (id && (o.status === 'Cancelled' || o.orderStatus === 'CANCELLED' || o.replacementRequested || o.returnRequested)) {
                overrides[id] = {
                  status: 'Cancelled',
                  trackStatus: 'Order cancelled by customer. 100% refund initiated.',
                  replacementRequested: o.replacementRequested || false,
                  returnRequested: o.returnRequested || false
                };
              }
            });
          }
          setLocalOrdersOverrides(overrides);
        }
      }
    } catch {}
  }, []);

  // Real placed orders from app state merged with local overrides
  const orders = useMemo(() => {
    return (placedOrders || []).map(o => {
      const id = o.id || o.orderId;
      const override = localOrdersOverrides[id] || {};
      const awb = isStorePickupOrder(o) ? `PICKUP-${id}` : getStableAwb(id, o.awb || o.trackingNumber);
      const items = (Array.isArray(o.items) && o.items.length > 0) ? o.items.map(it => {
        const itPrice = typeof it.price === 'number' ? it.price : parseFloat(String(it.price || '0').replace(/[^0-9.]/g, '')) || 0;
        const itQty = it.qty || it.quantity || 1;
        const prodId = it.productId || it.id;
        const official = prodId && OFFICIAL_DISTRIBUTOR_PRICES ? OFFICIAL_DISTRIBUTOR_PRICES[prodId] : null;
        const itPv = (it.pv && Number(it.pv) > 0) ? Number(it.pv) : (official?.pv ? Number(official.pv) : Math.round(itPrice * 4.5));
        return { ...it, price: itPrice, qty: itQty, pv: itPv };
      }) : [];
      const totalPv = items.reduce((s, it) => s + (it.pv * it.qty), 0);
      const rawPrice = typeof o.total === 'string' ? parseFloat(o.total.replace(/[^0-9.]/g, '')) || 0 : Number(o.total || o.totalAmount || 0);
      const finalPv = totalPv > 0 ? `${totalPv.toLocaleString('en-IN')} PV` : (rawPrice > 0 ? `${Math.round(rawPrice * 4.5).toLocaleString('en-IN')} PV` : (o.pv || '0 PV'));

      return {
        ...o,
        awb: awb,
        trackingNumber: awb,
        courier: isStorePickupOrder(o) ? 'Direct Hub Pickup' : (o.courier || 'Blue Dart Express (Assigned)'),
        pv: finalPv,
        totalPv: totalPv,
        items: items.length > 0 ? items : o.items,
        status: override.status || o.status || 'Processing',
        trackStatus: override.trackStatus || o.trackStatus,
        replacementRequested: override.replacementRequested || o.replacementRequested || false,
        returnRequested: override.returnRequested || o.returnRequested || false,
      };
    });
  }, [placedOrders, localOrdersOverrides]);

  const nonCancelledOrders = useMemo(() => orders.filter(o => !String(o.status || '').toLowerCase().includes('cancel')), [orders]);
  const activeTrackedOrder = (selectedTrackOrder && !String(selectedTrackOrder.status || '').toLowerCase().includes('cancel'))
    ? selectedTrackOrder
    : (nonCancelledOrders.length > 0 ? nonCancelledOrders[0] : null);

  // Helper to open Cancellation Modal
  const handleCancelOrder = (ord) => {
    if (!ord) return;
    const target = typeof ord === 'object' && ord !== null ? ord : orders.find(o => (o.id === ord || o.orderId === ord)) || { id: ord, orderId: ord };
    setCancelModalOrder(target);
    setCancelReasonId('mistake');
    setCancelNotes('');
  };

  // Helper to open Replacement Modal
  const handleRequestReplacement = (ord) => {
    if (!ord) return;
    const target = typeof ord === 'object' && ord !== null ? ord : orders.find(o => (o.id === ord || o.orderId === ord)) || { id: ord, orderId: ord };
    setReplacementModalOrder(target);
    setResolutionMode('replacement');
    setReturnReasonId('damaged_transit');
    setActionNotes('');
    setConditionConfirmed(true);
  };

  // Helper to open Return Modal
  const handleRequestReturn = (ord) => {
    if (!ord) return;
    const target = typeof ord === 'object' && ord !== null ? ord : orders.find(o => (o.id === ord || o.orderId === ord)) || { id: ord, orderId: ord };
    setReplacementModalOrder(target);
    setResolutionMode('refund');
    setReturnReasonId('quality_dissatisfaction');
    setActionNotes('');
    setConditionConfirmed(true);
  };

  // Execute Cancellation
  const handleConfirmCancelOrderAction = () => {
    if (!cancelModalOrder) return;
    setIsSubmittingAction(true);
    const id = cancelModalOrder.id || cancelModalOrder.orderId;
    const selectedObj = MOBILE_CANCELLATION_REASONS.find(r => r.id === cancelReasonId) || MOBILE_CANCELLATION_REASONS[0];
    const fullReason = selectedObj.title;

    try {
      setLocalOrdersOverrides(prev => ({
        ...prev,
        [id]: {
          status: 'Cancelled',
          trackStatus: `Order cancelled (${fullReason}). 100% refund initiated.`
        }
      }));

      if (selectedTrackOrder && (selectedTrackOrder.id === id || selectedTrackOrder.orderId === id)) {
        setSelectedTrackOrder(null);
      }

      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const saved = JSON.parse(window.localStorage.getItem('atomy_placed_orders') || '[]');
          const updated = saved.map(o => (o.orderId === id || o.id === id) ? { 
            ...o, 
            status: 'Cancelled', 
            orderStatus: 'CANCELLED', 
            paymentStatus: (cancelModalOrder.status || '').toLowerCase().includes('ship') || (cancelModalOrder.status || '').toLowerCase().includes('transit') ? 'NON_REFUNDABLE' : 'REFUNDED', 
            cancelReason: fullReason, 
            cancelNotes 
          } : o);
          window.localStorage.setItem('atomy_placed_orders', JSON.stringify(updated));

          const inTransit = (cancelModalOrder.status || '').toLowerCase().includes('ship') || (cancelModalOrder.status || '').toLowerCase().includes('transit');
          const paymentStatusVal = inTransit ? 'NON_REFUNDABLE' : 'REFUNDED';

          const adminSaved = JSON.parse(window.localStorage.getItem('atomy_admin_orders') || '[]');
          const updatedAdmin = adminSaved.map(o => (o.orderId === id || o.id === id) ? { 
            ...o, 
            orderStatus: 'CANCELLED', 
            paymentStatus: paymentStatusVal, 
            cancelReason: fullReason, 
            cancelNotes 
          } : o);
          window.localStorage.setItem('atomy_admin_orders', JSON.stringify(updatedAdmin));

          // Create Admin Support Ticket
          const adminTickets = JSON.parse(window.localStorage.getItem('atomy_admin_tickets') || '[]');
          adminTickets.unshift({
            ticketId: `TCK-${Date.now().toString().slice(-8)}`,
            customerName: cancelModalOrder.shippingAddress || 'Customer',
            customerEmail: 'customer@atomy.in',
            subject: `Mobile App Order Cancellation #${id}: ${fullReason}`,
            category: 'CANCELLATION',
            orderId: id,
            status: 'RESOLVED',
            message: inTransit
              ? `Customer cancelled order #${id} on mobile app after transit started. Non-refundable policy applied (₹0 refunded).\nReason: ${fullReason}\nComments: ${cancelNotes || 'None'}`
              : `Customer cancelled order #${id} on mobile app.\nReason: ${fullReason}\nComments: ${cancelNotes || 'None'}\n100% Refund initiated to payment source.`,
            createdAt: new Date().toISOString()
          });
          window.localStorage.setItem('atomy_admin_tickets', JSON.stringify(adminTickets));
        }
      } catch {}

      // Trigger live customer notification for order cancellation
      try {
        const userEmail = cancelModalOrder.customerEmail || cancelModalOrder.email || (typeof window !== 'undefined' && JSON.parse(window.localStorage.getItem('atomy_user_session') || '{}')?.email);
        if (userEmail) {
          addNotification(userEmail, {
            type: 'order_cancelled',
            orderId: String(id),
            title: `Order #${id} Cancelled`,
            message: `Order #${id} was cancelled (${fullReason}). Refund status: ${inTransitAlert ? 'Non-refundable (transit commenced)' : '100% Refund initiated to source payment'}.`,
          });
        }
      } catch {}

      const inTransitAlert = (cancelModalOrder.status || '').toLowerCase().includes('ship') || (cancelModalOrder.status || '').toLowerCase().includes('transit');
      const msg = inTransitAlert
        ? `Order #${id} was cancelled while in transit. As warned, after starting transit the cancellation amount will not be refunded (₹0 refund).`
        : `Order #${id} was cancelled successfully. Full 100% refund of ${cancelModalOrder.total || 'the order amount'} has been initiated to your source payment method (UPI within 24h, Cards in 3-5 days).`;
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert(inTransitAlert ? 'Order Cancelled (No Refund)' : 'Order Cancelled & 100% Refund Initiated', msg);
      }
      setCancelModalOrder(null);
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // Execute Replacement or Return
  const handleConfirmReplacementOrReturnAction = () => {
    if (!replacementModalOrder) return;
    setIsSubmittingAction(true);
    const id = replacementModalOrder.id || replacementModalOrder.orderId;
    const isReplacement = resolutionMode === 'replacement';
    const selectedObj = MOBILE_RETURN_REASONS.find(r => r.id === returnReasonId) || MOBILE_RETURN_REASONS[0];
    const fullReason = selectedObj.title;

    try {
      setLocalOrdersOverrides(prev => ({
        ...prev,
        [id]: {
          ...prev[id],
          replacementRequested: isReplacement ? true : prev[id]?.replacementRequested,
          returnRequested: !isReplacement ? true : prev[id]?.returnRequested
        }
      }));

      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const adminTickets = JSON.parse(window.localStorage.getItem('atomy_admin_tickets') || '[]');
          adminTickets.unshift({
            ticketId: `TCK-${Date.now().toString().slice(-8)}`,
            customerName: replacementModalOrder.shippingAddress || 'Customer',
            customerEmail: 'customer@atomy.in',
            subject: isReplacement 
              ? `Mobile 1-to-1 Replacement Request #${id}: ${fullReason}`
              : `Mobile 30-Day Satisfaction Return #${id}: ${fullReason}`,
            category: isReplacement ? 'DAMAGED_PRODUCT' : 'REFUND_REQUEST',
            orderId: id,
            status: 'OPEN',
            message: `Customer Resolution: ${isReplacement ? 'Zero-Cost Replacement' : 'Return for 100% Refund'}\nReason: ${fullReason}\nNotes: ${actionNotes || 'None'}\nPackaging Intact: ${conditionConfirmed ? 'Confirmed' : 'Unchecked'}\nReverse Courier: Free Blue Dart Express pickup scheduled at ${replacementModalOrder.shippingAddress || 'customer address'}.`,
            createdAt: new Date().toISOString()
          });
          window.localStorage.setItem('atomy_admin_tickets', JSON.stringify(adminTickets));
        }
      } catch {}

      const msg = isReplacement 
        ? `Zero-Cost 1-to-1 Replacement registered for Order #${id}! Blue Dart Express will collect the package from your address with ₹0 reverse shipping charge.`
        : `30-Day Money-Back Guarantee claim submitted for Order #${id}! Blue Dart reverse pickup scheduled; 100% refund will be credited back to your original payment channel.`;

      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert(isReplacement ? 'Replacement Scheduled' : 'Return Registered', msg);
      }
      setReplacementModalOrder(null);
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const filteredOrders = useMemo(() => {
    const now = Date.now();
    return orders.filter((o) => {
      const stLower = String(o.status || '').toLowerCase();
      if (activeFilter === 'delivered' && stLower !== 'delivered' && stLower !== 'collected') return false;
      if (activeFilter === 'in_transit' && !stLower.includes('transit') && !stLower.includes('ship') && !stLower.includes('out for')) return false;
      if (activeFilter === 'processing' && !stLower.includes('process') && !stLower.includes('prepar') && !stLower.includes('placed')) return false;

      if (statusFilters.length > 0) {
        const matchesAnyStatus = statusFilters.some((sf) => {
          if (sf === 'delivered') return stLower === 'delivered' || stLower === 'collected';
          if (sf === 'cancelled') return stLower.includes('cancel');
          if (sf === 'returned') return stLower.includes('return') || stLower.includes('refund') || stLower.includes('replac');
          if (sf === 'on_the_way') return !stLower.includes('cancel') && stLower !== 'delivered' && stLower !== 'collected';
          return false;
        });
        if (!matchesAnyStatus) return false;
      }

      if (timeFilter) {
        const rawDate = o.createdAt || o.date || '';
        const parsedTime = Date.parse(rawDate);
        if (!Number.isNaN(parsedTime)) {
          const year = new Date(parsedTime).getFullYear();
          if (timeFilter === 'last_30' && (now - parsedTime) > 30 * 24 * 60 * 60 * 1000) return false;
          if (timeFilter === '2026' && year !== 2026) return false;
          if (timeFilter === '2025' && year !== 2025) return false;
          if (timeFilter === 'older' && year >= 2025) return false;
        }
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const inId = o.id?.toLowerCase().includes(q);
        const inTitle = o.title?.toLowerCase().includes(q);
        const inAwb = o.awb?.toLowerCase().includes(q);
        if (!inId && !inTitle && !inAwb) return false;
      }
      return true;
    });
  }, [orders, activeFilter, statusFilters, timeFilter, searchQuery]);

  return (
    <View style={styles.container}>
      {/* 1. TOP CYAN NAVBAR */}
      <View style={styles.topNavBar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={onNavigateBack || onNavigateHome}
          activeOpacity={0.8}
        >
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={styles.brandingCenter}>
          <Image source={phoenixLogo} style={styles.phoenixEmblem} resizeMode="contain" />
          <View style={styles.brandingTextCol}>
            <Text style={styles.brandingTitle} numberOfLines={1}>
              ORDER / DELIVERY
            </Text>
            <Text style={styles.brandingSubtitle}>Live Shipment Dispatch Tracking</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.cartButton}
          onPress={onCartPress}
          activeOpacity={0.8}
        >
          <Ionicons name="cart-outline" size={24} color="#FFFFFF" />
          {cartCount > 0 && (
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>
                {cartCount > 99 ? '99+' : cartCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* 2. BREADCRUMB & FULFILLMENT BADGE */}
      <View style={styles.breadcrumbBadgeRow}>
        <View style={styles.breadcrumbCol}>
          <Text style={styles.breadcrumbText} numberOfLines={1}>
            <Text style={styles.breadcrumbDim}>Home</Text>
            <Text style={styles.breadcrumbSep}> &gt; </Text>
            <Text style={styles.breadcrumbDim}>My Atomy</Text>
            <Text style={styles.breadcrumbSep}> &gt; </Text>
            <Text style={styles.breadcrumbActive}>Order/Delivery</Text>
          </Text>
        </View>
        <View style={styles.fulfillmentBadge}>
          <Ionicons name="shield-checkmark" size={13} color="#08267E" />
          <Text style={styles.fulfillmentBadgeText}>Official Atomy Fulfillment</Text>
        </View>
      </View>

      {/* MAIN SCROLLABLE CONTENT OR ORDER DETAILS PAGE */}
      {detailOrder ? (() => {
        const dOrd = orders.find((o) => o.id === detailOrder.id) || detailOrder;
        const dStatusLower = (dOrd.status || '').toLowerCase();
        const dIsDelivered = dStatusLower === 'delivered' || dStatusLower === 'collected' || (computeTargetStage(dOrd) >= (isStorePickupOrder(dOrd) ? 4 : 5));
        const dIsCancelled = dStatusLower.includes('cancel');
        const dIsReplacement = dStatusLower.includes('replac');
        const dItems = (Array.isArray(dOrd.items) && dOrd.items.length > 0)
          ? dOrd.items
          : [{
              id: dOrd.productId || dOrd.id,
              name: dOrd.title || dOrd.productName || 'Atomy Product',
              price: dOrd.price || dOrd.totalAmount,
              qty: dOrd.itemsCount || 1,
              pv: dOrd.pv,
            }];

        return (
          <ScrollView
            style={styles.scrollList}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.detailBackRow}>
              <TouchableOpacity
                style={styles.detailBackBtn}
                onPress={() => setDetailOrder(null)}
                activeOpacity={0.8}
              >
                <Ionicons name="arrow-back" size={18} color="#08267E" />
                <Text style={styles.detailBackText}>Back to Orders</Text>
              </TouchableOpacity>
              <Text style={styles.detailPageHeading}>Order Details</Text>
            </View>

            <View style={styles.orderCard}>
              <View style={styles.orderCardHeader}>
                <View style={styles.orderCardHeaderLeft}>
                  <Text style={styles.orderIdText}>Order #{dOrd.id}</Text>
                  <Text style={styles.orderDateText}>Placed on {dOrd.date}</Text>
                </View>
                <View style={[
                  styles.statusBadge,
                  dIsDelivered ? styles.statusBadgeDelivered : dIsCancelled ? styles.statusBadgeCancelled : styles.statusBadgeTransit,
                ]}>
                  <Ionicons
                    name={dIsDelivered ? 'checkmark-circle' : dIsCancelled ? 'close-circle' : 'airplane-outline'}
                    size={13}
                    color={dIsDelivered ? '#16A34A' : dIsCancelled ? '#DC2626' : '#08267E'}
                  />
                  <Text style={[
                    styles.statusBadgeText,
                    dIsDelivered ? styles.statusBadgeTextDelivered : dIsCancelled ? styles.statusBadgeTextCancelled : styles.statusBadgeTransit,
                  ]}>
                    {dOrd.status}
                  </Text>
                </View>
              </View>

              {dIsDelivered && (
                <View style={styles.deliveredSuccessBanner}>
                  <Ionicons name="checkmark-done-circle" size={16} color="#16A34A" />
                  <Text style={styles.deliveredSuccessText}>
                    Delivered on {dOrd.deliveredDate || dOrd.date}
                  </Text>
                </View>
              )}

              <View style={styles.cardDivider} />

              <View style={styles.orderProductsContainer}>
                {dItems.map((it, idx) => {
                  const itImg = resolveOrderProductImage(it, dOrd);
                  const itName = it.name || it.productName || it.title || dOrd.title || 'Atomy Product';
                  const itQty = it.qty || it.quantity || 1;
                  const itPrice = it.price || it.total;
                  const itemPv = (it.pv && Number(it.pv) > 0) ? Number(it.pv) : Math.round((Number(itPrice) || 0) * 4.5);

                  return (
                    <View key={it.id || idx} style={[styles.orderProductRow, idx > 0 && styles.orderProductRowBorder]}>
                      <TouchableOpacity
                        style={styles.orderProductImgBox}
                        onPress={() => onProductClick && onProductClick({ ...it, id: it.id || it.productId || dOrd.productId, name: itName, image: itImg, img: itImg })}
                        activeOpacity={onProductClick ? 0.82 : 1}
                      >
                        <Image source={{ uri: itImg }} style={styles.orderProductImg} resizeMode="contain" />
                      </TouchableOpacity>
                      <View style={styles.orderProductDetailsCol}>
                        <Text style={styles.orderProductTitleText} numberOfLines={2}>{itName}</Text>
                        <View style={styles.orderProductMetaRow}>
                          <View style={styles.orderItemQtyPill}>
                            <Text style={styles.orderItemQtyText}>Qty: {itQty}</Text>
                          </View>
                          {itPrice ? (
                            <Text style={styles.orderItemUnitTotal}>
                              ₹ {Number(itPrice * (it.price ? itQty : 1)).toLocaleString('en-IN')}
                            </Text>
                          ) : null}
                          {itemPv > 0 ? (
                            <Text style={styles.orderItemPvText}>• {(itemPv * itQty).toLocaleString('en-IN')} PV</Text>
                          ) : null}
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>

              <View style={styles.cardDivider} />

              <View style={styles.detailInfoBlock}>
                <Text style={styles.detailInfoTitle}>Delivery Address</Text>
                <Text style={styles.detailInfoText}>
                  {dOrd.recipient || dOrd.customerName || 'Customer'}
                  {dOrd.phone || dOrd.customerPhone ? ` • ${dOrd.phone || dOrd.customerPhone}` : ''}
                </Text>
                <Text style={styles.detailInfoSub}>
                  {dOrd.address || dOrd.shippingAddress || 'Standard Delivery Address'}
                </Text>
              </View>

              <View style={styles.detailInfoBlock}>
                <Text style={styles.detailInfoTitle}>Courier &amp; Payment</Text>
                <Text style={styles.detailInfoSub}>
                  Courier: {dOrd.courier || 'Blue Dart Express'}{dOrd.awb ? ` • AWB: ${dOrd.awb}` : ''}
                </Text>
                <Text style={styles.detailInfoSub}>
                  Payment: {dOrd.paymentMethod || 'Online Payment'}
                </Text>
              </View>

              {!dIsDelivered && !dIsCancelled && (dOrd.customerDeliveryPin || dOrd.deliveryPin || sessionDeliveryPin) && (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: '#F0F7FF',
                    borderWidth: 1,
                    borderColor: '#BFDBFE',
                    borderRadius: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    marginTop: 10,
                    marginBottom: 8,
                    gap: 10,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#08267E' }}>
                      Doorstep Delivery / Pickup PIN
                    </Text>
                    <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                      Share this 4-digit PIN with the distributor to confirm delivery.
                    </Text>
                  </View>
                  <View
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderWidth: 1.5,
                      borderColor: '#08267E',
                      borderRadius: 8,
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                    }}
                  >
                    <Text style={{ fontSize: 16, fontWeight: '800', letterSpacing: 3, color: '#08267E' }}>
                      {dOrd.customerDeliveryPin || dOrd.deliveryPin || sessionDeliveryPin}
                    </Text>
                  </View>
                </View>
              )}

              <View style={styles.priceRow}>
                <View>
                  <Text style={styles.priceLabel}>Total Paid</Text>
                  <Text style={styles.priceValue}>{dOrd.total}</Text>
                </View>
                {dOrd.pv ? (
                  <View style={styles.pvEarnedBadge}>
                    <Ionicons name="sparkles" size={13} color="#08267E" />
                    <Text style={styles.pvEarnedText}>{dOrd.pv}</Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.websiteActionsGroup}>
                <TouchableOpacity
                  style={[styles.webActionBtn, styles.webBtnInvoice]}
                  onPress={() => setActiveInvoiceOrder(dOrd)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="document-text-outline" size={14} color="#475569" />
                  <Text style={styles.webBtnInvoiceText}>Invoice</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.webActionBtn,
                    dIsCancelled
                      ? (expandedOrderId === dOrd.id ? styles.webBtnStatusCancelledActive : styles.webBtnStatusCancelled)
                      : dIsDelivered
                      ? (expandedOrderId === dOrd.id ? styles.webBtnStatusDeliveredActive : styles.webBtnStatusDelivered)
                      : (expandedOrderId === dOrd.id ? styles.webBtnTrackActive : styles.webBtnTrack),
                  ]}
                  onPress={() => setExpandedOrderId((prev) => (prev === dOrd.id ? null : dOrd.id))}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name={dIsCancelled ? 'close-circle-outline' : dIsDelivered ? 'checkmark-circle-outline' : 'navigate-outline'}
                    size={14}
                    color={
                      expandedOrderId === dOrd.id
                        ? '#FFFFFF'
                        : dIsCancelled
                        ? '#B91C1C'
                        : dIsDelivered
                        ? '#065F46'
                        : '#FFFFFF'
                    }
                  />
                  <Text
                    style={[
                      styles.webActionBtnText,
                      dIsCancelled
                        ? (expandedOrderId === dOrd.id ? { color: '#FFFFFF' } : styles.webBtnStatusCancelledText)
                        : dIsDelivered
                        ? (expandedOrderId === dOrd.id ? { color: '#FFFFFF' } : styles.webBtnStatusDeliveredText)
                        : styles.webBtnTrackText,
                    ]}
                  >
                    {expandedOrderId === dOrd.id
                      ? (dIsCancelled || dIsDelivered ? 'Hide Status' : 'Hide Tracking')
                      : (dIsCancelled || dIsDelivered ? 'View Status' : 'Track')}
                  </Text>
                </TouchableOpacity>

                {!dIsDelivered && !dIsCancelled && (
                  <TouchableOpacity
                    style={[styles.webActionBtn, styles.webBtnCancel]}
                    onPress={() => handleCancelOrder(dOrd)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="close-circle-outline" size={14} color="#DC2626" />
                    <Text style={styles.webBtnCancelText}>Cancel Order</Text>
                  </TouchableOpacity>
                )}

                {dIsDelivered && !dIsReplacement && (
                  <TouchableOpacity
                    style={[styles.webActionBtn, styles.webBtnReplace]}
                    onPress={() => handleRequestReplacement(dOrd)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="swap-horizontal-outline" size={14} color="#4338CA" />
                    <Text style={styles.webBtnReplaceText}>Replacement</Text>
                  </TouchableOpacity>
                )}

                {dIsDelivered && (
                  <TouchableOpacity
                    style={[styles.webActionBtn, styles.webBtnRefund]}
                    onPress={() => handleRequestReturn(dOrd)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="arrow-undo-outline" size={14} color="#15803D" />
                    <Text style={styles.webBtnRefundText}>Return &amp; Refund</Text>
                  </TouchableOpacity>
                )}

                {dIsDelivered && (
                  <TouchableOpacity
                    style={[styles.webActionBtn, styles.webBtnReview]}
                    onPress={() => handleOpenReviewModal(dOrd)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="star" size={14} color="#B45309" />
                    <Text style={styles.webBtnReviewText}>Write Review</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={[styles.webActionBtn, styles.webBtnReorder]}
                  onPress={() => handleReorderOrder(dOrd)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="refresh-outline" size={14} color="#334155" />
                  <Text style={styles.webBtnReorderText}>Buy it again</Text>
                </TouchableOpacity>
              </View>

              {expandedOrderId === dOrd.id && (
                <View style={{ marginTop: 14, borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 12 }}>
                  <VerticalDeliveryStepper order={dOrd} />
                </View>
              )}
            </View>
          </ScrollView>
        );
      })() : (
      <ScrollView
        style={styles.scrollList}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {orders.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="cube-outline" size={60} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No Orders Placed Yet</Text>
            <Text style={styles.emptySub}>
              You haven't placed any orders yet. Browse our shopping mall and place an order to track live shipment status here.
            </Text>
            <TouchableOpacity
              style={styles.emptyExploreBtn}
              onPress={onNavigateHome}
              activeOpacity={0.8}
            >
              <Text style={styles.emptyExploreText}>Explore Shopping Mall</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* 4. SEARCH + FILTER BAR */}
            <View style={styles.searchSection}>
              <View style={styles.searchRow}>
                <View style={[styles.searchBar, { flex: 1 }]}>
                  <Ionicons name="search" size={18} color="#64748B" />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search Order No (e.g. AT-892410)..."
                    placeholderTextColor="#94A3B8"
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                  />
                  {searchQuery.length > 0 && (
                    <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Ionicons name="close-circle" size={18} color="#94A3B8" />
                    </TouchableOpacity>
                  )}
                </View>
                <TouchableOpacity
                  style={styles.filterToggleBtn}
                  onPress={() => {
                    setDraftStatusFilters(statusFilters);
                    setDraftTimeFilter(timeFilter);
                    setShowFilterMenu(true);
                  }}
                  activeOpacity={0.75}
                >
                  <View style={{ width: 18, height: 14, justifyContent: 'space-between', paddingVertical: 1 }}>
                    <View style={{ height: 2, backgroundColor: (statusFilters.length > 0 || !!timeFilter) ? '#08267E' : '#0F172A', borderRadius: 1, justifyContent: 'center' }}>
                      <View style={{ position: 'absolute', left: 3, width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF', borderWidth: 1.8, borderColor: (statusFilters.length > 0 || !!timeFilter) ? '#08267E' : '#0F172A' }} />
                    </View>
                    <View style={{ height: 2, backgroundColor: (statusFilters.length > 0 || !!timeFilter) ? '#08267E' : '#0F172A', borderRadius: 1, justifyContent: 'center' }}>
                      <View style={{ position: 'absolute', right: 3, width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF', borderWidth: 1.8, borderColor: (statusFilters.length > 0 || !!timeFilter) ? '#08267E' : '#0F172A' }} />
                    </View>
                  </View>
                  <Text
                    style={[
                      styles.filterToggleText,
                      (statusFilters.length > 0 || !!timeFilter) && { color: '#08267E', fontWeight: '800' },
                    ]}
                  >
                    Filters
                  </Text>
                  {(statusFilters.length > 0 || !!timeFilter) && (
                    <View style={styles.filterActiveDot} />
                  )}
                </TouchableOpacity>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.historyFilterStrip}
              >
                {[
                  { key: 'all', label: 'All Orders' },
                  { key: 'delivered', label: 'Delivered' },
                  { key: 'in_transit', label: 'In Transit' },
                  { key: 'processing', label: 'Processing' },
                ].map((tab) => {
                  const isActive = activeFilter === tab.key;
                  return (
                    <TouchableOpacity
                      key={tab.key}
                      style={[styles.historyFilterTab, isActive && styles.historyFilterTabActive]}
                      onPress={() => setActiveFilter(tab.key)}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.historyFilterTabText, isActive && styles.historyFilterTabTextActive]}>
                        {tab.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

        {/* 6. ORDERS LIST BELOW SHIPPING STATUS */}
        {filteredOrders.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="cube-outline" size={54} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No Orders Found</Text>
            <Text style={styles.emptySub}>
              You don't have any past orders matching this search or filter.
            </Text>
            <TouchableOpacity
              style={styles.emptyExploreBtn}
              onPress={onNavigateHome}
              activeOpacity={0.8}
            >
              <Text style={styles.emptyExploreText}>Explore Shopping Mall</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredOrders.map((ord) => {
            const statusLower = (ord.status || '').toLowerCase();
            const isDelivered = statusLower === 'delivered' || statusLower === 'collected' || (computeTargetStage(ord) >= (isStorePickupOrder(ord) ? 4 : 5));
            const isPlacedOrPaid = statusLower === 'order placed' || statusLower === 'payment completed' || statusLower === 'placed';
            const isGreenStatus = isDelivered || isPlacedOrPaid;
            const isCancelled = statusLower.includes('cancel');
            const isReplacement = statusLower.includes('replac');
            const canCancel = !isCancelled && !isDelivered;
            const isInTransit = !isCancelled && (statusLower.includes('ship') || statusLower.includes('transit') || statusLower.includes('out for'));
            const isCurrentlyTracked = !isCancelled && (expandedOrderId === ord.id || selectedTrackOrder?.id === ord.id);

            const firstItem = (Array.isArray(ord.items) && ord.items.length > 0)
              ? ord.items[0]
              : {
                  id: ord.productId || ord.id,
                  name: ord.title || ord.productName || 'Atomy Product',
                };
            const firstImg = resolveOrderProductImage(firstItem, ord);
            const firstTitle = firstItem.name || firstItem.productName || firstItem.title || ord.title || 'Atomy Product';
            const extraCount = Array.isArray(ord.items) && ord.items.length > 1 ? ord.items.length - 1 : 0;

            const statusColor = isDelivered ? '#16A34A' : isCancelled ? '#DC2626' : '#08267E';
            const statusIcon = isDelivered
              ? 'checkmark-circle'
              : isCancelled
              ? 'close-circle'
              : isInTransit
              ? 'airplane-outline'
              : 'time-outline';
            const statusLabel = isDelivered
              ? `Delivered on ${ord.deliveredDate || ord.date}`
              : `${ord.status}${ord.date ? ` • ${ord.date}` : ''}`;

            return (
              <TouchableOpacity
                key={ord.id}
                style={styles.deliveredCompactCard}
                onPress={() => setDetailOrder(ord)}
                activeOpacity={0.75}
              >
                <View style={styles.orderProductImgBox}>
                  <Image source={{ uri: firstImg }} style={styles.orderProductImg} resizeMode="contain" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.deliveredCompactStatusRow}>
                    <Ionicons name={statusIcon} size={15} color={statusColor} />
                    <Text style={[styles.deliveredCompactDateText, { color: statusColor }]} numberOfLines={1}>
                      {statusLabel}
                    </Text>
                  </View>
                  <Text style={styles.deliveredCompactMetaText} numberOfLines={1}>
                    {firstTitle}{extraCount > 0 ? ` + ${extraCount} more` : ''}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#475569" />
              </TouchableOpacity>
            );
          })
        )}
          </>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
      )}

      {/* ========================================================
          FILTERS BOTTOM SHEET MODAL (Flipkart-style)
          ======================================================== */}
      <Modal
        visible={showFilterMenu}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowFilterMenu(false)}
      >
        <View style={styles.filterSheetBackdrop}>
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={() => setShowFilterMenu(false)}
          />
          <View style={styles.filterSheetContainer}>
            <View style={styles.filterSheetHeader}>
              <Text style={styles.filterSheetTitle}>Filters</Text>
              <TouchableOpacity
                onPress={() => {
                  setDraftStatusFilters([]);
                  setDraftTimeFilter('');
                }}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.filterClearText,
                    (draftStatusFilters.length > 0 || !!draftTimeFilter) && { color: '#08267E' },
                  ]}
                >
                  Clear Filter
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.filterSectionTitle}>Order Status</Text>
            <View style={styles.filterChipWrap}>
              {[
                { key: 'on_the_way', label: 'On the way' },
                { key: 'delivered', label: 'Delivered' },
                { key: 'cancelled', label: 'Cancelled' },
                { key: 'returned', label: 'Returned' },
              ].map((opt) => {
                const selected = draftStatusFilters.includes(opt.key);
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[styles.filterSheetChip, selected && styles.filterSheetChipSelected]}
                    onPress={() => {
                      setDraftStatusFilters((prev) =>
                        prev.includes(opt.key) ? prev.filter((k) => k !== opt.key) : [...prev, opt.key]
                      );
                    }}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.filterSheetChipText, selected && styles.filterSheetChipTextSelected]}>
                      {opt.label}
                    </Text>
                    <Ionicons
                      name={selected ? 'checkmark' : 'add'}
                      size={16}
                      color={selected ? '#FFFFFF' : '#08267E'}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.filterSectionTitle}>Order Time</Text>
            <View style={styles.filterChipWrap}>
              {[
                { key: 'last_30', label: 'Last 30 days' },
                { key: '2026', label: '2026' },
                { key: '2025', label: '2025' },
                { key: 'older', label: 'Older' },
              ].map((opt) => {
                const selected = draftTimeFilter === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[styles.filterSheetChip, selected && styles.filterSheetChipSelected]}
                    onPress={() => setDraftTimeFilter((prev) => (prev === opt.key ? '' : opt.key))}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.filterSheetChipText, selected && styles.filterSheetChipTextSelected]}>
                      {opt.label}
                    </Text>
                    <Ionicons
                      name={selected ? 'checkmark' : 'add'}
                      size={16}
                      color={selected ? '#FFFFFF' : '#08267E'}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.filterSheetFooter}>
              <TouchableOpacity
                style={styles.filterSheetCancelBtn}
                onPress={() => setShowFilterMenu(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.filterSheetCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.filterSheetApplyBtn,
                  (draftStatusFilters.length > 0 || !!draftTimeFilter || statusFilters.length > 0 || !!timeFilter) &&
                    styles.filterSheetApplyBtnActive,
                ]}
                onPress={() => {
                  setStatusFilters(draftStatusFilters);
                  setTimeFilter(draftTimeFilter);
                  setShowFilterMenu(false);
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.filterSheetApplyText}>Apply</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ========================================================
          MODAL 1: MOBILE PRE-DISPATCH CANCELLATION MODAL
          ======================================================== */}
      <Modal
        visible={!!cancelModalOrder}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setCancelModalOrder(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalDragHandle} />

            <View style={[styles.modalHeader, { borderBottomColor: '#FECDD3' }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <View style={[styles.modalShieldIcon, { backgroundColor: '#FEE2E2' }]}>
                  <Ionicons name="close-circle" size={24} color="#DC2626" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.modalTitle, { color: '#9F1239' }]} numberOfLines={1}>
                    Cancel Order #{cancelModalOrder?.id || cancelModalOrder?.orderId}
                  </Text>
                  <Text style={[styles.modalSubtitle, { color: '#BE123C' }]}>
                    Pre-dispatch 100% refund • ₹0 cancellation charge
                  </Text>
                </View>
              </View>
              <TouchableOpacity 
                style={styles.modalCloseCircle}
                onPress={() => setCancelModalOrder(null)} 
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {/* Dynamic Refund & Warning Banner */}
            {(() => {
              const inTransit = cancelModalOrder && ((cancelModalOrder.status || '').toLowerCase().includes('ship') || (cancelModalOrder.status || '').toLowerCase().includes('transit') || (cancelModalOrder.status || '').toLowerCase().includes('out for'));
              if (inTransit) {
                return (
                  <View style={[styles.mobileRefundBanner, { backgroundColor: '#FFF1F2', borderColor: '#F43F5E' }]}>
                    <View style={styles.mobileRsbRow}>
                      <Text style={[styles.mobileRsbLabel, { color: '#BE123C' }]}>CANCELLATION REFUND AMOUNT</Text>
                      <Text style={[styles.mobileRsbAmount, { color: '#BE123C' }]}>₹ 0.00</Text>
                    </View>
                    <Text style={[styles.mobileRsbSub, { color: '#9F1239', fontWeight: '600' }]}>
                      ⚠️ Warning: Your package has already started transit via Blue Dart. After starting transit, the cancellation amount will NOT be refunded (₹0 refund).
                    </Text>
                  </View>
                );
              }
              return (
                <View style={styles.mobileRefundBanner}>
                  <View style={styles.mobileRsbRow}>
                    <Text style={styles.mobileRsbLabel}>100% REFUND AMOUNT</Text>
                    <Text style={styles.mobileRsbAmount}>{cancelModalOrder?.total || 'Full Paid Amount'}</Text>
                  </View>
                  <Text style={styles.mobileRsbSub}>Reversed directly to source payment method (₹0 deductions)</Text>
                  <View style={styles.mobileSlaRow}>
                    <View style={[styles.mobileSlaPill, { backgroundColor: '#F0FDF4', borderColor: '#86EFAC' }]}>
                      <Text style={styles.mobileSlaTextTop}>⚡ UPI</Text>
                      <Text style={styles.mobileSlaTextBot}>Within 24h</Text>
                    </View>
                    <View style={styles.mobileSlaPill}>
                      <Text style={styles.mobileSlaTextTop}>💳 Cards</Text>
                      <Text style={styles.mobileSlaTextBot}>3 - 5 Days</Text>
                    </View>
                    <View style={styles.mobileSlaPill}>
                      <Text style={styles.mobileSlaTextTop}>🏦 Net Banking</Text>
                      <Text style={styles.mobileSlaTextBot}>5 - 7 Days</Text>
                    </View>
                  </View>
                </View>
              );
            })()}

              {/* Reason Selector */}
              <Text style={styles.mobileFormSectionTitle}>Reason for Cancellation *</Text>
              <View style={{ gap: 8, marginVertical: 8 }}>
                {MOBILE_CANCELLATION_REASONS.map(reason => {
                  const isSelected = cancelReasonId === reason.id;
                  return (
                    <TouchableOpacity
                      key={reason.id}
                      style={[styles.mobileReasonTile, isSelected && styles.mobileReasonTileSelectedDanger]}
                      onPress={() => setCancelReasonId(reason.id)}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.mobileRadioCircle, isSelected && { borderColor: '#DC2626' }]}>
                        {isSelected && <View style={[styles.mobileRadioInner, { backgroundColor: '#DC2626' }]} />}
                      </View>
                      <View style={styles.mobileReasonTextCol}>
                        <Text style={[styles.mobileReasonTitle, isSelected && { color: '#9F1239' }]}>{reason.title}</Text>
                        <Text style={styles.mobileReasonDesc}>{reason.desc}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {cancelReasonId === 'address' && (
                <View style={styles.mobileTipBanner}>
                  <Ionicons name="information-circle" size={16} color="#1D4ED8" />
                  <Text style={styles.mobileTipText}>
                    Want to change delivery address? Our dispatch team can update your address before courier handover without cancelling.
                  </Text>
                </View>
              )}

              {/* Additional Comments */}
              <Text style={[styles.mobileFormSectionTitle, { marginTop: 10 }]}>Comments (Optional)</Text>
              <TextInput
                style={styles.mobileTextInput}
                placeholder="Share any comments with our team..."
                placeholderTextColor="#94A3B8"
                value={cancelNotes}
                onChangeText={setCancelNotes}
                multiline
                numberOfLines={2}
              />
            </ScrollView>

            <View style={styles.mobileModalFooterRow}>
              <TouchableOpacity
                style={styles.mobileBtnSecondary}
                onPress={() => setCancelModalOrder(null)}
                disabled={isSubmittingAction}
              >
                <Text style={styles.mobileBtnSecondaryText}>Keep Order</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.mobileBtnDanger}
                onPress={handleConfirmCancelOrderAction}
                disabled={isSubmittingAction}
              >
                <Text style={styles.mobileBtnDangerText}>
                  {isSubmittingAction ? 'Processing...' : 'Confirm Cancellation'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ========================================================
          MODAL 2: MOBILE REPLACEMENT / 30-DAY RETURN MODAL
          ======================================================== */}
      <Modal
        visible={!!replacementModalOrder}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setReplacementModalOrder(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalDragHandle} />

            <View style={[styles.modalHeader, { borderBottomColor: resolutionMode === 'replacement' ? '#C7D2FE' : '#BBF7D0' }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <View style={[styles.modalShieldIcon, { backgroundColor: resolutionMode === 'replacement' ? '#EEF2FF' : '#DCFCE7' }]}>
                  <Ionicons 
                    name={resolutionMode === 'replacement' ? "repeat" : "shield-checkmark"} 
                    size={22} 
                    color={resolutionMode === 'replacement' ? "#4F46E5" : "#16A34A"} 
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.modalTitle, { color: resolutionMode === 'replacement' ? '#312E81' : '#14532D' }]} numberOfLines={1}>
                    {resolutionMode === 'replacement' ? 'Zero-Cost Replacement' : '30-Day Return & Refund'}
                  </Text>
                  <Text style={styles.modalSubtitle}>Order #{replacementModalOrder?.id || replacementModalOrder?.orderId}</Text>
                </View>
              </View>
              <TouchableOpacity 
                style={styles.modalCloseCircle}
                onPress={() => setReplacementModalOrder(null)} 
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {/* Resolution Switcher */}
              <View style={styles.mobileResolutionSwitcher}>
                <TouchableOpacity
                  style={[styles.mobileResolutionBtn, resolutionMode === 'replacement' && styles.mobileResolutionBtnActiveIndigo]}
                  onPress={() => setResolutionMode('replacement')}
                >
                  <Text style={[styles.mobileResBadge, { backgroundColor: '#DBEAFE', color: '#1D4ED8' }]}>RECOMMENDED</Text>
                  <Text style={styles.mobileResTitle}>Free Replacement</Text>
                  <Text style={styles.mobileResSub}>₹0 pickup • Fresh unit • PV safe</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.mobileResolutionBtn, resolutionMode === 'refund' && styles.mobileResolutionBtnActiveGreen]}
                  onPress={() => setResolutionMode('refund')}
                >
                  <Text style={[styles.mobileResBadge, { backgroundColor: '#DCFCE7', color: '#15803D' }]}>GUARANTEE</Text>
                  <Text style={styles.mobileResTitle}>100% Refund</Text>
                  <Text style={styles.mobileResSub}>Reversed to original payment</Text>
                </TouchableOpacity>
              </View>

              {/* Reason Selector */}
              <Text style={styles.mobileFormSectionTitle}>Reason for {resolutionMode === 'replacement' ? 'Replacement' : 'Return'} *</Text>
              <View style={{ gap: 8, marginVertical: 8 }}>
                {MOBILE_RETURN_REASONS.map(reason => {
                  const isSelected = returnReasonId === reason.id;
                  return (
                    <TouchableOpacity
                      key={reason.id}
                      style={[styles.mobileReasonTile, isSelected && styles.mobileReasonTileSelectedBlue]}
                      onPress={() => setReturnReasonId(reason.id)}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.mobileRadioCircle, isSelected && { borderColor: '#08267E' }]}>
                        {isSelected && <View style={[styles.mobileRadioInner, { backgroundColor: '#08267E' }]} />}
                      </View>
                      <View style={styles.mobileReasonTextCol}>
                        <Text style={[styles.mobileReasonTitle, isSelected && { color: '#08267E' }]}>{reason.title}</Text>
                        <Text style={styles.mobileReasonDesc}>{reason.desc}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Comments */}
              <Text style={[styles.mobileFormSectionTitle, { marginTop: 10 }]}>Details of Defect / Feedback</Text>
              <TextInput
                style={styles.mobileTextInput}
                placeholder="Describe the issue with the item..."
                placeholderTextColor="#94A3B8"
                value={actionNotes}
                onChangeText={setActionNotes}
                multiline
                numberOfLines={2}
              />

              {/* Condition Checkbox */}
              <TouchableOpacity
                style={styles.mobileConditionCheckRow}
                onPress={() => setConditionConfirmed(c => !c)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={conditionConfirmed ? "checkbox" : "square-outline"}
                  size={20}
                  color={conditionConfirmed ? "#08267E" : "#94A3B8"}
                />
                <Text style={styles.mobileConditionText}>
                  I confirm that damage occurred in transit before delivery or wrong item received, and was NOT broken or damaged after delivery by me.
                </Text>
              </TouchableOpacity>
            </ScrollView>

            <View style={styles.mobileModalFooterRow}>
              <TouchableOpacity
                style={styles.mobileBtnSecondary}
                onPress={() => setReplacementModalOrder(null)}
                disabled={isSubmittingAction}
              >
                <Text style={styles.mobileBtnSecondaryText}>Keep Product</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.mobileBtnPrimary,
                  resolutionMode === 'replacement' ? { backgroundColor: '#4F46E5' } : { backgroundColor: '#16A34A' }
                ]}
                onPress={handleConfirmReplacementOrReturnAction}
                disabled={isSubmittingAction || !conditionConfirmed}
              >
                <Text style={styles.mobileBtnPrimaryText}>
                  {isSubmittingAction 
                    ? 'Submitting...' 
                    : resolutionMode === 'replacement' 
                      ? 'Schedule Replacement' 
                      : 'Initiate Return'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ========================================================
          MODAL 3: TABBED RULES & POLICIES MODAL
          ======================================================== */}
      <Modal
        visible={isRulesModalOpen}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsRulesModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalDragHandle} />

            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <View style={styles.modalShieldIcon}>
                  <Ionicons name="shield-checkmark" size={22} color="#08267E" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle} numberOfLines={1}>Official Consumer SOP</Text>
                  <Text style={styles.modalSubtitle}>Cancellation, Replacement &amp; 100% Refund Rules</Text>
                </View>
              </View>
              <TouchableOpacity 
                style={styles.modalCloseCircle}
                onPress={() => setIsRulesModalOpen(false)} 
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Mobile Tabs Bar */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.mobileRulesTabBar}>
              {[
                { key: 'cancellation', label: 'Cancellation' },
                { key: 'replacement', label: '7-Day Replace' },
                { key: 'refund_guarantee', label: '30-Day Refund' },
                { key: 'timelines', label: 'Banking SLA' },
              ].map(tab => {
                const isActive = activeRulesTab === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    style={[styles.mobileRulesTabBtn, isActive && styles.mobileRulesTabBtnActive]}
                    onPress={() => setActiveRulesTab(tab.key)}
                  >
                    <Text style={[styles.mobileRulesTabText, isActive && styles.mobileRulesTabTextActive]}>
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {activeRulesTab === 'cancellation' && (
                <View style={styles.modalRuleSection}>
                  <View style={styles.modalRuleHeader}>
                    <View style={[styles.modalRulePill, { backgroundColor: '#EEF2FF' }]}>
                      <Text style={[styles.modalRulePillText, { color: '#08267E' }]}>Rule 01 • Cancellation</Text>
                    </View>
                    <Text style={styles.modalRuleHeading}>Cancellation &amp; Transit Policy</Text>
                  </View>
                  <Text style={styles.modalRuleDescription}>
                    Orders can be cancelled before or after shipping. Before shipping: 100% full refund is issued instantly. After starting transit: You can cancel, but the cancellation amount will NOT be refunded (₹0 refund) as courier costs are executed.
                  </Text>
                </View>
              )}

              {activeRulesTab === 'replacement' && (
                <View style={styles.modalRuleSection}>
                  <View style={styles.modalRuleHeader}>
                    <View style={[styles.modalRulePill, { backgroundColor: '#EEF2FF' }]}>
                      <Text style={[styles.modalRulePillText, { color: '#4F46E5' }]}>Rule 02 • Replacement</Text>
                    </View>
                    <Text style={styles.modalRuleHeading}>Transit Damage &amp; Wrong Product Only</Text>
                  </View>
                  <Text style={styles.modalRuleDescription}>
                    Within 7 days of delivery, if items arrived damaged in transit before delivery (leaks, broken seals) or wrong SKU delivered, request free 1-to-1 replacement via Blue Dart. Items broken, dropped, or damaged by customer after delivery will NOT be accepted.
                  </Text>
                </View>
              )}

              {activeRulesTab === 'refund_guarantee' && (
                <View style={styles.modalRuleSection}>
                  <View style={styles.modalRuleHeader}>
                    <View style={[styles.modalRulePill, { backgroundColor: '#DCFCE7' }]}>
                      <Text style={[styles.modalRulePillText, { color: '#16A34A' }]}>Rule 03 • 30-Day Refund</Text>
                    </View>
                    <Text style={styles.modalRuleHeading}>100% Money-Back Guarantee</Text>
                  </View>
                  <Text style={styles.modalRuleDescription}>
                    If not 100% satisfied with an Atomy purchase, claim full product refund within 30 days of purchase. Payout SLA: UPI within 24 hours, Credit/Debit cards in 3 to 5 business days, Net Banking in 5 to 7 days.
                  </Text>
                </View>
              )}

              {activeRulesTab === 'timelines' && (
                <View style={styles.modalRuleSection}>
                  <View style={styles.modalRuleHeader}>
                    <View style={[styles.modalRulePill, { backgroundColor: '#FEF3C7' }]}>
                      <Text style={[styles.modalRulePillText, { color: '#B45309' }]}>Rule 04 • Banking Timelines</Text>
                    </View>
                    <Text style={styles.modalRuleHeading}>RBI Clearing &amp; Payment SLAs</Text>
                  </View>
                  <Text style={styles.modalRuleDescription}>
                    • UPI (GPay/PhonePe/Paytm): Within 24 Hours{'\n'}
                    • Credit/Debit Cards: 3 to 5 Banking Days{'\n'}
                    • Net Banking (NEFT/IMPS): 5 to 7 Banking Days
                  </Text>
                </View>
              )}
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setIsRulesModalOpen(false)}
                activeOpacity={0.85}
              >
                <Text style={styles.modalCloseBtnText}>Understood & Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ========================================================
          MODAL 5: AUTHENTIC GST TAX INVOICE MODAL (Matching Website 1-to-1)
          ======================================================== */}
      {activeInvoiceOrder && (() => {
        const rawGrand = (activeInvoiceOrder.grandTotal && Number(activeInvoiceOrder.grandTotal) > 0)
          ? Number(activeInvoiceOrder.grandTotal)
          : (activeInvoiceOrder.totalAmount && Number(activeInvoiceOrder.totalAmount) > 0)
            ? Number(activeInvoiceOrder.totalAmount)
            : (typeof activeInvoiceOrder.total === 'string'
              ? parseFloat(activeInvoiceOrder.total.replace(/[^0-9.]/g, '')) || 0
              : Number(activeInvoiceOrder.total || 0));

        const invShipping = (activeInvoiceOrder.shippingFee !== undefined && activeInvoiceOrder.shippingFee !== null)
          ? Number(activeInvoiceOrder.shippingFee)
          : (rawGrand > 0 && rawGrand < 1500 ? 150 : 0);

        const invGrandTotal = rawGrand;
        const invSubtotal = Math.max(0, invGrandTotal - invShipping);
        const taxableNet = Number((invSubtotal / 1.18).toFixed(2));
        const totalGst = Number((invSubtotal - taxableNet).toFixed(2));
        const cgst = Number((totalGst / 2).toFixed(2));
        const sgst = Number((totalGst - cgst).toFixed(2));

        const invItems = (Array.isArray(activeInvoiceOrder.items) && activeInvoiceOrder.items.length > 0)
          ? activeInvoiceOrder.items
          : [{
              id: activeInvoiceOrder.productId || activeInvoiceOrder.id,
              name: activeInvoiceOrder.title || 'Atomy Product',
              price: invSubtotal,
              qty: activeInvoiceOrder.itemsCount || 1,
              pv: Math.round(invSubtotal * 4.5),
            }];

        const totalAccPv = invItems.reduce((acc, it) => {
          const itPrice = typeof it.price === 'number' ? it.price : parseFloat(String(it.price || '0').replace(/[^0-9.]/g, '')) || 0;
          const p = (it.pv && Number(it.pv) > 0) ? Number(it.pv) : Math.round(itPrice * 4.5);
          return acc + (p * (it.qty || 1));
        }, 0);

        const recipientName = activeInvoiceOrder.recipient || activeInvoiceOrder.customerName || 'Customer';
        const recipientPhone = activeInvoiceOrder.phone || activeInvoiceOrder.customerPhone || '';
        const rawAddr = (activeInvoiceOrder.fullAddress || activeInvoiceOrder.shippingAddress || '').replace(/undefined\s*,?\s*,?\s*(Landmark:\s*N\/A\s*,?)?/gi, '').replace(/^,\s*/, '').replace(/,\s*$/, '').trim();
        const fullAddress = rawAddr || 'Direct Customer Delivery Destination';
        const trackingAwb = getStableAwb(activeInvoiceOrder.id, activeInvoiceOrder.awb || activeInvoiceOrder.trackingNumber);

        return (
          <Modal
            visible={Boolean(activeInvoiceOrder)}
            transparent
            animationType="fade"
            onRequestClose={() => setActiveInvoiceOrder(null)}
          >
            <View style={styles.invoiceModalOverlay}>
              <View style={styles.invoiceModalCard}>
                {/* Header */}
                <View style={styles.invoiceModalHeader}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.invoiceTagPill}>
                      <Text style={styles.invoiceTagText}>Official Tax Invoice</Text>
                    </View>
                    <Text style={styles.invoiceModalTitle}>Atomy India Order Details</Text>
                    <Text style={styles.invoiceOrderNumber}>
                      Order No: <Text style={styles.monoBold}>{activeInvoiceOrder.id}</Text>
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.invoiceModalCloseBtn}
                    onPress={() => setActiveInvoiceOrder(null)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Ionicons name="close" size={22} color="#475569" />
                  </TouchableOpacity>
                </View>

                <ScrollView style={styles.invoiceModalScroll} showsVerticalScrollIndicator={false}>
                  {/* Meta Grid (Order Date, Payment Method, Fulfillment Partner, Tracking AWB) */}
                  <View style={styles.invoiceMetaGrid}>
                    <View style={styles.invoiceMetaCol}>
                      <Text style={styles.invoiceMetaLabel}>Order Date:</Text>
                      <Text style={styles.invoiceMetaVal}>{activeInvoiceOrder.date}</Text>
                    </View>
                    <View style={styles.invoiceMetaCol}>
                      <Text style={styles.invoiceMetaLabel}>Payment Method:</Text>
                      <Text style={styles.invoiceMetaVal}>{activeInvoiceOrder.paymentMethod || 'Online Payment'}</Text>
                    </View>
                    <View style={styles.invoiceMetaCol}>
                      <Text style={styles.invoiceMetaLabel}>Fulfillment Partner:</Text>
                      <Text style={styles.invoiceMetaVal}>{activeInvoiceOrder.courier || 'Blue Dart Express (Assigned)'}</Text>
                    </View>
                    <View style={styles.invoiceMetaCol}>
                      <Text style={styles.invoiceMetaLabel}>Tracking AWB:</Text>
                      <Text style={[styles.invoiceMetaVal, styles.monoBold, { color: '#08267E' }]}>
                        {trackingAwb}
                      </Text>
                    </View>
                  </View>

                  {/* Fulfillment Destination / Pickup Location */}
                  {isStorePickupOrder(activeInvoiceOrder) ? (
                    <View style={[styles.invoiceShippingBox, { backgroundColor: '#f8fafc', borderColor: '#C7D2FE', borderWidth: 1 }]}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <Text style={[styles.invoiceShippingBoxLabel, { color: '#08267E', fontWeight: '800', marginBottom: 0 }]}>📍 PICKUP LOCATION:</Text>
                        <View style={{ backgroundColor: '#EEF2FF', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 }}>
                          <Text style={{ color: '#08267E', fontSize: 10, fontWeight: '700' }}>Direct Hub Pickup</Text>
                        </View>
                      </View>
                      <View style={{ backgroundColor: '#ffffff', borderRadius: 6, padding: 8, borderWidth: 1, borderColor: '#C7D2FE', marginBottom: 8 }}>
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#08267E', textTransform: 'uppercase' }}>Regional Hub Pickup Counter:</Text>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0f172a', marginTop: 2 }}>{activeInvoiceOrder.hubName || 'Selva Atomy Regional Hub'}</Text>
                        <Text style={{ fontSize: 12, color: '#334155', marginTop: 2 }}>{activeInvoiceOrder.hubAddress || activeInvoiceOrder.shippingAddress || 'Regional Logistics Hub Desk'}</Text>
                        <Text style={{ fontSize: 10.5, color: '#08267E', fontWeight: '600', marginTop: 4 }}>✓ In-Person Collection Desk</Text>
                      </View>
                      <View style={{ backgroundColor: '#ffffff', borderRadius: 6, padding: 8, borderWidth: 1, borderColor: '#e2e8f0' }}>
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>Customer Location:</Text>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0f172a', marginTop: 2 }}>{recipientName} {recipientPhone ? `(${recipientPhone})` : ''}</Text>
                        <Text style={{ fontSize: 12, color: '#334155', marginTop: 2 }}>
                          {fullAddress}
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.invoiceShippingBox}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <Text style={[styles.invoiceShippingBoxLabel, { marginBottom: 0 }]}>🚚 DELIVERY LOCATION:</Text>
                        <View style={{ backgroundColor: '#eef2ff', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, borderWidth: 1, borderColor: '#c7d2fe', flexDirection: 'row', alignItems: 'center' }}>
                          <Ionicons name="bicycle" size={11} color="#4338ca" style={{ marginRight: 3 }} />
                          <Text style={{ color: '#4338ca', fontSize: 10.5, fontWeight: '700' }}>Doorstep Delivery</Text>
                        </View>
                      </View>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#0F172A', marginBottom: 3 }}>
                        {recipientName} {recipientPhone ? <Text style={{ fontWeight: '500', color: '#475569' }}>({recipientPhone})</Text> : null}
                      </Text>
                      <Text style={styles.invoiceShippingBoxText}>
                        {fullAddress}
                      </Text>
                    </View>
                  )}

                  {/* Items Table (Product | Qty | Unit Price | Total) */}
                  <View style={styles.invoiceTableCard}>
                    <View style={styles.invoiceTableHeaderRow}>
                      <Text style={[styles.invoiceThText, { flex: 2.2, minWidth: 0 }]}>Product</Text>
                      <Text style={[styles.invoiceThText, { width: 32, textAlign: 'center' }]}>Qty</Text>
                      <Text style={[styles.invoiceThText, { flex: 1.1, minWidth: 0, textAlign: 'right' }]}>Unit Price</Text>
                      <Text style={[styles.invoiceThText, { flex: 1.1, minWidth: 0, textAlign: 'right' }]}>Total</Text>
                    </View>
                    {invItems.map((it, idx) => {
                      const itPrice = typeof it.price === 'number' ? it.price : parseFloat(String(it.price || '0').replace(/[^0-9.]/g, '')) || 0;
                      const itQty = it.qty || it.quantity || 1;
                      const itTotal = itPrice * itQty;
                      return (
                        <View key={idx} style={[styles.invoiceTableRow, idx > 0 && styles.invoiceTableRowBorder]}>
                          <Text style={[styles.invoiceTdProductName, { flex: 2.2, minWidth: 0 }]} numberOfLines={2}>
                            {it.name || it.productName || activeInvoiceOrder.title || 'Atomy Product'}
                          </Text>
                          <Text style={[styles.invoiceTdQty, { width: 32, textAlign: 'center' }]}>
                            {itQty}
                          </Text>
                          <Text
                            style={[styles.invoiceTdUnitPrice, { flex: 1.1, minWidth: 0, textAlign: 'right' }]}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.78}
                          >
                            ₹{'\u00A0'}{itPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </Text>
                          <Text
                            style={[styles.invoiceTdTotal, { flex: 1.1, minWidth: 0, textAlign: 'right' }]}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.78}
                          >
                            ₹{'\u00A0'}{itTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </Text>
                        </View>
                      );
                    })}
                  </View>

                  {/* Totals Summary: Matching Website Exactly */}
                  <View style={styles.invoiceTotalsSummary}>
                    <View style={styles.invoiceSummaryRow}>
                      <Text style={styles.invoiceSummaryLabel}>Items Subtotal:</Text>
                      <Text style={styles.invoiceSummaryValue}>₹ {invSubtotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
                    </View>
                    <View style={styles.invoiceSummaryRow}>
                      <Text style={[styles.invoiceSummaryLabel, { color: '#475569' }]}>Taxable Net Amount:</Text>
                      <Text style={[styles.invoiceSummaryValue, { color: '#475569' }]}>₹ {taxableNet.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
                    </View>
                    <View style={styles.invoiceSummaryRow}>
                      <Text style={[styles.invoiceSummaryLabel, { color: '#475569' }]}>CGST (9%):</Text>
                      <Text style={[styles.invoiceSummaryValue, { color: '#475569' }]}>₹ {cgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
                    </View>
                    <View style={styles.invoiceSummaryRow}>
                      <Text style={[styles.invoiceSummaryLabel, { color: '#475569' }]}>SGST (9%):</Text>
                      <Text style={[styles.invoiceSummaryValue, { color: '#475569' }]}>₹ {sgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
                    </View>
                    <View style={styles.invoiceSummaryRow}>
                      <Text style={styles.invoiceSummaryLabel}>Delivery &amp; Shipping Fee:</Text>
                      {invShipping > 0 ? (
                        <Text style={[styles.invoiceSummaryValue, { fontWeight: '700', color: '#0F172A' }]}>
                          ₹ {invShipping.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </Text>
                      ) : (
                        <Text style={styles.invoiceFreeShipping}>FREE (Standard Atomy Delivery)</Text>
                      )}
                    </View>
                    <View style={styles.invoiceSummaryRow}>
                      <Text style={styles.invoiceSummaryLabel}>Total Accumulated PV:</Text>
                      <Text style={styles.invoicePvHighlight}>
                        {totalAccPv.toLocaleString('en-IN')} PV
                      </Text>
                    </View>
                    <View style={[styles.invoiceSummaryRow, styles.invoiceGrandTotalRow]}>
                      <Text style={styles.invoiceGrandTotalLabel}>Grand Total (incl. GST):</Text>
                      <Text style={styles.invoiceGrandTotalValue}>
                        ₹ {invGrandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </Text>
                    </View>
                  </View>
                </ScrollView>

                {/* Footer Action Buttons */}
                <View style={styles.invoiceModalFooter}>
                  <TouchableOpacity
                    style={styles.invoiceCloseActionBtn}
                    onPress={() => setActiveInvoiceOrder(null)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.invoiceCloseActionText}>Close</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.invoiceTrackActionBtn}
                    onPress={() => {
                      const ordId = activeInvoiceOrder.id;
                      setActiveInvoiceOrder(null);
                      setExpandedOrderId(ordId);
                    }}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="location-outline" size={16} color="#FFFFFF" />
                    <Text style={styles.invoiceTrackActionText}>Track Consignment</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        );
      })()}

      {/* ========================================================
          MODAL 6: FLIPKART-STYLE RATE & REVIEW PRODUCT MODAL
          ======================================================== */}
      {reviewModalOrder && (
        <Modal
          visible={Boolean(reviewModalOrder)}
          transparent
          animationType="fade"
          onRequestClose={() => setReviewModalOrder(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.reviewModalCard}>
              {/* Header */}
              <View style={styles.reviewModalHeader}>
                <View style={{ flex: 1 }}>
                  <View style={styles.reviewModalTagPill}>
                    <Text style={styles.reviewModalTagText}>Verified Customer Review</Text>
                  </View>
                  <Text style={styles.reviewModalTitle}>Rate & Review Product</Text>
                  <Text style={styles.reviewModalSubtitle}>
                    Order #{reviewModalOrder.id || reviewModalOrder.orderId} • Delivered
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.invoiceModalCloseBtn}
                  onPress={() => setReviewModalOrder(null)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons name="close" size={22} color="#475569" />
                </TouchableOpacity>
              </View>

              <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
                {/* Product Switcher if order has multiple items */}
                {reviewModalOrder.items && reviewModalOrder.items.length > 1 && (
                  <View style={styles.reviewItemsSelector}>
                    <Text style={styles.reviewFieldLabel}>Select Item to Rate &amp; Review:</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.reviewItemsScroll}>
                      {reviewModalOrder.items.map((it, idx) => {
                        const itId = it.productId || it.id || it._id;
                        const isSelected = (reviewProduct?.id || reviewProduct?.productId) === itId;
                        const itReviewed = Boolean(reviewedOrdersMap[`${reviewModalOrder.id || reviewModalOrder.orderId}_${itId}`]);
                        return (
                          <TouchableOpacity
                            key={itId || idx}
                            style={[styles.reviewItemPill, isSelected && styles.reviewItemPillActive]}
                            onPress={() => {
                              setReviewProduct(it);
                              const key = `${reviewModalOrder.id || reviewModalOrder.orderId}_${itId}`;
                              const prev = reviewedOrdersMap[key];
                              if (prev && typeof prev === 'object') {
                                setReviewRating(prev.rating || 5);
                                setReviewTitle(prev.title || '');
                                setReviewComment(prev.comment || '');
                              } else {
                                setReviewRating(5);
                                setReviewTitle('');
                                setReviewComment('');
                              }
                            }}
                          >
                            {it.image && <Image source={{ uri: it.image }} style={styles.pillImg} />}
                            <Text style={[styles.pillName, isSelected && styles.pillNameActive]} numberOfLines={1}>
                              {it.name || it.title}
                            </Text>
                            {itReviewed && <Ionicons name="checkmark-circle" size={14} color="#16A34A" />}
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}

                {/* Product Preview Card */}
                {reviewProduct && (
                  <View style={styles.reviewProductPreviewRow}>
                    <Image
                      source={{ uri: reviewProduct.image || reviewProduct.productImage || 'https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg' }}
                      style={styles.reviewProductImg}
                      resizeMode="cover"
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.reviewProductName} numberOfLines={2}>
                        {reviewProduct.name || reviewProduct.productName || reviewProduct.title || 'Atomy Authentic Product'}
                      </Text>
                      <Text style={styles.reviewProductMeta}>
                        Qty: {reviewProduct.quantity || reviewProduct.qty || 1} • ₹{Number(reviewProduct.price || reviewProduct.unitPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </Text>
                    </View>
                  </View>
                )}

                {/* Star Rating Section */}
                <View style={styles.reviewStarSection}>
                  <Text style={styles.reviewSectionLabel}>Overall Rating</Text>
                  <View style={styles.interactiveStarsRow}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <TouchableOpacity
                        key={star}
                        onPress={() => setReviewRating(star)}
                        style={styles.starHitBox}
                        activeOpacity={0.7}
                      >
                        <Ionicons
                          name={star <= reviewRating ? 'star' : 'star-outline'}
                          size={34}
                          color={star <= reviewRating ? '#F59E0B' : '#CBD5E1'}
                        />
                      </TouchableOpacity>
                    ))}
                  </View>
                  <Text style={[styles.ratingSentimentText, reviewRating >= 4 ? { color: '#16A34A' } : reviewRating === 3 ? { color: '#08267E' } : { color: '#DC2626' }]}>
                    {reviewRating === 5 && 'Excellent! Loved it! ⭐⭐⭐⭐⭐'}
                    {reviewRating === 4 && 'Good product & effective ⭐⭐⭐⭐'}
                    {reviewRating === 3 && 'Fair / Average ⭐⭐⭐'}
                    {reviewRating === 2 && 'Below expectations ⭐⭐'}
                    {reviewRating === 1 && 'Terrible / Very disappointed ⭐'}
                  </Text>
                </View>

                {/* Review Title Input */}
                <View style={styles.reviewFieldGroup}>
                  <Text style={styles.reviewFieldLabel}>Review Headline / Title</Text>
                  <TextInput
                    style={styles.reviewTextInput}
                    placeholder="e.g. Excellent genuine product & fast delivery!"
                    placeholderTextColor="#94A3B8"
                    value={reviewTitle}
                    onChangeText={setReviewTitle}
                    maxLength={100}
                  />
                </View>

                {/* Detailed Review Input */}
                <View style={styles.reviewFieldGroup}>
                  <Text style={styles.reviewFieldLabel}>Detailed Review / Experience</Text>
                  <TextInput
                    style={[styles.reviewTextInput, styles.reviewTextArea]}
                    placeholder="Share your authentic experience with this product to guide fellow Atomy members..."
                    placeholderTextColor="#94A3B8"
                    value={reviewComment}
                    onChangeText={setReviewComment}
                    multiline
                    numberOfLines={4}
                    textAlignVertical="top"
                    maxLength={1000}
                  />
                  <Text style={styles.charCountText}>{reviewComment.length}/1000 characters</Text>
                </View>
              </ScrollView>

              {/* Action Buttons */}
              <View style={styles.reviewModalActionsRow}>
                <TouchableOpacity
                  style={styles.reviewCancelBtn}
                  onPress={() => setReviewModalOrder(null)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.reviewCancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.reviewSubmitBtn, isSubmittingReview && { opacity: 0.7 }]}
                  onPress={handleSubmitReview}
                  disabled={isSubmittingReview}
                  activeOpacity={0.8}
                >
                  <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
                  <Text style={styles.reviewSubmitBtnText}>
                    {isSubmittingReview ? 'Submitting...' : 'Submit Review'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  topNavBar: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: Platform.OS === 'ios' ? 10 : 12,
    paddingBottom: 14,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  backButton: {
    padding: 6,
    marginLeft: -4,
  },
  brandingCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginLeft: 8,
  },
  phoenixEmblem: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
  },
  brandingTextCol: {
    flexShrink: 1,
  },
  brandingTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  brandingSubtitle: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 11,
    fontWeight: '500',
  },
  cartButton: {
    padding: 6,
    position: 'relative',
  },
  cartBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: '#E11D48',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  cartBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  searchSection: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 42,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
  filterToggleText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  filterActiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#08267E',
    marginLeft: 1,
  },
  filterSheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  filterSheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 24,
  },
  filterSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  filterSheetTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  filterClearText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#94A3B8',
  },
  filterSectionTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 6,
    marginBottom: 10,
  },
  filterChipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  filterSheetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  filterSheetChipSelected: {
    backgroundColor: '#08267E',
    borderColor: '#08267E',
  },
  filterSheetChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  filterSheetChipTextSelected: {
    color: '#FFFFFF',
  },
  filterSheetFooter: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  filterSheetCancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#08267E',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  filterSheetCancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#08267E',
  },
  filterSheetApplyBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#94A3B8',
  },
  filterSheetApplyBtnActive: {
    backgroundColor: '#08267E',
  },
  filterSheetApplyText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  deliveredCompactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  deliveredCompactStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  deliveredCompactDateText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  deliveredCompactMetaText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '400',
  },
  detailBackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
  },
  detailBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
  },
  detailBackText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#08267E',
  },
  detailPageHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  detailInfoBlock: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  detailInfoTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 3,
  },
  detailInfoText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 2,
  },
  detailInfoSub: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 17,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    paddingVertical: 0,
  },
  filterTabsRow: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  filterTabBtn: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    backgroundColor: '#F8FAFC',
  },
  filterTabBtnActive: {
    backgroundColor: '#EEF2FF',
  },
  filterTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  filterTabTextActive: {
    color: '#08267E',
    fontWeight: '700',
  },
  scrollList: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 14,
    gap: 14,
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
    overflow: 'hidden',
  },
  orderCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  orderCardHeaderLeft: {
    flex: 1,
    marginRight: 6,
  },
  orderIdText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  orderDateText: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 16,
    flexShrink: 0,
    alignSelf: 'center',
  },
  statusBadgeTransit: {
    backgroundColor: '#EEF2FF',
  },
  statusBadgeDelivered: {
    backgroundColor: '#DCFCE7',
  },
  statusBadgeCancelled: {
    backgroundColor: '#FEF2F2',
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusBadgeTextTransit: {
    color: '#08267E',
  },
  statusBadgeTextDelivered: {
    color: '#16A34A',
  },
  statusBadgeTextCancelled: {
    color: '#DC2626',
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 12,
  },
  itemTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 8,
  },
  itemTitleText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#1E293B',
    lineHeight: 20,
  },
  // Product Items in Order Styles (with Thumbnails)
  orderProductsContainer: {
    marginBottom: 10,
    gap: 8,
  },
  orderProductRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  orderProductRowBorder: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
    marginTop: 4,
  },
  orderProductImgBox: {
    width: 60,
    height: 60,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    padding: 2,
  },
  orderProductImg: {
    width: '100%',
    height: '100%',
  },
  orderProductDetailsCol: {
    flex: 1,
    justifyContent: 'center',
  },
  orderProductTitleText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 18,
  },
  orderProductMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  orderItemQtyPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  orderItemQtyText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  orderItemUnitTotal: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  orderItemPvText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#08267E',
  },
  courierInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  courierText: {
    fontSize: 12,
    color: '#64748B',
  },
  courierBold: {
    fontWeight: '700',
    color: '#1E293B',
  },
  stepperContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  stepperHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 10,
  },
  stepperProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  stepperNode: {
    alignItems: 'center',
  },
  stepperCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  stepperCircleActive: {
    backgroundColor: '#08267E',
  },
  stepperLabel: {
    fontSize: 10,
    color: '#94A3B8',
    fontWeight: '500',
  },
  stepperLabelActive: {
    color: '#08267E',
    fontWeight: '700',
  },
  stepperLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#E2E8F0',
    marginTop: -16,
    marginHorizontal: 2,
  },
  stepperLineActive: {
    backgroundColor: '#08267E',
  },
  liveTrackAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    borderRadius: 6,
    padding: 8,
    gap: 6,
    marginTop: 10,
  },
  liveTrackAlertText: {
    flex: 1,
    fontSize: 11.5,
    color: '#08267E',
    lineHeight: 16,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 12,
  },
  priceLabel: {
    fontSize: 11,
    color: '#64748B',
  },
  priceValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  pvEarnedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    gap: 4,
  },
  pvEarnedText: {
    color: '#08267E',
    fontWeight: '700',
    fontSize: 12,
  },
  cardActionsRow: {
    flexDirection: 'row',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 12,
  },
  invoiceBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    height: 40,
    borderRadius: 8,
    gap: 6,
  },
  invoiceBtnText: {
    color: '#08267E',
    fontSize: 12,
    fontWeight: '700',
  },
  detailsBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#08267E',
    paddingVertical: 9,
    borderRadius: 8,
    gap: 6,
  },
  detailsBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 12,
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  emptyExploreBtn: {
    backgroundColor: '#08267E',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
  },
  emptyExploreText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  breadcrumbBadgeRow: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  breadcrumbCol: {
    flex: 1,
    marginRight: 8,
  },
  breadcrumbText: {
    fontSize: 11.5,
  },
  breadcrumbDim: {
    color: '#94A3B8',
  },
  breadcrumbSep: {
    color: '#CBD5E1',
    fontWeight: '600',
  },
  breadcrumbActive: {
    color: '#0F172A',
    fontWeight: '700',
  },
  fulfillmentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 14,
    borderWidth: 0.5,
    borderColor: '#C7D2FE',
  },
  fulfillmentBadgeText: {
    color: '#08267E',
    fontSize: 10,
    fontWeight: '700',
  },
  // Featured Latest Order Live Shipment Status Tracker Section (Set seamlessly in page)
  latestOrderTrackerCard: {
    backgroundColor: 'transparent',
    borderRadius: 0,
    borderWidth: 0,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 4,
    marginHorizontal: 0,
    marginTop: 0,
    marginBottom: 6,
    shadowOpacity: 0,
    elevation: 0,
  },
  trackerTopMetaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  trackerIdCol: {
    flex: 1,
  },
  trackerEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  trackerEyebrowText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#08267E',
    letterSpacing: 0.6,
  },
  trackerOrderId: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  trackerOrderDate: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  trackerItemInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 6,
    marginBottom: 6,
  },
  trackerItemTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E293B',
    flex: 1,
  },
  trackerCourierMetaRow: {
    marginBottom: 6,
    paddingHorizontal: 2,
  },
  trackerCourierMetaText: {
    fontSize: 11.5,
    color: '#64748B',
  },
  trackerAddressBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 0.5,
    borderColor: '#EEF2FF',
    marginTop: 8,
  },
  trackerAddressText: {
    fontSize: 11,
    color: '#475569',
    flex: 1,
  },

  // Past & Delivered Orders Section Header
  pastOrdersSectionHeader: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 6,
  },
  pastOrdersTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  pastOrdersTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: 0.4,
  },
  pastOrdersCountBadge: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
  },
  pastOrdersCountText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  pastOrdersSubtitle: {
    fontSize: 11.5,
    color: '#64748B',
  },

  // History Filter Strip
  historyFilterStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 2,
    paddingTop: 12,
    paddingBottom: 4,
    gap: 10,
  },
  historyFilterTab: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  historyFilterTabActive: {
    backgroundColor: '#08267E',
    borderColor: '#08267E',
  },
  historyFilterTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  historyFilterTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  // Delivered Confirmation Banner
  deliveredSuccessBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 0.5,
    borderColor: '#BBF7D0',
    marginBottom: 10,
  },
  deliveredSuccessText: {
    fontSize: 11,
    color: '#15803D',
    fontWeight: '700',
    flex: 1,
  },

  // Order Card Tracked Highlight
  orderCardTracked: {
    borderColor: '#08267E',
    backgroundColor: '#EEF2FF',
  },
  trackOrderBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    height: 40,
    borderRadius: 8,
    gap: 5,
  },
  trackOrderBtnActive: {
    backgroundColor: '#08267E',
    borderColor: '#08267E',
  },
  trackOrderBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#08267E',
  },
  trackOrderBtnTextActive: {
    color: '#FFFFFF',
  },
  // Vertical Delivery Stepper Styles matching authentic website
  verticalStepperWrapper: {
    backgroundColor: 'transparent',
    borderRadius: 0,
    borderWidth: 0,
    padding: 0,
    marginVertical: 8,
    shadowOpacity: 0,
    elevation: 0,
  },
  stepperLiveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 8,
  },
  statusHeaderLeftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  livePulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#08267E',
  },
  stepperLiveTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: 0.5,
  },
  carrierBadgeWrap: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  carrierBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#08267E',
  },
  currentStageStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 12,
  },
  currentStageStripLabel: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '500',
  },
  currentStageStripValue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#08267E',
  },
  verticalStagesList: {
    paddingLeft: 2,
  },
  verticalStageBlock: {
    position: 'relative',
  },
  stageNodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stageCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    borderWidth: 2,
    borderColor: '#CBD5E1',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
  },
  stageCircleDone: {
    backgroundColor: '#10B981',
    borderColor: '#059669',
  },
  stageCircleCurrent: {
    backgroundColor: '#08267E',
    borderColor: '#08267E',
  },
  stageCircleFuture: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  stageNumberText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#64748B',
  },
  stageNumberTextCurrent: {
    color: '#FFFFFF',
  },
  stageNumberTextFuture: {
    color: '#94A3B8',
  },
  stageGlowPulse: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'rgba(8, 38, 126, 0.35)',
  },
  stageTextWrap: {
    flex: 1,
    paddingLeft: 12,
  },
  stageTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stageTitleText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  stageTitleTextCurrent: {
    color: '#08267E',
    fontWeight: '800',
    fontSize: 13.5,
  },
  stageTitleTextDone: {
    color: '#0F172A',
    fontWeight: '700',
  },
  stageTitleTextFuture: {
    color: '#94A3B8',
  },
  activeStageTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 0.5,
    borderColor: '#C7D2FE',
  },
  tinyPulseDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#08267E',
  },
  activeStageTagText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#08267E',
  },
  completedTag: {
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  completedTagText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#16A34A',
  },
  stageSubText: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  connectorSegmentWrapper: {
    height: 64,
    position: 'relative',
    justifyContent: 'center',
    marginVertical: 2,
  },
  connectorLineColumn: {
    width: 28,
    height: '100%',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  verticalDottedTrack: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: '#E2E8F0',
  },
  verticalFilledTrack: {
    position: 'absolute',
    top: 0,
    width: 2.5,
    backgroundColor: '#08267E',
  },
  verticalMoverWrap: {
    position: 'absolute',
    left: 0,
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    zIndex: 10,
  },
  svgWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Header actions
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modeToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 0.5,
    borderColor: '#CBD5E1',
  },
  modeToggleBtnText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#334155',
  },


  // Horizontal Stepper Track Styles (Matching Website)
  horizontalStepperContent: {
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'flex-start',
  },
  hStageNode: {
    alignItems: 'center',
    width: 96,
  },
  hStageCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F1F5F9',
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    position: 'relative',
  },
  hStageCircleCompleted: {
    backgroundColor: '#10B981',
    borderColor: '#059669',
  },
  hStageCircleCurrent: {
    backgroundColor: '#08267E',
    borderColor: '#08267E',
  },
  hStageNumber: {
    fontSize: 13,
    fontWeight: '800',
    color: '#64748B',
  },
  hStageNumberCurrent: {
    color: '#FFFFFF',
  },
  hGlowRing: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: 'rgba(8, 38, 126, 0.4)',
  },
  hStageTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
  },
  hStageTitleCurrent: {
    color: '#08267E',
    fontWeight: '800',
  },
  hStageSub: {
    fontSize: 9.5,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 2,
  },
  hLiveBadge: {
    backgroundColor: '#08267E',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 4,
  },
  hLiveBadgeText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  hConnectorTrack: {
    width: 64,
    height: 38,
    justifyContent: 'center',
    position: 'relative',
  },
  hDottedLine: {
    height: 2,
    backgroundColor: '#CBD5E1',
    width: '100%',
  },
  hFilledLine: {
    position: 'absolute',
    height: 3,
    backgroundColor: '#08267E',
    top: 17.5,
  },
  hMoverWrap: {
    position: 'absolute',
    top: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Consumer Protection Rules Banner */
  mobileRulesBanner: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  rulesBannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  rulesBannerShield: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rulesBannerTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  rulesBannerSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  rulesBannerViewBtn: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  rulesBannerViewBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#08267E',
  },
  rulesBannerPillarsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  rulesPillarCard: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  rulesPillarDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginBottom: 4,
  },
  rulesPillarTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 2,
  },
  rulesPillarBody: {
    fontSize: 9.5,
    color: '#64748B',
    lineHeight: 13,
  },

  /* Tracker Live Card Actions Row */
  mobileTrackerActionsRow: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  mobileTrackerBtnPair: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    width: '100%',
  },
  mobileActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  mobileCancelBtn: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  mobileCancelBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#DC2626',
  },
  mobileReplaceBtn: {
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
  },
  mobileReplaceBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#4F46E5',
  },
  mobileReturnBtn: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  mobileReturnBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#16A34A',
  },
  mobileRulesBtn: {
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
  },
  mobileRulesBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#08267E',
  },
  mobileCancelledNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 10,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FEE2E2',
  },
  mobileCancelledNoticeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#DC2626',
  },

  /* Card Customer Actions Row (inside past order card) */
  cardCustomerActionsRow: {
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
  },
  cardCustomerBtnRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
    alignItems: 'center',
  },
  customerActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  cancelActionBtn: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    flex: 1.4,
  },
  cancelActionBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#DC2626',
  },
  rulesActionBtn: {
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
    flex: 1,
  },
  rulesActionBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#08267E',
  },
  replaceActionBtn: {
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
    flex: 1,
  },
  replaceActionBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#4F46E5',
  },
  returnActionBtn: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
    flex: 1,
  },
  returnActionBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#16A34A',
  },
  policyLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 5,
    marginTop: 2,
  },
  policyLinkText: {
    fontSize: 11,
    color: '#08267E',
    fontWeight: '600',
  },
  cancelledStatusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FEF2F2',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FEE2E2',
    padding: 8,
    gap: 8,
  },
  cancelledStatusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  cancelledStatusTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#DC2626',
  },
  cancelledStatusSub: {
    fontSize: 10,
    color: '#991B1B',
    marginTop: 1,
  },
  cancelledRulesBtn: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  cancelledRulesBtnText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#DC2626',
  },

  /* Modern Mobile Bottom-Sheet Modal Styles */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    width: '100%',
    maxHeight: '92%',
    paddingTop: 8,
    paddingHorizontal: 16,
    paddingBottom: Platform.OS === 'ios' ? 32 : 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 10,
  },
  modalDragHandle: {
    width: 44,
    height: 4.5,
    borderRadius: 3,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 10,
    marginTop: 2,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modalShieldIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSubtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1.5,
  },
  modalCloseCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    marginVertical: 12,
  },
  modalRuleSection: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  modalRuleHeader: {
    marginBottom: 6,
  },
  modalRulePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
    marginBottom: 5,
  },
  modalRulePillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  modalRuleHeading: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalRuleDescription: {
    fontSize: 11.5,
    color: '#475569',
    lineHeight: 16,
  },
  modalFooter: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  modalCloseBtn: {
    backgroundColor: '#08267E',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13.5,
  },

  /* Mobile Modal Breakdown, Reason Tiles & Tabs Styles */
  mobileRefundBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  mobileRsbRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  mobileRsbLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#9F1239',
    letterSpacing: 0.5,
  },
  mobileRsbAmount: {
    fontSize: 19,
    fontWeight: '900',
    color: '#DC2626',
  },
  mobileRsbSub: {
    fontSize: 11,
    color: '#BE123C',
    marginBottom: 10,
  },
  mobileSlaRow: {
    flexDirection: 'row',
    gap: 6,
  },
  mobileSlaPill: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderWidth: 1,
    borderColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileSlaTextTop: {
    fontSize: 10,
    fontWeight: '700',
    color: '#1E293B',
  },
  mobileSlaTextBot: {
    fontSize: 10,
    fontWeight: '800',
    color: '#16A34A',
    marginTop: 2,
  },
  mobileFormSectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 6,
  },
  mobileReasonTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  mobileReasonTileSelectedDanger: {
    borderColor: '#DC2626',
    backgroundColor: '#FFF5F5',
  },
  mobileReasonTileSelectedBlue: {
    borderColor: '#08267E',
    backgroundColor: '#EEF2FF',
  },
  mobileRadioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileRadioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  mobileReasonTextCol: {
    flex: 1,
  },
  mobileReasonTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  mobileReasonDesc: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 1.5,
    lineHeight: 14,
  },
  mobileTipBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    padding: 10,
    marginTop: 6,
    marginBottom: 6,
  },
  mobileTipText: {
    flex: 1,
    fontSize: 11,
    color: '#1E40AF',
    lineHeight: 15,
  },
  mobileTextInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 10,
    fontSize: 12,
    color: '#0F172A',
    minHeight: 56,
    textAlignVertical: 'top',
    marginBottom: 6,
  },
  mobileModalFooterRow: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  mobileBtnSecondary: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileBtnSecondaryText: {
    color: '#475569',
    fontWeight: '700',
    fontSize: 13,
  },
  mobileBtnDanger: {
    flex: 1.4,
    backgroundColor: '#DC2626',
    borderRadius: 12,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileBtnDangerText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  mobileResolutionSwitcher: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  mobileResolutionBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
  },
  mobileResolutionBtnActiveIndigo: {
    borderColor: '#4F46E5',
    backgroundColor: '#EEF2FF',
  },
  mobileResolutionBtnActiveGreen: {
    borderColor: '#16A34A',
    backgroundColor: '#F0FDF4',
  },
  mobileResBadge: {
    fontSize: 8.5,
    fontWeight: '800',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  mobileResTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  mobileResSub: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
    lineHeight: 14,
  },
  mobileConditionCheckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 11,
    marginTop: 8,
    marginBottom: 8,
  },
  mobileConditionText: {
    flex: 1,
    fontSize: 11,
    color: '#334155',
    lineHeight: 15,
  },
  mobileBtnPrimary: {
    flex: 1.4,
    borderRadius: 12,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileBtnPrimaryText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  mobileRulesTabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  mobileRulesTabBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 2.5,
    borderBottomColor: 'transparent',
    marginRight: 4,
  },
  mobileRulesTabBtnActive: {
    borderBottomColor: '#08267E',
  },
  mobileRulesTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  mobileRulesTabTextActive: {
    color: '#08267E',
    fontWeight: '800',
  },
  // Inline Order Tracking Stepper inside Order Card
  orderInlineTrackerBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    marginTop: 10,
    marginBottom: 4,
  },
  inlineTrackerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    marginBottom: 6,
  },
  inlineTrackerMeta: {
    flex: 1,
    marginRight: 8,
  },
  inlineMetaText: {
    fontSize: 11.5,
    color: '#64748B',
    lineHeight: 16,
  },
  inlineMetaSep: {
    color: '#CBD5E1',
  },
  inlineTrackerCloseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  inlineTrackerCloseText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  inlineTrackerDestination: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 0.5,
    borderColor: '#C7D2FE',
    marginTop: 8,
  },
  inlineTrackerDestText: {
    fontSize: 11,
    color: '#475569',
    flex: 1,
  },
  cancelTrackBtn: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECDD3',
  },
  cancelTrackBtnActive: {
    backgroundColor: '#DC2626',
    borderColor: '#B91C1C',
  },
  deliveredTrackBtn: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  deliveredTrackBtnActive: {
    backgroundColor: '#16A34A',
    borderColor: '#15803D',
  },

  // Official GST Tax Invoice Modal Styles
  invoiceModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 12,
  },
  invoiceModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    width: '100%',
    maxWidth: 480,
    maxHeight: '88%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 10,
    overflow: 'hidden',
  },
  invoiceTableCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    marginBottom: 12,
  },
  invoiceTableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  invoiceThText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  invoiceTableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
  },
  invoiceTableRowBorder: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  invoiceTdProductName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
    paddingRight: 4,
  },
  invoiceTdQty: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  invoiceTdUnitPrice: {
    fontSize: 11,
    color: '#475569',
  },
  invoiceTdTotal: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  invoiceModalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#F8FAFC',
  },
  invoiceTagPill: {
    backgroundColor: '#EEF2FF',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
    marginBottom: 4,
  },
  invoiceTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#08267E',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  invoiceModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  invoiceOrderNumber: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  invoiceModalCloseBtn: {
    padding: 4,
  },
  invoiceModalScroll: {
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  invoiceMetaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  invoiceMetaCol: {
    width: '47%',
    marginBottom: 4,
  },
  invoiceMetaLabel: {
    fontSize: 10.5,
    color: '#64748B',
    fontWeight: '600',
  },
  invoiceMetaVal: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 1,
  },
  invoiceShippingBox: {
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  invoiceShippingBoxLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#08267E',
    marginBottom: 2,
  },
  invoiceShippingBoxText: {
    fontSize: 12,
    color: '#1E293B',
    lineHeight: 16,
  },
  invoiceItemsSection: {
    marginBottom: 12,
  },
  invoiceSectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
    letterSpacing: 0.3,
  },
  invoiceItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  invoiceItemName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1E293B',
  },
  invoiceItemUnit: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 2,
  },
  invoiceItemTotal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  invoiceTotalsSummary: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  invoiceSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  invoiceSummaryLabel: {
    fontSize: 11.5,
    color: '#64748B',
  },
  invoiceSummaryValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1E293B',
  },
  invoiceFreeShipping: {
    fontSize: 11,
    fontWeight: '700',
    color: '#16A34A',
  },
  invoicePvHighlight: {
    fontSize: 12,
    fontWeight: '700',
    color: '#08267E',
  },
  invoiceGrandTotalRow: {
    borderTopWidth: 1,
    borderTopColor: '#CBD5E1',
    marginTop: 6,
    paddingTop: 6,
  },
  invoiceGrandTotalLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  invoiceGrandTotalValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#08267E',
  },
  invoiceModalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#F8FAFC',
  },
  invoiceCloseActionBtn: {
    flex: 1,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  invoiceCloseActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  invoiceTrackActionBtn: {
    flex: 1.6,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#08267E',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  invoiceTrackActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Flipkart-Style Rate & Review Modal & Button Styles
  rateReviewBtn: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    width: '100%',
  },
  rateReviewBtnDone: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  rateReviewBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#D97706',
  },
  rateReviewBtnTextDone: {
    color: '#16A34A',
  },
  reviewModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    width: '92%',
    maxWidth: 440,
    maxHeight: '88%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  reviewModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 12,
    marginBottom: 12,
  },
  reviewModalTagPill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  reviewModalTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#D97706',
    textTransform: 'uppercase',
  },
  reviewModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  reviewModalSubtitle: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
  reviewProductPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  reviewProductImg: {
    width: 48,
    height: 48,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
  },
  reviewProductName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  reviewProductMeta: {
    fontSize: 11,
    color: '#64748B',
  },
  reviewStarSection: {
    alignItems: 'center',
    paddingVertical: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  reviewSectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  interactiveStarsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  starHitBox: {
    padding: 4,
  },
  ratingSentimentText: {
    fontSize: 12,
    fontWeight: '700',
  },
  reviewFieldGroup: {
    marginBottom: 12,
  },
  reviewFieldLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  reviewTextInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: '#0F172A',
  },
  reviewTextArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  charCountText: {
    fontSize: 10,
    color: '#94A3B8',
    textAlign: 'right',
    marginTop: 4,
  },
  reviewModalActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  reviewCancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewCancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  reviewSubmitBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 8,
    backgroundColor: '#08267E',
  },
  reviewSubmitBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  // Authentic Website Order Action Buttons Group
  websiteActionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  webActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  webActionBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  // 1. Invoice (White outline)
  webBtnInvoice: {
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
  },
  webBtnInvoiceText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  // 2. Track (Brand Cyan Blue)
  webBtnTrack: {
    backgroundColor: '#08267E',
    borderColor: '#08267E',
  },
  webBtnTrackActive: {
    backgroundColor: '#0C359E',
    borderColor: '#0C359E',
  },
  webBtnTrackText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  // Status: Delivered (Mint green)
  webBtnStatusDelivered: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  webBtnStatusDeliveredActive: {
    backgroundColor: '#10B981',
    borderColor: '#10B981',
  },
  webBtnStatusDeliveredText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#065F46',
  },
  // Status: Cancelled (Soft red)
  webBtnStatusCancelled: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  webBtnStatusCancelledActive: {
    backgroundColor: '#DC2626',
    borderColor: '#DC2626',
  },
  webBtnStatusCancelledText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#B91C1C',
  },
  // 3. Cancel Order (Soft red outline)
  webBtnCancel: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
  },
  webBtnCancelText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#DC2626',
  },
  // 4. Replacement (Indigo/Lavender)
  webBtnReplace: {
    backgroundColor: '#E0E7FF',
    borderColor: '#C7D2FE',
  },
  webBtnReplaceText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4338CA',
  },
  // 5. Return & Refund (Soft green)
  webBtnRefund: {
    backgroundColor: '#DCFCE7',
    borderColor: '#BBF7D0',
  },
  webBtnRefundText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#15803D',
  },
  // 6. Rate & Review Product (Amber cream)
  webBtnReview: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  webBtnReviewText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#B45309',
  },
  // Rate & Review (Reviewed: Mint Green)
  webBtnReviewed: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  webBtnReviewedText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#047857',
  },
  // 7. Buy it again (Reorder: Slate grey)
  webBtnReorder: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
  },
  webBtnReorderText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  // Multi-item review pills
  reviewItemsSelector: {
    marginBottom: 14,
  },
  reviewItemsScroll: {
    flexDirection: 'row',
    marginTop: 6,
  },
  reviewItemPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginRight: 8,
  },
  reviewItemPillActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#3B82F6',
  },
  pillImg: {
    width: 22,
    height: 22,
    borderRadius: 4,
  },
  pillName: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
    maxWidth: 130,
  },
  pillNameActive: {
    color: '#1D4ED8',
    fontWeight: '700',
  },
});
