import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Rect } from 'react-native-svg';

export default function BottomNavBar({
  activeTab = 'home',
  onTabPress,
  favoritesCount = 0,
  recentlyViewedCount = 0,
  isMember = false,
  membershipExpiryState = null, // 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED'
  isHomePage = false,
}) {
  const { width: screenWidth } = useWindowDimensions();
  const barWidth = Math.max(300, screenWidth - 20);
  const barHeight = 62;
  // 1. Order for Home Page (original featured home layout)
  const HOME_TABS = [
    {
      id: 'review_videos',
      label: "Review Vdo's",
      icon: 'play-circle-outline',
      activeIcon: 'play-circle',
    },
    {
      id: 'menu',
      label: 'Menu',
      icon: 'grid-outline',
      activeIcon: 'grid',
    },
    {
      id: 'home',
      label: 'Home',
      icon: 'home-outline',
      activeIcon: 'home',
    },
    {
      id: 'favorites',
      label: 'Favorites',
      icon: 'heart-outline',
      activeIcon: 'heart',
      badge: favoritesCount,
    },
    {
      id: 'profile',
      label: 'Profile',
      icon: 'person-outline',
      activeIcon: 'person',
    },
  ];

  // 2. Order for Other Pages: Home, Profile, Menu, Fav, Recently View (All Normal Buttons)
  const OTHER_PAGES_TABS = [
    {
      id: 'home',
      label: 'Home',
      icon: 'home-outline',
      activeIcon: 'home',
    },
    {
      id: 'profile',
      label: 'Profile',
      icon: 'person-outline',
      activeIcon: 'person',
    },
    {
      id: 'menu',
      label: 'Menu',
      icon: 'grid-outline',
      activeIcon: 'grid',
    },
    {
      id: 'favorites',
      label: 'Fav',
      icon: 'heart-outline',
      activeIcon: 'heart',
      badge: favoritesCount,
    },
    {
      id: 'review_videos',
      label: "Review Vdo's",
      icon: 'play-circle-outline',
      activeIcon: 'play-circle',
    },
  ];

  const TABS = isHomePage ? HOME_TABS : OTHER_PAGES_TABS;

  return (
    <View style={styles.floatingWrapper} pointerEvents="box-none">
      <View style={[styles.navContainer, { width: barWidth, minHeight: barHeight }]}>
        <View style={styles.tabsRow}>
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;

          // Featured Enlarged Home Button with Orange Circle Background ONLY on Home Page
          if (isHomePage && tab.id === 'home') {
            return (
              <TouchableOpacity
                key={tab.id}
                style={styles.homeTabItem}
                activeOpacity={0.85}
                onPress={() => onTabPress && onTabPress(tab.id)}
                accessibilityLabel="Home"
              >
                <View style={styles.orangeHomeCircle}>
                  <Ionicons
                    name={isActive ? tab.activeIcon : tab.icon}
                    size={28}
                    color="#FFFFFF"
                  />
                </View>
                <Text
                  style={[
                    styles.homeTabLabel,
                    isActive && styles.homeTabLabelActive,
                  ]}
                  numberOfLines={1}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          }

          // Normal button for all tabs (including Home when on other pages)
          return (
            <Pressable
              key={tab.id}
              style={[styles.tabItem, isActive && styles.tabItemActive]}
              onPress={() => onTabPress && onTabPress(tab.id)}
              accessibilityLabel={tab.label}
            >
              {({ pressed, hovered }) => {
                const isMenuColored = tab.id === 'menu' && (isActive || pressed || hovered);
                const isThemeBlueColored = (tab.id === 'profile' || tab.id === 'recent') && (isActive || pressed || hovered);
                const iconColor = isThemeBlueColored
                  ? '#08267E'
                  : isActive
                  ? tab.id === 'favorites'
                    ? '#EF4444'
                    : '#000000'
                  : '#0F172A';
                return (
                  <>
                    <View style={styles.iconContainer}>
                      {isMenuColored ? (
                        <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
                          <Rect x="3" y="3" width="8" height="8" rx="2" fill="#08267E" />
                          <Rect x="13" y="3" width="8" height="8" rx="2" fill="#F5B400" />
                          <Rect x="3" y="13" width="8" height="8" rx="2" fill="#F5B400" />
                          <Rect x="13" y="13" width="8" height="8" rx="2" fill="#08267E" />
                        </Svg>
                      ) : (
                        <Ionicons
                          name={isActive || isThemeBlueColored ? tab.activeIcon : tab.icon}
                          size={24}
                          color={iconColor}
                        />
                      )}
                      {tab.badge > 0 && (
                        <View style={styles.badgePill}>
                          <Text style={styles.badgeText}>
                            {tab.badge > 99 ? '99+' : tab.badge}
                          </Text>
                        </View>
                      )}
                      {tab.id === 'profile' && isMember && (
                        <View
                          style={[
                            styles.profileMemberBadge,
                            membershipExpiryState === 'EXPIRING_SOON' && styles.profileMemberBadgeWarning,
                            membershipExpiryState === 'EXPIRED' && styles.profileMemberBadgeExpired,
                          ]}
                        >
                          <Ionicons
                            name={
                              membershipExpiryState === 'EXPIRED'
                                ? 'alert'
                                : membershipExpiryState === 'EXPIRING_SOON'
                                ? 'time'
                                : 'star'
                            }
                            size={8.5}
                            color="#FFFFFF"
                          />
                        </View>
                      )}
                    </View>
                    <Text
                      style={[
                        styles.tabLabel,
                        isActive && styles.tabLabelActive,
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.85}
                    >
                      {tab.label}
                    </Text>
                    {isActive && <View style={styles.activeDot} />}
                  </>
                );
              }}
            </Pressable>
          );
        })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  floatingWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: Platform.OS === 'ios' ? 14 : 8,
    paddingTop: 18,
    backgroundColor: 'transparent',
  },
  navContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingVertical: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 10,
    justifyContent: 'center',
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 6,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    paddingVertical: 4,
    paddingHorizontal: 4,
    borderRadius: 18,
  },
  tabItemActive: {
    backgroundColor: '#E2E8F0',
  },
  iconContainer: {
    position: 'relative',
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgePill: {
    position: 'absolute',
    top: -4,
    right: -10,
    backgroundColor: '#0F172A', // Sleek bright black badge pill
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0F172A', // Bright black for all buttons
    marginTop: 2,
    letterSpacing: -0.2,
  },
  tabLabelActive: {
    color: '#000000', // Jet black for active button
    fontWeight: '900',
  },
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#08267E', // Cyan indicator dot below active button
    marginTop: 2,
  },

  // Enlarged Orange Circle Home Button Styles
  homeTabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1.15,
    marginTop: -18,
  },
  orangeHomeCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FF6B00', // Vibrant energetic orange
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3.5,
    borderColor: '#FFFFFF', // Crisp white boundary ring
    shadowColor: '#FF6B00',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.38,
    shadowRadius: 6,
    elevation: 8,
  },
  homeTabLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0F172A', // Bright black
    marginTop: 2,
    letterSpacing: -0.2,
  },
  homeTabLabelActive: {
    color: '#FF6B00', // Vibrant orange accent when active
    fontWeight: '900',
  },
  profileMemberBadge: {
    position: 'absolute',
    top: -4,
    right: -6,
    backgroundColor: '#F59E0B', // Golden amber
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    elevation: 3,
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
  },
  profileMemberBadgeWarning: {
    backgroundColor: '#EA580C', // Orange warning
    shadowColor: '#EA580C',
  },
  profileMemberBadgeExpired: {
    backgroundColor: '#DC2626', // Red alert
    shadowColor: '#DC2626',
  },
});
