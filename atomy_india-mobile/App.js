import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  ScrollView,
  Alert,
  Text,
  TextInput,
  TouchableOpacity,
  BackHandler,
  PanResponder,
  Linking,
  Animated,
  Platform,
  Easing,
  LogBox,
} from 'react-native';

// Ignore informational Expo Go push notifications notice
LogBox.ignoreLogs([
  '[expo-notifications] Push notifications',
  'Push notifications (remote notifications) are unavailable in Expo Go',
  "Cannot find native module 'ExpoTopicSubscriptionModule'",
  'ExpoTopicSubscriptionModule',
]);

// Cap extreme OS accessibility font scaling so cards & headers fit cleanly on all mobile screen sizes
if (Text.defaultProps == null) Text.defaultProps = {};
Text.defaultProps.maxFontSizeMultiplier = 1.15;
if (TextInput.defaultProps == null) TextInput.defaultProps = {};
TextInput.defaultProps.maxFontSizeMultiplier = 1.15;

import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from './src/constants/theme';
import Header from './src/components/Header/Header';
import HeroBannerCarousel from './src/components/Banner/HeroBannerCarousel';

const SHOW_HERO_CAROUSEL = true;
const SHOW_LANDING_SECTIONS_BELOW_CATEGORIES = false;
import CategoryBar from './src/components/Categories/CategoryBar';
import BestProductsSection from './src/components/LandingSections/BestProductsSection';
import HairBodySection from './src/components/LandingSections/HairBodySection';
import BrandShowcaseSection from './src/components/LandingSections/BrandShowcaseSection';
import PromoBannerStrip from './src/components/LandingSections/PromoBannerStrip';
import FoodEssentialSection from './src/components/LandingSections/FoodEssentialSection';
import MoreProductsSection from './src/components/LandingSections/MoreProductsSection';
import GsgsSection from './src/components/LandingSections/GsgsSection';
import NoticeTicker from './src/components/LandingSections/NoticeTicker';
import AtomyFooter from './src/components/Navigation/AtomyFooter';
import LandingProductCard from './src/components/Products/LandingProductCard';
import BottomNavBar from './src/components/Navigation/BottomNavBar';
import CategoryDrawerModal from './src/components/Menu/CategoryDrawerModal';
import MembershipModal from './src/components/Menu/MembershipModal';
import CartPage from './src/components/Cart/CartPage';
import CategoryPage from './src/components/Categories/CategoryPage';
import PaymentSummaryPage from './src/components/OrderSheet/PaymentSummaryPage';
import ProductDetailPage from './src/components/ProductDetail/ProductDetailPage';
import FavoritesPage from './src/components/Favorites/FavoritesPage';
import ProfilePage from './src/components/Profile/ProfilePage';
import MembershipPage from './src/components/Membership/MembershipPage';
import MembershipExpiryBanner, { getMembershipExpiryInfo } from './src/components/Membership/MembershipExpiryBanner';
import AboutUsPage from './src/components/AboutUs/AboutUsPage';
import CustomerSupportPage from './src/components/AboutUs/CustomerSupportPage';
import FindCentrePage from './src/components/FindCentre/FindCentrePage';
import FaqPage from './src/components/Faq/FaqPage';
import NoticePage from './src/components/Notice/NoticePage';
import OrderDeliveryPage from './src/components/Orders/OrderDeliveryPage';
import QuickOrderPage from './src/components/QuickOrder/QuickOrderPage';
import CompensationPlanPage from './src/components/Compensation/CompensationPlanPage';
import GuidePage from './src/components/Guide/GuidePage';
import SeminarsPage from './src/components/Seminars/SeminarsPage';
import AtomyHubPage from './src/components/AtomyHub/AtomyHubPage';
import FloatingAdModal from './src/components/Promotions/FloatingAdModal';
import SignInPage from './src/components/Auth/SignInPage';
import SearchPage from './src/components/Search/SearchPage';
import RecentlyViewedModal from './src/components/RecentlyViewed/RecentlyViewedModal';
import ReviewVideosPage from './src/components/Reviews/ReviewVideosPage';
import {
  registerForPushNotificationsAsync,
  setupNotificationListeners,
  scheduleLocalNotificationAsync,
} from './src/services/pushNotificationService';
import { addNotification } from './src/services/notificationService';
import { OFFICIAL_DISTRIBUTOR_PRICES } from './src/data/officialDistributorPrices';
import { resolveProductPricing } from './src/services/pricingService';
import { prefetchProductImages } from './src/utils/imageUtils';
import {
  createOrderApi,
  fetchOrderHistoryApi,
  joinMembershipApi,
  fetchLiveProducts,
  fetchMembershipStatusApi,
  fetchFloatingAdConfigApi,
  fetchCustomerProfileApi,
  updateCustomerProfileApi,
} from './src/services/api';
import { notifyStatsUpdated } from './src/services/productStatsService';
import { syncCatalogFromBackend, onCatalogUpdate, setCustomerDeliveryPincode } from './src/services/catalogSyncService';
import { subscribeLiveSync } from './src/services/liveSyncService';
import storageService, {
  initStorage,
  saveUserSession,
  getUserSession,
  clearUserSession,
  saveMembershipStatus,
  saveMembershipData,
} from './src/services/storageService';
import {
  ALL_PRODUCTS,
  HERO_SLIDES,
  ABSOLUTE_SKINCARE_BANNER,
  ABSOLUTE_SKINCARE_PRODUCTS,
  USER_GUIDE_BANNER,
  RESOURCE_MATERIAL_BANNER,
  HEALTH_ESSENTIAL_BANNER,
  HEALTH_ESSENTIAL_PRODUCTS,
} from './src/data/mockData';

// Guest User template (empty/logged-out state)
const GUEST_USER = {
  name: 'Guest User',
  email: '',
  phone: '',
  gender: '',
  dob: '',
  memberId: '',
  address: '',
};

// Persistent session loaders (ensures logout persists across refreshes)
const loadInitialUser = () => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const isLoggedOut = window.localStorage.getItem('atomy_user_logged_out');
      if (isLoggedOut === 'true') {
        return GUEST_USER;
      }
      const savedUser = window.localStorage.getItem('atomy_user_session');
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        if (parsed && parsed.name && parsed.name !== 'Guest User') {
          return parsed;
        }
      }
    }
  } catch (e) { }
  return GUEST_USER;
};

const loadInitialIsMember = () => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const isLoggedOut = window.localStorage.getItem('atomy_user_logged_out');
      if (isLoggedOut === 'true') {
        return false;
      }
      const savedUser = window.localStorage.getItem('atomy_user_session');
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        if (parsed && typeof parsed.isMember === 'boolean') {
          return parsed.isMember;
        }
      }
      return false;
    }
  } catch (e) { }
  return false;
};

const loadInitialRecentlyViewed = () => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      // Clear legacy hardcoded demo data once if present
      const demoCleared = window.localStorage.getItem('atomy_mobile_rv_demo_cleared');
      if (!demoCleared) {
        window.localStorage.setItem('atomy_mobile_rv_demo_cleared', 'true');
        window.localStorage.removeItem('atomy_mobile_recently_viewed');
        return [];
      }
      const saved = window.localStorage.getItem('atomy_mobile_recently_viewed');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    }
  } catch (e) { }
  return [];
};

const persistMembershipData = (data) => {
  try {
    if (typeof saveMembershipData === 'function') {
      return saveMembershipData(data);
    }
    if (typeof storageService?.saveMembershipData === 'function') {
      return storageService.saveMembershipData(data);
    }
    if (typeof storageService?.default?.saveMembershipData === 'function') {
      return storageService.default.saveMembershipData(data);
    }
  } catch (err) {
    console.warn('[Storage] persistMembershipData error:', err);
  }
};

const persistMembershipStatus = (status) => {
  try {
    if (typeof saveMembershipStatus === 'function') {
      return saveMembershipStatus(status);
    }
    if (typeof storageService?.saveMembershipStatus === 'function') {
      return storageService.saveMembershipStatus(status);
    }
    if (typeof storageService?.default?.saveMembershipStatus === 'function') {
      return storageService.default.saveMembershipStatus(status);
    }
  } catch (err) {
    console.warn('[Storage] persistMembershipStatus error:', err);
  }
};

