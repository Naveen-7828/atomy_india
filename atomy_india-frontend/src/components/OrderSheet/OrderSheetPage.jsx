import React, { useState, useMemo, useEffect } from 'react';
import {
  ChevronRight,
  CheckCircle2,
  ShieldCheck,
  Truck,
  CreditCard,
  Smartphone,
  Building2,
  Banknote,
  MapPin,
  ChevronDown,
  ChevronUp,
  ShoppingBag,
  ArrowLeft,
  Lock,
  RotateCcw,
  Sparkles,
  Info,
  Navigation,
  Loader2,
  Check,
  Plus,
  Minus,
  Trash2,
  X,
  Edit2,
  Home,
  Briefcase,
  Clock,
  Ticket,
  Tag,
  AlertTriangle,
  AlertCircle,
  Store,
  Printer,
  FileText,
  Phone,
  Mail
} from 'lucide-react';
import './OrderSheetPage.css';
import { fetchCouponsFromBackend, applyCouponBackend } from '../../services/couponService';
import { createCustomerOrder, syncUnsyncedOrdersToBackend, fetchHubDetails, checkPincodeInventory } from '../../services/api';
import { ALL_CATALOG_PRODUCTS, BEST_PRODUCTS, getRelatedProducts, getPopularProducts } from '../../data/mockData';
import { calculateProductTax, isProductGstReduced } from '../../services/taxService';
import { normalizeIndianMobile, isValidIndianMobile } from '../../utils/phoneUtils';
import { calculateProductPricing } from '../../services/membershipService';
import { detectCustomerLiveLocation } from '../../services/locationService';
import customPaymentQr from '../../assets/WhatsApp Image 2026-10-06 at 12.14.42 PM.jpeg';


