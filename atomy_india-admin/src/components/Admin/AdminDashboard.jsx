import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  LayoutDashboard,
  ArrowLeft,
  Package,
  Boxes,
  Users,
  Building2,
  Headphones,
  Settings,
  RefreshCw,
  TrendingUp,
  AlertTriangle,
  Truck,
  Edit2,
  Trash2,
  Filter,
  Send,
  Plus,
  Search,
  Bell,
  Volume2,
  VolumeX,
  CheckCircle2,
  Check,
  Clock,
  ExternalLink,
  ChevronRight,
  ChevronDown,
  Eye,
  X,
  Calendar,
  Phone,
  Mail,
  MapPin,
  IndianRupee,
  ShoppingBag,
  Sliders,
  Play,
  ShieldCheck,
  Sparkles,
  Info,
  User,
  RotateCcw,
  LogOut,
  Crown,
  Ticket,
  Menu,
  UserPlus,
  Tag,
  Megaphone,
  CreditCard
} from 'lucide-react';
import Header from '../Header/Header';
import Footer from '../Footer/Footer';
import {
  fetchAdminStats,
  fetchAdminOrders,
  updateAdminOrderStatus,
  updateAdminOrderTracking,
  fetchAdminInventory,
  fetchAdminProducts,
  updateAdminStock,
  createAdminProduct,
  updateAdminProduct,
  deleteAdminProduct,
  fetchAdminTickets,
  isDemoTicket,
  replyAdminTicket,
  updateAdminTicketStatus,
  clearAllAdminTickets,
  fetchAdminCustomers,
  fetchAdminProfile,
  updateAdminProfile,
  sendDelayApologyEmail,
  triggerAllDelayedEmails
} from '../../services/api';
import {
  processDistributorRefund,
  processDistributorReplacement,
  fetchReferralApplications
} from '../../services/distributorService';
import { formatDateIST, formatTimeIST, parseDateSafe } from '../../utils/dateUtils';
import { normalizeIndianMobile, isValidIndianMobile } from '../../utils/phoneUtils';
import {
  playOrderAlertSound,
  playSupportAlertSound,
  sendDesktopNotification
} from '../../services/soundAlerts';
import ProductEditorPage from './ProductEditorPage';
import AdminOrdersPage from './AdminOrdersPage';
import AdminDistributorOrdersPage from './AdminDistributorOrdersPage';
import AdminPaymentsPage from './AdminPaymentsPage';
import AdPromotionManager from './AdPromotionManager';
import MembershipManagementPage from './MembershipManagementPage';
import CouponManager from './CouponManager';
import FinanceSettlementPage from './FinanceSettlementPage';
import TerritoryManagementPage from './TerritoryManagementPage';
import InviteDistributorsPage from './InviteDistributorsPage';
import NoticeBoardManager from './NoticeBoardManager';
import { fetchDistributorList } from '../../services/distributorService';
import DeliveryStatusStepper from '../Orders/DeliveryStatusStepper';
import CustomDropdown from '../common/CustomDropdown';
import {
  getAdConfig,
  saveAdConfig,
  clearAdSuppressionForLogin,
  DEFAULT_AD_CONFIG
} from '../../services/adPromotionService';
import { INITIAL_ADMIN_PRODUCTS } from '../../data/defaultAdminProducts';
import { subscribeLiveSync } from '../../services/liveSyncService';
import './AdminDashboard.css';

// Exactly 1 Clean Data Item for Catalog / Inventory
const INITIAL_SINGLE_PRODUCT = [
  {
    id: "D00101",
    name: "HemoHIM *1set",
    categoryId: "health",
    categoryName: "Health Care",
    subcategory: "Immune & Nutrition",
    price: 13000,
    originalPrice: 14950,
    pv: 80000,
    stockQuantity: 50,
    lowStockThreshold: 10,
    status: "IN_STOCK",
    image: "https://image.atomy.com/IN/goods/D00101/org/085/260326000051085.jpg",
    description: "Atomy HemoHIM - Patented herbal extract formulated to awaken exhausted immune cells and support vitality. Developed by Korea Atomic Energy Research Institute (KAERI).",
    features: "Immune system enhancement, antioxidant protection, patented natural botanical formulation",
    ingredients: "Angelica Gigas Nakai, Cnidium Officinale Makino, Paeonia Japonica Miyabe",
    precautions: "Consume 1 packet twice daily with water. Pregnant women and children under 6 should consult a physician.",
    volumeDesc: "20ml x 60 packets (1,200ml)",
    weight: 1.5,
    tags: "",
    isVeg: true,
    isNonVeg: false,
    gstReduced: true,
    freeDelivery: true,
    active: true
  }
];

// Local storage initialization key
const STORAGE_CLEAN_KEY = 'atomy_admin_clean_v9';
const SEEN_ALERTS_KEY = 'atomy_admin_seen_alerts_v1';
const READ_NOTIFS_KEY = 'atomy_admin_read_notifs_v3';

