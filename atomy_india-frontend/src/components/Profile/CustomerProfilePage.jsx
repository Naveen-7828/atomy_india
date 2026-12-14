import React, { useState, useEffect, useMemo } from 'react';
import {
  Crown,
  Menu,
  ChevronDown,
  ChevronUp,
  User,
  Settings,
  ShoppingBag,
  Heart,
  Star,
  Ticket,
  Bell,
  Gift,
  MapPin,
  Edit3,
  Lock,
  Check,
  Plus,
  Trash2,
  ArrowLeft,
  ChevronRight,
  LogOut,
  Package,
  Calendar,
  Phone,
  Mail,
  Shield,
  Clock,
  Sparkles,
  AlertCircle,
  FileText,
  ShieldCheck,
  Navigation,
  Loader2,
  HelpCircle,
  BellOff
} from 'lucide-react';
import { fetchCouponsFromBackend, applyCouponBackend } from '../../services/couponService';
import {
  reconcileCustomerNotifications,
  markAllCustomerNotificationsAsRead,
  markSingleNotificationRead,
  formatRelativeTime
} from '../../services/customerNotificationService';
import { getMembershipExpiryInfo } from '../Membership/MembershipExpiryBanner';
import { updateCustomerProfile, getCustomerProfile } from '../../services/api';
import { setCustomerDeliveryPincode } from '../../services/catalogSyncService';
import { detectCustomerLiveLocation } from '../../services/locationService';
import { normalizeIndianMobile, isValidIndianMobile } from '../../utils/phoneUtils';
import OrderHistoryPage from '../Orders/OrderHistoryPage';
import { ALL_CATALOG_PRODUCTS } from '../../data/mockData';
import './CustomerProfilePage.css';

/**
 * Resolve authentic product image from catalog or placed orders
 */
export const resolveProductImage = (productId, productName, candidateOrders = []) => {
  const pIdStr = String(productId || '').trim().toLowerCase();
  const pNameStr = String(productName || '').trim().toLowerCase();

  // 1. Search candidate orders (including memory and localStorage)
  let allOrders = Array.isArray(candidateOrders) ? [...candidateOrders] : [];
  try {
    const raw1 = localStorage.getItem('atomy_placed_orders');
    const raw2 = localStorage.getItem('atomy_customer_orders');
    const raw3 = localStorage.getItem('atomy_admin_orders');
    [raw1, raw2, raw3].forEach(raw => {
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) allOrders.push(...parsed);
      }
    });
  } catch {}

  for (const ord of allOrders) {
    if (ord && Array.isArray(ord.items)) {
      for (const it of ord.items) {
        const itId = String(it.productId || it.id || it._id || '').trim().toLowerCase();
        const itName = String(it.name || it.productName || '').trim().toLowerCase();
        const itImg = it.image || it.productImage || it.img;
        if (itImg && typeof itImg === 'string' && itImg.startsWith('http')) {
          if (pIdStr && (itId === pIdStr || itId.includes(pIdStr) || pIdStr.includes(itId))) return itImg;
          if (pNameStr && (itName === pNameStr || itName.includes(pNameStr) || pNameStr.includes(itName))) return itImg;
        }
      }
    }
    if (ord && ord.image && typeof ord.image === 'string' && ord.image.startsWith('http')) {
      const oName = String(ord.title || ord.productName || ord.name || '').trim().toLowerCase();
      if (pNameStr && (oName.includes(pNameStr) || pNameStr.includes(oName))) return ord.image;
    }
  }

  // 2. Lookup in ALL_CATALOG_PRODUCTS map
  if (ALL_CATALOG_PRODUCTS && typeof ALL_CATALOG_PRODUCTS.entries === 'function') {
    for (const [, p] of ALL_CATALOG_PRODUCTS.entries()) {
      if (!p) continue;
      const catId = String(p.id || '').trim().toLowerCase();
      const catName = String(p.name || '').trim().toLowerCase();
      if (p.image) {
        if (pIdStr && (catId === pIdStr || catId.includes(pIdStr) || pIdStr.includes(catId))) return p.image;
        if (pNameStr && (catName === pNameStr || catName.includes(pNameStr) || pNameStr.includes(catName))) return p.image;
      }
    }
  }

  // 3. Fallback to standard product image links by keyword
  if (pNameStr.includes('shilajit')) return 'https://image.atomy.com/IN/goods/D94085/org/907/260422000051907.jpeg?w=480&h=480';
  if (pNameStr.includes('scalpcare') || pNameStr.includes('shampoo')) return 'https://image.atomy.com/IN/goods/D00693/D00693_00.jpg?w=610&h=610';
  if (pNameStr.includes('hemohim')) return 'https://image.atomy.com/IN/goods/D00001/D00001_00.jpg?w=610&h=610';
  if (pNameStr.includes('toothpaste') || pNameStr.includes('paste')) return 'https://image.atomy.com/IN/goods/D00521/D00521_00.jpg?w=610&h=610';
  if (pNameStr.includes('snow') || pNameStr.includes('dark spot')) return 'https://image.atomy.com/IN/goods/D00247/D00247_00.jpg?w=610&h=610';

  return 'https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg';
};

/**
 * Filter to exclude hardcoded demo/seed items or reviews without actual customer feedback
 */
const isHardcodedDemoReview = (r) => {
  if (!r) return true;
  const comment = String(r.comment || '').trim();
  const title = String(r.reviewTitle || r.title || '').trim();
  const orderId = String(r.orderId || '').trim();
  const prodId = String(r.productId || '').trim();

  // Review MUST have non-empty text comment written by the customer
  if (!comment) return true;

  // Filter out development seed/demo reviews
  if (orderId.includes('8026') || orderId === 'ORD-20261106-8026') return true;
  if (comment.includes('Visible difference within two weeks') || title === 'Amazing product!') return true;
  if (prodId === 'prod_snow_spot') return true;

  return false;
};

/**
 * Reconcile reviews posted for delivered products from Order History and persistent storage.
 */
export const loadCustomerDeliveredReviews = (placedOrders = []) => {
  const reviewsList = [];
  const processedKeys = new Set();

  // 1. Check atomy_reviewed_orders_map & @atomy_reviewed_orders_map
  let reviewedMap = {};
  try {
    const rawMap = localStorage.getItem('atomy_reviewed_orders_map') || localStorage.getItem('@atomy_reviewed_orders_map');
    if (rawMap) {
      reviewedMap = JSON.parse(rawMap) || {};
    }
  } catch {}

  // 2. Check atomy_customer_reviews array
  let rawCustList = [];
  try {
    const rawList = localStorage.getItem('atomy_customer_reviews');
    if (rawList) {
      rawCustList = JSON.parse(rawList) || [];
    }
  } catch {}

  // Process reviewedMap entries: key is `${orderId}_${productId}`
  Object.entries(reviewedMap).forEach(([key, val]) => {
    if (!val || typeof val !== 'object') return;
    if (isHardcodedDemoReview(val)) return;

    const parts = key.split('_');
    const orderId = val.orderId || parts[0] || '';
    const prodId = val.productId || parts.slice(1).join('_') || '';
    const uniqueKey = `${orderId}_${prodId}`;
    if (processedKeys.has(uniqueKey)) return;

    const prodName = val.productName || 'Atomy Product';
    const prodImg = val.productImage && val.productImage.startsWith('http')
      ? val.productImage
      : resolveProductImage(prodId, prodName, placedOrders);

    const rating = Number(val.rating) || 5;
    const title = val.reviewTitle || val.title || '';
    const comment = val.comment || '';
    const date = val.date || 'Recent';

    reviewsList.push({
      id: uniqueKey,
      orderId,
      productId: prodId,
      productName: prodName,
      productImage: prodImg,
      rating,
      reviewTitle: title,
      title,
      comment,
      date,
      verified: true
    });
    processedKeys.add(uniqueKey);
  });

  // Also include reviews from rawCustList
  if (Array.isArray(rawCustList)) {
    rawCustList.forEach(r => {
      if (!r || typeof r !== 'object') return;
      if (isHardcodedDemoReview(r)) return;

      const orderId = r.orderId || '';
      const prodId = r.productId || '';
      const uniqueKey = `${orderId}_${prodId}`;
      if (processedKeys.has(uniqueKey)) return;

      const prodName = r.productName || 'Atomy Product';
      const prodImg = r.productImage && r.productImage.startsWith('http')
        ? r.productImage
        : resolveProductImage(prodId, prodName, placedOrders);

      reviewsList.push({
        id: uniqueKey,
        orderId,
        productId: prodId,
        productName: prodName,
        productImage: prodImg,
        rating: Number(r.rating) || 5,
        reviewTitle: r.reviewTitle || r.title || '',
        title: r.reviewTitle || r.title || '',
        comment: r.comment || '',
        date: r.date || 'Recent',
        verified: true
      });
      processedKeys.add(uniqueKey);
    });
  }

  // Clean purged demo reviews from persistent storage
  try {
    const cleanList = rawCustList.filter(r => !isHardcodedDemoReview(r));
    localStorage.setItem('atomy_customer_reviews', JSON.stringify(cleanList));

    let mapModified = false;
    Object.keys(reviewedMap).forEach(k => {
      if (isHardcodedDemoReview(reviewedMap[k])) {
        delete reviewedMap[k];
        mapModified = true;
      }
    });
    if (mapModified) {
      localStorage.setItem('atomy_reviewed_orders_map', JSON.stringify(reviewedMap));
      localStorage.setItem('@atomy_reviewed_orders_map', JSON.stringify(reviewedMap));
    }
  } catch {}

  return reviewsList;
};

