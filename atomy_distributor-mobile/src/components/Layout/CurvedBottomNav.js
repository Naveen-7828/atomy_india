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
  const spinCcw = useRef(new Animated.Value(0)).current;
  const auraPulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const cwLoop = Animated.loop(
      Animated.timing(spinCw, {
        toValue: 1,
        duration: 8000,
        easing: Easing.linear,
        useNativeDriver: false,
      })
    );
    const ccwLoop = Animated.loop(
      Animated.timing(spinCcw, {
        toValue: 1,
        duration: 11000,
        easing: Easing.linear,
        useNativeDriver: false,
      })
    );
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(auraPulse, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(auraPulse, {
          toValue: 0,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
      ])
    );

    cwLoop.start();
    ccwLoop.start();
    pulseLoop.start();
    return () => {
      cwLoop.stop();
      ccwLoop.stop();
      pulseLoop.stop();
    };
  }, [spinCw, spinCcw, auraPulse]);

  const rotateCw = spinCw.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  const rotateCcw = spinCcw.interpolate({
    inputRange: [0, 1],
    outputRange: ['360deg', '0deg'],
  });
  const pulseScale = auraPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.94, 1.07],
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
                size={22}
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
            <Text style={[styles.tabLabel, activeTab === 'orders' && styles.tabLabelActive]} numberOfLines={1}>
              Orders
            </Text>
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
                size={22}
                color={activeTab === 'menu' ? COLORS.primary : '#334155'}
              />
            </View>
            <Text style={[styles.tabLabel, activeTab === 'menu' && styles.tabLabelActive]} numberOfLines={1}>
              Menu
            </Text>
          </TouchableOpacity>

          {/* Center Spacer for Raised Home Button */}
          <View style={styles.centerSpacer}>
            <Text style={[styles.centerLabel, isHome && styles.centerLabelActive]} numberOfLines={1}>
              Home
            </Text>
          </View>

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
                size={22}
                color={activeTab === 'finance' ? COLORS.primary : '#334155'}
              />
            </View>
            <Text style={[styles.tabLabel, activeTab === 'finance' && styles.tabLabelActive]} numberOfLines={1}>
              Finance
            </Text>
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
                size={22}
                color={activeTab === 'refer' ? COLORS.primary : '#334155'}
              />
            </View>
            <Text style={[styles.tabLabel, activeTab === 'refer' && styles.tabLabelActive]} numberOfLines={1}>
              Refer
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Wanda Scarlet Chaos Magic Aura around Home Icon */}
      <View pointerEvents="none" style={styles.chaosAuraHost}>
        {/* Scarlet Core Glow */}
        <Animated.View
          style={[
            styles.auraLayer,
            { transform: [{ scale: pulseScale }], opacity: pulseOpacity },
          ]}
        >
          <Svg width={74} height={74} viewBox="0 0 74 74">
            <Defs>
              <RadialGradient id="wandaGlow" cx="50%" cy="50%" r="50%">
                <Stop offset="45%" stopColor="#DC2626" stopOpacity="0.46" />
                <Stop offset="75%" stopColor="#F43F5E" stopOpacity="0.2" />
                <Stop offset="100%" stopColor="#FFE4E6" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle cx="37" cy="37" r="36" fill="url(#wandaGlow)" />
          </Svg>
        </Animated.View>

        {/* Swirling Chaos Energy Arcs (Clockwise) */}
        <Animated.View
          style={[
            styles.auraLayer,
            {
              opacity: pulseOpacity,
              transform: [{ rotate: rotateCw }],
            },
          ]}
        >
          <Svg width={74} height={74} viewBox="0 0 74 74">
            <Path
              d="M 14 23 Q 25 8, 43 10 M 61 24 Q 67 42, 54 57 M 45 64 Q 26 67, 13 51"
              stroke="#DC2626"
              strokeWidth="3.2"
              strokeOpacity="0.38"
              strokeLinecap="round"
              fill="none"
            />
            <Path
              d="M 14 23 Q 25 8, 43 10 M 61 24 Q 67 42, 54 57 M 45 64 Q 26 67, 13 51"
              stroke="#FB7185"
              strokeWidth="1.6"
              strokeLinecap="round"
              fill="none"
            />
            <Circle cx="44" cy="10" r="1.8" fill="#FECDD3" />
            <Circle cx="54" cy="57" r="1.8" fill="#FECDD3" />
            <Circle cx="13" cy="51" r="1.6" fill="#FECDD3" />
          </Svg>
        </Animated.View>

        {/* Inner Scarlet Magic Ribbons (Counter-Clockwise) */}
        <Animated.View
          style={[
            styles.auraLayer,
            {
              opacity: 0.85,
              transform: [{ rotate: rotateCcw }, { scale: pulseScale }],
            },
          ]}
        >
          <Svg width={74} height={74} viewBox="0 0 74 74">
            <Path
              d="M 22 13 Q 37 5, 53 15 M 64 34 Q 65 50, 50 61 M 24 61 Q 9 50, 11 33"
              stroke="#E11D48"
              strokeWidth="2.4"
              strokeOpacity="0.45"
              strokeLinecap="round"
              fill="none"
            />
            <Path
              d="M 22 13 Q 37 5, 53 15 M 64 34 Q 65 50, 50 61 M 24 61 Q 9 50, 11 33"
              stroke="#FFE4E6"
              strokeWidth="0.9"
              strokeLinecap="round"
              fill="none"
            />
            <Circle cx="53" cy="15" r="1.5" fill="#FDA4AF" />
            <Circle cx="11" cy="33" r="1.5" fill="#FDA4AF" />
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
    fontSize: 10.5,
    fontWeight: '600',
    color: '#475569',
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
    paddingBottom: 5,
    height: '100%',
  },
  centerLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#475569',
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
