import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';

function isStorePickupOrder(order) {
  if (!order) return false;
  return Boolean(
    order.fulfillmentType === 'STORE_PICKUP' ||
      order.shippingMethod === 'STORE_PICKUP' ||
      order.isPickup === true ||
      (order.pickupStatus && order.pickupStatus !== 'NONE') ||
      (typeof order.shippingAddress === 'string' &&
        order.shippingAddress.toLowerCase().includes('direct store pickup')) ||
      (order.hubName && !order.courier)
  );
}

function computeTargetStage(order) {
  if (!order) return 1;
  const isPickup = isStorePickupOrder(order);
  const orderStatus = String(order.orderStatus || '').toUpperCase().trim();
  const status = String(order.status || '').toUpperCase().trim();
  const pickupStatus = String(order.pickupStatus || '').toUpperCase().trim();
  const trackingStatus = String(order.tracking?.currentStatus || '').toUpperCase().trim();

  if (orderStatus.includes('CANCEL') || status.includes('CANCEL') || trackingStatus.includes('CANCEL')) {
    return 3;
  }

  if (isPickup) {
    if (
      orderStatus === 'DELIVERED' ||
      pickupStatus.includes('COLLECT') ||
      trackingStatus === 'DELIVERED' ||
      status === 'DELIVERED' ||
      status.includes('COLLECT')
    ) {
      return 4;
    }
    if (
      orderStatus.includes('READY') ||
      pickupStatus.includes('READY') ||
      trackingStatus.includes('READY') ||
      status.includes('READY')
    ) {
      return 3;
    }
    if (
      orderStatus === 'PROCESSING' ||
      orderStatus === 'PREPARING' ||
      trackingStatus === 'PROCESSING' ||
      trackingStatus === 'PREPARING' ||
      pickupStatus === 'PREPARING' ||
      pickupStatus === 'PACKING' ||
      status.includes('PREPAR') ||
      status.includes('PROCESS')
    ) {
      return 2;
    }
    return 1;
  }

  if (
    orderStatus === 'DELIVERED' ||
    trackingStatus === 'DELIVERED' ||
    status === 'DELIVERED' ||
    status === 'COLLECTED'
  ) {
    return 5;
  }
  if (
    orderStatus === 'OUT_FOR_DELIVERY' ||
    trackingStatus === 'OUT_FOR_DELIVERY' ||
    status.includes('OUT') ||
    status.includes('LOCAL')
  ) {
    return 4;
  }
  if (
    orderStatus === 'SHIPPED' ||
    orderStatus === 'IN_TRANSIT' ||
    trackingStatus === 'SHIPPED' ||
    trackingStatus === 'IN_TRANSIT' ||
    status.includes('TRANSIT') ||
    status.includes('SHIPPED') ||
    status.includes('DISPATCH')
  ) {
    return 3;
  }
  if (
    orderStatus === 'PROCESSING' ||
    orderStatus === 'PREPARING' ||
    trackingStatus === 'PROCESSING' ||
    trackingStatus === 'PREPARING' ||
    status.includes('PREPAR') ||
    status.includes('PROCESS')
  ) {
    return 2;
  }
  return 1;
}

const MOVER_ICONS = [
  { name: 'email-fast-outline', color: '#0284c7' },
  { name: 'package-variant-closed', color: '#d97706' },
  { name: 'truck-fast-outline', color: '#08267e' },
  { name: 'moped-outline', color: '#059669' },
];