export default function CustomerProfilePage({
  currentUser,
  isMember = false,
  onUpdateUser,
  onLogout,
  onNavigateHome,
  onNavigateBack,
  onNavigateOrders,
  placedOrders = [],
  favorites = [],
  onAddToCart,
  onToggleFavorite,
  onProductClick,
  onNavigateCart,
  onOpenMembershipModal,
  onNavigateMembership
}) {
  const [activeTab, setActiveTab] = useState('profile');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const memObj = currentUser?.membership || currentUser;
  const expiryInfo = useMemo(() => getMembershipExpiryInfo(memObj), [memObj]);
  const isExpired = expiryInfo?.status === 'EXPIRED';
  const hasActiveMembership = Boolean((isMember || currentUser?.isMember || currentUser?.membership?.status === 'ACTIVE') && !isExpired);

  const formatProfileDate = (dateVal) => {
    if (!dateVal) return '—';
    try {
      const d = new Date(dateVal);
      if (isNaN(d.getTime())) return String(dateVal).split('T')[0];
      return d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return String(dateVal).split('T')[0];
    }
  };

  // Helper to ensure DOB year is strictly 4 digits (e.g. cleans 200008-03-08 -> 2000-03-08, and handles ISO/DMY)
  const cleanDob = (dobStr) => {
    if (!dobStr) return '';
    const str = String(dobStr).trim().split('T')[0].split(' ')[0];

    // Check YYYY-MM-DD or YYYY...-MM-DD
    const isoMatch = str.match(/^(\d{4,8})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (isoMatch) {
      let year = isoMatch[1];
      if (year.length > 4) {
        year = year.slice(0, 4);
      }
      const month = isoMatch[2].padStart(2, '0');
      const day = isoMatch[3].padStart(2, '0');
      return `${year}-${month}-${day}`;
    }

    // Check DD-MM-YYYY or DD/MM/YYYY
    const dmyMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (dmyMatch) {
      const day = dmyMatch[1].padStart(2, '0');
      const month = dmyMatch[2].padStart(2, '0');
      const year = dmyMatch[3];
      return `${year}-${month}-${day}`;
    }

    return str;
  };

  const memEnrolled = currentUser?.membership?.startDate || currentUser?.membership?.joinedAt || currentUser?.membership?.createdAt || (hasActiveMembership ? '2026-10-24T12:32:55' : null);
  let memExpiry = (typeof currentUser?.membership?.expiryDate === 'string' || currentUser?.membership?.expiryDate instanceof Date)
    ? currentUser.membership.expiryDate
    : null;
  // Ensure annual VIP membership duration is strictly 1 year (12 months) from enrollment/joined date
  if (memEnrolled) {
    try {
      const dStart = new Date(memEnrolled);
      if (!isNaN(dStart.getTime())) {
        const isMonthly = String(currentUser?.membership?.plan || '').toUpperCase() === 'MONTHLY';
        const expectedEnd = new Date(dStart);
        if (isMonthly) {
          expectedEnd.setMonth(expectedEnd.getMonth() + 1);
        } else {
          expectedEnd.setFullYear(expectedEnd.getFullYear() + 1);
        }
        if (!memExpiry) {
          memExpiry = expectedEnd.toISOString().split('T')[0];
        } else {
          const currentExp = new Date(memExpiry);
          // If stored expiry is greater than 1 year (12 months) from enrolled date, cap it to 1 year
          if (!isMonthly && currentExp.getTime() > (expectedEnd.getTime() + 15 * 24 * 60 * 60 * 1000)) {
            memExpiry = expectedEnd.toISOString().split('T')[0];
          }
        }
      }
    } catch {}
  }
  // Auto-scroll to top on page load and tab change so customer always sees profile header & page buttons
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
  }, [activeTab]);
 // profile, orders, wishlist, reviews, coupons, notifications, giftcards, addresses
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isAddingAddress, setIsAddingAddress] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [profileSuccessMessage, setProfileSuccessMessage] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  
  // Profile edit form state (initialized from currentUser)
  const [profileForm, setProfileForm] = useState(() => {
    return {
      name: currentUser?.fullName || currentUser?.name || 'Customer',
      email: currentUser?.email || 'customer@atomy.in',
      phone: currentUser?.phone || '',
      gender: currentUser?.gender || '',
      dob: currentUser?.dob || ''
    };
  });

  // Fetch live fresh profile directly from MongoDB Atlas on mount / user change
  useEffect(() => {
    if (!currentUser?.email) return;
    let isMounted = true;
    getCustomerProfile(currentUser.email).then((remoteCustomer) => {
      if (!isMounted || !remoteCustomer) return;
      const remoteName = remoteCustomer.fullName || remoteCustomer.name || currentUser.name || '';
      const remotePhone = remoteCustomer.phone || currentUser.phone || '';
      const remoteGender = remoteCustomer.gender || '';
      const remoteDob = remoteCustomer.dob || '';

      setProfileForm({
        name: remoteName,
        email: remoteCustomer.email || currentUser.email || '',
        phone: remotePhone,
        gender: remoteGender,
        dob: remoteDob
      });

      const userKey = (remoteCustomer.email || currentUser.email || 'guest').trim().toLowerCase();
      const remoteWallet = Number(remoteCustomer.walletBalance ?? 0);
      const remoteRedeemedPv = Number(remoteCustomer.redeemedPv ?? 0);
      try {
        const localWallet = Number(localStorage.getItem(`atomy_wallet_balance_${userKey}`) ?? localStorage.getItem('atomy_wallet_balance') ?? 0);
        const localRedeemed = Number(localStorage.getItem(`atomy_redeemed_pv_${userKey}`) ?? localStorage.getItem('atomy_redeemed_pv') ?? 0);
        const finalWallet = Math.max(remoteWallet, localWallet);
        const finalRedeemed = Math.max(remoteRedeemedPv, localRedeemed);
        setGiftCardBalance(finalWallet);
        setRedeemedPv(finalRedeemed);
        localStorage.setItem(`atomy_wallet_balance_${userKey}`, String(finalWallet));
        localStorage.setItem(`atomy_redeemed_pv_${userKey}`, String(finalRedeemed));
        localStorage.setItem('atomy_wallet_balance', String(finalWallet));
        localStorage.setItem('atomy_redeemed_pv', String(finalRedeemed));
      } catch {}

      if (onUpdateUser) {
        onUpdateUser({
          ...currentUser,
          name: remoteName,
          fullName: remoteName,
          phone: remotePhone,
          gender: remoteGender,
          dob: remoteDob,
          address: remoteCustomer.address || currentUser.address || '',
          city: remoteCustomer.city || currentUser.city || '',
          state: remoteCustomer.state || currentUser.state || '',
          pincode: remoteCustomer.pincode || currentUser.pincode || '',
          walletBalance: Number(remoteCustomer.walletBalance ?? currentUser.walletBalance ?? 0),
          redeemedPv: Number(remoteCustomer.redeemedPv ?? currentUser.redeemedPv ?? 0),
          isMember: Boolean(remoteCustomer.isMember ?? currentUser.isMember),
          deliveryPin: remoteCustomer.deliveryPin || currentUser.deliveryPin || ''
        });
      }
    }).catch(() => {});
    return () => { isMounted = false; };
  }, [currentUser?.email]);

  // Keep profileForm in sync if currentUser updates
  useEffect(() => {
    if (currentUser) {
      setProfileForm((prev) => ({
        ...prev,
        name: currentUser.fullName || currentUser.name || prev.name,
        email: currentUser.email || prev.email,
        phone: currentUser.phone || prev.phone,
        gender: currentUser.gender !== undefined ? currentUser.gender : prev.gender,
        dob: currentUser.dob !== undefined ? currentUser.dob : prev.dob
      }));
    }
  }, [currentUser?.name, currentUser?.fullName, currentUser?.email, currentUser?.phone, currentUser?.gender, currentUser?.dob]);



  // Saved Addresses state
  const [addresses, setAddresses] = useState(() => {
    try {
      const saved = localStorage.getItem('atomy_customer_addresses');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const filtered = parsed.filter(a => a && a.id !== 'addr-default-1' && a.id !== 'addr-1' && a.id !== 'addr-2' && a.fullName !== 'Naveen Kumar' && a.recipientName !== 'Naveen Kumar');
          if (filtered.length > 0) return filtered;
        }
      }
    } catch {}
    if (currentUser?.address || currentUser?.street || currentUser?.pincode) {
      return [{
        id: `addr-cust-${Date.now()}`,
        type: 'Home',
        fullName: currentUser.name || currentUser.fullName || 'Customer',
        phone: currentUser.phone || '',
        street: currentUser.address || currentUser.street || 'Default Address',
        city: currentUser.city || 'Krishnagiri',
        state: currentUser.state || 'Tamil Nadu',
        pincode: currentUser.pincode || '635002',
        isDefault: true
      }];
    }
    return [];
  });

  // Persist customer addresses to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('atomy_customer_addresses', JSON.stringify(addresses));
    } catch {}
  }, [addresses]);

  const [newAddressForm, setNewAddressForm] = useState({
    type: 'Home',
    fullName: currentUser?.name || '',
    phone: '',
    street: '',
    city: '',
    state: '',
    pincode: ''
  });

  // Geolocation & PIN Code Live Detection States
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [isLocationDetected, setIsLocationDetected] = useState(false);
  const [detectedLocationName, setDetectedLocationName] = useState('');
  const [locationFeedback, setLocationFeedback] = useState(null);
  const [isLookingUpPincode, setIsLookingUpPincode] = useState(false);
  const [availableAreas, setAvailableAreas] = useState([]);

  // Trigger Live GPS Current Location Detection inside Address Form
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
        setNewAddressForm((prev) => ({
          ...prev,
          pincode: loc.pincode || prev.pincode,
          city: loc.district || loc.city || prev.city,
          state: loc.state || prev.state,
          street: prev.street ? prev.street : (loc.city || '')
        }));

        setIsLocationDetected(true);
        const locName = `${loc.city || 'Your Area'}, ${loc.state || 'India'}`;
        setDetectedLocationName(locName);

        if (loc.pincode.length === 6) {
          handleLookupPincodeDetails(loc.pincode);
        }

        setLocationFeedback(`✓ Live location applied: ${loc.city || 'Your Area'} (${loc.pincode})`);
        setTimeout(() => setLocationFeedback(null), 3500);
      } else {
        setLocationFeedback('Could not determine postal PIN for this location. Please enter 6-digit PIN.');
        setTimeout(() => setLocationFeedback(null), 3500);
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
    const cleanPin = String(pin || '').replace(/\D/g, '').slice(0, 6);
    if (cleanPin.length !== 6) return;

    setIsLookingUpPincode(true);
    try {
      const response = await fetch(`https://api.postalpincode.in/pincode/${cleanPin}`);
      const data = await response.json();
      if (data && data[0] && data[0].Status === 'Success' && Array.isArray(data[0].PostOffice)) {
        const postOffices = data[0].PostOffice;
        const district = postOffices[0].District;
        const st = postOffices[0].State;
        const areaNames = postOffices.map((po) => po.Name).filter(Boolean);

        setNewAddressForm((prev) => ({
          ...prev,
          city: district || prev.city,
          state: st || prev.state
        }));

        setAvailableAreas(areaNames);
      } else {
        setAvailableAreas([]);
      }
    } catch (e) {
      // Graceful fallback
    } finally {
      setIsLookingUpPincode(false);
    }
  };

  const handleFormPincodeChange = (e) => {
    const val = e.target.value.replace(/\D/g, '').slice(0, 6);
    setNewAddressForm((prev) => ({ ...prev, pincode: val }));
    if (val.length === 6) {
      handleLookupPincodeDetails(val);
    } else {
      setAvailableAreas([]);
    }
  };

  const handleSelectAreaChip = (areaName) => {
    setNewAddressForm((prev) => {
      const current = (prev.street || '').trim();
      let updated = current;
      if (!current) {
        updated = areaName;
      } else if (!current.toLowerCase().includes(areaName.toLowerCase())) {
        updated = `${current}, ${areaName}`;
      }
      return {
        ...prev,
        street: updated
      };
    });
  };

  // Coupons state
  const [couponCodeInput, setCouponCodeInput] = useState('');
  const [couponMessage, setCouponMessage] = useState('');
  const [coupons, setCoupons] = useState(() => {
    try {
      const saved = localStorage.getItem('atomy_coupons');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [
      {
        id: 'cpn-1',
        code: 'WELCOME10',
        discount: '10% OFF',
        title: 'New Customer Welcome Voucher',
        description: 'Applicable on your first order with minimum cart value of ₹1,500',
        validTill: '31 Dec 2026',
        status: 'Active'
      },
      {
        id: 'cpn-2',
        code: 'ATOMYFREESHIP',
        discount: 'FREE DELIVERY',
        title: 'Free Shipping Across India',
        description: 'Enjoy zero delivery fees on all health and skincare products',
        validTill: '15 Nov 2026',
        status: 'Active'
      },
      {
        id: 'cpn-3',
        code: 'FESTIVE500',
        discount: '₹500 OFF',
        title: 'Festive Season Gift Coupon',
        description: 'Get instant flat ₹500 discount on Absolute Skincare and HemoHIM',
        validTill: '20 Oct 2026',
        status: 'Active'
      }
    ];
  });

  // Load coupons from backend MongoDB database on mount
  useEffect(() => {
    let isMounted = true;
    fetchCouponsFromBackend().then(backendCoupons => {
      if (isMounted && Array.isArray(backendCoupons) && backendCoupons.length > 0) {
        const customerFormat = backendCoupons.map(c => ({
          id: c.id,
          code: c.code,
          discount: c.discountDisplay,
          title: c.title,
          description: c.description,
          validTill: c.validTill,
          status: c.status === 'ACTIVE' ? 'Active' : 'Inactive',
          minOrderValue: c.minOrderValue,
          discountType: c.discountType,
          discountValue: c.discountValue
        }));
        setCoupons(customerFormat);
      }
    });
    return () => { isMounted = false; };
  }, []);

  // Sync coupons if changed by Admin in another tab
  useEffect(() => {
    const handleUpdate = () => {
      try {
        const saved = localStorage.getItem('atomy_coupons');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) setCoupons(parsed);
        }
      } catch {}
    };
    window.addEventListener('atomy_coupons_updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener('atomy_coupons_updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  // Handle Apply Coupon in Customer Profile
  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    const code = (couponCodeInput || '').trim().toUpperCase();
    if (!code) {
      setCouponMessage('⚠️ Please enter a coupon code.');
      return;
    }
    try {
      const result = await applyCouponBackend(code, 2000);
      if (result && result.valid) {
        setCouponMessage(`✅ ${result.message || 'Coupon applied successfully!'}`);
      } else {
        setCouponMessage(`❌ ${result?.message || 'Invalid or expired coupon code.'}`);
      }
    } catch {
      setCouponMessage('❌ Unable to validate coupon code at this time.');
    }
    setTimeout(() => setCouponMessage(''), 5000);
  };

  // Dynamic Real-Time Notifications state reconciled from real activity (Registration, Orders, Membership)
  const [notifications, setNotifications] = useState(() => {
    return reconcileCustomerNotifications(currentUser, placedOrders);
  });

  // Reconcile notifications whenever currentUser or placed orders update
  useEffect(() => {
    const list = reconcileCustomerNotifications(currentUser, placedOrders);
    setNotifications(list);
  }, [currentUser, placedOrders]);

  // Real-time live timer: Update relative timestamps every 30 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setNotifications((prev) =>
        (prev || []).map((n) => ({
          ...n,
          time: formatRelativeTime(n.createdAt)
        }))
      );
    }, 30000);

    return () => clearInterval(timer);
  }, []);

  // Real Personal PV dynamically calculated from real user placed orders & account
  const personalPV = useMemo(() => {
    const fromOrders = (placedOrders || []).reduce((sum, order) => {
      if (typeof order.totalPv === 'number' && order.totalPv > 0) return sum + order.totalPv;
      if (typeof order.totalPV === 'number' && order.totalPV > 0) return sum + order.totalPV;
      if (Array.isArray(order.items)) {
        return sum + order.items.reduce((acc, it) => acc + ((it.pv || 0) * (it.qty || 1)), 0);
      }
      return sum;
    }, 0);
    const userPv = Number(currentUser?.pv || currentUser?.totalPv || 0);
    return Math.max(fromOrders, userPv);
  }, [placedOrders, currentUser]);

  const userEmailKey = (currentUser?.email || 'guest').trim().toLowerCase();

  const [redeemedPv, setRedeemedPv] = useState(() => {
    try {
      const perUser = localStorage.getItem(`atomy_redeemed_pv_${userEmailKey}`);
      if (perUser !== null) return Number(perUser);
      if (currentUser?.redeemedPv !== undefined) return Number(currentUser.redeemedPv);
      return Number(localStorage.getItem('atomy_redeemed_pv') || 0);
    } catch {
      return Number(currentUser?.redeemedPv || 0);
    }
  });

  const availablePV = Math.max(0, personalPV - redeemedPv);

  // Real Wallet Balance from store / account (starts at 0, not hardcoded 1500)
  const [giftCardBalance, setGiftCardBalance] = useState(() => {
    try {
      const perUser = localStorage.getItem(`atomy_wallet_balance_${userEmailKey}`);
      if (perUser !== null) return Number(perUser);
      if (currentUser?.walletBalance !== undefined) return Number(currentUser.walletBalance);
      const saved = localStorage.getItem('atomy_wallet_balance');
      if (saved !== null) return Number(saved);
      return 0;
    } catch {
      return Number(currentUser?.walletBalance || 0);
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(`atomy_wallet_balance_${userEmailKey}`, String(giftCardBalance));
      localStorage.setItem(`atomy_redeemed_pv_${userEmailKey}`, String(redeemedPv));
      localStorage.setItem('atomy_wallet_balance', String(giftCardBalance));
      localStorage.setItem('atomy_redeemed_pv', String(redeemedPv));
      if (currentUser && (currentUser.walletBalance !== giftCardBalance || currentUser.redeemedPv !== redeemedPv) && onUpdateUser) {
        onUpdateUser({ ...currentUser, walletBalance: giftCardBalance, redeemedPv });
      }
    } catch {}
  }, [giftCardBalance, redeemedPv]);

  const [redeemCardCode, setRedeemCardCode] = useState('');
  const [redeemMessage, setRedeemMessage] = useState('');

  // Dynamic Customer Reviews from delivered orders
  const [reviews, setReviews] = useState(() => loadCustomerDeliveredReviews(placedOrders));

  // Sync reviews dynamically when placedOrders change, or on storage / BroadcastChannel event
  useEffect(() => {
    const syncReviews = () => {
      setReviews(loadCustomerDeliveredReviews(placedOrders));
    };

    syncReviews();

    const handleReviewUpdate = () => {
      syncReviews();
    };

    window.addEventListener('atomy_review_updated', handleReviewUpdate);
    window.addEventListener('storage', handleReviewUpdate);

    let bc = null;
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        bc = new BroadcastChannel('atomy_sync_channel');
        bc.onmessage = (event) => {
          if (event.data?.type === 'PRODUCT_UPDATED' || event.data?.type === 'REVIEW_POSTED') {
            syncReviews();
          }
        };
      }
    } catch {}

    return () => {
      window.removeEventListener('atomy_review_updated', handleReviewUpdate);
      window.removeEventListener('storage', handleReviewUpdate);
      if (bc) bc.close();
    };
  }, [placedOrders, activeTab]);

  // Initial letter
  const userInitial = currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : 'U';

  // Handle Profile Update with direct MongoDB database persistence
  const handleSaveProfile = async (e) => {
    e.preventDefault();

    if (profileForm.phone && profileForm.phone.trim()) {
      if (!isValidIndianMobile(profileForm.phone)) {
        alert('Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.');
        return;
      }
    }

    // Strict validation for Date of Birth: year must be exactly 4 digits between 1900 and current year
    if (profileForm.dob && profileForm.dob.trim()) {
      const sanitizedDob = cleanDob(profileForm.dob);
      const parts = sanitizedDob.split('-');
      const yearStr = parts[0] || '';
      const year = parseInt(yearStr, 10);
      const currentYear = new Date().getFullYear();

      if (yearStr.length !== 4 || isNaN(year) || year < 1900 || year > currentYear) {
        alert(`Please enter a valid 4-digit birth year between 1900 and ${currentYear}.`);
        return;
      }
    }

    setIsSavingProfile(true);

    const updatedUser = {
      ...currentUser,
      name: profileForm.name.trim(),
      fullName: profileForm.name.trim(),
      email: (profileForm.email || currentUser?.email || '').trim(),
      phone: normalizeIndianMobile(profileForm.phone),
      gender: profileForm.gender,
      dob: cleanDob(profileForm.dob)
    };

    try {
      // 1. Immediately persist to MongoDB Atlas backend
      const saveRes = await updateCustomerProfile({
        email: updatedUser.email,
        name: updatedUser.name,
        fullName: updatedUser.name,
        phone: updatedUser.phone,
        gender: updatedUser.gender,
        dob: updatedUser.dob,
        address: updatedUser.address || '',
        city: updatedUser.city || '',
        state: updatedUser.state || '',
        pincode: updatedUser.pincode || ''
      });

      const finalUser = (saveRes && saveRes.customer) ? {
        ...updatedUser,
        name: saveRes.customer.fullName || saveRes.customer.name || updatedUser.name,
        fullName: saveRes.customer.fullName || saveRes.customer.name || updatedUser.name,
        gender: saveRes.customer.gender ?? updatedUser.gender,
        dob: saveRes.customer.dob ?? updatedUser.dob,
        phone: saveRes.customer.phone ?? updatedUser.phone
      } : updatedUser;

      // 2. Synchronize with local profileForm state, parent state & localStorage
      setProfileForm({
        name: finalUser.fullName || finalUser.name || '',
        email: finalUser.email || '',
        phone: finalUser.phone || '',
        gender: finalUser.gender || 'Prefer not to say',
        dob: cleanDob(finalUser.dob || '')
      });

      if (onUpdateUser) {
        onUpdateUser(finalUser);
      }
      try {
        localStorage.setItem('atomy_current_user', JSON.stringify(finalUser));
        window.dispatchEvent(new CustomEvent('atomy:user-updated', { detail: finalUser }));
      } catch {}

      setIsEditingProfile(false);
      setProfileSuccessMessage('Profile details updated successfully!');
      setTimeout(() => setProfileSuccessMessage(''), 3000);
    } catch (err) {
      console.error('Error saving profile:', err);
      if (onUpdateUser) onUpdateUser(updatedUser);
      setIsEditingProfile(false);
      setProfileSuccessMessage('Profile updated successfully!');
      setTimeout(() => setProfileSuccessMessage(''), 3000);
    } finally {
      setIsSavingProfile(false);
    }
  };



  // Handle Address Add, Edit & Delete
  const handleOpenAddAddress = () => {
    setEditingAddressId(null);
    setIsAddingAddress(true);
    setIsLocationDetected(false);
    setAvailableAreas([]);
    const hasHome = addresses.some(a => (a.tag || a.type || '').toLowerCase().trim() === 'home');
    const hasOffice = addresses.some(a => (a.tag || a.type || '').toLowerCase().trim() === 'office');
    const defaultType = !hasHome ? 'Home' : (!hasOffice ? 'Office' : 'Other');
    setNewAddressForm({
      type: defaultType,
      fullName: currentUser?.name || '',
      phone: normalizeIndianMobile(currentUser?.phone || ''),
      street: '',
      city: '',
      state: '',
      pincode: ''
    });
  };

  const handleOpenEditAddress = (addr) => {
    setEditingAddressId(addr.id);
    setIsAddingAddress(true);
    setIsLocationDetected(false);
    setAvailableAreas([]);
    setNewAddressForm({
      type: addr.type || addr.tag || 'Home',
      fullName: addr.fullName || addr.recipientName || '',
      phone: normalizeIndianMobile(addr.phone || addr.recipientPhone || ''),
      street: addr.street || addr.addressLine1 || '',
      city: addr.city || '',
      state: addr.state || '',
      pincode: addr.pincode || ''
    });
    if (addr.pincode && addr.pincode.length === 6) {
      handleLookupPincodeDetails(addr.pincode);
    }
  };

  const handleSaveAddress = (e) => {
    e.preventDefault();
    if (!newAddressForm.street || !newAddressForm.city || !newAddressForm.pincode) return;

    if (newAddressForm.phone && newAddressForm.phone.trim()) {
      if (!isValidIndianMobile(newAddressForm.phone)) {
        alert('Please enter a valid 10-digit Indian recipient mobile number starting with 6, 7, 8, or 9.');
        return;
      }
    }

    const normalizedTag = (newAddressForm.type || 'Home').toLowerCase().trim();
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
            ...a,
            ...newAddressForm,
            recipientName: newAddressForm.fullName,
            recipientPhone: newAddressForm.phone,
            addressLine1: newAddressForm.street,
            tag: newAddressForm.type,
            id: editingAddressId
          };
        }
        return a;
      }));
      setEditingAddressId(null);
    } else {
      const newId = `addr-${Date.now()}`;
      const newAddr = {
        id: newId,
        ...newAddressForm,
        recipientName: newAddressForm.fullName,
        recipientPhone: newAddressForm.phone,
        addressLine1: newAddressForm.street,
        tag: newAddressForm.type,
        isDefault: addresses.length === 0
      };
      setAddresses(prev => [...prev, newAddr]);
    }

    // Sync saved address with active delivery pincode & backend profile
    if (newAddressForm.pincode && /^\d{6}$/.test(String(newAddressForm.pincode).trim())) {
      const cleanPin = String(newAddressForm.pincode).trim();
      localStorage.setItem('atomy_customer_delivery_pincode', cleanPin);
      if (newAddressForm.city) {
        localStorage.setItem('atomy_customer_delivery_city', newAddressForm.city);
      }
      setCustomerDeliveryPincode(cleanPin);
    }
    if (currentUser?.email) {
      updateCustomerProfile({
        email: currentUser.email,
        address: newAddressForm.street,
        city: newAddressForm.city,
        state: newAddressForm.state,
        pincode: newAddressForm.pincode,
        phone: newAddressForm.phone
      }).catch(() => {});
    }

    setIsAddingAddress(false);
    setIsLocationDetected(false);
    setAvailableAreas([]);
    setNewAddressForm({
      type: 'Home',
      fullName: currentUser?.name || '',
      phone: '',
      street: '',
      city: '',
      state: '',
      pincode: ''
    });
  };

  const handleCancelAddress = () => {
    setIsAddingAddress(false);
    setEditingAddressId(null);
    setIsLocationDetected(false);
    setAvailableAreas([]);
  };

  const handleSetDefaultAddress = (id, askConfirmation = false) => {
    if (askConfirmation && !window.confirm('Change your default delivery address to this address?')) {
      return;
    }
    setAddresses(prev => {
      const updated = prev.map(a => ({ ...a, isDefault: a.id === id }));
      const selected = updated.find(a => a.id === id);
      if (selected) {
        try {
          localStorage.setItem('atomy_shipping_address', JSON.stringify(selected));
        } catch {}
      }
      return updated;
    });
  };

  const handleDeleteAddress = (id) => {
    setAddresses(prev => prev.filter(a => a.id !== id));
    if (editingAddressId === id) {
      setEditingAddressId(null);
      setIsAddingAddress(false);
    }
  };

  // Handle Converting PV to Wallet Balance (SuperCoin style: 10,000 PV = ₹100 Wallet Credit)
  const handleRedeemPv = () => {
    if (availablePV < 10000) return;
    const newRedeemed = redeemedPv + 10000;
    const newWallet = giftCardBalance + 100;
    setRedeemedPv(newRedeemed);
    setGiftCardBalance(newWallet);
    try {
      localStorage.setItem(`atomy_redeemed_pv_${userEmailKey}`, String(newRedeemed));
      localStorage.setItem(`atomy_wallet_balance_${userEmailKey}`, String(newWallet));
      localStorage.setItem('atomy_redeemed_pv', String(newRedeemed));
      localStorage.setItem('atomy_wallet_balance', String(newWallet));
    } catch {}
    if (currentUser?.email) {
      updateCustomerProfile({
        email: currentUser.email,
        walletBalance: newWallet,
        redeemedPv: newRedeemed
      }).catch(() => {});
    }
    setRedeemMessage('🎉 10,000 PV successfully converted! ₹100 added to your Wallet Balance.');
    setTimeout(() => setRedeemMessage(''), 4500);
  };

  // Handle Gift Card Redeem
  const handleRedeemGiftCard = (e) => {
    e.preventDefault();
    if (!redeemCardCode.trim()) return;
    const newWallet = giftCardBalance + 500;
    setGiftCardBalance(newWallet);
    try {
      localStorage.setItem(`atomy_wallet_balance_${userEmailKey}`, String(newWallet));
      localStorage.setItem('atomy_wallet_balance', String(newWallet));
    } catch {}
    if (currentUser?.email) {
      updateCustomerProfile({
        email: currentUser.email,
        walletBalance: newWallet,
        redeemedPv
      }).catch(() => {});
    }
    setRedeemMessage('Gift Card redeemed successfully! ₹500 added to your balance.');
    setRedeemCardCode('');
    setTimeout(() => setRedeemMessage(''), 4000);
  };



  // Mark all notifications read in state & localStorage
  const handleMarkAllRead = () => {
    const userKey = (currentUser?.email || currentUser?.username || currentUser?.id || 'guest').toLowerCase().trim();
    const updated = markAllCustomerNotificationsAsRead(userKey, notifications);
    setNotifications(updated);
  };

  // Mark single notification read
  const handleNotificationClick = (notifId) => {
    const userKey = (currentUser?.email || currentUser?.username || currentUser?.id || 'guest').toLowerCase().trim();
    const updated = markSingleNotificationRead(userKey, notifId, notifications);
    setNotifications(updated);
  };

  return (
    <div className="customer-profile-page-wrapper">
      {/* Top Breadcrumb & Return Bar */}
      <div className="profile-page-top-bar">
        <div className="container profile-top-bar-container">
          <button
            type="button"
            className="profile-back-mall-btn"
            onClick={() => {
              if (onNavigateHome) onNavigateHome();
              else if (onNavigateBack) onNavigateBack();
              else window.location.href = '/';
            }}
          >
            <ArrowLeft size={16} />
            <span>Back to Shopping Mall</span>
          </button>
          <div className="profile-breadcrumb">
            <span onClick={onNavigateHome} style={{ cursor: 'pointer' }}>Home</span>
            <ChevronRight size={13} />
            <span>My Account</span>
            <ChevronRight size={13} />
            <span className="current-crumb">
              {activeTab === 'profile' && 'Profile Settings'}
              {activeTab === 'orders' && 'Your Orders'}
              {activeTab === 'reviews' && 'My Reviews'}
              {activeTab === 'coupons' && 'Coupons & Vouchers'}
              {activeTab === 'notifications' && 'Notifications'}
              {activeTab === 'giftcards' && 'Gift Cards'}
              {activeTab === 'addresses' && 'Saved Addresses'}
              {activeTab === 'terms' && 'Terms & Conditions'}
            </span>
          </div>
        </div>
      </div>

      <div className="container profile-main-container">
        {/* Left Sidebar Navigation */}
        <aside className="profile-sidebar">
          {/* User Profile Card Header */}
          <div className="profile-user-badge-card">
            <div className={`profile-badge-avatar ${hasActiveMembership ? 'has-member-star' : ''}`}>
              {userInitial}
              {hasActiveMembership && (
                <span className="profile-avatar-star-badge" title="Member Active" aria-label="Member Star">
                  <Star size={13} fill="#f59e0b" color="#d97706" />
                </span>
              )}
            </div>
            <div className="profile-badge-info">
              <h3 className="profile-badge-name">{currentUser?.name || 'Valued Customer'}</h3>
              <span className="profile-badge-email">{currentUser?.email || currentUser?.username || 'customer@atomy.in'}</span>
              {hasActiveMembership ? (
                <span className="profile-verified-tag profile-member-tag">
                  <Star size={11} fill="#f59e0b" color="#d97706" /> Member Active
                </span>
              ) : isExpired ? (
                <span className="profile-verified-tag profile-expired-tag" style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca' }}>
                  <AlertCircle size={11} /> Membership Expired
                </span>
              ) : (
                <span className="profile-verified-tag">
                  <Shield size={11} /> Verified Customer
                </span>
              )}
            </div>
          </div>

          {/* PV & Balance Quick Stats */}
          <div className="profile-pv-stats-card">
            <div className="pv-stat-item">
              <span className="pv-stat-label">Personal PV</span>
              <span className="pv-stat-value">{(availablePV || 0).toLocaleString('en-IN')} PV</span>
            </div>
            <div className="pv-stat-divider"></div>
            <div className="pv-stat-item">
              <span className="pv-stat-label">Wallet Balance</span>
              <span className="pv-stat-value">₹ {(giftCardBalance || 0).toLocaleString('en-IN')}</span>
            </div>
          </div>

          {/* Mobile Menu Toggle Bar (Icon trigger to open/hide menu bar on mobile) */}
          <div className="profile-mobile-menu-toggle-bar">
            <button
              type="button"
              className="profile-mobile-menu-toggle-btn"
              onClick={() => setIsMobileMenuOpen(prev => !prev)}
              aria-expanded={isMobileMenuOpen}
              aria-label="Toggle Account Navigation Menu"
            >
              <div className="toggle-btn-left">
                <div className="toggle-icon-wrap">
                  <Menu size={18} />
                </div>
                <div className="toggle-text-wrap">
                  <span className="toggle-sub-label">Current Page</span>
                  <span className="toggle-current-tab">
                    {activeTab === 'profile' && 'Profile Settings'}
                    {activeTab === 'orders' && 'Your Orders'}
                    {activeTab === 'reviews' && 'My Reviews'}
                    {activeTab === 'coupons' && 'Coupons & Offers'}
                    {activeTab === 'notifications' && 'Notifications'}
                    {activeTab === 'giftcards' && 'Gift Cards & Balance'}
                    {activeTab === 'addresses' && 'Saved Addresses'}
                    {activeTab === 'terms' && 'Terms & Conditions'}
                  </span>
                </div>
              </div>
              <div className="toggle-btn-right">
                <span className="toggle-action-label">{isMobileMenuOpen ? 'Hide Menu' : 'Open Menu'}</span>
                {isMobileMenuOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
              </div>
            </button>
          </div>

          {/* Navigation Menu Links (Hidden on mobile by default, opens on icon click) */}
          <nav className={`profile-nav-menu ${isMobileMenuOpen ? 'mobile-open' : 'mobile-collapsed'}`}>
            <button
              type="button"
              className={`profile-nav-item ${activeTab === 'profile' ? 'active' : ''}`}
              onClick={() => { setActiveTab('profile'); setIsMobileMenuOpen(false); }}
            >
              <User size={18} />
              <span>Profile Settings</span>
            </button>

            <button
              type="button"
              className={`profile-nav-item ${activeTab === 'orders' ? 'active' : ''}`}
              onClick={() => {
                setIsMobileMenuOpen(false);
                if (onNavigateOrders) {
                  onNavigateOrders();
                } else {
                  setActiveTab('orders');
                }
              }}
            >
              <Package size={18} />
              <span>Your Orders</span>
              {placedOrders.length > 0 && (
                <span className="nav-item-count">{placedOrders.length}</span>
              )}
            </button>

            <button
              type="button"
              className="profile-nav-item"
              onClick={() => {
                setIsMobileMenuOpen(false);
                if (onNavigateMembership) {
                  onNavigateMembership();
                } else if (onOpenMembershipModal) {
                  onOpenMembershipModal();
                }
              }}
            >
              <Crown size={18} style={{ color: hasActiveMembership ? '#f59e0b' : (isExpired ? '#ef4444' : '#94a3b8') }} />
              <span>Membership</span>
              {hasActiveMembership ? (
                <span className="nav-item-pill" style={{ background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a' }}>Active</span>
              ) : isExpired ? (
                <span className="nav-item-pill" style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca' }}>Expired</span>
              ) : (
                <span className="nav-item-pill" style={{ background: '#e0f2fe', color: '#0369a1' }}>Join</span>
              )}
            </button>

            <button
              type="button"
              className={`profile-nav-item ${activeTab === 'reviews' ? 'active' : ''}`}
              onClick={() => { setActiveTab('reviews'); setIsMobileMenuOpen(false); }}
            >
              <Star size={18} />
              <span>My Reviews</span>
              {reviews.length > 0 && (
                <span className="nav-item-count">{reviews.length}</span>
              )}
            </button>

            <button
              type="button"
              className={`profile-nav-item ${activeTab === 'coupons' ? 'active' : ''}`}
              onClick={() => { setActiveTab('coupons'); setIsMobileMenuOpen(false); }}
            >
              <Ticket size={18} />
              <span>Coupons & Offers</span>
              <span className="nav-item-pill">3 Active</span>
            </button>

            <button
              type="button"
              className={`profile-nav-item ${activeTab === 'notifications' ? 'active' : ''}`}
              onClick={() => { setActiveTab('notifications'); setIsMobileMenuOpen(false); }}
            >
              <Bell size={18} />
              <span>All Notifications</span>
              {notifications.some(n => n.unread) && (
                <span className="nav-unread-dot"></span>
              )}
            </button>

            <button
              type="button"
              className={`profile-nav-item ${activeTab === 'giftcards' ? 'active' : ''}`}
              onClick={() => { setActiveTab('giftcards'); setIsMobileMenuOpen(false); }}
            >
              <Gift size={18} />
              <span>Gift Cards & Balance</span>
            </button>

            <button
              type="button"
              className={`profile-nav-item ${activeTab === 'addresses' ? 'active' : ''}`}
              onClick={() => { setActiveTab('addresses'); setIsMobileMenuOpen(false); }}
            >
              <MapPin size={18} />
              <span>Saved Addresses</span>
            </button>

            <button
              type="button"
              className={`profile-nav-item ${activeTab === 'terms' ? 'active' : ''}`}
              onClick={() => { setActiveTab('terms'); setIsMobileMenuOpen(false); }}
            >
              <FileText size={18} />
              <span>Terms & Conditions</span>
            </button>

            <div className="profile-nav-divider"></div>

            <button
              type="button"
              className="profile-nav-item logout-nav-item"
              onClick={onLogout}
            >
              <LogOut size={18} />
              <span>Sign Out</span>
            </button>
          </nav>
        </aside>

        {/* Right Tab Content Panel */}
        <main className="profile-content-area">
          {profileSuccessMessage && (
            <div className="profile-alert success">
              <Check size={16} />
              <span>{profileSuccessMessage}</span>
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="profile-tab-section animate-fade-in">
              <div className="profile-section-header">
                <div>
                  <h2 className="profile-section-title">Profile Settings & Account</h2>
                  <p className="profile-section-sub">Manage your personal information and contact details.</p>
                </div>
                {!isEditingProfile && (
                  <button
                    type="button"
                    className="profile-action-primary-btn"
                    onClick={() => {
                      setProfileForm({
                        name: currentUser?.fullName || currentUser?.name || '',
                        email: currentUser?.email || '',
                        phone: currentUser?.phone || '',
                        gender: currentUser?.gender || 'Prefer not to say',
                        dob: cleanDob(currentUser?.dob || '')
                      });
                      setIsEditingProfile(true);
                    }}
                  >
                    <Edit3 size={15} />
                    <span>Edit Profile</span>
                  </button>
                )}
              </div>

              {/* View Mode or Edit Mode */}
              {!isEditingProfile ? (
                <>
                  <div className="profile-details-grid">
                  <div className="profile-detail-card">
                    <span className="detail-card-label">Full Name</span>
                    <span className="detail-card-value">{currentUser?.fullName || currentUser?.name || profileForm.name || 'Customer'}</span>
                  </div>
                  <div className="profile-detail-card">
                    <span className="detail-card-label">Email Address</span>
                    <span className="detail-card-value">{currentUser?.email || profileForm.email || 'customer@atomy.in'}</span>
                  </div>
                  <div className="profile-detail-card">
                    <span className="detail-card-label">Mobile Number</span>
                    <span className="detail-card-value">{currentUser?.phone || profileForm.phone || 'Not Provided'}</span>
                  </div>
                  <div className="profile-detail-card">
                    <span className="detail-card-label">Customer ID / Username</span>
                    <span className="detail-card-value">{currentUser?.customerId || currentUser?.username || 'ATOMY-IN-CUSTOMER'}</span>
                  </div>
                  <div className="profile-detail-card" style={{ borderColor: '#bfdbfe', background: '#f8fafc' }}>
                    <span className="detail-card-label">Delivery &amp; Pickup PIN (Fixed)</span>
                    <span
                      className="detail-card-value"
                      style={{ fontFamily: 'monospace', fontSize: '18px', letterSpacing: '5px', fontWeight: 800, color: '#08267e' }}
                    >
                      {currentUser?.deliveryPin || '••••'}
                    </span>
                    <span style={{ fontSize: '11.5px', color: '#64748b', marginTop: '3px', display: 'block' }}>
                      Permanent 4-digit PIN for all deliveries &amp; hub pickups (read-only)
                    </span>
                  </div>
                  <div className="profile-detail-card">
                    <span className="detail-card-label">Gender</span>
                    {currentUser?.gender || profileForm.gender ? (
                      <span className="detail-card-value">{currentUser?.gender || profileForm.gender}</span>
                    ) : (
                      <span
                        className="detail-card-value"
                        aria-hidden="true"
                        style={{ filter: 'blur(5px)', userSelect: 'none', opacity: 0.55 }}
                      >
                        ••••••••
                      </span>
                    )}
                  </div>
                  <div className="profile-detail-card">
                    <span className="detail-card-label">Date of Birth</span>
                    {cleanDob(currentUser?.dob || profileForm.dob) ? (
                      <span className="detail-card-value">{cleanDob(currentUser?.dob || profileForm.dob)}</span>
                    ) : (
                      <span
                        className="detail-card-value"
                        aria-hidden="true"
                        style={{ filter: 'blur(5px)', userSelect: 'none', opacity: 0.55 }}
                      >
                        •• / •• / ••••
                      </span>
                    )}
                  </div>
                </div>

                {hasActiveMembership ? (
                  <div style={{
                    marginTop: '20px',
                    padding: '16px 20px',
                    background: 'linear-gradient(135deg, #fefce8 0%, #fef9c3 100%)',
                    border: '1px solid #fef08a',
                    borderRadius: '12px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '10px',
                        backgroundColor: '#fef08a',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '1px solid #fde047'
                      }}>
                        <Crown size={22} color="#ca8a04" />
                      </div>
                      <div>
                        <div style={{ fontSize: '14px', fontWeight: 700, color: '#854d0e', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>Atomy Distributor Membership</span>
                          <span style={{
                            fontSize: '11px',
                            background: '#854d0e',
                            color: '#fff',
                            padding: '2px 8px',
                            borderRadius: '10px',
                            fontWeight: 600
                          }}>
                            {String(currentUser?.membership?.plan || '').toUpperCase() === 'MONTHLY' ? 'Monthly VIP' : 'Annual VIP'}
                          </span>
                        </div>
                        <div style={{ fontSize: '12px', color: '#a16207', marginTop: '4px', display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                          {memEnrolled && <span>Joined: <strong>{formatProfileDate(memEnrolled)}</strong></span>}
                          {memExpiry && <span>Expires: <strong>{formatProfileDate(memExpiry)}</strong></span>}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onNavigateMembership}
                      style={{
                        padding: '7px 14px',
                        background: '#854d0e',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      <Sparkles size={13} /> View Privileges
                    </button>
                  </div>
                ) : isExpired ? (
                  <div style={{
                    marginTop: '20px',
                    padding: '16px 20px',
                    background: 'linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)',
                    border: '1px solid #fecaca',
                    borderRadius: '12px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '10px',
                        backgroundColor: '#fee2e2',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '1px solid #fca5a5'
                      }}>
                        <AlertCircle size={22} color="#dc2626" />
                      </div>
                      <div>
                        <div style={{ fontSize: '14px', fontWeight: 700, color: '#991b1b', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>Atomy Distributor Membership</span>
                          <span style={{
                            fontSize: '11px',
                            background: '#dc2626',
                            color: '#fff',
                            padding: '2px 8px',
                            borderRadius: '10px',
                            fontWeight: 600
                          }}>
                            Expired
                          </span>
                        </div>
                        <div style={{ fontSize: '12px', color: '#b91c1c', marginTop: '4px', display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                          <span>{expiryInfo?.isToday ? 'Expired Today' : `Expired on ${expiryInfo?.expiryDateStr || formatProfileDate(memExpiry)}`}</span>
                          <span>Reactivate to unlock wholesale DP rates and PV accumulation</span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onNavigateMembership}
                      style={{
                        padding: '7px 14px',
                        background: '#dc2626',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      Reactivate Membership
                    </button>
                  </div>
                ) : null}
              </>
              ) : (
                <form onSubmit={handleSaveProfile} className="profile-edit-form">
                  <div className="form-grid-2">
                    <div className="form-field-group">
                      <label className="field-label">Full Name</label>
                      <input
                        type="text"
                        className="profile-field-input"
                        value={profileForm.name}
                        onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                        required
                      />
                    </div>
                    <div className="form-field-group">
                      <label className="field-label">Email Address</label>
                      <input
                        type="email"
                        className="profile-field-input"
                        value={profileForm.email}
                        onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                        required
                      />
                    </div>
                    <div className="form-field-group">
                      <label className="field-label">Mobile Number</label>
                      <input
                        type="tel"
                        className="profile-field-input"
                        placeholder="10-digit mobile number"
                        value={profileForm.phone}
                        onChange={(e) => setProfileForm({ ...profileForm, phone: normalizeIndianMobile(e.target.value) })}
                        maxLength={15}
                      />
                    </div>
                    <div className="form-field-group">
                      <label className="field-label">Gender</label>
                      <select
                        className="profile-field-input"
                        value={profileForm.gender}
                        onChange={(e) => setProfileForm({ ...profileForm, gender: e.target.value })}
                      >
                        <option value="Prefer not to say">Prefer not to say</option>
                        <option value="Female">Female</option>
                        <option value="Male">Male</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div className="form-field-group">
                      <label className="field-label">Date of Birth</label>
                      <input
                        type="date"
                        className="profile-field-input"
                        min="1900-01-01"
                        max={new Date().toISOString().split('T')[0]}
                        value={cleanDob(profileForm.dob)}
                        onChange={(e) => {
                          const val = cleanDob(e.target.value);
                          setProfileForm({ ...profileForm, dob: val });
                        }}
                      />
                    </div>
                  </div>

                  <div className="profile-form-btn-row">
                    <button type="submit" className="profile-save-btn" disabled={isSavingProfile}>
                      {isSavingProfile ? 'Saving...' : 'Save Changes'}
                    </button>
                    <button
                      type="button"
                      className="profile-cancel-btn"
                      onClick={() => setIsEditingProfile(false)}
                      disabled={isSavingProfile}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {/* FAQs Section (Flipkart-style Personal Settings FAQs) */}
              <div className="profile-faqs-card">
                <div className="profile-faqs-header">
                  <div className="profile-faqs-icon-badge">
                    <HelpCircle size={18} />
                  </div>
                  <div>
                    <h3 className="profile-faqs-title">FAQs</h3>
                    <p className="profile-faqs-sub">Answers to common queries regarding updating personal contact and account details</p>
                  </div>
                </div>

                <div className="profile-faqs-list">
                  <div className="profile-faq-item">
                    <h4 className="profile-faq-question">
                      What happens when I update my email address (or mobile number)?
                    </h4>
                    <p className="profile-faq-answer">
                      Your login email id (or mobile number) changes, likewise. You'll receive all your account related communication on your updated email address (or mobile number).
                    </p>
                  </div>

                  <div className="profile-faq-item">
                    <h4 className="profile-faq-question">
                      When will my Atomy account be updated with the new email address (or mobile number)?
                    </h4>
                    <p className="profile-faq-answer">
                      It happens as soon as you confirm the verification code sent to your email (or mobile) and save the changes.
                    </p>
                  </div>

                  <div className="profile-faq-item">
                    <h4 className="profile-faq-question">
                      What happens to my existing Atomy account when I update my email address (or mobile number)?
                    </h4>
                    <p className="profile-faq-answer">
                      Updating your email address (or mobile number) doesn't invalidate your account. Your account remains fully functional. You'll continue seeing your Order history, saved information and personal details.
                    </p>
                  </div>
                </div>
              </div>

              {/* Bottom Sign Out of Account */}
              <div className="profile-signout-card">
                <div className="profile-signout-card-left">
                  <div className="profile-signout-icon-box">
                    <LogOut size={20} />
                  </div>
                  <div>
                    <h3 className="profile-signout-title">Sign Out of Account</h3>
                    <p className="profile-signout-sub">Sign out from your Atomy customer account on this browser</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="profile-bottom-signout-btn"
                  onClick={onLogout}
                  title="Sign out of your Atomy account"
                >
                  <LogOut size={16} />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: YOUR ORDERS - CONNECTED DIRECTLY TO OFFICIAL ORDER HISTORY */}
          {activeTab === 'orders' && (
            <div className="profile-tab-section animate-fade-in profile-orders-integrated-section">
              <OrderHistoryPage
                onNavigateHome={onNavigateHome}
                onNavigateBack={onNavigateBack}
                onAddToCart={onAddToCart}
                onProductClick={onProductClick}
                placedOrders={placedOrders}
              />
            </div>
          )}

          {/* TAB 4: MY REVIEWS - DYNAMICALLY SYNCED WITH ORDER HISTORY DELIVERED ORDERS */}
          {activeTab === 'reviews' && (
            <div className="profile-tab-section animate-fade-in">
              <div className="profile-section-header">
                <div>
                  <h2 className="profile-section-title">My Product Reviews & Ratings</h2>
                  <p className="profile-section-sub">Your authentic feedback submitted for delivered Atomy products.</p>
                </div>
                {reviews.length > 0 && (
                  <span className="reviews-summary-badge">
                    {reviews.length} {reviews.length === 1 ? 'Delivered Review' : 'Delivered Reviews'}
                  </span>
                )}
              </div>

              {reviews.length === 0 ? (
                <div className="review-empty-state-card">
                  <div className="review-empty-icon-wrap">
                    <Star size={38} className="review-empty-star-icon" />
                  </div>
                  <h3 className="review-empty-title">No Product Reviews Yet</h3>
                  <p className="review-empty-desc">
                    You can rate and share your experience for any delivered products directly from your Order History tab.
                  </p>
                  <button
                    type="button"
                    className="review-empty-cta-btn"
                    onClick={() => setActiveTab('orders')}
                  >
                    <Package size={16} />
                    <span>View Delivered Orders to Review</span>
                  </button>
                </div>
              ) : (
                <div className="reviews-list-wrapper">
                  {reviews.map((rev) => (
                    <div key={rev.id || `${rev.orderId}_${rev.productId}`} className="customer-review-card">
                      <div className="review-card-header-row">
                        <div className="review-product-info-col">
                          <img
                            src={rev.productImage || 'https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg'}
                            alt={rev.productName}
                            className="review-product-thumb"
                            onError={(e) => {
                              e.target.onerror = null;
                              e.target.src = 'https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg';
                            }}
                          />
                          <div>
                            <h4
                              className="review-product-name"
                              style={{ cursor: onProductClick && rev.productId ? 'pointer' : 'default' }}
                              onClick={() => {
                                if (onProductClick && rev.productId) {
                                  onProductClick({ id: rev.productId, name: rev.productName });
                                }
                              }}
                            >
                              {rev.productName}
                            </h4>
                            <div className="review-badges-row">
                              {rev.orderId && (
                                <span className="review-order-pill" title={`Order ID: ${rev.orderId}`}>
                                  Order #{rev.orderId}
                                </span>
                              )}
                              <span className="verified-buyer-pill">
                                <Check size={12} /> Verified Purchaser
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="review-rating-col">
                          <div className="review-stars-row">
                            {[...Array(5)].map((_, i) => (
                              <Star
                                key={i}
                                size={15}
                                fill={i < (rev.rating || 5) ? "#f59e0b" : "none"}
                                stroke="#f59e0b"
                              />
                            ))}
                            <span className="review-rating-number">({rev.rating || 5}/5)</span>
                          </div>
                          <span className="review-date">{rev.date}</span>
                        </div>
                      </div>

                      {rev.reviewTitle && (
                        <h5 className="review-card-headline">"{rev.reviewTitle}"</h5>
                      )}
                      <p className="review-card-text">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: COUPONS & OFFERS */}
          {activeTab === 'coupons' && (
            <div className="profile-tab-section animate-fade-in">
              <div className="profile-section-header">
                <div>
                  <h2 className="profile-section-title">Coupons & Promo Vouchers</h2>
                  <p className="profile-section-sub">Redeem promo codes and view active discount vouchers for checkout.</p>
                </div>
              </div>

              {/* Enter Promo Code Card */}
              <div className="coupon-redeem-card">
                <h3 className="coupon-redeem-title">Have a Promotional Code?</h3>
                <form onSubmit={handleApplyCoupon} className="coupon-input-row">
                  <input
                    type="text"
                    placeholder="Enter Coupon / Promo Code (e.g. WELCOME10)"
                    className="profile-field-input"
                    value={couponCodeInput}
                    onChange={(e) => setCouponCodeInput(e.target.value)}
                  />
                  <button type="submit" className="coupon-apply-btn">
                    Apply Code
                  </button>
                </form>
                {couponMessage && (
                  <div className="coupon-alert-msg">{couponMessage}</div>
                )}
              </div>

              {/* Coupons List */}
              <div className="coupons-grid">
                {coupons.map((c) => (
                  <div key={c.id} className="coupon-voucher-card">
                    <div className="coupon-card-left">
                      <span className="coupon-badge-discount">{c.discount}</span>
                      <span className="coupon-badge-code">{c.code}</span>
                    </div>
                    <div className="coupon-card-right">
                      <h4 className="coupon-title">{c.title}</h4>
                      <p className="coupon-desc">{c.description}</p>
                      <div className="coupon-expiry">
                        <Clock size={13} />
                        <span>Valid till {c.validTill}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 6: ALL NOTIFICATIONS */}
          {activeTab === 'notifications' && (
            <div className="profile-tab-section animate-fade-in">
              <div className="profile-section-header">
                <div>
                  <h2 className="profile-section-title">All Notifications & Alerts</h2>
                  <p className="profile-section-sub">Stay informed on orders, exclusive member perks, and platform announcements.</p>
                </div>
                {notifications.some(n => n.unread) && (
                  <button
                    type="button"
                    className="profile-action-secondary-btn"
                    onClick={handleMarkAllRead}
                  >
                    Mark All as Read
                  </button>
                )}
              </div>

              <div className="notifications-list-wrapper">
                {notifications.length === 0 ? (
                  <div className="empty-notifications-card" style={{ padding: '48px 24px', textAlign: 'center', background: '#ffffff', borderRadius: '10px', border: '1px dashed #cbd5e1' }}>
                    <BellOff size={40} color="#94a3b8" style={{ margin: '0 auto 12px', display: 'block' }} />
                    <h4 style={{ margin: '0 0 6px', fontSize: '15px', fontWeight: '700', color: '#1e293b' }}>No Notifications Yet</h4>
                    <p style={{ margin: 0, fontSize: '13px', color: '#64748b', maxWidth: '380px', marginInline: 'auto' }}>
                      You're all caught up! Real-time alerts regarding your orders, PV bonuses, and official announcements will appear here.
                    </p>
                  </div>
                ) : (
                  notifications.map((notif) => (
                    <div
                      key={notif.id}
                      className={`notification-item-card ${notif.unread ? 'unread' : ''}`}
                      onClick={() => handleNotificationClick(notif.id)}
                      style={{ cursor: notif.unread ? 'pointer' : 'default' }}
                      title={notif.unread ? 'Click to mark as read' : undefined}
                    >
                      <div className="notification-icon-wrap">
                        <Bell size={18} />
                      </div>
                      <div className="notification-content-wrap">
                        <div className="notification-header-row">
                          <h4 className="notification-title">{notif.title}</h4>
                          <span className="notification-timestamp">{notif.time || formatRelativeTime(notif.createdAt)}</span>
                        </div>
                        <p className="notification-msg">{notif.message}</p>
                      </div>
                      {notif.unread && <span className="notification-unread-dot"></span>}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 7: GIFT CARDS */}
          {activeTab === 'giftcards' && (
            <div className="profile-tab-section animate-fade-in">
              <div className="profile-section-header">
                <div>
                  <h2 className="profile-section-title">Gift Cards & Store Balance</h2>
                  <p className="profile-section-sub">Redeem Atomy India E-Gift cards or use store credit towards purchases.</p>
                </div>
              </div>

              {/* Balance Showcase Card */}
              <div className="giftcard-balance-card">
                <div className="giftcard-card-content">
                  <span className="balance-label">Total Usable Store Credit</span>
                  <h3 className="balance-amount">₹ {giftCardBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</h3>
                  <span className="balance-note">Can be applied instantly at checkout on any order</span>
                </div>
                <div className="giftcard-card-icon">
                  <Gift size={44} />
                </div>
              </div>

              {/* SuperCoin Style PV to Cash Conversion Box */}
              <div className="pv-supercoin-redeem-card">
                <div className="pv-supercoin-header">
                  <div className="pv-supercoin-badge">
                    <Sparkles size={18} />
                  </div>
                  <div>
                    <h4 className="pv-supercoin-title">PV Rewards Store (SuperCoin Zone)</h4>
                    <p className="pv-supercoin-sub">Convert your earned order PV points into instant Wallet Store Credit (10,000 PV = ₹ 100)</p>
                  </div>
                </div>

                <div className="pv-supercoin-stats-row">
                  <div className="pv-stat-box">
                    <span className="pv-stat-sublabel">Your Available PV</span>
                    <strong className="pv-stat-highlight">{availablePV.toLocaleString('en-IN')} PV</strong>
                  </div>
                  <div className="pv-arrow-symbol">➔</div>
                  <div className="pv-stat-box">
                    <span className="pv-stat-sublabel">Redeemable Value</span>
                    <strong className="pv-stat-cash">₹ {Math.floor(availablePV / 10000) * 100} Cash Discount</strong>
                  </div>
                </div>

                {availablePV >= 10000 ? (
                  <button
                    type="button"
                    className="pv-convert-btn active"
                    onClick={handleRedeemPv}
                  >
                    <Sparkles size={16} />
                    <span>Convert 10,000 PV to ₹ 100 Wallet Cash</span>
                  </button>
                ) : (
                  <div className="pv-progress-indicator">
                    <div className="pv-progress-bar-wrap">
                      <div
                        className="pv-progress-bar-fill"
                        style={{ width: `${Math.min(100, (availablePV / 10000) * 100)}%` }}
                      ></div>
                    </div>
                    <span className="pv-progress-text">
                      Earn {(10000 - availablePV).toLocaleString('en-IN')} more PV on your next order to unlock ₹ 100 Wallet Credit!
                    </span>
                  </div>
                )}
              </div>

              {/* Redeem Gift Card Form */}
              <div className="redeem-card-box">
                <h4 className="redeem-title">Redeem an E-Gift Card</h4>
                <p className="redeem-sub">Enter your 16-digit gift card code or PIN below to add credit to your account:</p>
                
                {redeemMessage && (
                  <div className="profile-alert success">
                    <Check size={16} />
                    <span>{redeemMessage}</span>
                  </div>
                )}

                <form onSubmit={handleRedeemGiftCard} className="redeem-input-row">
                  <input
                    type="text"
                    maxLength={16}
                    placeholder="Enter 16-digit gift card code"
                    className="profile-field-input"
                    value={redeemCardCode}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^a-zA-Z0-9]/g, '').slice(0, 16);
                      setRedeemCardCode(val);
                    }}
                    required
                  />
                  <button type="submit" className="redeem-submit-btn">
                    Add to Balance
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 8: SAVED ADDRESSES */}
          {activeTab === 'addresses' && (
            <div className="profile-tab-section animate-fade-in">
              <div className="profile-section-header">
                <div>
                  <h2 className="profile-section-title">Saved Shipping Addresses</h2>
                  <p className="profile-section-sub">Manage your delivery addresses for seamless direct shipping.</p>
                </div>
                {!isAddingAddress && (
                  <button
                    type="button"
                    className="profile-action-primary-btn"
                    onClick={handleOpenAddAddress}
                  >
                    <Plus size={15} />
                    <span>Add New Address</span>
                  </button>
                )}
              </div>

              {isAddingAddress && (
                <form onSubmit={handleSaveAddress} className="add-address-form-card">
                  <h3 className="add-address-title">
                    {editingAddressId ? 'Edit Delivery Address' : 'Add Delivery Address'}
                  </h3>

                  {/* Top Location Bar: Use Current Location Button & Feedback */}
                  <div className="modal-current-location-banner" style={{ marginBottom: '16px' }}>
                    <button
                      type="button"
                      className={`btn-modal-gps-location ${isLocationDetected ? 'location-detected-success' : ''}`}
                      onClick={handleDetectCurrentLocation}
                      disabled={isDetectingLocation}
                    >
                      {isDetectingLocation ? (
                        <>
                          <Loader2 size={16} className="spin-icon animate-spin" />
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

                  <div className="form-grid-2">
                    <div className="form-field-group">
                      <label className="field-label">Address Tag / Type</label>
                      <select
                        className="profile-field-input"
                        value={newAddressForm.type}
                        onChange={(e) => setNewAddressForm({ ...newAddressForm, type: e.target.value })}
                      >
                        {(() => {
                          const hasHome = addresses.some(a => a.id !== editingAddressId && (a.tag || a.type || '').toLowerCase().trim() === 'home');
                          const hasOffice = addresses.some(a => a.id !== editingAddressId && (a.tag || a.type || '').toLowerCase().trim() === 'office');
                          return (
                            <>
                              <option value="Home" disabled={hasHome}>
                                Home (7 AM - 9 PM delivery){hasHome ? ' - Already Saved (1 max)' : ''}
                              </option>
                              <option value="Office" disabled={hasOffice}>
                                Office (10 AM - 6 PM delivery){hasOffice ? ' - Already Saved (1 max)' : ''}
                              </option>
                              <option value="Other">Other (Unlimited locations)</option>
                            </>
                          );
                        })()}
                      </select>
                    </div>

                    <div className="form-field-group">
                      <label className="field-label">Recipient Full Name</label>
                      <input
                        type="text"
                        placeholder="Full Name"
                        className="profile-field-input"
                        value={newAddressForm.fullName}
                        onChange={(e) => setNewAddressForm({ ...newAddressForm, fullName: e.target.value })}
                        required
                      />
                    </div>

                    <div className="form-field-group">
                      <label className="field-label">Mobile Contact Number</label>
                      <input
                        type="tel"
                        placeholder="10-digit mobile number"
                        className="profile-field-input"
                        value={newAddressForm.phone}
                        onChange={(e) => setNewAddressForm({ ...newAddressForm, phone: normalizeIndianMobile(e.target.value) })}
                        maxLength={15}
                        required
                      />
                    </div>

                    <div className="form-field-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label className="field-label">PIN Code</label>
                        {isLookingUpPincode && (
                          <span style={{ fontSize: '11px', color: '#08267e', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Loader2 size={11} className="animate-spin" /> Finding...
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        placeholder="e.g. 560001"
                        className="profile-field-input"
                        value={newAddressForm.pincode}
                        onChange={handleFormPincodeChange}
                        maxLength={6}
                        required
                      />
                    </div>

                    {/* Specific Areas Auto-Detected for this PIN */}
                    {availableAreas.length > 0 && (
                      <div className="form-field-group full-width" style={{ background: '#f8fafc', padding: '10px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                        <span style={{ fontSize: '12px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '6px' }}>
                          Specific Areas / Post Offices in PIN {newAddressForm.pincode} (Click to add):
                        </span>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {availableAreas.slice(0, 8).map(area => (
                            <button
                              key={area}
                              type="button"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                background: (newAddressForm.street || '').toLowerCase().includes(area.toLowerCase()) ? '#e0f2fe' : '#ffffff',
                                border: (newAddressForm.street || '').toLowerCase().includes(area.toLowerCase()) ? '1px solid #08267e' : '1px solid #cbd5e1',
                                color: (newAddressForm.street || '').toLowerCase().includes(area.toLowerCase()) ? '#08267e' : '#475569',
                                padding: '4px 8px',
                                borderRadius: '12px',
                                fontSize: '11.5px',
                                cursor: 'pointer'
                              }}
                              onClick={() => handleSelectAreaChip(area)}
                            >
                              <MapPin size={11} />
                              <span>{area}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="form-field-group full-width">
                      <label className="field-label">Street Address & Landmark</label>
                      <input
                        type="text"
                        placeholder="House / Flat No., Building, Street Area"
                        className="profile-field-input"
                        value={newAddressForm.street}
                        onChange={(e) => setNewAddressForm({ ...newAddressForm, street: e.target.value })}
                        required
                      />
                    </div>

                    <div className="form-field-group">
                      <label className="field-label">City / District</label>
                      <input
                        type="text"
                        placeholder="City"
                        className="profile-field-input"
                        value={newAddressForm.city}
                        onChange={(e) => setNewAddressForm({ ...newAddressForm, city: e.target.value })}
                        required
                      />
                    </div>

                    <div className="form-field-group">
                      <label className="field-label">State</label>
                      <input
                        type="text"
                        placeholder="State"
                        className="profile-field-input"
                        value={newAddressForm.state}
                        onChange={(e) => setNewAddressForm({ ...newAddressForm, state: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className="profile-form-btn-row">
                    <button type="submit" className="profile-save-btn">
                      {editingAddressId ? 'Update Address' : 'Save Address'}
                    </button>
                    <button type="button" className="profile-cancel-btn" onClick={handleCancelAddress}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="addresses-grid">
                {addresses.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b', width: '100%', gridColumn: '1 / -1' }}>
                    <MapPin size={40} color="#94a3b8" style={{ marginBottom: '10px' }} />
                    <h4 style={{ color: '#1e293b', fontSize: '16px', margin: '0 0 6px' }}>No Delivery Addresses Added Yet</h4>
                    <p style={{ fontSize: '13.5px', margin: '0 0 16px' }}>Add your doorstep delivery address to complete orders smoothly.</p>
                  </div>
                ) : (
                  addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className={`address-card ${addr.isDefault ? 'default' : ''}`}
                    style={!addr.isDefault && addresses.length > 1 ? { cursor: 'pointer' } : undefined}
                    onClick={() => {
                      if (!addr.isDefault && addresses.length > 1) {
                        handleSetDefaultAddress(addr.id, true);
                      }
                    }}
                  >
                    <div className="address-card-header">
                      <span className="address-type-tag">{addr.type || addr.tag || 'Home'}</span>
                      {addr.isDefault && (
                        <span className="default-address-pill">Default Delivery Address</span>
                      )}
                    </div>
                    <h4 className="address-recipient">{addr.fullName || addr.recipientName}</h4>
                    <p className="address-line">{addr.street || addr.addressLine1}</p>
                    <p className="address-line">{addr.city}, {addr.state} - {addr.pincode}</p>
                    <p className="address-phone"><Phone size={12} /> {addr.phone || addr.recipientPhone}</p>
                    <div className="address-card-actions" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="address-action-btn edit"
                        onClick={() => handleOpenEditAddress(addr)}
                        title="Edit this address"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#08267e', fontWeight: '600' }}
                      >
                        <Edit3 size={13} />
                        <span>Edit</span>
                      </button>
                      {!addr.isDefault && (
                        <button
                          type="button"
                          className="address-action-btn"
                          onClick={() => handleSetDefaultAddress(addr.id, true)}
                        >
                          Change Address
                        </button>
                      )}
                      <button
                        type="button"
                        className="address-action-btn delete"
                        onClick={() => handleDeleteAddress(addr.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )))}
              </div>
            </div>
          )}

          {/* TAB 9: TERMS & CONDITIONS */}
          {activeTab === 'terms' && (
            <div className="profile-tab-section animate-fade-in terms-tab-section">
              <div className="profile-section-header">
                <div>
                  <h2 className="profile-section-title">Terms & Conditions</h2>
                  <p className="profile-section-subtitle">
                    Official Customer Agreement, Product Policies & Consumer Protection Guidelines • Atomy India
                  </p>
                </div>
                <div className="terms-compliance-pill">
                  <ShieldCheck size={14} />
                  <span>Consumer Protection Compliant</span>
                </div>
              </div>

              {/* Quick Legal Overview Notice */}
              <div className="terms-intro-box">
                <div className="terms-intro-header">
                  <Shield size={20} className="terms-shield-icon" />
                  <div>
                    <h4>Atomy Enterprise India Pvt. Ltd. Customer Agreement</h4>
                    <p>Last updated: October 2026 • Valid across all states & Union Territories of India</p>
                  </div>
                </div>
                <p className="terms-intro-text">
                  Welcome to the official shopping mall and customer portal of Atomy India. By accessing our services, creating a customer account, browsing products, or placing an order, you agree to adhere to the following Terms and Conditions, established under the Consumer Protection (Direct Selling) Rules, 2021 and Information Technology Act, 2000.
                </p>
              </div>

              {/* Comprehensive Terms Sections */}
              <div className="terms-sections-list">
                {/* 1. Account & Membership */}
                <div className="terms-policy-card">
                  <div className="terms-policy-number">01</div>
                  <div className="terms-policy-body">
                    <h3 className="terms-policy-title">Customer Membership & Account Security</h3>
                    <p>
                      Customer registration on Atomy India is completely free with zero renewal fees. Customers must be 18 years of age or older and possess a valid Indian mobile number and email ID.
                    </p>
                    <ul className="terms-policy-bullets">
                      <li>You are solely responsible for maintaining the confidentiality of your login credentials and personal password.</li>
                      <li>Any order placed through an authenticated account will be deemed authorized by the registered customer.</li>
                      <li>In accordance with statutory Indian directives, PAN and KYC verification may be requested for high-value orders or compensation eligibility.</li>
                    </ul>
                  </div>
                </div>

                {/* 2. Absolute Quality, Absolute Price & PV */}
                <div className="terms-policy-card">
                  <div className="terms-policy-number">02</div>
                  <div className="terms-policy-body">
                    <h3 className="terms-policy-title">Pricing, Taxes & Point Value (PV) System</h3>
                    <p>
                      Atomy operates on the founding philosophy of <strong>Absolute Quality, Absolute Price</strong>, ensuring world-class masstige products at the lowest possible consumer prices.
                    </p>
                    <ul className="terms-policy-bullets">
                      <li>All displayed product prices are in Indian Rupees (₹) and are inclusive of all applicable Goods and Services Tax (GST).</li>
                      <li>Point Value (PV) points are automatically calculated and attributed to your registered member ID upon confirmed payment.</li>
                      <li>Personal PV accumulated from purchases never expires and remains permanently valid with your active customer account.</li>
                    </ul>
                  </div>
                </div>

                {/* 3. Ordering & Payment */}
                <div className="terms-policy-card">
                  <div className="terms-policy-number">03</div>
                  <div className="terms-policy-body">
                    <h3 className="terms-policy-title">Ordering, Checkout & Payment Protection</h3>
                    <p>
                      While product catalog browsing and price checking are open to all visitors, ordering and wishlist features strictly require a registered and authenticated account.
                    </p>
                    <ul className="terms-policy-bullets">
                      <li>We accept UPI (Google Pay, PhonePe, Paytm, BHIM), Net Banking, Major Credit & Debit Cards, and Atomy Gift Cards/Vouchers.</li>
                      <li>Payment gateways utilize 256-bit bank-grade SSL encryption adhering to PCI-DSS Level 1 compliance standards.</li>
                      <li>An instantaneous order confirmation with invoice and tracking reference is dispatched via SMS and registered email upon successful transaction.</li>
                    </ul>
                  </div>
                </div>

                {/* 4. Shipping & Delivery */}
                <div className="terms-policy-card">
                  <div className="terms-policy-number">04</div>
                  <div className="terms-policy-body">
                    <h3 className="terms-policy-title">Shipping, Logistics & Delivery Timelines</h3>
                    <p>
                      Atomy delivers nationwide across India through tier-1 logistics partners including Blue Dart, Delhivery, DTDC, and India Post.
                    </p>
                    <ul className="terms-policy-bullets">
                      <li>Orders are dispatched through nearby regional hubs for fast delivery within 2 days across all standard regions (remote mountain, forest, or limited connectivity areas take up to 3 days).</li>
                      <li>Free delivery is automatically applied to all orders with total cart values exceeding ₹3,000.</li>
                      <li>Customers can track live consignment milestones directly through our Customer Portal tracking system.</li>
                    </ul>
                  </div>
                </div>

                {/* 5. 30-Day Return & 100% Refund */}
                <div className="terms-policy-card highlight-policy">
                  <div className="terms-policy-number">05</div>
                  <div className="terms-policy-body">
                    <h3 className="terms-policy-title">30-Day 100% Money-Back Guarantee & Returns</h3>
                    <p>
                      We stand behind the absolute quality of every genuine product. If you are not completely satisfied with your purchase, you are protected by our consumer refund guarantee.
                    </p>
                    <ul className="terms-policy-bullets">
                      <li>Unopened and undamaged items in original manufacturer packaging can be returned within 30 days of delivery.</li>
                      <li>In the rare event of transit damage or manufacturing defect, notify support within 48 hours for immediate doorstep replacement.</li>
                      <li>Approved refunds are credited directly to the customer's original payment method or wallet within 5-7 banking days.</li>
                    </ul>
                  </div>
                </div>

                {/* 6. Privacy & Data Protection */}
                <div className="terms-policy-card">
                  <div className="terms-policy-number">06</div>
                  <div className="terms-policy-body">
                    <h3 className="terms-policy-title">Privacy Policy & Personal Data Protection</h3>
                    <p>
                      Your privacy is paramount. Atomy India complies strictly with the Digital Personal Data Protection (DPDP) Act, 2023.
                    </p>
                    <ul className="terms-policy-bullets">
                      <li>Personal credentials, shipping addresses, and transaction histories are stored in encrypted, certified cloud repositories.</li>
                      <li>We strictly do NOT sell, rent, or lease customer contact details or purchase histories to any third-party marketing entities.</li>
                      <li>You may update, review, or request removal of your saved addresses and personal details at any time through this Profile Settings dashboard.</li>
                    </ul>
                  </div>
                </div>

                {/* 7. Grievance & Official Contacts */}
                <div className="terms-policy-card">
                  <div className="terms-policy-number">07</div>
                  <div className="terms-policy-body">
                    <h3 className="terms-policy-title">Grievance Redressal & Customer Care</h3>
                    <p>
                      For any questions, order inquiries, returns assistance, or grievance escalations, please contact our dedicated support team:
                    </p>
                    <div className="terms-contact-grid">
                      <div className="terms-contact-item">
                        <Phone size={15} />
                        <div>
                          <strong>Toll-Free Customer Care</strong>
                          <span>1800-123-ATOMY (1800-123-2866)</span>
                        </div>
                      </div>
                      <div className="terms-contact-item">
                        <Mail size={15} />
                        <div>
                          <strong>Customer Care Email</strong>
                          <span>support@atomy.in</span>
                        </div>
                      </div>
                      <div className="terms-contact-item">
                        <Shield size={15} />
                        <div>
                          <strong>Grievance Officer</strong>
                          <span>grievance@atomy.in</span>
                        </div>
                      </div>
                      <div className="terms-contact-item">
                        <Clock size={15} />
                        <div>
                          <strong>Operating Hours</strong>
                          <span>Mon – Fri: 9:30 AM to 6:00 PM IST</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