export default function App() {
  const [currentScreen, setCurrentScreen] = useState('home'); // 'home' | 'cart' | 'payment_summary' | 'product_detail'
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedProductTab, setSelectedProductTab] = useState('details');
  const [checkoutItems, setCheckoutItems] = useState([]);
  const [activeBottomTab, setActiveBottomTab] = useState('home');
  const [activeSubTab, setActiveSubTab] = useState('home');
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [isMember, setIsMember] = useState(loadInitialIsMember);
  const [membershipData, setMembershipData] = useState(null);
  const membershipExpiryInfo = useMemo(() => getMembershipExpiryInfo(membershipData), [membershipData]);
  const [isMembershipModalOpen, setIsMembershipModalOpen] = useState(false);
  const [cart, setCart] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [recentlyViewed, setRecentlyViewed] = useState(loadInitialRecentlyViewed);
  const [isRecentlyViewedModalOpen, setIsRecentlyViewedModalOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState(loadInitialUser);
  const [authNotice, setAuthNotice] = useState(null);
  const [authInitialMode, setAuthInitialMode] = useState('signin');
  const [placedOrders, setPlacedOrders] = useState([]);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimeoutRef = useRef(null);
  const [pendingOrderAction, setPendingOrderAction] = useState(null);
  const [catalogVersion, setCatalogVersion] = useState(0);

  // Recently Viewed product recorder & storage persistence
  useEffect(() => {
    prefetchProductImages(ALL_PRODUCTS);
  }, []);

  const recordRecentlyViewed = (product) => {
    if (!product || !product.id) return;
    setRecentlyViewed((prev) => {
      const filtered = prev.filter((item) => item.id !== product.id);
      const nextList = [product, ...filtered].slice(0, 20);
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem('atomy_mobile_recently_viewed', JSON.stringify(nextList));
        }
      } catch (e) { }
      return nextList;
    });
  };

  const handleClearRecentlyViewed = () => {
    setRecentlyViewed([]);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem('atomy_mobile_recently_viewed');
      }
    } catch (e) { }
    showToast('Cleared recently viewed products');
  };

  const handleRemoveRecentlyViewedItem = (productId) => {
    setRecentlyViewed((prev) => {
      const nextList = prev.filter((item) => item.id !== productId);
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem('atomy_mobile_recently_viewed', JSON.stringify(nextList));
        }
      } catch (e) { }
      return nextList;
    });
  };

  // User Logged In status checker
  const isUserLoggedIn = Boolean(
    currentUser &&
    currentUser.email &&
    currentUser.email.trim() !== '' &&
    currentUser.name !== 'Guest User'
  );

  // Hide bottom navigation bar while scrolling down on the Home page, show on scroll up
  const bottomBarAnim = useRef(new Animated.Value(0)).current; // 0: visible, 1: hidden
  const isBottomBarVisibleRef = useRef(true);
  const lastScrollY = useRef(0);
  const moreProductsScrollListenerRef = useRef(null);
  const scrollStopTimerRef = useRef(null);

  const showBottomBarImmediate = () => {
    if (scrollStopTimerRef.current) {
      clearTimeout(scrollStopTimerRef.current);
      scrollStopTimerRef.current = null;
    }
    if (!isBottomBarVisibleRef.current) {
      isBottomBarVisibleRef.current = true;
      bottomBarAnim.stopAnimation();
      Animated.timing(bottomBarAnim, {
        toValue: 0, // visible
        duration: 160,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
        useNativeDriver: false,
      }).start();
    }
  };

  const handleHomeScroll = (event) => {
    const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
    const currentY = contentOffset.y;
    const diff = currentY - lastScrollY.current;
    const isNearBottom =
      contentSize?.height > 0 &&
      layoutMeasurement?.height > 0 &&
      currentY + layoutMeasurement.height >= contentSize.height - 60;

    if (scrollStopTimerRef.current) {
      clearTimeout(scrollStopTimerRef.current);
    }

    // Reached end of page, scrolling up, or near top: show bottom menu bar
    if (isNearBottom || diff < -5 || currentY <= 15) {
      showBottomBarImmediate();
    }
    // Scrolling down (not at end of page): hide bottom bar smoothly
    else if (!isNearBottom && diff > 6 && currentY > 30) {
      if (isBottomBarVisibleRef.current) {
        isBottomBarVisibleRef.current = false;
        bottomBarAnim.stopAnimation();
        Animated.timing(bottomBarAnim, {
          toValue: 1, // hidden
          duration: 320,
          easing: Easing.bezier(0.25, 0.1, 0.25, 1),
          useNativeDriver: false,
        }).start();
      }
    }

    // If user stops scrolling anywhere in the middle, bring the bar back immediately
    scrollStopTimerRef.current = setTimeout(() => {
      showBottomBarImmediate();
    }, 120);

    lastScrollY.current = currentY;
    moreProductsScrollListenerRef.current?.(currentY, layoutMeasurement?.height || 0);
  };

  // Reset bottom bar visibility when switching screens or tabs
  useEffect(() => {
    if (scrollStopTimerRef.current) {
      clearTimeout(scrollStopTimerRef.current);
      scrollStopTimerRef.current = null;
    }
    isBottomBarVisibleRef.current = true;
    bottomBarAnim.setValue(0);
    lastScrollY.current = 0;
  }, [currentScreen, activeBottomTab]);

  // Handle incoming deep links (e.g. from transactional emails: atomyindia://orders?orderId=...)
  useEffect(() => {
    const handleDeepLink = (event) => {
      const url = event?.url;
      if (!url) return;
      if (url.includes('orders') || url.includes('order_delivery') || url.includes('tracking')) {
        setCurrentScreen('order_delivery');
        setActiveBottomTab('orders');
      }
    };

    Linking.getInitialURL().then((url) => {
      if (url) handleDeepLink({ url });
    }).catch(() => { });

    const sub = Linking.addEventListener('url', handleDeepLink);
    return () => {
      if (sub && sub.remove) sub.remove();
    };
  }, []);

  // Floating Landing Ad states & session suppression
  const [isAdOpen, setIsAdOpen] = useState(false);
  const [isAdCancelledThisSession, setIsAdCancelledThisSession] = useState(false);
  const [adConfig, setAdConfig] = useState(null);

  const STORAGE_KEY_AD_DO_NOT_SHOW = 'atomy_mobile_ad_do_not_show_today';

  const isAdSuppressedForToday = () => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const today = new Date().toISOString().split('T')[0];
        const saved = window.localStorage.getItem(STORAGE_KEY_AD_DO_NOT_SHOW);
        return saved === today;
      }
    } catch (e) { }
    return false;
  };

  const setAdSuppressedForToday = () => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const today = new Date().toISOString().split('T')[0];
        window.localStorage.setItem(STORAGE_KEY_AD_DO_NOT_SHOW, today);
      }
    } catch (e) { }
  };

  // Once cancelled, it doesn't show up again until they remain in the app
  const handleCloseAd = (doNotShowToday) => {
    setIsAdOpen(false);
    setIsAdCancelledThisSession(true);
    if (doNotShowToday) {
      setAdSuppressedForToday();
    }
  };

  // Fetch live ad directly from MySQL backend/admin and open on landing
  useEffect(() => {
    let timer;
    async function initFloatingAd() {
      try {
        const remote = await fetchFloatingAdConfigApi();
        if (remote) {
          setAdConfig(remote);
        }
        if (remote?.isActive !== false && !isAdCancelledThisSession && !isAdSuppressedForToday()) {
          timer = setTimeout(() => {
            setIsAdOpen(true);
          }, 350);
        }
      } catch (err) {
        if (!isAdCancelledThisSession && !isAdSuppressedForToday()) {
          timer = setTimeout(() => {
            setIsAdOpen(true);
          }, 350);
        }
      }
    }
    initFloatingAd();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, []);

  // 0. Restore persisted session & user state across app restarts (Ensures user stays logged in until explicit logout)
  useEffect(() => {
    async function restoreSession() {
      try {
        const cached = await storageService.initStorage();
        if (cached?.userSession && cached.userSession.name && cached.userSession.name !== 'Guest User') {
          setCurrentUser(cached.userSession);
        }
        if (typeof cached?.isMember === 'boolean') {
          setIsMember(cached.isMember);
        }
        if (cached?.isMember && cached?.membershipData) {
          setMembershipData(cached.membershipData);
        } else {
          setMembershipData(null);
        }
        if (Array.isArray(cached?.recentlyViewed) && cached.recentlyViewed.length > 0) {
          setRecentlyViewed(cached.recentlyViewed);
        }
        if (Array.isArray(cached?.cart) && cached.cart.length > 0) {
          setCart(cached.cart);
        }
        if (Array.isArray(cached?.favorites) && cached.favorites.length > 0) {
          setFavorites(cached.favorites);
        }
        if (Array.isArray(cached?.placedOrders) && cached.placedOrders.length > 0) {
          setPlacedOrders(cached.placedOrders);
        }

        // Live verify membership expiry from server
        if (cached?.userSession?.email) {
          fetchMembershipStatusApi(cached.userSession.email).then((mem) => {
            if (mem) {
              if (typeof mem.isMember === 'boolean') {
                const active = Boolean(mem.isMember);
                setIsMember(active);
                persistMembershipStatus(active);
                if (active && mem.membership) {
                  setMembershipData(mem.membership);
                  persistMembershipData(mem.membership);
                } else {
                  setMembershipData(null);
                  persistMembershipData(null);
                }
              }
            }
          }).catch(() => { });
        }
      } catch (err) {
        console.warn('[App] Session restoration error:', err);
      }
    }
    restoreSession();
  }, []);

  // Register Push Notifications (FCM) & Attach Foreground / Tap Listeners
  useEffect(() => {
    let removeListeners = null;

    async function initPush() {
      try {
        const token = await registerForPushNotificationsAsync();
        if (token) {
          console.log('[App] Push token registered successfully:', token);
        }
      } catch (e) {
        console.log('[App] Push registration skipped or unsupported:', e?.message);
      }
    }

    initPush();

    removeListeners = setupNotificationListeners(
      (notification) => {
        const title = notification?.request?.content?.title || 'Atomy India';
        const body = notification?.request?.content?.body || '';
        showToast({
          title,
          message: body,
          type: 'info',
          duration: 4500,
        });
      },
      (response) => {
        console.log('[App] Notification clicked by user:', response);
      }
    );

    return () => {
      if (typeof removeListeners === 'function') {
        removeListeners();
      }
    };
  }, []);

  // Live Sync Catalog Products from Live Database
  useEffect(() => {
    syncCatalogFromBackend();
    const unsubscribe = onCatalogUpdate(() => {
      setCatalogVersion((v) => v + 1);
    });
    const catalogTimer = setInterval(() => {
      syncCatalogFromBackend();
    }, 30000);
    const unsubscribeLiveSync = subscribeLiveSync((event) => {
      if (!event?.type) return;
      if (event.type === 'PRODUCT_UPDATED' || event.type === 'INVENTORY_UPDATED') {
        syncCatalogFromBackend();
      } else if (
        event.type === 'NOTICE_UPDATED' ||
        event.type === 'PROMOTION_UPDATED' ||
        event.type === 'ORDER_UPDATED' ||
        event.type === 'COUPON_UPDATED' ||
        event.type === 'MEMBERSHIP_UPDATED'
      ) {
        setCatalogVersion((v) => v + 1);
      }
    });
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
      unsubscribeLiveSync();
      clearInterval(catalogTimer);
    };
  }, []);

  // Live Sync with Spring Boot Backend & MongoDB Database (Port 8085 / Cloud)
  useEffect(() => {
    async function loadLiveBackendData() {
      if (!currentUser?.email) return;

      // 1. Live Sync Customer Profile details from Backend Database
      try {
        const liveProfile = await fetchCustomerProfileApi(currentUser.email);
        if (liveProfile) {
          setCurrentUser((prev) => ({
            ...prev,
            name: liveProfile.fullName || liveProfile.username || prev.name,
            phone: liveProfile.phone !== undefined ? liveProfile.phone : prev.phone,
            address: liveProfile.address !== undefined ? liveProfile.address : prev.address,
            city: liveProfile.city !== undefined ? liveProfile.city : prev.city,
            state: liveProfile.state !== undefined ? liveProfile.state : prev.state,
            pincode: liveProfile.pincode !== undefined ? liveProfile.pincode : prev.pincode,
            gender: liveProfile.gender !== undefined ? liveProfile.gender : prev.gender,
            dob: liveProfile.dob !== undefined ? liveProfile.dob : prev.dob,
            isMember: typeof liveProfile.isMember === 'boolean' ? liveProfile.isMember : prev.isMember,
          }));

          if (liveProfile.pincode && /^\d{6}$/.test(String(liveProfile.pincode).trim())) {
            setCustomerDeliveryPincode(String(liveProfile.pincode).trim());
          }

          if (typeof liveProfile.isMember === 'boolean') {
            setIsMember(liveProfile.isMember);
            persistMembershipStatus(liveProfile.isMember);
            if (!liveProfile.isMember) {
              setMembershipData(null);
              persistMembershipData(null);
            }
          }
        }
      } catch (e) {
        console.warn('Customer profile sync error:', e);
      }

      // 2. Sync Membership status with Admin & Database
      try {
        const memData = await fetchMembershipStatusApi(currentUser.email);
        if (memData && typeof memData.isMember === 'boolean') {
          const active = Boolean(memData.isMember);
          setIsMember(active);
          persistMembershipStatus(active);
          if (active && memData.membership) {
            setMembershipData(memData.membership);
            persistMembershipData(memData.membership);
          } else {
            setMembershipData(null);
            persistMembershipData(null);
          }
          if (typeof window !== 'undefined' && window.localStorage) {
            window.localStorage.setItem('atomy_is_member', active ? 'true' : 'false');
          }
        } else if (currentUser?.isMember !== undefined) {
          const fallback = Boolean(currentUser.isMember);
          setIsMember(fallback);
          persistMembershipStatus(fallback);
          if (!fallback) {
            setMembershipData(null);
            persistMembershipData(null);
          }
          if (typeof window !== 'undefined' && window.localStorage) {
            window.localStorage.setItem('atomy_is_member', fallback ? 'true' : 'false');
          }
        }
      } catch (e) {
        console.warn('Membership sync error:', e);
      }

      // 2. Sync Placed Orders with Admin & MySQL
      try {
        const remoteOrders = await fetchOrderHistoryApi(currentUser.email);
        if (Array.isArray(remoteOrders) && remoteOrders.length > 0) {
          const mapStatus = (st) => {
            const raw = (st || '').toUpperCase();
            if (raw.includes('CANCEL')) return 'Cancelled';
            if (raw.includes('OUT')) return 'Out for Delivery';
            if (raw.includes('DELIVER') || raw.includes('COLLECT')) return 'Delivered';
            if (raw.includes('READY')) return 'Ready for Pickup';
            if (raw.includes('TRANSIT') || raw.includes('SHIPPED') || raw.includes('DISPATCH')) return 'In Transit';
            if (raw.includes('PREPAR') || raw.includes('PACK') || raw.includes('PROCESS')) return 'Preparing Shipment';
            return 'Order Placed';
          };

          const getStableAwb = (orderId, existingTracking) => {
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
          };

          const formatted = remoteOrders.map((o) => {
            const street = o.shippingAddress || '';
            const city = o.city || '';
            const state = o.state || '';
            const pin = o.pincode || '';
            const fullAddr = [street, city, state, pin ? `PIN: ${pin}` : ''].filter(Boolean).join(', ');

            const items = (o.items || []).map((i) => {
              const price = Number(i.price) || 0;
              const qty = Number(i.quantity || i.qty || 1);
              const pv = (i.pv && Number(i.pv) > 0) ? Number(i.pv) : Math.round(price * 4.5);
              return {
                id: i.productId,
                name: i.productName || i.productId,
                price: price,
                qty: qty,
                pv: pv,
                image: i.productImage || i.image,
                img: i.productImage || i.image || 'https://image.atomy.com/IN/goods/D00101/org/085/260326000051085.jpg',
              };
            });

            const totalPv = items.reduce((acc, it) => acc + (it.pv * it.qty), 0);
            const totalAmount = Number(o.totalAmount || 0);
            const shippingFee = Number(o.shippingFee !== undefined && o.shippingFee !== null ? o.shippingFee : (totalAmount > 0 && totalAmount < 1500 ? 150 : 0));
            const subtotal = Math.max(0, totalAmount - shippingFee);
            const awb = getStableAwb(o.orderId, o.trackingNumber);

            return {
              ...o,
              id: o.orderId,
              orderId: o.orderId,
              date: new Date(o.createdAt || Date.now()).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              }),
              status: mapStatus(o.orderStatus),
              itemsCount: items.length > 0 ? items.length : 1,
              total: `₹ ${totalAmount.toLocaleString('en-IN')}`,
              grandTotal: totalAmount,
              totalAmount: totalAmount,
              shippingFee: shippingFee,
              subtotal: subtotal,
              pv: `${totalPv.toLocaleString('en-IN')} PV`,
              totalPv: totalPv,
              title: items.map((i) => i.name).join(' + ') || 'Atomy Products',
              shippingAddress: fullAddr || street || 'Registered Delivery Address',
              fullAddress: fullAddr || street || 'Registered Delivery Address',
              customerAddress: fullAddr || street,
              recipient: o.customerName || currentUser?.name || 'Customer',
              customerName: o.customerName || currentUser?.name || 'Customer',
              phone: o.customerPhone || currentUser?.phone || '',
              customerPhone: o.customerPhone || currentUser?.phone || '',
              city: city,
              state: state,
              pincode: pin,
              awb: awb,
              trackingNumber: awb,
              courier: o.courier || 'Blue Dart Express (Assigned)',
              paymentMethod: o.paymentMethod === 'ONLINE_UPI' ? 'UPI (Google Pay / PhonePe)'
                : o.paymentMethod === 'CREDIT_DEBIT_CARD' ? 'Credit / Debit Card'
                  : o.paymentMethod === 'NET_BANKING' ? 'Net Banking'
                    : o.paymentMethod === 'CASH_ON_DELIVERY' ? 'Cash on Delivery'
                      : (o.paymentMethod || 'Online Payment'),
              eta: 'Within 48 Hours',
              trackStatus: `Order ${o.orderStatus} • Synced with Central Database`,
              image: (items[0]?.image || items[0]?.img) || o.productImage,
              items: items,
            };
          });
          setPlacedOrders(formatted);
        }
      } catch (e) {
        console.warn('Orders sync error:', e);
      }
    }
    loadLiveBackendData();
    const intervalTimer = setInterval(loadLiveBackendData, 10000);
    const unsubscribeLive = subscribeLiveSync((event) => {
      if (event?.type === 'ORDER_UPDATED' || event?.type === 'MEMBERSHIP_UPDATED') {
        loadLiveBackendData();
      }
    });
    return () => {
      clearInterval(intervalTimer);
      unsubscribeLive();
    };
  }, [currentUser?.email]);

  // Modern Interactive Toast Notification System (Matching Web View)
  const showToast = (toastInput) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    if (!toastInput) {
      setToast(null);
      return;
    }

    let toastObj;
    if (typeof toastInput === 'string') {
      const lower = toastInput.toLowerCase();
      if (lower.includes('cart')) {
        const cleanName = toastInput
          .replace(/^Added\s*["“']?|["”']?\s*to Cart!?$/gi, '')
          .replace(/^Removed item from Cart$/gi, 'Item removed')
          .trim();
        toastObj = {
          title: lower.includes('removed') ? 'Cart Updated' : 'Item added to cart',
          message: cleanName || toastInput,
          type: 'cart',
          actionLabel: 'Visit Cart',
          onAction: () => navigateTo('cart'),
          duration: 3200,
        };
      } else if (lower.includes('sign in') || lower.includes('sign up') || lower.includes('auth')) {
        toastObj = {
          title: 'Sign In Required',
          message: toastInput,
          type: 'auth',
          actionLabel: 'Sign In',
          onAction: () => {
            setAuthNotice(toastInput);
            setAuthInitialMode('signin');
            navigateTo('profile');
          },
          duration: 3200,
        };
      } else if (lower.includes('favorite') || lower.includes('wishlist')) {
        const cleanName = toastInput
          .replace(/^Added\s*["“']?|["”']?\s*to Favorites!?$/gi, '')
          .replace(/^Removed from Favorites$/gi, 'Item removed')
          .trim();
        toastObj = {
          title: 'Wishlist Updated',
          message: cleanName || toastInput,
          type: 'favorite',
          actionLabel: 'View',
          onAction: () => navigateTo('favorites'),
          duration: 3000,
        };
      } else if (lower.includes('order')) {
        toastObj = {
          title: 'Order Status',
          message: toastInput,
          type: 'order',
          actionLabel: 'Orders',
          onAction: () => navigateTo('order_delivery'),
          duration: 3500,
        };
      } else {
        toastObj = {
          title: 'Notification',
          message: toastInput,
          type: 'info',
          duration: 2600,
        };
      }
    } else {
      toastObj = toastInput;
    }

    setToast(toastObj);
    toastTimeoutRef.current = setTimeout(() => {
      setToast(null);
    }, toastObj.duration || 3000);
  };

  const [navHistory, setNavHistory] = useState([]);

  // Screens strictly permitted for unauthenticated guests:
  // "they can view only the product in the home page and the category pages and also the product detail pages and home bar pages that's all"
  const PUBLIC_ALLOWED_SCREENS = [
    'home',
    'product_detail',
    'review_videos',
    'search',
    'notice',
    'compensation',
    'guide',
    'seminars',
    'hub',
    'company',
    'about',
  ];

  // Stack-based screen navigation with state preservation
  const navigateTo = (screenName, extra = {}) => {
    if (screenName === 'company' || screenName === 'about') {
      Linking.openURL('https://global.atomy.com/menu.es?mid=a20101000000');
      return;
    }

    // Access control rule: unauthenticated guests can only view public catalog & home pages
    if (!isUserLoggedIn && !PUBLIC_ALLOWED_SCREENS.includes(screenName)) {
      if (screenName === 'profile') {
        setCurrentScreen('profile');
        setActiveBottomTab('profile');
        setSelectedCategory(null);
        return;
      }

      let label = 'this section';
      if (screenName === 'cart') label = 'your Cart';
      else if (screenName === 'favorites') label = 'your Favorites';
      else if (screenName === 'quick_order') label = 'Quick Order';
      else if (screenName === 'order_delivery') label = 'Order & Delivery Tracking';
      else if (['customer_support', 'find_centre', 'faq', 'about_us'].includes(screenName)) label = 'Customer Support';
      else if (screenName === 'membership') label = 'Distributor Membership';
      else if (screenName === 'payment_summary') label = 'Checkout';

      showToast(`Please sign in to access ${label}`);
      setAuthNotice(`Sign in required to access ${label}`);
      setAuthInitialMode('signin');
      setCurrentScreen('profile');
      setActiveBottomTab('profile');
      setSelectedCategory(null);
      setIsCategoryModalOpen(false);
      return;
    }

    if (screenName === currentScreen && !extra.product) return;
    setNavHistory((prev) => [
      ...prev,
      {
        screen: currentScreen,
        product: selectedProduct,
        category: selectedCategory,
        activeBottomTab: activeBottomTab,
      },
    ]);
    setCurrentScreen(screenName);
    if (extra.product !== undefined) {
      setSelectedProduct(extra.product);
    }
    if (extra.category !== undefined) {
      setSelectedCategory(extra.category);
    }
    if (extra.tab !== undefined) {
      setSelectedProductTab(extra.tab);
    } else if (screenName === 'product_detail') {
      setSelectedProductTab('details');
    }
    setIsCategoryModalOpen(false);
    setIsMembershipModalOpen(false);
    if (['home', 'favorites', 'profile'].includes(screenName)) {
      setActiveBottomTab(screenName);
    } else {
      setActiveBottomTab(null);
    }
  };

  // Stack-based Back navigation (synchronous return for BackHandler & swipe-back)
  const handleNavigateBack = () => {
    if (isCategoryModalOpenRef.current) {
      setIsCategoryModalOpen(false);
      return true;
    }
    if (isMembershipModalOpenRef.current) {
      setIsMembershipModalOpen(false);
      return true;
    }
    if (isRecentlyViewedModalOpenRef.current) {
      setIsRecentlyViewedModalOpen(false);
      return true;
    }

    const history = navHistoryRef.current;
    const activeScreen = currentScreenRef.current;

    if (!history || history.length === 0) {
      if (activeScreen !== 'home') {
        currentScreenRef.current = 'home';
        setCurrentScreen('home');
        setActiveBottomTab('home');
        setSelectedProduct(null);
        setSelectedCategory(null);
        return true;
      }
      if (selectedCategoryRef.current) {
        selectedCategoryRef.current = null;
        setSelectedCategory(null);
        return true;
      }
      return false;
    }

    const nextHistory = [...history];
    const prevEntry = nextHistory.pop();
    navHistoryRef.current = nextHistory;
    setNavHistory(nextHistory);

    const prevScreen =
      typeof prevEntry === 'string' ? prevEntry : prevEntry?.screen || 'home';
    currentScreenRef.current = prevScreen;
    setCurrentScreen(prevScreen);

    if (prevEntry && typeof prevEntry === 'object') {
      if (prevEntry.product !== undefined) {
        setSelectedProduct(prevEntry.product);
      } else if (prevScreen !== 'product_detail') {
        setSelectedProduct(null);
      }

      if (prevEntry.category !== undefined) {
        selectedCategoryRef.current = prevEntry.category;
        setSelectedCategory(prevEntry.category);
      }

      if (prevEntry.activeBottomTab !== undefined) {
        setActiveBottomTab(prevEntry.activeBottomTab);
      } else if (['home', 'favorites', 'profile'].includes(prevScreen)) {
        setActiveBottomTab(prevScreen);
      } else {
        setActiveBottomTab(null);
      }
    } else {
      if (prevScreen !== 'product_detail') {
        setSelectedProduct(null);
      }
      if (['home', 'favorites', 'profile'].includes(prevScreen)) {
        setActiveBottomTab(prevScreen);
      } else {
        setActiveBottomTab(null);
      }
    }

    return true;
  };

  // Return directly to Home screen and reset navigation stack
  const handleNavigateHome = () => {
    setNavHistory([]);
    setCurrentScreen('home');
    setActiveBottomTab('home');
    setSelectedCategory(null);
    setSelectedProduct(null);
    setIsCategoryModalOpen(false);
    setIsMembershipModalOpen(false);
  };

  // User Logout handler (Clears active session, persists logout to AsyncStorage & localStorage, resets membership, cart & favorites)
  const handleUserLogout = () => {
    try {
      storageService.clearUserSession();
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem('atomy_user_session');
        window.localStorage.setItem('atomy_user_logged_out', 'true');
        window.localStorage.setItem('atomy_is_member', 'false');
        window.localStorage.removeItem('atomy_mobile_selected_address');
        window.localStorage.removeItem('atomy_shipping_address');
        window.localStorage.removeItem('atomy_mobile_saved_addresses');
        window.localStorage.removeItem('atomy_customer_addresses');
      }
    } catch (e) { }
    setCurrentUser(GUEST_USER);
    setIsMember(false);
    setMembershipData(null);
    setCart([]);
    setFavorites([]);
    setPlacedOrders([]);
    showToast('Logged out of Atomy successfully');
    setAuthNotice(null);
    handleNavigateHome();
  };

  // User Profile Update handler (Persists to AsyncStorage, session storage, and backend database)
  const handleUpdateUser = (updated) => {
    setCurrentUser(updated);
    storageService.saveUserSession(updated);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('atomy_user_session', JSON.stringify(updated));
        window.localStorage.removeItem('atomy_user_logged_out');
      }
    } catch (e) { }

    // Synchronize customer profile update with Backend database
    if (updated?.email && updated?.name && updated.name !== 'Guest User') {
      updateCustomerProfileApi(updated).catch((err) => {
        console.warn('Backend profile sync error:', err);
      });
    }
  };

  // Auth Success Handler: updates user, live syncs membership, resumes pending orders
  const handleAuthSuccess = async (user, isNewSignUp = false) => {
    setAuthNotice(null);
    handleUpdateUser(user);
    const displayName = user.name || user.fullName || 'User';
    showToast(isNewSignUp ? `Welcome to Atomy, ${displayName}!` : `Welcome back, ${displayName}!`);

    // Strictly sync live membership status for this specific user
    try {
      const memData = await fetchMembershipStatusApi(user.email);
      if (memData && typeof memData.isMember === 'boolean') {
        const active = Boolean(memData.isMember);
        setIsMember(active);
        persistMembershipStatus(active);
        if (active && memData.membership) {
          setMembershipData(memData.membership);
          persistMembershipData(memData.membership);
        } else {
          setMembershipData(null);
          persistMembershipData(null);
        }
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem('atomy_is_member', active ? 'true' : 'false');
        }
      } else {
        const fallbackMem = Boolean(user.isMember);
        setIsMember(fallbackMem);
        persistMembershipStatus(fallbackMem);
        setMembershipData(null);
        persistMembershipData(null);
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem('atomy_is_member', fallbackMem ? 'true' : 'false');
        }
      }
    } catch (e) {
      const fallbackMem = Boolean(user.isMember);
      setIsMember(fallbackMem);
      persistMembershipStatus(fallbackMem);
      setMembershipData(null);
      persistMembershipData(null);
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('atomy_is_member', fallbackMem ? 'true' : 'false');
      }
    }

    // Automatically resume pending order if user attempted to order before signing in!
    if (pendingOrderAction) {
      const action = pendingOrderAction;
      setPendingOrderAction(null);
      if (action.type === 'checkout' || action.type === 'buynow') {
        setCheckoutItems(action.items);
        navigateTo('payment_summary');
        showToast('Proceeding to order checkout...');
      }
    } else {
      handleNavigateHome();
    }
  };

  // Open Product Detail Page handler (pushes current screen to history & records to recently viewed)
  const handleOpenProductDetail = (product, tab = 'details') => {
    if (!product) return;
    recordRecentlyViewed(product);
    setSelectedProductTab(tab || 'details');
    navigateTo('product_detail', { product, tab: tab || 'details' });
  };

  // Add to cart handler
  const handleAddToCart = (product) => {
    if (product?.inStock === false || (product?.stockQuantity !== undefined && Number(product.stockQuantity) < 2)) {
      showToast(`Out of stock at ${product?.regionalHubName || 'your regional hub'}`);
      return;
    }
    const { rawPrice, dpPrice, pv, mrp } = resolveProductPricing(product, isMember);
    const enrichedProduct = {
      ...product,
      price: rawPrice,
      dpPrice,
      pv,
      originalPrice: mrp,
      image: product.image || product.img,
    };

    const existing = cart.find((item) => item.id === product.id);
    if (existing) {
      showToast(`"${product.name}" is already in your cart!`);
      return;
    }

    setCart((prev) => [
      ...prev,
      {
        ...enrichedProduct,
        qty: 1,
      },
    ]);
    showToast(`Added "${product.name}" to Cart!`);
  };

  // Update cart item quantity
  const handleUpdateQty = (productId, newQty) => {
    setCart((prev) =>
      prev.map((item) =>
        item.id === productId ? { ...item, qty: Math.max(1, newQty) } : item
      )
    );
  };

  // Remove item from cart
  const handleRemoveFromCart = (productId) => {
    setCart((prev) => prev.filter((item) => item.id !== productId));
    showToast('Removed item from Cart');
  };

  // Place order checkout handler - opens full Payment Summary page or prompts sign-in
  const handleCheckout = (selectedItems) => {
    if (!selectedItems || selectedItems.length === 0) {
      showToast('Please select items to proceed to checkout');
      return;
    }
    if (!isUserLoggedIn) {
      setPendingOrderAction({ type: 'checkout', items: selectedItems });
      setAuthNotice('Please sign in or register to place your order with Atomy India.');
      setAuthInitialMode('signin');
      navigateTo('signin');
      return;
    }
    setCheckoutItems(selectedItems);
    navigateTo('payment_summary');
  };

  // Refs to allow BackHandler & PanResponder callbacks to always read latest state synchronously
  const currentScreenRef = useRef(currentScreen);
  const navHistoryRef = useRef(navHistory);
  const selectedCategoryRef = useRef(selectedCategory);
  const isCategoryModalOpenRef = useRef(isCategoryModalOpen);
  const isMembershipModalOpenRef = useRef(isMembershipModalOpen);
  const isRecentlyViewedModalOpenRef = useRef(isRecentlyViewedModalOpen);
  const handleNavigateBackRef = useRef(handleNavigateBack);

  currentScreenRef.current = currentScreen;
  navHistoryRef.current = navHistory;
  selectedCategoryRef.current = selectedCategory;
  isCategoryModalOpenRef.current = isCategoryModalOpen;
  isMembershipModalOpenRef.current = isMembershipModalOpen;
  isRecentlyViewedModalOpenRef.current = isRecentlyViewedModalOpen;
  handleNavigateBackRef.current = handleNavigateBack;

  // Mobile in-built back button listener (Android Hardware / System Back & Edge Back Gesture)
  useEffect(() => {
    const onBackPress = () => handleNavigateBackRef.current();

    const backSub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => backSub.remove();
  }, []);

  // Global mobile edge swipe-back gesture responder (swiping from left screen edge towards right)
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        const isFromLeftEdge = evt.nativeEvent.pageX <= 55;
        const isSwipingRight =
          gestureState.dx > 20 &&
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.5;
        const canGoBack =
          currentScreenRef.current !== 'home' ||
          navHistoryRef.current.length > 0 ||
          Boolean(selectedCategoryRef.current) ||
          isCategoryModalOpenRef.current ||
          isMembershipModalOpenRef.current ||
          isRecentlyViewedModalOpenRef.current;
        return isFromLeftEdge && isSwipingRight && canGoBack;
      },
      onPanResponderRelease: (evt, gestureState) => {
        if (gestureState.dx > 60 || gestureState.vx > 0.4) {
          handleNavigateBackRef.current();
        }
      },
    })
  ).current;

  // Toggle favorite handler
  const handleToggleFavorite = (product) => {
    setFavorites((prev) => {
      const exists = prev.includes(product.id);
      if (exists) {
        showToast('Removed from Favorites');
        return prev.filter((id) => id !== product.id);
      } else {
        showToast(`Added "${product.name}" to Favorites!`);
        return [...prev, product.id];
      }
    });
    notifyStatsUpdated();
  };

  // Handle bottom navigation tab press
  const handleTabPress = (tabId) => {
    if (tabId === 'home') {
      handleNavigateHome();
    } else if (tabId === 'menu') {
      setIsCategoryModalOpen(true);
    } else if (tabId === 'recent') {
      setIsRecentlyViewedModalOpen(true);
    } else if (tabId === 'review_videos') {
      navigateTo('review_videos');
      setActiveBottomTab('review_videos');
      setSelectedCategory(null);
    } else if (tabId === 'favorites') {
      if (!isUserLoggedIn) {
        showToast('Please sign in to access your Favorites');
        setAuthNotice('Sign in required to access your Favorites');
        setAuthInitialMode('signin');
        setCurrentScreen('profile');
        setActiveBottomTab('profile');
        setSelectedCategory(null);
        return;
      }
      navigateTo('favorites');
      setSelectedCategory(null);
    } else if (tabId === 'profile') {
      setAuthNotice(null);
      setAuthInitialMode('signin');
      navigateTo('profile');
      setSelectedCategory(null);
    }
  };

  const totalCartCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const useLightTopSafeArea =
    !isCategoryModalOpen &&
    (currentScreen === 'cart' || (currentScreen === 'profile' && !isUserLoggedIn));

  return (
    <SafeAreaProvider>
      <View style={styles.rootContainer} {...panResponder.panHandlers}>
        <StatusBar
          style={useLightTopSafeArea ? 'dark' : 'light'}
          backgroundColor={useLightTopSafeArea ? '#FFFFFF' : (isCategoryModalOpen ? '#08267E' : COLORS.primary)}
        />
        {/* Top Safe Area matching view context */}
        <SafeAreaView
          edges={['top']}
          style={
            useLightTopSafeArea
              ? styles.topSafeAreaCart
              : isCategoryModalOpen
              ? { backgroundColor: '#08267E' }
              : styles.topSafeArea
          }
        />

        <View style={{ flex: 1, position: 'relative' }}>

          {currentScreen === 'product_detail' && selectedProduct ? (
            /* PRODUCT DETAIL PAGE (Authentic Official Product Details) */
            <ProductDetailPage
              product={selectedProduct}
              initialTab={selectedProductTab}
              isMember={isMember}
              isFavorite={favorites.includes(selectedProduct.id)}
              cartCount={totalCartCount}
              onNavigateBack={handleNavigateBack}
              onNavigateCart={() => navigateTo('cart')}
              onAddToCart={(prod, quantity = 1) => {
                for (let i = 0; i < quantity; i++) {
                  handleAddToCart(prod);
                }
              }}
              onBuyNow={(prod, quantity = 1) => {
                try {
                  const { rawPrice, dpPrice, pv, mrp } = resolveProductPricing(prod, isMember);
                  const item = {
                    ...prod,
                    price: rawPrice,
                    dpPrice,
                    originalPrice: mrp,
                    pv,
                    image: prod?.image || prod?.img || '',
                    qty: Number(quantity) || 1,
                    tags: Array.isArray(prod?.tags) ? prod.tags : (prod?.tags ? [String(prod.tags)] : []),
                  };
                  if (!isUserLoggedIn) {
                    setPendingOrderAction({ type: 'buynow', items: [item] });
                    setAuthNotice('Please sign in or register to place your order with Atomy India.');
                    setAuthInitialMode('signin');
                    navigateTo('signin');
                    return;
                  }
                  setCheckoutItems([item]);
                  navigateTo('payment_summary');
                } catch (err) {
                  console.warn('onBuyNow error:', err);
                }
              }}
              onToggleFavorite={handleToggleFavorite}
              onJoinMemberPress={() => navigateTo('membership')}
              favorites={favorites}
              onSelectRelatedProduct={(prod) =>
                navigateTo('product_detail', { product: prod })
              }
              onViewAllCategory={(catId) => {
                const target = catId || 'all_products';
                setSelectedCategory(target);
                navigateTo('home', { category: target });
              }}
            />
          ) : currentScreen === 'payment_summary' ? (
            /* PAYMENT SUMMARY & ORDER SHEET (Matching Authentic Website View) */
            <PaymentSummaryPage
              checkoutItems={checkoutItems}
              isMember={isMember}
              currentUser={currentUser}
              placedOrders={placedOrders}
              onRequestSignIn={() => {
                setAuthNotice('Please sign in or register to complete your order.');
                setAuthInitialMode('signin');
                navigateTo('signin');
              }}
              onNavigateBack={handleNavigateBack}
              onNavigateHome={handleNavigateHome}
              onNavigateAllProducts={() => {
                setSelectedCategory('all_products');
                navigateTo('home', { category: 'all_products' });
              }}
              onUpdateQty={(productId, newQty) => {
                handleUpdateQty(productId, newQty);
                setCheckoutItems((prev) =>
                  prev.map((item) =>
                    item.id === productId ? { ...item, qty: newQty } : item
                  )
                );
              }}
              onRemoveItem={(productId) => {
                handleRemoveFromCart(productId);
                setCheckoutItems((prev) =>
                  prev.filter((item) => item.id !== productId)
                );
                if (checkoutItems.length <= 1) {
                  handleNavigateBack();
                }
              }}
              onOrderSuccess={(orderDetails) => {
                const purchasedIds = (orderDetails?.items || checkoutItems).map((i) => i.id);
                setCart((prev) => prev.filter((i) => !purchasedIds.includes(i.id)));

                const realOrderId = orderDetails?.orderId || `ORD-${Date.now()}`;
                const formattedTotal = typeof orderDetails?.grandTotal === 'number'
                  ? `₹ ${orderDetails.grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
                  : orderDetails?.totalFormatted || '₹ 0.00';
                const formattedPv = typeof orderDetails?.totalPV === 'number'
                  ? `${orderDetails.totalPV.toLocaleString('en-IN')} PV`
                  : orderDetails?.pvFormatted || '0 PV';

                const newOrder = {
                  id: realOrderId,
                  date: orderDetails?.orderDate || new Date().toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  }),
                  status: 'Processing',
                  itemsCount: (orderDetails?.items || checkoutItems).length,
                  total: formattedTotal,
                  pv: formattedPv,
                  title: (orderDetails?.items || checkoutItems).map((i) => i.name).join(' + '),
                  trackStatus: 'Order confirmed • Synced with Admin Database',
                  items: (orderDetails?.items || checkoutItems).map((it) => ({
                    id: it.id || it.productId,
                    name: it.name || it.productName,
                    price: it.price,
                    qty: it.quantity || it.qty || 1,
                    image: it.image || it.img,
                    img: it.img || it.image,
                    pv: it.pv,
                  })),
                  image: (orderDetails?.items || checkoutItems)?.[0]?.image || (orderDetails?.items || checkoutItems)?.[0]?.img,
                };
                setPlacedOrders((prev) => [newOrder, ...prev]);
                showToast('Order Placed & Synced with Database! 🎉');

                // Trigger live in-app customer notification
                if (currentUser?.email) {
                  addNotification(currentUser.email, {
                    type: 'order_placed',
                    orderId: realOrderId,
                    title: `Order #${realOrderId} Confirmed & Placed`,
                    message: `Your order for ${newOrder.title || 'Atomy items'} totaling ${formattedTotal} has been placed. Packaging and dispatch initiated.`,
                  });
                }

                // Trigger system notification (pops up in device notification tray outside the app)
                scheduleLocalNotificationAsync({
                  title: 'Order Confirmed! 📦 Atomy India',
                  body: `Your order #${realOrderId} for ${formattedTotal} (${formattedPv}) has been placed.`,
                  data: { orderId: realOrderId },
                });
              }}
              onProductClick={handleOpenProductDetail}
            />
          ) : currentScreen === 'cart' ? (
            /* CART PAGE (Matching Authentic Website View) */
            <CartPage
              cartItems={cart}
              isMember={isMember}
              onUpdateQty={handleUpdateQty}
              onRemoveItem={handleRemoveFromCart}
              onCheckout={handleCheckout}
              onNavigateHome={handleNavigateHome}
              onNavigateBack={handleNavigateBack}
              onProductClick={handleOpenProductDetail}
              onAddToCart={handleAddToCart}
              onOpenMembershipModal={() => navigateTo('membership')}
            />
          ) : currentScreen === 'search' ? (
            /* DEDICATED SEARCH PAGE (Popular & Recent Searches + Live Results) */
            <>
              <SearchPage
                isMember={isMember}
                favorites={favorites}
                onToggleFavorite={handleToggleFavorite}
                onAddToCart={handleAddToCart}
                onProductClick={handleOpenProductDetail}
                onNavigateBack={handleNavigateBack}
                onNavigateHome={handleNavigateHome}
                onCartPress={() => navigateTo('cart')}
                cartCount={totalCartCount}
                onJoinMemberPress={() => navigateTo('membership')}
              />
              <BottomNavBar
                activeTab={activeBottomTab}
                onTabPress={handleTabPress}
                favoritesCount={favorites.length}
              />
              <SafeAreaView edges={['bottom']} style={styles.bottomSafeArea} />
            </>
          ) : currentScreen === 'favorites' ? (
            /* FAVORITES PAGE (Matching Authentic Website View) */
            <>
              <FavoritesPage
                favoriteIds={favorites}
                isMember={isMember}
                cartCount={totalCartCount}
                onNavigateHome={handleNavigateHome}
                onNavigateBack={handleNavigateBack}
                onNavigateCart={() => navigateTo('cart')}
                onToggleFavorite={handleToggleFavorite}
                onAddToCart={handleAddToCart}
                onBuyNow={(prod) => {
                  try {
                    const { rawPrice, dpPrice, pv, mrp } = resolveProductPricing(prod, isMember);
                    const item = {
                      ...prod,
                      price: rawPrice,
                      dpPrice,
                      originalPrice: mrp,
                      pv,
                      image: prod?.image || prod?.img || '',
                      qty: 1,
                      tags: Array.isArray(prod?.tags) ? prod.tags : (prod?.tags ? [String(prod.tags)] : []),
                    };
                    if (!isUserLoggedIn) {
                      setPendingOrderAction({ type: 'buynow', items: [item] });
                      setAuthNotice('Please sign in or register to place your order with Atomy India.');
                      setAuthInitialMode('signin');
                      navigateTo('signin');
                      return;
                    }
                    setCheckoutItems([item]);
                    navigateTo('payment_summary');
                  } catch (err) {
                    console.warn('onBuyNow error:', err);
                  }
                }}
                onProductClick={handleOpenProductDetail}
              />
              <BottomNavBar
                activeTab={activeBottomTab || 'favorites'}
                onTabPress={handleTabPress}
                favoritesCount={favorites.length}
              />
              <SafeAreaView edges={['bottom']} style={styles.bottomSafeArea} />
            </>
          ) : currentScreen === 'profile' || currentScreen === 'signin' ? (
            /* PROFILE / SIGN IN SCREEN: Displays SignInPage if not logged in, ProfilePage if logged in */
            <>
              {isUserLoggedIn && currentScreen === 'profile' ? (
                <ProfilePage
                  currentUser={currentUser}
                  onUpdateUser={handleUpdateUser}
                  placedOrders={placedOrders}
                  isMember={isMember}
                  membershipData={membershipData}
                  membershipExpiryInfo={membershipExpiryInfo}
                  favoritesCount={favorites.length}
                  cartCount={totalCartCount}
                  onNavigateHome={handleNavigateHome}
                  onNavigateBack={handleNavigateBack}
                  onNavigateCart={() => navigateTo('cart')}
                  onNavigateFavorites={() => navigateTo('favorites')}
                  onNavigateMembership={() => navigateTo('membership')}
                  onNavigateOrderDelivery={() => navigateTo('order_delivery')}
                  onNavigateOrders={() => navigateTo('order_delivery')}
                  onLogOut={handleUserLogout}
                  onNavigateSignIn={() => {
                    setAuthNotice(null);
                    setAuthInitialMode('signin');
                    navigateTo('signin');
                  }}
                  onOpenAuthModal={() => {
                    setAuthNotice(null);
                    setAuthInitialMode('signin');
                    navigateTo('signin');
                  }}
                />
              ) : (
                <SignInPage
                  noticeMessage={authNotice}
                  initialMode={authInitialMode}
                  onNavigateHome={handleNavigateHome}
                  onNavigateBack={handleNavigateBack}
                  onAuthSuccess={handleAuthSuccess}
                />
              )}
              <BottomNavBar
                activeTab={currentScreen === 'profile' ? 'profile' : null}
                onTabPress={handleTabPress}
                favoritesCount={favorites.length}
                recentlyViewedCount={recentlyViewed.length}
                isMember={isUserLoggedIn && isMember}
                membershipExpiryState={isUserLoggedIn && isMember ? membershipExpiryInfo?.status : null}
              />
              <SafeAreaView edges={['bottom']} style={styles.bottomSafeArea} />
            </>
          ) : currentScreen === 'membership' ? (
            /* OFFICIAL MEMBERSHIP PAGE (Matching Authentic Website View) */
            <MembershipPage
              isMember={isMember}
              membershipData={membershipData}
              membershipExpiryInfo={membershipExpiryInfo}
              currentUser={currentUser}
              onNavigateHome={handleNavigateHome}
              onNavigateBack={handleNavigateBack}
              onMembershipActivated={async (member) => {
                setIsMember(true);
                persistMembershipStatus(true);
                try {
                  if (typeof window !== 'undefined' && window.localStorage) {
                    window.localStorage.setItem('atomy_is_member', 'true');
                    window.localStorage.removeItem('atomy_user_logged_out');
                  }
                } catch (e) { }

                // Update user profile with membership details if member has email
                const memberEmail = member?.customerEmail || member?.email || currentUser.email;
                const memberName = member?.customerName || member?.name || currentUser.name;
                const memberPhone = member?.customerPhone || member?.phone || currentUser.phone;

                if (memberEmail && (!currentUser.email || currentUser.name === 'Guest User')) {
                  const updatedUser = {
                    ...currentUser,
                    name: memberName || 'Atomy Customer',
                    email: memberEmail,
                    phone: memberPhone || '',
                    memberId: member?.id || member?.memberId || '',
                    isMember: true,
                  };
                  handleUpdateUser(updatedUser);
                } else if (currentUser && currentUser.email) {
                  handleUpdateUser({ ...currentUser, isMember: true });
                }

                if (member) {
                  setMembershipData(member);
                  persistMembershipData(member);
                }

                showToast('Official Distributor Membership Activated & Synced with Database! 🎉');
                handleNavigateHome();
              }}
              onMembershipCancelled={() => {
                setIsMember(false);
                setMembershipData(null);
                persistMembershipStatus(false);
                persistMembershipData(null);
                showToast('Distributor Membership Cancelled');
              }}
            />
          ) : currentScreen === 'about_us' ? (
            /* ABOUT US & SUPPORT (Matching Authentic Website View) */
            <>
              <AboutUsPage
                onNavigateHome={handleNavigateHome}
                onNavigateBack={handleNavigateBack}
                onNavigateFaq={() => navigateTo('faq')}
                onNavigateFindCentre={() => navigateTo('find_centre')}
                onNavigateCompany={() => Linking.openURL('https://global.atomy.com/menu.es?mid=a20101000000')}
                onNavigateNotice={() => navigateTo('notice')}
                onCartPress={() => navigateTo('cart')}
                cartCount={totalCartCount}
              />
              <BottomNavBar
                activeTab={activeBottomTab}
                onTabPress={handleTabPress}
                favoritesCount={favorites.length}
              />
              <SafeAreaView edges={['bottom']} style={styles.bottomSafeArea} />
            </>
          ) : currentScreen === 'review_videos' ? (
            /* DEDICATED REVIEW VIDEOS PAGE */
            <>
              <ReviewVideosPage
                catalog={ALL_PRODUCTS}
                user={currentUser}
                isUserLoggedIn={isUserLoggedIn}
                onProductClick={handleOpenProductDetail}
                onSignInPress={() => {
                  setAuthInitialMode('signin');
                  navigateTo('profile');
                  setActiveBottomTab('profile');
                }}
                onToast={showToast}
              />
              <BottomNavBar
                activeTab={activeBottomTab}
                onTabPress={handleTabPress}
                favoritesCount={favorites.length}
              />
              <SafeAreaView edges={['bottom']} style={styles.bottomSafeArea} />
            </>
          ) : currentScreen === 'customer_support' ? (
            /* CUSTOMER SUPPORT / HAPPINESS CENTER */
            <>
              <CustomerSupportPage
                onNavigateHome={handleNavigateHome}
                onNavigateBack={handleNavigateBack}
                onNavigateFaq={() => navigateTo('faq')}
                onNavigateFindCentre={() => navigateTo('find_centre')}
                onNavigateCompany={() => Linking.openURL('https://global.atomy.com/menu.es?mid=a20101000000')}
                onNavigateNotice={() => navigateTo('notice')}
                onCartPress={() => navigateTo('cart')}
                cartCount={totalCartCount}
                currentUser={currentUser}
              />
              <BottomNavBar
                activeTab={activeBottomTab}
                onTabPress={handleTabPress}
                favoritesCount={favorites.length}
              />
              <SafeAreaView edges={['bottom']} style={styles.bottomSafeArea} />
            </>
          ) : currentScreen === 'find_centre' ? (
            /* FIND CENTRE (Matching Authentic Website View) */
            <>
              <FindCentrePage
                onNavigateHome={handleNavigateHome}
                onNavigateBack={handleNavigateBack}
                onNavigateCustomerSupport={() => navigateTo('customer_support')}
                onCartPress={() => navigateTo('cart')}
                cartCount={totalCartCount}
              />
              <BottomNavBar
                activeTab={activeBottomTab}
                onTabPress={handleTabPress}
                favoritesCount={favorites.length}
              />
              <SafeAreaView edges={['bottom']} style={styles.bottomSafeArea} />
            </>
          ) : currentScreen === 'faq' ? (
            /* FAQ DIRECTORY (Matching Authentic Website View) */
            <>
              <FaqPage
                onNavigateHome={handleNavigateHome}
                onNavigateBack={handleNavigateBack}
                onNavigateAboutUs={() => navigateTo('about_us')}
                onCartPress={() => navigateTo('cart')}
                cartCount={totalCartCount}
              />
              <BottomNavBar
                activeTab={activeBottomTab}
                onTabPress={handleTabPress}
                favoritesCount={favorites.length}
              />
              <SafeAreaView edges={['bottom']} style={styles.bottomSafeArea} />
            </>
          ) : currentScreen === 'notice' ? (
            /* NOTICES & ANNOUNCEMENTS (Matching Authentic Website View) */
            <>
              <Header
                cartCount={totalCartCount}
                onCartPress={() => navigateTo('cart')}
                onSearchSubmit={(q) => showToast(`Searching for "${q}"`)}
                onSearchPress={() => navigateTo('search')}
                activeSubTab="notices"
                onSelectSubTab={(id) => {
                  setActiveSubTab(id);
                  if (id === 'home') {
                    handleNavigateHome();
                  } else if (id === 'about') {
                    Linking.openURL('https://global.atomy.com/menu.es?mid=a20101000000');
                  } else if (id === 'notices') {
                    // already on notice
                  } else if (id === 'compensation') {
                    navigateTo('compensation');
                  } else if (id === 'guide') {
                    navigateTo('guide');
                  } else if (id === 'seminars') {
                    navigateTo('seminars');
                  } else if (id === 'hub') {
                    navigateTo('hub');
                  } else {
                    showToast(`Switched view to ${id.toUpperCase()}`);
                  }
                }}
                onLogoPress={handleNavigateHome}
                onDropdownMenuPress={() => setIsCategoryModalOpen(true)}
              />
              <NoticePage
                onNavigateHome={handleNavigateHome}
                onNavigateBack={handleNavigateBack}
                onCartPress={() => navigateTo('cart')}
                cartCount={totalCartCount}
              />
              <BottomNavBar
                activeTab={activeBottomTab}
                onTabPress={handleTabPress}
                favoritesCount={favorites.length}
              />
              <SafeAreaView edges={['bottom']} style={styles.bottomSafeArea} />
            </>
          ) : currentScreen === 'order_delivery' ? (
            /* ORDER / DELIVERY TRACKING (Matching Authentic Website View) */
            <>
              <OrderDeliveryPage
                placedOrders={placedOrders}
                onNavigateHome={handleNavigateHome}
                onNavigateBack={handleNavigateBack}
                onCartPress={() => navigateTo('cart')}
                onProductClick={handleOpenProductDetail}
                onAddToCart={handleAddToCart}
                cartCount={totalCartCount}
              />
              <BottomNavBar
                activeTab={activeBottomTab}
                onTabPress={handleTabPress}
                favoritesCount={favorites.length}
              />
              <SafeAreaView edges={['bottom']} style={styles.bottomSafeArea} />
            </>
          ) : currentScreen === 'quick_order' ? (
            /* QUICK ORDER SHEET (Matching Authentic Website View) */
            <>
              <QuickOrderPage
                onNavigateHome={handleNavigateHome}
                onNavigateBack={handleNavigateBack}
                onCartPress={() => navigateTo('cart')}
                onAddToCart={handleAddToCart}
                onCheckout={handleCheckout}
                currentUser={currentUser}
                isMember={isMember}
                cartCount={totalCartCount}
              />
              <BottomNavBar
                activeTab={activeBottomTab}
                onTabPress={handleTabPress}
                favoritesCount={favorites.length}
              />
              <SafeAreaView edges={['bottom']} style={styles.bottomSafeArea} />
            </>
          ) : currentScreen === 'compensation' ? (
            /* COMPENSATION PLAN (Matching Website: Dealership, Commission, Promotion) */
            <>
              <Header
                cartCount={totalCartCount}
                onCartPress={() => navigateTo('cart')}
                onSearchSubmit={(q) => showToast(`Searching for "${q}"`)}
                onSearchPress={() => navigateTo('search')}
                activeSubTab="compensation"
                onSelectSubTab={(id) => {
                  setActiveSubTab(id);
                  if (id === 'home') {
                    handleNavigateHome();
                  } else if (id === 'about') {
                    Linking.openURL('https://global.atomy.com/menu.es?mid=a20101000000');
                  } else if (id === 'notices') {
                    navigateTo('notice');
                  } else if (id === 'compensation') {
                    // already on compensation
                  } else if (id === 'guide') {
                    navigateTo('guide');
                  } else if (id === 'seminars') {
                    navigateTo('seminars');
                  } else if (id === 'hub') {
                    navigateTo('hub');
                  } else {
                    showToast(`Switched view to ${id.toUpperCase()}`);
                  }
                }}
                onLogoPress={handleNavigateHome}
                onDropdownMenuPress={() => setIsCategoryModalOpen(true)}
              />
              <CompensationPlanPage
                onNavigateHome={handleNavigateHome}
                onNavigateBack={handleNavigateBack}
                onCartPress={() => navigateTo('cart')}
                cartCount={totalCartCount}
              />
              <BottomNavBar
                activeTab={activeBottomTab}
                onTabPress={handleTabPress}
                favoritesCount={favorites.length}
              />
              <SafeAreaView edges={['bottom']} style={styles.bottomSafeArea} />
            </>
          ) : currentScreen === 'guide' ? (
            /* MEMBER GUIDE (Matching Website: Join, Order, Delivery, Return) */
            <>
              <Header
                cartCount={totalCartCount}
                onCartPress={() => navigateTo('cart')}
                onSearchSubmit={(q) => showToast(`Searching for "${q}"`)}
                onSearchPress={() => navigateTo('search')}
                activeSubTab="guide"
                onSelectSubTab={(id) => {
                  setActiveSubTab(id);
                  if (id === 'home') {
                    handleNavigateHome();
                  } else if (id === 'about') {
                    Linking.openURL('https://global.atomy.com/menu.es?mid=a20101000000');
                  } else if (id === 'notices') {
                    navigateTo('notice');
                  } else if (id === 'compensation') {
                    navigateTo('compensation');
                  } else if (id === 'guide') {
                    // already on guide
                  } else if (id === 'seminars') {
                    navigateTo('seminars');
                  } else if (id === 'hub') {
                    navigateTo('hub');
                  } else {
                    showToast(`Switched view to ${id.toUpperCase()}`);
                  }
                }}
                onLogoPress={handleNavigateHome}
                onDropdownMenuPress={() => setIsCategoryModalOpen(true)}
              />
              <GuidePage
                onNavigateHome={handleNavigateHome}
                onNavigateBack={handleNavigateBack}
                onNavigateMembership={() => navigateTo('membership')}
              />
              <BottomNavBar
                activeTab={activeBottomTab}
                onTabPress={handleTabPress}
                favoritesCount={favorites.length}
              />
              <SafeAreaView edges={['bottom']} style={styles.bottomSafeArea} />
            </>
          ) : currentScreen === 'seminars' ? (
            /* SEMINARS & SUCCESS ACADEMY (Matching Website) */
            <>
              <Header
                cartCount={totalCartCount}
                onCartPress={() => navigateTo('cart')}
                onSearchSubmit={(q) => showToast(`Searching for "${q}"`)}
                onSearchPress={() => navigateTo('search')}
                activeSubTab="seminars"
                onSelectSubTab={(id) => {
                  setActiveSubTab(id);
                  if (id === 'home') {
                    handleNavigateHome();
                  } else if (id === 'about') {
                    Linking.openURL('https://global.atomy.com/menu.es?mid=a20101000000');
                  } else if (id === 'notices') {
                    navigateTo('notice');
                  } else if (id === 'compensation') {
                    navigateTo('compensation');
                  } else if (id === 'guide') {
                    navigateTo('guide');
                  } else if (id === 'seminars') {
                    // already on seminars
                  } else if (id === 'hub') {
                    navigateTo('hub');
                  } else {
                    showToast(`Switched view to ${id.toUpperCase()}`);
                  }
                }}
                onLogoPress={handleNavigateHome}
                onDropdownMenuPress={() => setIsCategoryModalOpen(true)}
              />
              <SeminarsPage
                currentUser={currentUser}
                isMember={isMember}
                onNavigateHome={handleNavigateHome}
                onNavigateBack={handleNavigateBack}
              />
              <BottomNavBar
                activeTab={activeBottomTab}
                onTabPress={handleTabPress}
                favoritesCount={favorites.length}
              />
              <SafeAreaView edges={['bottom']} style={styles.bottomSafeArea} />
            </>
          ) : currentScreen === 'hub' ? (
            /* ATOMY GLOBAL HUB (Matching Website: 5 Portals, Videos, Downloads) */
            <>
              <Header
                cartCount={totalCartCount}
                onCartPress={() => navigateTo('cart')}
                onSearchSubmit={(q) => showToast(`Searching for "${q}"`)}
                onSearchPress={() => navigateTo('search')}
                activeSubTab="hub"
                onSelectSubTab={(id) => {
                  setActiveSubTab(id);
                  if (id === 'home') {
                    handleNavigateHome();
                  } else if (id === 'about') {
                    Linking.openURL('https://global.atomy.com/menu.es?mid=a20101000000');
                  } else if (id === 'notices') {
                    navigateTo('notice');
                  } else if (id === 'compensation') {
                    navigateTo('compensation');
                  } else if (id === 'guide') {
                    navigateTo('guide');
                  } else if (id === 'seminars') {
                    navigateTo('seminars');
                  } else if (id === 'hub') {
                    // already on hub
                  } else {
                    showToast(`Switched view to ${id.toUpperCase()}`);
                  }
                }}
                onLogoPress={handleNavigateHome}
                onDropdownMenuPress={() => setIsCategoryModalOpen(true)}
              />
              <AtomyHubPage
                onNavigateHome={handleNavigateHome}
                onNavigateBack={handleNavigateBack}
              />
              <BottomNavBar
                activeTab={activeBottomTab}
                onTabPress={handleTabPress}
                favoritesCount={favorites.length}
              />
              <SafeAreaView edges={['bottom']} style={styles.bottomSafeArea} />
            </>
          ) : selectedCategory ? (
            /* DEDICATED CATEGORY PAGE (Personal Care, Beauty, Food, Health, etc.) */
            <>
              <CategoryPage
                categoryId={selectedCategory}
                isMember={isMember}
                favorites={favorites}
                onToggleFavorite={handleToggleFavorite}
                onAddToCart={handleAddToCart}
                onProductClick={handleOpenProductDetail}
                onSelectCategory={(catId) => {
                  const safeId = String(catId || 'personal_care');
                  setSelectedCategory(safeId);
                  showToast(`Browsing ${safeId.replace(/_/g, ' ').toUpperCase()}`);
                }}
                onNavigateHome={() => setSelectedCategory(null)}
                onNavigateBack={() => {
                  if (navHistory.length > 0) {
                    handleNavigateBack();
                  } else {
                    setSelectedCategory(null);
                  }
                }}
                onCartPress={() => navigateTo('cart')}
                cartCount={totalCartCount}
                onJoinMemberPress={() => navigateTo('membership')}
                onSearchPress={() => navigateTo('search')}
              />
              <BottomNavBar
                activeTab={activeBottomTab === 'home' ? null : activeBottomTab}
                onTabPress={handleTabPress}
                favoritesCount={favorites.length}
                recentlyViewedCount={recentlyViewed.length}
                isMember={isUserLoggedIn && isMember}
                membershipExpiryState={isUserLoggedIn && isMember ? membershipExpiryInfo?.status : null}
                isHomePage={false}
              />
              <SafeAreaView edges={['bottom']} style={styles.bottomSafeArea} />
            </>
          ) : (
            <>
              {/* 1. Header with Left Logos & Names, Right Search & Cart, and Down Sub-Nav links */}
              <Header
                cartCount={totalCartCount}
                onCartPress={() => navigateTo('cart')}
                onSearchSubmit={(q) => showToast(`Searching for "${q}"`)}
                onSearchPress={() => navigateTo('search')}
                activeSubTab={activeSubTab}
                onSelectSubTab={(id) => {
                  setActiveSubTab(id);
                  if (id === 'home') {
                    handleNavigateHome();
                  } else if (id === 'about') {
                    Linking.openURL('https://global.atomy.com/menu.es?mid=a20101000000');
                  } else if (id === 'notices') {
                    navigateTo('notice');
                  } else if (id === 'compensation') {
                    navigateTo('compensation');
                  } else if (id === 'guide') {
                    navigateTo('guide');
                  } else if (id === 'seminars') {
                    navigateTo('seminars');
                  } else if (id === 'hub') {
                    navigateTo('hub');
                  } else {
                    showToast(`Switched view to ${id.toUpperCase()}`);
                  }
                }}
                onLogoPress={handleNavigateHome}
                onDropdownMenuPress={() => setIsCategoryModalOpen(true)}
                onOpenRecentlyViewed={() => setIsRecentlyViewedModalOpen(true)}
                recentlyViewedCount={recentlyViewed.length}
                isMember={isMember}
              />

              {/* 1.1 Membership Pre-Expiry (2 days) & Post-Expiry Alert Banner */}
              <MembershipExpiryBanner
                membership={membershipData}
                onRenewPress={() => navigateTo('membership')}
              />

              {/* 2. Main Scrollable Page Body */}
              <ScrollView
                style={styles.mainScrollView}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                onScroll={handleHomeScroll}
                scrollEventThrottle={16}
                onMomentumScrollEnd={showBottomBarImmediate}
                onScrollEndDrag={(e) => {
                  const vy = e.nativeEvent?.velocity?.y;
                  if (vy === undefined || Math.abs(vy) < 0.05) {
                    showBottomBarImmediate();
                  }
                }}
              >
                {/* 2. Category Icons Strip */}
                <CategoryBar
                  selectedCategoryId={selectedCategory}
                  refreshKey={`${currentScreen}-${navHistory.length}`}
                  onSelectCategory={(catId) => {
                    if (catId === 'all_products') {
                      setSelectedCategory('all_products');
                    } else {
                      setSelectedCategory(catId);
                    }
                  }}
                />

                {/* 3. Ad Carousel Cards (Below Category Section) */}
                {SHOW_HERO_CAROUSEL && (
                  <HeroBannerCarousel
                    slides={HERO_SLIDES}
                    onSlidePress={(slide) => {
                      if (slide.productId) {
                        const prod = (allProducts || []).find((p) => p.id === slide.productId) || ALL_PRODUCTS.find((p) => p.id === slide.productId);
                        if (prod) {
                          navigateTo('product_detail', { product: prod });
                          return;
                        }
                      }
                      showToast(`Opened: ${slide.title}`);
                    }}
                    onOpenAllSlides={() => {
                      showToast('Browsing all 9 featured banners');
                    }}
                  />
                )}

                {/* 4. Bestsellers Section (Below Ad Carousel) */}
                <BestProductsSection
                  key={`best-${catalogVersion}`}
                  onAddToCart={handleAddToCart}
                  onProductClick={handleOpenProductDetail}
                  cartItems={cart}
                  favorites={favorites}
                  onToggleFavorite={handleToggleFavorite}
                  isMember={isMember}
                  onJoinMemberPress={() => navigateTo('membership')}
                />

                {/* 5. Atomy Absolute Skincare set (Brand Showcase + Banner) */}
                <BrandShowcaseSection
                  key={`skincare-${catalogVersion}`}
                  title="Absolute Skincare set"
                  subtitle="Recapture The Skin of Your Youth"
                  bannerImage={ABSOLUTE_SKINCARE_BANNER}
                  products={ABSOLUTE_SKINCARE_PRODUCTS}
                  onAddToCart={handleAddToCart}
                  onProductClick={handleOpenProductDetail}
                  cartItems={cart}
                  favorites={favorites}
                  onToggleFavorite={handleToggleFavorite}
                  onBannerPress={() => showToast('Opened Atomy Absolute Skincare Story')}
                  isMember={isMember}
                  onJoinMemberPress={() => navigateTo('membership')}
                />

                {/* 6. Atomy Food Essential */}
                <FoodEssentialSection
                  key={`food-${catalogVersion}`}
                  onAddToCart={handleAddToCart}
                  onProductClick={handleOpenProductDetail}
                  favorites={favorites}
                  onToggleFavorite={handleToggleFavorite}
                  isMember={isMember}
                  onJoinMemberPress={() => navigateTo('membership')}
                />

                {/* 7. More Products For You (All Products, 2 per row, reveal on scroll) */}
                <MoreProductsSection
                  key={`more-products-${catalogVersion}`}
                  onAddToCart={handleAddToCart}
                  onProductClick={handleOpenProductDetail}
                  cartItems={cart}
                  favorites={favorites}
                  onToggleFavorite={handleToggleFavorite}
                  isMember={isMember}
                  onJoinMemberPress={() => navigateTo('membership')}
                  registerScrollListener={(fn) => {
                    moreProductsScrollListenerRef.current = fn;
                  }}
                />

                {/* EXACT AUTHENTIC WEBSITE LANDING PAGE SECTIONS SEQUENCE */}
                {SHOW_LANDING_SECTIONS_BELOW_CATEGORIES && (
                  <>
                    {/* 5. Atomy India Hair & Body Essential */}
                    <HairBodySection
                      key={`hair-${catalogVersion}`}
                      onAddToCart={handleAddToCart}
                      onProductClick={handleOpenProductDetail}
                      favorites={favorites}
                      onToggleFavorite={handleToggleFavorite}
                      isMember={isMember}
                      onJoinMemberPress={() => navigateTo('membership')}
                    />

                    {/* 7. Promotional Wide Banner: User Guide */}
                    <PromoBannerStrip
                      image={USER_GUIDE_BANNER}
                      text="User Guide"
                      onPress={() => showToast('Opening Atomy Member User Guide')}
                    />

                    {/* 9. Promotional Wide Banner: Resource Material */}
                    <PromoBannerStrip
                      image={RESOURCE_MATERIAL_BANNER}
                      text="Resource Material"
                      onPress={() => showToast('Opening Atomy Resource Material')}
                    />

                    {/* 10. Atomy India Health Essential (Brand Showcase + Banner) */}
                    <BrandShowcaseSection
                      key={`health-${catalogVersion}`}
                      title={"Health\nEssential"}
                      subtitle="Your Daily Dose of Exceptional Health"
                      bannerImage={HEALTH_ESSENTIAL_BANNER}
                      products={HEALTH_ESSENTIAL_PRODUCTS}
                      onAddToCart={handleAddToCart}
                      onProductClick={handleOpenProductDetail}
                      cartItems={cart}
                      favorites={favorites}
                      onToggleFavorite={handleToggleFavorite}
                      onBannerPress={() => showToast('Opened Health Essential Story')}
                      isMember={isMember}
                      onJoinMemberPress={() => navigateTo('membership')}
                    />

                    {/* 11. Atomy India GSGS Product */}
                    <GsgsSection
                      key={`gsgs-${catalogVersion}`}
                      onAddToCart={handleAddToCart}
                      onProductClick={handleOpenProductDetail}
                      favorites={favorites}
                      onToggleFavorite={handleToggleFavorite}
                      isMember={isMember}
                      onJoinMemberPress={() => navigateTo('membership')}
                    />
                  </>
                )}

                {/* 12. Notice Strip Ticker */}
                <NoticeTicker
                  onNoticePress={() => navigateTo('notice')}
                />
              </ScrollView>

              {/* 3. Fixed Animated Bottom Bar: Home, Menu, Recently View, Favorites, Profile */}
              <Animated.View
                style={[
                  styles.bottomBarAnimatedWrapper,
                  {
                    transform: [
                      {
                        translateY: bottomBarAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, 95],
                        }),
                      },
                    ],
                    opacity: bottomBarAnim.interpolate({
                      inputRange: [0, 0.7, 1],
                      outputRange: [1, 0.6, 0],
                    }),
                  },
                ]}
              >
                <BottomNavBar
                  activeTab={activeBottomTab}
                  onTabPress={handleTabPress}
                  favoritesCount={favorites.length}
                  recentlyViewedCount={recentlyViewed.length}
                  isMember={isUserLoggedIn && isMember}
                  membershipExpiryState={isUserLoggedIn && isMember ? membershipExpiryInfo?.status : null}
                  isHomePage={true}
                />
                <SafeAreaView edges={['bottom']} style={styles.bottomSafeArea} />
              </Animated.View>
            </>
          )}

          {/* 4. Category / Menu Drawer Modal */}
          <CategoryDrawerModal
            visible={isCategoryModalOpen}
            onClose={() => setIsCategoryModalOpen(false)}
            isMember={isMember}
            isUserLoggedIn={isUserLoggedIn}
            onOpenSignIn={(mode, notice) => {
              setAuthInitialMode(mode || 'signin');
              setAuthNotice(notice || null);
              setCurrentScreen('profile');
              setActiveBottomTab('profile');
              setSelectedCategory(null);
            }}
            onSelectCategory={(catId) => {
              setSelectedCategory(catId);
              navigateTo('home', { category: catId });
              showToast(`Browsing category: ${catId.toUpperCase()}`);
            }}
            onNavigateQuickOrder={() => {
              navigateTo('quick_order');
            }}
            onNavigateOrderDelivery={() => {
              navigateTo('order_delivery');
            }}
            onNavigateAboutUs={() => {
              navigateTo('about_us');
            }}
            onNavigateFindCentre={() => {
              navigateTo('find_centre');
            }}
            onNavigateCustomerSupport={() => {
              navigateTo('customer_support');
            }}
            onNavigateFavorites={() => {
              navigateTo('favorites');
            }}
            onNavigateFaq={() => {
              navigateTo('faq');
            }}
            onNavigateNotice={() => {
              navigateTo('notice');
            }}
            onNavigateCompany={() => {
              Linking.openURL('https://global.atomy.com/menu.es?mid=a20101000000');
            }}
            onOpenMembership={() => {
              navigateTo('membership');
            }}
            favoritesCount={favorites.length}
            recentlyViewedCount={recentlyViewed.length}
            membershipExpiryState={membershipExpiryInfo?.status}
            onBottomTabPress={handleTabPress}
          />
        </View>

        {/* 6. Promotional Floating Ad (Card & Modal, syncs live with MySQL / Admin) */}
        <FloatingAdModal
          visible={isAdOpen}
          showFloatingCard={currentScreen === 'home' && !selectedCategory}
          scrollAnim={bottomBarAnim}
          adConfig={adConfig}
          onOpenModal={() => setIsAdOpen(true)}
          onClose={handleCloseAd}
          onAddToCart={(item) => {
            handleAddToCart(item);
            handleCloseAd(false);
          }}
          onOrderNow={(item) => {
            const buyItem = {
              ...item,
              image: item.image || item.img,
              qty: 1,
            };
            if (!isUserLoggedIn) {
              setPendingOrderAction({ type: 'buynow', items: [buyItem] });
              setAuthNotice('Please sign in or register to place your order with Atomy India.');
              setAuthInitialMode('signin');
              navigateTo('signin');
              handleCloseAd(false);
              return;
            }
            setCheckoutItems([buyItem]);
            navigateTo('payment_summary');
            handleCloseAd(false);
          }}
        />

        {/* 8. Recently Viewed Products Drawer Modal */}
        <RecentlyViewedModal
          visible={isRecentlyViewedModalOpen}
          onClose={() => setIsRecentlyViewedModalOpen(false)}
          items={recentlyViewed}
          side={currentScreen === 'home' && !isCategoryModalOpen && !selectedCategory ? 'left' : 'right'}
          onProductClick={(prod) => {
            setIsRecentlyViewedModalOpen(false);
            setIsCategoryModalOpen(false);
            handleOpenProductDetail(prod);
          }}
          onAddToCart={(prod) => {
            handleAddToCart(prod);
          }}
          onRemoveItem={handleRemoveRecentlyViewedItem}
          onClearAll={handleClearRecentlyViewed}
          isMember={isMember}
        />
        {/* Modern Interactive Toast Notification (Matching Web View) */}
        {toast && (
          <View style={styles.webStyleToastCard}>
            <View style={styles.toastLeftGroup}>
              <View
                style={[
                  styles.toastIconBadge,
                  toast.type === 'cart'
                    ? styles.toastBadgeCart
                    : toast.type === 'favorite'
                      ? styles.toastBadgeFavorite
                      : toast.type === 'auth'
                        ? styles.toastBadgeAuth
                        : toast.type === 'order' || toast.type === 'success'
                          ? styles.toastBadgeSuccess
                          : styles.toastBadgeInfo,
                ]}
              >
                <Ionicons
                  name={
                    toast.type === 'cart'
                      ? 'cart'
                      : toast.type === 'favorite'
                        ? 'heart'
                        : toast.type === 'auth'
                          ? 'person'
                          : toast.type === 'order' || toast.type === 'success'
                            ? 'checkmark'
                            : 'information-circle'
                  }
                  size={18}
                  color="#FFFFFF"
                />
              </View>

              <View style={styles.toastTextGroup}>
                <Text style={styles.toastTitleText} numberOfLines={1}>
                  {toast.title || 'Notification'}
                </Text>
                {toast.message ? (
                  <Text style={styles.toastMessageText} numberOfLines={1}>
                    {toast.message}
                  </Text>
                ) : null}
              </View>
            </View>

            <View style={styles.toastRightGroup}>
              {toast.actionLabel && toast.onAction && (
                <TouchableOpacity
                  style={styles.toastActionBtn}
                  activeOpacity={0.8}
                  onPress={() => {
                    const action = toast.onAction;
                    setToast(null);
                    action();
                  }}
                >
                  <Text style={styles.toastActionText}>{toast.actionLabel}</Text>
                  <Ionicons name="arrow-forward" size={13} color="#FFFFFF" />
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.toastCloseBtn}
                activeOpacity={0.7}
                onPress={() => setToast(null)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={13} color="#475569" />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  topSafeArea: {
    backgroundColor: COLORS.primary, // Solid Atomy Cyan Blue
  },
  topSafeAreaCart: {
    backgroundColor: '#FFFFFF',
  },
  bottomSafeArea: {
    backgroundColor: 'transparent',
  },
  mainScrollView: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    paddingBottom: 64,
  },
  bottomBarAnimatedWrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    backgroundColor: '#FFFFFF',
  },
  filteredSection: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 18,
    paddingHorizontal: 14,
  },
  filteredHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  filteredTitleCol: {
    flex: 1,
    alignItems: 'center',
    marginRight: 8,
  },
  filteredTitle: {
    fontSize: 22.5,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  filteredSubtitle: {
    fontSize: 13.5,
    color: '#111827',
    marginTop: 3,
    textAlign: 'center',
  },
  clearFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  clearFilterText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  gridItemWrapper: {
    width: '48.5%',
  },
  // Modern Interactive Web-Style Toast Notification Styles (Compact & Theme-Aligned)
  webStyleToastCard: {
    position: 'absolute',
    bottom: 78,
    alignSelf: 'center',
    width: '92%',
    minWidth: 280,
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 11,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 10,
    zIndex: 999999,
  },
  toastLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
    minWidth: 0,
    marginRight: 10,
  },
  toastIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  toastBadgeCart: {
    backgroundColor: '#10B981',
  },
  toastBadgeFavorite: {
    backgroundColor: '#F43F5E',
  },
  toastBadgeAuth: {
    backgroundColor: '#08267E',
  },
  toastBadgeSuccess: {
    backgroundColor: '#10B981',
  },
  toastBadgeInfo: {
    backgroundColor: '#08267E',
  },
  toastTextGroup: {
    flexShrink: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  toastTitleText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.2,
    lineHeight: 19,
  },
  toastMessageText: {
    fontSize: 12.5,
    color: '#475569',
    marginTop: 2,
    lineHeight: 17,
  },
  toastRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  toastActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#08267E',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    shadowColor: '#08267E',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.28,
    shadowRadius: 4,
    elevation: 2,
  },
  toastActionText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  toastCloseBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
