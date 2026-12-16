import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
  Animated,
  Easing,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { COLORS } from '../../constants/theme';

export default function CurvedBottomNav({
  activeTab = 'home',
  pendingOrdersCount = 0,
  onTabPress,
}) {
  const { width: screenWidth } = useWindowDimensions();
  const barWidth = Math.max(300, screenWidth - 20);
  const center = barWidth / 2;
  const barHeight = 60;
  const r = 26;

  // Smooth curved top notch + rounded pill border radius on both left & right sides
  const notchHalf = 42;
  const curveDepth = 30;
  const pathD = [
    `M 1 ${r}`,
    `Q 1 1 ${r} 1`,
    `L ${center - notchHalf - 14} 1`,
    `C ${center - notchHalf} 1, ${center - 28} ${curveDepth}, ${center} ${curveDepth}`,
    `C ${center + 28} ${curveDepth}, ${center + notchHalf} 1, ${center + notchHalf + 14} 1`,
    `L ${barWidth - r} 1`,
    `Q ${barWidth - 1} 1 ${barWidth - 1} ${r}`,
    `L ${barWidth - 1} ${barHeight - r}`,
    `Q ${barWidth - 1} ${barHeight - 1} ${barWidth - r} ${barHeight - 1}`,
    `L ${r} ${barHeight - 1}`,
    `Q 1 ${barHeight - 1} 1 ${barHeight - r}`,
    `Z`,
  ].join(' ');

  const isHome = activeTab === 'home';

  const spinCw = useRef(new Animated.Value(0)).current;
  const boltBurstA = useRef(new Animated.Value(0)).current;
  const boltBurstB = useRef(new Animated.Value(0)).current;
  const auraPulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const cwLoop = Animated.loop(
      Animated.timing(spinCw, {
        toValue: 1,
        duration: 7000,
        easing: Easing.linear,
        useNativeDriver: false,
      })
    );
    const flashALoop = Animated.loop(
      Animated.sequence([
        Animated.timing(boltBurstA, { toValue: 1, duration: 110, easing: Easing.out(Easing.quad), useNativeDriver: false }),
        Animated.timing(boltBurstA, { toValue: 0.25, duration: 90, useNativeDriver: false }),
        Animated.timing(boltBurstA, { toValue: 0.95, duration: 80, useNativeDriver: false }),
        Animated.timing(boltBurstA, { toValue: 0, duration: 420, useNativeDriver: false }),
        Animated.delay(350),
      ])
    );
    const flashBLoop = Animated.loop(
      Animated.sequence([
        Animated.delay(480),
        Animated.timing(boltBurstB, { toValue: 1, duration: 100, easing: Easing.out(Easing.quad), useNativeDriver: false }),
        Animated.timing(boltBurstB, { toValue: 0.3, duration: 85, useNativeDriver: false }),
        Animated.timing(boltBurstB, { toValue: 0.9, duration: 75, useNativeDriver: false }),
        Animated.timing(boltBurstB, { toValue: 0, duration: 380, useNativeDriver: false }),
      ])
    );
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(auraPulse, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(auraPulse, {
          toValue: 0,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
      ])
    );

    cwLoop.start();
    flashALoop.start();
    flashBLoop.start();
    pulseLoop.start();
    return () => {
      cwLoop.stop();
      flashALoop.stop();
      flashBLoop.stop();
      pulseLoop.stop();
    };
  }, [spinCw, boltBurstA, boltBurstB, auraPulse]);

  const rotateCw = spinCw.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  const scaleOutA = boltBurstA.interpolate({
    inputRange: [0, 1],
    outputRange: [0.84, 1.08],
  });
  const scaleOutB = boltBurstB.interpolate({
    inputRange: [0, 1],
    outputRange: [0.84, 1.08],
  });
  const pulseScale = auraPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.95, 1.06],
  });
  const pulseOpacity = auraPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 0.95],
  });

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      {/* Curved SVG Bar Background */}
      <View style={[styles.svgContainer, { width: barWidth, height: barHeight }]}>
        <Svg width={barWidth} height={barHeight} style={StyleSheet.absoluteFill}>
          <Path
            d={pathD}
            fill="#FFFFFF"
            stroke="#CBD5E1"
            strokeWidth={1.5}
          />
        </Svg>

        <View style={styles.tabsRow}>
          {/* Tab 1: Orders */}
          <TouchableOpacity
            style={styles.tabItem}
            onPress={() => onTabPress && onTabPress('orders')}
            activeOpacity={0.75}
            accessibilityLabel="Orders"
          >
            <View style={styles.iconBox}>
              <Ionicons
                name="receipt"
                size={25}
                color={activeTab === 'orders' ? COLORS.primary : '#334155'}
              />
              {pendingOrdersCount > 0 && (
                <View style={styles.miniBadge}>
                  <Text style={styles.miniBadgeText}>
                    {pendingOrdersCount > 9 ? '9+' : pendingOrdersCount}
                  </Text>
                </View>
              )}
            </View>
          </TouchableOpacity>

          {/* Tab 2: Menu */}
          <TouchableOpacity
            style={styles.tabItem}
            onPress={() => onTabPress && onTabPress('menu')}
            activeOpacity={0.75}
            accessibilityLabel="Menu"
          >
            <View style={styles.iconBox}>
              <Ionicons
                name="grid"
                size={25}
                color={activeTab === 'menu' ? COLORS.primary : '#334155'}
              />
            </View>
          </TouchableOpacity>

          {/* Center Spacer for Raised Home Button */}
          <View style={styles.centerSpacer} />

          {/* Tab 4: Finance */}
          <TouchableOpacity
            style={styles.tabItem}
            onPress={() => onTabPress && onTabPress('finance')}
            activeOpacity={0.75}
            accessibilityLabel="Finance"
          >
            <View style={styles.iconBox}>
              <Ionicons
                name="wallet"
                size={25}
                color={activeTab === 'finance' ? COLORS.primary : '#334155'}
              />
            </View>
          </TouchableOpacity>

          {/* Tab 5: Refer & Network */}
          <TouchableOpacity
            style={styles.tabItem}
            onPress={() => onTabPress && onTabPress('refer')}
            activeOpacity={0.75}
            accessibilityLabel="Refer & Network"
          >
            <View style={styles.iconBox}>
              <Ionicons
                name="git-branch"
                size={25}
                color={activeTab === 'refer' ? COLORS.primary : '#334155'}
              />
            </View>
          </TouchableOpacity>
        </View>
      </View>

      {/* Thor Yellow Lightning Shooting Outward from Home Icon */}
      <View pointerEvents="none" style={styles.chaosAuraHost}>
        {/* Electric Golden Core Glow */}
        <Animated.View
          style={[
            styles.auraLayer,
            { transform: [{ scale: pulseScale }], opacity: pulseOpacity },
          ]}
        >
          <Svg width={74} height={74} viewBox="0 0 74 74">
            <Defs>
              <RadialGradient id="thorGlow" cx="50%" cy="50%" r="50%">
                <Stop offset="45%" stopColor="#FACC15" stopOpacity="0.45" />
                <Stop offset="76%" stopColor="#FDE047" stopOpacity="0.18" />
                <Stop offset="100%" stopColor="#FEFCE8" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle cx="37" cy="37" r="36" fill="url(#thorGlow)" />
          </Svg>
        </Animated.View>

        {/* Burst Layer A: Short Compact Forked Lightning Bolts */}
        <Animated.View
          style={[
            styles.auraLayer,
            {
              opacity: boltBurstA,
              transform: [{ rotate: rotateCw }, { scale: scaleOutA }],
            },
          ]}
        >
          <Svg width={74} height={74} viewBox="0 0 74 74">
            <Path
              d="M 37 14 L 35 9 L 39 6 L 37 2 M 60 28 L 65 25 L 64 21 L 70 18 M 54 53 L 59 57 L 57 61 L 62 65 M 17 45 L 12 48 L 13 52 L 7 55 M 20 22 L 15 18 L 17 14 L 12 10"
              stroke="#FACC15"
              strokeWidth="3.6"
              strokeOpacity="0.48"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <Path
              d="M 37 14 L 35 9 L 39 6 L 37 2 M 60 28 L 65 25 L 64 21 L 70 18 M 54 53 L 59 57 L 57 61 L 62 65 M 17 45 L 12 48 L 13 52 L 7 55 M 20 22 L 15 18 L 17 14 L 12 10"
              stroke="#FDE047"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <Path
              d="M 37 14 L 35 9 L 39 6 L 37 2 M 60 28 L 65 25 L 64 21 L 70 18 M 54 53 L 59 57 L 57 61 L 62 65 M 17 45 L 12 48 L 13 52 L 7 55 M 20 22 L 15 18 L 17 14 L 12 10"
              stroke="#FEFCE8"
              strokeWidth="0.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </Svg>
        </Animated.View>

        {/* Burst Layer B: Short Alternating Secondary Bolts */}
        <Animated.View
          style={[
            styles.auraLayer,
            {
              opacity: boltBurstB,
              transform: [{ scale: scaleOutB }],
            },
          ]}
        >
          <Svg width={74} height={74} viewBox="0 0 74 74">
            <Path
              d="M 52 17 L 57 12 L 55 9 L 61 5 M 61 38 L 67 37 L 69 41 L 73 39 M 37 60 L 39 65 L 35 68 L 37 72 M 13 36 L 7 37 L 5 33 L 1 35 M 24 57 L 20 62 L 23 66 L 19 70"
              stroke="#FACC15"
              strokeWidth="3.4"
              strokeOpacity="0.44"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <Path
              d="M 52 17 L 57 12 L 55 9 L 61 5 M 61 38 L 67 37 L 69 41 L 73 39 M 37 60 L 39 65 L 35 68 L 37 72 M 13 36 L 7 37 L 5 33 L 1 35 M 24 57 L 20 62 L 23 66 L 19 70"
              stroke="#FEF08A"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <Path
              d="M 52 17 L 57 12 L 55 9 L 61 5 M 61 38 L 67 37 L 69 41 L 73 39 M 37 60 L 39 65 L 35 68 L 37 72 M 13 36 L 7 37 L 5 33 L 1 35"
              stroke="#FFFFFF"
              strokeWidth="0.85"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </Svg>
        </Animated.View>
      </View>

      {/* Centered Raised Circular Home Button */}
      <TouchableOpacity
        style={[
          styles.centerHomeFab,
          isHome ? styles.centerHomeFabActive : styles.centerHomeFabInactive,
        ]}
        onPress={() => onTabPress && onTabPress('home')}
        activeOpacity={0.85}
        accessibilityLabel="Go to Hub Home"
      >
        <Ionicons name="home" size={28} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'flex-end',
    backgroundColor: 'transparent',
    paddingBottom: 8,
  },
  svgContainer: {
    borderRadius: 26,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 10,
  },
  tabsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 6,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBox: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniBadge: {
    position: 'absolute',
    top: -4,
    right: -8,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  miniBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginTop: 2,
  },
  tabLabelActive: {
    color: COLORS.primary,
    fontWeight: '800',
  },
  centerSpacer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 2,
    height: '100%',
  },
  centerLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  centerLabelActive: {
    color: '#D97706',
    fontWeight: '800',
  },
  chaosAuraHost: {
    position: 'absolute',
    top: -22,
    alignSelf: 'center',
    width: 74,
    height: 74,
    alignItems: 'center',
    justifyContent: 'center',
  },
  auraLayer: {
    position: 'absolute',
    width: 74,
    height: 74,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerHomeFab: {
    position: 'absolute',
    top: -12,
    alignSelf: 'center',
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3.5,
    borderColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 12,
  },
  centerHomeFabActive: {
    backgroundColor: '#F59E0B',
  },
  centerHomeFabInactive: {
    backgroundColor: COLORS.primary,
  },
});
