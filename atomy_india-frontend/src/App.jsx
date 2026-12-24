import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { ArrowLeft, ChevronRight, Home, ShoppingCart, Heart, User, Check, X, ArrowRight } from 'lucide-react';
import Header from './components/Header/Header';
import HeroSlider from './components/HeroSlider/HeroSlider';
import CategoryBar from './components/Categories/CategoryBar';
import BestProductsSection from './components/ProductSections/BestProductsSection';
import HairBodySection from './components/ProductSections/HairBodySection';
import BrandShowcaseSection from './components/ProductSections/BrandShowcaseSection';
import FoodEssentialSection from './components/ProductSections/FoodEssentialSection';
import GsgsSection from './components/ProductSections/GsgsSection';
import PromoBannerStrip from './components/Banners/PromoBannerStrip';
import NoticeTicker from './components/Notice/NoticeTicker';
import FloatingToolbar from './components/FloatingToolbar/FloatingToolbar';
import Footer from './components/Footer/Footer';
import CartDrawer from './components/Cart/CartDrawer';
import CartPage from './components/Cart/CartPage';
import CategoryPage from './components/CategoryPage/CategoryPage';
import CheckoutModal from './components/Checkout/CheckoutModal';
import TrackingModal from './components/Tracking/TrackingModal';
import SignInPage from './components/Auth/SignInPage';
import SignOutConfirmModal from './components/Auth/SignOutConfirmModal';
import CustomerProfilePage from './components/Profile/CustomerProfilePage';
import ProductDetailPage from './components/ProductDetail/ProductDetailPage';
import FavoritesPage from './components/Favorites/FavoritesPage';
import OrderHistoryPage from './components/Orders/OrderHistoryPage';
import ContactCentrePage from './components/ContactCentre/ContactCentrePage';
import OrderSheetPage from './components/OrderSheet/OrderSheetPage';
import RecentlyViewedDrawer from './components/RecentlyViewed/RecentlyViewedDrawer';
import QuickOrderPage from './components/QuickOrder/QuickOrderPage';
import NewLaunchBadge from './components/Promotions/NewLaunchBadge';
import FloatingReviewVideos from './components/Reviews/FloatingReviewVideos';
import { clearAdSuppressionForLogin } from './services/adPromotionService';
import NoticePage from './components/Notice/NoticePage';
import CompensationPlanPage from './components/Compensation/CompensationPlanPage';
import AboutPage from './components/About/AboutPage';
import GuidePage from './components/Guide/GuidePage';
import SeminarsPage from './components/Seminars/SeminarsPage';
import AtomyHubPage from './components/AtomyHub/AtomyHubPage';
import {
  ABSOLUTE_SKINCARE_BANNER,
  ABSOLUTE_SKINCARE_PRODUCTS,
  USER_GUIDE_BANNER,
  RESOURCE_MATERIAL_BANNER,
  HEALTH_ESSENTIAL_BANNER,
  HEALTH_ESSENTIAL_PRODUCTS,
  ALL_CATALOG_PRODUCTS
} from './data/mockData';
import { onCatalogUpdate, syncCatalogFromBackend, setCustomerDeliveryPincode } from './services/catalogSyncService';
import { subscribeLiveSync } from './services/liveSyncService';
import { detectCustomerLiveLocation } from './services/locationService';
import MembershipModal from './components/Membership/MembershipModal';
import MembershipPage from './components/Membership/MembershipPage';
import MembershipPaymentPage from './components/Membership/MembershipPaymentPage';
import MembershipExpiryBanner, { getMembershipExpiryInfo } from './components/Membership/MembershipExpiryBanner';
import { isUserMember, calculateProductPricing, verifyUserMembershipWithBackend, fetchFullMembershipStatusWithBackend } from './services/membershipService';
import { recordProductAddedToCart, recordProductPurchased } from './services/productStatsService';
import { updateCustomerProfile, getCustomerProfile, fetchRatingsSummary } from './services/api';
import './App.css';

// Parse current browser URL into route state
const parseRouteFromLocation = () => {
  if (typeof window === 'undefined') return { view: 'home' };
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const search = new URLSearchParams(window.location.search);

  if (path === '/membership-payment' || path === '/membership-checkout') {
    const plan = search.get('plan') || 'MONTHLY';
    return { view: 'membership-payment', plan };
  }
  if (path === '/membership' || path === '/distributor-membership' || path === '/join-membership') return { view: 'membership' };
  if (path === '/quick-order' || path === '/quickorder') return { view: 'quick-order' };
  if (path === '/order-sheet' || path === '/ordersheet' || path === '/checkout') return { view: 'order-sheet' };
  if (path === '/cart' || path === '/shopping-cart') return { view: 'cart' };
  if (path === '/favorites' || path === '/wishlist') return { view: 'favorites' };
  if (path === '/profile' || path === '/my-account' || path === '/account') return { view: 'profile' };
  if (path === '/signin' || path === '/login') {
    const mode = search.get('mode') || 'signin';
    return { view: 'signin', authMode: mode };
  }
  if (path === '/signup' || path === '/register') return { view: 'signin', authMode: 'signup' };
  if (path === '/orders' || path === '/my-orders' || path === '/tracking' || path === '/track') return { view: 'orders' };
  if (path === '/contact' || path === '/contact-us') return { view: 'contact' };
  if (path === '/about-atomy') {
    if (typeof window !== 'undefined') {
      window.location.replace('https://global.atomy.com/menu.es?mid=a20101000000');
    }
    return { view: 'about-us' };
  }
  if (path === '/about' || path === '/about-us' || path === '/cst/main' || path === '/cst') return { view: 'about-us' };
  if (path === '/notice' || path === '/notices') return { view: 'notice' };
  if (path === '/compensation' || path === '/compensation-plan') return { view: 'compensation' };
  if (path === '/guide' || path === '/user-guide') return { view: 'guide' };
  if (path === '/seminars' || path === '/seminar') return { view: 'seminars' };
  if (path === '/hub' || path === '/atomy-hub') return { view: 'hub' };

  if (path === '/category' || path.startsWith('/category/')) {
    const catId = search.get('id') || path.split('/')[2] || 'health';
    return { view: 'category', categoryId: catId };
  }

  if (path === '/product' || path.startsWith('/product/')) {
    const prodId = search.get('id') || path.split('/')[2];
    const tab = search.get('tab') || 'details';
    return { view: 'product', productId: prodId, tab };
  }

  return { view: 'home' };
};

// Map view state to clean standard URL pathname
const getUrlForView = (view, extra = {}) => {
  switch (view) {
    case 'membership-payment': return extra.plan ? `/membership-payment?plan=${encodeURIComponent(extra.plan)}` : '/membership-payment';
    case 'membership': return '/membership';
    case 'quick-order': return '/quick-order';
    case 'order-sheet': return '/order-sheet';
    case 'cart': return '/cart';
    case 'profile': return '/profile';
    case 'signin': return extra.authMode === 'signup' ? '/signin?mode=signup' : '/signin';
    case 'favorites': return '/favorites';
    case 'orders': return '/orders';
    case 'contact': return '/contact';
    case 'about-us':
    case 'about': return '/about-us';
    case 'notice': return '/notice';
    case 'compensation': return '/compensation';
    case 'guide': return '/guide';
    case 'seminars': return '/seminars';
    case 'hub': return '/hub';
    case 'category': return extra.categoryId ? `/category?id=${encodeURIComponent(extra.categoryId)}` : '/category';
    case 'product': {
      const pId = extra.product?.id || extra.productId;
      const tabParam = extra.tab && extra.tab !== 'details' ? `&tab=${encodeURIComponent(extra.tab)}` : '';
      return pId ? `/product?id=${encodeURIComponent(pId)}${tabParam}` : '/product';
    }
    case 'home':
    default: return '/';
  }
};

const getViewTitle = (view, catId, prod) => {
  switch (view) {
    case 'membership-payment': return 'Distributor Membership Checkout';
    case 'membership': return 'Atomy Distributor Membership';
    case 'quick-order': return 'Quick Order';
    case 'order-sheet': return 'Order Sheet & Payment';
    case 'cart': return 'Shopping Cart';
    case 'profile': return 'My Account & Customer Profile';
    case 'signin': return 'Member Sign In';
    case 'favorites': return 'Wishlist & Favorites';
    case 'orders': return 'Order History';
    case 'contact': return 'Customer Support';
    case 'about-us':
    case 'about': return 'About Us - Customer Happiness Center';
    case 'notice': return 'Notices & Announcements';
    case 'compensation': return 'Compensation Plan';
    case 'guide': return 'Member Guide';
    case 'seminars': return 'Seminars & Academy';
    case 'hub': return 'AtomyHUB Media';
    case 'category': return catId ? `${catId.charAt(0).toUpperCase() + catId.slice(1)} Mall` : 'Category';
    case 'product': return prod?.name || 'Product Details';
    default: return 'Shopping Mall';
  }
};