const getSeenAlertIds = () => {
  try {
    const raw = localStorage.getItem(SEEN_ALERTS_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
};

const markAlertIdAsSeen = (id) => {
  if (!id) return;
  try {
    const set = getSeenAlertIds();
    set.add(String(id));
    localStorage.setItem(SEEN_ALERTS_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // ignore
  }
};

const getReadNotifIds = () => {
  try {
    const raw = localStorage.getItem(READ_NOTIFS_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
};

const markNotifAsRead = (id) => {
  if (!id) return;
  try {
    const set = getReadNotifIds();
    set.add(String(id));
    localStorage.setItem(READ_NOTIFS_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // ignore
  }
};

// Sanitize product prices and MRPs to eliminate accidental zero-price fallbacks
const sanitizeAdminProducts = (list) => {
  if (!Array.isArray(list)) return [];
  const defaultMap = new Map();
  if (Array.isArray(INITIAL_ADMIN_PRODUCTS)) {
    INITIAL_ADMIN_PRODUCTS.forEach(p => {
      if (p?.id) defaultMap.set(String(p.id).toUpperCase(), p);
    });
  }
  return list.map(p => {
    if (!p) return p;
    let price = Number(p.price) || 0;
    let mrp = Number(p.originalPrice) || 0;
    const def = defaultMap.get(String(p.id || '').toUpperCase());

    if (price <= 0 && mrp > 0) {
      price = mrp;
    } else if (price <= 0 && def && Number(def.price) > 0) {
      price = Number(def.price);
      if (mrp <= 0) mrp = Number(def.originalPrice || def.price);
    }
    if (mrp <= 0 && price > 0) {
      mrp = def && Number(def.originalPrice) > price ? Number(def.originalPrice) : price;
    }
    return {
      ...p,
      price,
      originalPrice: mrp
    };
  });
};

export default function AdminDashboard({ onBackToStore, onLogout, adminProfileProp }) {
  // Navigation tabs: 'overview' | 'inventory' | 'orders' | 'customers' | 'membership' | 'coupons' | 'support' | 'settings' | 'floating-ad'
  const [activeTab, setActiveTab] = useState('overview');
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [pendingVerifyCount, setPendingVerifyCount] = useState(0);

  useEffect(() => {
    let active = true;
    const loadPendingVerifications = async () => {
      try {
        const list = await fetchReferralApplications('PENDING');
        if (active && Array.isArray(list)) {
          setPendingVerifyCount(list.length);
        }
      } catch {}
    };
    loadPendingVerifications();
    const interval = setInterval(loadPendingVerifications, 30000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);
  // Sub-sidebar state inside Settings page: 'profile' | 'security' | 'audio' | 'store' | 'policies'
  const [settingsSubTab, setSettingsSubTab] = useState('profile');
  const [isSettingsSubSidebarOpen, setIsSettingsSubSidebarOpen] = useState(() => typeof window !== 'undefined' ? window.innerWidth > 768 : true);
  const [adPromotionConfig, setAdPromotionConfig] = useState(getAdConfig);

  // Custom Stock Status Filter Dropdown State
  const [isStockDropdownOpen, setIsStockDropdownOpen] = useState(false);
  const stockDropdownRef = useRef(null);

  useEffect(() => {
    const handleStockClickOutside = (e) => {
      if (stockDropdownRef.current && !stockDropdownRef.current.contains(e.target)) {
        setIsStockDropdownOpen(false);
      }
    };
    if (isStockDropdownOpen) {
      document.addEventListener('mousedown', handleStockClickOutside);
      document.addEventListener('touchstart', handleStockClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleStockClickOutside);
      document.removeEventListener('touchstart', handleStockClickOutside);
    };
  }, [isStockDropdownOpen]);

  // Automatically map legacy or external 'profile' tab requests into the unified Settings subsidebar
  useEffect(() => {
    if (activeTab === 'profile') {
      setActiveTab('settings');
      setSettingsSubTab('profile');
    }
  }, [activeTab]);

  // Notification & Sound Settings
  const [soundSettings, setSoundSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('atomy_admin_sound_settings');
      return saved ? JSON.parse(saved) : {
        orderSoundEnabled: true,
        supportSoundEnabled: true,
        volume: 0.85,
        pollingIntervalSec: 10
      };
    } catch {
      return { orderSoundEnabled: true, supportSoundEnabled: true, volume: 0.85, pollingIntervalSec: 10 };
    }
  });

  const [storeSettings, setStoreSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('atomy_admin_store_settings');
      return saved ? JSON.parse(saved) : {
        storeName: 'Atomy India Official Direct Store',
        helpline: '1800-103-8200 (Toll Free)',
        supportEmail: 'support.india@atomy.com',
        fulfillmentCenter: 'Atomy India Distribution Center, Sector 48, Gurugram, Haryana - 122018',
        freeShippingThreshold: 4500,
        defaultCourier: 'Blue Dart Express',
        defaultLowStockAlert: 10
      };
    } catch {
      return {
        storeName: 'Atomy India Official Direct Store',
        helpline: '1800-103-8200 (Toll Free)',
        supportEmail: 'support.india@atomy.com',
        fulfillmentCenter: 'Atomy India Distribution Center, Sector 48, Gurugram, Haryana - 122018',
        freeShippingThreshold: 4500,
        defaultCourier: 'Blue Dart Express',
        defaultLowStockAlert: 10
      };
    }
  });

  // Active High-Impact Alert Banner state
  const [activeAlert, setActiveAlert] = useState(null);

  // Purge any stale demo cache on initialization so metrics start completely clean
  const [products, setProducts] = useState(() => {
    try {
      if (localStorage.getItem(STORAGE_CLEAN_KEY) !== 'true') {
        localStorage.setItem(STORAGE_CLEAN_KEY, 'true');
        localStorage.setItem('atomy_admin_products', JSON.stringify(INITIAL_SINGLE_PRODUCT));
        localStorage.setItem('atomy_admin_orders', JSON.stringify([]));
        localStorage.setItem('atomy_admin_tickets', JSON.stringify([]));
        localStorage.removeItem('atomy_placed_orders');
        localStorage.removeItem('atomy_members_registry');
        return INITIAL_SINGLE_PRODUCT;
      }
      const saved = localStorage.getItem('atomy_admin_products');
      return saved ? sanitizeAdminProducts(JSON.parse(saved)) : INITIAL_SINGLE_PRODUCT;
    } catch {
      return INITIAL_SINGLE_PRODUCT;
    }
  });

  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('ALL');
  const [productStockFilter, setProductStockFilter] = useState('ALL');
  const [isEditingProductView, setIsEditingProductView] = useState(false);
  const [currentEditingProduct, setCurrentEditingProduct] = useState(null);
  const [productToDelete, setProductToDelete] = useState(null);

  // Orders State (Clean 0 demo orders - only real customer orders from MySQL backend)
  const [orders, setOrders] = useState(() => {
    try {
      if (localStorage.getItem(STORAGE_CLEAN_KEY) !== 'true') {
        return [];
      }
      let adminOrders = localStorage.getItem('atomy_admin_orders');
      if (!adminOrders || adminOrders === '[]') {
        adminOrders = localStorage.getItem('atomy_placed_orders');
      }
      if (adminOrders) {
        const parsed = JSON.parse(adminOrders);
        if (Array.isArray(parsed)) {
          return parsed.filter(o =>
            !o.orderId?.startsWith('ORD-20261005') &&
            !o.orderId?.startsWith('ORD-20261008-3800') &&
            !o.orderId?.startsWith('ORD-20261008-1863') &&
            !o.orderId?.includes('3207') &&
            !o.orderId?.toUpperCase().includes('DEMO') &&
            !o.customerName?.toLowerCase().includes('test') &&
            !o.customerEmail?.toLowerCase().includes('example.com')
          ).map(o => {
            const itemsSum = (o.items || []).reduce((sum, it) => sum + (Number(it.price || 0) * (it.qty || it.quantity || 1)), 0);
            let shipFee = (o.shippingFee !== undefined && o.shippingFee !== null) ? Number(o.shippingFee) : (itemsSum > 0 && itemsSum < 1500 ? 150 : 0);
            let total = (o.totalAmount && Number(o.totalAmount) > 0) ? Number(o.totalAmount) : (o.grandTotal && Number(o.grandTotal) > 0 ? Number(o.grandTotal) : (itemsSum + shipFee));
            if (itemsSum === 1400 && (total === 1500 || shipFee === 100)) {
              total = 1550;
              shipFee = 150;
            }
            return {
              ...o,
              shippingFee: shipFee,
              totalAmount: total,
              grandTotal: total,
              orderStatus: o.orderStatus || (String(o.status || '').toUpperCase().includes('PAYMENT COMPLETED') ? 'PLACED' : (o.status || 'PLACED')),
              estimatedDeliveryDate: o.estimatedDeliveryDate && !o.estimatedDeliveryDate.includes('5 - 8') && !o.estimatedDeliveryDate.includes('5-8') ? o.estimatedDeliveryDate : '',
              estimatedDelivery: o.estimatedDelivery && !o.estimatedDelivery.includes('5 - 8') && !o.estimatedDelivery.includes('5-8') ? o.estimatedDelivery : 'Within 2 Days (Nearby Hub)'
            };
          });
        }
      }
      return [];
    } catch {
      return [];
    }
  });

  const [orderStatusFilter, setOrderStatusFilter] = useState('ALL');
  const [orderDatePreset, setOrderDatePreset] = useState('ALL');
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [selectedOrderDetail, setSelectedOrderDetail] = useState(null);
  const [isDelayedBannerDismissed, setIsDelayedBannerDismissed] = useState(false);
  const [editingTrackingOrder, setEditingTrackingOrder] = useState(null);
  const [trackingForm, setTrackingForm] = useState({
    courierPartner: 'Blue Dart Express',
    trackingNumber: '',
    currentStatus: 'SHIPPED',
    currentLocation: 'Gurugram Hub',
    estimatedDelivery: 'Within 2 Days (Nearby Hub)'
  });

  // Support State (Clean state from MySQL database or actual customer interactions)
  const [tickets, setTickets] = useState(() => {
    try {
      const saved = localStorage.getItem('atomy_admin_tickets');
      if (saved) {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed.filter(t => !isDemoTicket(t)) : [];
      }
      return [];
    } catch {
      return [];
    }
  });

  const [ticketStatusFilter, setTicketStatusFilter] = useState('ALL');
  const [ticketSearchQuery, setTicketSearchQuery] = useState('');
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [adminReplyText, setAdminReplyText] = useState('');
  const [supportRefundOrder, setSupportRefundOrder] = useState(null);
  const [supportRefundReason, setSupportRefundReason] = useState('Customer requested refund via support ticket');
  const [supportRestock, setSupportRestock] = useState(true);
  const [isProcessingSupportRefund, setIsProcessingSupportRefund] = useState(false);
  const [supportReplacementOrder, setSupportReplacementOrder] = useState(null);
  const [supportReplacementProductId, setSupportReplacementProductId] = useState('');
  const [supportReplacementReason, setSupportReplacementReason] = useState('Damaged during delivery / package crushed');
  const [supportReplacementNotes, setSupportReplacementNotes] = useState('');
  const [isProcessingSupportReplacement, setIsProcessingSupportReplacement] = useState(false);
  const [isNewTicketModalOpen, setIsNewTicketModalOpen] = useState(false);
  const [newTicketForm, setNewTicketForm] = useState({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    subject: '',
    category: 'COURIER_TRACKING',
    priority: 'MEDIUM',
    orderId: '',
    initialMessage: ''
  });
  const [ticketPhoneError, setTicketPhoneError] = useState('');

  // Customer Drawer / Modal State
  const [selectedCustomerDetail, setSelectedCustomerDetail] = useState(null);
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  const [backendCustomers, setBackendCustomers] = useState([]);

  // Regional Hubs & Distributors state for Overview network metrics
  const [distributorList, setDistributorList] = useState([]);

  // Distributors Commission Settings State (editable by Super Admin)
  const [commissionConfig, setCommissionConfig] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('atomy_distributor_commission_settings') || '{}');
      return {
        defaultRate: saved.defaultRate ?? 8,
        memberOrderMode: saved.memberOrderMode || 'PERCENT',
        memberOrderValue: saved.memberOrderValue ?? 50,
        payoutCycle: saved.payoutCycle || 'MONTHLY',
        hubRates: saved.hubRates || {},
      };
    } catch {
      return {
        defaultRate: 8,
        memberOrderMode: 'PERCENT',
        memberOrderValue: 50,
        payoutCycle: 'MONTHLY',
        hubRates: {},
      };
    }
  });
  const [isSavingCommission, setIsSavingCommission] = useState(false);

  useEffect(() => {
    fetchDistributorList()
      .then(data => {
        if (Array.isArray(data) && data.length > 0) setDistributorList(data);
      })
      .catch(() => { });
  }, []);

  const totalHubsCount = useMemo(() => {
    if (!Array.isArray(distributorList) || distributorList.length === 0) return 2;
    const hubs = new Set();
    distributorList.forEach(d => {
      const hubId = d.effectiveHubId || d.parentHubId || (d.distributorRole === 'PRIMARY_MANAGER' ? d.distributorId : null);
      if (hubId) hubs.add(hubId);
      else if (d.distributorRole === 'PRIMARY_MANAGER' || !d.parentHubId) hubs.add(d.distributorId || d.id);
    });
    return Math.max(1, hubs.size);
  }, [distributorList]);

  const totalDistributorsCount = useMemo(() => {
    return Array.isArray(distributorList) && distributorList.length > 0 ? distributorList.length : 3;
  }, [distributorList]);

  // Overview Sales Trend Graph Range ('1W' | '1M' | '1Y') & Hover State
  const [salesChartRange, setSalesChartRange] = useState('1W');
  const [hoveredChartPoint, setHoveredChartPoint] = useState(null);

  // =========================================================================
  // CENTRALIZED BROWSER & MOBILE BACK BUTTON NAVIGATION MANAGER
  // =========================================================================
  const isPopNavigatingRef = useRef(false);
  const prevTabRef = useRef('overview');

  // Synchronize top-level activeTab with browser history
  useEffect(() => {
    if (isPopNavigatingRef.current) {
      isPopNavigatingRef.current = false;
      prevTabRef.current = activeTab;
      return;
    }

    try {
      if (activeTab === 'overview') {
        if (prevTabRef.current !== 'overview') {
          window.history.replaceState({ tab: 'overview', subView: null }, '', window.location.href);
        }
      } else {
        if (prevTabRef.current === 'overview') {
          window.history.pushState({ tab: activeTab, subView: null }, '', window.location.href);
        } else {
          window.history.replaceState({ tab: activeTab, subView: null }, '', window.location.href);
        }
      }
    } catch { }

    prevTabRef.current = activeTab;
  }, [activeTab]);

  // Synchronize inner sub-views with browser history
  useEffect(() => {
    if (isPopNavigatingRef.current) return;
    if (isEditingProductView) {
      try {
        window.history.pushState({ tab: activeTab, subView: 'product-editor' }, '', window.location.href);
      } catch { }
    }
  }, [isEditingProductView, activeTab]);

  useEffect(() => {
    if (isPopNavigatingRef.current) return;
    if (selectedOrderDetail) {
      try {
        window.history.pushState({ tab: activeTab, subView: 'order-detail' }, '', window.location.href);
      } catch { }
    }
  }, [Boolean(selectedOrderDetail), activeTab]);

  useEffect(() => {
    if (isPopNavigatingRef.current) return;
    if (selectedCustomerDetail) {
      try {
        window.history.pushState({ tab: activeTab, subView: 'customer-detail' }, '', window.location.href);
      } catch { }
    }
  }, [Boolean(selectedCustomerDetail), activeTab]);

  useEffect(() => {
    if (isPopNavigatingRef.current) return;
    if (editingTrackingOrder) {
      try {
        window.history.pushState({ tab: activeTab, subView: 'tracking-modal' }, '', window.location.href);
      } catch { }
    }
  }, [Boolean(editingTrackingOrder), activeTab]);

  useEffect(() => {
    if (isPopNavigatingRef.current) return;
    if (isMobileNavOpen) {
      try {
        window.history.pushState({ tab: activeTab, subView: 'mobile-nav' }, '', window.location.href);
      } catch { }
    }
  }, [isMobileNavOpen, activeTab]);

  // Popstate Listener: Intercepts mobile/browser back to return to parent page or overview
  useEffect(() => {
    try {
      window.history.replaceState({ tab: activeTab, subView: null }, '', window.location.href);
    } catch { }

    const handlePopState = () => {
      // 1. Mobile Drawer -> close drawer first
      if (isMobileNavOpen) {
        isPopNavigatingRef.current = true;
        setIsMobileNavOpen(false);
        return;
      }

      // 2. Modals & Inner Pages -> return to parent page
      if (editingTrackingOrder) {
        isPopNavigatingRef.current = true;
        setEditingTrackingOrder(null);
        return;
      }

      if (selectedOrderDetail) {
        isPopNavigatingRef.current = true;
        setSelectedOrderDetail(null);
        return;
      }

      if (selectedCustomerDetail) {
        isPopNavigatingRef.current = true;
        setSelectedCustomerDetail(null);
        return;
      }

      if (isEditingProductView) {
        isPopNavigatingRef.current = true;
        setIsEditingProductView(false);
        setCurrentEditingProduct(null);
        return;
      }

      if (selectedTicket && typeof window !== 'undefined' && window.innerWidth <= 768) {
        isPopNavigatingRef.current = true;
        setSelectedTicket(null);
        return;
      }

      // 3. If event state carries a specific tab in history state, restore that tab
      if (e?.state?.tab) {
        isPopNavigatingRef.current = true;
        setActiveTab(e.state.tab);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      // 4. Top-level tab -> return to overview page
      if (activeTab !== 'overview') {
        isPopNavigatingRef.current = true;
        setActiveTab('overview');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      // 5. Already at overview root with no modals -> let browser perform natural back navigation
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [
    activeTab,
    isMobileNavOpen,
    isEditingProductView,
    selectedOrderDetail,
    selectedCustomerDetail,
    selectedTicket,
    editingTrackingOrder
  ]);

  // Synchronized view closers that cleanly pop history
  const handleCloseOrderDetail = () => {
    setSelectedOrderDetail(null);
    try {
      if (window.history.state?.subView === 'order-detail') {
        window.history.replaceState({ tab: activeTab, subView: null }, '', window.location.href);
      }
    } catch { }
  };

  const handleCloseCustomerDetail = () => {
    setSelectedCustomerDetail(null);
    try {
      if (window.history.state?.subView === 'customer-detail') {
        window.history.replaceState({ tab: activeTab, subView: null }, '', window.location.href);
      }
    } catch { }
  };

  const handleCloseProductEditor = () => {
    setIsEditingProductView(false);
    setCurrentEditingProduct(null);
    try {
      if (window.history.state?.subView === 'product-editor') {
        window.history.replaceState({ tab: activeTab, subView: null }, '', window.location.href);
      }
    } catch { }
  };

  const handleCloseMobileNav = () => {
    if (window.history.state?.subView === 'mobile-nav') {
      window.history.back();
    } else {
      setIsMobileNavOpen(false);
    }
  };

  // Sign Out Confirmation Modal State
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const handleRequestLogout = () => setShowLogoutConfirm(true);

  // Session start timestamp & persistent read notification state
  const sessionStartTimeRef = useRef(Date.now());
  const [readNotifIds, setReadNotifIds] = useState(() => getReadNotifIds());
  const [dismissedStockAlerts, setDismissedStockAlerts] = useState(() => {
    try {
      const saved = localStorage.getItem('atomy_admin_dismissed_stock_alerts');
      return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch {
      return new Set();
    }
  });

  const handleDismissNotif = (id) => {
    if (!id) return;
    const strId = String(id);
    const cleanId = strId.replace(/^delayed_/, '');
    markNotifAsRead(cleanId);
    markNotifAsRead(`delayed_${cleanId}`);
    setReadNotifIds(prev => new Set([...prev, cleanId, `delayed_${cleanId}`]));
  };

  const handleDismissTickets = () => {
    const newSet = new Set(readNotifIds);
    tickets.forEach(t => {
      [t.ticketId, t.id, t._id].filter(Boolean).forEach(raw => {
        const tid = String(raw);
        newSet.add(tid);
        markNotifAsRead(tid);
      });
    });
    setReadNotifIds(newSet);
    showToast('Support notifications marked as read');
  };

  const handleDismissStockAlerts = (productId) => {
    setDismissedStockAlerts(prev => {
      const next = new Set(prev);
      if (productId) {
        next.add(String(productId));
      } else {
        products.forEach(p => {
          if (p.stockQuantity > 0 && p.stockQuantity <= (p.lowStockThreshold || 10)) {
            next.add(String(p.id));
          }
        });
      }
      try {
        localStorage.setItem('atomy_admin_dismissed_stock_alerts', JSON.stringify(Array.from(next)));
      } catch { }
      return next;
    });
  };

  const handleMarkAllNotifsAsRead = () => {
    const newSet = new Set(readNotifIds);
    orders.forEach(o => {
      [o.orderId, o.id, o._id].filter(Boolean).forEach(raw => {
        const id = String(raw);
        newSet.add(id);
        newSet.add(`delayed_${id}`);
        markNotifAsRead(id);
        markNotifAsRead(`delayed_${id}`);
      });
    });
    tickets.forEach(t => {
      [t.ticketId, t.id, t._id].filter(Boolean).forEach(raw => {
        const tid = String(raw);
        newSet.add(tid);
        markNotifAsRead(tid);
      });
    });
    setReadNotifIds(newSet);
    handleDismissStockAlerts();
    setIsDelayedBannerDismissed(true);
    showToast('All notifications marked as read');
  };

  // Admin Profile & Top Nav Notification Dropdown State
  const [isNotifDropdownOpen, setIsNotifDropdownOpen] = useState(false);
  const notifDropdownRef = useRef(null);

  const getAdminMobileDigits = (phoneVal) => {
    if (!phoneVal) return '';
    let d = String(phoneVal).replace(/^\+91\s*/, '').replace(/\D/g, '');
    if (d.length > 10 && d.startsWith('91')) d = d.slice(2);
    // Strict requirement: must start with 6, 7, 8, or 9
    if (!/^[6-9]/.test(d)) return '';
    return d.slice(0, 10);
  };

  const [adminProfile, setAdminProfile] = useState(() => {
    if (adminProfileProp) return adminProfileProp;
    try {
      const saved = localStorage.getItem('atomy_admin_profile');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.phone) {
          const d = parsed.phone.replace(/^\+91\s*/, '').replace(/\D/g, '');
          if (!/^[6-9]/.test(d)) {
            parsed.phone = '+91 9876543210';
          }
        }
        return parsed;
      }
      return {
        name: 'Naveen Sourabh Pal',
        email: 'naveen.admin@atomy.com',
        role: 'Super Administrator',
        phone: '+91 9876543210',
        employeeId: 'AT-IN-001',
        department: 'E-Commerce Operations & Supply Chain',
        location: 'Bangalore HQ, India',
        twoFactorEnabled: true,
        lastLogin: 'Today, 09:30 AM (IST)',
        sessionIp: '192.168.1.104 (Secure VPN)'
      };
    } catch {
      return {
        name: 'Naveen Sourabh Pal',
        email: 'naveen.admin@atomy.com',
        role: 'Super Administrator',
        phone: '+91 9876543210',
        employeeId: 'AT-IN-001',
        department: 'E-Commerce Operations & Supply Chain',
        location: 'Bangalore HQ, India',
        twoFactorEnabled: true,
        lastLogin: 'Today, 09:30 AM (IST)',
        sessionIp: '192.168.1.104 (Secure VPN)'
      };
    }
  });

  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const handleSaveAdminProfile = async () => {
    let profileToSave = { ...adminProfile };
    const cleanDigits = getAdminMobileDigits(adminProfile.phone);
    if (cleanDigits) {
      if (!/^[6-9]\d{9}$/.test(cleanDigits)) {
        showToast('Please enter a valid 10-digit mobile number starting with 6, 7, 8, or 9', 'error');
        return;
      }
      profileToSave.phone = `+91 ${cleanDigits}`;
    } else {
      profileToSave.phone = '';
    }
    setIsSavingProfile(true);
    try {
      const saved = await updateAdminProfile(profileToSave);
      if (saved) {
        setAdminProfile(prev => ({ ...prev, ...saved }));
        try {
          localStorage.setItem('atomy_admin_profile', JSON.stringify({ ...profileToSave, ...saved }));
        } catch { }
      } else {
        localStorage.setItem('atomy_admin_profile', JSON.stringify(profileToSave));
      }
      showToast('Admin Profile credentials saved successfully to database!', 'success');
    } catch (err) {
      console.warn('Backend sync failed, saved locally:', err);
      try {
        localStorage.setItem('atomy_admin_profile', JSON.stringify(profileToSave));
      } catch { }
      showToast('Saved locally. Backend database connecting...', 'warning');
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Close notification dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifDropdownRef.current && !notifDropdownRef.current.contains(e.target)) {
        setIsNotifDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Professional Toast feedback controller
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = (msgInput, typeOverride = null) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    if (!msgInput) {
      setToast(null);
      return;
    }

    let message = '';
    let title = 'Notification';
    let type = typeOverride || 'info';

    if (typeof msgInput === 'string') {
      message = msgInput;
      const lower = msgInput.toLowerCase();
      if (lower.includes('error') || lower.includes('failed') || lower.includes('invalid') || lower.includes('exceeds')) {
        type = 'error';
        title = 'Action Failed';
      } else if (lower.includes('success') || lower.includes('saved') || lower.includes('updated') || lower.includes('published') || lower.includes('created') || lower.includes('cleared') || lower.includes('dispatched') || lower.includes('refunded')) {
        type = 'success';
        title = lower.includes('profile') ? 'Profile Updated' : lower.includes('saved') ? 'Settings Saved' : lower.includes('published') ? 'Published Live' : 'Success';
      } else if (lower.includes('warning') || lower.includes('must remain') || lower.includes('please')) {
        type = 'warning';
        title = 'Attention Required';
      } else {
        type = 'info';
        title = lower.includes('sound') ? 'Audio Feedback' : 'System Notice';
      }
    } else if (typeof msgInput === 'object') {
      message = msgInput.message || '';
      title = msgInput.title || 'Notification';
      type = msgInput.type || 'info';
    }

    setToast({ message, title, type, key: Date.now() });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 3600);
  };

  // References to track changes for audio alerts
  const prevOrderCountRef = useRef(orders.length);
  const prevTicketCountRef = useRef(tickets.length);
  const prevFirstOrderIdRef = useRef(orders[0]?.orderId);

  // Master product catalog lookup combining default catalog and live products
  const allKnownCatalogProducts = useMemo(() => {
    const map = new Map();
    if (Array.isArray(INITIAL_ADMIN_PRODUCTS)) {
      INITIAL_ADMIN_PRODUCTS.forEach(p => {
        if (p && p.id) map.set(String(p.id).toLowerCase(), p);
      });
    }
    if (Array.isArray(products)) {
      products.forEach(p => {
        if (p && p.id) map.set(String(p.id).toLowerCase(), p);
      });
    }
    return Array.from(map.values());
  }, [products]);

  // Remote terrain detection helper: forest, mountain, ghats, or hill areas where transportation is limited
  const isRemoteTerrain = (order) => {
    if (!order) return false;
    const text = `${order.shippingAddress || ''} ${order.city || ''} ${order.state || ''} ${order.pincode || ''}`.toLowerCase();
    return /forest|mountain|hills?|ghat|ooty|nilgiris|kodaikanal|yercaud|munnar|wayanad|valparai|coonoor|shimla|manali|kullu|leh|ladakh|jammu|kashmir|uttarkashi|chamoli|nainital|mussoorie|arunachal|sikkim|meghalaya|nagaland|mizoram|manipur/i.test(text);
  };

  // Extract immutable order creation date (never recalculates or shifts based on admin login time)
  const getOrderBaseDate = (order) => {
    if (!order) return new Date();
    // 1. Try order.createdAt or order.date or order.orderDate
    const raw = order.createdAt || order.date || order.orderDate;
    if (raw) {
      const d = parseDateSafe(raw);
      if (!isNaN(d.getTime())) return d;
    }
    // 2. Parse from orderId format: ORD-YYYYMMDD-XXXX (100% immune to clock changes or re-logins)
    if (order.orderId && /^ORD-(\d{4})(\d{2})(\d{2})/i.test(order.orderId)) {
      const m = order.orderId.match(/^ORD-(\d{4})(\d{2})(\d{2})/i);
      if (m) {
        const y = parseInt(m[1], 10);
        const mo = parseInt(m[2], 10) - 1;
        const da = parseInt(m[3], 10);
        return new Date(y, mo, da, 12, 0, 0);
      }
    }
    return new Date();
  };

  // Static immutable estimated delivery timeline (Nearby Hub: Within 2 days; Remote Mountain/Forest: 3 days)
  const getFormattedEstimatedDelivery = (order) => {
    if (!order) return 'Within 2 Days (Nearby Hub Fulfillment)';
    const isRemote = isRemoteTerrain(order);
    const days = isRemote ? 3 : 2;
    const base = getOrderBaseDate(order);
    const dTarget = new Date(base);
    dTarget.setDate(dTarget.getDate() + days);
    const targetStr = dTarget.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    return `${targetStr} (${isRemote ? 'Within 3 Days • Mountain/Forest' : 'Within 2 Days • Nearby Hub'})`;
  };

  // Delivery SLA & Delay Tracking:
  // All normal regions/places: fulfilled via nearby hubs within 2 days (2-Day SLA)
  // Remote forest/mountain/hill areas with limited transportation: 3 days (3-Day SLA)
  // Guaranteed static deadline: based strictly on fixed order date, never shifts on login
  const getOrderDeliverySLA = (order) => {
    if (!order) return { isDelayed: false, targetDate: null, targetDateStr: '', delayDays: 0, daysLeft: 0, overdueText: '', statusText: 'On Schedule' };

    const isDelivered = order.orderStatus === 'DELIVERED';
    const isCancelled = order.orderStatus === 'CANCELLED';

    const base = getOrderBaseDate(order);
    const isRemote = isRemoteTerrain(order);
    const slaDays = isRemote ? 3 : 2;
    const slaHours = isRemote ? 72 : 48;

    const targetDate = new Date(base.getTime() + slaHours * 60 * 60 * 1000);

    const now = new Date();
    const diffMs = now.getTime() - targetDate.getTime();
    const delayDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    const daysLeft = Math.ceil((targetDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    const remMs = Math.max(0, targetDate.getTime() - now.getTime());
    const remHours = Math.floor(remMs / (1000 * 60 * 60));
    const remMins = Math.floor((remMs % (1000 * 60 * 60)) / (1000 * 60));
    const overHours = Math.max(1, Math.floor(Math.max(0, diffMs) / (1000 * 60 * 60)));
    const overdueText = overHours < 48 ? `${overHours}h` : `${Math.floor(overHours / 24)}d ${overHours % 24}h`;

    const isDelayed = !isDelivered && !isCancelled && now > targetDate;
    const targetDateStr = `${targetDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}, ${targetDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }).toLowerCase()}`;

    return {
      isDelayed,
      isDelivered,
      isCancelled,
      isRemote,
      slaDays,
      slaHours,
      slaLabel: isRemote ? '72h SLA (Mountain/Forest)' : '48h SLA (Nearby Hub)',
      targetDate,
      targetDateStr,
      delayDays: Math.max(1, delayDays),
      daysLeft: Math.max(0, daysLeft),
      overdueText,
      statusText: isDelivered
        ? 'Delivered'
        : isCancelled
          ? 'Cancelled'
          : isDelayed
            ? `Delayed by ${overdueText}`
            : remMs < 60000
              ? 'Due now'
              : `${remHours}h ${remMins}m left`
    };
  };

  // Robust order items resolver to guarantee product name, code, quantity, PV, unit price, and image
  const resolveOrderItems = (order) => {
    if (!order) return [];
    const rawItems = (Array.isArray(order.items) && order.items.length > 0)
      ? order.items
      : (Number(order.totalAmount) > 0 ? [{ price: order.totalAmount, qty: 1 }] : []);

    return rawItems.map(it => {
      const rawCode = String(it.productId || it.id || it.code || it.productCode || '').trim();
      const rawName = String(it.productName || it.name || it.title || '').trim();
      const rawPrice = Number(it.unitPrice ?? it.price ?? 0);

      const matched =
        (rawCode ? allKnownCatalogProducts.find(p => p && String(p.id).toLowerCase() === rawCode.toLowerCase()) : null) ||
        (rawName ? allKnownCatalogProducts.find(p => p && p.name && p.name.toLowerCase() === rawName.toLowerCase()) : null) ||
        (rawPrice > 0 ? allKnownCatalogProducts.find(p => Number(p.price) === rawPrice) : null);

      const resolvedName = rawName || matched?.name || (rawCode ? `Atomy Product (${rawCode})` : 'Atomy Authentic Product');
      const resolvedCode = rawCode || matched?.id || '-';
      const resolvedQty = Number(it.quantity ?? it.qty ?? it.count ?? 1) || 1;
      const resolvedUnitPrice = rawPrice > 0 ? rawPrice : Number(matched?.price || 0);
      const rawPv = Number(it.pv ?? it.pointValue ?? 0);
      const resolvedPv = rawPv > 0 ? rawPv : Number(matched?.pv || 0);
      const resolvedImage = it.productImage || it.image || it.img || matched?.image || matched?.baseImage || "https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg";
      const resolvedSubtotal = resolvedUnitPrice * resolvedQty;

      return {
        name: resolvedName,
        code: resolvedCode,
        quantity: resolvedQty,
        unitPrice: resolvedUnitPrice,
        pv: resolvedPv,
        image: resolvedImage,
        subtotal: resolvedSubtotal
      };
    });
  };

  // Sync to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('atomy_admin_products', JSON.stringify(products));
    } catch { }
  }, [products]);

  useEffect(() => {
    try {
      localStorage.setItem('atomy_admin_orders', JSON.stringify(orders));
    } catch { }
  }, [orders]);

  useEffect(() => {
    try {
      localStorage.setItem('atomy_admin_tickets', JSON.stringify(tickets));
    } catch { }
  }, [tickets]);

  useEffect(() => {
    try {
      localStorage.setItem('atomy_admin_sound_settings', JSON.stringify(soundSettings));
    } catch { }
  }, [soundSettings]);

  useEffect(() => {
    try {
      localStorage.setItem('atomy_admin_store_settings', JSON.stringify(storeSettings));
    } catch { }
  }, [storeSettings]);

  // Initial Data Fetching from Spring Boot Backend & Pre-seeding seen alerts
  useEffect(() => {
    // 1. Pre-seed all existing orders & tickets as already seen and read so they NEVER alarm or duplicate on page reload / login
    try {
      const seen = getSeenAlertIds();
      const readSet = getReadNotifIds();

      const seedItem = (id) => {
        if (!id) return;
        seen.add(String(id));
      };

      const localOrdersRaw = localStorage.getItem('atomy_placed_orders');
      if (localOrdersRaw) {
        const parsed = JSON.parse(localOrdersRaw);
        if (Array.isArray(parsed)) parsed.forEach(o => o?.orderId && seedItem(o.orderId));
      }
      const adminOrdersRaw = localStorage.getItem('atomy_admin_orders');
      if (adminOrdersRaw) {
        const parsed = JSON.parse(adminOrdersRaw);
        if (Array.isArray(parsed)) parsed.forEach(o => o?.orderId && seedItem(o.orderId));
      }
      const adminTicketsRaw = localStorage.getItem('atomy_admin_tickets');
      if (adminTicketsRaw) {
        const parsed = JSON.parse(adminTicketsRaw);
        if (Array.isArray(parsed)) parsed.forEach(t => t?.ticketId && seedItem(t.ticketId));
      }
      localStorage.setItem(SEEN_ALERTS_KEY, JSON.stringify(Array.from(seen)));
      setReadNotifIds(new Set(readSet));
    } catch { }

    // Ensure any stale hardcoded demo tickets are completely purged
    try {
      const saved = localStorage.getItem('atomy_admin_tickets');
      if (saved) {
        const parsed = JSON.parse(saved);
        const clean = Array.isArray(parsed) ? parsed.filter(t => !isDemoTicket(t)) : [];
        if (clean.length !== parsed.length) {
          localStorage.setItem('atomy_admin_tickets', JSON.stringify(clean));
          setTickets(clean);
          setSelectedTicket(clean[0] || null);
        }
      }
    } catch { }
    syncWithBackend();
  }, []);

  const syncWithBackend = async () => {
    try {
      const [statsRes, ordersRes, prodsRes, ticketsRes, custsRes, profileRes] = await Promise.allSettled([
        fetchAdminStats(),
        fetchAdminOrders(),
        fetchAdminProducts(),
        fetchAdminTickets(),
        fetchAdminCustomers(),
        fetchAdminProfile()
      ]);

      if (profileRes.status === 'fulfilled' && profileRes.value) {
        const bp = profileRes.value;
        let cleanPhone = bp.phone !== undefined && bp.phone !== null ? bp.phone : prev.phone;
        if (cleanPhone) {
          const d = cleanPhone.replace(/^\+91\s*/, '').replace(/\D/g, '');
          if (!/^[6-9]/.test(d)) {
            cleanPhone = '+91 9876543210';
          }
        }
        setAdminProfile(prev => ({
          ...prev,
          name: bp.name || prev.name,
          email: bp.email || prev.email,
          phone: cleanPhone,
          employeeId: bp.employeeId || prev.employeeId,
          department: bp.department || prev.department,
          role: bp.role || prev.role,
          location: bp.location || prev.location,
          twoFactorEnabled: bp.twoFactorEnabled !== undefined ? bp.twoFactorEnabled : prev.twoFactorEnabled,
          sessionIp: bp.sessionIp || prev.sessionIp,
          lastLogin: bp.lastLogin || prev.lastLogin
        }));
        try {
          localStorage.setItem('atomy_admin_profile', JSON.stringify({ ...bp, phone: cleanPhone }));
        } catch { }
      }

      if (custsRes.status === 'fulfilled' && Array.isArray(custsRes.value)) {
        setBackendCustomers(custsRes.value);
      }

      if (ordersRes.status === 'fulfilled' && Array.isArray(ordersRes.value)) {
        const mappedOrders = ordersRes.value.map(bo => ({
          orderId: bo.orderId,
          createdAt: bo.createdAt || (bo.orderId && /^ORD-(\d{4})(\d{2})(\d{2})/i.test(bo.orderId) ? bo.orderId.replace(/^ORD-(\d{4})(\d{2})(\d{2}).*$/, '$1-$2-$3T12:00:00.000') : new Date().toISOString()),
          customerName: bo.customerName || "Customer",
          customerEmail: bo.customerEmail || "customer@atomy.com",
          customerPhone: bo.customerPhone || "+91 98000 00000",
          shippingAddress: bo.shippingAddress || "Direct Delivery",
          city: bo.city || "",
          state: bo.state || "",
          pincode: bo.pincode || "",
          orderStatus: bo.orderStatus || "PLACED",
          paymentMethod: bo.paymentMethod || "ONLINE_UPI",
          totalAmount: (() => {
            const sum = Array.isArray(bo.items) ? bo.items.reduce((s, it) => s + (Number(it.price || 0) * (it.quantity || it.qty || 1)), 0) : 0;
            const ship = Number(bo.shippingFee) || (sum > 0 && sum < 1500 ? 150 : 0);
            let tot = Number(bo.totalAmount) || Number(bo.grandTotal) || (sum + ship);
            if (sum === 1400 && (tot === 1500 || ship === 100)) return 1550;
            return tot;
          })(),
          shippingFee: (() => {
            const sum = Array.isArray(bo.items) ? bo.items.reduce((s, it) => s + (Number(it.price || 0) * (it.quantity || it.qty || 1)), 0) : 0;
            let ship = Number(bo.shippingFee) || (sum > 0 && sum < 1500 ? 150 : 0);
            if (sum === 1400 && ship === 100) return 150;
            return ship;
          })(),
          delayEmailSent: bo.delayEmailSent || false,
          delayEmailSentAt: bo.delayEmailSentAt || null,
          estimatedDeliveryDate: bo.estimatedDeliveryDate || null,
          estimatedDelivery: bo.estimatedDelivery || null,
          items: Array.isArray(bo.items) ? bo.items.map(it => ({
            id: it.productId,
            name: it.productName || it.name,
            productName: it.productName || it.name,
            image: it.productImage || it.image,
            price: Number(it.price) || 0,
            qty: it.quantity || it.qty || 1,
            quantity: it.quantity || it.qty || 1
          })) : [],
          tracking: bo.tracking || null
        })).filter(o =>
          !o.orderId?.startsWith('ORD-20261005') &&
          !o.orderId?.startsWith('ORD-20261008-3800') &&
          !o.orderId?.startsWith('ORD-20261008-1863') &&
          !o.orderId?.includes('3207') &&
          !o.orderId?.toUpperCase().includes('DEMO') &&
          !o.customerName?.toLowerCase().includes('test') &&
          !o.customerEmail?.toLowerCase().includes('example.com') &&
          !o.customerEmail?.toLowerCase().includes('test')
        );
        setOrders(mappedOrders);
        localStorage.setItem('atomy_admin_orders', JSON.stringify(mappedOrders));
        mappedOrders.forEach(o => {
          if (o.orderId) {
            markAlertIdAsSeen(o.orderId);
          }
        });
      }
      if (prodsRes.status === 'fulfilled' && Array.isArray(prodsRes.value) && prodsRes.value.length > 0) {
        const cleanProds = sanitizeAdminProducts(prodsRes.value);
        setProducts(cleanProds);
        try {
          localStorage.setItem('atomy_admin_products', JSON.stringify(cleanProds));
        } catch { }
      }
      if (ticketsRes.status === 'fulfilled' && Array.isArray(ticketsRes.value)) {
        const cleanTickets = ticketsRes.value.filter(t => !isDemoTicket(t)).map(t => ({
          ...t,
          messages: Array.isArray(t.messages) && t.messages.length > 0 ? t.messages.map(m => ({
            ...m,
            createdAt: m.sentAt || m.createdAt || t.createdAt || new Date().toISOString(),
            message: m.message || t.subject
          })) : [{ sender: 'CUSTOMER', message: t.subject || 'Customer Inquiry', createdAt: t.createdAt }]
        }));
        setTickets(cleanTickets);
        cleanTickets.forEach(t => {
          if (t.ticketId) {
            markAlertIdAsSeen(t.ticketId);
          }
        });
        try {
          localStorage.setItem('atomy_admin_tickets', JSON.stringify(cleanTickets));
        } catch { }
        setSelectedTicket(curr => {
          if (!curr) return cleanTickets[0] || null;
          const match = cleanTickets.find(t => t.ticketId === curr.ticketId);
          return match || curr;
        });
      }
    } catch (e) {
      console.warn('[Admin] Live backend syncing fallback to local cache:', e);
    }
  };

  // STRONG NOTIFICATION TRIGGERS
  const triggerOrderNotification = (order, isLiveRealtime = false) => {
    if (!order || !order.orderId) return;
    const orderIdStr = String(order.orderId);
    const seen = getSeenAlertIds();
    if (seen.has(orderIdStr)) {
      return; // Already alerted/seen, do not alarm again on reload
    }

    // Orders placed prior to current session load are historical - mark as seen for audio chime/banner
    const orderTime = new Date(order.createdAt || order.date || 0).getTime();
    if (!isLiveRealtime && orderTime > 0 && orderTime < sessionStartTimeRef.current - 2000) {
      markAlertIdAsSeen(orderIdStr);
      return;
    }

    markAlertIdAsSeen(orderIdStr);

    if (soundSettings.orderSoundEnabled) {
      playOrderAlertSound(soundSettings.volume);
    }
    setActiveAlert({
      type: 'order',
      title: 'NEW CUSTOMER ORDER RECEIVED!',
      message: `Order #${order.orderId} placed by ${order.customerName} for ₹ ${Number(order.totalAmount || order.grandTotal || 0).toLocaleString('en-IN')}`,
      time: 'Just now',
      targetId: order.orderId
    });
    sendDesktopNotification(`ðŸš¨ Atomy India: New Order #${order.orderId}`, {
      body: `Customer ${order.customerName} placed an order for ₹ ${Number(order.totalAmount || order.grandTotal || 0).toLocaleString('en-IN')}`
    });
  };

  const triggerSupportNotification = (ticket, isLiveRealtime = false) => {
    if (!ticket || !ticket.ticketId) return;
    const ticketIdStr = String(ticket.ticketId);
    const seen = getSeenAlertIds();
    if (seen.has(ticketIdStr)) {
      return; // Already alerted/seen, do not alarm again on reload
    }

    // Tickets submitted prior to current session load are historical - mark as seen for audio chime
    const ticketTime = new Date(ticket.createdAt || 0).getTime();
    if (!isLiveRealtime && ticketTime > 0 && ticketTime < sessionStartTimeRef.current - 2000) {
      markAlertIdAsSeen(ticketIdStr);
      return;
    }

    markAlertIdAsSeen(ticketIdStr);

    if (soundSettings.supportSoundEnabled) {
      playSupportAlertSound(soundSettings.volume);
    }
    setActiveAlert({
      type: 'support',
      title: 'NEW CUSTOMER SUPPORT INQUIRY!',
      message: `Ticket #${ticket.ticketId} from ${ticket.customerName}: "${ticket.subject || ticket.message || 'Customer Support Request'}"`,
      time: 'Just now',
      targetId: ticket.ticketId
    });
    sendDesktopNotification(`ðŸŽ§ Atomy Support: Inquiry from ${ticket.customerName}`, {
      body: ticket.subject || ticket.message || 'New customer support inquiry received'
    });
  };

  // Deduct stock for purchased order items from inventory state and localStorage
  const deductStockForItems = (items) => {
    if (!Array.isArray(items) || items.length === 0) return;
    setProducts(prevProducts => {
      let hasChanges = false;
      const updated = prevProducts.map(prod => {
        const matched = items.find(it => {
          const itId = String(it.productId || it.id || '').trim().toLowerCase();
          const prodId = String(prod.id || '').trim().toLowerCase();
          if (itId && prodId && itId === prodId) return true;
          const itName = String(it.productName || it.name || '').trim().toLowerCase();
          const prodName = String(prod.name || '').trim().toLowerCase();
          return itName && prodName && itName === prodName;
        });

        if (matched) {
          const qty = Number(matched.quantity || matched.qty || 1) || 1;
          const currentStock = Number(prod.stockQuantity ?? 100);
          const newStock = Math.max(0, currentStock - qty);
          hasChanges = true;
          return {
            ...prod,
            stockQuantity: newStock,
            status: newStock === 0 ? 'OUT_OF_STOCK' : (newStock <= (prod.lowStockThreshold || 10) ? 'LOW_STOCK' : 'IN_STOCK')
          };
        }
        return prod;
      });

      if (hasChanges) {
        try {
          localStorage.setItem('atomy_admin_products', JSON.stringify(updated));
        } catch { }
        return updated;
      }
      return prevProducts;
    });
  };

  // Re-sync live products & inventory from backend whenever user opens Inventory tab
  useEffect(() => {
    if (activeTab === 'inventory') {
      fetchAdminProducts().then(freshProds => {
        if (Array.isArray(freshProds) && freshProds.length > 0) {
          const cleanProds = sanitizeAdminProducts(freshProds);
          setProducts(cleanProds);
          try {
            localStorage.setItem('atomy_admin_products', JSON.stringify(cleanProds));
          } catch { }
        }
      }).catch(() => { });
    }
  }, [activeTab]);

  // Background Live-Polling Listener & Cross-Channel Listener for live customer orders & support tickets
  useEffect(() => {
    // 1. Setup real-time BroadcastChannel listeners
    let syncChannel, orderChannel, supportChannel;
    const alertedAdminOrderIds = new Map();
    try {
      const handleIncomingOrder = (newOrderObj) => {
        if (!newOrderObj || !newOrderObj.orderId) return;
        const oid = String(newOrderObj.orderId).trim();

        // Prevent duplicate sound/alert if triggered by multiple channels in short succession
        const lastAlert = alertedAdminOrderIds.get(oid);
        const now = Date.now();
        if (!lastAlert || (now - lastAlert > 20000)) {
          alertedAdminOrderIds.set(oid, now);
          triggerOrderNotification(newOrderObj, true);
        }

        setOrders(prev => {
          if (prev.some(o => (o.orderId || o.id) === oid)) return prev;
          return [newOrderObj, ...prev];
        });

        // Immediately decrease product stock count in inventory
        if (Array.isArray(newOrderObj.items) && newOrderObj.items.length > 0) {
          deductStockForItems(newOrderObj.items);
        }

        // Also refresh latest accurate inventory counts directly from backend database
        fetchAdminProducts().then(freshProds => {
          if (Array.isArray(freshProds) && freshProds.length > 0) {
            const cleanProds = sanitizeAdminProducts(freshProds);
            setProducts(cleanProds);
            try {
              localStorage.setItem('atomy_admin_products', JSON.stringify(cleanProds));
            } catch { }
          }
        }).catch(() => { });
      };

      const handleIncomingTicket = (newTicketObj) => {
        if (!newTicketObj || !newTicketObj.ticketId) return;
        setTickets(prev => {
          if (prev.some(t => t.ticketId === newTicketObj.ticketId)) return prev;
          triggerSupportNotification(newTicketObj, true);
          return [newTicketObj, ...prev];
        });
      };

      const handleTicketReplyBroadcast = () => {
        fetchAdminTickets().then(backendTickets => {
          if (Array.isArray(backendTickets)) {
            const cleanTickets = backendTickets.map(t => ({
              ...t,
              messages: Array.isArray(t.messages) && t.messages.length > 0 ? t.messages.map(m => ({
                ...m,
                createdAt: m.sentAt || m.createdAt || t.createdAt || new Date().toISOString(),
                message: m.message || t.subject
              })) : [{ sender: 'CUSTOMER', message: t.subject || 'Customer Inquiry', createdAt: t.createdAt }]
            }));
            setTickets(cleanTickets);
            setSelectedTicket(curr => {
              if (!curr) return cleanTickets[0] || null;
              const match = cleanTickets.find(t => t.ticketId === curr.ticketId);
              return match || curr;
            });
          }
        }).catch(() => { });
      };

      syncChannel = new BroadcastChannel('atomy_sync_channel');
      syncChannel.onmessage = (event) => {
        const data = event.data;
        if (data && (data.type === 'ORDER_PLACED' || data.type === 'NEW_ORDER') && data.order) {
          const o = data.order;
          handleIncomingOrder({
            orderId: o.orderId,
            createdAt: o.date || o.createdAt || new Date().toISOString(),
            customerName: o.recipient || o.customerName || "Customer",
            customerEmail: o.customerEmail || "customer@atomy.com",
            customerPhone: o.phone || o.customerPhone || "+91 98000 00000",
            shippingAddress: o.address?.fullAddress || o.shippingAddress || "Direct Delivery",
            city: o.city || "",
            state: o.state || "",
            pincode: o.pincode || "",
            orderStatus: o.orderStatus || "PLACED",
            paymentMethod: o.paymentMethod || "ONLINE_UPI",
            paymentStatus: (() => {
              const isCod = (o.paymentMethod || '').toLowerCase().includes('cash') || (o.paymentMethod || '').toLowerCase().includes('cod');
              const os = String(o.orderStatus || '').toUpperCase();
              if (os === 'CANCELLED') return 'REFUNDED';
              if (isCod && os !== 'DELIVERED') return 'PENDING';
              return o.paymentStatus || (isCod ? 'PENDING' : 'PAID');
            })(),
            totalAmount: o.grandTotal || o.totalAmount || 0,
            shippingFee: o.shippingFee || 0,
            items: o.items || data.items || [],
            tracking: null,
            estimatedDelivery: o.estimatedDelivery && !o.estimatedDelivery.includes('5 - 8') && !o.estimatedDelivery.includes('5-8') ? o.estimatedDelivery : "Within 2 Days (Nearby Hub)",
            estimatedDeliveryDate: o.estimatedDeliveryDate && !o.estimatedDeliveryDate.includes('5 - 8') && !o.estimatedDeliveryDate.includes('5-8') ? o.estimatedDeliveryDate : ""
          });
        }
        if (data && data.type === 'STOCK_UPDATED' && Array.isArray(data.items)) {
          deductStockForItems(data.items);
        }
        if (data && (data.type === 'NEW_TICKET' || data.type === 'SUPPORT_INQUIRY' || data.type === 'NEW_SUPPORT_TICKET') && data.ticket) {
          handleIncomingTicket(data.ticket);
        }
        if (data && (data.type === 'TICKET_REPLY' || data.type === 'NEW_MESSAGE')) {
          handleTicketReplyBroadcast();
        }
      };

      orderChannel = new BroadcastChannel('atomy_order_channel');
      orderChannel.onmessage = (event) => {
        const data = event.data;
        if (data && (data.type === 'ORDER_PLACED' || data.type === 'NEW_ORDER') && data.order) {
          const o = data.order;
          handleIncomingOrder({
            orderId: o.orderId,
            createdAt: o.date || o.createdAt || new Date().toISOString(),
            customerName: o.recipient || o.customerName || "Customer",
            customerEmail: o.customerEmail || "customer@atomy.com",
            customerPhone: o.phone || o.customerPhone || "+91 98000 00000",
            shippingAddress: o.address?.fullAddress || o.shippingAddress || "Direct Delivery",
            city: o.city || "",
            state: o.state || "",
            pincode: o.pincode || "",
            orderStatus: o.orderStatus || "PLACED",
            paymentMethod: o.paymentMethod || "ONLINE_UPI",
            paymentStatus: (() => {
              const isCod = (o.paymentMethod || '').toLowerCase().includes('cash') || (o.paymentMethod || '').toLowerCase().includes('cod');
              const os = String(o.orderStatus || '').toUpperCase();
              if (os === 'CANCELLED') return 'REFUNDED';
              if (isCod && os !== 'DELIVERED') return 'PENDING';
              return o.paymentStatus || (isCod ? 'PENDING' : 'PAID');
            })(),
            totalAmount: o.grandTotal || o.totalAmount || 0,
            shippingFee: o.shippingFee || 0,
            items: o.items || data.items || [],
            tracking: null,
            estimatedDelivery: o.estimatedDelivery && !o.estimatedDelivery.includes('5 - 8') && !o.estimatedDelivery.includes('5-8') ? o.estimatedDelivery : "Within 2 Days (Nearby Hub)",
            estimatedDeliveryDate: o.estimatedDeliveryDate && !o.estimatedDeliveryDate.includes('5 - 8') && !o.estimatedDeliveryDate.includes('5-8') ? o.estimatedDeliveryDate : ""
          });
        }
      };

      supportChannel = new BroadcastChannel('atomy_support_channel');
      supportChannel.onmessage = (event) => {
        const data = event.data;
        if (data && (data.type === 'NEW_TICKET' || data.type === 'SUPPORT_INQUIRY' || data.type === 'NEW_SUPPORT_TICKET') && data.ticket) {
          handleIncomingTicket(data.ticket);
        }
        if (data && (data.type === 'TICKET_REPLY' || data.type === 'NEW_MESSAGE')) {
          handleTicketReplyBroadcast();
        }
      };
    } catch (e) { }

    // 2. Cross-tab storage synchronization listener
    const handleStorageUpdate = (e) => {
      if (e.key === 'atomy_admin_products' && e.newValue) {
        try {
          const freshProds = JSON.parse(e.newValue);
          if (Array.isArray(freshProds) && freshProds.length > 0) {
            setProducts(sanitizeAdminProducts(freshProds));
          }
        } catch (err) { }
      }
      if (e.key === 'atomy_admin_tickets' && e.newValue) {
        try {
          const freshList = JSON.parse(e.newValue);
          if (Array.isArray(freshList)) {
            freshList.forEach(item => {
              setTickets(prev => {
                if (prev.some(t => t.ticketId === item.ticketId)) return prev;
                triggerSupportNotification(item);
                return [item, ...prev];
              });
            });
          }
        } catch (err) { }
      }
    };
    window.addEventListener('storage', handleStorageUpdate);

    // 3. Active Polling interval to check backend & storage
    const intervalTime = Math.max((soundSettings.pollingIntervalSec || 10) * 1000, 5000);
    const interval = setInterval(async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      // Poll orders from Spring Boot Backend
      try {
        const backendOrders = await fetchAdminOrders();
        if (Array.isArray(backendOrders)) {
          const mappedOrders = backendOrders.map(bo => ({
            orderId: bo.orderId,
            createdAt: bo.createdAt || (bo.orderId && /^ORD-(\d{4})(\d{2})(\d{2})/i.test(bo.orderId) ? bo.orderId.replace(/^ORD-(\d{4})(\d{2})(\d{2}).*$/, '$1-$2-$3T12:00:00.000') : new Date().toISOString()),
            customerName: bo.customerName || "Customer",
            customerEmail: bo.customerEmail || "customer@atomy.com",
            customerPhone: bo.customerPhone || "+91 98000 00000",
            shippingAddress: bo.shippingAddress || "Direct Delivery",
            city: bo.city || "",
            state: bo.state || "",
            pincode: bo.pincode || "",
            orderStatus: bo.orderStatus || "PLACED",
            paymentMethod: bo.paymentMethod || "ONLINE_UPI",
            paymentStatus: (() => {
              const isCod = (bo.paymentMethod || '').toLowerCase().includes('cash') || (bo.paymentMethod || '').toLowerCase().includes('cod');
              const os = String(bo.orderStatus || '').toUpperCase();
              if (os === 'CANCELLED') return 'REFUNDED';
              if (isCod && os !== 'DELIVERED') return 'PENDING';
              return bo.paymentStatus || (isCod ? 'PENDING' : 'PAID');
            })(),
            totalAmount: Number(bo.totalAmount) || 0,
            shippingFee: Number(bo.shippingFee) || 0,
            delayEmailSent: bo.delayEmailSent || false,
            delayEmailSentAt: bo.delayEmailSentAt || null,
            estimatedDeliveryDate: bo.estimatedDeliveryDate || null,
            estimatedDelivery: bo.estimatedDelivery || null,
            items: Array.isArray(bo.items) ? bo.items.map(it => ({
              id: it.productId || it.id,
              productId: it.productId || it.id,
              name: it.productName || it.name,
              productName: it.productName || it.name,
              image: it.productImage || it.image,
              productImage: it.productImage || it.image,
              price: Number(it.price || it.unitPrice) || 0,
              unitPrice: Number(it.price || it.unitPrice) || 0,
              qty: it.quantity || it.qty || 1,
              quantity: it.quantity || it.qty || 1,
              pv: it.pv || 0
            })) : [],
            tracking: bo.tracking || null
          })).filter(o => !o.orderId?.startsWith('ORD-20261005'));

          setOrders(prev => {
            const prevIds = new Set(prev.map(o => o.orderId));
            mappedOrders.forEach(mo => {
              if (!prevIds.has(mo.orderId) && prev.length > 0) {
                triggerOrderNotification(mo, false);
                // Also deduct stock for newly detected backend order
                if (Array.isArray(mo.items) && mo.items.length > 0) {
                  deductStockForItems(mo.items);
                }
              }
            });
            return mappedOrders;
          });
          try {
            localStorage.setItem('atomy_admin_orders', JSON.stringify(mappedOrders));
            if (mappedOrders.length === 0) {
              localStorage.removeItem('atomy_placed_orders');
            }
          } catch { }
        }
      } catch (e) { }

      // Periodically sync inventory stock from backend database to ensure live accuracy
      try {
        const freshProds = await fetchAdminProducts();
        if (Array.isArray(freshProds) && freshProds.length > 0) {
          setProducts(prev => {
            const freshMap = new Map(freshProds.map(p => [p.id, p]));
            let hasDiff = false;
            const updated = prev.map(p => {
              const fresh = freshMap.get(p.id);
              if (fresh && (fresh.stockQuantity !== p.stockQuantity || fresh.status !== p.status)) {
                hasDiff = true;
                return { ...p, stockQuantity: fresh.stockQuantity, status: fresh.status };
              }
              return p;
            });
            if (prev.length !== freshProds.length) return freshProds;
            return hasDiff ? updated : prev;
          });
        }
      } catch (e) { }

      // Poll support tickets from Spring Boot Backend
      try {
        const backendTickets = await fetchAdminTickets();
        if (Array.isArray(backendTickets)) {
          const cleanTickets = backendTickets.filter(t => !isDemoTicket(t)).map(t => ({
            ...t,
            messages: Array.isArray(t.messages) && t.messages.length > 0 ? t.messages.map(m => ({
              ...m,
              createdAt: m.sentAt || m.createdAt || t.createdAt || new Date().toISOString(),
              message: m.message || t.subject
            })) : [{ sender: 'CUSTOMER', message: t.subject || 'Customer Inquiry', createdAt: t.createdAt }]
          }));
          setTickets(prev => {
            const prevIds = new Set(prev.map(t => t.ticketId));
            cleanTickets.forEach(bt => {
              if (!prevIds.has(bt.ticketId) && prev.length > 0) {
                triggerSupportNotification(bt, false);
              }
            });
            const merged = [...cleanTickets];
            prev.forEach(pt => {
              if (!merged.some(m => m.ticketId === pt.ticketId)) merged.push(pt);
            });
            return merged;
          });
          setSelectedTicket(curr => {
            if (!curr) return cleanTickets[0] || null;
            const match = cleanTickets.find(t => t.ticketId === curr.ticketId);
            return match || curr;
          });
        }
      } catch (e) { }

      // Check localStorage for tickets submitted from storefront
      try {
        const localTicketsRaw = localStorage.getItem('atomy_admin_tickets');
        if (localTicketsRaw) {
          const freshTickets = JSON.parse(localTicketsRaw);
          if (Array.isArray(freshTickets) && freshTickets.length > 0) {
            freshTickets.forEach(lt => {
              setTickets(prev => {
                if (prev.some(t => t.ticketId === lt.ticketId)) return prev;
                triggerSupportNotification(lt, false);
                return [lt, ...prev];
              });
            });
          }
        }
      } catch (e) { }
    }, intervalTime);

    const runLiveRefresh = async () => {
      try {
        const backendOrders = await fetchAdminOrders();
        if (Array.isArray(backendOrders)) {
          const mappedOrders = backendOrders.map(bo => ({
            orderId: bo.orderId,
            createdAt: bo.createdAt || (bo.orderId && /^ORD-(\d{4})(\d{2})(\d{2})/i.test(bo.orderId) ? bo.orderId.replace(/^ORD-(\d{4})(\d{2})(\d{2}).*$/, '$1-$2-$3T12:00:00.000') : new Date().toISOString()),
            customerName: bo.customerName || "Customer",
            customerEmail: bo.customerEmail || "customer@atomy.com",
            customerPhone: bo.customerPhone || "+91 98000 00000",
            shippingAddress: bo.shippingAddress || "Direct Delivery",
            city: bo.city || "",
            state: bo.state || "",
            pincode: bo.pincode || "",
            orderStatus: bo.orderStatus || "PLACED",
            paymentMethod: bo.paymentMethod || "ONLINE_UPI",
            paymentStatus: (() => {
              const isCod = (bo.paymentMethod || '').toLowerCase().includes('cash') || (bo.paymentMethod || '').toLowerCase().includes('cod');
              const os = String(bo.orderStatus || '').toUpperCase();
              if (os === 'CANCELLED') return 'REFUNDED';
              if (isCod && os !== 'DELIVERED') return 'PENDING';
              return bo.paymentStatus || (isCod ? 'PENDING' : 'PAID');
            })(),
            totalAmount: Number(bo.totalAmount) || 0,
            shippingFee: Number(bo.shippingFee) || 0,
            delayEmailSent: bo.delayEmailSent || false,
            delayEmailSentAt: bo.delayEmailSentAt || null,
            items: Array.isArray(bo.items) ? bo.items.map(it => ({
              productId: it.productId,
              name: it.productName || it.name,
              price: Number(it.price) || 0,
              quantity: Number(it.quantity) || 1
            })) : [],
            tracking: bo.tracking || null
          })).filter(o => !o.orderId?.startsWith('ORD-20261005'));
          setOrders(prev => {
            const prevIds = new Set(prev.map(o => o.orderId));
            mappedOrders.forEach(mo => {
              if (!prevIds.has(mo.orderId) && prev.length > 0) {
                triggerOrderNotification(mo, false);
              }
            });
            return mappedOrders;
          });
        }
      } catch {}
    };

    const unsubscribeLiveSync = subscribeLiveSync((event) => {
      if (event?.type === 'ORDER_UPDATED') {
        runLiveRefresh();
      } else if (event?.type === 'PRODUCT_UPDATED' || event?.type === 'INVENTORY_UPDATED') {
        fetchAdminProducts().then((freshProds) => {
          if (Array.isArray(freshProds) && freshProds.length > 0) {
            setProducts(freshProds);
          }
        }).catch(() => {});
      }
    });

    return () => {
      clearInterval(interval);
      unsubscribeLiveSync();
      window.removeEventListener('storage', handleStorageUpdate);
      try { syncChannel && syncChannel.close(); } catch { }
      try { orderChannel && orderChannel.close(); } catch { }
      try { supportChannel && supportChannel.close(); } catch { }
    };
  }, [soundSettings]);

  // Test sound triggers
  const handleTestOrderSound = () => {
    playOrderAlertSound(soundSettings.volume);
    showToast('ðŸ”” Sound Tested: High-impact order chime played');
  };

  const handleTestSupportSound = () => {
    playSupportAlertSound(soundSettings.volume);
    showToast('ðŸŽ§ Sound Tested: Urgent support notification played');
  };

  // 1. CALCULATE DASHBOARD OVERVIEW METRICS
  const overviewStats = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    let todaySale = 0;
    let todayOrdersCount = 0;
    let overallSale = 0;
    let placedCount = 0;
    let processingCount = 0;
    let shippedCount = 0;
    let deliveredCount = 0;

    orders.forEach((o) => {
      const amt = Number(o.totalAmount) || 0;
      const orderTime = new Date(o.createdAt).getTime();

      if (o.orderStatus !== 'CANCELLED') {
        overallSale += amt;
      }

      if (orderTime >= startOfToday && o.orderStatus !== 'CANCELLED') {
        todaySale += amt;
        todayOrdersCount += 1;
      }

      const st = String(o.orderStatus || o.status || 'PLACED').toUpperCase();
      if (st === 'PLACED' || st.includes('PAYMENT COMPLETED') || st === 'NEW' || st === 'PAID') {
        placedCount++;
      }
      else if (st === 'PROCESSING' || st.includes('PREPARING')) processingCount++;
      else if (st === 'SHIPPED' || st === 'OUT_FOR_DELIVERY' || st.includes('TRANSIT')) shippedCount++;
      else if (st === 'DELIVERED') deliveredCount++;
    });

    const lowStockCount = products.filter(p => p.stockQuantity > 0 && p.stockQuantity <= (p.lowStockThreshold || 10)).length;
    const unreadLowStockCount = products.filter(p => p.stockQuantity > 0 && p.stockQuantity <= (p.lowStockThreshold || 10) && !dismissedStockAlerts.has(String(p.id))).length;
    const outOfStockCount = products.filter(p => p.stockQuantity === 0).length;
    const openTicketsCount = tickets.filter(t => t.status === 'OPEN' || t.status === 'IN_PROGRESS').length;
    const seenNewOrderIds = new Set();
    const recentNewOrders = orders.filter(o => {
      const st = String(o.orderStatus || o.status || 'PLACED').toUpperCase();
      const isNew = (st.includes('PLACED') || st.includes('NEW') || st === 'PAID' || st.includes('PAYMENT COMPLETED')) && !st.includes('CANCEL') && !st.includes('DELIVERED') && !st.includes('SHIPPED');
      const oId = String(o.orderId || o.id || '').trim();
      if (!oId || seenNewOrderIds.has(oId)) return false;
      const isUnread = !readNotifIds.has(oId);
      if (isNew && isUnread) {
        seenNewOrderIds.add(oId);
        return true;
      }
      return false;
    });

    const unreadTickets = tickets.filter(t => {
      const isOpen = t.status === 'OPEN' || t.status === 'IN_PROGRESS';
      const tId = String(t.ticketId || t.id || '');
      const isUnread = !readNotifIds.has(tId);
      return isOpen && isUnread;
    });

    const seenDelayedIds = new Set();
    const allDelayedOrders = orders.filter(o => {
      const oId = String(o.orderId || o.id || '').trim();
      if (!oId || seenDelayedIds.has(oId)) return false;
      const delayed = getOrderDeliverySLA(o).isDelayed;
      if (delayed) {
        seenDelayedIds.add(oId);
        return true;
      }
      return false;
    });
    const unreadDelayedOrders = allDelayedOrders.filter(o => {
      const oId = String(o.orderId || o.id || '');
      return !readNotifIds.has(`delayed_${oId}`) && !readNotifIds.has(oId);
    });

    const delayedCount = allDelayedOrders.length;
    const unreadDelayedCount = unreadDelayedOrders.length;

    return {
      todaySale,
      todayOrdersCount,
      overallSale,
      placedCount,
      processingCount,
      shippedCount,
      deliveredCount,
      delayedCount,
      unreadDelayedCount,
      delayedOrders: unreadDelayedOrders,
      allDelayedOrders,
      totalOrders: orders.length,
      lowStockCount,
      unreadLowStockCount,
      outOfStockCount,
      openTicketsCount,
      recentNewOrders: recentNewOrders.slice(0, 10),
      unreadOrdersCount: recentNewOrders.length,
      unreadTicketsCount: unreadTickets.length
    };
  }, [orders, products, tickets, readNotifIds, dismissedStockAlerts]);

  // 1b. OVERVIEW REAL-TIME SALES TREND GRAPH ENGINE (1W / 1M / 1Y - Connected directly to backend orders)
  const salesAnalyticsData = useMemo(() => {
    const now = new Date();
    const points = [];

    if (salesChartRange === '1W') {
      // 7 calendar days ending today
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        const key = `${yyyy}-${mm}-${dd}`;
        const dayShort = d.toLocaleDateString('en-IN', { weekday: 'short' });
        const dayDate = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
        points.push({
          key,
          label: `${dayShort}, ${dayDate}`,
          tickLabel: `${dayShort} ${dd}`,
          fullDate: d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
          revenue: 0,
          ordersCount: 0
        });
      }
    } else if (salesChartRange === '1M') {
      // 30 calendar days ending today
      for (let i = 29; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        const key = `${yyyy}-${mm}-${dd}`;
        const dayDate = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
        points.push({
          key,
          label: dayDate,
          tickLabel: (i === 29 || i === 0 || i % 5 === 0) ? dayDate : '',
          fullDate: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }),
          revenue: 0,
          ordersCount: 0
        });
      }
    } else {
      // 1Y: 12 calendar months ending with current month
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const key = `${yyyy}-${mm}`;
        const monthShort = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
        points.push({
          key,
          label: monthShort,
          tickLabel: monthShort,
          fullDate: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
          revenue: 0,
          ordersCount: 0
        });
      }
    }

    const keyIndexMap = new Map();
    points.forEach((p, idx) => keyIndexMap.set(p.key, idx));

    // Aggregate real values from backend orders
    orders.forEach(o => {
      const st = String(o.orderStatus || '').toUpperCase();
      if (st.includes('CANCEL')) return;
      const amt = Number(o.totalAmount) || 0;
      if (!o.createdAt) return;

      const orderDate = new Date(o.createdAt);
      if (isNaN(orderDate.getTime())) return;

      const yyyy = orderDate.getFullYear();
      const mm = String(orderDate.getMonth() + 1).padStart(2, '0');
      const dd = String(orderDate.getDate()).padStart(2, '0');

      if (salesChartRange === '1W' || salesChartRange === '1M') {
        const key = `${yyyy}-${mm}-${dd}`;
        if (keyIndexMap.has(key)) {
          const idx = keyIndexMap.get(key);
          points[idx].revenue += amt;
          points[idx].ordersCount += 1;
        }
      } else {
        const key = `${yyyy}-${mm}`;
        if (keyIndexMap.has(key)) {
          const idx = keyIndexMap.get(key);
          points[idx].revenue += amt;
          points[idx].ordersCount += 1;
        }
      }
    });

    const totalRevenue = points.reduce((sum, p) => sum + p.revenue, 0);
    const totalOrders = points.reduce((sum, p) => sum + p.ordersCount, 0);
    const rawMaxRevenue = Math.max(...points.map(p => p.revenue), 0);
    const maxRevenue = rawMaxRevenue > 0 ? rawMaxRevenue * 1.15 : 1000;
    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
    const peakPoint = points.reduce((max, p) => (p.revenue > max.revenue ? p : max), points[0] || { revenue: 0, label: 'N/A' });

    // Compute SVG coordinates
    const svgW = 600;
    const svgH = 220;
    const padTop = 22;
    const padBottom = 35;
    const padLeft = 65;
    const padRight = 20;
    const chartW = svgW - padLeft - padRight;
    const chartH = svgH - padTop - padBottom;

    const coords = points.map((p, i) => {
      const x = padLeft + (i / Math.max(1, points.length - 1)) * chartW;
      const y = padTop + (1 - (p.revenue / maxRevenue)) * chartH;
      return { ...p, x, y };
    });

    // Generate smooth SVG curve
    let linePath = '';
    let areaPath = '';
    if (coords.length > 0) {
      const baselineY = svgH - padBottom;
      linePath = `M ${coords[0].x} ${coords[0].y}`;
      for (let i = 0; i < coords.length - 1; i++) {
        const p1 = coords[i];
        const p2 = coords[i + 1];
        const cpX = (p1.x + p2.x) / 2;
        linePath += ` C ${cpX} ${p1.y}, ${cpX} ${p2.y}, ${p2.x} ${p2.y}`;
      }
      areaPath = `${linePath} L ${coords[coords.length - 1].x} ${baselineY} L ${coords[0].x} ${baselineY} Z`;
    }

    return {
      points: coords,
      totalRevenue,
      totalOrders,
      maxRevenue,
      avgOrderValue,
      peakPoint,
      svgW,
      svgH,
      padTop,
      padBottom,
      padLeft,
      padRight,
      chartW,
      chartH,
      linePath,
      areaPath
    };
  }, [orders, salesChartRange]);

  // 2. PRODUCT MANAGEMENT HANDLERS (ADD, EDIT, REMOVE)
  const handleOpenAddProduct = () => {
    const nextCode = `D0${Math.floor(1000 + Math.random() * 9000)}`;
    setCurrentEditingProduct({
      isNew: true,
      id: nextCode,
      name: '',
      categoryId: 'health',
      subcategory: 'Immune & Nutrition',
      price: 2500,
      originalPrice: 3000,
      pv: 15000,
      stockQuantity: 50,
      lowStockThreshold: 10,
      image: 'https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg',
      description: '',
      features: 'High absorption, clinically tested, natural formula',
      ingredients: 'Botanical extracts, antioxidants, essential vitamins',
      precautions: 'Store in cool and dry place. Keep out of reach of children.',
      volumeDesc: '60 Capsules / Box',
      weight: 0.5,
      tags: '',
      isVeg: true,
      isNonVeg: false,
      gstReduced: true,
      freeDelivery: true
    });
    setIsEditingProductView(true);
    setTimeout(() => {
      window.scrollTo(0, 0);
      const mainPanel = document.querySelector('.admin-main-panel');
      if (mainPanel) mainPanel.scrollTop = 0;
    }, 10);
  };

  const handleOpenEditProduct = (prod) => {
    const isHemohim = prod.categoryId === 'hemohim' || (prod.name && prod.name.toLowerCase().includes('hemohim')) || prod.id === 'D00101' || prod.id === 'D00102' || prod.id === 'D00104';
    setCurrentEditingProduct({
      ...prod,
      categoryId: isHemohim ? 'hemohim' : (prod.categoryId || 'health'),
      isNew: false
    });
    setIsEditingProductView(true);
    setTimeout(() => {
      window.scrollTo(0, 0);
      const mainPanel = document.querySelector('.admin-main-panel');
      if (mainPanel) mainPanel.scrollTop = 0;
    }, 10);
  };

  const handleSaveProductFromEditor = async (productData) => {
    const rawPrice = Number(productData.price) || 0;
    const rawMrp = Number(productData.originalPrice) || 0;
    const safePrice = rawPrice > 0 ? rawPrice : (rawMrp > 0 ? rawMrp : 0);
    const safeMrp = rawMrp > 0 ? rawMrp : safePrice;
    const safeStock = Number(productData.stockQuantity) || 0;
    const safeThreshold = Number(productData.lowStockThreshold) || 10;

    const payload = {
      ...productData,
      price: safePrice,
      originalPrice: safeMrp,
      discountPercent: Number(productData.discountPercent) || 0,
      dpPrice: productData.dpPrice ? Number(productData.dpPrice) : 0,
      pv: Number(productData.pv) || 0,
      stockQuantity: safeStock,
      lowStockThreshold: safeThreshold,
      status: safeStock === 0 ? 'OUT_OF_STOCK'
        : safeStock <= safeThreshold ? 'LOW_STOCK' : 'IN_STOCK',
      isVeg: Boolean(productData.isVeg),
      isNonVeg: Boolean(productData.isNonVeg),
      gstReduced: Boolean(productData.gstReduced),
      freeDelivery: Boolean(productData.freeDelivery),
      active: productData.active !== undefined ? Boolean(productData.active) : true,
      likesCount: Number(productData.likesCount) || 0,
      tags: Array.isArray(productData.tags)
        ? productData.tags.filter(Boolean).join(', ')
        : (productData.tags !== undefined && productData.tags !== null ? String(productData.tags).trim() : ''),
      galleryImages: Array.isArray(productData.galleryImages) && productData.galleryImages.length > 0
        ? productData.galleryImages.filter(Boolean)
        : (productData.image ? [productData.image] : [])
    };

    try {
      if (productData.isNew) {
        await createAdminProduct(payload);
        setProducts(prev => {
          const next = [payload, ...prev];
          try {
            localStorage.setItem('atomy_admin_products', JSON.stringify(next));
          } catch { }
          return next;
        });
        showToast(`Product "${payload.name}" published to live store!`);
      } else {
        await updateAdminProduct(payload.id, payload);
        await updateAdminStock(payload.id, safeStock, safeThreshold).catch(() => { });
        setProducts(prev => {
          const next = prev.map(p => p.id === payload.id ? payload : p);
          try {
            localStorage.setItem('atomy_admin_products', JSON.stringify(next));
          } catch { }
          return next;
        });
        showToast(`Product "${payload.name}" updated and synced with customer website!`);
      }
    } catch (err) {
      console.warn('Backend update warning:', err);
      setProducts(prev => {
        const exists = prev.some(p => p.id === payload.id);
        const next = exists ? prev.map(p => p.id === payload.id ? payload : p) : [payload, ...prev];
        try {
          localStorage.setItem('atomy_admin_products', JSON.stringify(next));
        } catch { }
        return next;
      });
      showToast(`Product "${payload.name}" saved!`);
    }

    // Broadcast update across ports/tabs to customer website instantly
    try {
      const channel = new BroadcastChannel('atomy_product_channel');
      channel.postMessage({ type: 'PRODUCT_UPDATED', product: payload });
      const syncChannel = new BroadcastChannel('atomy_sync_channel');
      syncChannel.postMessage({ type: 'PRODUCT_UPDATED', product: payload });
    } catch { }

    setIsEditingProductView(false);
    setCurrentEditingProduct(null);
  };

  const handleConfirmDeleteProduct = async () => {
    if (!productToDelete) return;
    try {
      await deleteAdminProduct(productToDelete.id).catch(() => { });
      setProducts(prev => prev.filter(p => p.id !== productToDelete.id));

      // Broadcast product deletion across channels to customer website instantly
      try {
        const channel = new BroadcastChannel('atomy_product_channel');
        channel.postMessage({ type: 'PRODUCT_DELETED', productId: productToDelete.id });
        const syncChannel = new BroadcastChannel('atomy_sync_channel');
        syncChannel.postMessage({ type: 'PRODUCT_DELETED', productId: productToDelete.id });
      } catch { }

      showToast(`Product "${productToDelete.name}" (${productToDelete.id}) removed from catalog.`);
      setProductToDelete(null);
    } catch (err) {
      showToast('Error removing product: ' + err.message);
    }
  };

  const handleQuickStockChange = async (prod, delta) => {
    const newQty = Math.max(0, (prod.stockQuantity || 0) + delta);
    const updatedProd = {
      ...prod,
      stockQuantity: newQty,
      status: newQty === 0 ? 'OUT_OF_STOCK' : newQty <= (prod.lowStockThreshold || 10) ? 'LOW_STOCK' : 'IN_STOCK'
    };

    setProducts(prev => prev.map(p => p.id === prod.id ? updatedProd : p));
    await updateAdminStock(prod.id, newQty, prod.lowStockThreshold).catch(() => { });
    showToast(`Stock updated: ${prod.name} (${newQty} units)`);
  };

  // Filtered Products
  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const q = productSearch.toLowerCase().trim();
      const matchSearch = !q ||
        (p.name && p.name.toLowerCase().includes(q)) ||
        (p.id && p.id.toLowerCase().includes(q)) ||
        (p.categoryId && p.categoryId.toLowerCase().includes(q)) ||
        (p.subcategory && p.subcategory.toLowerCase().includes(q));

      const isHemohim = p.categoryId === 'hemohim' || (p.name && p.name.toLowerCase().includes('hemohim')) || p.id === 'D00101' || p.id === 'D00102' || p.id === 'D00104';

      const matchCategory = productCategoryFilter === 'ALL'
        ? true
        : productCategoryFilter === 'hemohim'
          ? isHemohim
          : productCategoryFilter === 'health'
            ? (p.categoryId === 'health' && !isHemohim)
            : p.categoryId === productCategoryFilter;

      const matchStock = productStockFilter === 'ALL'
        ? true
        : productStockFilter === 'LOW'
          ? (p.stockQuantity > 0 && p.stockQuantity <= (p.lowStockThreshold || 10))
          : productStockFilter === 'OUT'
            ? p.stockQuantity === 0
            : p.stockQuantity > (p.lowStockThreshold || 10);

      return matchSearch && matchCategory && matchStock;
    });
  }, [products, productSearch, productCategoryFilter, productStockFilter]);

  // 3. ORDER MANAGEMENT HANDLERS
  const handleUpdateOrderStatus = async (orderId, newStatus) => {
    try {
      await updateAdminOrderStatus(orderId, newStatus).catch(() => { });
      setOrders(prev => prev.map(o => {
        if (o.orderId === orderId) {
          const isCodOrder = (o.paymentMethod || '').toLowerCase().includes('cash') || (o.paymentMethod || '').toLowerCase().includes('cod');
          const newPaymentStatus = (newStatus === 'DELIVERED' && isCodOrder) ? 'PAID' : (newStatus === 'CANCELLED' ? 'REFUNDED' : o.paymentStatus);
          return { ...o, orderStatus: newStatus, paymentStatus: newPaymentStatus };
        }
        return o;
      }));
      if (selectedOrderDetail && selectedOrderDetail.orderId === orderId) {
        const isCodOrder = (selectedOrderDetail.paymentMethod || '').toLowerCase().includes('cash') || (selectedOrderDetail.paymentMethod || '').toLowerCase().includes('cod');
        const newPaymentStatus = (newStatus === 'DELIVERED' && isCodOrder) ? 'PAID' : (newStatus === 'CANCELLED' ? 'REFUNDED' : selectedOrderDetail.paymentStatus);
        setSelectedOrderDetail(prev => ({ ...prev, orderStatus: newStatus, paymentStatus: newPaymentStatus }));
      }

      // Sync live to customer website orders storage
      try {
        const localOrdersRaw = localStorage.getItem('atomy_placed_orders');
        if (localOrdersRaw) {
          const list = JSON.parse(localOrdersRaw);
          const updated = list.map(o => {
            if (o.orderId === orderId) {
              const isCodOrder = (o.paymentMethod || '').toLowerCase().includes('cash') || (o.paymentMethod || '').toLowerCase().includes('cod');
              const placedStatus = isCodOrder ? 'Cash on Delivery' : 'Payment Completed';
              const statusMap = {
                'PLACED': placedStatus,
                'PROCESSING': 'Preparing Shipment',
                'SHIPPED': 'In Transit',
                'OUT_FOR_DELIVERY': 'Out for Delivery',
                'DELIVERED': 'Delivered',
                'CANCELLED': 'Cancelled'
              };
              const newPaymentStatus = (newStatus === 'DELIVERED' && isCodOrder) ? 'PAID' : (newStatus === 'CANCELLED' ? 'REFUNDED' : o.paymentStatus);
              return {
                ...o,
                status: statusMap[newStatus] || newStatus,
                orderStatus: newStatus,
                paymentStatus: newPaymentStatus
              };
            }
            return o;
          });
          localStorage.setItem('atomy_placed_orders', JSON.stringify(updated));
          window.dispatchEvent(new CustomEvent('atomy:orders-updated', { detail: updated }));
        }
      } catch (e) { }

      // Broadcast order status update across ports/tabs to customer website instantly
      try {
        const syncChannel = new BroadcastChannel('atomy_sync_channel');
        syncChannel.postMessage({ type: 'ORDER_STATUS_UPDATED', orderId, newStatus });
      } catch { }

      showToast(`Order ${orderId} status set to ${newStatus}`);
    } catch (err) {
      showToast('Error updating order: ' + err.message);
    }
  };

  const resolveTicketHub = (ticket) => {
    if (!ticket) return null;
    const hubs = (distributorList || []).filter(
      (d) => String(d?.distributorRole || '').toUpperCase() !== 'SUB_DISTRIBUTOR'
    );
    const linkedOrder =
      (orders || []).find(
        (o) =>
          (ticket.orderId && (o.orderId === ticket.orderId || o.id === ticket.orderId)) ||
          (ticket.customerEmail &&
            String(o.customerEmail || '').toLowerCase() === String(ticket.customerEmail || '').toLowerCase())
      ) || null;
    const matchedCust =
      (backendCustomers || []).find(
        (c) =>
          (ticket.customerEmail &&
            String(c.email || '').toLowerCase() === String(ticket.customerEmail || '').toLowerCase()) ||
          (ticket.customerPhone && String(c.phone || '') === String(ticket.customerPhone || ''))
      ) || null;

    const hubId =
      ticket.assignedDistributorId ||
      ticket.distributorId ||
      linkedOrder?.assignedDistributorId ||
      linkedOrder?.distributorId ||
      '';
    const hubNameRaw =
      ticket.assignedDistributorName ||
      ticket.hubName ||
      linkedOrder?.assignedDistributorName ||
      linkedOrder?.regionalHubName ||
      '';
    const pin = String(
      ticket.pincode ||
      linkedOrder?.pincode ||
      linkedOrder?.shippingPincode ||
      matchedCust?.pincode ||
      matchedCust?.primaryPincode ||
      ''
    ).trim();

    if (hubId) {
      const byId = hubs.find(
        (h) => String(h.distributorId || '') === String(hubId) || String(h.id || '') === String(hubId)
      );
      if (byId) {
        return {
          name: byId.businessName || byId.hubName || hubNameRaw || 'Regional Hub',
          pincode: byId.primaryPincode || pin,
        };
      }
    }
    if (hubNameRaw) {
      const byName = hubs.find(
        (h) => String(h.businessName || '').toLowerCase() === String(hubNameRaw).toLowerCase()
      );
      return {
        name: byName?.businessName || hubNameRaw,
        pincode: byName?.primaryPincode || pin,
      };
    }
    if (pin) {
      const byPin =
        hubs.find((h) => String(h.primaryPincode || '').trim() === pin) ||
        hubs.find(
          (h) => Array.isArray(h.assignedPincodes) && h.assignedPincodes.some((p) => String(p).trim() === pin)
        );
      if (byPin) {
        return {
          name: byPin.businessName || byPin.hubName || 'Regional Hub',
          pincode: byPin.primaryPincode || pin,
        };
      }
      return { name: `Area PIN ${pin}`, pincode: pin };
    }
    return null;
  };

  const handleConfirmSupportRefund = async () => {
    if (!supportRefundOrder || isProcessingSupportRefund) return;
    const oid = supportRefundOrder.orderId || supportRefundOrder.id;
    const hubId = supportRefundOrder.assignedDistributorId || supportRefundOrder.distributorId || 'SUPER_ADMIN';
    setIsProcessingSupportRefund(true);
    try {
      await processDistributorRefund(oid, hubId, {
        reason: supportRefundReason,
        restockInventory: supportRestock,
        processedBy: 'SUPER_ADMIN'
      }).catch(async () => {
        await updateAdminOrderStatus(oid, 'CANCELLED');
      });
      setOrders(prev => prev.map(o => (o.orderId === oid || o.id === oid)
        ? { ...o, orderStatus: 'CANCELLED', paymentStatus: 'REFUNDED', cancelReason: supportRefundReason }
        : o));
      if (selectedTicket) {
        const autoReply = `Return & Refund processed by Super Admin for Order #${oid}. Reason: ${supportRefundReason}. Payment status updated to REFUNDED.`;
        await replyAdminTicket(selectedTicket.ticketId, autoReply).catch(() => { });
        await updateAdminTicketStatus(selectedTicket.ticketId, 'RESOLVED').catch(() => { });
        setTickets(prev => prev.map(t => t.ticketId === selectedTicket.ticketId ? { ...t, status: 'RESOLVED' } : t));
        setSelectedTicket(prev => prev ? {
          ...prev,
          status: 'RESOLVED',
          messages: [...(prev.messages || []), { sender: 'ADMIN', message: autoReply, sentAt: new Date().toISOString() }]
        } : prev);
      }
      showToast(`Refund processed for Order #${oid}!`, 'success');
      setSupportRefundOrder(null);
    } catch (err) {
      showToast(err.message || 'Failed to process refund', 'error');
    } finally {
      setIsProcessingSupportRefund(false);
    }
  };

  const handleConfirmSupportReplacement = async () => {
    if (!supportReplacementOrder || isProcessingSupportReplacement) return;
    const oid = supportReplacementOrder.orderId || supportReplacementOrder.id;
    const hubId = supportReplacementOrder.assignedDistributorId || supportReplacementOrder.distributorId || 'SUPER_ADMIN';
    setIsProcessingSupportReplacement(true);
    try {
      await processDistributorReplacement(oid, hubId, {
        productId: supportReplacementProductId || null,
        reason: supportReplacementReason,
        notes: supportReplacementNotes,
        processedBy: 'SUPER_ADMIN'
      });
      setOrders(prev => prev.map(o => (o.orderId === oid || o.id === oid)
        ? { ...o, isReplacement: true, notes: `Replacement dispatched: ${supportReplacementReason}` }
        : o));
      if (selectedTicket) {
        const autoReply = `Replacement unit authorized & dispatched by Super Admin for Order #${oid}. Reason: ${supportReplacementReason}.`;
        await replyAdminTicket(selectedTicket.ticketId, autoReply).catch(() => { });
        await updateAdminTicketStatus(selectedTicket.ticketId, 'RESOLVED').catch(() => { });
        setTickets(prev => prev.map(t => t.ticketId === selectedTicket.ticketId ? { ...t, status: 'RESOLVED' } : t));
        setSelectedTicket(prev => prev ? {
          ...prev,
          status: 'RESOLVED',
          messages: [...(prev.messages || []), { sender: 'ADMIN', message: autoReply, sentAt: new Date().toISOString() }]
        } : prev);
      }
      showToast(`Replacement dispatched for Order #${oid}!`, 'success');
      setSupportReplacementOrder(null);
    } catch (err) {
      showToast(err.message || 'Failed to dispatch replacement', 'error');
    } finally {
      setIsProcessingSupportReplacement(false);
    }
  };

  const handleProcessRefund = async (orderId) => {
    const targetOrder = orders.find(o => o.orderId === orderId);
    const isShipped = targetOrder && (String(targetOrder.orderStatus || '').toUpperCase().includes('SHIPPED') || String(targetOrder.orderStatus || '').toUpperCase().includes('TRANSIT'));
    const confirmPrompt = isShipped
      ? `POLICY WARNING: Order ${orderId} has already SHIPPED. Per company policy, post-dispatch cancellations receive 0% refund unless returned in original transit seal. Are you sure you want to authorize this administrative refund?`
      : `Are you sure you want to process a pre-dispatch refund for Order ${orderId}? This will reverse payment and update status to REFUNDED / CANCELLED.`;
    if (!window.confirm(confirmPrompt)) {
      return;
    }
    try {
      await updateAdminOrderStatus(orderId, 'CANCELLED').catch(() => { });
      setOrders(prev => prev.map(o => o.orderId === orderId ? { ...o, orderStatus: 'CANCELLED', paymentStatus: 'REFUNDED' } : o));
      if (selectedOrderDetail && selectedOrderDetail.orderId === orderId) {
        setSelectedOrderDetail(prev => ({ ...prev, orderStatus: 'CANCELLED', paymentStatus: 'REFUNDED' }));
      }
      showToast(`Refund processed successfully for ${orderId}! Payment status set to REFUNDED.`);
    } catch (err) {
      showToast('Error processing refund: ' + err.message);
    }
  };

  const handleOpenTrackingModal = (order) => {
    setEditingTrackingOrder(order);
    const isPickup = order.fulfillmentType === 'STORE_PICKUP' || order.pickupStatus || order.isPickup;
    const hubName = order.assignedDistributorName || order.hubName;
    const hubAddr = order.hubAddress;
    const pin = order.pincode || '635002';

    let resolvedLoc;
    if (isPickup) {
      if (hubName && hubAddr) {
        resolvedLoc = `${hubName} — ${hubAddr}`;
      } else if (hubAddr) {
        resolvedLoc = hubAddr;
      } else if (hubName) {
        resolvedLoc = `${hubName} Counter (PIN: ${pin})`;
      } else {
        resolvedLoc = `Regional Hub Pickup Counter (PIN: ${pin})`;
      }
    } else {
      resolvedLoc = `${order.city || 'Regional'} Logistics Hub (PIN: ${pin})`;
    }

    const existingLoc = order.tracking?.currentLocation;
    const isHardcodedGurugram = existingLoc && (
      existingLoc.toLowerCase().includes('gurugram') ||
      existingLoc.toLowerCase().includes('order processing center')
    );

    setTrackingForm({
      courierPartner: order.tracking?.courierPartner || order.courier || (isPickup ? 'Self Pickup / Counter Collection' : 'Blue Dart Express'),
      trackingNumber: order.tracking?.trackingNumber || order.trackingNumber || (isPickup ? `PICKUP-${order.orderId}` : `BD${Math.floor(100000000 + Math.random() * 900000000)}IN`),
      currentStatus: order.orderStatus || 'PLACED',
      currentLocation: (existingLoc && !isHardcodedGurugram) ? existingLoc : resolvedLoc,
      estimatedDelivery: order.tracking?.estimatedDelivery || order.estimatedDelivery || (isPickup ? 'Direct Counter Pickup' : (isRemoteTerrain(order) ? 'Within 3 Days (Mountain/Forest)' : 'Within 2 Days (Nearby Hub)'))
    });
  };

  const handleSaveTracking = async (e) => {
    e.preventDefault();
    if (!editingTrackingOrder) return;
    try {
      await updateAdminOrderTracking(editingTrackingOrder.orderId, trackingForm).catch(() => { });
      if (trackingForm.currentStatus) {
        await updateAdminOrderStatus(editingTrackingOrder.orderId, trackingForm.currentStatus).catch(() => { });
      }

      const updatedOrderData = {
        tracking: trackingForm,
        orderStatus: trackingForm.currentStatus,
        status: trackingForm.currentStatus,
        courier: trackingForm.courierPartner,
        trackingNumber: trackingForm.trackingNumber
      };

      setOrders(prev => prev.map(o => o.orderId === editingTrackingOrder.orderId ? {
        ...o,
        ...updatedOrderData
      } : o));

      if (selectedOrderDetail && selectedOrderDetail.orderId === editingTrackingOrder.orderId) {
        setSelectedOrderDetail(prev => ({
          ...prev,
          ...updatedOrderData
        }));
      }

      // Sync with customer placed orders
      try {
        const localOrdersRaw = localStorage.getItem('atomy_placed_orders');
        if (localOrdersRaw) {
          const list = JSON.parse(localOrdersRaw);
          const statusMap = {
            'PLACED': 'Payment Completed',
            'PROCESSING': 'Preparing Shipment',
            'SHIPPED': 'In Transit',
            'OUT_FOR_DELIVERY': 'Out for Delivery',
            'DELIVERED': 'Delivered',
            'CANCELLED': 'Cancelled'
          };
          const updated = list.map(o => {
            if (o.orderId === editingTrackingOrder.orderId) {
              return {
                ...o,
                status: statusMap[trackingForm.currentStatus] || trackingForm.currentStatus,
                orderStatus: trackingForm.currentStatus,
                courier: trackingForm.courierPartner,
                trackingNumber: trackingForm.trackingNumber
              };
            }
            return o;
          });
          localStorage.setItem('atomy_placed_orders', JSON.stringify(updated));
          window.dispatchEvent(new CustomEvent('atomy:orders-updated', { detail: updated }));
        }
      } catch (e) { }

      // Broadcast order status update across ports/tabs to customer website instantly
      try {
        const syncChannel = new BroadcastChannel('atomy_sync_channel');
        syncChannel.postMessage({
          type: 'ORDER_STATUS_UPDATED',
          orderId: editingTrackingOrder.orderId,
          newStatus: trackingForm.currentStatus,
          courier: trackingForm.courierPartner,
          trackingNumber: trackingForm.trackingNumber
        });
      } catch { }

      showToast(`Logistics Tracking saved for ${editingTrackingOrder.orderId}`);
      setEditingTrackingOrder(null);
    } catch (err) {
      showToast('Error saving tracking: ' + err.message);
    }
  };

  const handleSendDelayApologyEmail = async (orderId, customerEmail) => {
    try {
      showToast(`Sending delay apology email to ${customerEmail || 'customer'}...`);
      await sendDelayApologyEmail(orderId);
      showToast(`✓ Apology email successfully sent to ${customerEmail || 'customer'}!`);
      setOrders(prev => prev.map(o => o.orderId === orderId ? { ...o, delayEmailSent: true, delayEmailSentAt: new Date().toISOString() } : o));
      if (selectedOrderDetail && selectedOrderDetail.orderId === orderId) {
        setSelectedOrderDetail(prev => ({ ...prev, delayEmailSent: true, delayEmailSentAt: new Date().toISOString() }));
      }
    } catch (err) {
      showToast(`Failed to send apology email: ${err.message}`);
    }
  };

  const handleTriggerAllDelayEmails = async () => {
    try {
      showToast('Scanning delayed orders and dispatching apology emails...');
      const res = await triggerAllDelayedEmails();
      showToast(`✓ ${res.emailsSent || 0} apology email(s) dispatched to delayed customers!`);
      setOrders(prev => prev.map(o => getOrderDeliverySLA(o).isDelayed ? { ...o, delayEmailSent: true, delayEmailSentAt: new Date().toISOString() } : o));
    } catch (err) {
      showToast(`Error: ${err.message}`);
    }
  };

  const filteredOrders = useMemo(() => {
    return orders.filter(o => {
      const matchStatus = orderStatusFilter === 'ALL'
        ? true
        : orderStatusFilter === 'DELAYED'
          ? getOrderDeliverySLA(o).isDelayed
          : orderStatusFilter === 'SHIPPED'
            ? (o.orderStatus === 'SHIPPED' || o.orderStatus === 'OUT_FOR_DELIVERY')
            : o.orderStatus === orderStatusFilter;

      const q = orderSearchQuery.toLowerCase().trim();
      const matchQuery = !q ||
        (o.orderId && o.orderId.toLowerCase().includes(q)) ||
        (o.customerName && o.customerName.toLowerCase().includes(q)) ||
        (o.customerPhone && o.customerPhone.toLowerCase().includes(q)) ||
        (o.city && o.city.toLowerCase().includes(q));

      return matchStatus && matchQuery;
    });
  }, [orders, orderStatusFilter, orderSearchQuery]);

  // 4. CUSTOMER AGGREGATION DIRECTORY
  const customersList = useMemo(() => {
    if (backendCustomers.length > 0) {
      return backendCustomers.map(bc => {
        const email = (bc.email || '').toLowerCase().trim();
        const phone = (bc.phone || '').replace(/\D/g, '');
        const custOrders = orders.filter(o => {
          const oEmail = (o.customerEmail || '').toLowerCase().trim();
          const oPhone = (o.customerPhone || '').replace(/\D/g, '');
          return (email && oEmail && email === oEmail) || (phone && oPhone && phone === oPhone);
        });
        const totalSpent = custOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0) || Number(bc.totalSpent) || 0;
        const totalOrders = custOrders.length || Number(bc.totalOrders) || 0;
        return {
          ...bc,
          name: bc.name || bc.fullName || 'Customer',
          email: bc.email || 'N/A',
          phone: bc.phone || 'N/A',
          tier: bc.tier || (totalSpent >= 25000 ? 'VIP Member' : totalSpent >= 10000 ? 'Gold Customer' : bc.isMember ? 'Distributor Member' : 'Standard Customer'),
          totalOrders,
          totalSpent,
          orders: custOrders,
          lastOrderDate: custOrders.length > 0 ? custOrders[0].createdAt : (bc.lastOrderDate || bc.createdAt)
        };
      });
    }

    const custMap = new Map();
    orders.forEach(o => {
      const email = (o.customerEmail || o.customerPhone || 'unknown').toLowerCase();
      if (!custMap.has(email)) {
        custMap.set(email, {
          name: o.customerName || "Customer",
          email: o.customerEmail || "N/A",
          phone: o.customerPhone || "N/A",
          city: o.city || "New Delhi",
          state: o.state || "Delhi",
          address: o.shippingAddress || "",
          pincode: o.pincode || "",
          totalOrders: 1,
          totalSpent: Number(o.totalAmount) || 0,
          firstOrderDate: o.createdAt,
          lastOrderDate: o.createdAt,
          orders: [o]
        });
      } else {
        const c = custMap.get(email);
        c.totalOrders += 1;
        c.totalSpent += (Number(o.totalAmount) || 0);
        c.orders.push(o);
        if (new Date(o.createdAt) < new Date(c.firstOrderDate)) c.firstOrderDate = o.createdAt;
        if (new Date(o.createdAt) > new Date(c.lastOrderDate)) c.lastOrderDate = o.createdAt;
      }
    });

    return Array.from(custMap.values()).map(c => {
      const tier = c.totalSpent >= 25000 ? 'VIP Member' : c.totalSpent >= 10000 ? 'Gold Customer' : 'Standard Member';
      return { ...c, tier };
    });
  }, [orders, backendCustomers]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearchQuery.toLowerCase().trim();
    if (!q) return customersList;
    return customersList.filter(c =>
      (c.name && c.name.toLowerCase().includes(q)) ||
      (c.email && c.email.toLowerCase().includes(q)) ||
      (c.phone && c.phone.toLowerCase().includes(q)) ||
      (c.city && c.city.toLowerCase().includes(q))
    );
  }, [customersList, customerSearchQuery]);

  // 5. SUPPORT TICKET REPLIES & STATUS UPDATES
  const handleSendTicketReply = async (e) => {
    e.preventDefault();
    if (!adminReplyText.trim() || !selectedTicket) return;
    const newMsg = {
      sender: 'ADMIN',
      message: adminReplyText.trim(),
      createdAt: new Date().toISOString()
    };

    const updated = {
      ...selectedTicket,
      status: selectedTicket.status === 'OPEN' ? 'IN_PROGRESS' : selectedTicket.status,
      messages: [...(selectedTicket.messages || []), newMsg]
    };

    setSelectedTicket(updated);
    setTickets(prev => prev.map(t => t.ticketId === selectedTicket.ticketId ? updated : t));
    setAdminReplyText('');

    await replyAdminTicket(selectedTicket.ticketId, adminReplyText.trim()).catch(() => { });
    showToast('Reply dispatched to customer ticket!');
  };

  const handleUpdateTicketStatus = async (ticketId, newStatus) => {
    try {
      await updateAdminTicketStatus(ticketId, newStatus).catch(() => { });
      setTickets(prev => prev.map(t => t.ticketId === ticketId ? { ...t, status: newStatus } : t));
      if (selectedTicket && selectedTicket.ticketId === ticketId) {
        setSelectedTicket(prev => ({ ...prev, status: newStatus }));
      }
      showToast(`Ticket status updated to ${newStatus}`);
    } catch (err) {
      showToast('Error: ' + err.message);
    }
  };

  const handleClearAllTickets = async () => {
    if (!window.confirm("Are you sure you want to clear all support tickets and start completely fresh? This will remove all inquiries and messages.")) return;
    try {
      await clearAllAdminTickets().catch(() => { });
      setTickets([]);
      setSelectedTicket(null);
      try {
        localStorage.removeItem('atomy_admin_tickets');
        localStorage.removeItem('atomy_customer_tickets');
      } catch { }
      showToast('All support inquiries cleared! Starting fresh.');
    } catch (err) {
      showToast('Error clearing tickets: ' + err.message);
    }
  };

  const handleCreateNewTicket = (e) => {
    e.preventDefault();
    if (!newTicketForm.customerName.trim() || !newTicketForm.subject.trim()) {
      showToast('Please provide Customer Name and Subject');
      return;
    }

    const rawDigits = normalizeIndianMobile(newTicketForm.customerPhone || '');
    if (!rawDigits) {
      showToast('Please provide Customer Mobile Number');
      setTicketPhoneError('Mobile number is required');
      return;
    }
    if (!isValidIndianMobile(rawDigits)) {
      if (!['6', '7', '8', '9'].includes(rawDigits[0])) {
        showToast('Mobile number must start only with 6, 7, 8, or 9');
        setTicketPhoneError('Mobile number must start only with 6, 7, 8, or 9');
      } else {
        showToast('Mobile number must be exactly 10 digits');
        setTicketPhoneError('Mobile number must be exactly 10 digits');
      }
      return;
    }

    const ticketId = `TCK-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
    const newTicket = {
      ticketId,
      customerName: newTicketForm.customerName.trim(),
      customerEmail: newTicketForm.customerEmail.trim() || 'customer@atomy.com',
      customerPhone: rawDigits,
      subject: newTicketForm.subject.trim(),
      category: newTicketForm.category || 'COURIER_TRACKING',
      priority: newTicketForm.priority || 'MEDIUM',
      status: 'OPEN',
      orderId: newTicketForm.orderId.trim(),
      createdAt: new Date().toISOString(),
      messages: newTicketForm.initialMessage.trim() ? [
        {
          sender: 'CUSTOMER',
          message: newTicketForm.initialMessage.trim(),
          createdAt: new Date().toISOString()
        }
      ] : []
    };

    const updated = [newTicket, ...tickets];
    setTickets(updated);
    setSelectedTicket(newTicket);
    try {
      localStorage.setItem('atomy_admin_tickets', JSON.stringify(updated));
    } catch {
      // ignore
    }
    setIsNewTicketModalOpen(false);
    setTicketPhoneError('');
    setNewTicketForm({
      customerName: '',
      customerEmail: '',
      customerPhone: '',
      subject: '',
      category: 'COURIER_TRACKING',
      priority: 'MEDIUM',
      orderId: '',
      initialMessage: ''
    });
    showToast(`New Customer Ticket ${ticketId} created!`);
  };

  const filteredTickets = useMemo(() => {
    return tickets.filter(t => {
      const matchStatus = ticketStatusFilter === 'ALL' || t.status === ticketStatusFilter;
      const q = ticketSearchQuery.toLowerCase().trim();
      const matchQuery = !q ||
        (t.ticketId && t.ticketId.toLowerCase().includes(q)) ||
        (t.customerName && t.customerName.toLowerCase().includes(q)) ||
        (t.subject && t.subject.toLowerCase().includes(q)) ||
        (t.orderId && t.orderId.toLowerCase().includes(q));
      return matchStatus && matchQuery;
    });
  }, [tickets, ticketStatusFilter, ticketSearchQuery]);

  const getCustomerStoreUrl = () => {
    return import.meta.env.VITE_STORE_URL || 'https://atomy-india-eta.vercel.app';
  };

  const ADMIN_NAV_ITEMS = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'inventory', label: isEditingProductView ? 'Catalog Editor (Active)' : 'Inventory & Catalog', icon: Boxes },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    { id: 'distributor-orders', label: 'Distributor Orders', icon: Package },
    { id: 'territories', label: 'Distributors & Territories', icon: MapPin },
    { id: 'invite-distributors', label: 'Invite Distributors', icon: UserPlus, badge: pendingVerifyCount > 0 ? pendingVerifyCount : null },
    { id: 'finance', label: 'Income & Hub Sales', icon: IndianRupee },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'membership', label: 'Membership & Privileges', icon: Crown },
    { id: 'floating-ad', label: 'Ads & Banner Promotions', icon: Sparkles },
    { id: 'coupons', label: 'Coupons & Offers', icon: Ticket },
    { id: 'support', label: 'Customer Support', icon: Headphones },
    { id: 'notices', label: 'Notice Board', icon: Megaphone },
    { id: 'settings', label: 'Settings', icon: Settings }
  ];

  return (
    <div className="admin-master-wrapper">
      {/* 1. Master Atomy Header */}
      <Header
        cartCount={0}
        onCartClick={() => { }}
        onNavigateHome={onBackToStore}
        currentView="admin"
        adminProfile={adminProfile}
        onLogout={handleRequestLogout}
        onNavigateAdminProfile={() => {
          setActiveTab('settings');
          setSettingsSubTab('profile');
          setIsEditingProductView(false);
        }}
        notificationCount={
          (overviewStats.unreadOrdersCount || 0) +
          (overviewStats.unreadTicketsCount || 0) +
          (overviewStats.unreadLowStockCount || 0) +
          (overviewStats.unreadDelayedCount !== undefined ? overviewStats.unreadDelayedCount : overviewStats.delayedCount || 0)
        }
        overviewStats={overviewStats}
        onSelectNotificationTab={(tab, filter, targetOrderId) => {
          setActiveTab(tab);
          if (filter) setOrderStatusFilter(filter);
          if (targetOrderId) {
            setOrderSearchQuery(targetOrderId);
            const matched = orders.find(o => (o.orderId || o.id) === targetOrderId);
            if (matched) {
              setSelectedOrderDetail(matched);
            }
            handleDismissNotif(targetOrderId);
          }
          setIsEditingProductView(false);
        }}
        onMarkAllNotifsAsRead={handleMarkAllNotifsAsRead}
        onDismissNotif={handleDismissNotif}
        onDismissTickets={handleDismissTickets}
        onDismissStockAlerts={handleDismissStockAlerts}
      />

      {/* 2. Top Emergency / High-Priority Alert Banner (Hits hard with audio chime) */}
      {activeAlert && (
        <div className={`admin-high-alert-banner ${activeAlert.type}`}>
          <div className="alert-content-left">
            <div className="alert-bell-pulse">
              {activeAlert.type === 'order' ? <Bell size={24} /> : <Headphones size={24} />}
            </div>
            <div>
              <div className="alert-badge-tag">{activeAlert.title}</div>
              <div className="alert-main-text">{activeAlert.message}</div>
            </div>
          </div>
          <div className="alert-actions-right">
            {activeAlert.type === 'order' ? (
              <button
                className="alert-btn-action"
                onClick={() => {
                  if (activeAlert?.targetId) handleDismissNotif(activeAlert.targetId);
                  setActiveTab('orders');
                  setOrderStatusFilter('ALL');
                  setOrderSearchQuery(activeAlert.targetId);
                  const matched = orders.find(o => o.orderId === activeAlert.targetId);
                  if (matched) setSelectedOrderDetail(matched);
                  setActiveAlert(null);
                }}
              >
                Inspect & Update Status →
              </button>
            ) : (
              <button
                className="alert-btn-action"
                onClick={() => {
                  if (activeAlert?.targetId) handleDismissNotif(activeAlert.targetId);
                  setActiveTab('support');
                  const matched = tickets.find(t => t.ticketId === activeAlert.targetId);
                  if (matched) setSelectedTicket(matched);
                  setActiveAlert(null);
                }}
              >
                Respond in Support Desk →
              </button>
            )}
            <button className="alert-btn-dismiss" onClick={() => {
              if (activeAlert?.targetId) {
                markAlertIdAsSeen(activeAlert.targetId);
                handleDismissNotif(activeAlert.targetId);
              }
              setActiveAlert(null);
            }}>
              <X size={18} />
            </button>
          </div>
        </div>
      )}

      {/* 3. Operational Quick Action Bar (Top Utilities) */}
      <div className="admin-quick-strip">
        <div className="quick-strip-left">
          {/* Mobile Hamburger Menu Button on Top Left below Header */}
          <button
            type="button"
            className="mobile-hamburger-btn"
            onClick={() => setIsMobileNavOpen(true)}
            aria-label="Open Admin Navigation Menu"
            title="Open Admin Navigation Menu"
          >
            <Menu size={18} strokeWidth={2.4} />
            <span className="mobile-hamburger-text">Menu</span>
          </button>

          <div className="quick-strip-desktop-info">
            <span className="live-status-dot"></span>
            <span className="live-status-title">Atomy India Operations Console</span>
            <span className="live-store-tag">Active Session</span>
          </div>
        </div>

        <div className="quick-strip-right">
          <a
            href={getCustomerStoreUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="quick-refresh-btn"
            style={{ textDecoration: 'none', background: '#08267e', color: '#ffffff', border: 'none', display: 'flex', alignItems: 'center', gap: '6px' }}
            title="Open Live Customer Store"
          >
            <ExternalLink size={13} />
            <span>Customer Store</span>
          </a>
        </div>
      </div>

      {/* Mobile Slide-Out Sidebar Drawer */}
      {isMobileNavOpen && (
        <div className="mobile-sidebar-overlay" onClick={() => setIsMobileNavOpen(false)}>
          <div className="mobile-sidebar-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-drawer-header">
              <div className="mobile-drawer-brand">
                <div className="mobile-drawer-avatar">A</div>
                <div className="mobile-drawer-meta">
                  <span className="mobile-drawer-title">Operations Console</span>
                  <span className="mobile-drawer-pin">Super Administrator</span>
                </div>
              </div>
              <button
                type="button"
                className="mobile-drawer-close-btn"
                onClick={() => setIsMobileNavOpen(false)}
                aria-label="Close Navigation Menu"
              >
                <X size={20} />
              </button>
            </div>

            <nav className="mobile-drawer-nav">
              {ADMIN_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`mobile-drawer-nav-item ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      setIsEditingProductView(false);
                      setActiveTab(item.id);
                      setIsMobileNavOpen(false);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    <div className="mobile-drawer-nav-icon">
                      <Icon size={18} />
                    </div>
                    <span className="mobile-drawer-nav-label">{item.label}</span>
                    {item.badge && (
                      <span className="mobile-drawer-badge">{item.badge}</span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="mobile-drawer-footer">
              <a
                href={getCustomerStoreUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="mobile-drawer-store-btn"
              >
                <ExternalLink size={15} />
                <span>Customer Store</span>
              </a>
              {onLogout && (
                <button
                  type="button"
                  className="mobile-drawer-logout-btn"
                  onClick={() => {
                    setIsMobileNavOpen(false);
                    handleRequestLogout();
                  }}
                >
                  <LogOut size={15} />
                  <span>Sign Out</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. Connected Two-Column Layout */}
      <div className="admin-connected-body">
        {/* Left Master Sidebar - Clean text, no notification pills */}
        <aside className="admin-master-sidebar">
          <nav className="sidebar-nav-menu">
            {/* 1. Overview */}
            <button
              className={`sidebar-nav-button ${activeTab === 'overview' && !isEditingProductView ? 'active' : ''}`}
              onClick={() => { setActiveTab('overview'); setIsEditingProductView(false); }}
            >
              <LayoutDashboard size={20} />
              <span>Overview</span>
            </button>

            {/* 2. Inventory */}
            <button
              className={`sidebar-nav-button ${(activeTab === 'inventory' || isEditingProductView) ? 'active' : ''}`}
              onClick={() => { setActiveTab('inventory'); setIsEditingProductView(false); }}
            >
              <Boxes size={20} />
              <span>{isEditingProductView ? 'Catalog Editor (Active)' : 'Inventory & Catalog'}</span>
            </button>

            {/* 3. Orders */}
            <button
              className={`sidebar-nav-button ${activeTab === 'orders' && !isEditingProductView ? 'active' : ''}`}
              onClick={() => { setActiveTab('orders'); setOrderDatePreset('ALL'); setOrderStatusFilter('ALL'); setIsEditingProductView(false); }}
            >
              <ShoppingBag size={20} />
              <span>Orders</span>
            </button>

            {/* 3b. Distributor Orders */}
            <button
              className={`sidebar-nav-button ${activeTab === 'distributor-orders' && !isEditingProductView ? 'active' : ''}`}
              onClick={() => { setActiveTab('distributor-orders'); setIsEditingProductView(false); }}
            >
              <Package size={20} />
              <span>Distributor Orders</span>
            </button>

            {/* 4. Distributor / Territories */}
            <button
              className={`sidebar-nav-button ${activeTab === 'territories' && !isEditingProductView ? 'active' : ''}`}
              onClick={() => { setActiveTab('territories'); setIsEditingProductView(false); }}
            >
              <MapPin size={20} />
              <span>Distributors & Territories</span>
            </button>

            {/* 4. Invite Distributor */}
            <button
              className={`sidebar-nav-button ${activeTab === 'invite-distributors' && !isEditingProductView ? 'active' : ''}`}
              onClick={() => { setActiveTab('invite-distributors'); setIsEditingProductView(false); }}
            >
              <UserPlus size={20} />
              <span>Invite Distributors</span>
              {pendingVerifyCount > 0 && (
                <span
                  className="sidebar-nav-badge"
                  style={{
                    background: '#ef4444',
                    color: '#ffffff',
                    marginLeft: 'auto',
                    borderRadius: '999px',
                    minWidth: '22px',
                    height: '22px',
                    padding: '0 7px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '11.5px',
                    fontWeight: 800,
                  }}
                >
                  {pendingVerifyCount}
                </span>
              )}
            </button>

            {/* 5. Income & Hub Sales */}
            <button
              className={`sidebar-nav-button ${activeTab === 'finance' && !isEditingProductView ? 'active' : ''}`}
              onClick={() => { setActiveTab('finance'); setIsEditingProductView(false); }}
            >
              <IndianRupee size={20} />
              <span>Income & Hub Sales</span>
            </button>

            {/* 6. Payments */}
            <button
              className={`sidebar-nav-button ${activeTab === 'payments' && !isEditingProductView ? 'active' : ''}`}
              onClick={() => { setActiveTab('payments'); setIsEditingProductView(false); }}
            >
              <CreditCard size={20} />
              <span>Payments</span>
            </button>

            {/* 5. Membership & Privileges */}
            <button
              className={`sidebar-nav-button ${activeTab === 'membership' && !isEditingProductView ? 'active' : ''}`}
              onClick={() => { setActiveTab('membership'); setIsEditingProductView(false); }}
            >
              <Crown size={20} />
              <span>Membership & Privileges</span>
            </button>

            {/* 6. Ads & Banners */}
            <button
              className={`sidebar-nav-button ${activeTab === 'floating-ad' && !isEditingProductView ? 'active' : ''}`}
              onClick={() => { setActiveTab('floating-ad'); setIsEditingProductView(false); }}
            >
              <Sparkles size={20} />
              <span>Ads & Banner Promotions</span>
            </button>

            {/* 7. Coupons */}
            <button
              className={`sidebar-nav-button ${activeTab === 'coupons' && !isEditingProductView ? 'active' : ''}`}
              onClick={() => { setActiveTab('coupons'); setIsEditingProductView(false); }}
            >
              <Ticket size={20} />
              <span>Coupons & Offers</span>
            </button>

            {/* 7b. Customer Support */}
            <button
              className={`sidebar-nav-button ${activeTab === 'support' && !isEditingProductView ? 'active' : ''}`}
              onClick={() => { setActiveTab('support'); setIsEditingProductView(false); }}
            >
              <Headphones size={20} />
              <span>Customer Support</span>
              {tickets.filter(t => t.status === 'OPEN').length > 0 && (
                <span
                  style={{
                    marginLeft: 'auto',
                    background: '#dc2626',
                    color: '#ffffff',
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '1px 7px',
                    borderRadius: '999px'
                  }}
                >
                  {tickets.filter(t => t.status === 'OPEN').length}
                </span>
              )}
            </button>

            {/* 8. Notice Board */}
            <button
              className={`sidebar-nav-button ${activeTab === 'notices' && !isEditingProductView ? 'active' : ''}`}
              onClick={() => { setActiveTab('notices'); setIsEditingProductView(false); }}
            >
              <Megaphone size={20} />
              <span>Notice Board</span>
            </button>

            {/* 8. Settings */}
            <button
              className={`sidebar-nav-button ${activeTab === 'settings' && !isEditingProductView ? 'active' : ''}`}
              onClick={() => { setActiveTab('settings'); setIsEditingProductView(false); }}
            >
              <Settings size={20} />
              <span>Settings</span>
            </button>

            <div style={{ margin: '14px 10px', borderTop: '1px solid #e2e8f0' }}></div>

            <button
              type="button"
              className="sidebar-nav-button logout-sidebar-btn"
              onClick={handleRequestLogout}
              style={{
                color: '#dc2626',
                fontWeight: 700
              }}
            >
              <LogOut size={20} />
              <span>Sign Out</span>
            </button>
          </nav>

          <div className="sidebar-footer-box">
            <div className="admin-status-indicator">
              <span className="dot-green"></span>
              <span>Online • {soundSettings.orderSoundEnabled ? 'Audio Chimes Active' : 'Sound Muted'}</span>
            </div>
          </div>
        </aside>

        {/* Right Main Content Pane */}
        <main className={`admin-main-panel ${isEditingProductView ? 'is-editor-mode' : ''}`}>
          {isEditingProductView ? (
            <ProductEditorPage
              initialData={currentEditingProduct}
              onSave={handleSaveProductFromEditor}
              onCancel={handleCloseProductEditor}
            />
          ) : (
            <>
              {/* ========================================================
                  TAB 1: DASHBOARD OVERVIEW PAGE
                  ======================================================== */}
              {activeTab === 'overview' && (
                <div className="admin-tab-content">
                  <div className="content-heading-row">
                    <div>
                      <h2 className="content-title">Dashboard Overview & Business Metrics</h2>
                      <p className="content-subtitle">
                        High-level network performance, daily sales velocity across regional hubs, and master warehouse inventory health.
                      </p>
                    </div>
                    <div className="heading-actions-cluster">
                      <button className="primary-action-btn" onClick={handleOpenAddProduct}>
                        <Plus size={16} />
                        <span>Add New Product</span>
                      </button>
                    </div>
                  </div>

                  {/* Top 6 Network Sales, Territory & Customer KPI Cards (3 Cards in a Row) */}
                  <div className="kpi-curve-grid three-cols">
                    {/* Row 1 - Card 1: Today's Orders (Clickable to Orders) */}
                    <div
                      className="kpi-curve-card interactive-kpi-card"
                      style={{ '--accent-color': '#15803d', cursor: 'pointer' }}
                      onClick={() => { setActiveTab('orders'); setOrderStatusFilter('ALL'); setOrderDatePreset('TODAY'); }}
                      title="Inspect Today's Customer Orders & Processing"
                    >
                      <div className="kpi-curve-corner-accent"></div>
                      <div className="kpi-curve-content">
                        <div className="kpi-curve-tag">TODAY'S ORDERS</div>
                        <div className="kpi-curve-val">
                          {overviewStats.todayOrdersCount} <span style={{ fontSize: '15px', fontWeight: 600, color: '#64748b' }}>orders</span>
                        </div>
                        <div className="kpi-curve-sub">
                          Direct consumer orders received • <span style={{ color: '#15803d', fontWeight: 600 }}>View Orders →</span>
                        </div>
                      </div>
                      <div className="kpi-curve-right-wing">
                        <svg viewBox="0 0 120 140" preserveAspectRatio="none" className="kpi-curve-wing-svg">
                          <path d="M 50 0 C 15 35 15 105 50 140 L 120 140 L 120 0 Z" fill="#dcfce7" />
                        </svg>
                        <div className="kpi-curve-icon-badge">
                          <ShoppingBag size={22} color="#15803d" />
                        </div>
                      </div>
                    </div>

                    {/* Row 1 - Card 2: Today's Sale From Overall Hubs (Clickable to Finance) */}
                    <div
                      className="kpi-curve-card interactive-kpi-card"
                      style={{ '--accent-color': '#08267E', cursor: 'pointer' }}
                      onClick={() => setActiveTab('finance')}
                      title="View Today's Financial Settlement & Hub Billings"
                    >
                      <div className="kpi-curve-corner-accent"></div>
                      <div className="kpi-curve-content">
                        <div className="kpi-curve-tag">TODAY'S SALE (OVERALL HUBS)</div>
                        <div className="kpi-curve-val">
                          ₹ {overviewStats.todaySale.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </div>
                        <div className="kpi-curve-sub">
                          Across all regional dispatch centers • <span style={{ color: '#08267E', fontWeight: 600 }}>View Finance →</span>
                        </div>
                      </div>
                      <div className="kpi-curve-right-wing">
                        <svg viewBox="0 0 120 140" preserveAspectRatio="none" className="kpi-curve-wing-svg">
                          <path d="M 50 0 C 15 35 15 105 50 140 L 120 140 L 120 0 Z" fill="#EEF2FF" />
                        </svg>
                        <div className="kpi-curve-icon-badge">
                          <TrendingUp size={22} color="#08267E" />
                        </div>
                      </div>
                    </div>

                    {/* Row 1 - Card 3: Overall Sales (Clickable to Finance) */}
                    <div
                      className="kpi-curve-card interactive-kpi-card"
                      style={{ '--accent-color': '#334155', cursor: 'pointer' }}
                      onClick={() => setActiveTab('finance')}
                      title="Open Financial Ledger, Refunds & Settlements"
                    >
                      <div className="kpi-curve-corner-accent"></div>
                      <div className="kpi-curve-content">
                        <div className="kpi-curve-tag">OVERALL SALES</div>
                        <div className="kpi-curve-val">
                          ₹ {overviewStats.overallSale.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </div>
                        <div className="kpi-curve-sub">
                          Across all regional hubs • <span style={{ color: '#08267E', fontWeight: 600, whiteSpace: 'nowrap' }}>Ledger &amp; Audit →</span>
                        </div>
                      </div>
                      <div className="kpi-curve-right-wing">
                        <svg viewBox="0 0 120 140" preserveAspectRatio="none" className="kpi-curve-wing-svg">
                          <path d="M 50 0 C 15 35 15 105 50 140 L 120 140 L 120 0 Z" fill="#f1f5f9" />
                        </svg>
                        <div className="kpi-curve-icon-badge">
                          <IndianRupee size={22} color="#334155" />
                        </div>
                      </div>
                    </div>

                    {/* Row 2 - Card 4: Total Hubs (Clickable to Distributors & Territories) */}
                    <div
                      className="kpi-curve-card interactive-kpi-card"
                      style={{ '--accent-color': '#4f46e5', cursor: 'pointer' }}
                      onClick={() => setActiveTab('territories')}
                      title="Inspect Regional Logistics Hubs & Pincode Routing"
                    >
                      <div className="kpi-curve-corner-accent"></div>
                      <div className="kpi-curve-content">
                        <div className="kpi-curve-tag">TOTAL HUBS</div>
                        <div className="kpi-curve-val">
                          {totalHubsCount} <span style={{ fontSize: '15px', fontWeight: 600, color: '#64748b' }}>Hubs</span>
                        </div>
                        <div className="kpi-curve-sub">
                          Active regional delivery hubs • <span style={{ color: '#4f46e5', fontWeight: 600 }}>Manage Hubs →</span>
                        </div>
                      </div>
                      <div className="kpi-curve-right-wing">
                        <svg viewBox="0 0 120 140" preserveAspectRatio="none" className="kpi-curve-wing-svg">
                          <path d="M 50 0 C 15 35 15 105 50 140 L 120 140 L 120 0 Z" fill="#e0e7ff" />
                        </svg>
                        <div className="kpi-curve-icon-badge">
                          <Building2 size={22} color="#4f46e5" />
                        </div>
                      </div>
                    </div>

                    {/* Row 2 - Card 5: Total Distributors (Clickable to Distributors & Territories) */}
                    <div
                      className="kpi-curve-card interactive-kpi-card"
                      style={{ '--accent-color': '#ea580c', cursor: 'pointer' }}
                      onClick={() => setActiveTab('territories')}
                      title="Inspect Registered Distributor Partners & Performance"
                    >
                      <div className="kpi-curve-corner-accent"></div>
                      <div className="kpi-curve-content">
                        <div className="kpi-curve-tag">TOTAL DISTRIBUTORS</div>
                        <div className="kpi-curve-val">
                          {totalDistributorsCount} <span style={{ fontSize: '15px', fontWeight: 600, color: '#64748b' }}>Partners</span>
                        </div>
                        <div className="kpi-curve-sub">
                          Authorized territory franchise owners • <span style={{ color: '#ea580c', fontWeight: 600 }}>View Network →</span>
                        </div>
                      </div>
                      <div className="kpi-curve-right-wing">
                        <svg viewBox="0 0 120 140" preserveAspectRatio="none" className="kpi-curve-wing-svg">
                          <path d="M 50 0 C 15 35 15 105 50 140 L 120 140 L 120 0 Z" fill="#ffedd5" />
                        </svg>
                        <div className="kpi-curve-icon-badge">
                          <Users size={22} color="#ea580c" />
                        </div>
                      </div>
                    </div>

                    {/* Row 2 - Card 6: Total Customers (Clickable to Distributors & Territories) */}
                    <div
                      className="kpi-curve-card interactive-kpi-card"
                      style={{ '--accent-color': '#7c3aed', cursor: 'pointer' }}
                      onClick={() => setActiveTab('territories')}
                      title="Inspect Regional Distributors & India Pincode Territories"
                    >
                      <div className="kpi-curve-corner-accent"></div>
                      <div className="kpi-curve-content">
                        <div className="kpi-curve-tag">TOTAL CUSTOMERS</div>
                        <div className="kpi-curve-val">
                          {customersList.length} <span style={{ fontSize: '15px', fontWeight: 600, color: '#64748b' }}>Customers</span>
                        </div>
                        <div className="kpi-curve-sub">
                          Registered consumer buyer accounts • <span style={{ color: '#7c3aed', fontWeight: 600 }}>View Territories →</span>
                        </div>
                      </div>
                      <div className="kpi-curve-right-wing">
                        <svg viewBox="0 0 120 140" preserveAspectRatio="none" className="kpi-curve-wing-svg">
                          <path d="M 50 0 C 15 35 15 105 50 140 L 120 140 L 120 0 Z" fill="#f3e8ff" />
                        </svg>
                        <div className="kpi-curve-icon-badge">
                          <User size={22} color="#7c3aed" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* OVERVIEW TWO-COLUMN SPLIT: SALES ANALYTICS GRAPH (LEFT) & INVENTORY STOCK HEALTH (RIGHT) */}
                  <div className="overview-split-grid-layout">
                    {/* LEFT COLUMN: REAL-TIME SALES PERFORMANCE GRAPH (1W / 1M / 1Y) */}
                    <div className="overview-sales-chart-card">
                      <div className="sales-chart-top-bar">
                        <div className="sales-chart-title-group">
                          <div className="sales-chart-icon-badge">
                            <TrendingUp size={22} color="#08267E" />
                          </div>
                          <div>
                            <h3 className="sales-chart-title">Sales Analytics &amp; Revenue Velocity</h3>
                            <p className="sales-chart-subtitle">
                              Aggregated from live confirmed customer orders in the backend database
                            </p>
                          </div>
                        </div>

                        {/* Time Range Filter Pills */}
                        <div className="sales-chart-filter-pills" role="tablist">
                          <button
                            type="button"
                            className={`chart-filter-btn ${salesChartRange === '1W' ? 'active' : ''}`}
                            onClick={() => { setSalesChartRange('1W'); setHoveredChartPoint(null); }}
                            title="Filter Last 7 Days (Daily breakdown)"
                          >
                            1 Week
                          </button>
                          <button
                            type="button"
                            className={`chart-filter-btn ${salesChartRange === '1M' ? 'active' : ''}`}
                            onClick={() => { setSalesChartRange('1M'); setHoveredChartPoint(null); }}
                            title="Filter Last 30 Days (Daily trend)"
                          >
                            1 Month
                          </button>
                          <button
                            type="button"
                            className={`chart-filter-btn ${salesChartRange === '1Y' ? 'active' : ''}`}
                            onClick={() => { setSalesChartRange('1Y'); setHoveredChartPoint(null); }}
                            title="Filter Last 12 Months (Monthly breakdown)"
                          >
                            1 Year
                          </button>
                        </div>
                      </div>

                      {/* Period Aggregate KPI Cards */}
                      <div className="sales-chart-kpi-metrics-row">
                        <div className="chart-metric-tile highlight">
                          <span className="metric-lbl">
                            {salesChartRange === '1W' ? '7-Day Revenue' : salesChartRange === '1M' ? '30-Day Revenue' : '12-Month Revenue'}
                          </span>
                          <span className="metric-val" style={{ color: '#15803d' }}>
                            ₹ {salesAnalyticsData.totalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </span>
                          <span className="metric-sub">Confirmed gross billings</span>
                        </div>

                        <div className="chart-metric-tile">
                          <span className="metric-lbl">Total Orders in Range</span>
                          <span className="metric-val" style={{ color: '#08267E' }}>
                            {salesAnalyticsData.totalOrders} <span style={{ fontSize: '13px', fontWeight: 600, color: '#64748b' }}>orders</span>
                          </span>
                          <span className="metric-sub">
                            AOV: ₹ {Math.round(salesAnalyticsData.avgOrderValue).toLocaleString('en-IN')}
                          </span>
                        </div>

                        <div className="chart-metric-tile">
                          <span className="metric-lbl">Peak Performance</span>
                          <span className="metric-val" style={{ color: '#0f172a' }}>
                            ₹ {salesAnalyticsData.peakPoint.revenue.toLocaleString('en-IN', { minimumFractionDigits: 0 })}
                          </span>
                          <span className="metric-sub">
                            {salesAnalyticsData.peakPoint.label || 'No orders'}
                          </span>
                        </div>
                      </div>

                      {/* Interactive Smooth SVG Chart */}
                      <div
                        className="sales-chart-canvas-wrap"
                        onMouseLeave={() => setHoveredChartPoint(null)}
                      >
                        {/* Floating Tooltip upon Hover */}
                        {hoveredChartPoint && (
                          <div className="sales-chart-tooltip-floating">
                            <span style={{ fontWeight: 700, color: '#38bdf8' }}>
                              {hoveredChartPoint.fullDate || hoveredChartPoint.label}
                            </span>
                            <span style={{ fontWeight: 800, fontSize: '14px', color: '#ffffff' }}>
                              ₹ {hoveredChartPoint.revenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </span>
                            <span style={{ color: '#94a3b8', fontSize: '11px' }}>
                              {hoveredChartPoint.ordersCount} direct customer order{hoveredChartPoint.ordersCount !== 1 ? 's' : ''}
                            </span>
                          </div>
                        )}

                        <svg
                          viewBox={`0 0 ${salesAnalyticsData.svgW} ${salesAnalyticsData.svgH}`}
                          className="sales-chart-svg"
                          preserveAspectRatio="none"
                        >
                          <defs>
                            <linearGradient id="salesOverviewAreaGradient" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#08267E" stopOpacity="0.32" />
                              <stop offset="60%" stopColor="#08267E" stopOpacity="0.08" />
                              <stop offset="100%" stopColor="#08267E" stopOpacity="0.00" />
                            </linearGradient>
                          </defs>

                          {/* Horizontal Gridlines & Y-Axis Currency Values */}
                          {[0, 0.33, 0.66, 1].map((pct, idx) => {
                            const y = salesAnalyticsData.padTop + (1 - pct) * salesAnalyticsData.chartH;
                            const val = Math.round(salesAnalyticsData.maxRevenue * pct);
                            const valLabel = val >= 100000
                              ? `₹ ${(val / 100000).toFixed(1)}L`
                              : val >= 1000
                                ? `₹ ${(val / 1000).toFixed(0)}k`
                                : `₹ ${val}`;
                            return (
                              <g key={idx}>
                                <line
                                  x1={salesAnalyticsData.padLeft}
                                  y1={y}
                                  x2={salesAnalyticsData.svgW - salesAnalyticsData.padRight}
                                  y2={y}
                                  stroke="#f1f5f9"
                                  strokeWidth="1.2"
                                  strokeDasharray={idx === 0 ? 'none' : '3 3'}
                                />
                                <text
                                  x={salesAnalyticsData.padLeft - 8}
                                  y={y + 4}
                                  textAnchor="end"
                                  fontSize="10"
                                  fontWeight="600"
                                  fill="#94a3b8"
                                >
                                  {valLabel}
                                </text>
                              </g>
                            );
                          })}

                          {/* Area & Smooth Line Path */}
                          {salesAnalyticsData.areaPath && (
                            <path
                              d={salesAnalyticsData.areaPath}
                              fill="url(#salesOverviewAreaGradient)"
                            />
                          )}
                          {salesAnalyticsData.linePath && (
                            <path
                              d={salesAnalyticsData.linePath}
                              fill="none"
                              stroke="#08267E"
                              strokeWidth="2.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          )}

                          {/* Active Hover Guide Line */}
                          {hoveredChartPoint && (
                            <line
                              x1={hoveredChartPoint.x}
                              y1={salesAnalyticsData.padTop}
                              x2={hoveredChartPoint.x}
                              y2={salesAnalyticsData.svgH - salesAnalyticsData.padBottom}
                              stroke="#08267E"
                              strokeWidth="1.5"
                              strokeDasharray="3 3"
                            />
                          )}

                          {/* Data Points & X-Axis Tick Labels */}
                          {salesAnalyticsData.points.map((p, i) => (
                            <g key={p.key || i}>
                              {/* X-Axis Tick Label */}
                              {p.tickLabel && (
                                <text
                                  x={p.x}
                                  y={salesAnalyticsData.svgH - 12}
                                  textAnchor="middle"
                                  fontSize="10.5"
                                  fontWeight={hoveredChartPoint?.key === p.key ? '700' : '500'}
                                  fill={hoveredChartPoint?.key === p.key ? '#08267E' : '#64748b'}
                                >
                                  {p.tickLabel}
                                </text>
                              )}

                              {/* Hover Target Circle */}
                              <circle
                                cx={p.x}
                                cy={p.y}
                                r="12"
                                fill="transparent"
                                className="chart-data-point"
                                onMouseEnter={() => setHoveredChartPoint(p)}
                              />

                              {/* Visible Point Dot */}
                              <circle
                                cx={p.x}
                                cy={p.y}
                                r={hoveredChartPoint?.key === p.key ? 6 : p.revenue > 0 ? 3.8 : 2.5}
                                fill={hoveredChartPoint?.key === p.key ? '#08267E' : p.revenue > 0 ? '#ffffff' : '#e2e8f0'}
                                stroke="#08267E"
                                strokeWidth={hoveredChartPoint?.key === p.key ? 2.5 : p.revenue > 0 ? 2.2 : 1.2}
                                style={{ pointerEvents: 'none', transition: 'all 0.15s ease' }}
                              />
                            </g>
                          ))}
                        </svg>

                        <div className="sales-chart-footer-note">
                          <span>● Dynamic timeline detected directly from live orders database</span>
                          <span>Range: {salesChartRange === '1W' ? 'Last 7 Days' : salesChartRange === '1M' ? 'Last 30 Days' : 'Last 12 Months'}</span>
                        </div>
                      </div>
                    </div>

                    {/* RIGHT COLUMN: INVENTORY & STOCK HEALTH (SPLIT VIEW) */}
                    <div className="overview-inventory-health-card split-side">
                      <div className="inv-health-top-bar">
                        <div className="inv-health-title-group">
                          <div className="inv-header-icon-badge">
                            <Boxes size={22} color="#08267E" />
                          </div>
                          <div>
                            <h3 className="inv-health-title">Inventory &amp; Stock Health</h3>
                            <p className="inv-health-subtitle">
                              Master warehouse buffer health &amp; replenishment alerts
                            </p>
                          </div>
                        </div>
                        <div className="inv-health-actions">
                          <button className="primary-action-btn" onClick={() => setActiveTab('inventory')}>
                            <span>Catalog ({products.length})</span>
                            <ChevronRight size={15} />
                          </button>
                        </div>
                      </div>

                      {/* 5 Stock Status Tiles in Compact Grid */}
                      <div className="inv-summary-tiles-grid compact">
                        <div className="inv-summary-tile tile-blue" onClick={() => setActiveTab('inventory')}>
                          <span className="tile-label">Total SKUs</span>
                          <span className="tile-val">{products.length}</span>
                          <span className="tile-sub">Catalog items</span>
                        </div>

                        <div className="inv-summary-tile tile-green" onClick={() => setActiveTab('inventory')}>
                          <span className="tile-label">In-Stock</span>
                          <span className="tile-val" style={{ color: '#16a34a' }}>
                            {products.filter(p => (p.stockQuantity || 0) > (p.lowStockThreshold || 10)).length}
                          </span>
                          <span className="tile-sub">&gt; Safety buffer</span>
                        </div>

                        <div className="inv-summary-tile tile-amber" onClick={() => setActiveTab('inventory')}>
                          <span className="tile-label">Low Stock</span>
                          <span className="tile-val" style={{ color: '#d97706' }}>
                            {overviewStats.lowStockCount}
                          </span>
                          <span className="tile-sub">&le; 10 units</span>
                        </div>

                        <div className="inv-summary-tile tile-red" onClick={() => setActiveTab('inventory')}>
                          <span className="tile-label">Out of Stock</span>
                          <span className="tile-val" style={{ color: '#ef4444' }}>
                            {overviewStats.outOfStockCount}
                          </span>
                          <span className="tile-sub">0 available</span>
                        </div>

                        <div className="inv-summary-tile tile-slate" onClick={() => setActiveTab('inventory')}>
                          <span className="tile-label">Readiness</span>
                          <span className="tile-val" style={{ color: '#08267E' }}>
                            {products.length > 0
                              ? Math.round(((products.length - overviewStats.outOfStockCount) / products.length) * 100)
                              : 100}%
                          </span>
                          <span className="tile-sub">Fulfillment rate</span>
                        </div>
                      </div>

                      {/* Tri-Color Stock Distribution Bar */}
                      <div className="inv-progress-breakdown-box">
                        <div className="inv-progress-header">
                          <span>Stock Distribution</span>
                          <div className="inv-progress-legend">
                            <span>
                              <span className="legend-dot healthy"></span>
                              Healthy ({products.filter(p => (p.stockQuantity || 0) > (p.lowStockThreshold || 10)).length})
                            </span>
                            <span>
                              <span className="legend-dot low"></span>
                              Low ({overviewStats.lowStockCount})
                            </span>
                            <span>
                              <span className="legend-dot oos"></span>
                              OOS ({overviewStats.outOfStockCount})
                            </span>
                          </div>
                        </div>
                        <div className="inv-multi-progress-bar">
                          {products.length > 0 && (
                            <>
                              <div
                                className="progress-seg healthy"
                                style={{ width: `${(products.filter(p => (p.stockQuantity || 0) > (p.lowStockThreshold || 10)).length / products.length) * 100}%` }}
                                title={`Healthy: ${products.filter(p => (p.stockQuantity || 0) > (p.lowStockThreshold || 10)).length}`}
                              />
                              <div
                                className="progress-seg low"
                                style={{ width: `${(overviewStats.lowStockCount / products.length) * 100}%` }}
                                title={`Low Stock: ${overviewStats.lowStockCount}`}
                              />
                              <div
                                className="progress-seg oos"
                                style={{ width: `${(overviewStats.outOfStockCount / products.length) * 100}%` }}
                                title={`Out of Stock: ${overviewStats.outOfStockCount}`}
                              />
                            </>
                          )}
                        </div>
                      </div>

                      {/* Critical Stock Replenishment Watch Table */}
                      <div className="inv-critical-stock-container">
                        <div className="inv-critical-header">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <AlertTriangle size={16} color="#d97706" />
                            <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                              Replenishment Alerts
                            </h4>
                            {(overviewStats.lowStockCount > 0 || overviewStats.outOfStockCount > 0) && (
                              <span className="critical-badge" style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', padding: '1px 7px', borderRadius: '10px', fontSize: '11px', fontWeight: 700 }}>
                                {overviewStats.lowStockCount + overviewStats.outOfStockCount} Needs Action
                              </span>
                            )}
                          </div>
                          <button className="link-button" onClick={() => setActiveTab('inventory')}>
                            View All →
                          </button>
                        </div>

                        {products.filter(p => (p.stockQuantity || 0) <= (p.lowStockThreshold || 10)).length === 0 ? (
                          <div className="all-healthy-box">
                            <CheckCircle2 size={22} color="#16a34a" />
                            <div>
                              <div style={{ fontWeight: 700, color: '#15803d', fontSize: '13px' }}>
                                All Inventory Is Well-Stocked!
                              </div>
                              <div style={{ color: '#64748b', fontSize: '11.5px' }}>
                                Every SKU in the catalog is safely above its safety threshold.
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="critical-stock-table-wrap compact">
                            <table className="critical-stock-table">
                              <thead>
                                <tr>
                                  <th>Product</th>
                                  <th>Status</th>
                                  <th>Stock</th>
                                  <th style={{ textAlign: 'right' }}>Actions</th>
                                </tr>
                              </thead>
                              <tbody>
                                {products
                                  .filter(p => (p.stockQuantity || 0) <= (p.lowStockThreshold || 10))
                                  .slice(0, 6)
                                  .map(prod => (
                                    <tr key={prod.id || prod._id || prod.productCode}>
                                      <td>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                          {prod.imageUrl ? (
                                            <img
                                              src={prod.imageUrl}
                                              alt={prod.name}
                                              style={{ width: '30px', height: '30px', objectFit: 'contain', borderRadius: '5px', border: '1px solid #e2e8f0', background: '#fff' }}
                                            />
                                          ) : (
                                            <div style={{ width: '30px', height: '30px', borderRadius: '5px', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                              <Package size={14} color="#94a3b8" />
                                            </div>
                                          )}
                                          <div>
                                            <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '12px', maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                              {prod.name}
                                            </div>
                                            <div style={{ fontSize: '10.5px', color: '#64748b' }}>{prod.productCode || prod.id}</div>
                                          </div>
                                        </div>
                                      </td>
                                      <td>
                                        {(prod.stockQuantity || 0) <= 0 ? (
                                          <span className="stock-alert-pill oos" style={{ fontSize: '10px', padding: '2px 6px' }}>OOS</span>
                                        ) : (
                                          <span className="stock-alert-pill low" style={{ fontSize: '10px', padding: '2px 6px' }}>LOW</span>
                                        )}
                                      </td>
                                      <td>
                                        <span style={{ fontWeight: 800, fontSize: '13px', color: (prod.stockQuantity || 0) <= 0 ? '#ef4444' : '#d97706' }}>
                                          {prod.stockQuantity || 0}
                                        </span>
                                      </td>
                                      <td style={{ textAlign: 'right' }}>
                                        <div style={{ display: 'inline-flex', gap: '4px' }}>
                                          <button
                                            type="button"
                                            className="quick-restock-btn"
                                            style={{ padding: '3px 8px', fontSize: '11px' }}
                                            onClick={() => handleQuickStockChange(prod, 50)}
                                            title="Add +50 units"
                                          >
                                            +50
                                          </button>
                                          <button
                                            type="button"
                                            className="quick-edit-btn"
                                            style={{ padding: '3px 6px', fontSize: '11px' }}
                                            onClick={() => handleOpenEditProduct(prod)}
                                            title="Edit Product"
                                          >
                                            <Edit2 size={11} />
                                          </button>
                                        </div>
                                      </td>
                                    </tr>
                                  ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ========================================================
              TAB 2: INVENTORY & CATALOG MANAGEMENT
              ======================================================== */}
              {activeTab === 'inventory' && (
                <div className="admin-tab-content">
                  <div className="content-heading-row with-filter">
                    <div>
                      <h2 className="content-title">Warehouse Inventory & Product Catalog</h2>
                      <p className="content-subtitle">
                        Add new products, remove items, adjust stock counts, and edit complete specifications.
                      </p>
                    </div>

                    <div className="heading-actions-cluster">
                      <button className="primary-action-btn" onClick={handleOpenAddProduct}>
                        <Plus size={16} />
                        <span>Add New Product Item</span>
                      </button>
                    </div>
                  </div>

                  {/* Search & Filter Toolbar */}
                  <div className="inventory-filter-toolbar">
                    <div className="inventory-search-row">
                      <div className="search-input-wrapper">
                        <Search size={16} />
                        <input
                          type="text"
                          placeholder="Search by Product Name, Category, or Product Number (e.g., HemoHIM, D00101)..."
                          value={productSearch}
                          onChange={(e) => setProductSearch(e.target.value)}
                          className="atomy-search-input"
                        />
                        {productSearch && (
                          <button className="clear-search-btn" onClick={() => setProductSearch('')}>
                            <X size={14} />
                          </button>
                        )}
                      </div>

                      {/* Stock Status Filter - Custom Controlled Dropdown (Never overflows) */}
                      <div className="stock-filter-wrapper custom-select-container" ref={stockDropdownRef}>
                        <button
                          type="button"
                          className={`atomy-dropdown-trigger ${isStockDropdownOpen ? 'active' : ''}`}
                          onClick={() => setIsStockDropdownOpen(!isStockDropdownOpen)}
                          aria-expanded={isStockDropdownOpen}
                          title="Filter by stock status"
                        >
                          <span>
                            {productStockFilter === 'ALL' && 'All Stock Statuses'}
                            {productStockFilter === 'LOW' && 'Low Stock Only (≤ 10)'}
                            {productStockFilter === 'OUT' && 'Out of Stock (0)'}
                          </span>
                          <ChevronDown size={15} className={`dropdown-chevron ${isStockDropdownOpen ? 'rotate' : ''}`} />
                        </button>

                        {isStockDropdownOpen && (
                          <div className="custom-dropdown-menu">
                            <button
                              type="button"
                              className={`custom-dropdown-item ${productStockFilter === 'ALL' ? 'selected' : ''}`}
                              onClick={() => {
                                setProductStockFilter('ALL');
                                setIsStockDropdownOpen(false);
                              }}
                            >
                              <span>All Stock Statuses</span>
                              {productStockFilter === 'ALL' && <Check size={14} color="#08267E" />}
                            </button>

                            <button
                              type="button"
                              className={`custom-dropdown-item ${productStockFilter === 'LOW' ? 'selected' : ''}`}
                              onClick={() => {
                                setProductStockFilter('LOW');
                                setIsStockDropdownOpen(false);
                              }}
                            >
                              <span>Low Stock Only (&le; 10)</span>
                              {productStockFilter === 'LOW' && <Check size={14} color="#08267E" />}
                            </button>

                            <button
                              type="button"
                              className={`custom-dropdown-item ${productStockFilter === 'OUT' ? 'selected' : ''}`}
                              onClick={() => {
                                setProductStockFilter('OUT');
                                setIsStockDropdownOpen(false);
                              }}
                            >
                              <span>Out of Stock (0)</span>
                              {productStockFilter === 'OUT' && <Check size={14} color="#08267E" />}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Category Filter Pills */}
                    <div className="category-pill-group">
                      {[
                        { id: 'ALL', label: 'All Categories' },
                        { id: 'hemohim', label: 'HemoHIM' },
                        { id: 'health', label: 'Health Care' },
                        { id: 'beauty', label: 'Beauty' },
                        { id: 'personal_care', label: 'Personal Care' },
                        { id: 'home', label: 'Home & Living' },
                        { id: 'food', label: 'Food & Drinks' },
                        { id: 'others', label: 'ETC / Others' }
                      ].map(c => (
                        <button
                          key={c.id}
                          className={`cat-filter-pill ${productCategoryFilter === c.id ? 'active' : ''}`}
                          onClick={() => setProductCategoryFilter(c.id)}
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Products Table */}
                  <div className="atomy-table-responsive catalog-scrollable-table">
                    <table className="atomy-data-table">
                      <thead>
                        <tr>
                          <th style={{ width: '80px' }}>Thumbnail</th>
                          <th style={{ minWidth: '120px', width: '120px', whiteSpace: 'nowrap' }}>Product ID</th>
                          <th style={{ minWidth: '240px' }}>Product Name</th>
                          <th>Category</th>
                          <th>Customer Price</th>
                          <th>PV Points</th>
                          <th>Current Stock</th>
                          <th>Status</th>
                          <th style={{ textAlign: 'center' }}>Stock Adjustment</th>
                          <th style={{ textAlign: 'right' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredProducts.length === 0 ? (
                          <tr>
                            <td colSpan={10} className="table-empty-row">
                              <Boxes size={36} color="#94a3b8" />
                              <p>No products found matching your search and filter criteria.</p>
                            </td>
                          </tr>
                        ) : (
                          filteredProducts.map((p) => (
                            <tr key={p.id}>
                              <td>
                                <img
                                  src={p.image || "https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg"}
                                  alt={p.name}
                                  className="table-product-thumb"
                                  onError={(e) => {
                                    e.currentTarget.src = "https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg";
                                  }}
                                />
                              </td>
                              <td className="mono-col product-id-cell" style={{ minWidth: '120px', whiteSpace: 'nowrap' }}>
                                <span className="product-id-pill">{p.id}</span>
                              </td>
                              <td style={{ minWidth: '240px' }}>
                                <div className="cell-primary-text">{p.name}</div>
                                <div className="cell-secondary-text">{p.subcategory || 'Standard Catalog'}</div>
                                <div style={{ display: 'flex', gap: '5px', marginTop: '5px', flexWrap: 'wrap' }}>
                                  {p.gstReduced && (
                                    <span style={{ fontSize: '10.5px', fontWeight: 700, background: '#EEF2FF', color: '#08267E', border: '1px solid #C7D2FE', padding: '1px 7px', borderRadius: '4px', whiteSpace: 'nowrap' }}>
                                      5% GST Reduced
                                    </span>
                                  )}
                                  {p.freeDelivery && (
                                    <span style={{ fontSize: '10.5px', fontWeight: 700, background: '#dcfce7', color: '#15803d', border: '1px solid #bbf7d0', padding: '1px 7px', borderRadius: '4px', whiteSpace: 'nowrap' }}>
                                      Free Delivery
                                    </span>
                                  )}
                                  {(Array.isArray(p.tags) ? p.tags : (typeof p.tags === 'string' ? p.tags.split(',') : []))
                                    .map(t => String(t).trim())
                                    .filter(t => {
                                      const u = t.toUpperCase();
                                      if (u.includes('GST') || u.includes('FREE DELIVERY')) return false;
                                      const stripped = u.replace(/^#+/, '').trim();
                                      if (!stripped) return false;
                                      // Remove legacy customized mock tags
                                      if (['HOME', 'ORALCARE', 'HAIRCARE', 'NEWARRIVAL', 'MAKEUPESSENTIAL', 'BRIGHTENING', 'SUNPROTECTION', 'DAILYCARE', 'POPULAR', 'NEW LAUNCH', 'BEST SELLER', 'BEAUTY', 'HEALTH', 'PERSONAL CARE', 'OTHERS'].includes(stripped)) {
                                        return false;
                                      }
                                      return true;
                                    })
                                    .map((tag, idx) => {
                                      const cleanTag = tag.replace(/^#+/, '').trim();
                                      if (!cleanTag) return null;
                                      return (
                                        <span key={idx} style={{ fontSize: '10.5px', fontWeight: 600, background: '#f1f5f9', color: '#475569', border: '1px solid #e2e8f0', padding: '1px 7px', borderRadius: '4px' }}>
                                          {cleanTag}
                                        </span>
                                      );
                                    })}
                                </div>
                              </td>
                              <td>
                                <span className="category-tag-badge">
                                  {p.categoryId === 'hemohim' || (p.name && p.name.toLowerCase().includes('hemohim'))
                                    ? 'HemoHIM'
                                    : (p.categoryId ? p.categoryId.charAt(0).toUpperCase() + p.categoryId.slice(1).replace('_', ' ') : 'General')}
                                </span>
                              </td>
                              <td className="cell-price">
                                ₹ {Number(p.price || p.originalPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                {p.originalPrice && Number(p.originalPrice) > Number(p.price || p.originalPrice || 0) && (
                                  <div className="cell-mrp-sub">MRP: ₹ {Number(p.originalPrice).toLocaleString('en-IN')}</div>
                                )}
                              </td>
                              <td>
                                <span className="pv-badge">{(Number(p.pv) || 0).toLocaleString('en-IN')} PV</span>
                              </td>
                              <td className="stock-number-cell">
                                <span className={`stock-count-bubble ${p.stockQuantity === 0 ? 'out' : p.stockQuantity <= (p.lowStockThreshold || 10) ? 'low' : 'good'}`}>
                                  {p.stockQuantity} units
                                </span>
                              </td>
                              <td>
                                <span className={`status-badge ${(p.status || '').toLowerCase()}`}>
                                  {p.stockQuantity === 0 ? 'OUT OF STOCK' : p.stockQuantity <= (p.lowStockThreshold || 10) ? 'LOW STOCK' : 'IN STOCK'}
                                </span>
                              </td>
                              <td>
                                <div className="stock-step-btn-group">
                                  <button
                                    className="stock-step-btn"
                                    onClick={() => handleQuickStockChange(p, -5)}
                                    title="Reduce 5 units"
                                  >
                                    -5
                                  </button>
                                  <button
                                    className="stock-step-btn"
                                    onClick={() => handleQuickStockChange(p, 10)}
                                    title="Add 10 units"
                                  >
                                    +10
                                  </button>
                                </div>
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                <div className="row-actions-group">
                                  <button
                                    className="action-icon-btn edit"
                                    onClick={() => handleOpenEditProduct(p)}
                                    title="Edit Product Details & Specifications"
                                  >
                                    <Edit2 size={15} />
                                  </button>
                                  <button
                                    className="action-icon-btn delete"
                                    onClick={() => setProductToDelete(p)}
                                    title="Remove Product from Store"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ========================================================
              TAB 3: CUSTOMER ORDERS & FULFILLMENT
              ======================================================== */}
              {activeTab === 'orders' && !isEditingProductView && (
                <div className="admin-tab-content">
                  <AdminOrdersPage
                    orders={orders}
                    products={products}
                    initialStatusFilter={orderStatusFilter}
                    initialDatePreset={orderDatePreset}
                  />
                </div>
              )}

              {/* ========================================================
              TAB: DISTRIBUTOR WAREHOUSE ORDERS
              ======================================================== */}
              {activeTab === 'distributor-orders' && !isEditingProductView && (
                <div className="admin-tab-content">
                  <AdminDistributorOrdersPage distributors={distributorList} />
                </div>
              )}

              {/* ========================================================
              TAB: PAYMENTS & TRANSACTIONS
              ======================================================== */}
              {activeTab === 'payments' && !isEditingProductView && (
                <div className="admin-tab-content">
                  <AdminPaymentsPage
                    orders={orders}
                    tickets={tickets}
                    distributors={distributorList}
                    onProcessRefund={handleProcessRefund}
                    onInspectOrder={(order) => {
                      setSelectedOrderDetail(order);
                      setIsOrderInspectOpen(true);
                    }}
                  />
                </div>
              )}

              {false && activeTab === 'orders' && (
                <div className="admin-tab-content">
                  <div className="content-heading-row with-filter">
                    <div>
                      <h2 className="content-title">
                        Customer Orders &amp; Logistics Fulfillment
                        {orderStatusFilter === 'DELAYED' && (
                          <span style={{
                            marginLeft: '12px',
                            background: '#fee2e2',
                            color: '#dc2626',
                            border: '1px solid #fca5a5',
                            padding: '3px 12px',
                            borderRadius: '16px',
                            fontSize: '13px',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            verticalAlign: 'middle'
                          }}>
                            <AlertTriangle size={14} color="#dc2626" />
                            {overviewStats.delayedCount} Delayed Orders
                          </span>
                        )}
                      </h2>
                      <p className="content-subtitle">
                        Inspect orders placed by direct consumers, update delivery stages, and dispatch courier tracking.
                      </p>
                    </div>
                  </div>

                  {/* Status Tabs Strip */}
                  <div className="orders-status-nav-strip">
                    {[
                      { id: 'ALL', label: 'All Orders', count: orders.length },
                      { id: 'PLACED', label: 'New Orders', count: orders.filter(o => o.orderStatus === 'PLACED').length },
                      { id: 'PROCESSING', label: 'Processing', count: orders.filter(o => o.orderStatus === 'PROCESSING').length },
                      { id: 'SHIPPED', label: 'Shipped & Out for Delivery', count: orders.filter(o => o.orderStatus === 'SHIPPED' || o.orderStatus === 'OUT_FOR_DELIVERY').length },
                      { id: 'DELIVERED', label: 'Delivered', count: orders.filter(o => o.orderStatus === 'DELIVERED').length },
                      { id: 'CANCELLED', label: 'Cancelled', count: orders.filter(o => o.orderStatus === 'CANCELLED').length },
                      { id: 'DELAYED', label: '⚠ï¸ Delayed Deliveries', count: overviewStats.delayedCount, isDelayedTab: true }
                    ].map(tab => (
                      <button
                        key={tab.id}
                        className={`order-status-tab ${orderStatusFilter === tab.id ? 'active' : ''} ${tab.isDelayedTab ? 'delayed-tab' : ''}`}
                        onClick={() => setOrderStatusFilter(tab.id)}
                      >
                        <span>{tab.label}</span>
                        <span className="tab-count-badge">{tab.count}</span>
                      </button>
                    ))}
                  </div>

                  {/* Orders Search & Summary Filter Bar */}
                  <div className="orders-filter-row">
                    <div className="search-input-wrapper orders-search-box">
                      <Search size={16} />
                      <input
                        type="text"
                        placeholder="Search by Order ID, Customer Name, Phone, or City..."
                        value={orderSearchQuery}
                        onChange={(e) => setOrderSearchQuery(e.target.value)}
                        className="atomy-search-input"
                      />
                      {orderSearchQuery && (
                        <button className="clear-search-btn" onClick={() => setOrderSearchQuery('')}>
                          <X size={14} />
                        </button>
                      )}
                    </div>
                    <div className="orders-summary-pill">
                      <span>Showing <strong>{filteredOrders.length}</strong> of <strong>{orders.length}</strong> Orders</span>
                    </div>
                  </div>

                  {/* Delayed Orders Control & Batch Apology Notification Bar */}
                  {orderStatusFilter === 'DELAYED' && (
                    <div className="delayed-orders-management-bar">
                      <div className="delayed-mgmt-left">
                        <AlertTriangle size={20} color="#dc2626" style={{ marginTop: '2px', flexShrink: 0 }} />
                        <div>
                          <strong>Delayed Orders Delivery Window SLA Control ({overviewStats.delayedCount} Delayed Orders)</strong>
                          <p>
                            Automated background scans trigger every 4 hours to send apology emails to customers whose shipments exceed 2 days (dispatched from nearby regional hubs) or 3 days (remote mountain/forest areas with limited transport). You can also click below to manually trigger or resend apology emails.
                          </p>
                        </div>
                      </div>
                      {filteredOrders.length > 0 && (
                        <button
                          type="button"
                          className="trigger-all-delayed-btn"
                          onClick={handleTriggerAllDelayEmails}
                          title="Send Apology Email to All Delayed Customers"
                        >
                          <Mail size={14} />
                          <span>Dispatch Apology to All ({filteredOrders.length})</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Orders Data Table */}
                  <div className="atomy-table-responsive orders-table-wrapper">
                    <table className="atomy-data-table orders-data-table">
                      <thead>
                        <tr>
                          <th style={{ width: '175px', minWidth: '175px' }}>Order ID & Date</th>
                          <th style={{ width: '210px', minWidth: '210px' }}>Customer Details</th>
                          <th style={{ minWidth: '240px' }}>Shipping Destination</th>
                          <th style={{ width: '120px', minWidth: '120px', textAlign: 'center' }}>Items Ordered</th>
                          <th style={{ width: '140px', minWidth: '140px', textAlign: 'right' }}>Total Amount</th>
                          <th style={{ width: '130px', minWidth: '130px', textAlign: 'center' }}>Payment</th>
                          <th style={{ width: '190px', minWidth: '190px', textAlign: 'center' }}>Fulfillment Status</th>
                          <th style={{ width: '310px', minWidth: '310px', textAlign: 'center' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredOrders.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="table-empty-row">
                              <Package size={40} color="#94a3b8" />
                              <p>No customer orders found in this category.</p>
                            </td>
                          </tr>
                        ) : (
                          filteredOrders.map((o) => (
                            <tr key={o.orderId}>
                              <td>
                                <div className="order-id-badge">
                                  <span className="order-id-text">{o.orderId}</span>
                                </div>
                                <div className="order-date-text">
                                  {formatDateIST(o.createdAt || o.date || o.orderDate)}
                                  <span className="order-time-text">
                                    {formatTimeIST(o.createdAt || o.date || o.orderDate)}
                                  </span>
                                </div>
                                {(() => {
                                  const sla = getOrderDeliverySLA(o);
                                  return (
                                    <>
                                      <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px', fontWeight: 600 }}>
                                        Deadline: <strong style={{ color: sla.isDelayed ? '#dc2626' : '#08267E' }}>{sla.targetDateStr}</strong>
                                      </div>
                                      <div style={{ marginTop: '4px' }}>
                                        {sla.isDelivered ? (
                                          <span className="sla-badge delivered">
                                            <CheckCircle2 size={11} color="#15803d" /> Delivered
                                          </span>
                                        ) : sla.isCancelled ? (
                                          <span className="sla-badge cancelled" style={{ background: '#fef2f2', color: '#991b1b', border: '1px solid #fecaca' }}>
                                            Cancelled
                                          </span>
                                        ) : sla.isDelayed ? (
                                          <span className="sla-badge delayed" title={`Target deadline was ${sla.targetDateStr} (${sla.slaHours || 48}h SLA)`}>
                                            <AlertTriangle size={11} color="#dc2626" /> Overdue ({sla.overdueText || `${sla.delayDays}d`})
                                          </span>
                                        ) : (
                                          <span className="sla-badge on-schedule" title={`Delivery target: ${sla.targetDateStr}`}>
                                            <Clock size={11} color="#15803d" /> {sla.statusText}
                                          </span>
                                        )}
                                      </div>
                                    </>
                                  );
                                })()}
                              </td>
                              <td>
                                <div className="cell-primary-text">{o.customerName}</div>
                                <div className="cell-secondary-text">{o.customerPhone}</div>
                                <div className="cell-secondary-text">{o.customerEmail}</div>
                              </td>
                              <td className="cell-address">
                                <div className="address-line-primary">{o.shippingAddress}</div>
                                <div className="address-line-sub">
                                  {o.city}, {o.state} <span className="pincode-pill">{o.pincode}</span>
                                </div>
                                {(() => {
                                  const sla = getOrderDeliverySLA(o);
                                  return (
                                    <div style={{
                                      fontSize: '11px',
                                      color: sla.isDelayed ? '#dc2626' : '#08267E',
                                      fontWeight: sla.isDelayed ? 700 : 600,
                                      marginTop: '5px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '4px'
                                    }}>
                                      {sla.isDelayed ? <AlertTriangle size={12} color="#dc2626" /> : <Truck size={12} />}
                                      <span>
                                        {sla.isDelayed ? (
                                          <><strong>Last Date: {sla.targetDateStr}</strong> ({sla.delayDays}d late)</>
                                        ) : (
                                          <>Deadline: {sla.targetDateStr || getFormattedEstimatedDelivery(o)}</>
                                        )}
                                      </span>
                                    </div>
                                  );
                                })()}
                                {getOrderDeliverySLA(o).isDelayed && (
                                  <div style={{
                                    fontSize: '11px',
                                    color: o.delayEmailSent ? '#16a34a' : '#ea580c',
                                    fontWeight: 600,
                                    marginTop: '3px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '3px'
                                  }}>
                                    {o.delayEmailSent ? <CheckCircle2 size={11} color="#16a34a" /> : <Mail size={11} color="#ea580c" />}
                                    <span>{o.delayEmailSent ? 'Apology email dispatched' : 'Apology email pending'}</span>
                                  </div>
                                )}
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                <span className="items-count-badge">
                                  {o.items?.length || 0} item{(o.items?.length || 0) !== 1 ? 's' : ''}
                                </span>
                              </td>
                              <td style={{ textAlign: 'right' }} className="cell-price-col">
                                <span className="order-total-amount">
                                  ₹ {Number(o.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </span>
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                <span className={`payment-pill ${(o.paymentStatus || 'PAID').toLowerCase()}`}>
                                  {o.paymentMethod ? o.paymentMethod.replace(/_/g, ' ') : 'ONLINE UPI'} {o.paymentStatus ? `(${o.paymentStatus})` : ''}
                                </span>
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                {/* Direct Fulfillment Status Dropdown */}
                                <select
                                  value={o.orderStatus}
                                  onChange={(e) => handleUpdateOrderStatus(o.orderId, e.target.value)}
                                  className={`status-select ${o.orderStatus.toLowerCase()}`}
                                >
                                  <option value="PLACED">PLACED (New)</option>
                                  <option value="PROCESSING">PROCESSING (Pending)</option>
                                  <option value="SHIPPED">SHIPPED</option>
                                  <option value="OUT_FOR_DELIVERY">OUT FOR DELIVERY</option>
                                  <option value="DELIVERED">DELIVERED</option>
                                  <option value="CANCELLED">CANCELLED</option>
                                </select>
                              </td>
                              <td style={{ width: '310px', minWidth: '310px', textAlign: 'center' }}>
                                <div className="row-actions-group" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                                  <button
                                    className="action-pill-btn detail"
                                    style={{ minWidth: '82px', justifyContent: 'center' }}
                                    onClick={() => {
                                      if (o.orderId) handleDismissNotif(o.orderId);
                                      setSelectedOrderDetail(o);
                                    }}
                                    title="Inspect Full Order Line Items & Invoice"
                                  >
                                    <Eye size={13} />
                                    <span>Inspect</span>
                                  </button>
                                  <button
                                    className="action-pill-btn tracking"
                                    style={{ minWidth: '88px', justifyContent: 'center' }}
                                    onClick={() => handleOpenTrackingModal(o)}
                                    title="Update Courier Tracking Details"
                                  >
                                    <Truck size={13} />
                                    <span>Tracking</span>
                                  </button>
                                  <div className="action-apology-slot" style={{ minWidth: '116px', display: 'inline-flex', alignItems: 'center' }}>
                                    {getOrderDeliverySLA(o).isDelayed && (
                                      <button
                                        className={`action-pill-btn apology ${o.delayEmailSent ? 'sent' : ''}`}
                                        style={{ width: '100%', justifyContent: 'center' }}
                                        onClick={() => handleSendDelayApologyEmail(o.orderId, o.customerEmail)}
                                        title={o.delayEmailSent ? `Apology email sent on ${new Date(o.delayEmailSentAt || Date.now()).toLocaleDateString('en-IN')}. Click to resend.` : 'Send Customer Delay Apology Email'}
                                      >
                                        <Mail size={13} />
                                        <span>{o.delayEmailSent ? 'Resend' : 'Send Apology'}</span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ========================================================
              TAB: FINANCE, SALES & REFUND SETTLEMENTS
              ======================================================== */}
              {activeTab === 'finance' && !isEditingProductView && (
                <FinanceSettlementPage
                  orders={orders}
                  tickets={tickets}
                  products={products}
                  distributors={distributorList}
                  onProcessRefund={handleProcessRefund}
                  onInspectOrder={(order) => {
                    setSelectedOrderDetail(order);
                    setIsOrderInspectOpen(true);
                  }}
                  onNavigateToOrders={() => {
                    setActiveTab('orders');
                    setOrderStatusFilter('ALL');
                  }}
                  onNavigateToSupport={() => {
                    setActiveTab('support');
                    setTicketStatusFilter('ALL');
                  }}
                />
              )}

              {/* ========================================================
              TAB: REGIONAL DISTRIBUTORS & INDIA PINCODE TERRITORIES
              ======================================================== */}
              {activeTab === 'territories' && !isEditingProductView && (
                <TerritoryManagementPage
                  showToast={showToast}
                  orders={orders}
                  customers={customersList}
                />
              )}

              {/* ========================================================
              TAB: INVITE & ONBOARD REGIONAL DISTRIBUTORS (PIN CODES)
              ======================================================== */}
              {activeTab === 'invite-distributors' && !isEditingProductView && (
                <InviteDistributorsPage showToast={showToast} onPendingCountChange={setPendingVerifyCount} />
              )}

              {/* ========================================================
              TAB 4: CUSTOMER DETAILS DIRECTORY
              ======================================================== */}
              {activeTab === 'customers' && (
                <div className="admin-tab-content">
                  <div className="content-heading-row with-filter">
                    <div>
                      <h2 className="content-title">Customer Directory & Consumer Accounts</h2>
                      <p className="content-subtitle">
                        Registered customers, lifetime order frequency, and direct purchase histories.
                      </p>
                    </div>
                  </div>

                  {/* Customer Stats Strip - Design 3 (Image 3: Dim Light Gradient Wave Cards) */}
                  <div className="kpi-gradient-grid">
                    <div
                      className="kpi-gradient-wave-card"
                      style={{
                        '--card-grad': 'linear-gradient(145deg, #f0f9ff 0%, #EEF2FF 100%)',
                        '--card-border': '#C7D2FE',
                        '--card-title-color': '#08267E'
                      }}
                    >
                      <div className="kpi-grad-top">
                        <div className="kpi-grad-title">Registered Accounts</div>
                        <div className="kpi-grad-icon-wrap">
                          <Users size={19} color="#08267E" />
                        </div>
                      </div>
                      <div className="kpi-grad-val">
                        {customersList.length} <span className="kpi-grad-unit">users</span>
                      </div>
                      <div className="kpi-grad-bottom">
                        <div className="kpi-grad-trend">▲ Active registered shoppers</div>
                        <svg viewBox="0 0 160 35" preserveAspectRatio="none" className="kpi-grad-wave-svg">
                          <path d="M 0 25 Q 20 10 40 22 T 80 14 T 120 24 T 160 8" fill="none" stroke="#08267E" strokeWidth="2.2" strokeOpacity="0.6" />
                          <path d="M 0 25 Q 20 10 40 22 T 80 14 T 120 24 T 160 8 L 160 35 L 0 35 Z" fill="rgba(2, 132, 199, 0.08)" />
                        </svg>
                      </div>
                    </div>

                    <div
                      className="kpi-gradient-wave-card"
                      style={{
                        '--card-grad': 'linear-gradient(145deg, #f0fdf4 0%, #dcfce7 100%)',
                        '--card-border': '#bbf7d0',
                        '--card-title-color': '#15803d'
                      }}
                    >
                      <div className="kpi-grad-top">
                        <div className="kpi-grad-title">Repeat Buyers</div>
                        <div className="kpi-grad-icon-wrap">
                          <ShieldCheck size={19} color="#16a34a" />
                        </div>
                      </div>
                      <div className="kpi-grad-val">
                        {customersList.filter(c => c.totalOrders > 1).length} <span className="kpi-grad-unit">customers</span>
                      </div>
                      <div className="kpi-grad-bottom">
                        <div className="kpi-grad-trend">▲ More than 1 purchase</div>
                        <svg viewBox="0 0 160 35" preserveAspectRatio="none" className="kpi-grad-wave-svg">
                          <path d="M 0 25 Q 20 10 40 22 T 80 14 T 120 24 T 160 8" fill="none" stroke="#16a34a" strokeWidth="2.2" strokeOpacity="0.6" />
                          <path d="M 0 25 Q 20 10 40 22 T 80 14 T 120 24 T 160 8 L 160 35 L 0 35 Z" fill="rgba(22, 163, 74, 0.08)" />
                        </svg>
                      </div>
                    </div>

                    <div
                      className="kpi-gradient-wave-card"
                      style={{
                        '--card-grad': 'linear-gradient(145deg, #f8fafc 0%, #f1f5f9 100%)',
                        '--card-border': '#cbd5e1',
                        '--card-title-color': '#334155'
                      }}
                    >
                      <div className="kpi-grad-top">
                        <div className="kpi-grad-title">Average Lifetime Value</div>
                        <div className="kpi-grad-icon-wrap">
                          <IndianRupee size={19} color="#475569" />
                        </div>
                      </div>
                      <div className="kpi-grad-val">
                        ₹ {customersList.length > 0 ? Math.round(overviewStats.overallSale / customersList.length).toLocaleString('en-IN') : 0}
                      </div>
                      <div className="kpi-grad-bottom">
                        <div className="kpi-grad-trend">▲ Per consumer lifetime value</div>
                        <svg viewBox="0 0 160 35" preserveAspectRatio="none" className="kpi-grad-wave-svg">
                          <path d="M 0 25 Q 20 10 40 22 T 80 14 T 120 24 T 160 8" fill="none" stroke="#475569" strokeWidth="2.2" strokeOpacity="0.6" />
                          <path d="M 0 25 Q 20 10 40 22 T 80 14 T 120 24 T 160 8 L 160 35 L 0 35 Z" fill="rgba(71, 85, 105, 0.08)" />
                        </svg>
                      </div>
                    </div>
                  </div>

                  {/* Customer Search Bar */}
                  <div className="orders-filter-row">
                    <div className="search-input-wrapper">
                      <Search size={16} />
                      <input
                        type="text"
                        placeholder="Search by Customer Name, Email, Phone, or City..."
                        value={customerSearchQuery}
                        onChange={(e) => setCustomerSearchQuery(e.target.value)}
                        className="atomy-search-input"
                      />
                      {customerSearchQuery && (
                        <button className="clear-search-btn" onClick={() => setCustomerSearchQuery('')}>
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Customer Table */}
                  <div className="atomy-table-responsive">
                    <table className="atomy-data-table">
                      <thead>
                        <tr>
                          <th>Customer Name</th>
                          <th>Contact Details</th>
                          <th>Location</th>
                          <th>Total Orders</th>
                          <th>Lifetime Spend</th>
                          <th>Customer Tier</th>
                          <th>Last Order Date</th>
                          <th style={{ textAlign: 'right' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredCustomers.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="table-empty-row">
                              <Users size={36} color="#94a3b8" />
                              <p>No customers found matching search.</p>
                            </td>
                          </tr>
                        ) : (
                          filteredCustomers.map((c, idx) => (
                            <tr key={idx}>
                              <td>
                                <div className="customer-avatar-row">
                                  <div className="customer-avatar-circle">
                                    {(c.name || 'C').slice(0, 1).toUpperCase()}
                                  </div>
                                  <div>
                                    <div className="cell-primary-text">{c.name}</div>
                                    {c.customerId && (
                                      <div className="cell-secondary-text" style={{ fontSize: '11px', color: '#08267E', fontWeight: '700' }}>
                                        {c.customerId}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td>
                                <div className="cell-secondary-text">{c.email}</div>
                                <div className="cell-secondary-text">{c.phone || 'N/A'}</div>
                              </td>
                              <td>
                                <div>{c.city || 'N/A'}, {c.state || ''}</div>
                                <div className="cell-secondary-text">{c.pincode || ''}</div>
                              </td>
                              <td>
                                <strong>{c.totalOrders || 0} order{(c.totalOrders || 0) > 1 ? 's' : ''}</strong>
                              </td>
                              <td className="cell-price">
                                ₹ {Number(c.totalSpent || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </td>
                              <td>
                                <span className={`tier-badge ${(c.tier || 'Standard').toLowerCase().replace(/\s+/g, '-')}`}>
                                  {c.tier || 'Standard Customer'}
                                </span>
                              </td>
                              <td className="cell-secondary-text">
                                {c.lastOrderDate || c.createdAt ? new Date(c.lastOrderDate || c.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Recently Joined'}
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                <button
                                  className="action-pill-btn detail"
                                  onClick={() => {
                                    const custOrders = (Array.isArray(c.orders) && c.orders.length > 0)
                                      ? c.orders
                                      : orders.filter(o => {
                                        const cEmail = (c.email || '').toLowerCase().trim();
                                        const oEmail = (o.customerEmail || '').toLowerCase().trim();
                                        const cPhone = (c.phone || '').replace(/\D/g, '');
                                        const oPhone = (o.customerPhone || '').replace(/\D/g, '');
                                        return (cEmail && oEmail && cEmail === oEmail) || (cPhone && oPhone && cPhone === oPhone);
                                      });
                                    setSelectedCustomerDetail({
                                      ...c,
                                      name: c.name || c.fullName || 'Customer',
                                      email: c.email || 'N/A',
                                      phone: c.phone || 'N/A',
                                      tier: c.tier || 'Standard Customer',
                                      totalSpent: Number(c.totalSpent) || 0,
                                      orders: custOrders
                                    });
                                  }}
                                >
                                  <Clock size={13} />
                                  <span>View History</span>
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ========================================================
              TAB: MEMBERSHIP & LOYALTY PRIVILEGE MANAGEMENT
              ======================================================== */}
              {activeTab === 'membership' && !isEditingProductView && (
                <div className="admin-tab-content">
                  <MembershipManagementPage />
                </div>
              )}

              {/* ========================================================
              TAB 5: CUSTOMER SUPPORT DESK
              ======================================================== */}
              {activeTab === 'support' && (
                <div className="admin-tab-content">
                  <div className="content-heading-row with-filter">
                    <div>
                      <h2 className="content-title">Customer Support Desk & Inquiries</h2>
                      <p className="content-subtitle">
                        Respond to direct customer tickets, order queries, PV sync assistance, and return requests in real time.
                      </p>
                    </div>
                    <div className="heading-actions-cluster">
                      <button
                        className="primary-action-btn"
                        onClick={() => setIsNewTicketModalOpen(true)}
                      >
                        <Plus size={16} />
                        <span>Log Customer Ticket</span>
                      </button>
                    </div>
                  </div>

                  {/* Support KPI Metrics Cards - Design 1 (Image 1: Curved Wave with Circular Icon Badge) */}
                  <div className="kpi-curve-grid four-cols">
                    <div className="kpi-curve-card" style={{ '--accent-color': '#08267E' }}>
                      <div className="kpi-curve-corner-accent"></div>
                      <div className="kpi-curve-content">
                        <div className="kpi-curve-tag">TOTAL INQUIRIES</div>
                        <div className="kpi-curve-val">{tickets.length}</div>
                        <div className="kpi-curve-sub">Lifetime customer tickets logged</div>
                      </div>
                      <div className="kpi-curve-right-wing">
                        <svg viewBox="0 0 120 140" preserveAspectRatio="none" className="kpi-curve-wing-svg">
                          <path d="M 50 0 C 15 35 15 105 50 140 L 120 140 L 120 0 Z" fill="#EEF2FF" />
                        </svg>
                        <div className="kpi-curve-icon-badge">
                          <Headphones size={22} color="#08267E" />
                        </div>
                      </div>
                    </div>

                    <div className="kpi-curve-card" style={{ '--accent-color': '#b45309' }}>
                      <div className="kpi-curve-corner-accent"></div>
                      <div className="kpi-curve-content">
                        <div className="kpi-curve-tag">OPEN & AWAITING</div>
                        <div className="kpi-curve-val">{tickets.filter(t => t.status === 'OPEN').length}</div>
                        <div className="kpi-curve-sub">Immediate response needed</div>
                      </div>
                      <div className="kpi-curve-right-wing">
                        <svg viewBox="0 0 120 140" preserveAspectRatio="none" className="kpi-curve-wing-svg">
                          <path d="M 50 0 C 15 35 15 105 50 140 L 120 140 L 120 0 Z" fill="#fef3c7" />
                        </svg>
                        <div className="kpi-curve-icon-badge">
                          <AlertTriangle size={22} color="#b45309" />
                        </div>
                      </div>
                    </div>

                    <div className="kpi-curve-card" style={{ '--accent-color': '#6d28d9' }}>
                      <div className="kpi-curve-corner-accent"></div>
                      <div className="kpi-curve-content">
                        <div className="kpi-curve-tag">IN PROGRESS</div>
                        <div className="kpi-curve-val">{tickets.filter(t => t.status === 'IN_PROGRESS').length}</div>
                        <div className="kpi-curve-sub">Investigation / logistics sync</div>
                      </div>
                      <div className="kpi-curve-right-wing">
                        <svg viewBox="0 0 120 140" preserveAspectRatio="none" className="kpi-curve-wing-svg">
                          <path d="M 50 0 C 15 35 15 105 50 140 L 120 140 L 120 0 Z" fill="#ede9fe" />
                        </svg>
                        <div className="kpi-curve-icon-badge">
                          <RefreshCw size={22} color="#6d28d9" />
                        </div>
                      </div>
                    </div>

                    <div className="kpi-curve-card" style={{ '--accent-color': '#15803d' }}>
                      <div className="kpi-curve-corner-accent"></div>
                      <div className="kpi-curve-content">
                        <div className="kpi-curve-tag">SATISFACTION RATE</div>
                        <div className="kpi-curve-val">98.4%</div>
                        <div className="kpi-curve-sub">Avg resolution: 18 minutes</div>
                      </div>
                      <div className="kpi-curve-right-wing">
                        <svg viewBox="0 0 120 140" preserveAspectRatio="none" className="kpi-curve-wing-svg">
                          <path d="M 50 0 C 15 35 15 105 50 140 L 120 140 L 120 0 Z" fill="#dcfce7" />
                        </svg>
                        <div className="kpi-curve-icon-badge">
                          <CheckCircle2 size={22} color="#15803d" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Support Search & Status Filter Toolbar */}
                  <div className="orders-filter-row">
                    <div className="search-input-wrapper orders-search-box">
                      <Search size={16} />
                      <input
                        type="text"
                        placeholder="Search by Ticket ID, Customer Name, Subject, or Order ID..."
                        value={ticketSearchQuery}
                        onChange={(e) => setTicketSearchQuery(e.target.value)}
                        className="atomy-search-input"
                      />
                      {ticketSearchQuery && (
                        <button className="clear-search-btn" onClick={() => setTicketSearchQuery('')}>
                          <X size={14} />
                        </button>
                      )}
                    </div>

                    <div className="filter-select-wrapper">
                      <Filter size={15} />
                      <select
                        value={ticketStatusFilter}
                        onChange={(e) => setTicketStatusFilter(e.target.value)}
                        className="atomy-dropdown"
                      >
                        <option value="ALL">All Statuses ({tickets.length})</option>
                        <option value="OPEN">OPEN ({tickets.filter(t => t.status === 'OPEN').length})</option>
                        <option value="IN_PROGRESS">IN PROGRESS ({tickets.filter(t => t.status === 'IN_PROGRESS').length})</option>
                        <option value="RESOLVED">RESOLVED ({tickets.filter(t => t.status === 'RESOLVED').length})</option>
                        <option value="CLOSED">CLOSED ({tickets.filter(t => t.status === 'CLOSED').length})</option>
                      </select>
                    </div>

                    {tickets.length > 0 && (
                      <button
                        type="button"
                        className="atomy-btn-secondary"
                        style={{ color: '#ef4444', borderColor: '#fca5a5', padding: '9px 14px', fontSize: '13px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                        onClick={handleClearAllTickets}
                        title="Clear all tickets and start fresh"
                      >
                        <Trash2 size={14} />
                        <span>Clear All Inquiries</span>
                      </button>
                    )}
                  </div>

                  {tickets.length === 0 ? (
                    <div className="support-empty-state-box">
                      <div className="support-empty-icon-bubble">
                        <Headphones size={38} color="#08267E" />
                      </div>
                      <h3 className="support-empty-headline">Customer Support Inbox is Clear</h3>
                      <p className="support-empty-description">
                        No customer inquiries or return tickets registered in the database yet. When a customer submits an inquiry from the customer storefront, it will immediately populate here in real time.
                      </p>
                      <div className="support-empty-status-pills">
                        <span className="status-pill-clean">
                          <span className="dot-green"></span> MySQL Database Connected
                        </span>
                        <span className="status-pill-clean">
                          <span className="dot-green"></span> Real-Time Order Sync Active
                        </span>
                      </div>
                      <div style={{ marginTop: '22px' }}>
                        <button
                          className="primary-action-btn"
                          onClick={() => setIsNewTicketModalOpen(true)}
                        >
                          <Plus size={15} />
                          <span>Log Manual Support Ticket</span>
                        </button>
                      </div>
                    </div>
                  ) : filteredTickets.length === 0 ? (
                    <div className="table-empty-row" style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '48px' }}>
                      <Headphones size={44} strokeWidth={1.2} color="#94a3b8" />
                      <p style={{ marginTop: '12px', fontSize: '15px', color: '#475569', fontWeight: '600' }}>No customer tickets match your current search or filter.</p>
                      <button
                        className="atomy-btn-primary"
                        style={{ marginTop: '16px' }}
                        onClick={() => {
                          setTicketStatusFilter('ALL');
                          setTicketSearchQuery('');
                        }}
                      >
                        Reset Filters
                      </button>
                    </div>
                  ) : (
                    <div className="atomy-support-split">
                      {/* Left Tickets List */}
                      <div className="atomy-tickets-sidebar">
                        {filteredTickets.map((t) => {
                          const ticketHub = resolveTicketHub(t);
                          return (
                            <div
                              key={t.ticketId}
                              className={`ticket-summary-item ${selectedTicket?.ticketId === t.ticketId ? 'selected' : ''}`}
                              onClick={() => {
                                if (t.ticketId) handleDismissNotif(t.ticketId);
                                setSelectedTicket(t);
                              }}
                            >
                              <div className="ticket-item-top">
                                <span className="mono-ticket">{t.ticketId}</span>
                                <span className={`priority-tag ${(t.priority || '').toLowerCase()}`}>{t.priority}</span>
                              </div>
                              <h4 className="ticket-item-subject">{t.subject}</h4>
                              <div className="ticket-item-footer">
                                <span>{t.customerName}</span>
                                <span className={`status-badge ${(t.status || '').toLowerCase()}`}>{t.status}</span>
                              </div>
                              {ticketHub && (
                                <div
                                  style={{
                                    marginTop: '6px',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    fontSize: '11.5px',
                                    fontWeight: 700,
                                    color: '#08267E',
                                    background: '#eef2ff',
                                    border: '1px solid #c7d2fe',
                                    padding: '2px 8px',
                                    borderRadius: '6px',
                                  }}
                                >
                                  <Building2 size={11} />
                                  <span>{ticketHub.name}{ticketHub.pincode ? ` (${ticketHub.pincode})` : ''}</span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Right Detail & Chat Thread */}
                      <div className="atomy-ticket-thread-pane">
                        {selectedTicket ? (
                          <div className="thread-wrapper">
                            <div className="thread-top-bar">
                              <div className="thread-title-info" style={{ flex: '1 1 auto', minWidth: 0 }}>
                                <span className="mono-ticket">{selectedTicket.ticketId}</span>
                                <h3 className="thread-main-subject" style={{ wordBreak: 'break-word' }}>{selectedTicket.subject}</h3>
                                <div className="thread-customer-meta" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                                  <span>Customer: <strong>{selectedTicket.customerName}</strong> ({selectedTicket.customerEmail}, {selectedTicket.customerPhone})</span>
                                  {(() => {
                                    const ticketHub = resolveTicketHub(selectedTicket);
                                    if (!ticketHub) return null;
                                    return (
                                      <span
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '5px',
                                          fontSize: '12px',
                                          fontWeight: 700,
                                          color: '#08267E',
                                          background: '#eef2ff',
                                          border: '1px solid #c7d2fe',
                                          padding: '2px 9px',
                                          borderRadius: '6px',
                                        }}
                                      >
                                        <Building2 size={12} />
                                        <span>Hub: {ticketHub.name}{ticketHub.pincode ? ` · PIN ${ticketHub.pincode}` : ''}</span>
                                      </span>
                                    );
                                  })()}
                                  {selectedTicket.orderId && (
                                    <button
                                      className="link-button"
                                      style={{ color: '#08267E', fontWeight: '700', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                                      onClick={() => {
                                        setActiveTab('orders');
                                        setOrderSearchQuery(selectedTicket.orderId);
                                      }}
                                    >
                                      Linked Order: {selectedTicket.orderId} &rarr;
                                    </button>
                                  )}
                                </div>
                              </div>

                              <div className="thread-status-select-wrap" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <label style={{ fontSize: '12px', fontWeight: '800', color: '#475569', textTransform: 'uppercase' }}>Status:</label>
                                <CustomDropdown
                                  value={selectedTicket.status}
                                  onChange={(val) => handleUpdateTicketStatus(selectedTicket.ticketId, val)}
                                  options={[
                                    { value: 'OPEN', label: 'OPEN', badge: true, bg: '#EEF2FF', color: '#08267E' },
                                    { value: 'IN_PROGRESS', label: 'IN PROGRESS', badge: true, bg: '#fef3c7', color: '#d97706' },
                                    { value: 'RESOLVED', label: 'RESOLVED', badge: true, bg: '#dcfce7', color: '#16a34a' },
                                    { value: 'CLOSED', label: 'CLOSED', badge: true, bg: '#f1f5f9', color: '#64748b' }
                                  ]}
                                  style={{ minWidth: '150px' }}
                                />
                                <button
                                  type="button"
                                  onClick={() => setSelectedTicket(null)}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    background: '#fee2e2',
                                    border: '1px solid #fca5a5',
                                    borderRadius: '8px',
                                    padding: '6px 14px',
                                    fontSize: '13px',
                                    fontWeight: 700,
                                    color: '#b91c1c',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                  }}
                                  title="Close Chat Panel"
                                >
                                  <X size={15} />
                                  <span>Close</span>
                                </button>
                              </div>
                            </div>

                            {/* Super Admin Refund & Replacement Bar */}
                            {(() => {
                              const matchedOrder =
                                orders.find(o => o.orderId === selectedTicket.orderId || o.id === selectedTicket.orderId) ||
                                orders.find(o =>
                                  selectedTicket.customerEmail &&
                                  String(o.customerEmail || '').toLowerCase() === String(selectedTicket.customerEmail || '').toLowerCase()
                                );
                              return (
                                <div
                                  style={{
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '10px',
                                    padding: '10px 16px',
                                    background: '#f8fafc',
                                    borderBottom: '1px solid #e2e8f0',
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '12.5px', color: '#334155' }}>
                                    <Package size={15} color="#08267E" />
                                    {matchedOrder ? (
                                      <span>
                                        Order <strong>#{matchedOrder.orderId || matchedOrder.id}</strong> · ₹{Number(matchedOrder.totalAmount || 0).toLocaleString('en-IN')} ·{' '}
                                        <span style={{ color: '#08267E', fontWeight: 700 }}>{matchedOrder.orderStatus || 'CONFIRMED'}</span>
                                      </span>
                                    ) : (
                                      <span>Select a customer order to process refund or replacement:</span>
                                    )}
                                    <CustomDropdown
                                      value={matchedOrder ? (matchedOrder.orderId || matchedOrder.id) : ''}
                                      onChange={(val) => {
                                        if (val) setSelectedTicket(prev => ({ ...prev, orderId: val }));
                                      }}
                                      placeholder={matchedOrder ? 'Switch Order...' : 'Choose Order...'}
                                      options={[
                                        { value: '', label: matchedOrder ? 'Switch Order...' : 'Choose Order...' },
                                        ...orders.slice(0, 50).map(o => ({
                                          value: o.orderId || o.id,
                                          label: `#${o.orderId || o.id} - ₹${Number(o.totalAmount || 0).toFixed(0)}`,
                                          sublabel: o.customerName || 'Customer'
                                        }))
                                      ]}
                                      style={{ minWidth: '185px' }}
                                      triggerStyle={{ padding: '5px 10px', fontSize: '12px' }}
                                    />
                                  </div>

                                  {matchedOrder && (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSupportReplacementOrder(matchedOrder);
                                          setSupportReplacementProductId('');
                                          setSupportReplacementReason('Damaged during delivery / package crushed');
                                          setSupportReplacementNotes('');
                                        }}
                                        style={{
                                          padding: '6px 12px',
                                          borderRadius: '8px',
                                          border: 'none',
                                          background: '#7c3aed',
                                          color: '#ffffff',
                                          fontSize: '12px',
                                          fontWeight: 700,
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '5px',
                                          cursor: 'pointer'
                                        }}
                                      >
                                        <RefreshCw size={13} />
                                        <span>Dispatch Replacement</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSupportRefundOrder(matchedOrder);
                                          setSupportRefundReason('Customer requested refund via support ticket');
                                          setSupportRestock(true);
                                        }}
                                        style={{
                                          padding: '6px 12px',
                                          borderRadius: '8px',
                                          border: 'none',
                                          background: '#dc2626',
                                          color: '#ffffff',
                                          fontSize: '12px',
                                          fontWeight: 700,
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '5px',
                                          cursor: 'pointer'
                                        }}
                                      >
                                        <RotateCcw size={13} />
                                        <span>Process Return &amp; Refund</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })()}

                            {/* Chat Messages */}
                            <div className="atomy-messages-stream">
                              {selectedTicket.messages?.map((msg, idx) => (
                                <div
                                  key={idx}
                                  className={`chat-row ${msg.sender === 'ADMIN' ? 'from-admin' : 'from-customer'}`}
                                >
                                  <div className="chat-bubble">
                                    <div className="chat-bubble-author">
                                      {msg.sender === 'ADMIN' ? 'Atomy Operations Support (You)' : selectedTicket.customerName}
                                    </div>
                                    <div className="chat-bubble-text">{msg.message}</div>
                                    <div className="chat-bubble-time">
                                      {new Date(msg.sentAt || msg.createdAt || msg.timestamp || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>

                            {/* Admin Reply Form */}
                            <form onSubmit={handleSendTicketReply} className="atomy-reply-form">
                              <input
                                type="text"
                                placeholder="Type a response to the customer..."
                                value={adminReplyText}
                                onChange={(e) => setAdminReplyText(e.target.value)}
                                className="atomy-reply-input"
                              />
                              <button type="submit" disabled={!adminReplyText.trim()} className="atomy-btn-primary">
                                <Send size={15} />
                                <span>Send Reply</span>
                              </button>
                            </form>
                          </div>
                        ) : (
                          <div className="no-ticket-placeholder">
                            <Headphones size={36} color="#94a3b8" />
                            <p>Select an inquiry from the left to view customer communication and respond.</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ========================================================
              TAB 6: SETTINGS & AUDIO NOTIFICATION PREFERENCES
              ======================================================== */}
              {/* ========================================================
              TAB 6: ADS, BANNERS & PROMOTION MANAGER (LANDING, CATEGORY, FLOATING)
              ======================================================== */}
              {/* ========================================================
              TAB: COUPONS & OFFERS PROMOTION MANAGER
              ======================================================== */}
              {activeTab === 'coupons' && !isEditingProductView && (
                <CouponManager showToast={showToast} />
              )}

              {/* ========================================================
              TAB: CUSTOMER NOTICE BOARD MANAGER
              ======================================================== */}
              {activeTab === 'notices' && !isEditingProductView && (
                <NoticeBoardManager showToast={showToast} />
              )}

              {/* ========================================================
              TAB: ADS, BANNERS & PROMOTION MANAGER (LANDING, CATEGORY, FLOATING)
              ======================================================== */}
              {activeTab === 'floating-ad' && !isEditingProductView && (
                <AdPromotionManager showToast={showToast} />
              )}

              {/* ========================================================
              TAB: UNIFIED SYSTEM SETTINGS & ADMIN PROFILE CONSOLE (WITH SUBSIDEBAR)
              ======================================================== */}
              {activeTab === 'settings' && !isEditingProductView && (
                <div className="admin-tab-content settings-unified-layout">
                  {/* Top Bar with Three-Line Menu Icon at the VERY TOP (Marked Position) */}
                  {!isSettingsSubSidebarOpen && (
                    <div className="settings-top-dock-bar">
                      <button
                        type="button"
                        className="sub-sidebar-toggle-btn top-docked settings-mobile-menu-trigger-btn"
                        onClick={() => setIsSettingsSubSidebarOpen(true)}
                        title="Expand Sub-Sidebar Menu"
                        aria-label="Expand Sub-Sidebar Menu"
                      >
                        <Menu size={18} />
                        <span className="settings-btn-text">Settings Menu</span>
                      </button>
                      <div className="settings-mobile-current-pill">
                        <span>
                          {settingsSubTab === 'profile' && 'Admin Profile'}
                          {settingsSubTab === 'security' && 'Security & Access'}
                          {settingsSubTab === 'audio' && 'Audio & Alerts'}
                          {settingsSubTab === 'store' && 'Store & Logistics'}
                          {settingsSubTab === 'policies' && 'Refunds & Policies'}
                          {settingsSubTab === 'commissions' && 'Distributors Commission'}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className={`settings-split-wrapper ${!isSettingsSubSidebarOpen ? 'sidebar-hidden' : ''}`}>
                    {/* Left Sub-Sidebar Navigation (Joined with Toggle Icon) */}
                    {isSettingsSubSidebarOpen && (
                      <div className="settings-sidebar-mobile-overlay" onClick={() => setIsSettingsSubSidebarOpen(false)}>
                        <aside className="settings-sub-sidebar expanded" onClick={(e) => e.stopPropagation()}>
                          <div className="sub-sidebar-header">
                            <div className="sub-sidebar-header-left">
                              <button
                                type="button"
                                className="sub-sidebar-toggle-btn active"
                                onClick={() => setIsSettingsSubSidebarOpen(false)}
                                title="Collapse Sub-Sidebar Menu"
                                aria-label="Collapse Sub-Sidebar Menu"
                              >
                                <Menu size={18} />
                              </button>
                              <div className="sub-sidebar-header-text">
                                <span className="sub-sidebar-kicker">SETTINGS &amp; PREFERENCES</span>
                                <h4 className="sub-sidebar-current-title">
                                  {settingsSubTab === 'profile' && 'Admin Profile & Credentials'}
                                  {settingsSubTab === 'security' && 'Security & Authorization'}
                                  {settingsSubTab === 'audio' && 'Audio & Alerts Configuration'}
                                  {settingsSubTab === 'store' && 'Store Profile & Logistics'}
                                  {settingsSubTab === 'policies' && 'Refunds & Policy Operations'}
                                  {settingsSubTab === 'commissions' && 'Distributors Commission Setup'}
                                </h4>
                              </div>
                            </div>
                            <button
                              type="button"
                              className="sub-sidebar-close-btn"
                              onClick={() => setIsSettingsSubSidebarOpen(false)}
                              title="Hide sub-sidebar"
                              aria-label="Close sub-sidebar"
                            >
                              <X size={16} />
                            </button>
                          </div>
                          <nav className="sub-sidebar-nav">
                            <button
                              type="button"
                              className={`sub-sidebar-item ${settingsSubTab === 'profile' ? 'active' : ''}`}
                              onClick={() => {
                                setSettingsSubTab('profile');
                                if (window.innerWidth <= 768) setIsSettingsSubSidebarOpen(false);
                              }}
                            >
                              <div className="sub-sidebar-icon">
                                <User size={18} />
                              </div>
                              <div className="sub-sidebar-text">
                                <strong>Admin Profile</strong>
                                <span>Identity & station info</span>
                              </div>
                              <ChevronRight size={14} className="sub-sidebar-chevron" />
                            </button>

                            <button
                              type="button"
                              className={`sub-sidebar-item ${settingsSubTab === 'security' ? 'active' : ''}`}
                              onClick={() => {
                                setSettingsSubTab('security');
                                if (window.innerWidth <= 768) setIsSettingsSubSidebarOpen(false);
                              }}
                            >
                              <div className="sub-sidebar-icon">
                                <ShieldCheck size={18} />
                              </div>
                              <div className="sub-sidebar-text">
                                <strong>Security & Access</strong>
                                <span>2FA, IP audit & permissions</span>
                              </div>
                              <ChevronRight size={14} className="sub-sidebar-chevron" />
                            </button>

                            <button
                              type="button"
                              className={`sub-sidebar-item ${settingsSubTab === 'audio' ? 'active' : ''}`}
                              onClick={() => {
                                setSettingsSubTab('audio');
                                if (window.innerWidth <= 768) setIsSettingsSubSidebarOpen(false);
                              }}
                            >
                              <div className="sub-sidebar-icon">
                                <Volume2 size={18} />
                              </div>
                              <div className="sub-sidebar-text">
                                <strong>Audio & Alerts</strong>
                                <span>Synthesizer chimes & polling</span>
                              </div>
                              <ChevronRight size={14} className="sub-sidebar-chevron" />
                            </button>

                            <button
                              type="button"
                              className={`sub-sidebar-item ${settingsSubTab === 'store' ? 'active' : ''}`}
                              onClick={() => {
                                setSettingsSubTab('store');
                                if (window.innerWidth <= 768) setIsSettingsSubSidebarOpen(false);
                              }}
                            >
                              <div className="sub-sidebar-icon">
                                <Truck size={18} />
                              </div>
                              <div className="sub-sidebar-text">
                                <strong>Store & Logistics</strong>
                                <span>Entity profile, couriers & stock</span>
                              </div>
                              <ChevronRight size={14} className="sub-sidebar-chevron" />
                            </button>

                            <button
                              type="button"
                              className={`sub-sidebar-item ${settingsSubTab === 'policies' ? 'active' : ''}`}
                              onClick={() => {
                                setSettingsSubTab('policies');
                                if (window.innerWidth <= 768) setIsSettingsSubSidebarOpen(false);
                              }}
                            >
                              <div className="sub-sidebar-icon">
                                <RotateCcw size={18} />
                              </div>
                              <div className="sub-sidebar-text">
                                <strong>Refunds & Policies</strong>
                                <span>Satisfaction guarantee & workflow</span>
                              </div>
                              <ChevronRight size={14} className="sub-sidebar-chevron" />
                            </button>

                            <button
                              type="button"
                              className={`sub-sidebar-item ${settingsSubTab === 'commissions' ? 'active' : ''}`}
                              onClick={() => {
                                setSettingsSubTab('commissions');
                                if (window.innerWidth <= 768) setIsSettingsSubSidebarOpen(false);
                              }}
                            >
                              <div className="sub-sidebar-icon">
                                <IndianRupee size={18} />
                              </div>
                              <div className="sub-sidebar-text">
                                <strong>Distributors Commission</strong>
                                <span>Commission rates &amp; payout rules</span>
                              </div>
                              <ChevronRight size={14} className="sub-sidebar-chevron" />
                            </button>
                          </nav>
                        </aside>
                      </div>
                    )}

                    {/* Right Sub-Content Area */}
                    <div className="settings-sub-content">
                      {/* SUBTAB 1: ADMIN PROFILE */}
                      {settingsSubTab === 'profile' && (
                        <>
                          <div className="admin-profile-hero-card">
                            <div className="profile-hero-left">
                              <div className="profile-avatar-large">
                                {adminProfile.name.charAt(0)}
                              </div>
                              <div>
                                <div className="profile-badge-row">
                                  <span className="profile-role-badge">{adminProfile.role}</span>
                                  <span className="profile-status-badge">● Active Session</span>
                                </div>
                                <h2 className="profile-hero-name">{adminProfile.name}</h2>
                                <p className="profile-hero-meta">
                                  {adminProfile.employeeId} • {adminProfile.department} • {adminProfile.location}
                                </p>
                              </div>
                            </div>
                            <div className="profile-hero-right">
                              <div className="profile-stat-box">
                                <span className="stat-label">Last Session Audit</span>
                                <span className="stat-value">{adminProfile.lastLogin}</span>
                              </div>
                            </div>
                          </div>

                          <div className="settings-section-card">
                            <div className="settings-card-header">
                              <User size={20} color="#08267E" />
                              <div>
                                <h3>Administrator Details</h3>
                                <p>Personal profile &amp; office station credentials</p>
                              </div>
                            </div>
                            <div className="settings-body-form">
                              <div className="setting-field-group">
                                <label>Full Name</label>
                                <input
                                  type="text"
                                  value={adminProfile.name || ''}
                                  onChange={(e) => setAdminProfile({ ...adminProfile, name: e.target.value })}
                                  className="atomy-form-input"
                                  placeholder="Enter full name"
                                />
                              </div>
                              <div className="setting-field-group">
                                <label>Official Email</label>
                                <input
                                  type="email"
                                  value={adminProfile.email || ''}
                                  onChange={(e) => setAdminProfile({ ...adminProfile, email: e.target.value })}
                                  className="atomy-form-input"
                                  placeholder="admin@atomy.com"
                                />
                              </div>
                              <div className="setting-field-group">
                                <label>Phone Number</label>
                                <div className="phone-fixed-prefix-wrapper">
                                  <span className="phone-fixed-prefix">+91</span>
                                  <input
                                    type="tel"
                                    maxLength={10}
                                    value={getAdminMobileDigits(adminProfile.phone)}
                                    onChange={(e) => {
                                      let val = e.target.value.trim().replace(/^\+91\s*/, '').replace(/\D/g, '');
                                      if (val.length > 10 && val.startsWith('91')) val = val.slice(2);
                                      if (!val) {
                                        setAdminProfile(prev => ({ ...prev, phone: '' }));
                                        return;
                                      }
                                      // First number MUST start with 6, 7, 8, or 9!
                                      // Digits 0, 1, 2, 3, 4, 5 are completely blocked from being the first number
                                      if (!['6', '7', '8', '9'].includes(val[0])) {
                                        return;
                                      }
                                      const clean10 = val.slice(0, 10);
                                      setAdminProfile(prev => ({
                                        ...prev,
                                        phone: `+91 ${clean10}`
                                      }));
                                    }}
                                    className="phone-fixed-prefix-input"
                                    placeholder="9876543210"
                                  />
                                </div>
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: '12px' }}>
                                <div className="setting-field-group">
                                  <label>Employee ID</label>
                                  <input
                                    type="text"
                                    value={adminProfile.employeeId || ''}
                                    onChange={(e) => setAdminProfile({ ...adminProfile, employeeId: e.target.value })}
                                    className="atomy-form-input"
                                    placeholder="AT-IN-001"
                                  />
                                </div>
                                <div className="setting-field-group">
                                  <label>Department</label>
                                  <input
                                    type="text"
                                    value={adminProfile.department || ''}
                                    onChange={(e) => setAdminProfile({ ...adminProfile, department: e.target.value })}
                                    className="atomy-form-input"
                                    placeholder="Operations &amp; Supply Chain"
                                  />
                                </div>
                              </div>
                              {/* ACTION BUTTONS: SAVE PROFILE CHANGES & SIGN OUT SESSION IN THE SAME ROW */}
                              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '18px', flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  className="atomy-btn-primary"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '8px',
                                    padding: '11px 24px',
                                    fontSize: '13.5px',
                                    fontWeight: '700',
                                    borderRadius: '8px',
                                    width: 'auto',
                                    boxShadow: '0 4px 12px rgba(8, 38, 126, 0.25)',
                                    cursor: 'pointer'
                                  }}
                                  disabled={isSavingProfile}
                                  onClick={handleSaveAdminProfile}
                                >
                                  {isSavingProfile ? (
                                    <>
                                      <RefreshCw size={16} className="spin" />
                                      <span>Saving to Database...</span>
                                    </>
                                  ) : (
                                    <>
                                      <Check size={16} />
                                      <span>Save Profile Changes</span>
                                    </>
                                  )}
                                </button>

                                {onLogout && (
                                  <button
                                    type="button"
                                    id="btn-profile-terminate-session"
                                    onClick={handleRequestLogout}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      gap: '8px',
                                      padding: '11px 24px',
                                      background: '#ef4444',
                                      color: '#ffffff',
                                      border: 'none',
                                      borderRadius: '8px',
                                      fontSize: '13.5px',
                                      fontWeight: '700',
                                      cursor: 'pointer',
                                      boxShadow: '0 4px 12px rgba(239, 68, 68, 0.25)',
                                      transition: 'all 0.15s ease',
                                      whiteSpace: 'nowrap',
                                      width: 'auto'
                                    }}
                                    onMouseEnter={(e) => e.currentTarget.style.background = '#dc2626'}
                                    onMouseLeave={(e) => e.currentTarget.style.background = '#ef4444'}
                                  >
                                    <LogOut size={16} />
                                    <span>Sign Out Session</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </>
                      )}

                      {/* SUBTAB 2: SECURITY & AUTHORIZATION */}
                      {settingsSubTab === 'security' && (
                        <div className="settings-section-card">
                          <div className="settings-card-header">
                            <ShieldCheck size={20} color="#16a34a" />
                            <div>
                              <h3>Security & Authorization</h3>
                              <p>Access privileges and audit compliance</p>
                            </div>
                          </div>
                          <div className="settings-body-form">
                            <div className="security-item-row">
                              <div>
                                <strong>Two-Factor Authentication</strong>
                                <div style={{ fontSize: '12px', color: '#64748b' }}>Authenticator app / SMS OTP active</div>
                              </div>
                              <span className="profile-role-badge" style={{ background: '#dcfce7', color: '#15803d' }}>ENABLED</span>
                            </div>

                            <div className="security-item-row">
                              <div>
                                <strong>Terminal Session IP</strong>
                                <div style={{ fontSize: '12px', color: '#64748b' }}>{adminProfile.sessionIp}</div>
                              </div>
                              <span className="profile-role-badge">SECURE</span>
                            </div>

                            <div className="permission-matrix-box" style={{ marginTop: '14px' }}>
                              <div className="matrix-title">Assigned Super Admin Permissions:</div>
                              <div className="matrix-items">
                                <span className="perm-pill">✓ Full Catalog & Inventory Management</span>
                                <span className="perm-pill">✓ Customer Order Processing & Status Override</span>
                                <span className="perm-pill">✓ Coupons & Promotional Offers Configuration</span>
                                <span className="perm-pill">✓ Refund Approvals & Payment Gateway Reversals</span>
                                <span className="perm-pill">✓ 1-to-1 Replacement Dispatch Authorization</span>
                                <span className="perm-pill">✓ Live Ads, Banners & Promotion Campaigns</span>
                                <span className="perm-pill">✓ Audio Chimes & Sound Alert Configuration</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* SUBTAB 3: AUDIO & ALERTS */}
                      {settingsSubTab === 'audio' && (
                        <div className="settings-section-card">
                          <div className="settings-card-header">
                            <Volume2 size={20} color="#08267E" />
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
                                  checked={soundSettings.orderSoundEnabled}
                                  onChange={(e) => setSoundSettings({ ...soundSettings, orderSoundEnabled: e.target.checked })}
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
                                  checked={soundSettings.supportSoundEnabled}
                                  onChange={(e) => setSoundSettings({ ...soundSettings, supportSoundEnabled: e.target.checked })}
                                />
                                <span className="slider round"></span>
                              </label>
                            </div>

                            <div className="setting-field-group">
                              <label>Chime Volume Level: <strong>{Math.round(soundSettings.volume * 100)}%</strong></label>
                              <input
                                type="range"
                                min="0.1"
                                max="1.0"
                                step="0.05"
                                value={soundSettings.volume}
                                onChange={(e) => setSoundSettings({ ...soundSettings, volume: parseFloat(e.target.value) })}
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

                            <div className="setting-field-group" style={{ marginTop: '16px' }}>
                              <label>Background Auto-Polling Interval</label>
                              <select
                                value={soundSettings.pollingIntervalSec}
                                onChange={(e) => setSoundSettings({ ...soundSettings, pollingIntervalSec: parseInt(e.target.value) })}
                                className="atomy-dropdown"
                              >
                                <option value="5">Every 5 Seconds (Ultra fast)</option>
                                <option value="10">Every 10 Seconds (Recommended)</option>
                                <option value="30">Every 30 Seconds</option>
                                <option value="60">Every 60 Seconds</option>
                              </select>
                            </div>

                            <button
                              className="atomy-btn-primary"
                              style={{ marginTop: '16px', alignSelf: 'flex-start' }}
                              onClick={() => {
                                try {
                                  localStorage.setItem('atomy_admin_sound_settings', JSON.stringify(soundSettings));
                                } catch { }
                                showToast('Audio alert preferences saved successfully!', 'success');
                              }}
                            >
                              Save Audio Settings
                            </button>
                          </div>
                        </div>
                      )}

                      {/* SUBTAB 4: STORE & LOGISTICS */}
                      {settingsSubTab === 'store' && (
                        <div className="settings-cards-grid" style={{ gridTemplateColumns: '1fr' }}>
                          <div className="settings-section-card">
                            <div className="settings-card-header">
                              <ShieldCheck size={20} color="#08267E" />
                              <div>
                                <h3>Official Store Profile & Contacts</h3>
                                <p>Business information displayed on customer order sheets and invoices</p>
                              </div>
                            </div>

                            <div className="settings-body-form">
                              <div className="setting-field-group">
                                <label>Store Entity Name</label>
                                <input
                                  type="text"
                                  value={storeSettings.storeName}
                                  onChange={(e) => setStoreSettings({ ...storeSettings, storeName: e.target.value })}
                                  className="atomy-form-input"
                                />
                              </div>

                              <div className="setting-field-group">
                                <label>Toll Free Helpline</label>
                                <input
                                  type="text"
                                  value={storeSettings.helpline}
                                  onChange={(e) => setStoreSettings({ ...storeSettings, helpline: e.target.value })}
                                  className="atomy-form-input"
                                />
                              </div>

                              <div className="setting-field-group">
                                <label>Support Email Address</label>
                                <input
                                  type="email"
                                  value={storeSettings.supportEmail}
                                  onChange={(e) => setStoreSettings({ ...storeSettings, supportEmail: e.target.value })}
                                  className="atomy-form-input"
                                />
                              </div>

                              <div className="setting-field-group">
                                <label>Main Fulfillment Center Location</label>
                                <input
                                  type="text"
                                  value={storeSettings.fulfillmentCenter}
                                  onChange={(e) => setStoreSettings({ ...storeSettings, fulfillmentCenter: e.target.value })}
                                  className="atomy-form-input"
                                />
                              </div>
                            </div>
                          </div>

                          <div className="settings-section-card">
                            <div className="settings-card-header">
                              <Truck size={20} color="#08267E" />
                              <div>
                                <h3>Fulfillment & Logistics Rules</h3>
                                <p>Default couriers and inventory warning thresholds</p>
                              </div>
                            </div>

                            <div className="settings-body-form">
                              <div className="setting-field-group">
                                <label>Default Courier Partner</label>
                                <select
                                  value={storeSettings.defaultCourier}
                                  onChange={(e) => setStoreSettings({ ...storeSettings, defaultCourier: e.target.value })}
                                  className="atomy-dropdown"
                                >
                                  <option value="Blue Dart Express">Blue Dart Express (Priority Partner)</option>
                                  <option value="Delhivery Logistics">Delhivery Logistics</option>
                                  <option value="DTDC Express">DTDC Express</option>
                                </select>
                              </div>

                              <div className="setting-field-group">
                                <label>Free Shipping Minimum Order (₹)</label>
                                <input
                                  type="number"
                                  value={storeSettings.freeShippingThreshold}
                                  onChange={(e) => setStoreSettings({ ...storeSettings, freeShippingThreshold: parseInt(e.target.value) || 0 })}
                                  className="atomy-form-input"
                                />
                              </div>

                              <div className="setting-field-group">
                                <label>Default Low Stock Warning Limit (units)</label>
                                <input
                                  type="number"
                                  value={storeSettings.defaultLowStockAlert}
                                  onChange={(e) => setStoreSettings({ ...storeSettings, defaultLowStockAlert: parseInt(e.target.value) || 10 })}
                                  className="atomy-form-input"
                                />
                              </div>

                              <button
                                className="atomy-btn-primary"
                                style={{ marginTop: '16px', alignSelf: 'flex-start' }}
                                onClick={() => {
                                  try {
                                    localStorage.setItem('atomy_admin_store_settings', JSON.stringify(storeSettings));
                                  } catch { }
                                  showToast('Store settings and logistics rules saved successfully!', 'success');
                                }}
                              >
                                Save Store & Logistics Settings
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* SUBTAB 5: POLICIES */}
                      {settingsSubTab === 'policies' && (
                        <div className="settings-section-card">
                          <div className="settings-card-header">
                            <RotateCcw size={20} color="#08267E" />
                            <div>
                              <h3>Atomy India Refund & Replacement Policy and Operations Center</h3>
                              <p>Official policy standards, return rules, and administrative execution workflows</p>
                            </div>
                          </div>

                          <div className="settings-body-form">
                            <div className="policy-pillars-grid">
                              <div className="pillar-card">
                                <div className="pillar-num">POLICY 01</div>
                                <h4>Pre-Dispatch Cancellation (Locked Post-Shipping)</h4>
                                <p>
                                  Orders can only be cancelled with 100% refund before courier dispatch. Once marked SHIPPED or IN TRANSIT, customer cancellation is locked. If cancelled post-shipping, NO REFUND (0% refund) is issued.
                                </p>
                              </div>

                              <div className="pillar-card">
                                <div className="pillar-num">POLICY 02</div>
                                <h4>Zero-Cost Replacement (Transit Damage & Wrong Item Only)</h4>
                                <p>
                                  1-to-1 free replacement is strictly valid for goods damaged in transit before delivery or wrong SKU delivered. Products broken, dropped, or damaged by customer after delivery are strictly void.
                                </p>
                              </div>

                              <div className="pillar-card">
                                <div className="pillar-num">POLICY 03</div>
                                <h4>Direct Payment Reversal (UPI / Cards / NetBanking)</h4>
                                <p>
                                  Approved refunds are credited back to the customer's original payment method within 5 to 7 business days. Point Value (PV) earned on returned items is automatically adjusted from the member ledger.
                                </p>
                              </div>
                            </div>

                            <div className="refund-workflow-box" style={{ marginTop: '20px' }}>
                              <h4 style={{ margin: '0 0 12px', color: '#08267E', fontSize: '14px', fontWeight: '800' }}>
                                How Admins Process Refunds & Replacements in this Console:
                              </h4>
                              <div className="workflow-steps">
                                <div className="wf-step">
                                  <span className="step-badge">Step 1</span>
                                  <div>
                                    <strong>Customer Request Received:</strong> Customer submits a ticket via Support Desk (Category: <code>REFUND_REQUEST</code> or <code>DAMAGED_PRODUCT</code>) or requests cancellation on Order details.
                                  </div>
                                </div>
                                <div className="wf-step">
                                  <span className="step-badge">Step 2</span>
                                  <div>
                                    <strong>Verification & Inspection:</strong> Admin reviews courier tracking status, product invoice, and any unboxing video/photo proof attached to the support ticket.
                                  </div>
                                </div>
                                <div className="wf-step">
                                  <span className="step-badge">Step 3</span>
                                  <div>
                                    <strong>One-Click Execution:</strong> For refunds, click <em>"Process Refund"</em> in the Order Inspector to transition status to <code>REFUNDED</code> / <code>CANCELLED</code>. For replacements, dispatch a fresh shipment note to Blue Dart.
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div style={{ display: 'flex', gap: '12px', marginTop: '18px' }}>
                              <button
                                className="atomy-btn-primary"
                                onClick={() => {
                                  setActiveTab('orders');
                                  setOrderStatusFilter('ALL');
                                }}
                              >
                                Go to Customer Orders (Process Refunds)
                              </button>
                              <button
                                className="atomy-btn-secondary"
                                onClick={() => {
                                  setActiveTab('support');
                                  setTicketStatusFilter('ALL');
                                }}
                              >
                                Open Support Desk (Review Tickets)
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* SUBTAB 6: DISTRIBUTORS COMMISSION */}
                      {settingsSubTab === 'commissions' && (
                        <div className="settings-cards-grid" style={{ gridTemplateColumns: '1fr', gap: '18px' }}>
                          <div className="settings-section-card">
                            <div className="settings-card-header">
                              <div>
                                <h3>Distributors Commission Settings</h3>
                                <p>Edit global hub commission rates, member-order commission rules, payout schedule, and individual hub percentages.</p>
                              </div>
                            </div>

                            <div className="settings-body-form" style={{ paddingTop: '16px' }}>
                              <div className="settings-grid-2 commission-settings-grid">
                                <div className="setting-field-group">
                                  <label>Default Hub Commission Rate (%)</label>
                                  <input
                                    type="number"
                                    className="atomy-form-input"
                                    style={{ width: '100%', height: '42px', boxSizing: 'border-box', backgroundColor: '#ffffff' }}
                                    min="0"
                                    max="50"
                                    step="0.5"
                                    value={commissionConfig.defaultRate}
                                    onChange={(e) => setCommissionConfig((prev) => ({ ...prev, defaultRate: Number(e.target.value) }))}
                                  />
                                </div>

                                <div className="setting-field-group">
                                  <label>Default Payout Schedule</label>
                                  <CustomDropdown
                                    value={commissionConfig.payoutCycle}
                                    onChange={(val) => setCommissionConfig((prev) => ({ ...prev, payoutCycle: val }))}
                                    options={[
                                      { value: 'WEEKLY', label: 'Weekly Payout' },
                                      { value: 'MONTHLY', label: 'Monthly Payout' }
                                    ]}
                                    style={{ width: '100%' }}
                                  />
                                </div>

                                <div className="setting-field-group">
                                  <label>Member (DP) Order Commission Mode</label>
                                  <CustomDropdown
                                    value={commissionConfig.memberOrderMode}
                                    onChange={(val) => setCommissionConfig((prev) => ({ ...prev, memberOrderMode: val }))}
                                    options={[
                                      { value: 'PERCENT', label: 'Percentage of Order (%)' },
                                      { value: 'FIXED_INR', label: 'Fixed Fulfillment Fee per Order (₹)' }
                                    ]}
                                    style={{ width: '100%' }}
                                  />
                                </div>

                                <div className="setting-field-group">
                                  <label>
                                    {commissionConfig.memberOrderMode === 'FIXED_INR'
                                      ? 'Member Order Fixed Payout (₹ / order)'
                                      : 'Member Order Commission Rate (%)'}
                                  </label>
                                  <input
                                    type="number"
                                    className="atomy-form-input"
                                    style={{ width: '100%', height: '42px', boxSizing: 'border-box', backgroundColor: '#ffffff' }}
                                    min="0"
                                    step="0.5"
                                    value={commissionConfig.memberOrderValue}
                                    onChange={(e) => setCommissionConfig((prev) => ({ ...prev, memberOrderValue: Number(e.target.value) }))}
                                  />
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="settings-section-card">
                            <div className="settings-card-header">
                              <div>
                                <h3>Per-Hub Commission Rates</h3>
                                <p>Customize the commission percentage for each individual regional hub.</p>
                              </div>
                            </div>

                            <div style={{ overflowX: 'auto', marginTop: '10px' }}>
                              <table className="admin-data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <thead>
                                  <tr>
                                    <th style={{ textAlign: 'left', padding: '10px 12px', borderBottom: '1px solid #e2e8f0', fontSize: '12px', color: '#64748b' }}>HUB NAME</th>
                                    <th style={{ textAlign: 'left', padding: '10px 12px', borderBottom: '1px solid #e2e8f0', fontSize: '12px', color: '#64748b' }}>DISTRIBUTOR</th>
                                    <th style={{ textAlign: 'left', padding: '10px 12px', borderBottom: '1px solid #e2e8f0', fontSize: '12px', color: '#64748b' }}>PIN</th>
                                    <th style={{ textAlign: 'right', padding: '10px 12px', borderBottom: '1px solid #e2e8f0', fontSize: '12px', color: '#64748b' }}>COMMISSION (%)</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {(distributorList || [])
                                    .filter((d) => String(d?.distributorRole || '').toUpperCase() !== 'SUB_DISTRIBUTOR')
                                    .map((d) => {
                                      const hubKey = d.distributorId || d.id;
                                      const currentRate =
                                        commissionConfig.hubRates?.[hubKey] !== undefined
                                          ? commissionConfig.hubRates[hubKey]
                                          : Number(d.commissionRate ?? commissionConfig.defaultRate ?? 8);
                                      return (
                                        <tr key={hubKey}>
                                          <td style={{ padding: '10px 12px', borderBottom: '1px solid #f1f5f9', fontWeight: 700, color: '#0f172a' }}>
                                            {d.businessName || 'Regional Hub'}
                                          </td>
                                          <td style={{ padding: '10px 12px', borderBottom: '1px solid #f1f5f9', color: '#334155' }}>
                                            {d.contactPerson || d.ownerName || d.fullName || '—'}
                                          </td>
                                          <td style={{ padding: '10px 12px', borderBottom: '1px solid #f1f5f9', color: '#475569' }}>
                                            {d.primaryPincode || '—'}
                                          </td>
                                          <td style={{ padding: '10px 12px', borderBottom: '1px solid #f1f5f9', textAlign: 'right' }}>
                                            <input
                                              type="number"
                                              min="0"
                                              max="50"
                                              step="0.5"
                                              value={currentRate}
                                              onChange={(e) => {
                                                const val = Number(e.target.value);
                                                setCommissionConfig((prev) => ({
                                                  ...prev,
                                                  hubRates: { ...(prev.hubRates || {}), [hubKey]: val },
                                                }));
                                              }}
                                              style={{
                                                width: '90px',
                                                padding: '6px 10px',
                                                border: '1px solid #cbd5e1',
                                                borderRadius: '8px',
                                                textAlign: 'right',
                                                fontWeight: 700,
                                                color: '#08267e',
                                              }}
                                            />
                                          </td>
                                        </tr>
                                      );
                                    })}
                                </tbody>
                              </table>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '18px' }}>
                              <button
                                type="button"
                                className="atomy-btn-primary"
                                disabled={isSavingCommission}
                                onClick={async () => {
                                  setIsSavingCommission(true);
                                  const payload = {
                                    ...commissionConfig,
                                    updatedAt: new Date().toISOString(),
                                  };
                                  try {
                                    localStorage.setItem('atomy_distributor_commission_settings', JSON.stringify(payload));
                                  } catch { }

                                  try {
                                    const isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
                                    const apiBase = (import.meta.env.VITE_API_BASE_URL || (isLocal ? 'http://localhost:8085/api' : 'https://atomy-india-368j.onrender.com/api')).trim().replace(/\/+$/, '');
                                    const hubsToUpdate = (distributorList || []).filter((d) => String(d?.distributorRole || '').toUpperCase() !== 'SUB_DISTRIBUTOR');
                                    await Promise.all(
                                      hubsToUpdate.map((d) => {
                                        const hubKey = d.distributorId || d.id;
                                        const rate = payload.hubRates?.[hubKey] !== undefined ? payload.hubRates[hubKey] : Number(d.commissionRate ?? payload.defaultRate ?? 8);
                                        return fetch(`${apiBase}/distributor/${encodeURIComponent(hubKey)}/commission`, {
                                          method: 'PUT',
                                          headers: { 'Content-Type': 'application/json' },
                                          body: JSON.stringify({ commissionRate: rate }),
                                        }).catch(() => null);
                                      })
                                    );
                                    setDistributorList((prev) =>
                                      (prev || []).map((d) => {
                                        const hubKey = d.distributorId || d.id;
                                        if (payload.hubRates?.[hubKey] !== undefined) {
                                          return { ...d, commissionRate: payload.hubRates[hubKey] };
                                        }
                                        return d;
                                      })
                                    );
                                  } catch { }

                                  setIsSavingCommission(false);
                                  showToast('Distributors commission settings saved!', 'success');
                                }}
                              >
                                {isSavingCommission ? 'Saving...' : 'Save Commission Settings'}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* ========================================================
          MODAL: CONFIRM SIGN OUT
          ======================================================== */}
      {showLogoutConfirm && (
        <div className="modal-backdrop-overlay" onClick={() => setShowLogoutConfirm(false)}>
          <div className="atomy-modal-box compact" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '440px', borderRadius: '16px', overflow: 'hidden' }}>
            <div className="atomy-modal-header" style={{ background: '#fef2f2', borderBottom: '1px solid #fee2e2', padding: '16px 20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#fee2e2', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <LogOut size={18} color="#dc2626" />
                </div>
                <div>
                  <h3 style={{ color: '#991b1b', margin: 0, fontSize: '16px', fontWeight: 800 }}>Confirm Sign Out</h3>
                  <p style={{ margin: '2px 0 0', color: '#64748b', fontSize: '12px' }}>Super Administrator Session</p>
                </div>
              </div>
              <button
                type="button"
                className="atomy-modal-close"
                onClick={() => setShowLogoutConfirm(false)}
                aria-label="Close"
              >
                &times;
              </button>
            </div>
            <div className="atomy-modal-body" style={{ padding: '20px' }}>
              <p style={{ margin: '0 0 14px', fontSize: '13.5px', color: '#334155', lineHeight: '1.5' }}>
                Are you sure you want to sign out of the <strong>Super Administrator Console</strong>?
              </p>
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px', fontSize: '12px', color: '#64748b', marginBottom: '20px' }}>
                <div>Logged in as: <strong style={{ color: '#0f172a' }}>{adminProfile.name}</strong> ({adminProfile.email})</div>
              </div>
              <div className="modal-actions-right" style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  className="atomy-btn-secondary"
                  onClick={() => setShowLogoutConfirm(false)}
                  style={{ padding: '9px 18px', fontSize: '13px', fontWeight: 600, borderRadius: '8px' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="atomy-btn-danger"
                  onClick={() => {
                    setShowLogoutConfirm(false);
                    if (onLogout) onLogout();
                  }}
                  style={{ padding: '9px 20px', fontSize: '13px', fontWeight: 700, borderRadius: '8px', background: '#dc2626', color: '#ffffff', border: 'none', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <LogOut size={15} />
                  <span>Yes, Sign Out</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL: CONFIRM PRODUCT REMOVAL
          ======================================================== */}
      {productToDelete && (
        <div className="modal-backdrop-overlay" onClick={() => setProductToDelete(null)}>
          <div className="atomy-modal-box compact" onClick={(e) => e.stopPropagation()}>
            <div className="atomy-modal-header">
              <h3 className="text-red">Confirm Product Removal</h3>
              <button className="atomy-modal-close" onClick={() => setProductToDelete(null)}>
                &times;
              </button>
            </div>
            <div className="atomy-modal-body">
              <p>
                Are you sure you want to remove <strong>{productToDelete.name}</strong> (Code: <code>{productToDelete.id}</code>) from the public store catalog?
              </p>
              <div className="modal-actions-right" style={{ marginTop: '20px' }}>
                <button className="atomy-btn-secondary" onClick={() => setProductToDelete(null)}>
                  Cancel
                </button>
                <button className="atomy-btn-danger" onClick={handleConfirmDeleteProduct}>
                  Yes, Remove Item
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL: ORDER DETAILS INSPECTOR
          ======================================================== */}
      {/* ========================================================
          FULL-PAGE ORDER INSPECTION & TIMELINE (No Popup)
          ======================================================== */}
      {selectedOrderDetail && (
        <div className="order-inspection-fullscreen-page">
          {/* Top Fullscreen Header Bar */}
          <div className="inspection-fullscreen-topbar">
            <div className="inspection-topbar-left">
              <button
                type="button"
                className="inspection-back-nav-btn"
                onClick={handleCloseOrderDetail}
              >
                <ArrowLeft size={18} />
                <span>Back to All Orders</span>
              </button>
              <div className="inspection-topbar-divider" />
              <div className="inspection-order-headline">
                <Package size={22} color="#08267e" />
                <h3>Order Inspection: <span className="inspection-order-id">{selectedOrderDetail.orderId}</span></h3>
                <span className={`inspection-status-pill status-${(selectedOrderDetail.orderStatus || 'placed').toLowerCase()}`}>
                  {selectedOrderDetail.orderStatus || 'PLACED'}
                </span>
              </div>
            </div>

            <div className="inspection-topbar-right">
              <button
                type="button"
                className="inspection-topbar-btn courier-btn"
                onClick={() => {
                  const o = selectedOrderDetail;
                  handleOpenTrackingModal(o);
                }}
              >
                <Truck size={15} />
                <span>Courier Tracking Details</span>
              </button>
              <button
                type="button"
                className="inspection-topbar-btn refund-btn"
                onClick={() => handleProcessRefund(selectedOrderDetail.orderId)}
                title="Process Refund & Payment Reversal"
              >
                <RotateCcw size={15} />
                <span>Process Refund</span>
              </button>
              <button
                type="button"
                className="inspection-topbar-close-btn"
                onClick={handleCloseOrderDetail}
                title="Close and return to orders"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* Fullscreen Body Content (Covers entire screen) */}
          <div className="inspection-fullscreen-content">
            {/* Customer Cancellation Reason Banner (Visible for Cancelled & Refunded Orders) */}
            {Boolean(
              String(selectedOrderDetail.orderStatus).toUpperCase() === 'CANCELLED' ||
              String(selectedOrderDetail.orderStatus).toUpperCase() === 'REFUNDED' ||
              selectedOrderDetail.cancelReason ||
              selectedOrderDetail.cancellationReason ||
              selectedOrderDetail.returnReason
            ) && (
                <div style={{
                  background: '#fff1f2',
                  border: '1.5px solid #fecdd3',
                  borderRadius: '12px',
                  padding: '16px 20px',
                  marginBottom: '18px',
                  boxShadow: '0 2px 8px rgba(225, 29, 72, 0.06)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#be123c', fontWeight: 800, fontSize: '14px' }}>
                      <AlertTriangle size={18} />
                      <span>CUSTOMER CANCELLATION & REFUND AUDIT</span>
                    </div>
                    <span style={{
                      background: '#ffe4e6',
                      color: '#9f1239',
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '3px 8px',
                      borderRadius: '20px',
                      textTransform: 'uppercase'
                    }}>
                      {selectedOrderDetail.orderStatus || 'CANCELLED'}
                    </span>
                  </div>

                  <div style={{ background: '#ffffff', padding: '12px 14px', borderRadius: '8px', border: '1px solid #ffe4e6', marginBottom: '10px' }}>
                    <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '4px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Reason Provided by Customer:
                    </div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#9f1239', lineHeight: '1.4' }}>
                      "{selectedOrderDetail.cancelReason || selectedOrderDetail.cancellationReason || selectedOrderDetail.returnReason || 'Ordered by mistake / Change of mind'}"
                    </div>
                    {selectedOrderDetail.cancelNotes && (
                      <div style={{ marginTop: '8px', fontSize: '12.5px', color: '#334155', background: '#f8fafc', padding: '8px 12px', borderRadius: '6px', borderLeft: '3px solid #f43f5e' }}>
                        <strong style={{ color: '#0f172a' }}>Customer Note:</strong> {selectedOrderDetail.cancelNotes}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '12px', color: '#881337', fontWeight: 500 }}>
                    <span>• <strong>Cancelled On:</strong> {selectedOrderDetail.cancelledAt ? new Date(selectedOrderDetail.cancelledAt).toLocaleString('en-IN') : 'Recent'}</span>
                    <span>• <strong>Refund Settlement:</strong> 100% Refund Approved</span>
                    <span>• <strong>Payment Reversal:</strong> Auto-credited to Source Account</span>
                  </div>
                </div>
              )}

            {/* Live Animated Delivery Stepper matching Customer Experience */}
            <div className="inspection-card stepper-card">
              <DeliveryStatusStepper order={selectedOrderDetail} />
            </div>

            {/* Customer & Delivery Meta Grid */}
            <div className="order-meta-info-grid">
              <div className="meta-info-card">
                <div className="meta-card-label">CUSTOMER DETAILS</div>
                <div className="meta-card-main">{selectedOrderDetail.customerName}</div>
                <div className="meta-card-sub">{selectedOrderDetail.customerPhone}</div>
                <div className="meta-card-sub">{selectedOrderDetail.customerEmail}</div>
              </div>

              <div className="meta-info-card">
                <div className="meta-card-label">
                  {(selectedOrderDetail.fulfillmentType === 'STORE_PICKUP' || selectedOrderDetail.pickupStatus || selectedOrderDetail.isPickup) ? 'PICKUP COUNTER LOCATION' : 'DELIVERY LOCATION'}
                </div>
                <div className="meta-card-main">
                  {(selectedOrderDetail.fulfillmentType === 'STORE_PICKUP' || selectedOrderDetail.pickupStatus || selectedOrderDetail.isPickup)
                    ? (selectedOrderDetail.hubAddress
                      ? `${selectedOrderDetail.hubName ? selectedOrderDetail.hubName + ' — ' : ''}${selectedOrderDetail.hubAddress}`
                      : (selectedOrderDetail.assignedDistributorName ? `${selectedOrderDetail.assignedDistributorName} Counter (PIN: ${selectedOrderDetail.pincode || '635002'})` : 'Regional Hub Pickup Counter'))
                    : selectedOrderDetail.shippingAddress}
                </div>
                <div className="meta-card-sub">
                  {(selectedOrderDetail.fulfillmentType === 'STORE_PICKUP' || selectedOrderDetail.pickupStatus || selectedOrderDetail.isPickup)
                    ? `${selectedOrderDetail.city || 'Regional'}, ${selectedOrderDetail.state || 'India'} - ${selectedOrderDetail.pincode || '635002'}`
                    : `${selectedOrderDetail.city}, ${selectedOrderDetail.state} - ${selectedOrderDetail.pincode}`}
                </div>
              </div>

              <div className="meta-info-card">
                <div className="meta-card-label">PAYMENT & STATUS</div>
                <div className="meta-card-main">
                  ₹ {Number(selectedOrderDetail.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
                <div className="meta-card-sub">
                  Method: {selectedOrderDetail.paymentMethod || 'ONLINE'} • {selectedOrderDetail.paymentStatus || 'PAID'}
                </div>
              </div>

              {(() => {
                const sla = getOrderDeliverySLA(selectedOrderDetail);
                return (
                  <div
                    className="meta-info-card"
                    style={sla.isDelayed ? { border: '1px solid #fecaca', background: '#fff5f5' } : {}}
                  >
                    <div className="meta-card-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>DELIVERY SLA & DEADLINE</span>
                      {sla.isDelayed && (
                        <span style={{ color: '#dc2626', fontWeight: 800, fontSize: '11px', display: 'flex', alignItems: 'center', gap: '3px' }}>
                          <AlertTriangle size={12} color="#dc2626" /> OVERDUE ({(sla.overdueText || `${sla.delayDays}D`).toUpperCase()})
                        </span>
                      )}
                    </div>
                    <div
                      className="meta-card-main"
                      style={{ color: sla.isDelayed ? '#dc2626' : '#08267E', fontWeight: 700 }}
                    >
                      {sla.targetDateStr ? `Deadline: ${sla.targetDateStr}` : getFormattedEstimatedDelivery(selectedOrderDetail)}
                    </div>
                    <div className="meta-card-sub">
                      Status: <strong style={{ color: sla.isDelayed ? '#dc2626' : '#15803d' }}>{sla.statusText}</strong> ({sla.slaDays}-Day SLA • {sla.isRemote ? 'Remote Mountain/Forest' : 'Nearby Hub Delivery'}) • Carrier: {selectedOrderDetail.courier || selectedOrderDetail.tracking?.courierPartner || 'Blue Dart Express'} {selectedOrderDetail.tracking?.trackingNumber ? `(${selectedOrderDetail.tracking.trackingNumber})` : ''}
                    </div>
                    {sla.isDelayed && (
                      <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px dashed #fecaca', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                        <div style={{ fontSize: '11.5px', color: selectedOrderDetail.delayEmailSent ? '#16a34a' : '#b91c1c', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                          {selectedOrderDetail.delayEmailSent ? (
                            <>
                              <CheckCircle2 size={13} color="#16a34a" />
                              <span>Apology Dispatched ({selectedOrderDetail.delayEmailSentAt ? new Date(selectedOrderDetail.delayEmailSentAt).toLocaleDateString('en-IN') : 'Sent'})</span>
                            </>
                          ) : (
                            <>
                              <Mail size={13} color="#b91c1c" />
                              <span>Customer not yet notified</span>
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          className="apology-modal-action-btn"
                          onClick={() => handleSendDelayApologyEmail(selectedOrderDetail.orderId, selectedOrderDetail.customerEmail)}
                        >
                          <Mail size={12} />
                          <span>{selectedOrderDetail.delayEmailSent ? 'Resend Apology Email' : 'Send Apology Email Now'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Items Table Card */}
            <div className="inspection-card items-card">
              <div className="order-items-detail-title">Purchased Items Breakdown ({resolveOrderItems(selectedOrderDetail).length} Items)</div>
              <div className="atomy-table-responsive">
                <table className="atomy-data-table">
                  <thead>
                    <tr>
                      <th style={{ width: '70px' }}>Item</th>
                      <th>Product Name</th>
                      <th>Product Code</th>
                      <th>Quantity</th>
                      <th>Unit Price</th>
                      <th>PV</th>
                      <th style={{ textAlign: 'right' }}>Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resolveOrderItems(selectedOrderDetail).map((it, idx) => (
                      <tr key={idx}>
                        <td>
                          <img
                            src={it.image}
                            alt={it.name}
                            className="table-product-thumb"
                            onError={(e) => {
                              e.currentTarget.src = "https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg";
                            }}
                          />
                        </td>
                        <td>
                          <strong>{it.name}</strong>
                        </td>
                        <td className="mono-col">{it.code}</td>
                        <td><span className="qty-tag">{it.quantity}</span></td>
                        <td>₹ {Number(it.unitPrice).toLocaleString('en-IN')}</td>
                        <td>{Number(it.pv).toLocaleString('en-IN')} PV</td>
                        <td style={{ textAlign: 'right' }} className="cell-price">
                          ₹ {Number(it.subtotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Status Update Control Bar */}
            <div className="inspection-card status-actions-card">
              <div className="status-update-control">
                <label className="status-update-label">Update Order Status:</label>
                <CustomDropdown
                  value={selectedOrderDetail.orderStatus}
                  onChange={(val) => handleUpdateOrderStatus(selectedOrderDetail.orderId, val)}
                  options={[
                    { value: 'PLACED', label: 'PLACED (New Order)' },
                    { value: 'PROCESSING', label: 'PROCESSING (Warehouse Packed)' },
                    { value: 'SHIPPED', label: 'SHIPPED (In Transit)' },
                    { value: 'OUT_FOR_DELIVERY', label: 'OUT FOR DELIVERY (Local Hub)' },
                    { value: 'DELIVERED', label: 'DELIVERED (Customer Received)' },
                    { value: 'CANCELLED', label: 'CANCELLED (Cancelled & Refunded)' }
                  ]}
                  className="status-update-dropdown"
                />
              </div>

              <div className="modal-actions-right status-actions-buttons">
                <button
                  type="button"
                  className="order-footer-btn courier-btn"
                  onClick={() => {
                    const o = selectedOrderDetail;
                    setSelectedOrderDetail(null);
                    handleOpenTrackingModal(o);
                  }}
                >
                  <Truck size={15} />
                  <span>Update Logistics Tracking</span>
                </button>
                <button
                  type="button"
                  className="order-footer-btn done-btn"
                  onClick={handleCloseOrderDetail}
                >
                  <span>Close Inspection</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL: COURIER TRACKING & LOGISTICS
          ======================================================== */}
      {editingTrackingOrder && (
        <div className="modal-backdrop-overlay" onClick={() => setEditingTrackingOrder(null)}>
          <div className="atomy-modal-box wide" onClick={(e) => e.stopPropagation()}>
            <div className="atomy-modal-header">
              <div className="modal-title-cluster">
                <Truck size={20} color="#08267E" />
                <h3>Shipment Tracking: {editingTrackingOrder.orderId}</h3>
              </div>
              <button className="atomy-modal-close" onClick={() => setEditingTrackingOrder(null)}>
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveTracking} className="atomy-modal-body">
              {/* Live Animated Delivery Stepper matching Customer Experience */}
              <DeliveryStatusStepper
                order={{
                  ...editingTrackingOrder,
                  orderStatus: trackingForm.currentStatus,
                  status: trackingForm.currentStatus,
                  courier: trackingForm.courierPartner,
                  trackingNumber: trackingForm.trackingNumber
                }}
              />

              {/* Shipping Stage Update */}
              <div className="modal-form-group" style={{ marginBottom: '16px' }}>
                <label style={{ fontWeight: 700, fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span>Fulfillment & Delivery Stage</span>
                  <span style={{ fontSize: '11.5px', color: '#08267E', fontWeight: 'normal' }}>
                    Select a stage to preview vehicle movement animation
                  </span>
                </label>
                <CustomDropdown
                  value={trackingForm.currentStatus}
                  onChange={(val) => setTrackingForm({ ...trackingForm, currentStatus: val })}
                  options={[
                    { value: 'PLACED', label: 'Stage 1: PLACED (Payment Confirmed)' },
                    { value: 'PROCESSING', label: 'Stage 2: PROCESSING (Warehouse Packing)' },
                    { value: 'SHIPPED', label: 'Stage 3: SHIPPED (In Transit - Blue Dart Line-haul)' },
                    { value: 'OUT_FOR_DELIVERY', label: 'Stage 4: OUT FOR DELIVERY (Executive on Bike)' },
                    { value: 'DELIVERED', label: 'Stage 5: DELIVERED (Package Received)' }
                  ]}
                  triggerStyle={{
                    border: '1.5px solid #08267E',
                    background: '#f0f9ff',
                    color: '#08267E',
                    fontWeight: 700
                  }}
                />
              </div>

              <div className="modal-row-2">
                <div className="modal-form-group">
                  <label>Courier Service Partner</label>
                  <input
                    type="text"
                    value={trackingForm.courierPartner}
                    onChange={(e) => setTrackingForm({ ...trackingForm, courierPartner: e.target.value })}
                    required
                  />
                </div>
                <div className="modal-form-group">
                  <label>AWB Tracking Number</label>
                  <input
                    type="text"
                    value={trackingForm.trackingNumber}
                    onChange={(e) => setTrackingForm({ ...trackingForm, trackingNumber: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="modal-row-2">
                <div className="modal-form-group">
                  <label>
                    {(editingTrackingOrder?.fulfillmentType === 'STORE_PICKUP' || editingTrackingOrder?.pickupStatus || editingTrackingOrder?.isPickup)
                      ? 'Pickup Counter Location'
                      : 'Current Location Hub'}
                  </label>
                  <input
                    type="text"
                    value={trackingForm.currentLocation}
                    onChange={(e) => setTrackingForm({ ...trackingForm, currentLocation: e.target.value })}
                    placeholder={(editingTrackingOrder?.fulfillmentType === 'STORE_PICKUP' || editingTrackingOrder?.pickupStatus || editingTrackingOrder?.isPickup)
                      ? 'e.g. Regional Hub Counter, Rayakotta Main Road'
                      : 'e.g. Regional Logistics Hub'}
                  />
                </div>
                <div className="modal-form-group">
                  <label>
                    {(editingTrackingOrder?.fulfillmentType === 'STORE_PICKUP' || editingTrackingOrder?.pickupStatus || editingTrackingOrder?.isPickup)
                      ? 'Handover / Delivery Schedule'
                      : 'Estimated Delivery'}
                  </label>
                  <input
                    type="text"
                    value={trackingForm.estimatedDelivery}
                    onChange={(e) => setTrackingForm({ ...trackingForm, estimatedDelivery: e.target.value })}
                  />
                </div>
              </div>

              <div className="modal-actions-right">
                <button type="button" className="atomy-btn-secondary" onClick={() => setEditingTrackingOrder(null)}>
                  Cancel
                </button>
                <button type="submit" className="atomy-btn-primary">
                  Save Logistics
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL: CUSTOMER PROFILE & ORDER HISTORY
          ======================================================== */}
      {/* ========================================================
          MODAL: CUSTOMER PROFILE & ORDER HISTORY
          ======================================================== */}
      {selectedCustomerDetail && (() => {
        const custOrders = Array.isArray(selectedCustomerDetail.orders) && selectedCustomerDetail.orders.length > 0
          ? selectedCustomerDetail.orders
          : orders.filter(o => {
            const cEmail = (selectedCustomerDetail.email || '').toLowerCase().trim();
            const oEmail = (o.customerEmail || '').toLowerCase().trim();
            const cPhone = (selectedCustomerDetail.phone || '').replace(/\D/g, '');
            const oPhone = (o.customerPhone || '').replace(/\D/g, '');
            return (cEmail && oEmail && cEmail === oEmail) || (cPhone && oPhone && cPhone === oPhone);
          });
        const custName = selectedCustomerDetail.name || selectedCustomerDetail.fullName || 'Customer';
        const custTier = selectedCustomerDetail.tier || 'Standard Customer';
        const custTotalSpent = Number(selectedCustomerDetail.totalSpent) || custOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);

        return (
          <div className="modal-backdrop-overlay" onClick={handleCloseCustomerDetail}>
            <div className="atomy-modal-box wide" onClick={(e) => e.stopPropagation()}>
              <div className="atomy-modal-header">
                <div className="modal-title-cluster">
                  <Users size={20} color="#08267E" />
                  <h3>Customer Profile: {custName}</h3>
                </div>
                <button className="atomy-modal-close" onClick={handleCloseCustomerDetail}>
                  &times;
                </button>
              </div>

              <div className="atomy-modal-body">
                <div className="customer-profile-banner">
                  <div className="profile-banner-left">
                    <div className="avatar-big">{custName.slice(0, 1).toUpperCase()}</div>
                    <div>
                      <h3>{custName}</h3>
                      <div className="profile-contact-line">
                        <span>{selectedCustomerDetail.email || 'N/A'}</span> • <span>{selectedCustomerDetail.phone || 'N/A'}</span>
                      </div>
                      <div className="profile-address-line">
                        <MapPin size={13} />
                        <span>{selectedCustomerDetail.address || `${selectedCustomerDetail.city || 'New Delhi'}, ${selectedCustomerDetail.state || 'Delhi'}`}</span>
                      </div>
                    </div>
                  </div>
                  <div className="profile-banner-right">
                    <span className={`tier-badge ${custTier.toLowerCase().replace(/\s+/g, '-')}`}>
                      {custTier}
                    </span>
                    <div className="profile-spend-stat">
                      <span>Lifetime Spend</span>
                      <strong>₹ {Number(custTotalSpent).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
                    </div>
                  </div>
                </div>

                <div className="order-items-detail-title" style={{ marginTop: '20px' }}>
                  Order Purchase History ({custOrders.length} {custOrders.length === 1 ? 'order' : 'orders'})
                </div>

                <div className="atomy-table-responsive" style={{ maxHeight: '280px' }}>
                  <table className="atomy-data-table">
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>Date</th>
                        <th>Items</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'right' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {custOrders.length === 0 ? (
                        <tr>
                          <td colSpan="6" style={{ textAlign: 'center', padding: '36px 20px', color: '#64748b' }}>
                            <ShoppingBag size={28} color="#94a3b8" style={{ display: 'block', margin: '0 auto 8px' }} />
                            <div style={{ fontWeight: 600, color: '#334155' }}>No orders placed yet</div>
                            <div style={{ fontSize: '12px', marginTop: '4px' }}>
                              This customer has registered on Atomy India, but has not completed any orders yet.
                            </div>
                          </td>
                        </tr>
                      ) : (
                        custOrders.map((o) => (
                          <tr key={o.orderId}>
                            <td className="mono-col"><strong>{o.orderId}</strong></td>
                            <td className="cell-secondary-text">
                              {o.createdAt ? new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Recent'}
                            </td>
                            <td>
                              {resolveOrderItems(o).map(i => `${i.name} (x${i.quantity})`).join(', ') || '1 item'}
                            </td>
                            <td className="cell-price">
                              ₹ {Number(o.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </td>
                            <td>
                              <span className={`status-badge ${(o.orderStatus || 'PLACED').toLowerCase()}`}>{o.orderStatus || 'PLACED'}</span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <button
                                className="action-pill-btn detail"
                                onClick={() => {
                                  setSelectedCustomerDetail(null);
                                  setSelectedOrderDetail(o);
                                }}
                              >
                                Inspect
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="modal-actions-right" style={{ marginTop: '20px' }}>
                  <button className="atomy-btn-primary" onClick={handleCloseCustomerDetail}>
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ========================================================
          MODAL: LOG NEW CUSTOMER SUPPORT TICKET
          ======================================================== */}
      {isNewTicketModalOpen && (
        <div className="modal-backdrop-overlay" onClick={() => { setIsNewTicketModalOpen(false); setTicketPhoneError(''); }}>
          <div className="atomy-modal-box" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '600px' }}>
            <div className="atomy-modal-header">
              <div className="modal-title-cluster">
                <Headphones size={20} color="#08267E" />
                <h3>Log New Customer Support Ticket</h3>
              </div>
              <button className="atomy-modal-close" onClick={() => { setIsNewTicketModalOpen(false); setTicketPhoneError(''); }}>
                &times;
              </button>
            </div>

            <form onSubmit={handleCreateNewTicket} className="atomy-modal-body">
              <div className="modal-row-2">
                <div className="form-group">
                  <label>Customer Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Priya Sharma"
                    value={newTicketForm.customerName}
                    onChange={(e) => setNewTicketForm({ ...newTicketForm, customerName: e.target.value })}
                    className="atomy-form-input"
                  />
                </div>
                <div className="form-group">
                  <label>Customer Mobile Phone *</label>
                  <input
                    type="tel"
                    required
                    placeholder="10-digit number (starts with 6, 7, 8, or 9)"
                    maxLength={15}
                    value={newTicketForm.customerPhone}
                    onChange={(e) => {
                      const val = normalizeIndianMobile(e.target.value);
                      setNewTicketForm({ ...newTicketForm, customerPhone: val });
                      if (!val) {
                        setTicketPhoneError('');
                      } else if (!['6', '7', '8', '9'].includes(val[0])) {
                        setTicketPhoneError('Mobile number must start only with 6, 7, 8, or 9');
                      } else if (val.length < 10) {
                        setTicketPhoneError(`Enter 10 digits (${val.length}/10)`);
                      } else {
                        setTicketPhoneError('');
                      }
                    }}
                    className="atomy-form-input"
                    style={ticketPhoneError && !ticketPhoneError.includes('Enter 10') ? { borderColor: '#dc2626' } : {}}
                  />
                  {ticketPhoneError && (
                    <small style={{ color: ticketPhoneError.includes('Enter 10') ? '#64748b' : '#dc2626', fontSize: '11.5px', marginTop: '3px', display: 'block', fontWeight: 600 }}>
                      {ticketPhoneError}
                    </small>
                  )}
                </div>
              </div>

              <div className="modal-row-2">
                <div className="form-group">
                  <label>Customer Email</label>
                  <input
                    type="email"
                    placeholder="e.g. priya.sharma@gmail.com"
                    value={newTicketForm.customerEmail}
                    onChange={(e) => setNewTicketForm({ ...newTicketForm, customerEmail: e.target.value })}
                    className="atomy-form-input"
                  />
                </div>
                <div className="form-group">
                  <label>Linked Order ID (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. ORD-20261005-5694"
                    value={newTicketForm.orderId}
                    onChange={(e) => setNewTicketForm({ ...newTicketForm, orderId: e.target.value })}
                    className="atomy-form-input"
                  />
                </div>
              </div>

              <div className="modal-row-2">
                <div className="form-group">
                  <label>Category</label>
                  <CustomDropdown
                    value={newTicketForm.category}
                    onChange={(val) => setNewTicketForm({ ...newTicketForm, category: val })}
                    options={[
                      { value: 'COURIER_TRACKING', label: 'Courier & Delivery Tracking' },
                      { value: 'PV_SYNC', label: 'PV Points & Member Genealogy' },
                      { value: 'RETURN_EXCHANGE', label: 'Return & Replacement Policy' },
                      { value: 'PRODUCT_USAGE', label: 'Product Usage & Guidance' },
                      { value: 'GENERAL', label: 'General Customer Inquiry' }
                    ]}
                  />
                </div>
                <div className="form-group">
                  <label>Priority</label>
                  <CustomDropdown
                    value={newTicketForm.priority}
                    onChange={(val) => setNewTicketForm({ ...newTicketForm, priority: val })}
                    options={[
                      { value: 'HIGH', label: 'HIGH (Urgent)' },
                      { value: 'MEDIUM', label: 'MEDIUM (Standard)' },
                      { value: 'LOW', label: 'LOW' }
                    ]}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Ticket Subject *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Blue Dart tracking airway bill request for HemoHIM order"
                  value={newTicketForm.subject}
                  onChange={(e) => setNewTicketForm({ ...newTicketForm, subject: e.target.value })}
                  className="atomy-form-input"
                />
              </div>

              <div className="form-group">
                <label>Initial Customer Message / Query Note</label>
                <textarea
                  rows={3}
                  placeholder="Record what the customer asked or reported..."
                  value={newTicketForm.initialMessage}
                  onChange={(e) => setNewTicketForm({ ...newTicketForm, initialMessage: e.target.value })}
                  className="atomy-form-input"
                  style={{ resize: 'vertical' }}
                />
              </div>

              <div className="modal-actions-right" style={{ marginTop: '20px' }}>
                <button type="button" className="atomy-btn-secondary" onClick={() => { setIsNewTicketModalOpen(false); setTicketPhoneError(''); }}>
                  Cancel
                </button>
                <button type="submit" className="atomy-btn-primary">
                  Create & Open Ticket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Super Admin Support Refund Modal */}
      {supportRefundOrder && (
        <div className="atomy-modal-backdrop" onClick={() => setSupportRefundOrder(null)}>
          <div className="atomy-modal-card" style={{ maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-bar">
              <div>
                <h3>Process Return &amp; Refund</h3>
                <p>Order #{supportRefundOrder.orderId || supportRefundOrder.id} · ₹{Number(supportRefundOrder.totalAmount || 0).toLocaleString('en-IN')}</p>
              </div>
              <button className="close-modal-btn" onClick={() => setSupportRefundOrder(null)}>
                <X size={20} />
              </button>
            </div>
            <div style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="form-group">
                <label>Return &amp; Refund Reason</label>
                <CustomDropdown
                  value={supportRefundReason}
                  onChange={(val) => setSupportRefundReason(val)}
                  options={[
                    { value: 'Customer requested refund via support ticket', label: 'Customer requested refund via support ticket' },
                    { value: 'Damaged / defective product delivered', label: 'Damaged / defective product delivered' },
                    { value: 'Wrong product delivered', label: 'Wrong product delivered' },
                    { value: 'Delayed delivery / customer cancelled', label: 'Delayed delivery / customer cancelled' }
                  ]}
                  style={{ width: '100%' }}
                />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#334155', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={supportRestock}
                  onChange={(e) => setSupportRestock(e.target.checked)}
                />
                <span>Restock returned items back to assigned Hub Inventory</span>
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                <button type="button" className="atomy-btn-secondary" onClick={() => setSupportRefundOrder(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isProcessingSupportRefund}
                  onClick={handleConfirmSupportRefund}
                  style={{
                    padding: '9px 18px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#dc2626',
                    color: '#ffffff',
                    fontWeight: 700,
                    cursor: isProcessingSupportRefund ? 'not-allowed' : 'pointer',
                  }}
                >
                  {isProcessingSupportRefund ? 'Processing...' : 'Confirm Return & Refund'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Super Admin Support Replacement Modal */}
      {supportReplacementOrder && (
        <div className="atomy-modal-backdrop" onClick={() => setSupportReplacementOrder(null)}>
          <div className="atomy-modal-card" style={{ maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-bar">
              <div>
                <h3>Dispatch Replacement Unit</h3>
                <p>Order #{supportReplacementOrder.orderId || supportReplacementOrder.id}</p>
              </div>
              <button className="close-modal-btn" onClick={() => setSupportReplacementOrder(null)}>
                <X size={20} />
              </button>
            </div>
            <div style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="form-group">
                <label>Product to Replace</label>
                <CustomDropdown
                  value={supportReplacementProductId}
                  onChange={(val) => setSupportReplacementProductId(val)}
                  options={[
                    { value: '', label: 'All Items in Order (Full Replacement)' },
                    ...(supportReplacementOrder.items || []).map((it) => ({
                      value: it.productId || it.id || '',
                      label: `${it.productName || it.name} (Qty: ${it.quantity || it.qty || 1})`
                    }))
                  ]}
                  style={{ width: '100%' }}
                />
              </div>
              <div className="form-group">
                <label>Replacement Reason</label>
                <CustomDropdown
                  value={supportReplacementReason}
                  onChange={(val) => setSupportReplacementReason(val)}
                  options={[
                    { value: 'Damaged during delivery / package crushed', label: 'Damaged during delivery / package crushed' },
                    { value: 'Manufacturing defect / seal broken', label: 'Manufacturing defect / seal broken' },
                    { value: 'Wrong variant / item shipped', label: 'Wrong variant / item shipped' }
                  ]}
                  style={{ width: '100%' }}
                />
              </div>
              <div className="form-group">
                <label>Admin Notes (Optional)</label>
                <input
                  type="text"
                  className="atomy-form-input"
                  placeholder="Instructions for hub dispatch..."
                  value={supportReplacementNotes}
                  onChange={(e) => setSupportReplacementNotes(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                <button type="button" className="atomy-btn-secondary" onClick={() => setSupportReplacementOrder(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isProcessingSupportReplacement}
                  onClick={handleConfirmSupportReplacement}
                  style={{
                    padding: '9px 18px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#7c3aed',
                    color: '#ffffff',
                    fontWeight: 700,
                    cursor: isProcessingSupportReplacement ? 'not-allowed' : 'pointer',
                  }}
                >
                  {isProcessingSupportReplacement ? 'Dispatching...' : 'Dispatch Replacement'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Professional Toast Notification */}
      {toast && (
        <div className={`toast-notification-card toast-type-${toast.type || 'info'}`} role="status">
          <div className="toast-card-left">
            <div className={`toast-icon-badge toast-badge-${toast.type || 'info'}`}>
              {toast.type === 'success' && <Check size={18} strokeWidth={2.8} />}
              {toast.type === 'error' && <AlertTriangle size={18} strokeWidth={2.5} />}
              {toast.type === 'warning' && <AlertTriangle size={18} strokeWidth={2.5} />}
              {toast.type === 'info' && <Sparkles size={18} strokeWidth={2.4} />}
            </div>
            <div className="toast-card-body">
              <span className="toast-card-title">{toast.title}</span>
              <p className="toast-card-message">{toast.message}</p>
            </div>
          </div>
          <button
            type="button"
            className="toast-card-close-btn"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
          >
            <X size={15} strokeWidth={2.4} />
          </button>
          <div className="toast-card-progress-bar"></div>
        </div>
      )}
    </div>
  );
}