// Offline instant fallback PIN code dictionary for key Indian postal zones
const PIN_CODE_MAP = {
  '110001': { city: 'New Delhi', state: 'Delhi', district: 'New Delhi' },
  '110002': { city: 'Central Delhi', state: 'Delhi', district: 'Central Delhi' },
  '110020': { city: 'South Delhi', state: 'Delhi', district: 'South Delhi' },
  '122001': { city: 'Gurugram', state: 'Haryana', district: 'Gurgaon' },
  '122003': { city: 'Gurugram', state: 'Haryana', district: 'Gurgaon' },
  '122018': { city: 'Gurugram', state: 'Haryana', district: 'Gurgaon' },
  '201301': { city: 'Noida', state: 'Uttar Pradesh', district: 'Gautam Buddha Nagar' },
  '400001': { city: 'Mumbai', state: 'Maharashtra', district: 'Mumbai' },
  '400050': { city: 'Bandra, Mumbai', state: 'Maharashtra', district: 'Mumbai Suburban' },
  '560001': { city: 'Bengaluru', state: 'Karnataka', district: 'Bengaluru Urban' },
  '560034': { city: 'Koramangala, Bengaluru', state: 'Karnataka', district: 'Bengaluru' },
  '500001': { city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '600001': { city: 'Chennai', state: 'Tamil Nadu', district: 'Chennai' },
  '700001': { city: 'Kolkata', state: 'West Bengal', district: 'Kolkata' },
  '380001': { city: 'Ahmedabad', state: 'Gujarat', district: 'Ahmedabad' },
  '302001': { city: 'Jaipur', state: 'Rajasthan', district: 'Jaipur' },
  '682001': { city: 'Kochi', state: 'Kerala', district: 'Ernakulam' },
  '796001': { city: 'Aizawl', state: 'Mizoram', district: 'Aizawl' }
};

// Helper: Check if item is specified as Free Delivery in product attributes or catalog
export const isItemFreeDelivery = (item) => {
  if (!item) return false;
  if (item.freeDelivery === true) return true;
  if (item.freeDelivery === false) return false;

  const catalogProd = (ALL_CATALOG_PRODUCTS && ALL_CATALOG_PRODUCTS.find(p => p.id === item.id))
    || (BEST_PRODUCTS && BEST_PRODUCTS.find(p => p.id === item.id));

  if (catalogProd) {
    if (catalogProd.freeDelivery === true) return true;
    if (catalogProd.freeDelivery === false) return false;
    if (Array.isArray(catalogProd.tags) && catalogProd.tags.some(t => typeof t === 'string' && t.toLowerCase().includes('free delivery'))) {
      return true;
    }
  }

  if (Array.isArray(item.tags) && item.tags.some(t => typeof t === 'string' && t.toLowerCase().includes('free delivery'))) {
    return true;
  }
  return false;
};

// Helper: Determine product GST tax slab (5% Reduced for products with GST Reduced card/badge, else 18% Standard)
export const getProductGstRate = (item) => {
  return isProductGstReduced(item) ? 5 : 18;
};

// Helper: Calculate fast delivery timeline (within 2 days from nearby regional hubs; 3 days for remote mountain/forest terrains)
export const getEstimatedDeliveryRange = (baseDate = new Date(), addressText = '') => {
  const currentOrderDate = new Date(baseDate);
  const isRemote = /forest|mountain|hills?|ghat|ooty|nilgiris|kodaikanal|yercaud|munnar|wayanad|valparai|coonoor|shimla|manali|kullu|leh|ladakh|jammu|kashmir|uttarkashi|chamoli|nainital|mussoorie|arunachal|sikkim|meghalaya|nagaland|mizoram|manipur/i.test(String(addressText || ''));
  const days = isRemote ? 3 : 2;

  // Delivery within 2 days (dispatched from nearby hub) or 3 days for remote terrains
  const deliveryTargetDate = new Date(baseDate);
  deliveryTargetDate.setDate(deliveryTargetDate.getDate() + days);

  const startStr = currentOrderDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const endStr = deliveryTargetDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  return {
    dateRange: `${startStr} – ${endStr}`,
    startDateFormatted: startStr,
    endDateFormatted: endStr,
    timeFrame: isRemote ? 'Within 3 Days (Remote Mountain/Forest Area)' : 'Within 2 Days (Dispatched via Nearby Hub)',
    carrier: 'Blue Dart Express',
    dispatchTime: 'Dispatched within 24 hours from Nearby Hub'
  };
};

export default function OrderSheetPage({
  cartItems = [],
  onUpdateQty,
  onRemoveItem,
  onNavigateHome,
  onNavigateBack,
  onNavigateCart,
  onNavigateOrders,
  onOrderSuccess,
  onClearCart,
  onAddToCart,
  onProductClick,
  isMember = false,
  currentUser = null
}) {
  const [step, setStep] = useState('sheet');
  const [isProductsExpanded, setIsProductsExpanded] = useState(true);
  const [isTaxBreakdownOpen, setIsTaxBreakdownOpen] = useState(false);

  const popularBestsellers = useMemo(() => {
    const orderedIds = (cartItems || []).map(i => i.id);
    if (cartItems && cartItems.length > 0) {
      const related = getRelatedProducts(cartItems[0], 12);
      const filtered = related.filter(p => !orderedIds.includes(p.id));
      if (filtered.length >= 4) return filtered;
    }
    return getPopularProducts(8, orderedIds);
  }, [cartItems]);

  // Delivery Addresses List & Active Selection (Synced with localStorage)
  const [addresses, setAddresses] = useState(() => {
    try {
      const saved = localStorage.getItem('atomy_customer_addresses');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const clean = parsed.filter(a => a && a.id !== 'addr-default-1' && a.recipientName !== 'Naveen Kumar');
          if (clean.length !== parsed.length) {
            localStorage.setItem('atomy_customer_addresses', JSON.stringify(clean));
          }
          return clean;
        }
      }
    } catch { }
    return [];
  });

  const [selectedAddressId, setSelectedAddressId] = useState(() => {
    try {
      const active = localStorage.getItem('atomy_shipping_address');
      if (active) {
        const parsed = JSON.parse(active);
        if (parsed && parsed.id && parsed.id !== 'addr-default-1' && parsed.recipientName !== 'Naveen Kumar') {
          return parsed.id;
        } else {
          localStorage.removeItem('atomy_shipping_address');
        }
      }
      const saved = localStorage.getItem('atomy_customer_addresses');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const clean = parsed.filter(a => a && a.id !== 'addr-default-1' && a.recipientName !== 'Naveen Kumar');
          const def = clean.find(a => a.isDefault) || clean[0];
          return def ? def.id : null;
        }
      }
    } catch { }
    return null;
  });

  // Modal / Form state for Add / Edit Address
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [addressForm, setAddressForm] = useState({
    tag: 'Home',
    recipientName: '',
    recipientPhone: '',
    alternatePhone: '',
    pincode: '',
    city: '',
    state: '',
    addressLine1: '',
    addressLine2: '',
    landmark: '',
    deliveryMessage: '',
    isDefault: false
  });

  // Geolocation & PIN Code Live Detection States (Inside Address Modal)
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [isLocationDetected, setIsLocationDetected] = useState(false);
  const [detectedLocationName, setDetectedLocationName] = useState('');
  const [locationFeedback, setLocationFeedback] = useState(null);
  const [isLookingUpPincode, setIsLookingUpPincode] = useState(false);
  const [availableAreas, setAvailableAreas] = useState([]);
  const [quickAddToast, setQuickAddToast] = useState(null);

  // Dedicated Payment Method States (Used on step === 'payment')
  const [paymentMethod, setPaymentMethod] = useState('UPI'); // 'UPI' | 'CARD' | 'NETBANKING' | 'COD'
  const [upiId, setUpiId] = useState('naveen.mj2.45-1@okicici');
  const [selectedUpiApp, setSelectedUpiApp] = useState('gpay'); // 'gpay' | 'phonepe' | 'paytm' | 'other'
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [selectedBank, setSelectedBank] = useState('HDFC');
  const [qrTimer, setQrTimer] = useState(272); // 4 minutes 32 seconds payment window
  const [isPaymentExpired, setIsPaymentExpired] = useState(false);
  const [expiredModalOpen, setExpiredModalOpen] = useState(false);
  const [expiredAutoRedirectSec, setExpiredAutoRedirectSec] = useState(5);
  const [paymentExpiredToast, setPaymentExpiredToast] = useState(null);
  const [isFeesOpen, setIsFeesOpen] = useState(true);
  const [saveCardRbi, setSaveCardRbi] = useState(true);
  const [customUpiMode, setCustomUpiMode] = useState(false);

  // Lock background page scroll when Address or Expired modal is open
  useEffect(() => {
    if (isAddressModalOpen || expiredModalOpen) {
      const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
      if (scrollbarWidth > 0) {
        document.body.style.paddingRight = `${scrollbarWidth}px`;
      }
    } else {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
      document.body.style.paddingRight = '';
    }
    return () => {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
      document.body.style.paddingRight = '';
    };
  }, [isAddressModalOpen, expiredModalOpen]);

  const handlePaymentTimeout = () => {
    setIsProcessing(false);
    setIsPaymentExpired(true);
    setExpiredModalOpen(true);
    setExpiredAutoRedirectSec(5);
  };

  const handleReturnFromExpiredPayment = () => {
    setExpiredModalOpen(false);
    setIsPaymentExpired(false);
    setIsProcessing(false);
    setQrTimer(272);
    setStep('sheet');
    setPaymentExpiredToast('⚠️ Payment window expired. Any pending transaction was cancelled. Your cart and shipping details are preserved.');
    setTimeout(() => setPaymentExpiredToast(null), 8000);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRestartPaymentTimer = () => {
    setExpiredModalOpen(false);
    setIsPaymentExpired(false);
    setIsProcessing(false);
    setQrTimer(272);
  };

  // Live countdown timer for payment session (UPI QR, Card, Net Banking)
  useEffect(() => {
    if (step !== 'payment') {
      setQrTimer(272);
      setIsPaymentExpired(false);
      setExpiredModalOpen(false);
      return;
    }
    const interval = setInterval(() => {
      setQrTimer(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          handlePaymentTimeout();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [step]);

  // Auto-redirect countdown when expired modal is open
  useEffect(() => {
    if (!expiredModalOpen) return;
    const interval = setInterval(() => {
      setExpiredAutoRedirectSec(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          handleReturnFromExpiredPayment();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [expiredModalOpen]);

  const formatTimer = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // Consent checkbox
  const [agreedTerms, setAgreedTerms] = useState(true);

  // Processing state
  const [isProcessing, setIsProcessing] = useState(false);
  const [placedOrderDetails, setPlacedOrderDetails] = useState(null);

  // Active selected address object
  const currentSelectedAddress = useMemo(() => {
    if (addresses.length === 0) return null;
    return addresses.find(a => a.id === selectedAddressId) || addresses[0] || null;
  }, [addresses, selectedAddressId]);

  // Sync addresses to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('atomy_customer_addresses', JSON.stringify(addresses));
    } catch { }
  }, [addresses]);

  useEffect(() => {
    if (currentSelectedAddress) {
      try {
        localStorage.setItem('atomy_shipping_address', JSON.stringify(currentSelectedAddress));
      } catch { }
    }
  }, [currentSelectedAddress]);

  // Calculations
  const subtotal = useMemo(() => {
    return cartItems.reduce((acc, item) => acc + (item.price * item.qty), 0);
  }, [cartItems]);

  const totalPV = useMemo(() => {
    return cartItems.reduce((acc, item) => acc + ((item.pv || Math.round((item.price || 1000) * 4.5)) * item.qty), 0);
  }, [cartItems]);

  const totalQty = useMemo(() => {
    return cartItems.reduce((acc, item) => acc + item.qty, 0);
  }, [cartItems]);

  const [fulfillmentType, setFulfillmentType] = useState('COURIER_DELIVERY'); // 'COURIER_DELIVERY' | 'STORE_PICKUP'
  const [hubDetails, setHubDetails] = useState(null);
  const [isLoadingHub, setIsLoadingHub] = useState(false);

  // Fetch real-time Hub & Sub-Admin / Distributor Contact Details
  useEffect(() => {
    const pin = currentSelectedAddress?.pincode || localStorage.getItem('atomy_customer_delivery_pincode') || '';
    if (!pin) {
      setHubDetails(null);
      setIsLoadingHub(false);
      return;
    }
    setIsLoadingHub(true);
    fetchHubDetails(pin)
      .then(info => {
        setHubDetails(info);
        setIsLoadingHub(false);
      })
      .catch(() => {
        setIsLoadingHub(false);
      });
  }, [currentSelectedAddress?.pincode]);

  const isNoHubAvailable = Boolean(hubDetails && (!hubDetails.found || hubDetails.isDeliverable === false || !hubDetails.distributorId));

  // Free delivery rule: Delivery is FREE for orders above ₹ 4,500.00 OR if at least one product mentions Free Delivery.
  // When Direct Hub Pickup is chosen, delivery fee is ALWAYS ₹0.00 (Free).
  // Otherwise, standard doorstep courier fee of ₹ 150.00 is charged.
  const hasFreeDeliveryProduct = useMemo(() => {
    return cartItems.length > 0 && cartItems.some(item => isItemFreeDelivery(item));
  }, [cartItems]);

  const isFreeDeliveryEligible = useMemo(() => {
    if (cartItems.length === 0) return false;
    if (fulfillmentType === 'STORE_PICKUP') return true;
    return subtotal >= 4500 || hasFreeDeliveryProduct;
  }, [subtotal, hasFreeDeliveryProduct, cartItems.length, fulfillmentType]);

  const shippingFee = useMemo(() => {
    if (cartItems.length === 0) return 0;
    if (fulfillmentType === 'STORE_PICKUP') return 0;
    return isFreeDeliveryEligible ? 0 : 150;
  }, [cartItems.length, isFreeDeliveryEligible, fulfillmentType]);

  // Dynamic Stock & Delivery Verification for Selected Delivery PIN Code
  const [deliveryPinStock, setDeliveryPinStock] = useState({});
  const [isCheckingDeliveryStock, setIsCheckingDeliveryStock] = useState(false);

  const deliveryPincode = currentSelectedAddress?.pincode ? String(currentSelectedAddress.pincode).trim() : '';

  useEffect(() => {
    if (!deliveryPincode || !/^\d{6}$/.test(deliveryPincode)) {
      setDeliveryPinStock({});
      return;
    }
    let isCurrent = true;
    setIsCheckingDeliveryStock(true);
    checkPincodeInventory(deliveryPincode)
      .then(res => {
        if (isCurrent && res && res.itemsStock) {
          setDeliveryPinStock(res.itemsStock);
        }
        if (isCurrent) setIsCheckingDeliveryStock(false);
      })
      .catch(() => {
        if (isCurrent) setIsCheckingDeliveryStock(false);
      });
    return () => { isCurrent = false; };
  }, [deliveryPincode]);

  // Out of Delivery & Stock Limit Detection
  // Evaluated against the destination delivery PIN hub inventory
  // If destination hub does not stock the item or has < 2 units, it is Out of Stock!
  const outOfDeliveryItems = useMemo(() => {
    return (cartItems || []).filter(item => {
      const pinStockInfo = (deliveryPincode && deliveryPinStock[item.id] !== undefined)
        ? deliveryPinStock[item.id]
        : null;

      let stockQty;
      let inStock;

      if (pinStockInfo !== null) {
        stockQty = Number(pinStockInfo.stockQuantity || 0);
        inStock = Boolean(pinStockInfo.inStock);
      } else {
        const catalogProd = (ALL_CATALOG_PRODUCTS && ALL_CATALOG_PRODUCTS.find(p => p.id === item.id))
          || (BEST_PRODUCTS && BEST_PRODUCTS.find(p => p.id === item.id));
        stockQty = item.stockQuantity !== undefined
          ? Number(item.stockQuantity)
          : (catalogProd?.stockQuantity !== undefined ? Number(catalogProd.stockQuantity) : 50);
        inStock = item.inStock !== false;
      }

      const maxOrderable = Math.max(0, stockQty - 1);
      return !inStock || stockQty < 2 || maxOrderable < 1 || item.qty > maxOrderable;
    });
  }, [cartItems, deliveryPincode, deliveryPinStock]);

  const hasOutOfDeliveryItems = outOfDeliveryItems.length > 0;

  // Auto-clamp any cart item that exceeds maxOrderable (stock - 1) to protect 1 reserve unit
  useEffect(() => {
    if (!cartItems || cartItems.length === 0 || !onUpdateQty) return;
    cartItems.forEach(item => {
      const catalogProd = (ALL_CATALOG_PRODUCTS && ALL_CATALOG_PRODUCTS.find(p => p.id === item.id))
        || (BEST_PRODUCTS && BEST_PRODUCTS.find(p => p.id === item.id));
      const stockQty = item.stockQuantity !== undefined
        ? Number(item.stockQuantity)
        : (catalogProd?.stockQuantity !== undefined ? Number(catalogProd.stockQuantity) : 50);
      const maxOrderable = Math.max(0, stockQty - 1);
      if (maxOrderable > 0 && item.qty > maxOrderable) {
        onUpdateQty(item.id, maxOrderable);
      }
    });
  }, [cartItems, onUpdateQty]);

  // Live Backend Coupons State (Stored/updated by admin in MongoDB)
  const [allStoreCoupons, setAllStoreCoupons] = useState([]);
  const [couponCodeInput, setCouponCodeInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [couponSuccess, setCouponSuccess] = useState('');
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);
  const [isCouponListOpen, setIsCouponListOpen] = useState(false);

  // Check if customer is placing their first order (order history check)
  const isFirstOrder = useMemo(() => {
    try {
      const placed = JSON.parse(localStorage.getItem('atomy_placed_orders') || '[]');
      const adminOrders = JSON.parse(localStorage.getItem('atomy_admin_orders') || '[]');
      const userEmail = (currentUser?.email || currentUser?.username || '').toLowerCase().trim();
      if (userEmail) {
        const userPast = [...placed, ...adminOrders].filter(o => {
          const ordEmail = (o.customerEmail || o.email || o.username || '').toLowerCase().trim();
          return ordEmail === userEmail && (o.status || '').toLowerCase() !== 'cancelled';
        });
        return userPast.length === 0;
      }
      return true;
    } catch {
      return true;
    }
  }, [currentUser]);

  // Load live store coupons saved/updated by Admin in MongoDB
  useEffect(() => {
    let isMounted = true;
    fetchCouponsFromBackend().then((data) => {
      if (isMounted && Array.isArray(data)) {
        const activeOnly = data.filter(c => c.status === 'Active' || c.status === 'ACTIVE');
        setAllStoreCoupons(activeOnly);
      }
    });

    const handleCouponsUpdated = () => {
      fetchCouponsFromBackend().then((data) => {
        if (Array.isArray(data)) {
          const activeOnly = data.filter(c => c.status === 'Active' || c.status === 'ACTIVE');
          setAllStoreCoupons(activeOnly);
        }
      });
    };
    window.addEventListener('atomy_coupons_updated', handleCouponsUpdated);
    window.addEventListener('storage', handleCouponsUpdated);
    return () => {
      isMounted = false;
      window.removeEventListener('atomy_coupons_updated', handleCouponsUpdated);
      window.removeEventListener('storage', handleCouponsUpdated);
    };
  }, []);

  // Compute available coupons matching the CURRENT products in the cart & customer order status
  const availableCoupons = useMemo(() => {
    if (!Array.isArray(allStoreCoupons) || allStoreCoupons.length === 0) return [];

    return allStoreCoupons.filter(cpn => {
      const status = (cpn.status || '').toUpperCase();
      if (status !== 'ACTIVE') return false;

      const code = (cpn.code || '').toUpperCase();
      const title = (cpn.title || '').toLowerCase();
      const desc = (cpn.description || '').toLowerCase();
      const scope = (cpn.categoryScope || 'ALL').toUpperCase();
      const target = (cpn.targetProduct || '').toUpperCase();

      // 1. First-Time Order Rule: Only show for first order
      const isWelcomeCoupon = cpn.firstOrderOnly === true ||
        code.includes('WELCOME') ||
        code.includes('FIRST') ||
        title.includes('first purchase') ||
        title.includes('first order') ||
        desc.includes('first purchase') ||
        desc.includes('first order');
      if (isWelcomeCoupon && !isFirstOrder) {
        return false;
      }

      // 2. Specific Product Rule: HemoHIM offer ONLY appears if cart contains HemoHIM
      const isHemohimCoupon = target === 'HEMOHIM' ||
        code.includes('HEMO') ||
        title.includes('hemohim') ||
        desc.includes('hemohim');
      if (isHemohimCoupon) {
        const hasHemohimInCart = (cartItems || []).some(item => {
          const name = (item.name || '').toLowerCase();
          const tags = Array.isArray(item.tags) ? item.tags.join(' ').toLowerCase() : '';
          return name.includes('hemohim') || name.includes('hemo him') || tags.includes('hemohim');
        });
        if (!hasHemohimInCart) {
          return false; // Exclude HemoHIM offer if order doesn't contain HemoHIM!
        }
      }

      // 3. Category Scope Rule: Only show if cart contains products in that category
      if (scope !== 'ALL' && scope !== 'HEMOHIM') {
        const hasMatchingCategory = (cartItems || []).some(item => {
          const name = (item.name || '').toLowerCase();
          const cat = (item.category || '').toLowerCase();
          const tags = Array.isArray(item.tags) ? item.tags.join(' ').toLowerCase() : '';

          if (scope === 'HEALTH') {
            return cat.includes('health') || name.includes('hemohim') ||
              name.includes('probiotics') || name.includes('omega') ||
              name.includes('vitamin') || tags.includes('health');
          }
          if (scope === 'BEAUTY') {
            return cat.includes('skin') || cat.includes('beauty') ||
              name.includes('fame') || name.includes('absolute') ||
              name.includes('cream') || name.includes('cleanser') || tags.includes('beauty');
          }
          if (scope === 'PERSONAL') {
            return cat.includes('personal') || name.includes('toothpaste') ||
              name.includes('toothbrush') || name.includes('shampoo') || tags.includes('personal');
          }
          if (scope === 'FOOD') {
            return cat.includes('food') || cat.includes('living') ||
              name.includes('coffee') || name.includes('cafe') || name.includes('noni');
          }
          return false;
        });

        if (!hasMatchingCategory) {
          return false;
        }
      }

      return true;
    });
  }, [allStoreCoupons, cartItems, isFirstOrder]);

  // Remove applied coupon if an item was removed from the cart that disqualified it
  useEffect(() => {
    if (appliedCoupon && cartItems.length > 0) {
      const isHemohim = (appliedCoupon.code || '').toUpperCase().includes('HEMO') ||
        (appliedCoupon.targetProduct || '').toUpperCase() === 'HEMOHIM';
      if (isHemohim) {
        const hasHemohim = cartItems.some(i => (i.name || '').toLowerCase().includes('hemohim'));
        if (!hasHemohim) {
          setAppliedCoupon(null);
          setCouponError('Applied coupon was removed because HemoHIM was removed from your cart.');
        }
      }
    }
  }, [cartItems, appliedCoupon]);

  const handleApplyCouponCode = async (codeToApply) => {
    const raw = codeToApply || couponCodeInput;
    const code = (raw || '').trim().toUpperCase();
    if (!code) {
      setCouponError('Please enter a coupon code.');
      setCouponSuccess('');
      return;
    }

    setIsApplyingCoupon(true);
    setCouponError('');
    setCouponSuccess('');

    try {
      const res = await applyCouponBackend(code, subtotal, cartItems, isFirstOrder);
      if (res && res.valid) {
        setAppliedCoupon({
          code: res.coupon?.code || res.code || code,
          title: res.coupon?.title || res.title || `${code} Voucher`,
          discountDisplay: res.discountDisplay || res.coupon?.discountDisplay || (res.discountAmount ? `₹ ${res.discountAmount} OFF` : 'Discount Applied'),
          discountAmount: Number(res.discountAmount) || 0,
          discountType: res.coupon?.discountType || res.discountType || 'PERCENTAGE',
          targetProduct: res.coupon?.targetProduct || res.targetProduct
        });
        setCouponSuccess(res.message || `Coupon "${code}" applied successfully!`);
        setCouponCodeInput('');
        setIsCouponListOpen(false);
      } else {
        setCouponError(res?.message || `Coupon "${code}" is not valid or minimum amount not met.`);
      }
    } catch (err) {
      setCouponError(err?.message || 'Unable to verify coupon. Please try again.');
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponSuccess('');
    setCouponError('');
  };

  const couponDiscount = useMemo(() => {
    if (!appliedCoupon) return 0;
    if (appliedCoupon.discountType === 'FREE_SHIPPING') return 0;
    return appliedCoupon.discountAmount || 0;
  }, [appliedCoupon]);

  const effectiveShippingFee = useMemo(() => {
    if (appliedCoupon && appliedCoupon.discountType === 'FREE_SHIPPING') return 0;
    return shippingFee;
  }, [appliedCoupon, shippingFee]);

  const grandTotal = Math.max(0, subtotal - couponDiscount + effectiveShippingFee);

  // Real Wallet Balance from store / localStorage
  const [useWalletBalance, setUseWalletBalance] = useState(false);
  const availableWalletBalance = useMemo(() => {
    try {
      const saved = localStorage.getItem('atomy_wallet_balance');
      return saved ? Number(saved) : 0;
    } catch {
      return 0;
    }
  }, []);

  const walletDeduction = useMemo(() => {
    if (!useWalletBalance || availableWalletBalance <= 0) return 0;
    return Math.min(availableWalletBalance, grandTotal);
  }, [useWalletBalance, availableWalletBalance, grandTotal]);

  const finalPayableTotal = Math.max(0, grandTotal - walletDeduction);

  // GST Breakdown: Product amounts are already GST-included final amounts (5% for GST Reduced items, 18% standard)
  const gstSummary = useMemo(() => {
    let totalGst = 0;
    let totalBase = 0;

    cartItems.forEach((item) => {
      const itemTotal = (item.price || 0) * (item.qty || 1);
      const { base, gst } = calculateProductTax(itemTotal, item);

      totalGst += gst;
      totalBase += base;
    });

    return {
      totalGst,
      totalBase
    };
  }, [cartItems]);

  // Dynamic estimated delivery date calculation (Within 2 days for nearby hubs; 3 days for remote mountain/forest areas)
  const destinationAddressString = currentSelectedAddress
    ? `${currentSelectedAddress.addressLine1 || currentSelectedAddress.street || currentSelectedAddress.address || ''} ${currentSelectedAddress.city || ''} ${currentSelectedAddress.state || ''} ${currentSelectedAddress.pincode || ''}`
    : '';
  const estimatedDeliveryInfo = useMemo(() => getEstimatedDeliveryRange(new Date(), destinationAddressString), [destinationAddressString]);

  // Trigger Live GPS Current Location Detection inside Address Modal
  // Trigger Live GPS Current Location Detection inside Address Modal
  const handleDetectCurrentLocation = async () => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setLocationFeedback('Geolocation is not supported by your browser.');
      setTimeout(() => setLocationFeedback(null), 3000);
      return;
    }

    setIsDetectingLocation(true);
    setLocationFeedback('Detecting GPS location with high accuracy...');

    try {
      const loc = await detectCustomerLiveLocation({ force: true });
      if (loc && (loc.pincode || loc.city || loc.state)) {
        setAddressForm(prev => ({
          ...prev,
          pincode: loc.pincode || prev.pincode,
          city: loc.district || loc.city || prev.city,
          state: loc.state || prev.state,
          addressLine2: loc.city && loc.district && loc.city !== loc.district
            ? `${loc.city}, ${loc.district}`
            : (loc.city || prev.addressLine2)
        }));

        setIsLocationDetected(true);
        setDetectedLocationName(`${loc.city || loc.district || 'Your Area'}, ${loc.state || 'India'}`);

        if (loc.pincode && loc.pincode.length === 6) {
          handleLookupPincodeDetails(loc.pincode);
        }

        setLocationFeedback(`✓ Location applied: ${loc.city || loc.district || 'Your Area'}${loc.pincode ? ` (${loc.pincode})` : ''}`);
        setTimeout(() => setLocationFeedback(null), 4000);
      } else {
        setLocationFeedback('Could not determine postal PIN for this location. Please enter 6-digit PIN.');
        setTimeout(() => setLocationFeedback(null), 4000);
      }
    } catch (err) {
      setLocationFeedback('GPS signal unavailable. Please enter 6-digit PIN.');
      setTimeout(() => setLocationFeedback(null), 3500);
    } finally {
      setIsDetectingLocation(false);
    }
  };

  // Live lookup for Indian PIN code
  const handleLookupPincodeDetails = async (pin) => {
    setIsLookingUpPincode(true);
    try {
      const response = await fetch(`https://api.postalpincode.in/pincode/${pin}`);
      const data = await response.json();
      if (data && data[0] && data[0].Status === 'Success' && Array.isArray(data[0].PostOffice)) {
        const postOffices = data[0].PostOffice;
        const district = postOffices[0].District;
        const st = postOffices[0].State;
        const areaNames = postOffices.map(po => po.Name).filter(Boolean);

        setAddressForm(prev => ({
          ...prev,
          city: district || prev.city,
          state: st || prev.state,
          addressLine2: prev.addressLine2 ? prev.addressLine2 : (areaNames[0] || '')
        }));

        setAvailableAreas(areaNames);
      }
    } catch { }
    finally {
      setIsLookingUpPincode(false);
    }
  };

  // Handle PIN code form change
  const handleFormPincodeChange = (e) => {
    const pin = e.target.value.replace(/\D/g, '').slice(0, 6);
    let immediateCity = '';
    let immediateState = '';
    if (pin.length === 6 && PIN_CODE_MAP[pin]) {
      immediateCity = PIN_CODE_MAP[pin].city;
      immediateState = PIN_CODE_MAP[pin].state;
    }

    setAddressForm(prev => ({
      ...prev,
      pincode: pin,
      city: immediateCity || prev.city,
      state: immediateState || prev.state
    }));

    if (pin.length === 6) {
      handleLookupPincodeDetails(pin);
    } else {
      setAvailableAreas([]);
    }
  };

  // Area chip click
  const handleSelectAreaChip = (areaName) => {
    setAddressForm(prev => ({ ...prev, addressLine2: areaName }));
  };

  // Open Add Address Modal
  const handleOpenAddAddress = () => {
    setEditingAddressId(null);
    setAvailableAreas([]);
    setLocationFeedback(null);
    setIsLocationDetected(false);
    setDetectedLocationName('');

    const hasHome = addresses.some(a => (a.tag || a.type || '').toLowerCase().trim() === 'home');
    const hasOffice = addresses.some(a => (a.tag || a.type || '').toLowerCase().trim() === 'office');
    const defaultTag = !hasHome ? 'Home' : (!hasOffice ? 'Office' : 'Other');

    setAddressForm({
      tag: defaultTag,
      recipientName: currentUser?.name || '',
      recipientPhone: normalizeIndianMobile(currentUser?.phone || ''),
      alternatePhone: '',
      pincode: '',
      city: '',
      state: '',
      addressLine1: '',
      addressLine2: '',
      landmark: '',
      deliveryMessage: '',
      isDefault: addresses.length === 0
    });
    setIsAddressModalOpen(true);
  };

  // Open Edit Address Modal
  const handleOpenEditAddress = (addr, e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    setEditingAddressId(addr.id);
    setAvailableAreas([]);
    setLocationFeedback(null);
    setIsLocationDetected(false);
    setDetectedLocationName('');
    setAddressForm({
      ...addr,
      tag: addr.tag || addr.type || 'Home',
      recipientName: addr.recipientName || addr.fullName || addr.name || '',
      recipientPhone: normalizeIndianMobile(addr.recipientPhone || addr.phone || addr.mobile || ''),
      addressLine1: addr.addressLine1 || addr.street || addr.address || ''
    });
    setIsAddressModalOpen(true);
    if (addr.pincode && addr.pincode.length === 6) {
      handleLookupPincodeDetails(addr.pincode);
    }
  };

  // Delete Address
  const handleDeleteAddress = (id, e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    setAddresses(prev => {
      const updated = prev.filter(a => a.id !== id);
      if (selectedAddressId === id) {
        if (updated.length > 0) {
          const fallback = updated.find(a => a.isDefault) || updated[0];
          setSelectedAddressId(fallback.id);
        } else {
          setSelectedAddressId(null);
        }
      }
      return updated;
    });

    if (editingAddressId === id) {
      setIsAddressModalOpen(false);
    }
  };

  // Set Default Address
  const handleSetDefaultAddress = (id, e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    setAddresses(prev => prev.map(a => ({
      ...a,
      isDefault: a.id === id
    })));
  };

  // Save Address from Modal Form
  const handleSaveAddressForm = (e) => {
    e.preventDefault();
    if (!addressForm.recipientName.trim() || !addressForm.recipientPhone.trim() || !addressForm.pincode.trim() || !addressForm.addressLine1.trim()) {
      alert('Please fill in all mandatory fields marked with *');
      return;
    }

    if (!isValidIndianMobile(addressForm.recipientPhone)) {
      alert('Please enter a valid 10-digit Indian recipient mobile number starting with 6, 7, 8, or 9.');
      return;
    }

    const normalizedTag = (addressForm.tag || 'Home').toLowerCase().trim();
    if (normalizedTag === 'home') {
      const hasDuplicateHome = addresses.some(a => a.id !== editingAddressId && (a.tag || a.type || '').toLowerCase().trim() === 'home');
      if (hasDuplicateHome) {
        alert('A Home address is already saved. You can only save one Home address. You can update your existing Home address, delete it to add a new one, or select "Other".');
        return;
      }
    } else if (normalizedTag === 'office') {
      const hasDuplicateOffice = addresses.some(a => a.id !== editingAddressId && (a.tag || a.type || '').toLowerCase().trim() === 'office');
      if (hasDuplicateOffice) {
        alert('An Office address is already saved. You can only save one Office address. You can update your existing Office address, delete it to add a new one, or select "Other".');
        return;
      }
    }

    if (editingAddressId) {
      setAddresses(prev => prev.map(a => {
        if (a.id === editingAddressId) {
          return {
            ...addressForm,
            id: editingAddressId,
            isDefault: addressForm.isDefault ? true : (a.isDefault && !addressForm.isDefault ? false : a.isDefault)
          };
        }
        return addressForm.isDefault ? { ...a, isDefault: false } : a;
      }));
    } else {
      const newId = `addr-${Date.now()}`;
      const newAddress = {
        ...addressForm,
        id: newId,
        isDefault: addressForm.isDefault || addresses.length === 0
      };

      setAddresses(prev => {
        const nextList = addressForm.isDefault ? prev.map(a => ({ ...a, isDefault: false })) : [...prev];
        return [...nextList, newAddress];
      });

      setSelectedAddressId(newId);
    }

    setIsAddressModalOpen(false);
  };

  // Step 1 -> Step 2: Proceed to Payment page
  const handleProceedToPayment = () => {
    if (isNoHubAvailable) {
      alert(`Sorry, Atomy India currently does not have a regional logistics hub serving PIN ${currentSelectedAddress?.pincode || deliveryPincode || ''}. Both Doorstep Courier Delivery and Direct Hub Pickup are unavailable. Please change your delivery address.`);
      return;
    }
    if (hasOutOfDeliveryItems) {
      alert(`This item is not in stock for delivery to PIN ${deliveryPincode || 'your selected area'}. Please select another address or remove the item.`);
      return;
    }
    if (fulfillmentType === 'STORE_PICKUP' && hubDetails && !hubDetails.found) {
      alert(`Direct Hub Pickup is not available in PIN ${deliveryPincode || currentSelectedAddress?.pincode}. Please select a serviceable location.`);
      return;
    }
    if (!currentSelectedAddress) {
      alert('Please add or select a delivery address before proceeding to payment.');
      return;
    }
    if (!agreedTerms) {
      alert('Please review the ordered items and confirm delivery details.');
      return;
    }
    setStep('payment');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Step 2: Submit and Complete Order
  const handlePlaceOrder = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (isProcessing) return;

    if (hasOutOfDeliveryItems) {
      alert(`This item is not in stock for delivery to PIN ${deliveryPincode || 'your selected area'}. Please select another address or remove the item.`);
      return;
    }

    // Guard: Cancel and return if session has expired for online payments
    if (qrTimer <= 0 && paymentMethod !== 'COD') {
      handlePaymentTimeout();
      return;
    }

    setIsProcessing(true);

    try {
      const storedUser = (() => {
        try {
          return JSON.parse(localStorage.getItem('atomy_current_user') || '{}');
        } catch { return {}; }
      })();
      const customerName = currentUser?.name || currentUser?.fullName || storedUser?.name || storedUser?.fullName || currentSelectedAddress?.recipientName || 'Valued Customer';
      const customerPhone = currentUser?.phone || storedUser?.phone || currentSelectedAddress?.recipientPhone || '';
      const customerEmail = currentUser?.email || storedUser?.email || currentSelectedAddress?.email || '';
      const fullRecipientName = currentSelectedAddress?.recipientName || customerName;
      const fullRecipientPhone = currentSelectedAddress?.recipientPhone || customerPhone;
      const isCod = paymentMethod === 'COD';
      const isPickupOrder = fulfillmentType === 'STORE_PICKUP';
      const effectivePin = isPickupOrder
        ? (hubDetails?.pincode || deliveryPincode || currentSelectedAddress?.pincode || (typeof localStorage !== 'undefined' ? localStorage.getItem('atomy_customer_delivery_pincode') : '') || '')
        : (currentSelectedAddress?.pincode || deliveryPincode || (typeof localStorage !== 'undefined' ? localStorage.getItem('atomy_customer_delivery_pincode') : '') || '');
      const pincode = String(effectivePin).trim();
      const city = isPickupOrder
        ? (hubDetails?.city || currentSelectedAddress?.city || '')
        : (currentSelectedAddress?.city || '');
      const state = isPickupOrder
        ? (hubDetails?.state || currentSelectedAddress?.state || 'India')
        : (currentSelectedAddress?.state || 'India');
      const line1 = (currentSelectedAddress?.addressLine1 || currentSelectedAddress?.street || currentSelectedAddress?.address || currentSelectedAddress?.fullAddress || '').trim();
      const line2 = (currentSelectedAddress?.addressLine2 || '').trim();
      const landmark = (currentSelectedAddress?.landmark || '').trim();
      const addressParts = [];
      if (line1 && line1 !== 'undefined') addressParts.push(line1);
      if (line2 && line2 !== 'undefined') addressParts.push(line2);
      if (landmark && landmark !== 'N/A' && landmark !== 'undefined') addressParts.push(`Landmark: ${landmark}`);

      const fullShippingAddress = isPickupOrder
        ? (hubDetails?.hubAddress || 'Regional Logistics Hub Counter')
        : (currentSelectedAddress
          ? (addressParts.length > 0 ? addressParts.join(', ') : (currentSelectedAddress.street || currentSelectedAddress.address || 'Doorstep Courier Delivery'))
          : 'Doorstep Courier Delivery');

      let springPaymentMethod = 'ONLINE_UPI';
      if (paymentMethod === 'CARD') springPaymentMethod = 'CREDIT_DEBIT_CARD';
      else if (paymentMethod === 'NETBANKING') springPaymentMethod = 'NET_BANKING';
      else if (paymentMethod === 'COD') springPaymentMethod = 'CASH_ON_DELIVERY';

      const orderPayload = {
        customerName: customerName,
        customerEmail: customerEmail,
        customerPhone: customerPhone,
        shippingAddress: isPickupOrder
          ? (hubDetails?.hubAddress || 'Regional Logistics Hub Counter')
          : (currentSelectedAddress && fullRecipientName !== customerName
            ? `[Recipient: ${fullRecipientName}, Ph: ${fullRecipientPhone}] ${fullShippingAddress}`
            : fullShippingAddress),
        city,
        state,
        pincode,
        orderSource: 'WEB_BROWSER',
        fulfillmentType,
        hubAddress: hubDetails?.hubAddress || null,
        hubName: hubDetails?.hubName || null,
        hubContact: hubDetails?.contactPerson || null,
        hubPhone: hubDetails?.phone || null,
        pickupStatus: isPickupOrder ? 'PENDING_PACKING' : null,
        paymentMethod: springPaymentMethod,
        shippingFee: Number(String(effectiveShippingFee || 0).replace(/[^0-9.-]/g, '')) || 0,
        totalAmount: Number(String((useWalletBalance ? finalPayableTotal : grandTotal) || 0).replace(/[^0-9.-]/g, '')) || 0,
        couponCode: appliedCoupon?.code || null,
        couponDiscount: couponDiscount || 0,
        items: (cartItems && cartItems.length > 0 ? cartItems : []).map(it => ({
          productId: it.id || it.productId || '',
          name: it.name || it.productName || '',
          productName: it.name || it.productName || '',
          price: Number(String(it.price || 0).replace(/[^0-9.-]/g, '')) || 0,
          image: it.image || it.productImage || '',
          quantity: it.qty || it.quantity || 1
        }))
      };

      const istDateFormatted = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date()); // YYYY-MM-DD
      const istYMD = istDateFormatted.replace(/-/g, '');
      const generatedOrderId = `ORD-${istYMD}-${Math.floor(1000 + Math.random() * 9000)}`;
      orderPayload.orderId = generatedOrderId;

      let backendOrder = null;
      try {
        backendOrder = await createCustomerOrder(orderPayload);
      } catch (err) {
        console.error('Backend order creation error:', err);
        setIsProcessing(false);
        alert(err.message || 'Unable to place order in database. Please check connection and try again.');
        return;
      }

      const assignedOrderId = backendOrder?.orderId || generatedOrderId;

      const newOrder = {
        orderId: assignedOrderId,
        date: backendOrder?.createdAt || new Date().toISOString(),
        orderDate: istDateFormatted,
        status: isCod ? 'Cash on Delivery' : 'Payment Completed',
        paymentStatus: isCod ? 'PENDING' : 'PAID',
        orderStatus: 'PLACED',
        syncedToBackend: Boolean(backendOrder),
        fulfillmentType: fulfillmentType,
        isPickup: isPickupOrder,
        pickupStatus: isPickupOrder ? 'PENDING_PACKING' : null,
        estimatedDelivery: isPickupOrder ? 'Direct Counter Pickup' : (hubDetails?.deliveryDuration ? `Within ${hubDetails.deliveryDuration} (Nearby Hub)` : estimatedDeliveryInfo.timeFrame),
        estimatedDeliveryDate: isPickupOrder ? 'Available at Hub Counter' : estimatedDeliveryInfo.dateRange,
        courier: isPickupOrder ? 'Direct Hub Pickup' : `${hubDetails?.defaultCourierPartner || 'Blue Dart Express'} (Assigned)`,
        trackingNumber: isPickupOrder ? `PICKUP-${assignedOrderId}` : `BD${Math.floor(100000000 + Math.random() * 900000000)}IN`,
        paymentMethod: paymentMethod === 'UPI' ? 'UPI (Google Pay / PhonePe)'
          : paymentMethod === 'CARD' ? 'Credit / Debit Card'
            : paymentMethod === 'NETBANKING' ? `Net Banking (${selectedBank})`
              : 'Cash on Delivery',
        deliveryType: 'direct',
        recipient: fullRecipientName,
        customerName: customerName,
        customerEmail: customerEmail,
        phone: customerPhone,
        address: {
          recipient: fullRecipientName,
          phone: fullRecipientPhone,
          fullAddress: `${fullShippingAddress}, ${city}, ${state} - ${pincode}`
        },
        shippingAddress: `${fullShippingAddress}, ${city}, ${state} - ${pincode}`,
        city,
        state,
        pincode,
        fulfillmentType,
        hubName: backendOrder?.assignedDistributorName || hubDetails?.hubName || 'Central Super Admin Hub',
        hubAddress: hubDetails?.hubAddress || 'Central Logistics & Fulfillment Facility, National Corridor, India',
        hubContactPerson: hubDetails?.contactPerson || 'National Logistics Desk',
        hubPhone: hubDetails?.phone || '+91 1800 123 4567',
        hubEmail: hubDetails?.email || 'support.india@atomy.com',
        hubOperatingHours: hubDetails?.operatingHours || 'Mon – Sat: 9:00 AM – 8:00 PM',
        assignedDistributorId: backendOrder?.assignedDistributorId || hubDetails?.distributorId || null,
        assignedDistributorName: backendOrder?.assignedDistributorName || hubDetails?.hubName || null,
        distributorCommission: backendOrder?.distributorCommission || 0,
        items: cartItems.map(it => ({ ...it })),
        subtotal,
        shippingFee: effectiveShippingFee,
        couponCode: appliedCoupon?.code || null,
        couponDiscount: couponDiscount || 0,
        walletDeduction: useWalletBalance ? walletDeduction : 0,
        grandTotal: backendOrder?.totalAmount ? Number(backendOrder.totalAmount) : (useWalletBalance ? finalPayableTotal : grandTotal),
        totalPV,
        totalPv: totalPV
      };

      // Deduct used wallet balance if applied
      if (useWalletBalance && walletDeduction > 0) {
        const remainingWallet = Math.max(0, availableWalletBalance - walletDeduction);
        try {
          localStorage.setItem('atomy_wallet_balance', String(remainingWallet));
        } catch { }
      }

      // Store in localStorage across both keys
      try {
        const existing = JSON.parse(localStorage.getItem('atomy_placed_orders') || '[]');
        localStorage.setItem('atomy_placed_orders', JSON.stringify([newOrder, ...existing]));
        localStorage.setItem('atomy_admin_orders', JSON.stringify([newOrder, ...existing]));
        if (!newOrder.syncedToBackend) {
          syncUnsyncedOrdersToBackend().catch(() => { });
        }
      } catch { }

      // Deduct stock in localStorage atomy_admin_products so Admin reflects immediately
      try {
        const savedProds = localStorage.getItem('atomy_admin_products');
        if (savedProds) {
          const prodsList = JSON.parse(savedProds);
          if (Array.isArray(prodsList)) {
            const updated = prodsList.map(p => {
              const bought = cartItems.find(it =>
                String(it.id || it.productId || '').trim().toLowerCase() === String(p.id || '').trim().toLowerCase() ||
                (it.name && p.name && it.name.trim().toLowerCase() === p.name.trim().toLowerCase())
              );
              if (bought) {
                const qty = Number(bought.qty || bought.quantity || 1) || 1;
                const cur = Number(p.stockQuantity) || 0;
                const newQty = Math.max(0, cur - qty);
                return {
                  ...p,
                  stockQuantity: newQty,
                  status: newQty === 0 ? 'OUT_OF_STOCK' : (newQty <= (p.lowStockThreshold || 10) ? 'LOW_STOCK' : 'IN_STOCK')
                };
              }
              return p;
            });
            localStorage.setItem('atomy_admin_products', JSON.stringify(updated));
          }
        }
      } catch (err) { }

      // Broadcast in real-time across tabs/ports (to Admin on port 5174!)
      try {
        const channel = new BroadcastChannel('atomy_sync_channel');
        channel.postMessage({ type: 'ORDER_PLACED', order: newOrder, items: cartItems });
      } catch { }
      try {
        const orderChannel = new BroadcastChannel('atomy_order_channel');
        orderChannel.postMessage({ type: 'NEW_ORDER', order: newOrder, items: cartItems });
      } catch { }

      setPlacedOrderDetails(newOrder);
      setStep('completed');

      if (onOrderSuccess) {
        onOrderSuccess(newOrder);
      }
      if (onClearCart) {
        onClearCart();
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (criticalErr) {
      console.error('Critical order placement fallback error:', criticalErr);
      setStep('completed');
    } finally {
      setIsProcessing(false);
    }
  };

  // Quick Add bestseller to cart
  const handleQuickAddBestseller = (prod) => {
    if (onAddToCart) {
      onAddToCart(prod);
    }
    setQuickAddToast(`Added ${prod.name} to Order!`);
    setTimeout(() => setQuickAddToast(null), 2500);
  };

  return (
    <div className="order-sheet-page">
      {/* 1. Breadcrumbs & Stepper Header */}
      <div className="order-sheet-breadcrumbs">
        <div className="container breadcrumb-container">
          <div className="breadcrumb-nav">
            <button type="button" onClick={onNavigateHome} className="b-link">Home</button>
            <ChevronRight size={14} className="b-sep" />
            <button type="button" onClick={onNavigateCart} className="b-link">Shopping Cart</button>
            <ChevronRight size={14} className="b-sep" />
            <span className="b-current">
              {step === 'sheet' ? 'Order & Address' : step === 'payment' ? 'Payment Gateway' : 'Order Placed'}
            </span>
          </div>

          {/* Stepper Progress Bar */}
          <div className="order-steps-stepper">
            <div className={`step-item ${step === 'sheet' ? 'active' : 'completed'}`}>
              <span className="step-num">01</span>
              <span className="step-label">Shopping Cart</span>
            </div>
            <div className={`step-item ${step === 'sheet' ? 'active current-pill' : 'completed'}`}>
              <span className="step-num">02</span>
              <span className="step-label">Order & Address</span>
            </div>
            <div className={`step-item ${step === 'payment' ? 'active current-pill' : (step === 'completed' ? 'completed' : '')}`}>
              <span className="step-num">03</span>
              <span className="step-label">Payment</span>
            </div>
            <div className={`step-item ${step === 'completed' ? 'active current-pill' : ''}`}>
              <span className="step-num">04</span>
              <span className="step-label">Completed</span>
            </div>
          </div>
        </div>
      </div>

      <div className="container order-sheet-main-container">
        {step === 'sheet' ? (
          /* =========================================================================
             STEP 02: Order Details & Address Selection (Matching Quick Order)
             ========================================================================= */
          <>
            {paymentExpiredToast && (
              <div className="payment-expired-top-banner">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <AlertTriangle size={20} color="#dc2626" />
                  <span>{paymentExpiredToast}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPaymentExpiredToast(null)}
                  className="btn-close-toast"
                  title="Dismiss notification"
                >
                  <X size={15} />
                </button>
              </div>
            )}
            <div className="order-sheet-content-grid">
              {/* Left Main Column */}
              <div className="sheet-main-column">
                {/* Section 1: Order Products Summary */}
                <div className="sheet-card">
                  <div
                    className="sheet-card-header clickable"
                    onClick={() => setIsProductsExpanded(!isProductsExpanded)}
                  >
                    <div className="card-header-title">
                      <ShoppingBag size={20} color="#08267e" />
                      <span>Order Products ({totalQty} {totalQty === 1 ? 'item' : 'items'})</span>
                    </div>
                    <div className="card-header-toggle">
                      <span className="header-pv-preview">Total {totalPV.toLocaleString('en-IN')} PV</span>
                      {isProductsExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                    </div>
                  </div>

                  {isProductsExpanded && (
                    <div className="sheet-card-body products-card-body">
                      {cartItems.length === 0 ? (
                        <div className="sheet-empty-cart-alert">
                          <p>Your order sheet has no products selected yet.</p>
                          <div className="empty-cart-actions">
                            <button
                              type="button"
                              className="btn-browse-shop"
                              onClick={onNavigateHome}
                            >
                              Continue Shopping
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="sheet-products-table">
                            {cartItems.map((item) => {
                              const isFreeDeliv = isItemFreeDelivery(item);
                              const gstRate = getProductGstRate(item);
                              const catalogProd = (ALL_CATALOG_PRODUCTS && ALL_CATALOG_PRODUCTS.find(p => p.id === item.id))
                                || (BEST_PRODUCTS && BEST_PRODUCTS.find(p => p.id === item.id));

                              const pinStockInfo = (deliveryPincode && deliveryPinStock[item.id] !== undefined)
                                ? deliveryPinStock[item.id]
                                : null;

                              let stockQty;
                              let inStock;

                              if (pinStockInfo !== null) {
                                stockQty = Number(pinStockInfo.stockQuantity || 0);
                                inStock = Boolean(pinStockInfo.inStock);
                              } else {
                                stockQty = item.stockQuantity !== undefined
                                  ? Number(item.stockQuantity)
                                  : (catalogProd?.stockQuantity !== undefined ? Number(catalogProd.stockQuantity) : 50);
                                inStock = item.inStock !== false;
                              }

                              // Always reserve at least 1 unit in stock: maximum orderable is stockQty - 1
                              const maxOrderable = Math.max(0, stockQty - 1);
                              const isOutOfDelivery = !inStock || stockQty < 2 || maxOrderable < 1 || item.qty > maxOrderable;
                              return (
                                <div key={item.id} className={`sheet-product-row ${isOutOfDelivery ? 'out-of-delivery-row' : ''}`}>
                                  <div className="sheet-product-img">
                                    <img
                                      src={item.image}
                                      alt={item.name}
                                      style={isOutOfDelivery ? { opacity: 0.6, filter: 'grayscale(25%)' } : {}}
                                      onError={(e) => {
                                        e.target.onerror = null;
                                        e.target.src = 'https://image.atomy.com/IN/goods/D00101/org/085/260326000051085.jpg?w=480&h=480';
                                      }}
                                    />
                                  </div>
                                  <div className="sheet-product-info">
                                    <h4 className="sheet-product-title">{item.name}</h4>
                                    <span className="sheet-product-code">{item.id}</span>
                                    <div className="sheet-product-badges-row">
                                      {isOutOfDelivery && (
                                        <span className="sheet-badge-out-of-stock">
                                          Not in Stock for PIN {deliveryPincode || ''}
                                        </span>
                                      )}
                                      {isFreeDeliv ? (
                                        <span className="sheet-badge-free-delivery">Free Delivery</span>
                                      ) : (
                                        <span className="sheet-badge-standard-delivery">Standard Delivery</span>
                                      )}
                                      <span className="sheet-badge-gst standard">
                                        {gstRate === 5 ? '5% GST (Reduced)' : 'GST (Included)'}
                                      </span>
                                    </div>
                                    <div className="sheet-product-meta">
                                      <span className="meta-qty">Qty: {item.qty}</span>
                                      {item.pv > 0 && (
                                        <span className="meta-pv">{(item.pv * item.qty).toLocaleString('en-IN')} PV</span>
                                      )}
                                    </div>

                                    {/* Prominent Stock Alert for this item at destination PIN */}
                                    {isOutOfDelivery && (
                                      <div className="sheet-item-stock-alert">
                                        <div className="stock-alert-text-row">
                                          <AlertCircle size={14} className="stock-alert-icon" />
                                          <span className="stock-alert-msg">
                                            This item is not in stock for delivery to PIN {deliveryPincode || 'your area'}. Please select another address or remove the item.
                                          </span>
                                        </div>
                                        <button
                                          type="button"
                                          className="sheet-item-alert-remove-btn"
                                          onClick={() => onRemoveItem && onRemoveItem(item.id)}
                                          title="Remove this item"
                                        >
                                          <Trash2 size={12} />
                                          <span>Remove Item</span>
                                        </button>
                                      </div>
                                    )}

                                    {!isOutOfDelivery && item.qty > maxOrderable && (
                                      <div style={{ color: '#dc2626', fontSize: '11.5px', marginTop: '4px', fontWeight: 600 }}>
                                        ⚠️ Maximum order limit is {maxOrderable} units (1 unit must remain in stock). Please decrease.
                                      </div>
                                    )}
                                  </div>

                                  {/* Quantity Stepper */}
                                  <div className="sheet-product-stepper-cell">
                                    <div className="sheet-qty-stepper">
                                      <button
                                        type="button"
                                        className="sheet-qty-btn minus"
                                        disabled={item.qty <= 1}
                                        style={item.qty <= 1 ? { opacity: 0.4, cursor: 'not-allowed' } : {}}
                                        onClick={() => {
                                          if (item.qty > 1 && onUpdateQty) {
                                            onUpdateQty(item.id, item.qty - 1);
                                          }
                                        }}
                                        title={item.qty <= 1 ? "Minimum quantity is 1" : "Decrease quantity"}
                                        aria-label="Decrease quantity"
                                      >
                                        <Minus size={13} />
                                      </button>
                                      <span className="sheet-qty-num" style={isOutOfDelivery ? { color: '#ef4444', textDecoration: 'line-through' } : {}}>{item.qty}</span>
                                      <button
                                        type="button"
                                        className="sheet-qty-btn plus"
                                        disabled={isOutOfDelivery || item.qty >= maxOrderable}
                                        style={(isOutOfDelivery || item.qty >= maxOrderable) ? { opacity: 0.4, cursor: 'not-allowed' } : {}}
                                        onClick={() => {
                                          if (isOutOfDelivery) return;
                                          if (item.qty >= maxOrderable) {
                                            alert(`Cannot increase quantity. Maximum orderable limit is ${maxOrderable} units (1 unit must always remain in stock).`);
                                            return;
                                          }
                                          if (onUpdateQty) onUpdateQty(item.id, item.qty + 1);
                                        }}
                                        title={isOutOfDelivery ? "Out of Stock (less than 2 in stock)" : (item.qty >= maxOrderable ? `Maximum order limit reached (${maxOrderable} units)` : "Increase quantity")}
                                        aria-label="Increase quantity"
                                      >
                                        <Plus size={13} />
                                      </button>
                                    </div>
                                  </div>

                                  {/* Delete Icon Button (Red Trash2) in Top Right Corner of Box */}
                                  <button
                                    type="button"
                                    className="sheet-remove-corner-btn"
                                    onClick={() => {
                                      if (onRemoveItem) onRemoveItem(item.id);
                                    }}
                                    title="Remove product from order"
                                    aria-label="Remove product"
                                    style={{ color: '#dc2626' }}
                                  >
                                    <Trash2 size={17} color="#dc2626" />
                                  </button>

                                  <div className="sheet-product-pricing">
                                    <span className="sheet-item-price">
                                      ₹ {(item.price * item.qty).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                    </span>
                                    {item.qty > 1 && (
                                      <span className="sheet-unit-price">
                                        (₹ {item.price.toLocaleString('en-IN', { minimumFractionDigits: 2 })} each)
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Section 2: Fulfillment & Delivery Method Selection */}
                <div className="sheet-card fulfillment-selection-card">
                  <div className="sheet-card-header">
                    <div className="card-header-title">
                      <Store size={20} color="#08267e" />
                      <span>Fulfillment &amp; Delivery Method</span>
                    </div>
                  </div>

                  <div className="sheet-card-body" style={{ padding: '16px 20px' }}>
                    <div className="fulfillment-methods-grid">
                      {/* Option 1: Doorstep Courier Delivery */}
                      <div
                        onClick={() => {
                          if (!isNoHubAvailable) setFulfillmentType('COURIER_DELIVERY');
                        }}
                        className={`fulfillment-option-card ${!isNoHubAvailable && fulfillmentType === 'COURIER_DELIVERY' ? 'selected' : ''} ${isNoHubAvailable ? 'disabled' : ''}`}
                      >
                        <div>
                          <div className="fulfillment-card-top">
                            <div className="fulfillment-title-wrap">
                              <input
                                type="radio"
                                name="fulfillmentMethod"
                                className="fulfillment-radio"
                                disabled={isNoHubAvailable}
                                checked={!isNoHubAvailable && fulfillmentType === 'COURIER_DELIVERY'}
                                onChange={() => {
                                  if (!isNoHubAvailable) setFulfillmentType('COURIER_DELIVERY');
                                }}
                              />
                              <Truck size={18} color={isNoHubAvailable ? '#94a3b8' : (!isNoHubAvailable && fulfillmentType === 'COURIER_DELIVERY') ? '#0077c8' : '#64748b'} />
                              <strong>Doorstep Courier Service</strong>
                            </div>
                            <span className={`fulfillment-badge ${isNoHubAvailable ? 'fulfillment-badge-unavailable' : isFreeDeliveryEligible ? 'fulfillment-badge-free' : 'fulfillment-badge-fee'}`}>
                              {isNoHubAvailable ? 'UNAVAILABLE IN PIN' : isFreeDeliveryEligible ? 'FREE Delivery' : '₹ 150.00 Delivery Fee'}
                            </span>
                          </div>
                          <p className="fulfillment-card-desc">
                            {isNoHubAvailable
                              ? `Doorstep delivery is unavailable because no regional logistics hub serves PIN ${currentSelectedAddress?.pincode || deliveryPincode || ''}.`
                              : `Direct parcel dispatch to your shipping address via ${hubDetails?.defaultCourierPartner || 'Blue Dart Express'}.`}
                          </p>
                        </div>
                        <div className={`fulfillment-card-footer ${isNoHubAvailable ? 'accent-error' : isFreeDeliveryEligible ? 'accent-green' : 'accent-warning'}`}>
                          {isNoHubAvailable
                            ? '✗ Delivery unavailable for this PIN'
                            : isFreeDeliveryEligible
                              ? '✓ Free Delivery eligible (Order above ₹ 4,500.00)'
                              : `• Orders below ₹4,500 incur standard ₹150 delivery fee (Add ₹ ${(4500 - subtotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })} for FREE)`}
                        </div>
                      </div>

                      {/* Option 2: Direct Hub Store Pickup (Self-Pickup) */}
                      {(() => {
                        const isPickupDisabled = Boolean(isNoHubAvailable || (hubDetails && !hubDetails.found));
                        const isPickupSelected = fulfillmentType === 'STORE_PICKUP' && !isPickupDisabled;
                        return (
                          <div
                            onClick={() => {
                              if (!isPickupDisabled) {
                                setFulfillmentType('STORE_PICKUP');
                              }
                            }}
                            className={`fulfillment-option-card ${isPickupSelected ? 'selected' : ''} ${isPickupDisabled ? 'disabled' : ''}`}
                          >
                            <div>
                              <div className="fulfillment-card-top">
                                <div className="fulfillment-title-wrap">
                                  <input
                                    type="radio"
                                    name="fulfillmentMethod"
                                    className="fulfillment-radio"
                                    disabled={isPickupDisabled}
                                    checked={isPickupSelected}
                                    onChange={() => {
                                      if (!isPickupDisabled) setFulfillmentType('STORE_PICKUP');
                                    }}
                                  />
                                  <Store size={18} color={isPickupDisabled ? '#94a3b8' : isPickupSelected ? '#0077c8' : '#64748b'} />
                                  <strong>Direct Hub Pickup (Self-Pickup)</strong>
                                </div>
                                <span className={`fulfillment-badge ${isPickupDisabled ? 'fulfillment-badge-unavailable' : 'fulfillment-badge-free'}`}>
                                  {isPickupDisabled ? 'UNAVAILABLE IN PIN' : 'FREE - ₹0 FEE'}
                                </span>
                              </div>
                              <p className="fulfillment-card-desc">
                                {isPickupDisabled
                                  ? `No physical hub counter in PIN ${currentSelectedAddress?.pincode || deliveryPincode || ''}. Hub pickup is unavailable.`
                                  : 'Collect directly from your regional logistics hub. Hub distributor packs items & holds for pickup.'}
                              </p>
                            </div>
                            <div className={`fulfillment-card-footer ${isPickupDisabled ? 'accent-error' : 'accent-green'}`}>
                              {isPickupDisabled
                                ? '✗ In-store pickup unavailable for this PIN'
                                : '✓ No delivery fee required • Present product invoice / Order ID at counter to collect parcel.'}
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Prominent Alert Banner when Location Has No Hub (Both Delivery & Pickup Blocked) */}
                    {isNoHubAvailable && (
                      <div style={{
                        marginTop: '16px',
                        padding: '16px 18px',
                        background: '#fef2f2',
                        border: '1.5px solid #fecaca',
                        borderRadius: '10px'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                          <AlertCircle size={20} color="#dc2626" />
                          <strong style={{ fontSize: '14px', color: '#991b1b' }}>
                            Delivery &amp; Pickup Unavailable for PIN {currentSelectedAddress?.pincode || deliveryPincode || ''}
                          </strong>
                        </div>
                        <p style={{ margin: 0, fontSize: '13px', color: '#7f1d1d', lineHeight: 1.55 }}>
                          Sorry, Atomy India currently does not have a regional logistics hub serving PIN <strong>{currentSelectedAddress?.pincode || deliveryPincode || ''}</strong>. Both <strong>Doorstep Courier Delivery</strong> and <strong>Direct Hub Pickup</strong> are fulfilled through designated regional logistics hubs. Please change your delivery address or choose a serviceable location to place your order.
                        </p>
                      </div>
                    )}

                    {/* Store Pickup Hub Info Notice Banner with Full Distributor / Sub-Admin Details */}
                    {!isNoHubAvailable && fulfillmentType === 'STORE_PICKUP' && (
                      hubDetails && !hubDetails.found ? (
                        <div style={{
                          marginTop: '16px',
                          padding: '16px 18px',
                          background: '#fffbeb',
                          border: '1.5px solid #fde68a',
                          borderRadius: '10px'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                            <AlertCircle size={18} color="#d97706" />
                            <strong style={{ fontSize: '13.5px', color: '#92400e' }}>
                              No Local Pickup Counter in PIN {currentSelectedAddress?.pincode || deliveryPincode || localStorage.getItem('atomy_customer_delivery_pincode')}
                            </strong>
                          </div>
                          <p style={{ margin: 0, fontSize: '12.5px', color: '#78350f', lineHeight: 1.5 }}>
                            Each distributor hub exclusively serves strictly one assigned PIN code. There is no physical hub counter in PIN <strong>{currentSelectedAddress?.pincode || deliveryPincode || localStorage.getItem('atomy_customer_delivery_pincode')}</strong>. Please choose a serviceable location.
                          </p>
                        </div>
                      ) : (
                        <div style={{
                          marginTop: '16px',
                          padding: '16px 18px',
                          background: '#f0fdf4',
                          border: '1.5px solid #86efac',
                          borderRadius: '10px'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                            <CheckCircle2 size={18} color="#16a34a" />
                            <strong style={{ fontSize: '13.5px', color: '#14532d' }}>
                              Direct Hub Pickup Active: Free Self-Collection (₹0 Delivery Fee)
                            </strong>
                          </div>

                          {/* Hub Address & Sub-Admin Contact Card */}
                          <div style={{
                            background: '#ffffff',
                            border: '1px solid #bbf7d0',
                            borderRadius: '8px',
                            padding: '14px 16px',
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                            gap: '14px'
                          }}>
                            {/* Hub Details */}
                            <div>
                              <span style={{ fontSize: '11px', textTransform: 'uppercase', color: '#16a34a', fontWeight: 700, letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <Store size={13} /> Designated Regional Hub
                              </span>
                              <h4 style={{ margin: '4px 0 6px', fontSize: '14px', color: '#0f172a', fontWeight: 700 }}>
                                {hubDetails?.hubName || 'Designated Regional Hub'}
                              </h4>
                              <p style={{ margin: 0, fontSize: '12px', color: '#475569', lineHeight: 1.5, display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                                <MapPin size={14} color="#08267e" style={{ flexShrink: 0, marginTop: '2px' }} />
                                <span>{hubDetails?.hubAddress || 'Regional Logistics Hub Counter'}</span>
                              </p>
                            </div>

                            {/* Hub Manager / Sub-Admin Contact */}
                            <div style={{ borderLeft: '1px solid #f1f5f9', paddingLeft: '14px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '11px', textTransform: 'uppercase', color: '#08267e', fontWeight: 700, letterSpacing: '0.5px' }}>
                                  Distributor / Hub Manager
                                </span>
                                {hubDetails?.isSubstituteActive && (
                                  <span style={{
                                    fontSize: '10px',
                                    fontWeight: 700,
                                    color: '#059669',
                                    background: '#ecfdf5',
                                    border: '1px solid #a7f3d0',
                                    padding: '1px 6px',
                                    borderRadius: '4px',
                                    letterSpacing: '0.3px',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px'
                                  }}>
                                    ⚡ Acting Manager
                                  </span>
                                )}
                              </div>
                              <h5 style={{ margin: '4px 0 6px', fontSize: '13.5px', color: '#1e293b', fontWeight: 600 }}>
                                {hubDetails?.contactPerson || 'Hub Manager'}
                              </h5>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '12px', color: '#334155' }}>
                                <a
                                  href={`tel:${(hubDetails?.phone || '+91 1800 123 4567').replace(/\s+/g, '')}`}
                                  style={{
                                    color: '#08267e',
                                    textDecoration: 'none',
                                    fontWeight: 600,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px'
                                  }}
                                  title="Click to call regional hub distributor"
                                >
                                  <Phone size={13} /> {hubDetails?.phone || '+91 1800 123 4567'}
                                </a>
                                <span style={{ color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11.5px' }}>
                                  <Clock size={13} /> {hubDetails?.operatingHours || 'Mon – Sat: 9:30 AM – 7:30 PM'}
                                </span>
                                {hubDetails?.isSubstituteActive && hubDetails?.primaryManagerName && (
                                  <span style={{ color: '#b45309', fontSize: '11px', fontWeight: 500, marginTop: '2px' }}>
                                    (Relief Standby — Primary: {hubDetails.primaryManagerName} on leave)
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <p style={{ margin: '12px 0 0', fontSize: '12px', color: '#15803d', lineHeight: 1.45 }}>
                            ℹ️ The hub distributor will pack your products and keep them ready. Present your <strong>Product Invoice</strong> or <strong>Order ID</strong> at the hub counter to collect your parcel.
                          </p>
                        </div>
                      )
                    )}
                  </div>
                </div>

                {/* Section 3: Delivery Address / Contact Information */}
                <div className="sheet-card">
                  <div className="sheet-card-header" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                    <div className="card-header-title">
                      {fulfillmentType === 'STORE_PICKUP' ? (
                        <>
                          <Store size={20} color="#08267e" />
                          <span>Customer Contact &amp; Pickup Verification Details</span>
                        </>
                      ) : (
                        <>
                          <Truck size={20} color="#08267e" />
                          <span>Delivery Address (Doorstep Courier Delivery)</span>
                        </>
                      )}
                    </div>
                    {fulfillmentType === 'COURIER_DELIVERY' && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        {addresses.length > 1 && (
                          <button
                            type="button"
                            className="btn-change-address-outline"
                            onClick={() => {
                              const nextAddr = addresses.find(a => a.id !== selectedAddressId) || addresses[0];
                              if (nextAddr && window.confirm(`Change delivery address to ${nextAddr.recipientName || nextAddr.fullName || 'this address'} (${nextAddr.city} - ${nextAddr.pincode})?`)) {
                                setSelectedAddressId(nextAddr.id);
                              }
                            }}
                          >
                            Change Address
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-add-new-address"
                          onClick={handleOpenAddAddress}
                        >
                          <Plus size={16} />
                          <span>Add New Address</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="sheet-card-body">
                    {/* Notice when selected delivery PIN has out of stock items */}
                    {hasOutOfDeliveryItems && deliveryPincode && (
                      <div className="sheet-address-stock-warning-banner">
                        <AlertTriangle size={18} color="#dc2626" style={{ flexShrink: 0 }} />
                        <div className="warning-content">
                          <strong>Delivery Stock Notice for PIN {deliveryPincode}</strong>
                          <p>
                            {outOfDeliveryItems.length === 1
                              ? `This item is not in stock for delivery to PIN ${deliveryPincode}. Please select another address or remove the item.`
                              : `Some items in your cart are not in stock for delivery to PIN ${deliveryPincode}. Please select another address or remove them to proceed.`}
                          </p>
                        </div>
                      </div>
                    )}

                    {addresses.length === 0 ? (
                      <div className="no-addresses-empty-state">
                        <MapPin size={42} className="no-addr-icon" />
                        <h3 className="no-addr-title">No Delivery Address Added Yet</h3>
                        <p className="no-addr-desc">
                          Please enter your doorstep delivery address to complete your order smoothly.
                        </p>
                        <div className="no-addr-btn-group">
                          <button
                            type="button"
                            className="btn-add-new-address"
                            onClick={handleOpenAddAddress}
                          >
                            <Plus size={16} />
                            <span>Add New Address</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="saved-addresses-grid">
                        {addresses.map((addr) => {
                          const isSelected = addr.id === selectedAddressId;

                          return (
                            <div
                              key={addr.id}
                              className={`address-card ${isSelected ? 'selected' : ''}`}
                              onClick={() => setSelectedAddressId(addr.id)}
                            >
                              <div className="address-card-top">
                                <div className="address-card-radio-wrap">
                                  <input
                                    type="radio"
                                    name="selectedDeliveryAddress"
                                    checked={isSelected}
                                    onChange={() => setSelectedAddressId(addr.id)}
                                  />
                                  <span className="address-tag-badge">
                                    {(addr.tag || addr.type) === 'Home' && <Home size={13} />}
                                    {(addr.tag || addr.type) === 'Office' && <Briefcase size={13} />}
                                    {addr.tag || addr.type || 'Home'}
                                  </span>
                                  {addr.isDefault && (
                                    <span className="default-pill-badge">Default</span>
                                  )}
                                </div>

                                <div className="address-card-actions">
                                  <button
                                    type="button"
                                    className="btn-edit-address-icon"
                                    onClick={(e) => handleOpenEditAddress(addr, e)}
                                    title="Edit this address"
                                    aria-label="Edit this address"
                                  >
                                    <Edit2 size={16} />
                                  </button>

                                  <button
                                    type="button"
                                    className="btn-remove-address-btn"
                                    onClick={(e) => handleDeleteAddress(addr.id, e)}
                                    title="Remove this address"
                                    aria-label="Remove this address"
                                  >
                                    <Trash2 size={16} color="#dc2626" />
                                  </button>
                                </div>
                              </div>

                              <div className="address-recipient-info">
                                <strong className="recipient-name-bold">{addr.recipientName || addr.fullName || addr.name || 'Customer'}</strong>
                                {(addr.recipientPhone || addr.phone || addr.mobile) && (
                                  <span className="recipient-phone-num">+91 {addr.recipientPhone || addr.phone || addr.mobile}</span>
                                )}
                                {addr.alternatePhone && (
                                  <span className="recipient-alt-phone">(Alt: +91 {addr.alternatePhone})</span>
                                )}
                              </div>

                              <div className="address-full-text">
                                {(addr.addressLine1 || addr.street || addr.address) && (
                                  <p className="address-line-text">{addr.addressLine1 || addr.street || addr.address}</p>
                                )}
                                {addr.addressLine2 && <p className="address-line-text">{addr.addressLine2}</p>}
                                {addr.landmark && (
                                  <p className="address-landmark-text">Landmark: {addr.landmark}</p>
                                )}
                                <p className="address-city-state">
                                  <strong>{addr.city}</strong>, {addr.state} — <strong className="pin-text">{addr.pincode}</strong>
                                </p>
                                {addr.deliveryMessage && (
                                  <p className="address-note-text">
                                    <em>Note: {addr.deliveryMessage}</em>
                                  </p>
                                )}
                              </div>

                              <div className="address-card-footer">
                                {isSelected ? (
                                  <span className="selected-status-label">
                                    <CheckCircle2 size={15} />
                                    <span>Delivering to this address</span>
                                  </span>
                                ) : (
                                  <span className="click-to-deliver-hint">Click to deliver here</span>
                                )}

                                {!addr.isDefault && (
                                  <button
                                    type="button"
                                    className="btn-make-default"
                                    onClick={(e) => handleSetDefaultAddress(addr.id, e)}
                                  >
                                    Set as Default
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Sticky Summary Column */}
              <div className="sheet-sidebar-column">
                <div className="payment-summary-card">
                  <h3 className="summary-title">Payment Summary</h3>

                  <div className="summary-breakdown">
                    {/* Product Total with corner toggle arrow to show Base Price & GST breakdown */}
                    <div
                      className="summary-line product-total-summary-row"
                      onClick={() => setIsTaxBreakdownOpen(!isTaxBreakdownOpen)}
                      style={{ cursor: 'pointer', userSelect: 'none' }}
                      title="Click to view Base Price and GST breakdown"
                    >
                      <div className="product-total-label-with-arrow">
                        <span className="line-label">Product Total ({totalQty} items)</span>
                        <span className={`product-tax-toggle-btn ${isTaxBreakdownOpen ? 'open' : ''}`} aria-label="Toggle GST breakdown">
                          {isTaxBreakdownOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                        </span>
                      </div>
                      <span className="line-value">₹ {subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>

                    {/* Collapsible Base Price & GST Breakdown */}
                    {isTaxBreakdownOpen && (
                      <div className="summary-tax-breakdown-panel">
                        <div className="tax-subrow">
                          <span className="tax-sublabel">Base Price</span>
                          <span className="tax-subvalue">
                            ₹ {gstSummary.totalBase.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div className="tax-subrow">
                          <span className="tax-sublabel">GST (Included in price)</span>
                          <span className="tax-subvalue">
                            ₹ {gstSummary.totalGst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>
                    )}

                    {totalPV > 0 && (
                      <div className="summary-line pv-line">
                        <span className="line-label">Accumulated PV Points</span>
                        <span className="line-value pv-text">+{totalPV.toLocaleString('en-IN')} PV</span>
                      </div>
                    )}

                    <div className="summary-line">
                      <span className="line-label">
                        {fulfillmentType === 'STORE_PICKUP' ? 'Store Pickup Fee' : 'Doorstep Delivery Fee'}
                      </span>
                      <span className="line-value">
                        {shippingFee === 0 ? (
                          <span className="free-tag">FREE</span>
                        ) : (
                          `₹ ${shippingFee.toFixed(2)}`
                        )}
                      </span>
                    </div>

                    {fulfillmentType === 'STORE_PICKUP' ? (
                      <div className="free-shipping-note" style={{ background: '#ecfdf5', color: '#065f46', border: '1px solid #a7f3d0' }}>
                        <CheckCircle2 size={13} color="#10b981" />
                        <span>Direct Hub Store Pickup Selected: Zero Delivery Fee (Collect with Invoice)</span>
                      </div>
                    ) : shippingFee === 0 ? (
                      <div className="free-shipping-note">
                        <CheckCircle2 size={13} color="#10b981" />
                        <span>
                          {subtotal >= 4500
                            ? 'Free Delivery Applied (Order above ₹ 4,500.00)'
                            : hasFreeDeliveryProduct
                              ? 'Free Delivery Applied (Eligible Item in Order)'
                              : 'Free Delivery Applied'}
                        </span>
                      </div>
                    ) : (
                      <div className="standard-shipping-note" style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#d97706', fontWeight: 600 }}>
                        <Truck size={13} color="#d97706" />
                        <span>Standard Delivery Fee: ₹ 150.00 (Add ₹ {(4500 - subtotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })} more for Free Delivery)</span>
                      </div>
                    )}

                    {/* Live Estimated Delivery Date Row in Summary */}
                    <div className="summary-line delivery-estimate-row">
                      <span className="line-label">
                        <Truck size={14} color="#08267e" style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                        Estimated Delivery
                      </span>
                      <span className="line-value delivery-date-highlight">
                        {estimatedDeliveryInfo.dateRange}
                      </span>
                    </div>
                    <div className="summary-delivery-subtext">
                      Expected delivery within {hubDetails?.deliveryDuration || estimatedDeliveryInfo.timeFrame}
                    </div>

                    {/* Applied Coupon Discount Row */}
                    {appliedCoupon && (
                      <div className="summary-line coupon-applied-row">
                        <span className="line-label">
                          <Ticket size={13} color="#16a34a" style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                          Coupon Discount ({appliedCoupon.code})
                        </span>
                        <span className="line-value coupon-discount-value">
                          {appliedCoupon.discountType === 'FREE_SHIPPING' ? 'FREE DELIVERY' : `- ₹ ${couponDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
                        </span>
                      </div>
                    )}

                    {/* Apply Coupon / Promo Code Widget */}
                    <div className="summary-coupon-widget">
                      {!appliedCoupon ? (
                        <>
                          <div
                            className="coupon-widget-toggle"
                            onClick={() => setIsCouponListOpen(!isCouponListOpen)}
                            title="Click to view available coupons saved by store admin"
                          >
                            <div className="coupon-widget-title">
                              <Ticket size={15} color="#08267e" />
                              <span>Apply Gift Coupon / Promo Code</span>
                            </div>
                            {availableCoupons.length > 0 && (
                              <span className="available-coupons-badge">
                                {availableCoupons.length} Available {isCouponListOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                              </span>
                            )}
                          </div>

                          <form
                            onSubmit={(e) => { e.preventDefault(); handleApplyCouponCode(); }}
                            className="coupon-input-form"
                          >
                            <input
                              type="text"
                              placeholder="Enter coupon code (e.g. FESTIVE500)"
                              value={couponCodeInput}
                              onChange={(e) => setCouponCodeInput(e.target.value)}
                              className="coupon-text-input"
                            />
                            <button
                              type="submit"
                              className="coupon-submit-btn"
                              disabled={isApplyingCoupon || !couponCodeInput.trim()}
                            >
                              {isApplyingCoupon ? '...' : 'Apply'}
                            </button>
                          </form>

                          {couponError && <div className="coupon-feedback error">{couponError}</div>}
                          {couponSuccess && <div className="coupon-feedback success">{couponSuccess}</div>}

                          {/* Available coupons saved/updated by Admin in database */}
                          {/* Available coupons saved/updated by Admin in database */}
                          {isCouponListOpen && availableCoupons.length > 0 && (
                            <div className="available-coupons-dropdown">
                              <div className="dropdown-label">Eligible Offers For Your Cart Items:</div>
                              <div className="dropdown-coupons-list">
                                {availableCoupons.map((cpn) => (
                                  <div key={cpn.id || cpn.code} className="available-coupon-chip">
                                    <div className="chip-left">
                                      <div className="chip-code-row">
                                        <span className="chip-code">{cpn.code}</span>
                                        <span className="chip-tag">{cpn.discount}</span>
                                        {cpn.firstOrderOnly && (
                                          <span className="chip-scope-badge" style={{ background: '#dcfce7', color: '#15803d', fontSize: '10px', padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>
                                            1st Order
                                          </span>
                                        )}
                                        {cpn.targetProduct === 'HEMOHIM' && (
                                          <span className="chip-scope-badge" style={{ background: '#fef3c7', color: '#b45309', fontSize: '10px', padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>
                                            HemoHIM
                                          </span>
                                        )}
                                      </div>
                                      <span className="chip-title">{cpn.title}</span>
                                      {cpn.minOrderValue > 0 && (
                                        <span className="chip-min">Min order: ₹{cpn.minOrderValue.toLocaleString('en-IN')}</span>
                                      )}
                                    </div>
                                    <button
                                      type="button"
                                      className="chip-apply-btn"
                                      onClick={() => handleApplyCouponCode(cpn.code)}
                                    >
                                      Apply
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {isCouponListOpen && availableCoupons.length === 0 && (
                            <div className="available-coupons-dropdown">
                              <div style={{ padding: '12px', fontSize: '12.5px', color: '#64748b', textAlign: 'center' }}>
                                No coupons currently match your cart items.
                                <div style={{ fontSize: '11px', marginTop: '4px', color: '#94a3b8' }}>
                                  HemoHIM offers require HemoHIM in cart. Welcome vouchers require first-time order.
                                </div>
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="applied-coupon-card">
                          <div className="applied-left">
                            <CheckCircle2 size={16} color="#16a34a" />
                            <div>
                              <div className="applied-code-row">
                                <strong>{appliedCoupon.code}</strong>
                                <span className="applied-tag">{appliedCoupon.discountDisplay}</span>
                              </div>
                              <div className="applied-desc">
                                {appliedCoupon.discountType === 'FREE_SHIPPING'
                                  ? 'Free delivery waived for your entire order'
                                  : `You saved ₹ ${couponDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2 })} on this order`}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="coupon-remove-btn"
                            onClick={handleRemoveCoupon}
                            title="Remove coupon"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="summary-divider"></div>

                    <div className="summary-grand-total">
                      <div className="grand-label">
                        <span>Total Payment Amount</span>
                        <small>(Inclusive of GST)</small>
                      </div>
                      <div className="grand-amount">
                        ₹ {grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </div>
                    </div>
                  </div>

                  {/* Consent Checkbox */}
                  <div className="consent-agreements">
                    <label className="consent-checkbox-row">
                      <input
                        type="checkbox"
                        checked={agreedTerms}
                        onChange={(e) => setAgreedTerms(e.target.checked)}
                      />
                      <span>I confirm the items and doorstep delivery address details.</span>
                    </label>
                  </div>

                  {/* Out of Delivery / Stock Alert Banner */}
                  {hasOutOfDeliveryItems && (
                    <div className="sheet-stock-alert-callout">
                      <AlertTriangle size={20} color="#dc2626" style={{ flexShrink: 0 }} />
                      <div className="alert-callout-text">
                        <strong>Stock Notice (PIN: {deliveryPincode || 'Delivery Area'})</strong>
                        <span>
                          {outOfDeliveryItems.length === 1
                            ? `This item is not in stock for delivery to PIN ${deliveryPincode}. Please select another address or remove the item.`
                            : `These items are not in stock for delivery to PIN ${deliveryPincode}. Please select another address or remove the item.`}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Proceed to Payment CTA */}
                  <button
                    type="button"
                    className="place-order-submit-btn"
                    onClick={handleProceedToPayment}
                    disabled={!currentSelectedAddress || !agreedTerms || cartItems.length === 0 || hasOutOfDeliveryItems || isNoHubAvailable}
                    style={(hasOutOfDeliveryItems || isNoHubAvailable) ? { background: '#94a3b8', cursor: 'not-allowed' } : {}}
                  >
                    <span>
                      {isNoHubAvailable
                        ? 'Delivery Unavailable - Change Delivery Address'
                        : hasOutOfDeliveryItems
                          ? 'Adjust Out of Stock Items'
                          : 'Proceed to Payment'}
                    </span>
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
            </div>

            {/* Popular Best-Selling Products Row on Order Review Page */}
            <section className="quick-order-best-section">
              <div className="best-section-header">
                <div className="best-section-header-left">
                  <div className="best-badge">
                    <Sparkles size={16} />
                    <span>Customer Favorites</span>
                  </div>
                  <h2 className="best-section-title">Most Popular Atomy Products</h2>
                  <p className="best-section-subtitle">
                    Add genuine Korean health, skincare, and daily care bestsellers to your order with 1-click.
                  </p>
                </div>
              </div>

              <div className="bestsellers-cards-grid">
                {popularBestsellers.map((prod, idx) => {
                  const pricing = calculateProductPricing(prod, isMember);
                  return (
                    <div key={prod.id} className="bestseller-item-card">
                      <div className="bestseller-card-top-tag">
                        <span className="rank-number">#{prod.rank || idx + 1}</span>
                        <span className="tag-label">{prod.tags?.[0] || prod.tag || 'Popular'}</span>
                      </div>

                      <div
                        className="bestseller-img-wrap"
                        onClick={() => onProductClick && onProductClick(prod)}
                        title="Click to view product"
                      >
                        <img
                          src={prod.image}
                          alt={prod.name}
                          className="bestseller-card-img"
                          onError={(e) => { e.target.src = 'https://image.atomy.com/IN/goods/D00101/org/085/260326000051085.jpg?w=480&h=480'; }}
                        />
                      </div>

                      <div className="bestseller-card-info">
                        <h4
                          className="bestseller-card-name"
                          onClick={() => onProductClick && onProductClick(prod)}
                        >
                          {prod.name}
                        </h4>

                        <div className="bestseller-pricing-row">
                          <span className="bestseller-price">
                            ₹ {pricing.activePrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            {isMember && <span style={{ fontSize: '11px', color: '#059669', marginLeft: '5px', fontWeight: '700' }}>DP</span>}
                          </span>
                          <span className="bestseller-pv">{(pricing.pv || prod.pv || 2000).toLocaleString()} PV</span>
                        </div>

                        <button
                          type="button"
                          className="btn-quick-add-bestseller"
                          onClick={() => handleQuickAddBestseller(prod)}
                        >
                          <Plus size={15} />
                          <span>Quick Add</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        ) : step === 'payment' ? (
          /* =========================================================================
             STEP 03: Dedicated Modern Payment Gateway Page (Matching User Screenshot)
             ========================================================================= */
          <div className="payment-gateway-page animate-fade">
            {/* Top Navigation & Header Bar */}
            <div className="pg-top-header">
              <button
                type="button"
                className="pg-back-link-btn"
                onClick={() => {
                  setIsProcessing(false);
                  setIsPaymentExpired(false);
                  setExpiredModalOpen(false);
                  setStep('sheet');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                title="Cancel Payment and Return to Order Sheet"
              >
                <ArrowLeft size={22} className="pg-back-arrow" />
                <span className="pg-header-title">Cancel & Return</span>
              </button>

              <div className="pg-secure-badge-pill">
                <Lock size={15} className="pg-lock-icon" />
                <span>100% Secure</span>
              </div>
            </div>

            {/* 3-Column Main Payment Layout */}
            <div className="pg-three-column-grid">
              {/* ---------------------------------------------------------------
                  COLUMN 1: Left Payment Methods Selector
                  --------------------------------------------------------------- */}
              <div className="pg-methods-column">
                <div className="pg-methods-list">
                  {/* Option 1: UPI */}
                  <div
                    className={`pg-method-card ${paymentMethod === 'UPI' ? 'active' : ''}`}
                    onClick={() => setPaymentMethod('UPI')}
                  >
                    <div className="pg-method-icon-box">
                      <span className="pg-upi-text-badge">UPI</span>
                    </div>
                    <div className="pg-method-info">
                      <div className="pg-method-name">UPI</div>
                      <div className="pg-method-desc">Pay by any UPI app</div>
                    </div>
                  </div>

                  {/* Option 2: Credit / Debit / ATM Card */}
                  <div
                    className={`pg-method-card ${paymentMethod === 'CARD' ? 'active' : ''}`}
                    onClick={() => setPaymentMethod('CARD')}
                  >
                    <div className="pg-method-icon-box">
                      <CreditCard size={22} className="pg-icon-svg" />
                    </div>
                    <div className="pg-method-info">
                      <div className="pg-method-name">Credit / Debit / ATM Card</div>
                      <div className="pg-method-desc">Add and secure cards as per RBI guidelines</div>
                    </div>
                  </div>

                  {/* Option 3: Cash on Delivery */}
                  <div
                    className={`pg-method-card ${paymentMethod === 'COD' ? 'active' : ''}`}
                    onClick={() => setPaymentMethod('COD')}
                  >
                    <div className="pg-method-icon-box">
                      <Banknote size={22} className="pg-icon-svg" />
                    </div>
                    <div className="pg-method-info">
                      <div className="pg-method-name">Cash on Delivery</div>
                      <div className="pg-method-desc">Pay cash upon parcel delivery</div>
                    </div>
                  </div>

                  {/* Option 4: Net Banking (Requested by user) */}
                  <div
                    className={`pg-method-card ${paymentMethod === 'NETBANKING' ? 'active' : ''}`}
                    onClick={() => setPaymentMethod('NETBANKING')}
                  >
                    <div className="pg-method-icon-box">
                      <Building2 size={22} className="pg-icon-svg" />
                    </div>
                    <div className="pg-method-info">
                      <div className="pg-method-name">Net Banking</div>
                      <div className="pg-method-desc">All major Indian banks supported</div>
                    </div>
                  </div>
                </div>

                {/* Delivery destination snapshot reminder */}
                {currentSelectedAddress && (
                  <div className="pg-delivery-destination-mini">
                    <div className="pg-dest-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Truck size={14} color="#08267e" />
                        <span>Shipping to: <strong>{currentSelectedAddress.recipientName || currentSelectedAddress.fullName || currentSelectedAddress.name || 'Customer'}</strong></span>
                      </div>
                      <button
                        type="button"
                        className="btn-change-address-mini"
                        onClick={() => {
                          setStep('sheet');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        Change Address
                      </button>
                    </div>
                    <p className="pg-dest-line">
                      {currentSelectedAddress.addressLine1 || currentSelectedAddress.street || currentSelectedAddress.address || 'Delivery Address'}, {currentSelectedAddress.city} - {currentSelectedAddress.pincode}
                    </p>
                    <div className="pg-delivery-eta-pill">
                      <Clock size={12} color="#08267e" />
                      <span>Est. Delivery: <strong>{estimatedDeliveryInfo.dateRange}</strong> ({estimatedDeliveryInfo.timeFrame})</span>
                    </div>
                  </div>
                )}
              </div>

              {/* ---------------------------------------------------------------
                  COLUMN 2: Center Interactive Payment Display
                  --------------------------------------------------------------- */}
              <div className="pg-center-column">
                {/* 2A: UPI SCAN QR AND PAY (Default from user screenshot) */}
                {paymentMethod === 'UPI' && (
                  <div className="pg-upi-center-wrapper animate-fade">
                    <div className="pg-center-header">
                      <h3 className="pg-center-title">Scan QR and Pay</h3>
                      <ChevronUp size={18} className="pg-collapse-icon" />
                    </div>

                    {/* QR Payment White Card */}
                    <div className="pg-qr-frame-card">
                      <div className="pg-qr-amount-header">
                        <span className="pg-qr-amount-label">AMOUNT</span>
                        <div className="pg-qr-amount-val">
                          ₹{(grandTotal > 0 ? grandTotal : 409).toLocaleString('en-IN')}
                        </div>
                      </div>

                      {/* Uploaded Google Pay UPI QR Code */}
                      <div className="pg-qr-code-graphic" style={{ position: 'relative' }}>
                        <img
                          src={customPaymentQr}
                          alt="Naveen 070 Google Pay UPI QR Code"
                          className="pg-custom-qr-image"
                          style={{
                            filter: qrTimer <= 0 ? 'blur(3px) grayscale(85%)' : 'none',
                            opacity: qrTimer <= 0 ? 0.35 : 1,
                            transition: 'all 0.3s ease'
                          }}
                        />
                        {qrTimer <= 0 && (
                          <div style={{
                            position: 'absolute',
                            inset: 0,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: 'rgba(255, 255, 255, 0.88)',
                            borderRadius: '12px',
                            padding: '12px',
                            textAlign: 'center'
                          }}>
                            <AlertTriangle size={34} color="#dc2626" />
                            <strong style={{ color: '#dc2626', fontSize: '13px', marginTop: '6px' }}>QR Code Expired</strong>
                            <span style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>Session timed out</span>
                          </div>
                        )}
                      </div>

                      {/* UPI Brand Logos Bar */}
                      <div className="pg-upi-apps-logo-row">
                        {/* GPay */}
                        <div className="pg-upi-app-badge gpay" title="Google Pay">
                          <svg viewBox="0 0 40 40" width="28" height="28">
                            <rect width="40" height="40" rx="20" fill="#ffffff" />
                            <path d="M28 20.2c0-.7-.06-1.3-.18-1.9H20v3.7h4.6c-.2 1.1-.8 2-1.7 2.6v2.2h2.8c1.6-1.5 2.6-3.8 2.6-6.6z" fill="#4285F4" />
                            <path d="M20 28.5c2.3 0 4.2-.8 5.7-2.1l-2.8-2.2c-.8.5-1.8.8-2.9.8-2.2 0-4.1-1.5-4.8-3.5h-2.9v2.3c1.4 2.8 4.3 4.7 7.7 4.7z" fill="#34A853" />
                            <path d="M15.2 21.5c-.2-.6-.3-1.2-.3-1.9s.1-1.3.3-1.9v-2.3h-2.9c-.6 1.2-1 2.6-1 4.2s.4 3 1 4.2l2.9-2.3z" fill="#FBBC05" />
                            <path d="M20 14.7c1.3 0 2.4.4 3.3 1.3l2.5-2.5c-1.5-1.4-3.5-2.3-5.8-2.3-3.4 0-6.3 1.9-7.7 4.7l2.9 2.3c.7-2 2.6-3.5 4.8-3.5z" fill="#EA4335" />
                          </svg>
                        </div>

                        {/* PhonePe */}
                        <div className="pg-upi-app-badge phonepe" title="PhonePe">
                          <svg viewBox="0 0 40 40" width="28" height="28">
                            <rect width="40" height="40" rx="20" fill="#5f259f" />
                            <text x="20" y="27" fontSize="22" fontWeight="900" fill="#ffffff" textAnchor="middle" fontFamily="sans-serif">पे</text>
                          </svg>
                        </div>

                        {/* Paytm */}
                        <div className="pg-upi-app-badge paytm" title="Paytm">
                          <svg viewBox="0 0 40 40" width="28" height="28">
                            <rect width="40" height="40" rx="6" fill="#002e6e" />
                            <text x="20" y="25" fontSize="11" fontWeight="900" fill="#00b9f5" textAnchor="middle" fontFamily="sans-serif">paytm</text>
                          </svg>
                        </div>

                        {/* BHIM UPI */}
                        <div className="pg-upi-app-badge bhim" title="BHIM UPI">
                          <svg viewBox="0 0 40 40" width="28" height="28">
                            <rect width="40" height="40" rx="6" fill="#005a9c" />
                            <path d="M12 28l12-16v8l-6 8z" fill="#f47920" />
                            <path d="M28 12l-12 16v-8l6-8z" fill="#00a859" />
                          </svg>
                        </div>
                      </div>

                      <div className="pg-upi-or-text">or any other UPI app</div>
                    </div>

                    {/* QR Countdown Timer */}
                    <div className="pg-qr-timer-block">
                      <div className="pg-qr-timer-text">
                        {qrTimer <= 0 ? (
                          <strong style={{ color: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}>
                            <AlertTriangle size={15} color="#dc2626" /> QR Code Expired (00:00)
                          </strong>
                        ) : (
                          <span>QR valid for <strong style={{ color: qrTimer <= 60 ? '#dc2626' : '#0f172a' }}>{formatTimer(qrTimer)}</strong> minutes</span>
                        )}
                      </div>
                      <div className="pg-qr-progress-track">
                        <div
                          className="pg-qr-progress-bar"
                          style={{
                            width: `${Math.max(0, Math.min(100, (qrTimer / 272) * 100))}%`,
                            background: qrTimer <= 60 ? '#ef4444' : '#2563eb'
                          }}
                        ></div>
                      </div>
                    </div>

                    {/* Security Notice */}
                    <p className="pg-qr-notice">
                      {qrTimer <= 0
                        ? 'This payment session has timed out. Any in-progress transaction has been cancelled.'
                        : 'Do not hit back or close this screen until the transaction is complete'}
                    </p>

                    {/* Instant Complete / Verify CTA */}
                    <div className="pg-upi-actions-row">
                      <button
                        type="button"
                        className={`pg-btn-verify-pay ${qrTimer <= 0 ? 'btn-payment-expired' : ''}`}
                        onClick={qrTimer <= 0 ? handleReturnFromExpiredPayment : handlePlaceOrder}
                        disabled={isProcessing}
                      >
                        {isProcessing ? (
                          <span className="pg-btn-spinner-row">
                            <Loader2 size={18} className="animate-spin" />
                            <span>Verifying UPI Payment...</span>
                          </span>
                        ) : qrTimer <= 0 ? (
                          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                            <AlertCircle size={17} />
                            <span>QR Code Expired — Return to Order Sheet</span>
                          </span>
                        ) : (
                          <span>I Have Completed UPI Payment (₹{(grandTotal > 0 ? grandTotal : 409).toLocaleString('en-IN')})</span>
                        )}
                      </button>

                      {/* Optional UPI ID Manual Input Toggle */}
                      <button
                        type="button"
                        className="pg-btn-toggle-vpa"
                        onClick={() => setCustomUpiMode(!customUpiMode)}
                      >
                        {customUpiMode ? 'Hide UPI ID Entry' : 'Or pay using Virtual UPI ID / VPA'}
                      </button>

                      {customUpiMode && (
                        <div className="pg-custom-vpa-box animate-fade">
                          <label>Enter Your UPI ID (Google Pay, PhonePe, BHIM, etc.)</label>
                          <div className="pg-vpa-input-row">
                            <input
                              type="text"
                              value={upiId}
                              onChange={(e) => setUpiId(e.target.value)}
                              placeholder="e.g. mobile@okhdfcbank or user@paytm"
                              className="pg-vpa-input"
                            />
                            <button
                              type="button"
                              className="pg-vpa-pay-btn"
                              onClick={handlePlaceOrder}
                              disabled={!upiId.trim() || isProcessing}
                            >
                              Send Request
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 2B: CREDIT / DEBIT / ATM CARD */}
                {paymentMethod === 'CARD' && (
                  <div className="pg-subform-center-card animate-fade">
                    <div className="pg-center-header">
                      <h3 className="pg-center-title">Credit / Debit / ATM Card</h3>
                      <ChevronUp size={18} className="pg-collapse-icon" />
                    </div>

                    <div className="pg-card-form-body">
                      <div className="pg-form-group">
                        <label>Card Number</label>
                        <div className="pg-card-input-wrap">
                          <input
                            type="text"
                            value={cardNumber}
                            onChange={(e) => {
                              const v = e.target.value.replace(/\D/g, '').slice(0, 16);
                              setCardNumber(v.replace(/(\d{4})/g, '$1 ').trim());
                            }}
                            placeholder="XXXX XXXX XXXX XXXX"
                            className="pg-input mono"
                          />
                          <div className="pg-card-type-logos">
                            <span className="card-badge visa">VISA</span>
                            <span className="card-badge master">Mastercard</span>
                            <span className="card-badge rupay">RuPay</span>
                          </div>
                        </div>
                      </div>

                      <div className="pg-form-row-two">
                        <div className="pg-form-group">
                          <label>Valid Thru (MM/YY)</label>
                          <input
                            type="text"
                            value={cardExpiry}
                            onChange={(e) => {
                              let v = e.target.value.replace(/\D/g, '').slice(0, 4);
                              if (v.length >= 3) v = `${v.slice(0, 2)}/${v.slice(2)}`;
                              setCardExpiry(v);
                            }}
                            placeholder="MM/YY"
                            className="pg-input mono"
                          />
                        </div>

                        <div className="pg-form-group">
                          <label>CVV / CVC</label>
                          <input
                            type="password"
                            maxLength={4}
                            value={cardCvv}
                            onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                            placeholder="3 or 4 digits"
                            className="pg-input mono"
                          />
                        </div>
                      </div>

                      <div className="pg-form-group">
                        <label>Name on Card</label>
                        <input
                          type="text"
                          value={cardHolder}
                          onChange={(e) => setCardHolder(e.target.value)}
                          placeholder="Name as printed on your card"
                          className="pg-input"
                        />
                      </div>

                      <label className="pg-rbi-checkbox-row">
                        <input
                          type="checkbox"
                          checked={saveCardRbi}
                          onChange={(e) => setSaveCardRbi(e.target.checked)}
                        />
                        <span>Securely tokenize & save this card as per RBI guidelines</span>
                      </label>

                      <button
                        type="button"
                        className={`pg-btn-verify-pay ${qrTimer <= 0 ? 'btn-payment-expired' : ''}`}
                        onClick={qrTimer <= 0 ? handleReturnFromExpiredPayment : handlePlaceOrder}
                        disabled={isProcessing}
                        style={{ marginTop: '14px' }}
                      >
                        {isProcessing ? (
                          <span className="pg-btn-spinner-row">
                            <Loader2 size={18} className="animate-spin" />
                            <span>Authorizing Card Payment...</span>
                          </span>
                        ) : qrTimer <= 0 ? (
                          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                            <AlertCircle size={17} />
                            <span>Session Expired — Return to Order Sheet</span>
                          </span>
                        ) : (
                          <span>Pay ₹{(grandTotal > 0 ? grandTotal : 409).toLocaleString('en-IN')}</span>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* 2C: CASH ON DELIVERY */}
                {paymentMethod === 'COD' && (
                  <div className="pg-subform-center-card animate-fade">
                    <div className="pg-center-header">
                      <h3 className="pg-center-title">Cash on Delivery</h3>
                      <ChevronUp size={18} className="pg-collapse-icon" />
                    </div>

                    <div className="pg-cod-body">
                      <div className="pg-cod-icon-highlight">
                        <Banknote size={44} color="#10b981" />
                      </div>
                      <h4 className="pg-cod-heading">Pay at Your Doorstep</h4>
                      <p className="pg-cod-info">
                        You can pay with cash or ask the courier executive for their UPI QR code upon parcel arrival.
                      </p>

                      <div className="pg-cod-bullet-box">
                        <div className="pg-cod-bullet">
                          <CheckCircle2 size={16} color="#10b981" />
                          <span>Exact change is recommended for faster handover</span>
                        </div>
                        <div className="pg-cod-bullet">
                          <CheckCircle2 size={16} color="#10b981" />
                          <span>Official courier tax invoice provided upon delivery</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="pg-btn-verify-pay"
                        onClick={handlePlaceOrder}
                        disabled={isProcessing}
                        style={{ marginTop: '20px' }}
                      >
                        {isProcessing ? (
                          <span className="pg-btn-spinner-row">
                            <Loader2 size={18} className="animate-spin" />
                            <span>Confirming Cash on Delivery Order...</span>
                          </span>
                        ) : (
                          <span>Confirm Order with Cash on Delivery (₹{(grandTotal > 0 ? grandTotal : 409).toLocaleString('en-IN')})</span>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* 2D: NET BANKING (Requested by user) */}
                {paymentMethod === 'NETBANKING' && (
                  <div className="pg-subform-center-card animate-fade">
                    <div className="pg-center-header">
                      <h3 className="pg-center-title">Net Banking</h3>
                      <ChevronUp size={18} className="pg-collapse-icon" />
                    </div>

                    <div className="pg-netbanking-body">
                      <div className="pg-nb-subtitle">Select Popular Indian Bank</div>
                      <div className="pg-banks-grid">
                        {[
                          { id: 'HDFC', name: 'HDFC Bank', code: 'HDFC' },
                          { id: 'ICICI', name: 'ICICI Bank', code: 'ICICI' },
                          { id: 'SBI', name: 'State Bank of India', code: 'SBI' },
                          { id: 'Axis Bank', name: 'Axis Bank', code: 'AXIS' },
                          { id: 'Kotak', name: 'Kotak Bank', code: 'KOTAK' },
                          { id: 'PNB', name: 'Punjab National Bank', code: 'PNB' }
                        ].map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            className={`pg-bank-btn ${selectedBank === b.id ? 'active' : ''}`}
                            onClick={() => setSelectedBank(b.id)}
                          >
                            <span className="pg-bank-badge-code">{b.code}</span>
                            <span className="pg-bank-name">{b.name}</span>
                          </button>
                        ))}
                      </div>

                      <div className="pg-form-group" style={{ marginTop: '18px' }}>
                        <label>Or Choose Other Bank</label>
                        <select
                          value={selectedBank}
                          onChange={(e) => setSelectedBank(e.target.value)}
                          className="pg-input"
                        >
                          <option value="HDFC">HDFC Bank</option>
                          <option value="ICICI">ICICI Bank</option>
                          <option value="SBI">State Bank of India</option>
                          <option value="Axis Bank">Axis Bank</option>
                          <option value="Kotak">Kotak Mahindra Bank</option>
                          <option value="PNB">Punjab National Bank</option>
                          <option value="Bank of Baroda">Bank of Baroda</option>
                          <option value="Canara Bank">Canara Bank</option>
                          <option value="Union Bank of India">Union Bank of India</option>
                          <option value="IndusInd Bank">IndusInd Bank</option>
                          <option value="Yes Bank">Yes Bank</option>
                          <option value="IDBI Bank">IDBI Bank</option>
                          <option value="Federal Bank">Federal Bank</option>
                        </select>
                      </div>

                      <button
                        type="button"
                        className={`pg-btn-verify-pay ${qrTimer <= 0 ? 'btn-payment-expired' : ''}`}
                        onClick={qrTimer <= 0 ? handleReturnFromExpiredPayment : handlePlaceOrder}
                        disabled={isProcessing}
                        style={{ marginTop: '20px' }}
                      >
                        {isProcessing ? (
                          <span className="pg-btn-spinner-row">
                            <Loader2 size={18} className="animate-spin" />
                            <span>Redirecting to {selectedBank}...</span>
                          </span>
                        ) : qrTimer <= 0 ? (
                          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                            <AlertCircle size={17} />
                            <span>Session Expired — Return to Order Sheet</span>
                          </span>
                        ) : (
                          <span>Pay via {selectedBank} (₹{(grandTotal > 0 ? grandTotal : 409).toLocaleString('en-IN')})</span>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* ---------------------------------------------------------------
                  COLUMN 3: Right Price Summary Panel (Matching User Screenshot)
                  --------------------------------------------------------------- */}
              <div className="pg-right-summary-column">
                <div className="pg-price-summary-card">
                  {/* MRP Line */}
                  <div className="pg-summary-row">
                    <span className="pg-sum-label">MRP (incl. of all taxes)</span>
                    <span className="pg-sum-value">₹{(subtotal > 0 ? subtotal : (grandTotal > 0 ? grandTotal : 409)).toLocaleString('en-IN')}</span>
                  </div>

                  {/* Applicable GST Line */}
                  {gstSummary.totalGst > 0 && (
                    <div className="pg-summary-nested-row" style={{ padding: '4px 0', fontSize: '12px', color: '#64748b' }}>
                      <span className="pg-nested-label">GST (Included in price)</span>
                      <span className="pg-nested-val" style={{ fontWeight: 600, color: '#334155' }}>
                        ₹{gstSummary.totalGst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  )}

                  {/* Fees Accordion (Matching screenshot) */}
                  <div className="pg-summary-section">
                    <div
                      className="pg-summary-section-head clickable"
                      onClick={() => setIsFeesOpen(!isFeesOpen)}
                    >
                      <span className="pg-sum-label">Doorstep Delivery</span>
                      {isFeesOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </div>
                    {isFeesOpen && (
                      <div className="pg-summary-nested-row">
                        <span className="pg-nested-label">Delivery Fee</span>
                        <span className="pg-nested-val" style={{ color: shippingFee === 0 ? '#10b981' : '#1e293b', fontWeight: 700 }}>
                          {shippingFee === 0 ? 'FREE' : `₹${shippingFee.toFixed(2)}`}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Applied Coupon in Payment Summary */}
                  {appliedCoupon && (
                    <div className="pg-summary-section" style={{ background: '#f0fdf4', padding: '10px 12px', borderRadius: '8px', margin: '8px 0', border: '1px solid #bbf7d0' }}>
                      <div className="pg-summary-nested-row" style={{ margin: 0 }}>
                        <span className="pg-nested-label" style={{ color: '#166534', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Ticket size={13} color="#16a34a" /> Coupon ({appliedCoupon.code})
                        </span>
                        <span className="pg-nested-val" style={{ color: '#15803d', fontWeight: 700 }}>
                          {appliedCoupon.discountType === 'FREE_SHIPPING' ? 'FREE DELIVERY' : `-₹${couponDiscount.toLocaleString('en-IN')}`}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Member PV Points info (Replacing coupon as requested) */}
                  {totalPV > 0 && (
                    <div className="pg-summary-section">
                      <div className="pg-summary-nested-row" style={{ marginTop: '6px' }}>
                        <span className="pg-nested-label" style={{ color: '#08267e', fontWeight: 600 }}>Atomy PV Points Earned</span>
                        <span className="pg-nested-val" style={{ color: '#08267e', fontWeight: 700 }}>+{totalPV.toLocaleString('en-IN')} PV</span>
                      </div>
                    </div>
                  )}

                  {/* Real Wallet Balance Deduction (Flipkart SuperCoin style) */}
                  {availableWalletBalance > 0 && (
                    <div className="pg-summary-section" style={{ background: '#f0fdf4', padding: '10px 12px', borderRadius: '8px', margin: '8px 0', border: '1px solid #bbf7d0' }}>
                      <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', margin: 0, width: '100%' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <input
                            type="checkbox"
                            checked={useWalletBalance}
                            onChange={(e) => setUseWalletBalance(e.target.checked)}
                            style={{ cursor: 'pointer', accentColor: '#16a34a' }}
                          />
                          <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#166534' }}>
                            Use Wallet Credit (Bal: ₹{availableWalletBalance.toLocaleString('en-IN')})
                          </span>
                        </div>
                        {useWalletBalance && walletDeduction > 0 && (
                          <span style={{ color: '#15803d', fontWeight: 700, fontSize: '13px' }}>
                            -₹{walletDeduction.toLocaleString('en-IN')}
                          </span>
                        )}
                      </label>
                    </div>
                  )}

                  {/* Estimated Delivery Row in Gateway Summary */}
                  <div className="pg-summary-section pg-eta-section">
                    <div className="pg-summary-nested-row pg-eta-row">
                      <span className="pg-nested-label">
                        <Truck size={13} color="#08267e" style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                        Estimated Delivery
                      </span>
                      <span className="pg-nested-val pg-eta-date-val">
                        {estimatedDeliveryInfo.dateRange}
                      </span>
                    </div>
                    <div className="pg-eta-transit-sub">
                      Arrival in {estimatedDeliveryInfo.timeFrame}
                    </div>
                  </div>

                  {/* Total Amount Blue Highlight Container (Matching screenshot) */}
                  <div className="pg-total-amount-box">
                    <span className="pg-total-label">Total Amount</span>
                    <span className="pg-total-val">₹{((useWalletBalance ? finalPayableTotal : grandTotal) > 0 ? (useWalletBalance ? finalPayableTotal : grandTotal) : 0).toLocaleString('en-IN')}</span>
                  </div>
                </div>

                {/* Secure Guarantee Footer */}
                <div className="pg-guarantee-strip">
                  <ShieldCheck size={16} color="#08267e" />
                  <span>Safe and Secure Payments. 100% Authentic Atomy Guarantee.</span>
                </div>
              </div>
            </div>

            {/* Payment Session Expired Modal */}
            {expiredModalOpen && (
              <div className="pg-expired-modal-overlay">
                <div className="pg-expired-modal-card animate-fade">
                  <div className="pg-expired-modal-icon">
                    <AlertTriangle size={36} color="#dc2626" />
                  </div>
                  <h3 className="pg-expired-modal-title">Payment Session Expired</h3>
                  <p className="pg-expired-modal-desc">
                    The payment time limit of <strong>4 minutes</strong> has ended without confirmation. To protect your security, any in-progress transaction has been safely cancelled.
                  </p>
                  <div className="pg-expired-redirect-countdown">
                    Auto-returning to Order Sheet in {expiredAutoRedirectSec}s...
                  </div>
                  <div className="pg-expired-modal-actions">
                    <button
                      type="button"
                      className="pg-expired-btn-primary"
                      onClick={handleReturnFromExpiredPayment}
                    >
                      Return to Order Sheet Now
                    </button>
                    <button
                      type="button"
                      className="pg-expired-btn-secondary"
                      onClick={handleRestartPaymentTimer}
                    >
                      <RotateCcw size={15} /> Restart Payment Window
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* =========================================================================
             STEP 04: Order Completed Success View
             ========================================================================= */
          <div className="order-completed-view animate-fade">
            <div className="completion-card">
              <div className="completion-icon-wrapper">
                <CheckCircle2 size={68} color="#10b981" />
              </div>

              <h2 className="completion-title">
                {placedOrderDetails?.fulfillmentType === 'STORE_PICKUP'
                  ? 'Store Pickup Order Confirmed!'
                  : ((placedOrderDetails?.paymentMethod || '').toLowerCase().includes('cash') || (placedOrderDetails?.paymentMethod || '').toLowerCase().includes('cod')
                    ? 'Cash on Delivery Order Confirmed!'
                    : 'Order Placed Successfully!')}
              </h2>
              <p className="completion-subtitle">
                {placedOrderDetails?.fulfillmentType === 'STORE_PICKUP'
                  ? 'Thank you for your order! Your items will be packed by your regional hub distributor with ₹0 delivery fee. Please present your product invoice or order number at the hub counter to collect your products.'
                  : ((placedOrderDetails?.paymentMethod || '').toLowerCase().includes('cash') || (placedOrderDetails?.paymentMethod || '').toLowerCase().includes('cod')
                    ? `Thank you for purchasing with Atomy India. Your order has been placed and is being prepared for doorstep dispatch. Payment of ₹${(placedOrderDetails?.grandTotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })} will be collected upon parcel delivery.`
                    : 'Thank you for purchasing with Atomy India. Your order has been placed and is being prepared for doorstep dispatch.')}
              </p>

              {/* Order Quick Summary Card */}
              {placedOrderDetails && (
                <div className="order-confirmation-box">
                  <div className="confirmation-meta-row">
                    <div className="c-meta-col">
                      <span className="c-label">Order Number</span>
                      <strong className="c-val order-num-tag">{placedOrderDetails.orderId}</strong>
                    </div>
                    <div className="c-meta-col">
                      <span className="c-label">Order Date</span>
                      <strong className="c-val">{placedOrderDetails.orderDate}</strong>
                    </div>
                    <div className="c-meta-col">
                      <span className="c-label">Payment Method</span>
                      <strong className="c-val">{placedOrderDetails.paymentMethod}</strong>
                    </div>
                    <div className="c-meta-col">
                      <span className="c-label">
                        {(placedOrderDetails.paymentMethod || '').toLowerCase().includes('cash') || (placedOrderDetails.paymentMethod || '').toLowerCase().includes('cod')
                          ? 'Payable on Delivery'
                          : 'Total Amount Paid'}
                      </span>
                      <strong className="c-val price-highlight">
                        ₹ {placedOrderDetails.grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </strong>
                    </div>
                  </div>

                  {/* PV Earned Banner */}
                  <div className="pv-earned-celebration">
                    <Sparkles size={20} color="#08267e" />
                    <span>
                      Congratulations! You earned <strong>{placedOrderDetails.totalPV.toLocaleString('en-IN')} PV</strong> for your Atomy account on this order.
                    </span>
                  </div>

                  {/* Delivery destination / Hub Pickup summary */}
                  {placedOrderDetails.fulfillmentType === 'STORE_PICKUP' ? (
                    <div className="destination-summary-box" style={{ background: '#f0fdf4', border: '1.5px solid #86efac', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <Store size={22} color="#16a34a" />
                        <div>
                          <strong style={{ color: '#15803d', fontSize: '14px' }}>
                            {placedOrderDetails.hubName || 'Atomy Regional Logistics Hub'} (Direct Store Pickup)
                          </strong>
                          <p style={{ margin: '2px 0 0', color: '#1e293b', fontSize: '13px', fontWeight: 600 }}>
                            📍 {placedOrderDetails.hubAddress || `Regional Hub (PIN: ${placedOrderDetails.pincode})`}
                          </p>
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '12.5px', color: '#334155', background: '#ffffff', padding: '10px 12px', borderRadius: '6px', border: '1px solid #bbf7d0', marginTop: '4px' }}>
                        <div>
                          <span style={{ color: '#64748b' }}>Hub Manager: </span>
                          <strong>{placedOrderDetails.hubContactPerson || 'Hub Manager'}</strong>
                        </div>
                        {placedOrderDetails.hubPhone && (
                          <div>
                            <span style={{ color: '#64748b' }}>Contact Number: </span>
                            <a href={`tel:${placedOrderDetails.hubPhone.replace(/\s+/g, '')}`} style={{ color: '#08267e', fontWeight: 600, textDecoration: 'none' }}>
                              📞 {placedOrderDetails.hubPhone}
                            </a>
                          </div>
                        )}
                        <div>
                          <span style={{ color: '#64748b' }}>Pickup Code / Order ID: </span>
                          <strong style={{ color: '#08267e' }}>#{placedOrderDetails.orderId}</strong>
                        </div>
                      </div>
                      <div style={{ fontSize: '12px', color: '#166534' }}>
                        Authorized Collector: <strong>{placedOrderDetails.recipient || customerName}</strong> (+91 {placedOrderDetails.phone || customerPhone})
                      </div>
                    </div>
                  ) : (
                    <div className="destination-summary-box">
                      <MapPin size={18} color="#08267e" />
                      <div>
                        <strong>Delivery Destination:</strong>
                        <p>{placedOrderDetails.address?.fullAddress || placedOrderDetails.address}</p>
                        <span>Recipient: {placedOrderDetails.recipient} ({placedOrderDetails.phone})</span>
                      </div>
                    </div>
                  )}

                  {/* Estimated Delivery / Store Pickup Banner */}
                  {placedOrderDetails.fulfillmentType === 'STORE_PICKUP' ? (
                    <div className="delivery-confirmed-eta-box" style={{ background: '#ecfdf5', borderColor: '#a7f3d0' }}>
                      <div className="eta-icon-circle" style={{ background: '#10b981' }}>
                        <Store size={22} color="#ffffff" />
                      </div>
                      <div className="eta-content">
                        <div className="eta-badge" style={{ background: '#10b981' }}>Direct Hub Self-Pickup • ₹0 Fee</div>
                        <div className="eta-dates" style={{ color: '#065f46' }}>
                          Ready for Collection: <strong>Estimated Within 24 Hours</strong>
                        </div>
                        <div className="eta-sub" style={{ color: '#047857' }}>
                          Present your printed invoice or Order ID #{placedOrderDetails.orderId} at the hub counter to collect your parcel.
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="delivery-confirmed-eta-box">
                      <div className="eta-icon-circle">
                        <Truck size={22} color="#08267e" />
                      </div>
                      <div className="eta-content">
                        <div className="eta-badge">Doorstep Express Delivery</div>
                        <div className="eta-dates">
                          Estimated Delivery: <strong>{placedOrderDetails.estimatedDeliveryDate || estimatedDeliveryInfo.dateRange}</strong>
                        </div>
                        <div className="eta-sub">
                          Standard transit: {placedOrderDetails.estimatedDelivery || estimatedDeliveryInfo.timeFrame} • Courier: {placedOrderDetails.courier || 'Blue Dart Express'} (Tracking: {placedOrderDetails.trackingNumber})
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Ordered Items List */}
                  <div className="confirmed-items-list">
                    <h4>Purchased Items ({placedOrderDetails.items.length})</h4>
                    {placedOrderDetails.items.map((it, idx) => (
                      <div key={idx} className="confirmed-item-row">
                        <img
                          src={it.image}
                          alt={it.name}
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.src = 'https://image.atomy.com/IN/goods/D00101/org/085/260326000051085.jpg?w=480&h=480';
                          }}
                        />
                        <div className="confirmed-item-info">
                          <span className="item-name">{it.name}</span>
                          <span className="item-meta">Qty: {it.qty} | ₹ {(it.price * it.qty).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="completion-actions-row">
                <button
                  type="button"
                  className="completion-btn primary"
                  onClick={() => {
                    const targetId = placedOrderDetails?.orderId;
                    if (onNavigateOrders) {
                      onNavigateOrders(targetId);
                    } else if (typeof window !== 'undefined') {
                      window.location.href = targetId ? `/orders?orderId=${encodeURIComponent(targetId)}` : '/orders';
                    }
                  }}
                >
                  <Truck size={16} />
                  <span>Track Delivery Status</span>
                </button>

                <button
                  type="button"
                  className="completion-btn secondary"
                  onClick={onNavigateOrders}
                >
                  <span>View Order History</span>
                </button>

                <button
                  type="button"
                  className="completion-btn outline"
                  onClick={onNavigateHome}
                >
                  <span>Continue Shopping</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* =========================================================================
          Add / Edit Delivery Address Modal Dialog (Matching Quick Order)
          ========================================================================= */}
      {isAddressModalOpen && (
        <div
          className="address-editor-modal-backdrop"
          onClick={() => setIsAddressModalOpen(false)}
        >
          <div
            className="address-editor-modal-dialog"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            {/* Modal Header */}
            <div className="address-modal-header">
              <h3 className="address-modal-title">
                {editingAddressId ? 'Edit Delivery Address' : 'Add New Delivery Address'}
              </h3>
              <button
                type="button"
                className="address-modal-close-btn"
                onClick={() => setIsAddressModalOpen(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            {/* Address Form */}
            <form onSubmit={handleSaveAddressForm} className="address-editor-form-wrapper">
              <div className="address-modal-scrollable-body">
                {/* Top Location Bar: Use Current Location Button & Feedback */}
                <div className="modal-current-location-banner">
                  <button
                    type="button"
                    className={`btn-modal-gps-location ${isLocationDetected ? 'location-detected-success' : ''}`}
                    onClick={handleDetectCurrentLocation}
                    disabled={isDetectingLocation}
                  >
                    {isDetectingLocation ? (
                      <>
                        <Loader2 size={16} className="spin-icon" />
                        <span>Detecting Live Location...</span>
                      </>
                    ) : isLocationDetected ? (
                      <>
                        <Check size={16} />
                        <span>Live Location Detected & Applied {detectedLocationName ? `(${detectedLocationName})` : ''}</span>
                      </>
                    ) : (
                      <>
                        <Navigation size={16} />
                        <span>Use Current Location</span>
                      </>
                    )}
                  </button>

                  {locationFeedback && !isLocationDetected && (
                    <span className="location-feedback-pill">
                      {locationFeedback}
                    </span>
                  )}
                </div>

                {/* Address Type Tag (Home / Office / Other) */}
                <div className="address-tag-select-row">
                  <span className="tag-row-label">Address Type:</span>
                  <div className="tag-options-pills">
                    {['Home', 'Office', 'Other'].map(type => {
                      const isTaken = type !== 'Other' && addresses.some(a =>
                        a.id !== editingAddressId && (a.tag || a.type || '').toLowerCase().trim() === type.toLowerCase()
                      );
                      return (
                        <button
                          key={type}
                          type="button"
                          disabled={isTaken}
                          className={`btn-tag-pill ${addressForm.tag === type ? 'active' : ''} ${isTaken ? 'disabled' : ''}`}
                          onClick={() => {
                            if (isTaken) return;
                            setAddressForm(prev => ({ ...prev, tag: type }));
                          }}
                          title={isTaken ? `${type} address is already saved. Only 1 ${type} address is allowed. You can edit or delete your existing ${type} address.` : ''}
                        >
                          {type}
                          {isTaken && <span className="tag-saved-hint">(Saved)</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Informative limit notice for Home & Office single-save rule */}
                {(() => {
                  const hasHome = addresses.some(a => a.id !== editingAddressId && (a.tag || a.type || '').toLowerCase().trim() === 'home');
                  const hasOffice = addresses.some(a => a.id !== editingAddressId && (a.tag || a.type || '').toLowerCase().trim() === 'office');
                  if (hasHome && hasOffice) {
                    return <p className="address-type-limit-note">ℹ Home &amp; Office addresses are already saved (1 each). New addresses can be added under <strong>Other</strong>.</p>;
                  }
                  if (hasHome) {
                    return <p className="address-type-limit-note">ℹ 1 Home address already exists. Choose <strong>Office</strong> or <strong>Other</strong>, or edit your existing Home address.</p>;
                  }
                  if (hasOffice) {
                    return <p className="address-type-limit-note">ℹ 1 Office address already exists. Choose <strong>Home</strong> or <strong>Other</strong>, or edit your existing Office address.</p>;
                  }
                  return null;
                })()}

                {/* Recipient Name & Phone */}
                <div className="form-grid-2col">
                  <div className="quick-form-group">
                    <label>Recipient Name <span className="req-star">*</span></label>
                    <input
                      type="text"
                      className="quick-text-input"
                      placeholder="Full name of recipient"
                      value={addressForm.recipientName}
                      onChange={(e) => setAddressForm(prev => ({ ...prev, recipientName: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="quick-form-group">
                    <label>Mobile Number <span className="req-star">*</span></label>
                    <div className="phone-prefix-wrap">
                      <span className="phone-prefix-badge">+91</span>
                      <input
                        type="tel"
                        className="quick-text-input with-prefix"
                        placeholder="10-digit mobile number"
                        value={addressForm.recipientPhone}
                        onChange={(e) => setAddressForm(prev => ({ ...prev, recipientPhone: normalizeIndianMobile(e.target.value) }))}
                        maxLength={15}
                        required
                      />
                    </div>
                  </div>
                </div>

                {/* PIN Code, District, State with Live Detection */}
                <div className="form-grid-3col">
                  <div className="quick-form-group">
                    <div className="label-with-lookup">
                      <label>PIN Code <span className="req-star">*</span></label>
                      {isLookingUpPincode && (
                        <span className="lookup-indicator">
                          <Loader2 size={12} className="spin-icon" /> Finding...
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      className="quick-text-input"
                      placeholder="6-digit PIN"
                      value={addressForm.pincode}
                      onChange={handleFormPincodeChange}
                      required
                    />
                  </div>
                  <div className="quick-form-group">
                    <label>District / City <span className="req-star">*</span></label>
                    <input
                      type="text"
                      className="quick-text-input"
                      placeholder="District / City"
                      value={addressForm.city}
                      onChange={(e) => setAddressForm(prev => ({ ...prev, city: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="quick-form-group">
                    <label>State <span className="req-star">*</span></label>
                    <input
                      type="text"
                      className="quick-text-input"
                      placeholder="State"
                      value={addressForm.state}
                      onChange={(e) => setAddressForm(prev => ({ ...prev, state: e.target.value }))}
                      required
                    />
                  </div>
                </div>

                {/* Specific Areas Auto-Detected for this PIN */}
                {availableAreas.length > 0 && (
                  <div className="detected-areas-box">
                    <span className="detected-areas-title">
                      Specific Areas / Post Offices in PIN {addressForm.pincode} (Click to set):
                    </span>
                    <div className="areas-chips-wrap">
                      {availableAreas.slice(0, 8).map(area => (
                        <button
                          key={area}
                          type="button"
                          className={`area-chip-btn ${addressForm.addressLine2 === area ? 'active' : ''}`}
                          onClick={() => handleSelectAreaChip(area)}
                        >
                          <MapPin size={11} />
                          <span>{area}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Address Line 1 */}
                <div className="quick-form-group full-span">
                  <label>Flat / House No. / Building / Apartment <span className="req-star">*</span></label>
                  <input
                    type="text"
                    className="quick-text-input"
                    placeholder="e.g. Flat 402, Block B, Cyber City Apartments"
                    value={addressForm.addressLine1}
                    onChange={(e) => setAddressForm(prev => ({ ...prev, addressLine1: e.target.value }))}
                    required
                  />
                </div>

                {/* Address Line 2 */}
                <div className="quick-form-group full-span">
                  <label>Area / Street / Sector / Road <span className="req-star">*</span></label>
                  <input
                    type="text"
                    className="quick-text-input"
                    placeholder="e.g. Sector 39, Near Cyber Park"
                    value={addressForm.addressLine2}
                    onChange={(e) => setAddressForm(prev => ({ ...prev, addressLine2: e.target.value }))}
                    required
                  />
                </div>

                {/* Landmark & Alternate Phone */}
                <div className="form-grid-2col">
                  <div className="quick-form-group">
                    <label>Landmark (Optional)</label>
                    <input
                      type="text"
                      className="quick-text-input"
                      placeholder="e.g. Near Metro Station / Behind Mall"
                      value={addressForm.landmark}
                      onChange={(e) => setAddressForm(prev => ({ ...prev, landmark: e.target.value }))}
                    />
                  </div>
                  <div className="quick-form-group">
                    <label>Alternate Mobile (Optional)</label>
                    <div className="phone-prefix-wrap">
                      <span className="phone-prefix-badge">+91</span>
                      <input
                        type="tel"
                        className="quick-text-input with-prefix"
                        placeholder="Alternate phone number"
                        value={addressForm.alternatePhone}
                        onChange={(e) => setAddressForm(prev => ({ ...prev, alternatePhone: e.target.value.replace(/\D/g, '').slice(0, 10) }))}
                      />
                    </div>
                  </div>
                </div>

                {/* Delivery Note */}
                <div className="quick-form-group full-span">
                  <label>Delivery Instructions / Note (Optional)</label>
                  <input
                    type="text"
                    className="quick-text-input"
                    placeholder="e.g. Call before delivery, leave with security"
                    value={addressForm.deliveryMessage}
                    onChange={(e) => setAddressForm(prev => ({ ...prev, deliveryMessage: e.target.value }))}
                  />
                </div>

                {/* Default Address Checkbox */}
                <label className="default-address-checkbox-label">
                  <input
                    type="checkbox"
                    checked={addressForm.isDefault}
                    onChange={(e) => setAddressForm(prev => ({ ...prev, isDefault: e.target.checked }))}
                  />
                  <span>Set this as my default delivery address</span>
                </label>
              </div>

              {/* Fixed Bottom Sticky Footer */}
              <div className="address-modal-footer">
                {editingAddressId ? (
                  <button
                    type="button"
                    className="btn-modal-delete-address"
                    onClick={() => handleDeleteAddress(editingAddressId)}
                  >
                    <Trash2 size={16} />
                    <span>Delete Address</span>
                  </button>
                ) : (
                  <div></div>
                )}

                <div className="footer-actions-right">
                  <button
                    type="button"
                    className="btn-address-cancel"
                    onClick={() => setIsAddressModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-address-save"
                  >
                    Save Address
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Floating Toast Notification */}
      {quickAddToast && (
        <div className="quick-add-floating-toast">
          <Check size={18} />
          <span>{quickAddToast}</span>
        </div>
      )}
    </div>
  );
}