export default function VerticalDeliveryStepper({ order }) {
  const isCancelled = Boolean(
    order &&
      (String(order.status || '').toUpperCase().includes('CANCEL') ||
        String(order.orderStatus || '').toUpperCase().includes('CANCEL') ||
        String(order.tracking?.currentStatus || '').toUpperCase().includes('CANCEL'))
  );

  const isPickup = isStorePickupOrder(order);
  const currentStep = computeTargetStage(order);
  const isCodPending =
    String(order?.paymentMethod || '').toUpperCase() === 'CASH_ON_DELIVERY' &&
    (currentStep < (isPickup ? 4 : 5) ||
      String(order?.paymentStatus || 'PENDING').toUpperCase() !== 'PAID');
  const stepOneSub = isCodPending ? 'COD — Pay at Delivery' : 'Payment Confirmed';

  const stages = isCancelled
    ? [
        { num: 1, label: 'Order Placed', sub: stepOneSub },
        { num: 2, label: 'Processing & Check', sub: 'Pre-Dispatch Window' },
        { num: 3, label: 'Order Cancelled', sub: '100% Refund Initiated', isTerminalCancelled: true },
      ]
    : isPickup
      ? [
          { num: 1, label: 'Order Placed', sub: stepOneSub },
          { num: 2, label: 'Preparing', sub: 'Hub Staff Packing' },
          { num: 3, label: 'Ready to Pick Up', sub: 'Available at Hub Counter' },
          { num: 4, label: 'Delivered', sub: 'Handed Over to Customer' },
        ]
      : [
          { num: 1, label: 'Order Placed', sub: stepOneSub },
          { num: 2, label: 'Preparing', sub: 'Warehouse Packed' },
          { num: 3, label: 'In Transit', sub: 'Blue Dart Dispatch' },
          { num: 4, label: 'Out for Delivery', sub: 'Local Hub Delivery' },
          { num: 5, label: 'Delivered', sub: 'Package Received' },
        ];

  const moveAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const moveLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(moveAnim, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(moveAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: false,
        }),
      ])
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.35,
          duration: 850,
          easing: Easing.out(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 850,
          easing: Easing.in(Easing.ease),
          useNativeDriver: false,
        }),
      ])
    );

    moveLoop.start();
    pulseLoop.start();
    return () => {
      moveLoop.stop();
      pulseLoop.stop();
    };
  }, [moveAnim, pulseAnim]);

  const moverTranslateY = moveAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 26],
  });
  const moverOpacity = moveAnim.interpolate({
    inputRange: [0, 0.15, 0.85, 1],
    outputRange: [0.35, 1, 1, 0.35],
  });
  const pulseOpacity = pulseAnim.interpolate({
    inputRange: [1, 1.35],
    outputRange: [0.55, 0],
  });

  return (
    <View style={[styles.wrapper, isCancelled && styles.wrapperCancelled]}>
      {/* Live Header */}
      <View style={styles.liveHeader}>
        <View style={styles.liveTitleRow}>
          <Animated.View
            style={[
              styles.liveDot,
              {
                backgroundColor: isCancelled ? COLORS.rose : isPickup ? COLORS.emerald : '#00A3E0',
                transform: [{ scale: pulseAnim }],
              },
            ]}
          />
          <Text style={styles.liveTitle}>
            {isCancelled
              ? 'ORDER CANCELLATION & TRANSIT'
              : isPickup
                ? 'DIRECT HUB SELF-PICKUP STATUS'
                : 'LIVE ORDER SHIPPING STATUS'}
          </Text>
        </View>
        <View style={[styles.carrierPill, isCancelled && styles.carrierCancelled, isPickup && styles.carrierPickup]}>
          <Text
            style={[
              styles.carrierText,
              isCancelled && { color: COLORS.rose },
              isPickup && { color: COLORS.emeraldDark },
            ]}
          >
            {isCancelled
              ? 'Transit Halted'
              : isPickup
                ? 'Direct Store Pickup'
                : order?.courier || order?.tracking?.courierPartner || 'Blue Dart Express'}
          </Text>
        </View>
      </View>

      {/* Vertical Animated Stepper */}
      <View style={styles.verticalList}>
        {stages.map((stage, idx) => {
          const isFinalStage = isCancelled
            ? stage.num === 3
            : isPickup
              ? stage.num === 4
              : stage.num === 5;
          const isDelivered = !isCancelled && (isPickup ? currentStep >= 4 : currentStep >= 5);
          const isCompleted =
            currentStep > stage.num ||
            (stage.num === 1 && currentStep >= 1) ||
            (isFinalStage && isDelivered);
          const isCurrent = currentStep === stage.num && !(isFinalStage && isDelivered);
          const isActiveTrack = currentStep === stage.num && !isFinalStage && !isCancelled;
          const isCompletedTrack = currentStep > stage.num;
          const mover = MOVER_ICONS[idx] || MOVER_ICONS[0];

          return (
            <View key={stage.num} style={styles.stageContainer}>
              {/* Left Rail: Circle + Vertical Dotted Connector */}
              <View style={styles.railColumn}>
                <View style={styles.circleHost}>
                  {isCurrent && (
                    <Animated.View
                      style={[
                        styles.glowRing,
                        {
                          borderColor: stage.isTerminalCancelled ? COLORS.rose : '#00A3E0',
                          transform: [{ scale: pulseAnim }],
                          opacity: pulseOpacity,
                        },
                      ]}
                    />
                  )}
                  <View
                    style={[
                      styles.circle,
                      isCurrent && !isCompleted && styles.circleCurrent,
                      isCompleted && styles.circleCompleted,
                      stage.isTerminalCancelled && (isCurrent || isCompleted) && styles.circleCancelled,
                    ]}
                  >
                    {stage.isTerminalCancelled && (isCurrent || isCompleted) ? (
                      <Ionicons name="close" size={16} color="#FFFFFF" />
                    ) : isCompleted ? (
                      <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                    ) : (
                      <Text style={[styles.stageNum, isCurrent && { color: '#0284c7' }]}>{stage.num}</Text>
                    )}
                  </View>
                </View>

                {idx < stages.length - 1 && (
                  <View style={styles.connectorWrap}>
                    {/* Vertical Dotted Line */}
                    {[0, 1, 2, 3, 4].map((dotIdx) => (
                      <View
                        key={dotIdx}
                        style={[
                          styles.vertDot,
                          (isCompletedTrack || isActiveTrack) && {
                            backgroundColor: isCompletedTrack ? COLORS.emerald : '#00A3E0',
                          },
                        ]}
                      />
                    ))}

                    {/* Animated Moving Icon gliding down the vertical line */}
                    {isActiveTrack && (
                      <Animated.View
                        style={[
                          styles.moverBadge,
                          {
                            transform: [{ translateY: moverTranslateY }],
                            opacity: moverOpacity,
                          },
                        ]}
                      >
                        <MaterialCommunityIcons name={mover.name} size={18} color={mover.color} />
                      </Animated.View>
                    )}
                  </View>
                )}
              </View>

              {/* Right Content: Title, Subtitle, Live Transit Pill */}
              <View style={[styles.textColumn, idx === stages.length - 1 && { paddingBottom: 2 }]}>
                <View style={styles.titleRow}>
                  <Text
                    style={[
                      styles.stageTitle,
                      (isCompleted || isCurrent) && { color: COLORS.textDark },
                      stage.isTerminalCancelled && (isCurrent || isCompleted) && { color: COLORS.rose },
                    ]}
                  >
                    {stage.label}
                  </Text>
                  {isCurrent && (
                    <View style={[styles.liveBadge, stage.isTerminalCancelled && styles.liveBadgeCancel]}>
                      <Text style={styles.liveBadgeText}>
                        {stage.isTerminalCancelled
                          ? 'CANCELLED'
                          : isFinalStage
                            ? 'DELIVERED'
                            : 'LIVE TRANSIT ⚡'}
                      </Text>
                    </View>
                  )}
                  {isFinalStage && isDelivered && !isCurrent && (
                    <View style={[styles.liveBadge, { backgroundColor: COLORS.emerald }]}>
                      <Text style={styles.liveBadgeText}>DELIVERED ✓</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.stageSub}>{stage.sub}</Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  wrapperCancelled: {
    borderColor: COLORS.roseBorder,
    backgroundColor: '#FFFBFB',
  },
  liveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 12,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  liveTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  liveTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textDark,
    letterSpacing: 0.4,
  },
  carrierPill: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 12,
  },
  carrierPickup: { backgroundColor: COLORS.emeraldBg },
  carrierCancelled: { backgroundColor: COLORS.roseBg },
  carrierText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0369A1',
  },
  verticalList: {
    paddingLeft: 2,
  },
  stageContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  railColumn: {
    width: 36,
    alignItems: 'center',
  },
  circleHost: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowRing: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2.5,
  },
  circle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.borderLight,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleCompleted: {
    backgroundColor: COLORS.emerald,
    borderColor: COLORS.emerald,
  },
  circleCurrent: {
    backgroundColor: '#E0F2FE',
    borderColor: '#00A3E0',
    borderWidth: 2,
  },
  circleCancelled: {
    backgroundColor: COLORS.rose,
    borderColor: COLORS.rose,
  },
  stageNum: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textMuted,
  },
  connectorWrap: {
    width: 28,
    height: 44,
    alignItems: 'center',
    justifyContent: 'space-evenly',
    position: 'relative',
  },
  vertDot: {
    width: 3,
    height: 4,
    borderRadius: 1.5,
    backgroundColor: COLORS.border,
  },
  moverBadge: {
    position: 'absolute',
    top: 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 3,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    shadowColor: '#0284c7',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  textColumn: {
    flex: 1,
    paddingLeft: 10,
    paddingTop: 3,
    paddingBottom: 22,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  stageTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.textMuted,
  },
  stageSub: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  liveBadge: {
    backgroundColor: '#00A3E0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  liveBadgeCancel: {
    backgroundColor: COLORS.rose,
  },
  liveBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