// Load persisted session navigation history or initialize with home fallback
const getInitialNavHistory = () => {
  const initial = parseRouteFromLocation();
  try {
    const saved = sessionStorage.getItem('atomy_nav_history');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch { }

  if (initial.view === 'home') {
    return [{ view: 'home', categoryId: 'health', product: null }];
  }
  return [
    { view: 'home', categoryId: 'health', product: null },
    { view: initial.view, categoryId: initial.categoryId || 'health', product: null }
  ];
};

export default function App() {
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('atomy_customer_cart');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch { }
    return [];
  });
  // Isolated instant Buy Now item that does not pollute or persist into the shopping cart
  const [buyNowItem, setBuyNowItem] = useState(() => {
    try {
      const saved = sessionStorage.getItem('atomy_buy_now_item');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Disable text copying across the site (except inside editable input/textarea)
  useEffect(() => {
    const handleCopy = (e) => {
      const activeEl = document.activeElement;
      const target = e.target;
      const isInput = (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) ||
                      (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.isContentEditable));
      if (!isInput) {
        e.preventDefault();
      }
    };
    document.addEventListener('copy', handleCopy);
    return () => document.removeEventListener('copy', handleCopy);
  }, []);

  // Keep localStorage in sync for shopping cart items across refreshes and page reloads
  useEffect(() => {
    try {
      if (Array.isArray(cart) && cart.length > 0) {
        localStorage.setItem('atomy_customer_cart', JSON.stringify(cart));
      } else {
        localStorage.removeItem('atomy_customer_cart');
      }
    } catch { }
  }, [cart]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isTrackingOpen, setIsTrackingOpen] = useState(false);
  const [trackingOrderId, setTrackingOrderId] = useState('');
  const [isRecentlyViewedOpen, setIsRecentlyViewedOpen] = useState(false);

  const [toast, setRawToast] = useState(null);
  const toastTimeoutRef = useRef(null);

  // Initialize view from URL if present
  const initialRoute = useMemo(() => parseRouteFromLocation(), []);
  const [currentView, setCurrentView] = useState(initialRoute.view);

  // Keep sessionStorage in sync for Buy Now item across refreshes on /order-sheet
  useEffect(() => {
    try {
      if (buyNowItem) {
        sessionStorage.setItem('atomy_buy_now_item', JSON.stringify(buyNowItem));
      } else {
        sessionStorage.removeItem('atomy_buy_now_item');
      }
    } catch {}
  }, [buyNowItem]);

  // When user leaves /order-sheet without ordering, automatically clear buyNowItem
  useEffect(() => {
    if (currentView !== 'order-sheet' && buyNowItem) {
      setBuyNowItem(null);
    }
  }, [currentView]);
  const [authMode, setAuthMode] = useState(initialRoute.authMode || 'signin');
  const [selectedCategory, setSelectedCategory] = useState(initialRoute.categoryId || 'health');
  const [selectedMembershipPlan, setSelectedMembershipPlan] = useState(initialRoute.plan || 'MONTHLY');
  const [selectedProductTab, setSelectedProductTab] = useState(initialRoute.tab || 'details');
  const [selectedProduct, setSelectedProduct] = useState(() => {
    if (initialRoute.productId && ALL_CATALOG_PRODUCTS) {
      return ALL_CATALOG_PRODUCTS.find(p => p.id === initialRoute.productId) || ALL_CATALOG_PRODUCTS[0];
    }
  });

  // Live catalog synchronization with Spring Boot backend & Admin updates
  const [, setCatalogVersion] = useState(0);

  useEffect(() => {
    // 1. Initial live catalog fetch
    syncCatalogFromBackend().then(() => {
      setCatalogVersion(v => v + 1);
    });

    // 2. High-precision GPS auto-detection on first visit
    try {
      const alreadyDetected = localStorage.getItem('atomy_location_autodetected_v2');
      if (!alreadyDetected) {
        detectCustomerLiveLocation().then(() => {
          setCatalogVersion(v => v + 1);
        });
      }
    } catch { }

    const unsubscribe = onCatalogUpdate((updatedProd) => {
      setCatalogVersion(v => v + 1);
      setSelectedProduct(prev => {
        if (prev && updatedProd && String(prev.id) === String(updatedProd.id)) {
          return { ...prev, ...updatedProd };
        }
        return prev;
      });
    });

    const unsubscribeLiveSync = subscribeLiveSync((event) => {
      if (!event?.type) return;
      if (event.type === 'PRODUCT_UPDATED' || event.type === 'INVENTORY_UPDATED') {
        syncCatalogFromBackend().then(() => {
          setCatalogVersion(v => v + 1);
        });
      } else if (
        event.type === 'NOTICE_UPDATED' ||
        event.type === 'PROMOTION_UPDATED' ||
        event.type === 'ORDER_UPDATED' ||
        event.type === 'COUPON_UPDATED' ||
        event.type === 'MEMBERSHIP_UPDATED'
      ) {
        setCatalogVersion(v => v + 1);
      }
    });

    return () => {
      unsubscribe();
      unsubscribeLiveSync();
    };
  }, []);

  // Track session navigation history stack for in-app "Back" navigation
  const [navigationHistory, setNavigationHistory] = useState(() => getInitialNavHistory());

  // Centralized navigate function that synchronizes React state, URL, and session history
  const navigateTo = useCallback((view, extra = {}) => {
    if (view === 'about-atomy' || view === 'about') {
      window.open('https://global.atomy.com/menu.es?mid=a20101000000', '_blank', 'noopener,noreferrer');
      return;
    }
    const targetUrl = getUrlForView(view, extra);

    setNavigationHistory(prev => {
      const last = prev[prev.length - 1];
      if (last && last.view === view && last.categoryId === (extra.categoryId || selectedCategory) && last.product?.id === (extra.product?.id || selectedProduct?.id)) {
        return prev;
      }
      const newStack = [...prev, {
        view,
        categoryId: extra.categoryId || selectedCategory,
        product: extra.product || (extra.productId && ALL_CATALOG_PRODUCTS ? ALL_CATALOG_PRODUCTS.find(p => p.id === extra.productId) : null) || selectedProduct
      }];
      try {
        sessionStorage.setItem('atomy_nav_history', JSON.stringify(newStack));
      } catch { }
      return newStack;
    });

    // Update browser URL
    const currentPathWithQuery = window.location.pathname + window.location.search;
    if (currentPathWithQuery !== targetUrl) {
      window.history.pushState({ view, ...extra }, '', targetUrl);
    }

    if (extra.categoryId) setSelectedCategory(extra.categoryId);
    if (extra.plan) setSelectedMembershipPlan(extra.plan);
    if (extra.product) setSelectedProduct(extra.product);
    else if (extra.productId && ALL_CATALOG_PRODUCTS) {
      const found = ALL_CATALOG_PRODUCTS.find(p => p.id === extra.productId);
      if (found) setSelectedProduct(found);
    }

    setCurrentView(view);
    window.scrollTo(0, 0);
  }, [selectedCategory, selectedProduct]);

  // Modern interactive toast notification controller with "Visit Cart" / Action button
  const dismissToast = useCallback(() => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setRawToast(null);
  }, []);

  const showToast = useCallback((toastInput) => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    if (!toastInput) {
      setRawToast(null);
      return;
    }

    let toastObj;
    if (typeof toastInput === 'string') {
      const lower = toastInput.toLowerCase();
      if (lower.includes('cart')) {
        toastObj = {
          title: 'Item added to cart',
          message: toastInput,
          type: 'cart',
          actionLabel: 'Visit Cart',
          onAction: () => {
            setIsCartOpen(false);
            navigateTo('cart');
          },
          duration: 3500
        };
      } else if (lower.includes('sign in') || lower.includes('sign up') || lower.includes('auth')) {
        toastObj = {
          title: 'Sign In Required',
          message: toastInput,
          type: 'auth',
          actionLabel: 'Sign In',
          onAction: () => navigateTo('signin'),
          duration: 2000
        };
      } else if (lower.includes('favorite') || lower.includes('wishlist')) {
        toastObj = {
          title: 'Wishlist Updated',
          message: toastInput,
          type: 'favorite',
          actionLabel: 'View Wishlist',
          onAction: () => navigateTo('favorites'),
          duration: 2000
        };
      } else if (lower.includes('order')) {
        toastObj = {
          title: 'Order Status',
          message: toastInput,
          type: 'order',
          actionLabel: 'View Orders',
          onAction: () => navigateTo('orders'),
          duration: 2500
        };
      } else {
        toastObj = {
          title: 'Notification',
          message: toastInput,
          type: 'info',
          duration: 2000
        };
      }
    } else {
      toastObj = {
        title: toastInput.title || 'Notification',
        message: toastInput.message || '',
        type: toastInput.type || 'info',
        actionLabel: toastInput.actionLabel || toastInput.actionText,
        onAction: toastInput.onAction,
        duration: toastInput.duration || 2000
      };
    }

    setRawToast(toastObj);

    toastTimeoutRef.current = setTimeout(() => {
      setRawToast(null);
    }, toastObj.duration || 2000);
  }, [navigateTo]);

  const setToast = showToast;

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, []);

  const renderToast = () => {
    if (!toast) return null;

    const getIcon = () => {
      switch (toast.type) {
        case 'cart':
          return (
            <div className="toast-icon-badge toast-badge-cart">
              <ShoppingCart size={18} strokeWidth={2.4} />
            </div>
          );
        case 'favorite':
          return (
            <div className="toast-icon-badge toast-badge-favorite">
              <Heart size={18} fill="#ffffff" strokeWidth={2} />
            </div>
          );
        case 'auth':
          return (
            <div className="toast-icon-badge toast-badge-auth">
              <User size={18} strokeWidth={2.4} />
            </div>
          );
        case 'order':
        case 'success':
          return (
            <div className="toast-icon-badge toast-badge-success">
              <Check size={18} strokeWidth={2.8} />
            </div>
          );
        default:
          return (
            <div className="toast-icon-badge toast-badge-info">
              <Check size={18} strokeWidth={2.5} />
            </div>
          );
      }
    };

    return (
      <div
        className={`toast-notification-card toast-type-${toast.type || 'info'}`}
        role="alert"
        aria-live="polite"
      >
        <div className="toast-left-group">
          {getIcon()}
          <div className="toast-text-group">
            <div className="toast-title-text">{toast.title || 'Notification'}</div>
            {toast.message && (
              <div className="toast-message-text" title={toast.message}>
                {toast.message}
              </div>
            )}
          </div>
        </div>

        <div className="toast-right-group">
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              className="toast-action-btn"
              onClick={() => {
                const action = toast.onAction;
                dismissToast();
                action();
              }}
            >
              <span>{toast.actionLabel}</span>
              <ArrowRight size={14} strokeWidth={2.5} />
            </button>
          )}

          <button
            type="button"
            className="toast-close-btn"
            onClick={dismissToast}
            aria-label="Dismiss notification"
          >
            <X size={15} strokeWidth={2.4} />
          </button>
        </div>
      </div>
    );
  };

  // Centralized Back navigation: redirects to previous view without ever exiting the URL/app
  const handleGoBack = useCallback(() => {
    setNavigationHistory(prev => {
      if (prev.length > 1) {
        const newStack = prev.slice(0, -1);
        const prevTarget = newStack[newStack.length - 1] || { view: 'home', categoryId: 'health', product: null };
        try {
          sessionStorage.setItem('atomy_nav_history', JSON.stringify(newStack));
        } catch { }

        const targetUrl = getUrlForView(prevTarget.view, prevTarget);
        window.history.pushState({ view: prevTarget.view, ...prevTarget }, '', targetUrl);

        if (prevTarget.categoryId) setSelectedCategory(prevTarget.categoryId);
        if (prevTarget.product) setSelectedProduct(prevTarget.product);
        setCurrentView(prevTarget.view);
        window.scrollTo(0, 0);
        return newStack;
      }

      // If at base of stack, safely redirect to home without exiting the application URL
      const homeTarget = { view: 'home', categoryId: 'health', product: null };
      const homeStack = [homeTarget];
      try {
        sessionStorage.setItem('atomy_nav_history', JSON.stringify(homeStack));
      } catch { }

      const homeUrl = getUrlForView('home');
      window.history.pushState({ view: 'home' }, '', homeUrl);
      setCurrentView('home');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return homeStack;
    });
  }, []);

  // Listen to browser Back/Forward (popstate) buttons seamlessly
  useEffect(() => {
    // Sync initial state in history
    const initial = parseRouteFromLocation();
    window.history.replaceState({ view: initial.view }, '', window.location.pathname + window.location.search);

    const handlePopState = () => {
      const route = parseRouteFromLocation();
      setCurrentView(route.view);
      if (route.authMode) setAuthMode(route.authMode);
      if (route.categoryId) setSelectedCategory(route.categoryId);
      if (route.plan) setSelectedMembershipPlan(route.plan);
      if (route.tab) setSelectedProductTab(route.tab);
      if (route.productId && ALL_CATALOG_PRODUCTS) {
        const prod = ALL_CATALOG_PRODUCTS.find(p => p.id === route.productId) || ALL_CATALOG_PRODUCTS[0];
        if (prod) setSelectedProduct(prod);
      }

      setNavigationHistory(prev => {
        if (prev.length > 1 && prev[prev.length - 2]?.view === route.view) {
          const updated = prev.slice(0, -1);
          try { sessionStorage.setItem('atomy_nav_history', JSON.stringify(updated)); } catch { }
          return updated;
        }
        const updated = [...prev, { view: route.view, categoryId: route.categoryId || 'health', product: null }];
        try { sessionStorage.setItem('atomy_nav_history', JSON.stringify(updated)); } catch { }
        return updated;
      });

      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    window.addEventListener('popstate', handlePopState);
    fetchRatingsSummary();
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = localStorage.getItem('atomy_favorites');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('atomy_favorites', JSON.stringify(favorites));
    } catch { }
  }, [favorites]);

  const [recentlyViewed, setRecentlyViewed] = useState(() => {
    try {
      const demoCleared = localStorage.getItem('atomy_rv_demo_cleared');
      if (!demoCleared) {
        localStorage.setItem('atomy_rv_demo_cleared', 'true');
        localStorage.removeItem('atomy_recently_viewed');
        return [];
      }
      const saved = localStorage.getItem('atomy_recently_viewed');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('atomy_recently_viewed', JSON.stringify(recentlyViewed));
    } catch { }
  }, [recentlyViewed]);

  // Current authenticated customer state
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('atomy_current_user');
      if (saved) {
        return JSON.parse(saved);
      }
      return null;
    } catch {
      return null;
    }
  });

  const [placedOrders, setPlacedOrders] = useState(() => {
    try {
      if (typeof window !== 'undefined' && localStorage.getItem('atomy_orders_purged_v5') !== 'true') {
        localStorage.setItem('atomy_orders_purged_v5', 'true');
        localStorage.removeItem('atomy_placed_orders');
        localStorage.removeItem('atomy_admin_orders');
        localStorage.removeItem('@atomy_mobile_placed_orders');
        return [];
      }
      const saved = localStorage.getItem('atomy_placed_orders');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(o =>
            !o.orderId?.includes('4854') &&
            !o.orderId?.startsWith('ORD-20261005') &&
            !o.orderId?.startsWith('ORD-20261008-3800') &&
            !o.orderId?.startsWith('ORD-20261008-1863') &&
            !o.orderId?.startsWith('ORD-20261105') &&
            !o.orderId?.includes('3207') &&
            !o.customerName?.toLowerCase().includes('gopal') &&
            !o.customerEmail?.toLowerCase().includes('mn7878') &&
            !o.orderId?.toUpperCase().includes('DEMO') &&
            !o.orderId?.toUpperCase().includes('TEST') &&
            !o.customerName?.toLowerCase().includes('test') &&
            !o.recipient?.toLowerCase().includes('test') &&
            !o.customerEmail?.toLowerCase().includes('example.com') &&
            !o.customerEmail?.toLowerCase().includes('test')
          );
        }
      }
      return [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('atomy_placed_orders', JSON.stringify(placedOrders));
    } catch { }
  }, [placedOrders]);

  // Synchronize authenticated customer profile with backend database
  useEffect(() => {
    if (!currentUser?.email) return;
    let isMounted = true;
    getCustomerProfile(currentUser.email).then((remoteCustomer) => {
      if (!isMounted || !remoteCustomer) return;
      setCurrentUser((prev) => {
        if (!prev) return prev;
        const merged = {
          ...prev,
          name: remoteCustomer.fullName || remoteCustomer.name || prev.name,
          fullName: remoteCustomer.fullName || remoteCustomer.name || prev.fullName || prev.name,
          phone: remoteCustomer.phone || prev.phone,
          gender: remoteCustomer.gender !== undefined ? remoteCustomer.gender : prev.gender,
          dob: remoteCustomer.dob !== undefined ? remoteCustomer.dob : prev.dob,
          address: remoteCustomer.address || prev.address,
          city: remoteCustomer.city || prev.city,
          state: remoteCustomer.state || prev.state,
          pincode: remoteCustomer.pincode || prev.pincode,
          isMember: Boolean(remoteCustomer.isMember ?? prev.isMember),
          membership: remoteCustomer.membership || prev.membership || null
        };
        try {
          localStorage.setItem('atomy_current_user', JSON.stringify(merged));
        } catch {}
        return merged;
      });
    }).catch(() => {});
    return () => { isMounted = false; };
  }, [currentUser?.email]);

  // Synchronize orders for the logged-in customer from Spring Boot backend
  useEffect(() => {
    if (!currentUser?.email && !currentUser?.phone) return;
    const fetchUserOrders = async () => {
      try {
        const isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
        const defaultBase = isLocal ? 'http://localhost:8085/api' : 'https://atomy-india-368j.onrender.com/api';
        const rawBase = (import.meta.env.VITE_API_BASE_URL || defaultBase).trim().replace(/\/+$/, '');
        const apiBase = rawBase.endsWith('/api') ? rawBase : `${rawBase}/api`;
        const queryParam = currentUser.email
          ? `email=${encodeURIComponent(currentUser.email.trim())}`
          : `phone=${encodeURIComponent(currentUser.phone.trim())}`;
        const res = await fetch(`${apiBase}/orders/history?${queryParam}`);
        if (!res.ok) return;
        const backendHistory = await res.json();
        if (Array.isArray(backendHistory)) {
          const statusMap = {
            'PLACED': 'Order Placed',
            'PROCESSING': 'Preparing Shipment',
            'SHIPPED': 'In Transit',
            'OUT_FOR_DELIVERY': 'Out for Delivery',
            'DELIVERED': 'Delivered',
            'CANCELLED': 'Cancelled'
          };
          // Helper to get or preserve deterministic Blue Dart tracking number per order
          const getStableAwb = (orderId, existingTracking) => {
            if (existingTracking && typeof existingTracking === 'string' && existingTracking.trim()) {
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

          const mapped = backendHistory
            .filter(bo => {
              const bId = String(bo.orderId || '').toUpperCase();
              if (bId.includes('3207') || bId.includes('DEMO') || bId.includes('TEST')) return false;
              return true;
            })
            .map(bo => {
              const isCodOrder = bo.paymentMethod === 'CASH_ON_DELIVERY' || (bo.paymentMethod || '').toLowerCase().includes('cash') || (bo.paymentMethod || '').toLowerCase().includes('cod');
              const placedStatus = isCodOrder ? 'Cash on Delivery' : 'Order Placed';
              const orderStatusMap = {
                'PLACED': placedStatus,
                'PROCESSING': 'Preparing Shipment',
                'SHIPPED': 'In Transit',
                'OUT_FOR_DELIVERY': 'Out for Delivery',
                'DELIVERED': 'Delivered',
                'CANCELLED': 'Cancelled'
              };
              const street = bo.shippingAddress || '';
              const city = bo.city || '';
              const state = bo.state || '';
              const pin = bo.pincode || '';
              const fullAddr = [street, city, state, pin ? `PIN: ${pin}` : ''].filter(Boolean).join(', ');

              const isStorePickup = bo.fulfillmentType === 'STORE_PICKUP' || 
                                    Boolean(bo.pickupStatus && bo.pickupStatus !== 'NONE') ||
                                    (typeof bo.shippingAddress === 'string' && bo.shippingAddress.toLowerCase().includes('direct store pickup')) ||
                                    (typeof bo.shippingAddress === 'string' && bo.shippingAddress.toLowerCase().includes('direct hub pickup'));

              return {
                ...bo,
                orderId: bo.orderId,
                date: bo.createdAt,
                orderDate: bo.createdAt ? bo.createdAt.split('T')[0] : new Date().toISOString().split('T')[0],
                status: orderStatusMap[bo.orderStatus] || bo.orderStatus || placedStatus,
                paymentStatus: bo.paymentStatus || (isCodOrder ? 'PENDING' : 'PAID'),
                orderStatus: bo.orderStatus || 'PLACED',
                fulfillmentType: isStorePickup ? 'STORE_PICKUP' : (bo.fulfillmentType || 'COURIER_DELIVERY'),
                isPickup: isStorePickup,
                pickupStatus: bo.pickupStatus || (isStorePickup ? 'PENDING_PACKING' : null),
                hubName: bo.assignedDistributorName || 'Atomy Regional Logistics Hub',
                hubAddress: bo.hubAddress || (isStorePickup ? fullAddr : null),
                estimatedDelivery: isStorePickup ? 'Direct Counter Pickup' : 'Within 2 Days (Dispatched from Nearby Hub)',
                estimatedDeliveryDate: isStorePickup ? 'Available at Hub Counter' : 'Within 2 Days (Nearby Hub)',
                courier: isStorePickup ? 'Direct Hub Pickup' : (bo.courier || 'Blue Dart Express (Assigned)'),
                trackingNumber: bo.trackingNumber || bo.tracking?.trackingNumber || (isStorePickup ? `PICKUP-${bo.orderId}` : getStableAwb(bo.orderId)),
                paymentMethod: bo.paymentMethod === 'ONLINE_UPI' ? 'UPI (Google Pay / PhonePe)'
                  : bo.paymentMethod === 'CREDIT_DEBIT_CARD' ? 'Credit / Debit Card'
                    : bo.paymentMethod === 'NET_BANKING' ? 'Net Banking'
                      : bo.paymentMethod === 'CASH_ON_DELIVERY' ? 'Cash on Delivery'
                        : (bo.paymentMethod || 'Online Payment'),
                recipient: bo.customerName || currentUser.name || 'Customer',
                customerName: bo.customerName || currentUser.name || 'Customer',
                customerEmail: bo.customerEmail || currentUser.email,
                phone: bo.customerPhone || currentUser.phone || '',
                city: city,
                state: state,
                pincode: pin,
                shippingAddress: {
                  recipient: bo.customerName || currentUser.name || 'Customer',
                  phone: bo.customerPhone || currentUser.phone || '',
                  address: fullAddr || street || 'Direct Delivery Destination',
                  fullAddress: fullAddr || street || 'Direct Delivery Destination',
                  street: street,
                  city: city,
                  state: state,
                  pincode: pin
                },
                address: {
                  recipient: bo.customerName || currentUser.name || 'Customer',
                  phone: bo.customerPhone || currentUser.phone || '',
                  address: fullAddr || street || 'Direct Delivery Destination',
                  fullAddress: fullAddr || street || 'Direct Delivery Destination'
                },
                items: Array.isArray(bo.items) ? bo.items.map(it => ({
                  id: it.productId,
                  name: it.productName || it.name,
                  image: it.productImage || it.image,
                  price: Number(it.price) || 0,
                  qty: it.quantity || it.qty || 1,
                  pv: Math.round((Number(it.price) || 0) * 4.5)
                })) : [],
                shippingFee: Number(bo.shippingFee || 0),
                grandTotal: Number(bo.totalAmount) || 0,
                totalAmount: Number(bo.totalAmount) || 0,
                subtotal: Number(bo.totalAmount) - Number(bo.shippingFee || 0)
              };
            });

          // Directly reflect live database orders from backend
          setPlacedOrders(mapped);
          try {
            localStorage.setItem('atomy_placed_orders', JSON.stringify(mapped));
          } catch { }
        }
      } catch (err) { }
    };

    fetchUserOrders();
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchUserOrders();
    }, 30000);
    return () => clearInterval(interval);
  }, [currentUser]);

  // Orders specifically belonging to the active customer
  const userPlacedOrders = useMemo(() => {
    if (!currentUser) return [];
    const email = (currentUser.email || '').trim().toLowerCase();
    const phone = (currentUser.phone || '').trim().replace(/\D/g, '');
    const name = (currentUser.name || currentUser.username || currentUser.fullName || '').trim().toLowerCase();

    return placedOrders.filter(o => {
      const oId = String(o.orderId || '').toUpperCase();
      if (oId.includes('4854') || oId.includes('DEMO') || oId.startsWith('ORD-20261005') || oId.startsWith('ORD-20261008-3800') || oId.startsWith('ORD-20261008-1863') || oId.includes('3207') || oId.includes('TEST')) {
        return false;
      }

      const orderEmail = (o.customerEmail || '').trim().toLowerCase();
      const orderPhone = (o.customerPhone || o.phone || '').trim().replace(/\D/g, '');
      const orderCustName = (o.customerName || '').trim().toLowerCase();
      const orderRecipient = (o.recipient || '').trim().toLowerCase();

      if (email && orderEmail && orderEmail === email) return true;
      if (phone && orderPhone && orderPhone === phone) return true;
      if (name && (orderCustName === name || orderRecipient === name)) return true;
      return false;
    });
  }, [placedOrders, currentUser]);

  // Live order status synchronization with Spring Boot Backend & Admin Console
  useEffect(() => {
    let syncChannel;
    try {
      syncChannel = new BroadcastChannel('atomy_sync_channel');
      syncChannel.onmessage = (event) => {
        const data = event.data;
        if (data && data.type === 'ORDER_STATUS_UPDATED' && data.orderId) {
          const statusMap = {
            'PLACED': 'Order Placed',
            'PROCESSING': 'Preparing Shipment',
            'SHIPPED': 'In Transit',
            'OUT_FOR_DELIVERY': 'Out for Delivery',
            'DELIVERED': 'Delivered',
            'CANCELLED': 'Cancelled'
          };
          setPlacedOrders(prev =>
            prev.map(o =>
              (o.orderId === data.orderId || o.id === data.orderId)
                ? {
                  ...o,
                  status: statusMap[data.newStatus] || data.newStatus,
                  orderStatus: data.newStatus,
                  trackingNumber: data.trackingNumber || o.trackingNumber,
                  courier: data.courier || o.courier
                }
                : o
            )
          );
        }
      };
    } catch (e) { }

    // Storage event listeners for multi-tab instantaneous sync
    const handleStorageChange = (e) => {
      if (e.key === 'atomy_placed_orders' && e.newValue) {
        try {
          const list = JSON.parse(e.newValue);
          if (Array.isArray(list)) setPlacedOrders(list);
        } catch (err) { }
      }
    };
    const handleCustomOrdersSync = (e) => {
      if (e.detail && Array.isArray(e.detail)) {
        setPlacedOrders(e.detail);
      }
    };
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('atomy:orders-updated', handleCustomOrdersSync);

    // Polling Spring Boot backend for live order status changes
    const pollInterval = setInterval(async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        const isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
        const defaultBase = isLocal ? 'http://localhost:8085/api' : 'https://atomy-india-368j.onrender.com/api';
        const rawBase = (import.meta.env.VITE_API_BASE_URL || defaultBase).trim().replace(/\/+$/, '');
        const apiBase = rawBase.endsWith('/api') ? rawBase : `${rawBase}/api`;
        const res = await fetch(`${apiBase}/admin/orders`);
        if (!res.ok) return;
        const backendOrders = await res.json();
        if (Array.isArray(backendOrders) && backendOrders.length > 0) {
          const boMap = new Map(backendOrders.map(b => [b.orderId, b]));
          const statusMap = {
            'PLACED': 'Order Placed',
            'PROCESSING': 'Preparing Shipment',
            'SHIPPED': 'In Transit',
            'OUT_FOR_DELIVERY': 'Out for Delivery',
            'DELIVERED': 'Delivered',
            'CANCELLED': 'Cancelled'
          };

          setPlacedOrders(prev => {
            let changed = false;
            const updated = prev.map(o => {
              const bo = boMap.get(o.orderId);
              if (bo) {
                const freshStatus = statusMap[bo.orderStatus] || bo.orderStatus || o.status;
                const freshTracking = bo.tracking?.trackingNumber || bo.trackingNumber || o.trackingNumber;
                const freshCourier = bo.tracking?.courierPartner || bo.courier || o.courier;
                const freshItems = Array.isArray(bo.items) ? bo.items.map(it => ({
                  id: it.productId,
                  name: it.productName || it.name,
                  image: it.productImage || it.image,
                  price: Number(it.price) || 0,
                  qty: it.quantity || it.qty || 1,
                  pv: it.pv || Math.round((Number(it.price) || 0) * 4.5)
                })) : o.items;
                const freshTotal = Number(bo.totalAmount) || o.totalAmount;
                const freshShipping = Number(bo.shippingFee !== undefined ? bo.shippingFee : (o.shippingFee || 0));

                if (o.orderStatus !== bo.orderStatus || o.trackingNumber !== freshTracking || o.totalAmount !== freshTotal || JSON.stringify(o.items) !== JSON.stringify(freshItems)) {
                  changed = true;
                  return {
                    ...o,
                    status: freshStatus,
                    orderStatus: bo.orderStatus,
                    trackingNumber: freshTracking,
                    courier: freshCourier,
                    items: freshItems,
                    totalAmount: freshTotal,
                    grandTotal: freshTotal,
                    shippingFee: freshShipping,
                    subtotal: Math.max(0, freshTotal - freshShipping)
                  };
                }
              }
              return o;
            });
            if (changed) {
              try {
                localStorage.setItem('atomy_placed_orders', JSON.stringify(updated));
              } catch { }
              return updated;
            }
            return prev;
          });
        }
      } catch (e) { }
    }, 3000);

    return () => {
      clearInterval(pollInterval);
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('atomy:orders-updated', handleCustomOrdersSync);
      try { syncChannel && syncChannel.close(); } catch { }
    };
  }, []);

  const [isMembershipModalOpen, setIsMembershipModalOpen] = useState(false);
  const [membershipVersion, setMembershipVersion] = useState(0);
  const [membershipData, setMembershipData] = useState(() => {
    try {
      const saved = localStorage.getItem('atomy_current_membership_data');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Synchronize active membership status and expiry details with backend database when logged in
  useEffect(() => {
    if (currentUser?.email) {
      fetchFullMembershipStatusWithBackend(currentUser.email).then((data) => {
        if (data && !data.isMember && !data.membership) {
          setMembershipData(null);
          try {
            localStorage.removeItem('atomy_current_membership_data');
            localStorage.removeItem('atomy_members_registry');
          } catch { }
          if (currentUser.isMember || currentUser.membership) {
            const cleared = { ...currentUser, isMember: false, membership: null };
            setCurrentUser(cleared);
            try {
              localStorage.setItem('atomy_current_user', JSON.stringify(cleared));
            } catch { }
            setMembershipVersion((v) => v + 1);
          }
          return;
        }

        if (data && data.membership) {
          setMembershipData(data.membership);
          try {
            localStorage.setItem('atomy_current_membership_data', JSON.stringify(data.membership));
          } catch { }
        }
        const activeMem = data?.membership || currentUser?.membership;
        const expiry = getMembershipExpiryInfo(activeMem);
        const isActuallyExpired = expiry?.status === 'EXPIRED' || data?.status === 'EXPIRED';

        if (data?.isMember && !isActuallyExpired) {
          const updated = {
            ...currentUser,
            isMember: true,
            membership: {
              ...(currentUser.membership || {}),
              ...(data.membership || {}),
              status: 'ACTIVE',
              active: true
            }
          };
          if (!currentUser.isMember || JSON.stringify(currentUser.membership) !== JSON.stringify(updated.membership)) {
            setCurrentUser(updated);
            try {
              localStorage.setItem('atomy_current_user', JSON.stringify(updated));
            } catch { }
            setMembershipVersion((v) => v + 1);
          }
        } else if (isActuallyExpired || (data && !data.isMember && currentUser.isMember)) {
          const updated = {
            ...currentUser,
            isMember: false,
            membership: {
              ...(currentUser.membership || {}),
              ...(data?.membership || {}),
              status: 'EXPIRED',
              active: false
            }
          };
          if (currentUser.isMember || currentUser.membership?.status !== 'EXPIRED') {
            setCurrentUser(updated);
            try {
              localStorage.setItem('atomy_current_user', JSON.stringify(updated));
            } catch { }
            setMembershipVersion((v) => v + 1);
          }
        }
      });
    } else {
      setMembershipData(null);
    }
  }, [currentUser?.email]);

  useEffect(() => {
    const handleSync = () => setMembershipVersion((v) => v + 1);
    const handleOpenMembershipPage = () => navigateTo('membership');
    const handleNavEvent = (e) => {
      if (e.detail?.view) {
        navigateTo(e.detail.view, e.detail.extra || {});
      } else {
        navigateTo('membership');
      }
    };
    window.addEventListener('atomy:members-registry-updated', handleSync);
    window.addEventListener('atomy:membership-settings-updated', handleSync);
    window.addEventListener('atomy:open-membership-modal', handleOpenMembershipPage);
    window.addEventListener('atomy:open-membership-page', handleOpenMembershipPage);
    window.addEventListener('atomy:navigate-view', handleNavEvent);
    return () => {
      window.removeEventListener('atomy:members-registry-updated', handleSync);
      window.removeEventListener('atomy:membership-settings-updated', handleSync);
      window.removeEventListener('atomy:open-membership-modal', handleOpenMembershipPage);
      window.removeEventListener('atomy:open-membership-page', handleOpenMembershipPage);
      window.removeEventListener('atomy:navigate-view', handleNavEvent);
    };
  }, [navigateTo]);

  // Calculate if currently active user has distributor membership status
  const isMember = useMemo(() => isUserMember(currentUser), [currentUser, membershipVersion]);

  // Dynamically recalculate cart item prices & PV when membership status changes
  useEffect(() => {
    setCart((prev) =>
      prev.map((item) => {
        const pricing = calculateProductPricing(item, isMember);
        return {
          ...item,
          price: pricing.activePrice,
          isMemberPrice: isMember,
          pv: pricing.pv
        };
      })
    );
  }, [isMember]);

  const handleLoginSuccess = (userData, isNewSignUp) => {
    const userObj = typeof userData === 'string'
      ? { name: userData, username: userData, email: `${userData.toLowerCase().replace(/\s+/g, '')}@atomy.in` }
      : userData;
    setCurrentUser(userObj);
    try {
      localStorage.setItem('atomy_current_user', JSON.stringify(userObj));

      // Automatically sync delivery pincode & city from customer's profile
      if (userObj.pincode && /^\d{6}$/.test(String(userObj.pincode).trim())) {
        const cleanPin = String(userObj.pincode).trim();
        localStorage.setItem('atomy_customer_delivery_pincode', cleanPin);
        setCustomerDeliveryPincode(cleanPin);
      }
      if (userObj.city) {
        localStorage.setItem('atomy_customer_delivery_city', String(userObj.city).trim());
      }

      // If customer has address details and local address list is empty, seed it
      const existingSaved = localStorage.getItem('atomy_customer_addresses');
      let parsedAddrs = [];
      try { parsedAddrs = existingSaved ? JSON.parse(existingSaved) : []; } catch {}
      if (!Array.isArray(parsedAddrs) || parsedAddrs.length === 0) {
        if (userObj.address || userObj.street || userObj.pincode) {
          const initialAddr = [{
            id: `addr-${Date.now()}`,
            type: 'Home',
            fullName: userObj.name || userObj.fullName || 'Customer',
            phone: userObj.phone || '',
            street: userObj.address || userObj.street || 'Address Line',
            city: userObj.city || 'Krishnagiri',
            state: userObj.state || 'Tamil Nadu',
            pincode: userObj.pincode || '635002',
            isDefault: true
          }];
          localStorage.setItem('atomy_customer_addresses', JSON.stringify(initialAddr));
        }
      }
    } catch { }
    showToast({
      title: isNewSignUp ? 'Welcome to Atomy!' : 'Welcome Back!',
      message: isNewSignUp
        ? `Your account is ready, ${userObj.name}!`
        : `Signed in successfully as ${userObj.name}.`,
      type: 'success',
      duration: 4000
    });
    handleNavigateHome();
  };

  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const handleRequestLogout = () => {
    setShowLogoutConfirm(true);
  };
  const handleLogout = handleRequestLogout;

  const handleCancelLogout = () => {
    setShowLogoutConfirm(false);
  };

  const handleConfirmLogout = () => {
    setShowLogoutConfirm(false);
    setCurrentUser(null);
    setMembershipData(null);
    try {
      localStorage.removeItem('atomy_current_user');
      localStorage.removeItem('atomy_current_membership_data');
      localStorage.removeItem('atomy_user_token');
      localStorage.removeItem('token');
      localStorage.removeItem('auth_user');
      localStorage.removeItem('currentUser');
      sessionStorage.clear();
      window.dispatchEvent(new Event('storage'));
      window.dispatchEvent(new CustomEvent('atomy:signed-out'));
    } catch { }

    if (['profile', 'orders', 'order-sheet'].includes(currentView)) {
      handleNavigateHome();
    }

    showToast({
      title: 'Signed Out',
      message: 'You have signed out successfully.',
      type: 'info',
      duration: 3000
    });
  };

  // Auth requirement notification & redirect
  const requireAuth = (actionMessage = 'sign in or sign up to continue') => {
    showToast({
      title: 'Sign In Required',
      message: `Please ${actionMessage}`,
      type: 'auth',
      actionLabel: 'Sign In',
      onAction: () => handleNavigateSignIn('signin'),
      duration: 2000
    });
    handleNavigateSignIn();
    return false;
  };

  const handleToggleFavorite = (product) => {
    if (!currentUser) return requireAuth('sign in to save products to your wishlist');
    setFavorites((prev) => {
      const exists = prev.some((p) => p.id === product.id);
      if (exists) {
        showToast({
          title: 'Removed from Wishlist',
          message: product.name,
          type: 'info',
          actionLabel: 'View Wishlist',
          onAction: () => handleNavigateFavorites(),
          duration: 3500
        });
        return prev.filter((p) => p.id !== product.id);
      } else {
        showToast({
          title: 'Added to Wishlist!',
          message: product.name,
          type: 'favorite',
          actionLabel: 'View Wishlist',
          onAction: () => handleNavigateFavorites(),
          duration: 4500
        });
        return [...prev, product];
      }
    });
  };

  const handleNavigateFavorites = () => {
    if (!currentUser) return requireAuth('sign in to view your wishlist');
    navigateTo('favorites');
  };

  const handleNavigateOrders = (targetOrderId) => {
    if (!currentUser) return requireAuth('sign in to view your order history');
    if (targetOrderId && typeof targetOrderId === 'string') {
      setTrackingOrderId(targetOrderId);
    }
    navigateTo('orders');
  };

  const handleNavigateProfile = () => {
    if (!currentUser) return requireAuth('sign in to access your profile settings');
    navigateTo('profile');
  };

  const handleNavigateMembership = () => navigateTo('membership');

  const handleNavigateMembershipPayment = (plan = 'MONTHLY') => {
    const activeAuthUser = currentUser || (() => {
      try {
        const s = localStorage.getItem('atomy_current_user');
        return s ? JSON.parse(s) : null;
      } catch { return null; }
    })();
    if (!activeAuthUser) return requireAuth('sign in to apply for and activate your Distributor Membership');
    setSelectedMembershipPlan(plan);
    navigateTo('membership-payment', { plan });
  };

  const handleNavigateContact = () => navigateTo('contact');
  const handleNavigateOrderSheet = (itemsToCheckout) => {
    const activeAuthUser = currentUser || (() => {
      try {
        const s = localStorage.getItem('atomy_current_user');
        return s ? JSON.parse(s) : null;
      } catch { return null; }
    })();
    if (!activeAuthUser) return requireAuth('sign in to proceed to checkout and payment');
    // Clear any one-off instant Buy Now item so normal cart checkout takes precedence
    setBuyNowItem(null);
    if (Array.isArray(itemsToCheckout) && itemsToCheckout.length > 0) {
      setCart(itemsToCheckout);
    }
    setIsCartOpen(false);
    navigateTo('order-sheet');
  };
  const handleOpenRecentlyViewed = () => setIsRecentlyViewedOpen(true);
  const handleNavigateQuickOrder = () => {
    if (!currentUser) return requireAuth('sign in to place quick orders');
    navigateTo('quick-order');
  };
  const handleSelectCategory = (catId) => navigateTo('category', { categoryId: catId });
  const handleNavigateHome = () => navigateTo('home');
  const handleNavigateView = (viewName, extra = {}) => {
    if (viewName === 'about-atomy') {
      window.open('https://global.atomy.com/menu.es?mid=a20101000000', '_blank', 'noopener,noreferrer');
      return;
    }
    navigateTo(viewName, extra);
  };
  const handleNavigateSignIn = (mode = 'signin') => {
    setAuthMode(mode);
    navigateTo('signin', { authMode: mode });
  };
  const handleNavigateCart = () => {
    setIsCartOpen(false);
    navigateTo('cart');
  };
  const handleSelectProduct = (product, extra = {}) => {
    if (!product) return;
    setSelectedProduct(product);
    const tab = extra.tab || 'details';
    setSelectedProductTab(tab);
    setRecentlyViewed((prev) => {
      const filtered = prev.filter((p) => p.id !== product.id);
      return [product, ...filtered].slice(0, 20);
    });
    navigateTo('product', { product, tab, ...extra });
  };

  useEffect(() => {
    const handleOpenReview = (e) => {
      const targetProd = e?.detail?.product;
      if (targetProd) {
        handleSelectProduct(targetProd, { tab: 'review' });
      }
    };
    window.addEventListener('atomy:open-product-review', handleOpenReview);
    return () => window.removeEventListener('atomy:open-product-review', handleOpenReview);
  }, []);

  // Route access limitation guard: Customers without sign in or sign up can only browse products and prices
  useEffect(() => {
    const protectedViews = ['profile', 'cart', 'order-sheet', 'quick-order', 'favorites', 'orders'];
    if (!currentUser && protectedViews.includes(currentView)) {
      setToast('Please sign in or sign up to access this feature.');
      setTimeout(() => setToast(null), 3200);
      handleNavigateSignIn();
    }
  }, [currentUser, currentView]);

  useEffect(() => {
    const handleOpenCart = () => {
      if (!currentUser) return requireAuth('sign in to view your shopping cart');
      setIsCartOpen(true);
    };
    const handleOpenFavorites = () => handleNavigateFavorites();
    const handleOpenOrders = () => handleNavigateOrders();
    const handleOpenContact = () => handleNavigateContact();
    const handleOpenRecent = () => handleOpenRecentlyViewed();
    const handleOpenQuick = () => handleNavigateQuickOrder();
    const handleOpenNotice = () => handleNavigateView('notice');
    const handleTrackOrder = (e) => {
      if (e.detail?.orderId) {
        setTrackingOrderId(e.detail.orderId);
      }
      setIsTrackingOpen(true);
    };

    window.addEventListener('atomy:open-cart', handleOpenCart);
    window.addEventListener('atomy:open-favorites', handleOpenFavorites);
    window.addEventListener('atomy:open-orders', handleOpenOrders);
    window.addEventListener('atomy:open-contact', handleOpenContact);
    window.addEventListener('atomy:open-recent', handleOpenRecent);
    window.addEventListener('atomy:open-quick-order', handleOpenQuick);
    window.addEventListener('atomy:open-notice', handleOpenNotice);
    window.addEventListener('atomy:track-order', handleTrackOrder);

    return () => {
      window.removeEventListener('atomy:open-cart', handleOpenCart);
      window.removeEventListener('atomy:open-favorites', handleOpenFavorites);
      window.removeEventListener('atomy:open-orders', handleOpenOrders);
      window.removeEventListener('atomy:open-contact', handleOpenContact);
      window.removeEventListener('atomy:open-recent', handleOpenRecent);
      window.removeEventListener('atomy:open-quick-order', handleOpenQuick);
      window.removeEventListener('atomy:open-notice', handleOpenNotice);
      window.removeEventListener('atomy:track-order', handleTrackOrder);
    };
  }, [currentUser]);

  const handleAddToCart = (product, quantity = 1) => {
    if (!currentUser) return requireAuth('sign in or sign up to add items to your cart');
    const catalogProd = (ALL_CATALOG_PRODUCTS && ALL_CATALOG_PRODUCTS.find(p => p.id === product.id));
    const availableStock = product.stockQuantity !== undefined
      ? Number(product.stockQuantity)
      : (catalogProd?.stockQuantity !== undefined ? Number(catalogProd.stockQuantity) : 50);
    // Always keep 1 unit reserved in warehouse stock
    const maxOrderable = Math.max(0, availableStock - 1);

    if (product.inStock === false || availableStock < 2 || maxOrderable < 1) {
      showToast({
        title: 'Out of Stock',
        message: `${product.name} is out of stock in your area.`,
        type: 'warning'
      });
      return;
    }

    const addQty = typeof quantity === 'number' && quantity > 0 ? quantity : 1;
    const existing = cart.find((item) => String(item.id) === String(product.id) || (product.code && String(item.code || item.itemCode) === String(product.code || product.itemCode)));

    // Dynamic Flow: If item is already in cart, do not add duplicate; notify dynamically with "Visit Cart"
    if (existing) {
      showToast({
        title: 'Already in cart',
        message: `${product.name} is already in your cart!`,
        type: 'cart',
        actionLabel: 'Visit Cart',
        onAction: () => handleNavigateCart(),
        duration: 3500
      });
      return;
    }

    if (addQty > maxOrderable) {
      showToast({
        title: 'Order Limit Reached',
        message: `Maximum allowed order is ${maxOrderable} units. 1 unit must always remain in warehouse stock.`,
        type: 'warning'
      });
      return;
    }

    recordProductAddedToCart(product.id, addQty);
    const pricing = calculateProductPricing(product, isMember);
    const itemToCart = {
      ...product,
      stockQuantity: availableStock,
      price: pricing.activePrice,
      isMemberPrice: isMember,
      pv: pricing.pv
    };

    setCart((prev) => [...prev, { ...itemToCart, qty: addQty }]);

    // Modern customer-friendly toast with "Visit Cart" navigating to dedicated Cart Page
    showToast({
      title: 'Item added to cart',
      message: `${addQty > 1 ? `${addQty} × ` : ''}${product.name}`,
      type: 'cart',
      actionLabel: 'Visit Cart',
      onAction: () => handleNavigateCart(),
      duration: 3500
    });
  };

  const handleBuyNow = (product, quantity = 1) => {
    const activeAuthUser = currentUser || (() => {
      try {
        const s = localStorage.getItem('atomy_current_user');
        return s ? JSON.parse(s) : null;
      } catch { return null; }
    })();
    if (!activeAuthUser) return requireAuth('sign in or sign up to order products');
    const catalogProd = (ALL_CATALOG_PRODUCTS && ALL_CATALOG_PRODUCTS.find(p => p.id === product.id));
    const availableStock = product.stockQuantity !== undefined
      ? Number(product.stockQuantity)
      : (catalogProd?.stockQuantity !== undefined ? Number(catalogProd.stockQuantity) : 50);
    // Always keep 1 unit reserved in warehouse stock
    const maxOrderable = Math.max(0, availableStock - 1);

    if (product.inStock === false || availableStock < 2 || maxOrderable < 1) {
      showToast({
        title: 'Out of Stock',
        message: `${product.name} is out of stock in your area.`,
        type: 'warning'
      });
      return;
    }

    const requestedQty = typeof quantity === 'number' && quantity > 0 ? quantity : 1;
    const buyQty = Math.min(requestedQty, maxOrderable);
    recordProductAddedToCart(product.id, buyQty);
    const pricing = calculateProductPricing(product, isMember);
    const instantItem = {
      ...product,
      stockQuantity: availableStock,
      price: pricing.activePrice,
      isMemberPrice: isMember,
      pv: pricing.pv,
      qty: buyQty
    };

    // Isolated instant purchase: does NOT pollute or persist into the permanent shopping cart
    setBuyNowItem(instantItem);
    setIsCartOpen(false);
    navigateTo('order-sheet');
  };

  const handleUpdateQty = (id, newQty) => {
    if (newQty <= 0) {
      handleRemoveItem(id);
      return;
    }

    const itemInCart = cart.find(item => item.id === id);
    const catalogProd = (ALL_CATALOG_PRODUCTS && ALL_CATALOG_PRODUCTS.find(p => p.id === id));
    const availableStock = itemInCart?.stockQuantity !== undefined
      ? Number(itemInCart.stockQuantity)
      : (catalogProd?.stockQuantity !== undefined ? Number(catalogProd.stockQuantity) : 50);
    // Always keep 1 unit reserved in warehouse stock
    const maxOrderable = Math.max(0, availableStock - 1);

    if (itemInCart?.inStock === false || availableStock < 2 || maxOrderable < 1) {
      showToast({
        title: 'Out of Stock',
        message: `${itemInCart?.name || 'Item'} is out of stock (less than 2 units in stock).`,
        type: 'warning'
      });
      return;
    }

    if (newQty > maxOrderable) {
      showToast({
        title: 'Order Limit Reached',
        message: `Maximum allowed limit is ${maxOrderable} units (1 unit must always remain in stock).`,
        type: 'warning'
      });
      return;
    }

    setCart((prev) =>
      prev.map((item) => (item.id === id ? { ...item, qty: newQty } : item))
    );
  };

  const handleRemoveItem = (id) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const handleOrderSuccess = (placedOrder) => {
    if (buyNowItem) {
      setBuyNowItem(null);
    } else {
      setCart([]);
    }
    setPlacedOrders((prev) => [placedOrder, ...prev]);
    // Record purchased count for each item!
    if (Array.isArray(placedOrder?.items)) {
      placedOrder.items.forEach((item) => {
        recordProductPurchased(item.id, item.qty || 1);
      });
    }
    showToast({
      title: 'Order Placed Successfully!',
      message: `Order #${placedOrder.orderId} confirmed. Thank you!`,
      type: 'order',
      actionLabel: 'Track Order',
      onAction: () => {
        setTrackingOrderId(placedOrder.orderId);
        setIsTrackingOpen(true);
      },
      duration: 6000
    });
  };

  const totalCartCount = cart.reduce((acc, item) => acc + item.qty, 0);

  if (currentView === 'signin') {
    return (
      <div className="app-main-layout">
        <SignInPage
          initialMode={authMode}
          onNavigateHome={handleNavigateHome}
          onNavigateBack={handleGoBack}
          onLoginSuccess={handleLoginSuccess}
        />
        {renderToast()}
      </div>
    );
  }

  return (
    <div className="app-main-layout">
      {/* 1. Header with live cart count, full search autocomplete, and category/home navigation */}
      <Header
        cartCount={totalCartCount}
        favoritesCount={favorites.length}
        onCartClick={() => {
          if (!currentUser) return requireAuth('sign in or sign up to view your cart');
          setIsCartOpen(true);
        }}
        onNavigateCart={handleNavigateCart}
        onNavigateFavorites={handleNavigateFavorites}
        onNavigateOrders={handleNavigateOrders}
        onOpenQuickOrder={handleNavigateQuickOrder}
        onNavigateQuickOrder={handleNavigateQuickOrder}
        onNavigateContact={handleNavigateContact}
        onOpenRecentlyViewed={handleOpenRecentlyViewed}
        onNavigateHome={handleNavigateHome}
        onSelectCategory={handleSelectCategory}
        onNavigateSignIn={handleNavigateSignIn}
        onSelectProduct={handleSelectProduct}
        onNavigateView={handleNavigateView}
        currentUser={currentUser}
        onLogout={handleRequestLogout}
        onNavigateProfile={handleNavigateProfile}
        currentView={currentView}
        isMember={isMember}
        membership={membershipData || currentUser?.membership}
        onOpenMembershipModal={handleNavigateMembership}
        onNavigateMembership={handleNavigateMembership}
      />

      {/* Pre-expiry (2 days before) & Post-expiry Alert Banner */}
      <MembershipExpiryBanner
        membership={membershipData || currentUser?.membership}
        onRenewPress={handleNavigateMembership}
      />

      {/* Main Page Flow */}
      <main className="main-content">
        {currentView === 'home' ? (
          <>
            {/* 2. Hero Visual Slider (9-slide authentic carousel) */}
            <HeroSlider
              onProductClick={handleSelectProduct}
              onNavigateMembership={handleNavigateMembership}
              onNavigateView={handleNavigateView}
              onSelectCategory={handleSelectCategory}
            />

            {/* Shopping Body Section with bounded sticky Floating Toolbar */}
            <div className="shopping-body-wrapper">
              {/* 3. Category Icons Strip */}
              <CategoryBar onSelectCategory={handleSelectCategory} />

              {/* 4. Atomy India Shopping Mall BEST (with tabs & product cards) */}
              <BestProductsSection
                onAddToCart={handleAddToCart}
                onProductClick={handleSelectProduct}
                isMember={isMember}
                favorites={favorites}
                onToggleFavorite={handleToggleFavorite}
                cartItems={cart}
              />

              {/* 5. Atomy India Hair & Body Essential */}
              <HairBodySection
                onAddToCart={handleAddToCart}
                onProductClick={handleSelectProduct}
                isMember={isMember}
                favorites={favorites}
                onToggleFavorite={handleToggleFavorite}
              />

              {/* 6. Atomy Absolute Skincare set (Brand Showcase + 8 products) */}
              <BrandShowcaseSection
                title="Absolute Skincare set"
                subtitle="Recapture The Skin of Your Youth"
                bannerImage={ABSOLUTE_SKINCARE_BANNER}
                products={ABSOLUTE_SKINCARE_PRODUCTS}
                onAddToCart={handleAddToCart}
                onProductClick={handleSelectProduct}
                isMember={isMember}
              />

              {/* 7. Promotional Wide Banner: User Guide */}
              <div onClick={() => handleNavigateView('guide')} style={{ cursor: 'pointer' }}>
                <PromoBannerStrip
                  image={USER_GUIDE_BANNER}
                  text="User Guide"
                />
              </div>

              {/* 8. Atomy Food Essential (3 items grid) */}
              <FoodEssentialSection
                onAddToCart={handleAddToCart}
                onProductClick={handleSelectProduct}
                isMember={isMember}
              />

              {/* 9. Promotional Wide Banner: Resource Material */}
              <div onClick={() => handleNavigateView('hub')} style={{ cursor: 'pointer' }}>
                <PromoBannerStrip
                  image={RESOURCE_MATERIAL_BANNER}
                  text="Resource Material"
                />
              </div>

              {/* 10. Atomy India Health Essential (Brand Showcase + 4 products) */}
              <BrandShowcaseSection
                title="Health Essential"
                subtitle="Your Daily Dose of Exceptional Health"
                bannerImage={HEALTH_ESSENTIAL_BANNER}
                products={HEALTH_ESSENTIAL_PRODUCTS}
                onAddToCart={handleAddToCart}
                onProductClick={handleSelectProduct}
                isMember={isMember}
              />

              {/* 11. Atomy India GSGS Product */}
              <GsgsSection
                onAddToCart={handleAddToCart}
                onProductClick={handleSelectProduct}
                isMember={isMember}
                favorites={favorites}
                onToggleFavorite={handleToggleFavorite}
              />

              {/* 12. Notice Strip */}
              <NoticeTicker />
            </div>
          </>
        ) : currentView === 'product' ? (
          /* Product Details Page View for Direct Customer */
          <div className="shopping-body-wrapper product-detail-body-wrapper">
            <ProductDetailPage
              product={selectedProduct || (ALL_CATALOG_PRODUCTS && ALL_CATALOG_PRODUCTS[0])}
              initialTab={selectedProductTab}
              onAddToCart={handleAddToCart}
              onBuyNow={handleBuyNow}
              onNavigateHome={handleNavigateHome}
              onNavigateBack={handleGoBack}
              onSelectCategory={handleSelectCategory}
              onProductClick={handleSelectProduct}
              cartItems={cart}
              onNavigateFavorites={handleNavigateFavorites}
              onNavigateOrders={handleNavigateOrders}
              onOpenQuickOrder={handleNavigateQuickOrder}
              onNavigateContact={handleNavigateContact}
              onOpenRecentlyViewed={handleOpenRecentlyViewed}
              favorites={favorites}
              onToggleFavorite={handleToggleFavorite}
              isMember={isMember}
              onOpenMembershipModal={handleNavigateMembership}
            />

            {/* Notice Strip */}
            <NoticeTicker />
          </div>
        ) : currentView === 'signin' ? (
          /* Customer Sign In / Sign Up Page (No vendor/join us language) */
          <div className="shopping-body-wrapper signin-page-body-wrapper">
            <SignInPage
              initialMode={authMode}
              onNavigateHome={handleNavigateHome}
              onLoginSuccess={handleLoginSuccess}
            />
            <NoticeTicker />
          </div>
        ) : currentView === 'cart' ? (
          /* Full Cart Page View matching https://in.atomy.com/cart/view */
          <div className="shopping-body-wrapper cart-page-body-wrapper">
            <CartPage
              cartItems={cart}
              currentUser={currentUser}
              onUpdateQty={handleUpdateQty}
              onRemoveItem={handleRemoveItem}
              onCheckout={handleNavigateOrderSheet}
              onNavigateHome={handleNavigateHome}
              onNavigateBack={handleGoBack}
              onProductClick={handleSelectProduct}
              onAddToCart={handleAddToCart}
              onNavigateSignIn={handleNavigateSignIn}
              isMember={isMember}
              onOpenMembershipModal={handleNavigateMembership}
            />

            {/* Notice Strip */}
            <NoticeTicker />
          </div>
        ) : currentView === 'order-sheet' ? (
          /* Atomy Official Order Sheet & Payment Details Page matching https://in.atomy.com/order/sheet */
          <div className="shopping-body-wrapper order-sheet-body-wrapper">
            <OrderSheetPage
              cartItems={buyNowItem ? [buyNowItem] : cart}
              onUpdateQty={(id, newQty) => {
                if (buyNowItem && buyNowItem.id === id) {
                  if (newQty <= 0) {
                    setBuyNowItem(null);
                    handleNavigateHome();
                  } else {
                    setBuyNowItem(prev => prev ? { ...prev, qty: newQty } : null);
                  }
                } else {
                  handleUpdateQty(id, newQty);
                }
              }}
              onRemoveItem={(id) => {
                if (buyNowItem && buyNowItem.id === id) {
                  setBuyNowItem(null);
                  handleNavigateHome();
                } else {
                  handleRemoveItem(id);
                }
              }}
              onNavigateHome={() => {
                setBuyNowItem(null);
                handleNavigateHome();
              }}
              onNavigateBack={() => {
                setBuyNowItem(null);
                handleGoBack();
              }}
              onNavigateCart={() => {
                setBuyNowItem(null);
                handleNavigateCart();
              }}
              onNavigateOrders={handleNavigateOrders}
              onOrderSuccess={handleOrderSuccess}
              onClearCart={() => {
                if (buyNowItem) {
                  setBuyNowItem(null);
                } else {
                  setCart([]);
                }
              }}
              onAddToCart={handleAddToCart}
              onProductClick={handleSelectProduct}
              isMember={isMember}
              currentUser={currentUser}
            />

            {/* Notice Strip */}
            <NoticeTicker />
          </div>
        ) : currentView === 'favorites' ? (
          /* Favorites / Wishlist Page View */
          <div className="shopping-body-wrapper favorites-page-body-wrapper">
            <FavoritesPage
              favorites={favorites}
              onToggleFavorite={handleToggleFavorite}
              onAddToCart={handleAddToCart}
              onBuyNow={handleBuyNow}
              onProductClick={handleSelectProduct}
              onNavigateHome={handleNavigateHome}
              onNavigateBack={handleGoBack}
            />

            {/* Notice Strip */}
            <NoticeTicker />
          </div>
        ) : currentView === 'orders' ? (
          /* Order / Delivery History Page View matching https://in.atomy.com/mypage/orderList */
          <div className="shopping-body-wrapper orders-page-body-wrapper">
            <OrderHistoryPage
              onNavigateHome={handleNavigateHome}
              onNavigateBack={handleGoBack}
              onAddToCart={handleAddToCart}
              onProductClick={handleSelectProduct}
              placedOrders={userPlacedOrders}
              initialOrderId={trackingOrderId}
            />

            {/* Notice Strip */}
            <NoticeTicker />
          </div>
        ) : currentView === 'profile' ? (
          /* Dedicated Customer Profile & Account Management Page */
          <div className="shopping-body-wrapper profile-page-body-wrapper">
            <CustomerProfilePage
              currentUser={currentUser}
              isMember={isMember}
              onUpdateUser={(updated) => {
                setCurrentUser(updated);
                try {
                  localStorage.setItem('atomy_current_user', JSON.stringify(updated));
                } catch { }
                if (updated?.email) {
                  updateCustomerProfile(updated).catch(() => {});
                }
              }}
              onLogout={handleRequestLogout}
              onNavigateHome={handleNavigateHome}
              onNavigateBack={handleGoBack}
              onNavigateOrders={handleNavigateOrders}
              placedOrders={userPlacedOrders}
              favorites={favorites}
              onAddToCart={handleAddToCart}
              onToggleFavorite={handleToggleFavorite}
              onProductClick={handleSelectProduct}
              onNavigateCart={handleNavigateCart}
              onOpenMembershipModal={handleNavigateMembership}
              onNavigateMembership={handleNavigateMembership}
            />

            {/* Notice Strip */}
            <NoticeTicker />
          </div>
        ) : currentView === 'membership' ? (
          /* Dedicated Atomy Distributor Membership Full Page View */
          <div className="shopping-body-wrapper membership-page-body-wrapper">
            <MembershipPage
              currentUser={currentUser}
              membershipData={membershipData}
              isMember={isMember}
              onNavigateHome={handleNavigateHome}
              onNavigateBack={handleGoBack}
              onNavigateSignIn={handleNavigateSignIn}
              onNavigatePaymentPage={handleNavigateMembershipPayment}
              onMembershipActivated={(newMember) => {
                const baseUser = currentUser || {
                  name: newMember?.customerName || newMember?.name || 'Member',
                  email: newMember?.customerEmail || newMember?.email || '',
                  role: 'customer'
                };
                const updated = {
                  ...baseUser,
                  isMember: true,
                  membership: {
                    ...(newMember || {}),
                    status: 'ACTIVE',
                    active: true
                  }
                };
                setCurrentUser(updated);
                try {
                  localStorage.setItem('atomy_current_user', JSON.stringify(updated));
                } catch { }
                setMembershipVersion((v) => v + 1);
                setToast('Congratulations! Atomy Distributor Membership activated. Wholesale DP prices unlocked!');
                setTimeout(() => setToast(null), 3500);
              }}
            />
            <NoticeTicker />
          </div>
        ) : currentView === 'membership-payment' ? (
          /* Dedicated Atomy Distributor Membership Payment & Checkout Page (Auth-Guarded) */
          !currentUser ? (
            <div className="shopping-body-wrapper membership-payment-body-wrapper" style={{ padding: '60px 20px', textAlign: 'center' }}>
              <div style={{ maxWidth: '460px', margin: '0 auto', background: '#fff', borderRadius: '16px', padding: '32px 24px', border: '1px solid #e2e8f0', boxShadow: '0 8px 24px rgba(15,23,42,0.06)' }}>
                <h2 style={{ margin: '0 0 10px', color: '#0f172a', fontSize: '20px', fontWeight: 800 }}>Sign In Required</h2>
                <p style={{ margin: '0 0 20px', color: '#475569', fontSize: '14px', lineHeight: 1.5 }}>
                  Please sign in to apply for and activate your Atomy Distributor Membership.
                </p>
                <button
                  type="button"
                  onClick={() => requireAuth('sign in to apply for and activate your Distributor Membership')}
                  style={{ background: '#08267e', color: '#fff', border: 'none', borderRadius: '10px', padding: '12px 22px', fontSize: '14px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Sign In to Continue
                </button>
              </div>
            </div>
          ) : (
          <div className="shopping-body-wrapper membership-payment-body-wrapper">
            <MembershipPaymentPage
              key={selectedMembershipPlan}
              currentUser={currentUser}
              plan={selectedMembershipPlan}
              onNavigateHome={handleNavigateHome}
              onNavigateBack={() => navigateTo('membership')}
              onRequireAuth={() => requireAuth('sign in to apply for and activate your Distributor Membership')}
              onMembershipActivated={(newMember) => {
                const baseUser = currentUser || {
                  name: newMember?.customerName || newMember?.name || 'Member',
                  email: newMember?.customerEmail || newMember?.email || '',
                  role: 'customer'
                };
                const updated = {
                  ...baseUser,
                  isMember: true,
                  membership: {
                    ...(newMember || {}),
                    status: 'ACTIVE',
                    active: true
                  }
                };
                setCurrentUser(updated);
                try {
                  localStorage.setItem('atomy_current_user', JSON.stringify(updated));
                } catch { }
                setMembershipVersion((v) => v + 1);
                setToast('Congratulations! Atomy Distributor Membership activated. Wholesale DP prices unlocked!');
                setTimeout(() => setToast(null), 3500);
              }}
            />
            <NoticeTicker />
          </div>
          )
        ) : currentView === 'contact' ? (
          /* Contact Us / Centre Map Page View matching https://in.atomy.com/cst/contactUs */
          <div className="shopping-body-wrapper contact-page-body-wrapper">
            <ContactCentrePage
              currentUser={currentUser}
              onNavigateHome={handleNavigateHome}
              onNavigateBack={handleGoBack}
            />

            {/* Notice Strip */}
            <NoticeTicker />
          </div>
        ) : currentView === 'quick-order' ? (
          /* Dedicated Quick Order Page View for Fast & Bulk Product Entry */
          <div className="shopping-body-wrapper quick-order-body-wrapper">
            <QuickOrderPage
              onNavigateHome={handleNavigateHome}
              onNavigateBack={handleGoBack}
              onAddToCart={handleAddToCart}
              onProceedToOrderSheet={handleNavigateOrderSheet}
              onProductClick={handleSelectProduct}
            />

            {/* Notice Strip */}
            <NoticeTicker />
          </div>
        ) : currentView === 'notice' ? (
          /* Notice & Announcements Page matching in.atomy.com */
          <div className="shopping-body-wrapper notice-page-body-wrapper">
            <NoticePage
              onNavigateHome={handleNavigateHome}
              onNavigateBack={handleGoBack}
              onNavigateView={handleNavigateView}
            />
            <NoticeTicker />
          </div>
        ) : (currentView === 'about' || currentView === 'about-us') ? (
          /* About Us / CST Customer Happiness Center matching in.atomy.com/cst/main */
          <div className="shopping-body-wrapper about-page-body-wrapper">
            <AboutPage
              onNavigateHome={handleNavigateHome}
              onNavigateBack={handleGoBack}
              onNavigateView={handleNavigateView}
            />
            <NoticeTicker />
          </div>
        ) : currentView === 'compensation' ? (
          /* Compensation Plan Page matching in.atomy.com */
          <div className="shopping-body-wrapper compensation-body-wrapper">
            <CompensationPlanPage
              onNavigateHome={handleNavigateHome}
              onNavigateBack={handleGoBack}
              onNavigateCategory={handleSelectCategory}
              onNavigateView={handleNavigateView}
            />
            <NoticeTicker />
          </div>
        ) : currentView === 'guide' ? (
          /* User Guide Page matching in.atomy.com/home/guide/userGuide */
          <div className="shopping-body-wrapper guide-page-body-wrapper">
            <GuidePage
              onNavigateHome={handleNavigateHome}
              onNavigateBack={handleGoBack}
              onNavigateCategory={handleSelectCategory}
              onNavigateSignIn={handleNavigateSignIn}
            />
            <NoticeTicker />
          </div>
        ) : currentView === 'seminars' ? (
          /* Seminars & Success Academy Page matching in.atomy.com */
          <div className="shopping-body-wrapper seminars-body-wrapper">
            <SeminarsPage
              onNavigateHome={handleNavigateHome}
              onNavigateBack={handleGoBack}
            />
            <NoticeTicker />
          </div>
        ) : currentView === 'hub' ? (
          /* AtomyHUB Multimedia & Resource Portal matching in.atomy.com */
          <div className="shopping-body-wrapper hub-page-body-wrapper">
            <AtomyHubPage
              onNavigateHome={handleNavigateHome}
              onNavigateBack={handleGoBack}
              onNavigateCategory={handleSelectCategory}
            />
            <NoticeTicker />
          </div>
        ) : (
          /* Category Landing Page View (matches User's Image 2 and Image 3) */
          <div className="shopping-body-wrapper category-landing-body-wrapper">
            <CategoryPage
              categoryId={selectedCategory}
              onSelectCategory={handleSelectCategory}
              onAddToCart={handleAddToCart}
              onProductClick={handleSelectProduct}
              onNavigateHome={handleNavigateHome}
              onNavigateBack={handleGoBack}
              isMember={isMember}
              favorites={favorites}
              onToggleFavorite={handleToggleFavorite}
              cartItems={cart}
              onNavigateMembership={handleNavigateMembership}
            />

            {/* Notice Strip */}
            <NoticeTicker />
          </div>
        )}
      </main>

      {/* Corporate & Compliance Footer */}
      <Footer />

      {/* Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cartItems={cart}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onViewCartPage={handleNavigateCart}
        onCheckout={handleNavigateOrderSheet}
        isMember={isMember}
        onOpenMembershipModal={handleNavigateMembership}
      />



      {/* Direct Customer Checkout Modal */}
      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        cartItems={cart}
        onOrderSuccess={handleOrderSuccess}
      />

      {/* Customer Order Tracking Modal */}
      <TrackingModal
        isOpen={isTrackingOpen}
        onClose={() => {
          setIsTrackingOpen(false);
          setTrackingOrderId('');
        }}
        initialOrderId={trackingOrderId}
      />

      {/* Recently Viewed Products Drawer */}
      <RecentlyViewedDrawer
        isOpen={isRecentlyViewedOpen}
        onClose={() => setIsRecentlyViewedOpen(false)}
        items={recentlyViewed}
        onAddToCart={handleAddToCart}
        onProductClick={handleSelectProduct}
        onClearAll={() => setRecentlyViewed([])}
        onRemoveItem={(id) => setRecentlyViewed((prev) => prev.filter((p) => p.id !== id))}
      />

      {/* Bottom-Right Corner Scroll Navigation Arrows (Top & Bottom) */}
      <FloatingToolbar />

      {/* Bottom-Left Corner New Product Launch / Best Seller Showcase Badge */}
      <NewLaunchBadge
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
        currentView={currentView}
      />

      {/* Floating Review Vdo's pill & Reels modal on Home Page */}
      <FloatingReviewVideos
        products={ALL_CATALOG_PRODUCTS}
        currentUser={currentUser}
        currentView={currentView}
        onProductClick={handleSelectProduct}
        onSignInRequired={() => navigateTo('signin')}
        onToast={(msg, type) => showToast({ message: msg, type })}
      />

      {/* Universal Sign Out Confirmation Modal (Desktop & Mobile View) */}
      <SignOutConfirmModal
        isOpen={showLogoutConfirm}
        userName={currentUser?.name}
        onConfirm={handleConfirmLogout}
        onCancel={handleCancelLogout}
      />

      {/* Interactive Modern Toast Notification */}
      {renderToast()}
    </div>
  );
}
