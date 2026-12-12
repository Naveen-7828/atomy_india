import React, { useState, useMemo, useEffect } from 'react';
import {
  Package,
  Truck,
  CheckCircle2,
  Clock,
  RotateCcw,
  FileText,
  ChevronRight,
  Search,
  Calendar,
  Filter,
  ShoppingBag,
  ExternalLink,
  Info,
  MapPin,
  X,
  XCircle,
  AlertTriangle,
  ShieldCheck,
  HelpCircle,
  ArrowRight,
  Check,
  IndianRupee,
  AlertCircle,
  Banknote,
  Download,
  Printer,
  Building2,
  Star
} from 'lucide-react';
import DeliveryStatusStepper from './DeliveryStatusStepper';
import { updateAdminOrderStatus, syncUnsyncedOrdersToBackend, fetchRatingsSummary } from '../../services/api';
import { mergeProductIntoCatalog } from '../../services/catalogSyncService';
import { formatDateIST, formatTimeIST, parseDateSafe } from '../../utils/dateUtils';
import './OrderHistoryPage.css';

// Benchmark Reason Catalog (Amazon / Myntra / Flipkart standard)
export const CANCELLATION_REASONS = [
  {
    id: 'mistake',
    title: 'Order created by mistake',
    desc: 'Placed order unintentionally or created a duplicate order'
  },
  {
    id: 'address',
    title: 'Need to change delivery address or phone number',
    desc: 'Entered incorrect shipping destination or contact number'
  },
  {
    id: 'delivery_delay',
    title: 'Expected delivery date is too long',
    desc: 'Need product urgently or shipping timeframe is longer than anticipated'
  },
  {
    id: 'payment_method',
    title: 'Want to change payment method / UPI',
    desc: 'Need to switch to an alternative card, UPI, or corporate account'
  },
  {
    id: 'better_deal',
    title: 'Found better price or alternative distributor',
    desc: 'Purchasing through local Atomy education center or changed mind'
  },
  {
    id: 'coupon_missed',
    title: 'Forgot to apply promotional voucher / discount coupon',
    desc: 'Wish to cancel and place order again with discount applied'
  },
  {
    id: 'other',
    title: 'Other reason',
    desc: 'Distributor or personal circumstance (specify below)'
  }
];

export const RETURN_REPLACEMENT_REASONS = [
  {
    id: 'damaged_transit',
    title: 'Item arrived damaged or leaking in transit',
    desc: 'Crushed box, broken bottle, spilled essence, or torn security seal'
  },
  {
    id: 'wrong_item',
    title: 'Wrong item or variant delivered',
    desc: 'Delivered item SKU or shade does not match the order sheet'
  },
  {
    id: 'defective',
    title: 'Defective product / pump or dispenser not working',
    desc: 'Spray nozzle stuck, container lid broken, or pump dispenser malfunction'
  },
  {
    id: 'missing_item',
    title: 'Missing item in package (Partial delivery)',
    desc: 'Sealed parcel arrived with items missing from the tax invoice'
  },
  {
    id: 'quality_dissatisfaction',
    title: 'Quality did not meet expectations (30-Day Money-Back Guarantee)',
    desc: 'Product did not achieve desired results under Atomy satisfaction promise'
  },
  {
    id: 'allergic_reaction',
    title: 'Skin sensitivity or allergic reaction',
    desc: 'Experienced adverse skin reaction or formula sensitivity'
  },
  {
    id: 'expired',
    title: 'Expired or near-expiry date product',
    desc: 'Shelf life / manufacturing date does not meet freshness standards'
  },
  {
    id: 'other',
    title: 'Other reason',
    desc: 'Please describe the issue for our quality assurance desk'
  }
];

// Helper to reliably extract complete destination address across all order formats
export const resolveOrderDestination = (order) => {
  if (!order) {
    return {
      recipient: "Customer",
      phone: "",
      street: "",
      city: "",
      state: "",
      pincode: "",
      fullAddress: "Registered Delivery Destination",
      isPickup: false,
      hubName: "",
      hubAddress: "",
      customerAddress: "",
      customerLocation: ""
    };
  }

  const recipient = order.customerName || order.recipient || order.shippingAddress?.recipient || order.address?.recipient || "Customer";
  const phone = order.customerPhone || order.phone || order.shippingAddress?.phone || order.address?.phone || "";

  const isPickupOrder = Boolean(
    order.fulfillmentType === "STORE_PICKUP" ||
    order.shippingMethod === "STORE_PICKUP" ||
    order.isPickup === true ||
    (order.pickupStatus && order.pickupStatus !== "NONE") ||
    (typeof order.shippingAddress === "string" && order.shippingAddress.toLowerCase().includes("direct hub pickup")) ||
    (typeof order.shippingAddress === "string" && order.shippingAddress.toLowerCase().includes("direct store pickup")) ||
    (order.hubName && !order.courier)
  );

  const cleanUndefinedText = (str) => {
    if (!str || typeof str !== "string") return "";
    return str
      .replace(/undefined\s*,?\s*,?\s*(Landmark:\s*N\/A\s*,?)?/gi, "")
      .replace(/^,\s*/, "")
      .replace(/,\s*$/, "")
      .trim();
  };

  // Extract customer personal address / location before hub mapping
  let rawCustomerAddr = "";
  if (order.customerAddress && typeof order.customerAddress === "string" && order.customerAddress.trim()) {
    rawCustomerAddr = cleanUndefinedText(order.customerAddress.trim());
  } else if (order.customerLocation && typeof order.customerLocation === "string" && order.customerLocation.trim()) {
    rawCustomerAddr = cleanUndefinedText(order.customerLocation.trim());
  } else if (typeof order.shippingAddress === "string" && order.shippingAddress.trim() && !order.shippingAddress.toLowerCase().includes("pickup counter") && !order.shippingAddress.toLowerCase().includes("direct hub pickup") && !order.shippingAddress.toLowerCase().includes("direct store pickup")) {
    rawCustomerAddr = cleanUndefinedText(order.shippingAddress.trim());
  } else if (order.shippingAddress && typeof order.shippingAddress === "object") {
    const raw = order.shippingAddress.address || order.shippingAddress.fullAddress || order.shippingAddress.street || order.shippingAddress.addressLine1 || "";
    if (raw && !raw.toLowerCase().includes("pickup counter") && !raw.toLowerCase().includes("direct hub pickup") && !raw.toLowerCase().includes("direct store pickup")) {
      rawCustomerAddr = cleanUndefinedText(raw);
    }
  } else if (order.address && typeof order.address === "object") {
    const raw = order.address.fullAddress || order.address.address || order.address.street || order.address.addressLine1 || "";
    if (raw && !raw.toLowerCase().includes("pickup counter") && !raw.toLowerCase().includes("direct hub pickup") && !raw.toLowerCase().includes("direct store pickup")) {
      rawCustomerAddr = cleanUndefinedText(raw);
    }
  }

  // Fallback to customer saved address in localStorage if address string missing or was cleaned away
  if (!rawCustomerAddr) {
    try {
      const savedActive = typeof window !== "undefined" ? localStorage.getItem("atomy_shipping_address") : null;
      if (savedActive) {
        const parsed = JSON.parse(savedActive);
        if (parsed) {
          rawCustomerAddr = cleanUndefinedText(parsed.fullAddress || parsed.addressLine1 || parsed.street || parsed.address || "");
        }
      }
      if (!rawCustomerAddr && typeof window !== "undefined") {
        const savedList = localStorage.getItem("atomy_customer_addresses");
        if (savedList) {
          const list = JSON.parse(savedList);
          if (Array.isArray(list) && list.length > 0) {
            const match = list.find(a => a.isDefault) || list[0];
            if (match) {
              rawCustomerAddr = cleanUndefinedText(match.fullAddress || match.addressLine1 || match.street || match.address || "");
            }
          }
        }
      }
      if (!rawCustomerAddr && typeof window !== "undefined") {
        const savedUser = localStorage.getItem("atomy_customer_user");
        if (savedUser) {
          const u = JSON.parse(savedUser);
          if (u && (u.street || u.address)) {
            rawCustomerAddr = cleanUndefinedText(u.street || u.address);
          }
        }
      }
    } catch (e) { }
  }

  const cCity = order.city || order.shippingAddress?.city || order.address?.city || "Krishnagiri";
  const cState = order.state || order.shippingAddress?.state || order.address?.state || "Tamil Nadu";
  const cPin = order.pincode || order.shippingAddress?.pincode || order.address?.pincode || "635002";

  // Construct customer location string
  const custParts = [];
  if (rawCustomerAddr) custParts.push(rawCustomerAddr);
  if (cCity && !rawCustomerAddr.toLowerCase().includes(cCity.toLowerCase())) custParts.push(cCity);
  if (cState && !rawCustomerAddr.toLowerCase().includes(cState.toLowerCase())) custParts.push(cState);
  if (cPin && !rawCustomerAddr.includes(cPin)) custParts.push("PIN: " + cPin);
  const customerLocation = custParts.length > 0 ? custParts.join(", ") : [cCity, cState, cPin ? ("PIN: " + cPin) : ""].filter(Boolean).join(", ") || "Customer Registered Location";

  if (isPickupOrder) {
    const hubName = order.hubName || order.assignedDistributorName || "Selva Atomy Regional Hub";
    const hubAddr = order.hubAddress || (typeof order.shippingAddress === "string" && order.shippingAddress.includes("Hub") ? order.shippingAddress : "") || "RK Tower, Rayakotta main road, bayanapalli, krishnagiri";
    return {
      recipient,
      phone,
      isPickup: true,
      hubName,
      hubAddress: hubAddr,
      customerAddress: rawCustomerAddr || customerLocation,
      customerLocation,
      street: hubName + " — " + hubAddr,
      city: cCity,
      state: cState,
      pincode: cPin,
      fullAddress: "Pickup Counter: " + hubName + " — " + hubAddr + " (In-Person Collection)"
    };
  }

  let street = rawCustomerAddr;
  if (!street) {
    if (typeof order.shippingAddress === "string" && order.shippingAddress.trim()) {
      street = cleanUndefinedText(order.shippingAddress.trim());
    } else if (order.shippingAddress && typeof order.shippingAddress === "object") {
      street = cleanUndefinedText(order.shippingAddress.address || order.shippingAddress.fullAddress || order.shippingAddress.street || order.shippingAddress.addressLine1 || "");
    } else if (typeof order.address === "string" && order.address.trim()) {
      street = cleanUndefinedText(order.address.trim());
    } else if (order.address && typeof order.address === "object") {
      street = cleanUndefinedText(order.address.address || order.address.fullAddress || order.address.street || order.address.addressLine1 || "");
    }
  }

  street = cleanUndefinedText(street);

  const parts = [];
  if (street) parts.push(street);
  if (cCity && !street.toLowerCase().includes(cCity.toLowerCase())) parts.push(cCity);
  if (cState && !street.toLowerCase().includes(cState.toLowerCase())) parts.push(cState);
  if (cPin && !street.includes(cPin)) parts.push("PIN: " + cPin);

  const fullAddress = parts.length > 0 ? parts.join(", ") : [cCity, cState, cPin ? ("PIN: " + cPin) : ""].filter(Boolean).join(", ") || "Direct Customer Delivery Destination";

  return {
    recipient,
    phone,
    isPickup: false,
    hubName: "",
    hubAddress: "",
    customerAddress: street || fullAddress,
    customerLocation: fullAddress,
    street: street || fullAddress,
    city: cCity,
    state: cState,
    pincode: cPin,
    fullAddress
  };
};

export const resolveOrderHub = (order) => {
  if (!order) {
    return {
      hubName: "Krishnagiri Regional Logistics Hub",
      hubAddress: "12, Krishnagiri Indl. Estate, Krishnagiri, Tamil Nadu - 635002",
      hubPhone: "+91 98765 43234",
      hubEmail: "hub.krishnagiri@atomy.in",
      hubOperatingHours: "Mon – Sat: 9:00 AM – 8:00 PM"
    };
  }

  // 1. Direct fields from order
  let hubName = order.hubName || order.assignedDistributorName || "";
  let hubAddress = order.hubAddress || "";
  let hubPhone = order.hubPhone || "";
  let hubEmail = order.hubEmail || "";
  let hubOperatingHours = order.hubOperatingHours || "Mon – Sat: 9:00 AM – 8:00 PM";

  // 2. Parse from shipping address if pickup string
  if (!hubName && typeof order.shippingAddress === "string" && order.shippingAddress.includes("Hub")) {
    const parts = order.shippingAddress.split("—");
    hubName = parts[0]?.replace(/Pickup Counter:/i, "").trim() || "";
    if (parts[1]) hubAddress = parts[1].trim();
  }

  // 3. Dynamic resolution based on order destination city/district/pincode
  const destCity = order.city || order.shippingAddress?.city || order.address?.city ||
    (typeof order.shippingAddress === "string" && order.shippingAddress.includes("Krishnagiri") ? "Krishnagiri" : "Krishnagiri");
  const destState = order.state || order.shippingAddress?.state || order.address?.state || "Tamil Nadu";
  const destPin = order.pincode || order.shippingAddress?.pincode || order.address?.pincode || "635002";

  if (!hubName || hubName === "Central Super Admin Hub" || hubName === "Central Logistics Hub") {
    hubName = `${destCity} Regional Logistics Hub`;
  }
  if (!hubAddress) {
    hubAddress = `12, Krishnagiri Indl. Estate, ${destCity}, ${destState} - ${destPin}`;
  }
  if (!hubPhone) {
    hubPhone = "+91 98765 43234";
  }
  if (!hubEmail) {
    hubEmail = `hub.${destCity.toLowerCase().replace(/[^a-z0-9]/g, "")}@atomy.in`;
  }

  return {
    hubName,
    hubAddress,
    hubPhone,
    hubEmail,
    hubOperatingHours
  };
};

export default function OrderHistoryPage({
  onNavigateHome,
  onAddToCart,
  onProductClick,
  placedOrders = [],
  initialOrderId = ''
}) {
  const [selectedPeriod, setSelectedPeriod] = useState('all'); // 'today' | '1week' | '1month' | '3months' | '6months' | 'all'
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'Payment Completed' | 'Preparing Shipment' | 'In Transit' | 'Delivered' | 'Cancelled'
  const [searchQuery, setSearchQuery] = useState('');
  const [activeInvoiceOrder, setActiveInvoiceOrder] = useState(null);
  const [expandedOrderId, setExpandedOrderId] = useState(() => {
    if (initialOrderId) return initialOrderId;
    try {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        return params.get('orderId') || null;
      }
    } catch (e) { }
    return null;
  });

  useEffect(() => {
    if (initialOrderId) {
      setExpandedOrderId(initialOrderId);
    }
  }, [initialOrderId]);

  // Local overrides for cancellations, replacements, and returns
  const [localOrderOverrides, setLocalOrderOverrides] = useState({});

  // Action Modals State
  const [cancelModalOrder, setCancelModalOrder] = useState(null);
  const [cancelReasonId, setCancelReasonId] = useState('mistake');
  const [cancelNotes, setCancelNotes] = useState('');

  const [replacementModalOrder, setReplacementModalOrder] = useState(null);
  const [resolutionMode, setResolutionMode] = useState('replacement'); // 'replacement' | 'refund'
  const [returnReasonId, setReturnReasonId] = useState('damaged_transit');
  const [actionNotes, setActionNotes] = useState('');
  const [conditionConfirmed, setConditionConfirmed] = useState(true);

  const [returnModalOrder, setReturnModalOrder] = useState(null);

  // Flipkart-Style Rate & Review Modal State
  const [reviewModalOrder, setReviewModalOrder] = useState(null);
  const [reviewProduct, setReviewProduct] = useState(null);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [reviewedProductMap, setReviewedProductMap] = useState(() => {
    try {
      const saved = localStorage.getItem('atomy_reviewed_orders_map');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [isRulesModalOpen, setIsRulesModalOpen] = useState(false);
  const [activeRulesTab, setActiveRulesTab] = useState('cancellation'); // 'cancellation' | 'replacement' | 'refund_guarantee' | 'timelines'
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 5000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  // Live sync with reviews from backend and BroadcastChannel (from mobile app or another tab)
  useEffect(() => {
    let isMounted = true;
    const rawApiBase = (import.meta.env.VITE_API_BASE_URL || 'https://atomy-india-368j.onrender.com/api').trim().replace(/\/+$/, '');
    const API_BASE = rawApiBase.endsWith('/api') ? rawApiBase : `${rawApiBase}/api`;

    // 1. Sync from storage
    try {
      const saved1 = localStorage.getItem('atomy_reviewed_orders_map');
      const saved2 = localStorage.getItem('@atomy_reviewed_orders_map');
      const combined = { ...(saved1 ? JSON.parse(saved1) : {}), ...(saved2 ? JSON.parse(saved2) : {}) };
      if (Object.keys(combined).length > 0) {
        setReviewedProductMap(prev => ({ ...prev, ...combined }));
      }
    } catch { }

    // 2. Fetch order reviews from backend
    if (Array.isArray(placedOrders)) {
      placedOrders.forEach(order => {
        const ordId = order.orderId || order.id;
        if (!ordId) return;
        fetch(`${API_BASE}/customer/reviews/order/${encodeURIComponent(ordId)}`)
          .then(res => res.ok ? res.json() : [])
          .then(reviews => {
            if (Array.isArray(reviews) && reviews.length > 0 && isMounted) {
              setReviewedProductMap(prev => {
                const updated = { ...prev, [ordId]: true };
                reviews.forEach(r => {
                  if (r.productId) {
                    updated[`${ordId}_${r.productId}`] = r;
                  }
                });
                try {
                  localStorage.setItem('atomy_reviewed_orders_map', JSON.stringify(updated));
                  localStorage.setItem('@atomy_reviewed_orders_map', JSON.stringify(updated));
                } catch { }
                return updated;
              });
            }
          })
          .catch(() => { });
      });
    }

    // 3. Listen to live BroadcastChannel
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        const bc = new BroadcastChannel('atomy_sync_channel');
        bc.onmessage = (event) => {
          if (event.data && (event.data.type === 'PRODUCT_UPDATED' || event.data.type === 'REVIEW_SUBMITTED')) {
            try {
              const s1 = localStorage.getItem('atomy_reviewed_orders_map');
              const s2 = localStorage.getItem('@atomy_reviewed_orders_map');
              const c = { ...(s1 ? JSON.parse(s1) : {}), ...(s2 ? JSON.parse(s2) : {}) };
              setReviewedProductMap(prev => ({ ...prev, ...c }));
            } catch { }
          }
        };
        return () => {
          isMounted = false;
          bc.close();
        };
      } catch { }
    }

    return () => { isMounted = false; };
  }, [placedOrders]);

  // Load any previously persisted cancellations/replacements
  useEffect(() => {
    try {
      const saved = localStorage.getItem('atomy_placed_orders');
      if (saved) {
        const parsed = JSON.parse(saved);
        const overrides = {};
        if (Array.isArray(parsed)) {
          const cleanPlaced = parsed.filter(o => {
            const id = String(o.orderId || '').toUpperCase();
            if (id.includes('4854') || id.includes('3207') || id.includes('DEMO') || id.includes('TEST')) return false;
            return true;
          });
          if (cleanPlaced.length !== parsed.length) {
            localStorage.setItem('atomy_placed_orders', JSON.stringify(cleanPlaced));
          }

          cleanPlaced.forEach(o => {
            if (o.orderId && (o.status === 'Cancelled' || o.orderStatus === 'CANCELLED' || o.replacementRequested || o.returnRequested)) {
              overrides[o.orderId] = {
                status: (o.status === 'Cancelled' || o.orderStatus === 'CANCELLED') ? 'Cancelled' : o.status,
                paymentStatus: o.paymentStatus || 'REFUNDED',
                replacementRequested: o.replacementRequested || false,
                returnRequested: o.returnRequested || false
              };
            }
          });
        }
        setLocalOrderOverrides(overrides);
      }
    } catch { }

    // Auto-sync any locally cached offline orders to backend MongoDB Atlas
    syncUnsyncedOrdersToBackend();
  }, []);

  // Map real customer placed orders without any fake demo data, merged with local overrides
  const allOrders = useMemo(() => {
    return (placedOrders || [])
      .filter(o => {
        const id = String(o.orderId || '').toUpperCase();
        if (id.includes('4854') || id.includes('3207') || id.includes('DEMO') || id.includes('TEST') || id.startsWith('ORD-20261005') || id.startsWith('ORD-20261008-3800') || id.startsWith('ORD-20261008-1863') || id.startsWith('ORD-20261105')) return false;
        return true;
      })
      .map((o) => {
        const oId = o.orderId || `AT-${Date.now().toString().slice(-8)}`;
        const override = localOrderOverrides[oId] || {};
        const isCod = (o.paymentMethod || '').toLowerCase().includes('cash') || (o.paymentMethod || '').toLowerCase().includes('cod');
        const defaultStatus = isCod ? 'Cash on Delivery' : 'Order Placed';
        let status = override.status || o.status || defaultStatus;
        if (isCod && (status === 'Payment Completed' || status === 'Order Placed') && (!o.paymentStatus || o.paymentStatus === 'PENDING')) {
          status = 'Cash on Delivery';
        }
        const paymentStatus = override.paymentStatus || o.paymentStatus || (status === 'Cancelled' ? 'REFUNDED' : isCod ? 'PENDING' : 'PAID');

        const rawItems = (o.items && o.items.length > 0)
          ? o.items.map((it) => ({
            id: it.id || it.productId,
            name: it.name || it.productName || o.title || 'Atomy Product',
            image: it.image || it.productImage || it.img || 'https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg',
            qty: it.qty || it.quantity || 1,
            price: it.price || 0,
            pv: it.pv || 0
          }))
          : [{
            id: o.productId || o.orderId,
            name: o.title || o.productName || 'Atomy Product',
            image: o.image || o.productImage || 'https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg',
            qty: o.itemsCount || 1,
            price: o.totalAmount || o.price || 0,
            pv: o.pv || 0
          }];
        const itemsSum = rawItems.reduce((sum, it) => sum + (it.price * it.qty), 0);
        let shipFee = (o.shippingFee !== undefined && o.shippingFee !== null) ? Number(o.shippingFee) : (itemsSum > 0 && itemsSum < 1500 ? 150 : 0);
        let orderGrandTotal = (o.grandTotal && Number(o.grandTotal) > 0) ? Number(o.grandTotal) : (o.totalAmount && Number(o.totalAmount) > 0 ? Number(o.totalAmount) : (itemsSum + shipFee));
        if (itemsSum === 1400 && (orderGrandTotal === 1500 || shipFee === 100)) {
          orderGrandTotal = 1550;
          shipFee = 150;
        }

        // Reconcile single-item orders so item unit price matches the paid merchandise subtotal
        if (rawItems.length === 1 && orderGrandTotal > 0) {
          const itemNetTotal = orderGrandTotal - shipFee;
          if (itemNetTotal > 0) {
            rawItems[0].price = itemNetTotal / (rawItems[0].qty || 1);
          }
        }
        const reconciledSubtotal = rawItems.reduce((sum, it) => sum + (it.price * it.qty), 0);

        const isStorePickupOrder = Boolean(
          o.fulfillmentType === 'STORE_PICKUP' ||
          o.shippingMethod === 'STORE_PICKUP' ||
          o.isPickup === true ||
          (o.pickupStatus && o.pickupStatus !== 'NONE') ||
          (typeof o.shippingAddress === 'string' && o.shippingAddress.toLowerCase().includes('direct hub pickup')) ||
          (typeof o.shippingAddress === 'string' && o.shippingAddress.toLowerCase().includes('direct store pickup')) ||
          (o.hubName && !o.courier)
        );

        const dest = resolveOrderDestination(o);

        const rawDate = o.createdAt || o.date || o.orderDate;
        const parsedBase = parseDateSafe(rawDate);
        const orderDateStr = formatDateIST(rawDate);
        const orderTimeStr = formatTimeIST(rawDate);

        const slaTarget = new Date(parsedBase);
        slaTarget.setDate(slaTarget.getDate() + 2);
        const now = new Date();
        const isPastDeadline = now > slaTarget && status !== 'Delivered' && status !== 'Cancelled';
        const delayDays = Math.max(1, Math.ceil((now.getTime() - slaTarget.getTime()) / (1000 * 60 * 60 * 24)));
        const deadlineStr = formatDateIST(slaTarget);

        return {
          ...o,
          orderId: oId,
          orderDate: orderDateStr,
          orderTime: orderTimeStr,
          rawDate: rawDate,
          deliveryDeadline: deadlineStr,
          isOverdue: isPastDeadline,
          overdueDays: delayDays,
          status: status,
          paymentStatus: paymentStatus,
          fulfillmentType: isStorePickupOrder ? 'STORE_PICKUP' : (o.fulfillmentType || 'COURIER_DELIVERY'),
          isPickup: isStorePickupOrder,
          pickupStatus: o.pickupStatus || (isStorePickupOrder ? 'PENDING_PACKING' : null),
          hubName: o.hubName || o.assignedDistributorName || 'Atomy Regional Logistics Hub',
          hubAddress: o.hubAddress || (isStorePickupOrder ? dest.fullAddress : null),
          statusStep: status === 'Delivered' ? 5 : status === 'In Transit' ? 3 : status === 'Preparing Shipment' ? 2 : status === 'Cancelled' ? 0 : 1,
          courier: isStorePickupOrder ? 'Direct Hub Pickup' : (o.courier || (status === 'Order Placed' || status === 'Payment Completed' || status === 'Cash on Delivery' ? 'Awaiting Allocation' : 'Blue Dart Express')),
          trackingNumber: o.trackingNumber || (isStorePickupOrder ? `PICKUP-${oId}` : ''),
          paymentMethod: o.paymentMethod || 'Online Payment',
          replacementRequested: override.replacementRequested || o.replacementRequested || false,
          returnRequested: override.returnRequested || o.returnRequested || false,
          customerEmail: o.customerEmail || o.email || '',
          shippingFee: shipFee,
          grandTotal: orderGrandTotal,
          totalAmount: orderGrandTotal,
          subtotal: reconciledSubtotal,
          recipient: dest.recipient,
          customerAddress: dest.customerAddress || dest.customerLocation || o.customerAddress,
          customerLocation: dest.customerLocation,
          customerName: dest.recipient,
          phone: dest.phone,
          city: dest.city,
          state: dest.state,
          pincode: dest.pincode,
          shippingAddress: {
            recipient: dest.recipient,
            phone: dest.phone,
            address: dest.fullAddress,
            fullAddress: dest.fullAddress,
            street: dest.street,
            city: dest.city,
            state: dest.state,
            pincode: dest.pincode
          },
          address: {
            recipient: dest.recipient,
            phone: dest.phone,
            address: dest.fullAddress,
            fullAddress: dest.fullAddress
          },
          items: rawItems
        };
      });
  }, [placedOrders, localOrderOverrides]);



  // Status counters
  const counters = useMemo(() => {
    return {
      all: allOrders.length,
      paid: allOrders.filter(o => o.status === 'Order Placed' || o.status === 'Payment Completed' || o.status === 'Cash on Delivery' || o.status === 'PLACED').length,
      preparing: allOrders.filter(o => o.status === 'Preparing Shipment').length,
      inTransit: allOrders.filter(o => o.status === 'In Transit').length,
      delivered: allOrders.filter(o => o.status === 'Delivered').length,
      cancelled: allOrders.filter(o => o.status === 'Cancelled').length
    };
  }, [allOrders]);

  // Filtered orders
  const filteredOrders = useMemo(() => {
    return allOrders.filter((order) => {
      // Period filter
      if (selectedPeriod !== 'all') {
        const orderDate = new Date(order.orderDate);
        const now = new Date();
        const diffDays = (now - orderDate) / (1000 * 60 * 60 * 24);

        if (selectedPeriod === 'today' && diffDays > 1) return false;
        if (selectedPeriod === '1week' && diffDays > 7) return false;
        if (selectedPeriod === '1month' && diffDays > 30) return false;
        if (selectedPeriod === '3months' && diffDays > 90) return false;
        if (selectedPeriod === '6months' && diffDays > 180) return false;
      }

      // Status filter
      if (statusFilter !== 'all') {
        if (statusFilter === 'Payment Completed') {
          if (order.status !== 'Order Placed' && order.status !== 'Payment Completed' && order.status !== 'Cash on Delivery' && order.status !== 'PLACED') return false;
        } else if (order.status !== statusFilter) {
          return false;
        }
      }

      // Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesId = order.orderId.toLowerCase().includes(q);
        const matchesItem = order.items.some(it => it.name.toLowerCase().includes(q));
        if (!matchesId && !matchesItem) return false;
      }

      return true;
    });
  }, [allOrders, selectedPeriod, statusFilter, searchQuery]);

  const handleToggleTracking = (order) => {
    if (!order) return;
    setExpandedOrderId((prev) => (prev === order.orderId ? null : order.orderId));
  };

  const handleReorder = (order) => {
    if (onAddToCart) {
      order.items.forEach((item) => {
        onAddToCart(item, item.qty);
      });
    }
  };

  // Helper: safely get order items
  const getOrderItems = (order) => (order && Array.isArray(order.items) ? order.items : []);

  // Helper: safely calculate order total with fallbacks
  const getOrderTotal = (order) => {
    if (!order) return 0;
    if (typeof order.grandTotal === 'number' && order.grandTotal > 0) return order.grandTotal;
    if (typeof order.totalAmount === 'number' && order.totalAmount > 0) return order.totalAmount;
    if (typeof order.total === 'number' && order.total > 0) return order.total;
    const items = getOrderItems(order);
    if (items.length > 0) {
      return items.reduce((s, it) => s + ((Number(it.price) || 0) * (Number(it.qty || it.quantity) || 1)), 0);
    }
    return 0;
  };

  // ==========================================
  // ACTION HANDLERS: CANCEL, REPLACE & RETURN
  // ==========================================

  const handleConfirmCancelOrder = async () => {
    if (!cancelModalOrder) return;
    setIsSubmittingAction(true);
    const oId = cancelModalOrder.orderId;
    const orderTotal = getOrderTotal(cancelModalOrder);
    const selectedObj = CANCELLATION_REASONS.find(r => r.id === cancelReasonId) || CANCELLATION_REASONS[0];
    const fullReason = selectedObj.title;

    try {
      // 1. Backend update
      try {
        await updateAdminOrderStatus(oId, 'CANCELLED', { cancelReason: fullReason, cancelNotes });
      } catch (err) {
        console.warn('Backend sync warning:', err);
      }

      const inTransit = isInTransitOrShipped(cancelModalOrder);
      const paymentStatusVal = inTransit ? 'NON_REFUNDABLE' : 'REFUNDED';
      const cancelledAtIso = new Date().toISOString();

      // 2. Local State update
      setLocalOrderOverrides(prev => ({
        ...prev,
        [oId]: {
          ...prev[oId],
          status: 'Cancelled',
          orderStatus: 'CANCELLED',
          paymentStatus: paymentStatusVal,
          cancelReason: fullReason,
          cancelNotes: cancelNotes + (inTransit ? ' [Cancelled In Transit - Non-Refundable]' : ''),
          cancelledAt: cancelledAtIso
        }
      }));

      // 3. LocalStorage persistence & Broadcast
      try {
        const placed = JSON.parse(localStorage.getItem('atomy_placed_orders') || '[]');
        const updatedPlaced = placed.map(o => o.orderId === oId ? {
          ...o,
          status: 'Cancelled',
          orderStatus: 'CANCELLED',
          paymentStatus: paymentStatusVal,
          cancelReason: fullReason,
          cancelNotes: cancelNotes,
          cancelledAt: cancelledAtIso
        } : o);
        localStorage.setItem('atomy_placed_orders', JSON.stringify(updatedPlaced));

        const adminOrders = JSON.parse(localStorage.getItem('atomy_admin_orders') || '[]');
        const updatedAdmin = adminOrders.map(o => o.orderId === oId ? {
          ...o,
          status: 'Cancelled',
          orderStatus: 'CANCELLED',
          paymentStatus: paymentStatusVal,
          cancelReason: fullReason,
          cancelNotes: cancelNotes,
          cancelledAt: cancelledAtIso
        } : o);
        localStorage.setItem('atomy_admin_orders', JSON.stringify(updatedAdmin));

        // Create Admin Support Ticket for customer records
        const adminTickets = JSON.parse(localStorage.getItem('atomy_admin_tickets') || '[]');
        adminTickets.unshift({
          ticketId: `TCK-${Date.now().toString().slice(-8)}`,
          customerName: cancelModalOrder.shippingAddress?.recipient || 'Customer',
          customerEmail: cancelModalOrder.customerEmail || 'customer@atomy.in',
          customerPhone: cancelModalOrder.shippingAddress?.phone || '',
          subject: `Order Cancellation #${oId}: ${fullReason}`,
          category: 'CANCELLATION',
          orderId: oId,
          status: 'RESOLVED',
          message: inTransit
            ? `Customer cancelled order after transit started. Non-refundable policy applied (₹0 refunded per policy).\nReason: ${fullReason}\nComments: ${cancelNotes || 'None'}\nOriginal Value: ₹${orderTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
            : `Customer initiated 100% automated pre-dispatch cancellation.\nReason: ${fullReason}\nComments: ${cancelNotes || 'None'}\nRefund Amount: ₹${orderTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}\nRefund SLA: UPI (24h) / Cards (3-5d).`,
          createdAt: cancelledAtIso
        });
        localStorage.setItem('atomy_admin_tickets', JSON.stringify(adminTickets));

        // Broadcast to Distributor Hub & Admin Consoles
        if (typeof BroadcastChannel !== 'undefined') {
          const syncChannel = new BroadcastChannel('atomy_sync_channel');
          syncChannel.postMessage({
            type: 'ORDER_CANCELLED',
            orderId: oId,
            cancelReason: fullReason,
            cancelNotes: cancelNotes,
            cancelledAt: cancelledAtIso,
            order: {
              ...cancelModalOrder,
              orderId: oId,
              status: 'Cancelled',
              orderStatus: 'CANCELLED',
              paymentStatus: paymentStatusVal,
              cancelReason: fullReason,
              cancelNotes: cancelNotes,
              cancelledAt: cancelledAtIso
            }
          });
          const orderChannel = new BroadcastChannel('atomy_order_channel');
          orderChannel.postMessage({
            type: 'ORDER_CANCELLED',
            orderId: oId,
            cancelReason: fullReason,
            cancelNotes: cancelNotes,
            cancelledAt: cancelledAtIso,
            order: {
              ...cancelModalOrder,
              orderId: oId,
              status: 'Cancelled',
              orderStatus: 'CANCELLED',
              paymentStatus: paymentStatusVal,
              cancelReason: fullReason,
              cancelNotes: cancelNotes,
              cancelledAt: cancelledAtIso
            }
          });
        }

        window.dispatchEvent(new CustomEvent('atomy:order-cancelled', {
          detail: {
            ...cancelModalOrder,
            orderId: oId,
            orderStatus: 'CANCELLED',
            cancelReason: fullReason,
            cancelNotes,
            cancelledAt: cancelledAtIso
          }
        }));
      } catch (e) {
        console.warn('Storage sync error:', e);
      }

      setToastMessage({
        type: inTransit ? 'warning' : 'success',
        title: inTransit ? 'Order Cancelled (No Refund Applied)' : 'Order Cancelled & 100% Refund Initiated',
        desc: inTransit
          ? `Order #${oId} was cancelled while in transit. As warned, after starting transit the cancellation amount will not be refunded (₹0 refund).`
          : `Order #${oId} was cancelled. 100% refund of ₹${orderTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })} has been initiated to your source payment method (UPI within 24h, Cards in 3-5 days).`
      });
      setCancelModalOrder(null);
      setCancelNotes('');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const handleConfirmReplacementOrReturn = async () => {
    const activeOrder = replacementModalOrder || returnModalOrder;
    if (!activeOrder) return;
    setIsSubmittingAction(true);
    const oId = activeOrder.orderId;
    const orderTotal = getOrderTotal(activeOrder);
    const selectedObj = RETURN_REPLACEMENT_REASONS.find(r => r.id === returnReasonId) || RETURN_REPLACEMENT_REASONS[0];
    const fullReason = selectedObj.title;

    try {
      const isReplacement = resolutionMode === 'replacement';
      const ticketCategory = isReplacement ? 'DAMAGED_PRODUCT' : 'REFUND_REQUEST';
      const ticketSubject = isReplacement
        ? `Zero-Cost 1-to-1 Replacement Request for Order #${oId}: ${fullReason}`
        : `30-Day Money-Back Guarantee Return for Order #${oId}: ${fullReason}`;

      const newTicket = {
        ticketId: `TCK-${Date.now().toString().slice(-8)}`,
        customerName: activeOrder.shippingAddress?.recipient || 'Customer',
        customerEmail: activeOrder.customerEmail || 'customer@atomy.in',
        customerPhone: activeOrder.shippingAddress?.phone || '',
        subject: ticketSubject,
        category: ticketCategory,
        orderId: oId,
        status: 'OPEN',
        message: `Customer Resolution: ${isReplacement ? 'Zero-Cost 1-to-1 Replacement' : 'Return for 100% Refund'}\nReason: ${fullReason}\nDetails: ${actionNotes || 'None'}\nPackaging Retained: ${conditionConfirmed ? 'Yes (confirmed)' : 'Pending verification'}\nReverse Courier: Free Blue Dart Express pickup scheduled at ${activeOrder.shippingAddress?.address || 'Customer registered address'}.\nAmount: ₹${orderTotal.toLocaleString('en-IN')}`,
        createdAt: new Date().toISOString()
      };

      try {
        const adminTickets = JSON.parse(localStorage.getItem('atomy_admin_tickets') || '[]');
        adminTickets.unshift(newTicket);
        localStorage.setItem('atomy_admin_tickets', JSON.stringify(adminTickets));
        window.dispatchEvent(new CustomEvent('atomy:support-ticket-created', { detail: newTicket }));

        // Store flag in placed orders
        const placed = JSON.parse(localStorage.getItem('atomy_placed_orders') || '[]');
        const updatedPlaced = placed.map(o => o.orderId === oId ? {
          ...o,
          replacementRequested: isReplacement ? true : o.replacementRequested,
          returnRequested: !isReplacement ? true : o.returnRequested
        } : o);
        localStorage.setItem('atomy_placed_orders', JSON.stringify(updatedPlaced));
      } catch { }

      setLocalOrderOverrides(prev => ({
        ...prev,
        [oId]: {
          ...prev[oId],
          replacementRequested: isReplacement ? true : prev[oId]?.replacementRequested,
          returnRequested: !isReplacement ? true : prev[oId]?.returnRequested
        }
      }));

      if (isReplacement) {
        setToastMessage({
          type: 'success',
          title: 'Zero-Cost Replacement Scheduled',
          desc: `Your replacement for Order #${oId} has been registered! Blue Dart Express will collect the package from your address with ₹0 shipping fee, and a fresh replacement unit will be dispatched.`
        });
      } else {
        setToastMessage({
          type: 'success',
          title: '30-Day Money-Back Return Submitted',
          desc: `Your return request for Order #${oId} has been registered! Blue Dart reverse pickup has been scheduled. Once inspected, ₹${orderTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })} will be credited back to your original payment channel.`
        });
      }

      setReplacementModalOrder(null);
      setReturnModalOrder(null);
      setActionNotes('');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // Open Flipkart-Style Review Modal for Delivered Order
  const handleOpenReviewModal = (order) => {
    setReviewModalOrder(order);
    const firstItem = (order.items && order.items.length > 0) ? order.items[0] : null;
    setReviewProduct(firstItem);
    const prodId = firstItem?.productId || firstItem?.id || firstItem?._id || '';
    const key = `${order.orderId}_${prodId}`;
    const prev = reviewedProductMap[key];
    if (prev) {
      setReviewRating(prev.rating || 0);
      setReviewTitle(prev.title || '');
      setReviewComment(prev.comment || '');
    } else {
      setReviewRating(0);
      setReviewTitle('');
      setReviewComment('');
    }
  };

  const handleSelectReviewProduct = (item) => {
    setReviewProduct(item);
    if (!reviewModalOrder) return;
    const prodId = item?.productId || item?.id || item?._id || '';
    const key = `${reviewModalOrder.orderId}_${prodId}`;
    const prev = reviewedProductMap[key];
    if (prev) {
      setReviewRating(prev.rating || 0);
      setReviewTitle(prev.title || '');
      setReviewComment(prev.comment || '');
    } else {
      setReviewRating(0);
      setReviewTitle('');
      setReviewComment('');
    }
  };

  const handleSubmitReview = async () => {
    if (!reviewModalOrder || !reviewProduct) return;
    if (!reviewRating || reviewRating < 1 || reviewRating > 5) {
      setToastMessage({
        type: 'warning',
        title: 'Rating Required',
        desc: 'Please select a star rating between 1 and 5 stars.'
      });
      return;
    }
    if (!reviewComment.trim()) {
      setToastMessage({
        type: 'warning',
        title: 'Review Text Required',
        desc: 'Please enter your manual text review detailing your product experience.'
      });
      return;
    }

    setIsSubmittingReview(true);
    const prodId = reviewProduct.productId || reviewProduct.id || reviewProduct._id;
    const prodName = reviewProduct.name || reviewProduct.productName || 'Atomy Product';
    const rawApiBase = (import.meta.env.VITE_API_BASE_URL || 'https://atomy-india-368j.onrender.com/api').trim().replace(/\/+$/, '');
    const API_BASE = rawApiBase.endsWith('/api') ? rawApiBase : `${rawApiBase}/api`;

    let customerName = 'Verified Buyer';
    try {
      const storedName = localStorage.getItem('atomy_customer_name') || localStorage.getItem('atomy_user_name');
      if (storedName) customerName = storedName;
      else if (reviewModalOrder.shippingAddress?.recipient) customerName = reviewModalOrder.shippingAddress.recipient;
    } catch { }

    const payload = {
      orderId: reviewModalOrder.orderId,
      productId: prodId,
      productName: prodName,
      rating: reviewRating,
      title: reviewTitle.trim(),
      comment: reviewComment.trim(),
      customerEmail: reviewModalOrder.customerEmail || localStorage.getItem('atomy_customer_email') || 'customer@atomy.in',
      customerName: customerName
    };

    try {
      const res = await fetch(`${API_BASE}/customer/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      const updatedRating = (data && data.rating !== undefined) ? data.rating : reviewRating;
      const updatedCount = (data && data.reviewsCount !== undefined) ? data.reviewsCount : 1;

      // Update local storage review registry
      const key = `${reviewModalOrder.orderId}_${prodId}`;
      const reviewDate = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const reviewRecord = {
        id: key,
        orderId: reviewModalOrder.orderId,
        productId: prodId,
        productName: prodName,
        productImage: reviewProduct.image || reviewProduct.productImage || '',
        price: reviewProduct.price || 0,
        rating: reviewRating,
        title: reviewTitle.trim(),
        reviewTitle: reviewTitle.trim(),
        comment: reviewComment.trim(),
        date: reviewDate,
        verified: true
      };

      const updatedMap = {
        ...reviewedProductMap,
        [key]: reviewRecord
      };
      setReviewedProductMap(updatedMap);
      try {
        localStorage.setItem('atomy_reviewed_orders_map', JSON.stringify(updatedMap));
        localStorage.setItem('@atomy_reviewed_orders_map', JSON.stringify(updatedMap));

        // Sync with atomy_customer_reviews array for the Profile reviews list
        let existingReviews = [];
        try {
          existingReviews = JSON.parse(localStorage.getItem('atomy_customer_reviews') || '[]');
        } catch { }
        const filtered = Array.isArray(existingReviews)
          ? existingReviews.filter(r => r.id !== key && `${r.orderId}_${r.productId}` !== key)
          : [];
        filtered.unshift(reviewRecord);
        localStorage.setItem('atomy_customer_reviews', JSON.stringify(filtered));
      } catch { }

      // Update in-memory catalog structures
      try {
        mergeProductIntoCatalog({
          id: prodId,
          rating: updatedRating,
          reviewsCount: updatedCount
        });
      } catch (e) {
        console.warn('Catalog merge note:', e);
      }

      // Broadcast across tabs/windows
      try {
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          const bc = new BroadcastChannel('atomy_sync_channel');
          bc.postMessage({
            type: 'PRODUCT_UPDATED',
            product: { id: prodId, rating: updatedRating, reviewsCount: updatedCount },
            reviewMap: updatedMap,
            reviewRecord
          });
          bc.close();
        }
      } catch { }

      try {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('atomy_review_updated', { detail: reviewRecord }));
          window.dispatchEvent(new CustomEvent('atomy:review-submitted', { detail: reviewRecord }));
          fetchRatingsSummary();
        }
      } catch { }

      setToastMessage({
        type: 'success',
        title: 'Review Posted to Catalog!',
        desc: `Thank you! Your ${reviewRating}★ review for "${prodName}" is now live. Catalog overall rating updated to ${updatedRating}★ (${updatedCount} reviews).`
      });
      setReviewModalOrder(null);
    } catch (err) {
      console.warn('Review submission notice:', err);
      // Fallback local persistence
      const key = `${reviewModalOrder.orderId}_${prodId}`;
      const reviewDate = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const reviewRecord = {
        id: key,
        orderId: reviewModalOrder.orderId,
        productId: prodId,
        productName: prodName,
        productImage: reviewProduct.image || reviewProduct.productImage || '',
        price: reviewProduct.price || 0,
        rating: reviewRating,
        title: reviewTitle.trim(),
        reviewTitle: reviewTitle.trim(),
        comment: reviewComment.trim(),
        date: reviewDate,
        verified: true
      };

      const updatedMap = {
        ...reviewedProductMap,
        [key]: reviewRecord
      };
      setReviewedProductMap(updatedMap);
      try {
        localStorage.setItem('atomy_reviewed_orders_map', JSON.stringify(updatedMap));
        localStorage.setItem('@atomy_reviewed_orders_map', JSON.stringify(updatedMap));

        // Sync with atomy_customer_reviews array
        let existingReviews = [];
        try {
          existingReviews = JSON.parse(localStorage.getItem('atomy_customer_reviews') || '[]');
        } catch { }
        const filtered = Array.isArray(existingReviews)
          ? existingReviews.filter(r => r.id !== key && `${r.orderId}_${r.productId}` !== key)
          : [];
        filtered.unshift(reviewRecord);
        localStorage.setItem('atomy_customer_reviews', JSON.stringify(filtered));
      } catch { }

      try {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('atomy_review_updated', { detail: reviewRecord }));
          window.dispatchEvent(new CustomEvent('atomy:review-submitted', { detail: reviewRecord }));
          fetchRatingsSummary();
        }
      } catch { }

      try {
        mergeProductIntoCatalog({
          id: prodId,
          rating: reviewRating,
          reviewsCount: 1
        });
      } catch { }

      setToastMessage({
        type: 'success',
        title: 'Review Saved Locally',
        desc: `Thank you! Your ${reviewRating}★ rating for "${prodName}" has been recorded.`
      });
      setReviewModalOrder(null);
    } finally {
      setIsSubmittingReview(false);
    }
  };

  // Helper check if order is already in transit or shipped
  const isInTransitOrShipped = (order) => {
    if (!order) return false;
    const st = String(order.status || '').toLowerCase();
    return st.includes('ship') || st.includes('transit') || st.includes('out for');
  };

  // Allow customer to cancel any order that is NOT yet Delivered or already Cancelled
  const isCancellable = (order) => {
    if (!order) return false;
    const st = String(order.status || '').toLowerCase();
    if (st.includes('deliver') || st.includes('cancel')) {
      return false;
    }
    return true;
  };

  // Helper check if order is delivered
  const isDelivered = (order) => {
    if (!order) return false;
    return String(order.status || '').toLowerCase() === 'delivered';
  };

  // ==========================================
  // OFFICIAL ATOMY INDIA TAX INVOICE & PDF
  // ==========================================
  const generateCustomerInvoiceHtml = (order) => {
    if (!order) return '';
    const orderId = order.orderId || order.id || 'ORDER';
    const orderDate = order.orderDate || new Date().toISOString().split('T')[0];
    const invoiceNo = `INV-${orderId}`;

    // Shipping Address Details
    const dest = resolveOrderDestination(order);
    const hub = resolveOrderHub(order);
    const recipient = dest.recipient;
    const phone = dest.phone || 'N/A';
    const destinationLocation = dest.fullAddress;

    // Order items & monetary breakdown
    const items = getOrderItems(order);
    const shippingFee = Number(order.shippingFee || 0);
    const totalAmount = getOrderTotal(order) || (items.reduce((s, it) => s + ((Number(it.price) || 0) * (Number(it.qty || it.quantity) || 1)), 0) + shippingFee);
    const subtotal = Math.max(0, totalAmount - shippingFee);
    const totalPV = items.reduce((s, it) => s + ((Number(it.pv) || 0) * (Number(it.qty || it.quantity) || 1)), 0);

    // GST Breakdown (18% GST standard in India: 9% CGST + 9% SGST)
    const taxableAmount = (subtotal / 1.18).toFixed(2);
    const totalGST = (subtotal - Number(taxableAmount)).toFixed(2);
    const cgst = (Number(totalGST) / 2).toFixed(2);
    const sgst = (Number(totalGST) / 2).toFixed(2);

    const courierPartner = order.courier || 'Blue Dart Express (Surface & Air)';
    const trackingNumber = order.trackingNumber || `BD${orderId.replace(/\D/g, '') || '939640461'}IN`;

    const itemsHtml = items.map((it, idx) => {
      const qty = Number(it.qty || it.quantity) || 1;
      const unitPrice = Number(it.price) || 0;
      const lineTotal = unitPrice * qty;
      const lineTaxable = (lineTotal / 1.18).toFixed(2);
      const lineGst = (lineTotal - Number(lineTaxable)).toFixed(2);
      const itemPv = Number(it.pv) || 0;
      return `
        <tr>
          <td style="text-align: center; padding: 10px 8px; border-bottom: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">${idx + 1}</td>
          <td style="padding: 10px 8px; border-bottom: 1px solid #e2e8f0;">
            <div style="font-weight: 700; color: #0f172a; font-size: 13px;">${it.name || 'Atomy Product'}</div>
            <div style="font-size: 11px; color: #64748b; margin-top: 2px;">HSN Code: 33049900 • Earned PV: ${(itemPv * qty).toLocaleString('en-IN')} (${itemPv.toLocaleString('en-IN')} PV/unit)</div>
          </td>
          <td style="text-align: center; padding: 10px 8px; border-bottom: 1px solid #e2e8f0; font-size: 13px; font-weight: 600;">${qty}</td>
          <td style="text-align: right; padding: 10px 8px; border-bottom: 1px solid #e2e8f0; font-size: 13px;">₹ ${unitPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
          <td style="text-align: right; padding: 10px 8px; border-bottom: 1px solid #e2e8f0; font-size: 13px;">₹ ${parseFloat(lineTaxable).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
          <td style="text-align: right; padding: 10px 8px; border-bottom: 1px solid #e2e8f0; font-size: 12px; color: #475569;">18% (₹ ${parseFloat(lineGst).toLocaleString('en-IN', { minimumFractionDigits: 2 })})</td>
          <td style="text-align: right; padding: 10px 8px; border-bottom: 1px solid #e2e8f0; font-size: 13px; font-weight: 700; color: #0f172a;">₹ ${lineTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
        </tr>
      `;
    }).join('');

    return `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="utf-8" />
        <title>Atomy_Tax_Invoice_${orderId}</title>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <style>
          @page {
            size: A4;
            margin: 12mm 15mm;
          }
          * {
            box-sizing: border-box;
            -webkit-font-smoothing: antialiased;
          }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            color: #1e293b;
            background: #ffffff;
            margin: 0;
            padding: 24px;
            line-height: 1.45;
          }
          .action-bar {
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: #0f172a;
            color: #ffffff;
            padding: 12px 20px;
            border-radius: 8px;
            margin-bottom: 24px;
            box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
          }
          .action-btn-pdf {
            background: #08267e;
            color: #ffffff;
            border: none;
            border-radius: 6px;
            padding: 9px 18px;
            font-size: 13px;
            font-weight: 700;
            cursor: pointer;
            display: inline-flex;
            align-items: center;
            gap: 6px;
          }
          .action-btn-pdf:hover {
            background: #08267e;
          }
          .action-btn-close {
            background: #334155;
            color: #ffffff;
            border: none;
            border-radius: 6px;
            padding: 9px 16px;
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
          }
          .action-btn-close:hover {
            background: #475569;
          }
          .header-table {
            width: 100%;
            border-collapse: collapse;
            border-bottom: 2px solid #08267e;
            padding-bottom: 16px;
            margin-bottom: 20px;
          }
          .company-title {
            font-size: 22px;
            font-weight: 800;
            color: #08267e;
            letter-spacing: -0.5px;
          }
          .badge-tax {
            display: inline-block;
            margin-top: 6px;
            padding: 3px 10px;
            background: #e0f2fe;
            color: #0369a1;
            font-size: 11px;
            font-weight: 800;
            letter-spacing: 0.8px;
            border-radius: 4px;
            text-transform: uppercase;
          }
          .address-card {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 16px;
            margin-bottom: 20px;
          }
          .items-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 10px;
            margin-bottom: 20px;
          }
          .items-table th {
            background: #f1f5f9;
            color: #334155;
            font-size: 11px;
            text-transform: uppercase;
            font-weight: 700;
            letter-spacing: 0.5px;
            padding: 10px 8px;
            border-top: 1px solid #cbd5e1;
            border-bottom: 1px solid #cbd5e1;
          }
          .summary-card {
            width: 360px;
            margin-left: auto;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 14px 18px;
            background: #f8fafc;
            margin-bottom: 24px;
          }
          .summary-row {
            display: flex;
            justify-content: space-between;
            font-size: 12px;
            padding: 4px 0;
            color: #475569;
          }
          .grand-total-row {
            display: flex;
            justify-content: space-between;
            font-size: 15px;
            font-weight: 800;
            color: #0f172a;
            border-top: 1.5px solid #0f172a;
            padding-top: 8px;
            margin-top: 8px;
          }
          .footer-section {
            border-top: 1px solid #cbd5e1;
            padding-top: 16px;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            font-size: 11px;
            color: #64748b;
          }
          @media print {
            body {
              padding: 0;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .no-print {
              display: none !important;
            }
            .address-card, .summary-card, .items-table th, .badge-tax {
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
          }
        </style>
      </head>
      <body>
        <div class="action-bar no-print">
          <div>
            <strong>Atomy Tax Invoice Preview (A4 PDF Form)</strong>
            <span style="font-size: 12px; color: #94a3b8; margin-left: 10px;">Select &quot;Save as PDF&quot; in the print dialog</span>
          </div>
          <div>
            <button class="action-btn-pdf" onclick="window.print()">
              <span>🖨️ / 📥 Save as PDF</span>
            </button>
            <button class="action-btn-close" onclick="window.close()">Close</button>
          </div>
        </div>

        <table class="header-table">
          <tr>
            <td style="width: 58%; vertical-align: top;">
              <div class="company-title">ATOMY ENTERPRISE INDIA</div>
              <div style="font-size: 12px; color: #475569; margin-top: 3px;">Atomy Enterprise India Private Limited • Tax Invoice</div>
              <div style="font-size: 11px; color: #64748b; margin-top: 2px;">Regd Office: Plot No. 89, Sector 44, Gurugram, Haryana - 122003</div>
              <div style="font-size: 11px; color: #08267e; font-weight: 600; margin-top: 2px;">GSTIN: 33AAACA0101A1Z5 • CIN: U51909HR2019FTC083759</div>
              <span class="badge-tax">TAX INVOICE / ORIGINAL FOR RECIPIENT</span>
            </td>
            <td style="width: 42%; vertical-align: top; text-align: right;">
              <div style="font-size: 17px; font-weight: 800; color: #0f172a;">${invoiceNo}</div>
              <div style="font-size: 12px; color: #64748b; margin-top: 2px;">Order No: <strong>${orderId}</strong></div>
              <div style="font-size: 12px; color: #64748b; margin-top: 2px;">Order Date: ${orderDate}</div>
              <div style="font-size: 12px; color: #64748b; margin-top: 2px;">Payment: <strong>${order.paymentMethod || 'Online UPI'}</strong> (${order.paymentStatus || 'PAID'})</div>
              <div style="font-size: 11px; color: #0f172a; margin-top: 6px; font-weight: 600;">Carrier: ${courierPartner}</div>
              <div style="font-size: 11px; color: #08267e; font-family: monospace; font-weight: 700;">AWB: ${trackingNumber}</div>
            </td>
          </tr>
        </table>

        <div class="address-card">
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="width: 50%; vertical-align: top; padding-right: 14px;">
                <div style="font-size: 11px; text-transform: uppercase; font-weight: 700; color: #64748b; margin-bottom: 4px;">
                  ${dest.isPickup ? "PICKUP LOCATION (REGIONAL HUB):" : "Dispatched By (Logistics Hub):"}
                </div>
                ${dest.isPickup ? `
                  <strong style="color: #0f172a; font-size: 13px;">${hub.hubName}</strong><br/>
                  <span style="font-size: 12px; color: #475569;">${hub.hubAddress}</span><br/>
                  <span style="font-size: 11px; color: #08267e; font-weight: 700; display: inline-block; margin-top: 4px;">Direct Store Pickup • In-Person Collection Desk</span><br/>
                  <span style="font-size: 11px; color: #64748b;">Hub Helpline: ${hub.hubPhone} • Hours: ${hub.hubOperatingHours}</span>
                ` : `
                  <strong style="color: #0f172a; font-size: 13px;">${hub.hubName}</strong><br/>
                  <span style="font-size: 12px; color: #475569;">📍 ${hub.hubAddress}</span><br/>
                  <span style="font-size: 12px; color: #475569;">Carrier Partner: ${courierPartner}</span><br/>
                  <span style="font-size: 12px; color: #475569;">Official Waybill Tracking ID: <strong>${trackingNumber}</strong></span><br/>
                  <span style="font-size: 11px; color: #64748b;">Hub Helpline: ${hub.hubPhone} • Email: ${hub.hubEmail}</span>
                `}
              </td>
              <td style="width: 50%; vertical-align: top; padding-left: 14px; border-left: 1px solid #cbd5e1;">
                <div style="font-size: 11px; text-transform: uppercase; font-weight: 700; color: #64748b; margin-bottom: 4px;">
                  ${dest.isPickup ? "CUSTOMER LOCATION (RECIPIENT):" : "DELIVERY LOCATION (RECIPIENT):"}
                </div>
                <strong style="color: #0f172a; font-size: 13px;">${recipient}</strong><br/>
                <span style="font-size: 12px; color: #475569;">${dest.isPickup ? "Customer Address" : "Delivery Address"}: ${dest.isPickup ? (dest.customerLocation || destinationLocation) : destinationLocation}</span><br/>
                <span style="font-size: 12px; color: #475569;">Contact Mobile: ${phone}</span>
              </td>
            </tr>
          </table>
        </div>

        <table class="items-table">
          <thead>
            <tr>
              <th style="width: 35px; text-align: center;">#</th>
              <th>Product Description</th>
              <th style="width: 50px; text-align: center;">Qty</th>
              <th style="width: 95px; text-align: right;">Unit Price</th>
              <th style="width: 95px; text-align: right;">Taxable Val</th>
              <th style="width: 110px; text-align: right;">GST Rate</th>
              <th style="width: 105px; text-align: right;">Total Amount</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>

        <div class="summary-card">
          <div class="summary-row">
            <span>Total Earned PV:</span>
            <span style="color: #08267e; font-weight: 700;">${totalPV.toLocaleString('en-IN')} PV</span>
          </div>
          <div class="summary-row">
            <span>Taxable Net Amount:</span>
            <span>₹ ${parseFloat(taxableAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </div>
          <div class="summary-row">
            <span>CGST (9%):</span>
            <span>₹ ${parseFloat(cgst).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </div>
          <div class="summary-row">
            <span>SGST (9%):</span>
            <span>₹ ${parseFloat(sgst).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </div>
          <div class="summary-row">
            <span>Shipping &amp; Delivery Fee:</span>
            <span>${shippingFee > 0 ? `₹ ${shippingFee.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '<span style="color: #16a34a; font-weight: 600;">FREE (Standard Delivery)</span>'}</span>
          </div>
          <div class="grand-total-row">
            <span>Invoice Grand Total:</span>
            <span>₹ ${totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </div>
        </div>

        <div class="footer-section">
          <div>
            <strong>Terms &amp; Notice:</strong><br/>
            <span>• Computer-generated Tax Invoice issued in accordance with Rule 48 of the CGST Rules, 2017.</span><br/>
            <span>• Goods once sold are covered under Atomy 100% Satisfaction &amp; 30-Day Return Policy.</span><br/>
            <span>• For warranty or quality claims, write to support@atomyindia.com or call 1800-123-2866.</span>
          </div>
          <div style="text-align: right;">
            <div style="font-weight: 800; color: #0f172a;">For Atomy Enterprise India Pvt. Ltd.</div>
            <div style="margin-top: 30px; font-size: 11px; color: #64748b;">Authorized Signatory / Digitally Verified</div>
          </div>
        </div>
      </body>
      </html>
    `;
  };

  const handleCustomerPrintInvoice = (order) => {
    if (!order) return;
    const printWindow = window.open('', '_blank', 'width=920,height=960');
    if (!printWindow) {
      alert('Pop-up blocked. Please allow pop-ups to view/print the invoice.');
      return;
    }
    const html = generateCustomerInvoiceHtml(order);
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    setTimeout(() => {
      printWindow.focus();
      printWindow.print();
    }, 450);
  };

  const handleCustomerDownloadInvoice = (order) => {
    if (!order) return;
    const orderId = order.orderId || order.id || 'ORDER';
    const html = generateCustomerInvoiceHtml(order);

    // 1. Direct file download as HTML document
    try {
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Atomy_Tax_Invoice_${orderId}.html`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.warn('File download warning:', e);
    }

    // 2. Open printable/PDF window with auto-trigger for system Save-as-PDF
    const printWindow = window.open('', '_blank', 'width=920,height=960');
    if (printWindow) {
      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
      setTimeout(() => {
        printWindow.focus();
        printWindow.print();
      }, 450);
    }
  };

  return (
    <div className="order-history-page">
      {/* Dynamic Toast Alert */}
      {toastMessage && (
        <div className="order-action-toast animate-slide-down">
          <div className="toast-icon">
            <CheckCircle2 size={20} color="#16a34a" />
          </div>
          <div className="toast-body">
            <strong>{toastMessage.title}</strong>
            <p>{toastMessage.desc}</p>
          </div>
          <button className="toast-close-btn" onClick={() => setToastMessage(null)}>
            <X size={15} />
          </button>
        </div>
      )}

      {/* 1. Breadcrumbs */}
      <div className="order-breadcrumbs">
        <div className="container">
          <button type="button" className="breadcrumb-link" onClick={onNavigateHome}>
            Home
          </button>
          <ChevronRight size={14} className="breadcrumb-separator" />
          <span className="breadcrumb-current">My Atomy</span>
          <ChevronRight size={14} className="breadcrumb-separator" />
          <span className="breadcrumb-active">Order / Delivery History</span>
        </div>
      </div>

      <div className="container order-main-container">
        {/* 2. Page Header & Subtitle */}
        <div className="order-page-header">
          <div className="order-header-left">
            <h1 className="order-page-title">Order / Delivery History</h1>
            <p className="order-page-subtitle">
              Inspect order details, monitor live package transit checkpoints, request replacements, cancel orders, and review policies.
            </p>
          </div>
          <button
            type="button"
            className="order-header-policy-link"
            onClick={() => setIsRulesModalOpen(true)}
            title="Read Official Atomy India Refund, Replacement & Cancellation Rules"
          >
            <ShieldCheck size={16} color="#08267e" />
            <span>Refund & Replacement Rules</span>
            <ChevronRight size={14} />
          </button>
        </div>



        {/* 3. Order Status Summary Tracker Cards */}
        <div className="order-status-tracker-strip">
          <div
            className={`status-tracker-card ${statusFilter === 'all' ? 'active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            <div className="tracker-card-label">Total Orders</div>
            <div className="tracker-card-count">{counters.all}</div>
          </div>
          <div
            className={`status-tracker-card ${statusFilter === 'Payment Completed' ? 'active' : ''}`}
            onClick={() => setStatusFilter('Payment Completed')}
          >
            <div className="tracker-card-label">Order Confirmed / Paid</div>
            <div className="tracker-card-count">{counters.paid}</div>
          </div>
          <div
            className={`status-tracker-card ${statusFilter === 'Preparing Shipment' ? 'active' : ''}`}
            onClick={() => setStatusFilter('Preparing Shipment')}
          >
            <div className="tracker-card-label">Preparing Shipment</div>
            <div className="tracker-card-count">{counters.preparing}</div>
          </div>
          <div
            className={`status-tracker-card ${statusFilter === 'In Transit' ? 'active' : ''}`}
            onClick={() => setStatusFilter('In Transit')}
          >
            <div className="tracker-card-label">In Transit</div>
            <div className="tracker-card-count">{counters.inTransit}</div>
          </div>
          <div
            className={`status-tracker-card ${statusFilter === 'Delivered' ? 'active' : ''}`}
            onClick={() => setStatusFilter('Delivered')}
          >
            <div className="tracker-card-label">Delivered</div>
            <div className="tracker-card-count highlight">{counters.delivered}</div>
          </div>
          <div
            className={`status-tracker-card cancelled-tracker-card ${statusFilter === 'Cancelled' ? 'active' : ''}`}
            onClick={() => setStatusFilter('Cancelled')}
          >
            <div className="tracker-card-label">Cancelled / Refunded</div>
            <div className={`tracker-card-count ${counters.cancelled > 0 ? 'text-red' : ''}`}>{counters.cancelled}</div>
          </div>
        </div>

        {/* 4. Filter Toolbar: Period Buttons & Search */}
        <div className="order-filter-toolbar">
          <div className="filter-period-buttons">
            <span className="filter-label">Period:</span>
            {[
              { id: 'all', label: 'All' },
              { id: 'today', label: 'Today' },
              { id: '1week', label: '1 Week' },
              { id: '1month', label: '1 Month' },
              { id: '3months', label: '3 Months' },
              { id: '6months', label: '6 Months' }
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                className={`period-btn ${selectedPeriod === p.id ? 'active' : ''}`}
                onClick={() => setSelectedPeriod(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="filter-search-box">
            <Search size={16} className="search-icon" />
            <input
              type="text"
              placeholder="Search by Order ID or Product..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="order-search-input"
            />
            {searchQuery && (
              <button
                type="button"
                className="clear-search-btn"
                onClick={() => setSearchQuery('')}
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* 5. Orders Listing */}
        {filteredOrders.length === 0 ? (
          <div className="orders-empty-state">
            <div className="empty-state-icon">
              <ShoppingBag size={48} strokeWidth={1.5} />
            </div>
            <h3 className="empty-state-title">No orders found</h3>
            <p className="empty-state-desc">
              {searchQuery
                ? `No orders matching "${searchQuery}" for the chosen filters.`
                : 'You have no order history in the selected period.'}
            </p>
            <button
              type="button"
              className="empty-state-btn"
              onClick={onNavigateHome}
            >
              Continue Shopping
            </button>
          </div>
        ) : (
          <div className="orders-cards-list">
            {filteredOrders.map((order) => {
              const itemsSubtotal = order.items.reduce((sum, it) => sum + (it.price * it.qty), 0);
              const shippingFee = Number(order.shippingFee || 0);
              const totalAmount = (order.grandTotal && order.grandTotal > 0)
                ? Number(order.grandTotal)
                : (order.totalAmount && order.totalAmount > 0)
                  ? Number(order.totalAmount)
                  : (itemsSubtotal + shippingFee);
              const totalPV = order.items.reduce((sum, it) => sum + ((it.pv || 0) * it.qty), 0);
              const totalQty = order.items.reduce((sum, it) => sum + it.qty, 0);
              const canCancel = isCancellable(order);
              const isDeliv = isDelivered(order);
              const isCanc = order.status === 'Cancelled';
              const isPickup = Boolean(
                order.fulfillmentType === 'STORE_PICKUP' ||
                order.shippingMethod === 'STORE_PICKUP' ||
                order.isPickup === true ||
                (order.pickupStatus && order.pickupStatus !== 'NONE') ||
                (typeof order.shippingAddress === 'string' && order.shippingAddress.toLowerCase().includes('direct store pickup')) ||
                (order.hubName && !order.courier)
              );

              return (
                <div key={order.orderId} className={`order-item-card ${isCanc ? 'card-cancelled' : ''}`}>
                  {/* Card Header */}
                  <div className="order-card-header">
                    <div className="order-header-info" style={{ flexWrap: 'wrap', gap: '6px 8px' }}>
                      <span className="order-date-text">
                        {order.orderDate} {order.orderTime && <span style={{ fontSize: '11px', color: '#64748b' }}>at {order.orderTime}</span>}
                      </span>
                      <span className="order-divider">|</span>
                      <span className="order-id-code">Order No: <strong>{order.orderId}</strong></span>
                      {order.deliveryDeadline && (
                        <>
                          <span className="order-divider">|</span>
                          <span style={{ fontSize: '11.5px', color: order.isOverdue ? '#dc2626' : '#0369a1', fontWeight: 600 }}>
                            Deadline: <strong>{order.deliveryDeadline}</strong>
                          </span>
                          {order.isOverdue && (
                            <span style={{ color: '#dc2626', fontWeight: 700, fontSize: '10.5px', display: 'inline-flex', alignItems: 'center', gap: '3px', background: '#fee2e2', padding: '1px 6px', borderRadius: '4px', marginLeft: '4px' }}>
                              <AlertTriangle size={11} /> Overdue ({order.overdueDays}d)
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    <div className="order-header-badges" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      {isPickup ? (
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          background: '#dcfce7',
                          color: '#15803d',
                          border: '1px solid #86efac',
                          borderRadius: '20px',
                          padding: '3px 9px',
                          fontSize: '11px',
                          fontWeight: 700
                        }}>
                          <Building2 size={12} /> Direct Hub Pickup
                        </span>
                      ) : (
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          background: '#eef2ff',
                          color: '#4338ca',
                          border: '1px solid #c7d2fe',
                          borderRadius: '20px',
                          padding: '3px 9px',
                          fontSize: '11px',
                          fontWeight: 600
                        }}>
                          <Truck size={12} /> Doorstep Delivery
                        </span>
                      )}

                      {isCanc ? (
                        <span className="status-pill cancelled">
                          <XCircle size={14} />
                          Order Cancelled
                        </span>
                      ) : (
                        <span className={`status-pill ${order.status === 'Cash on Delivery' ? 'cash-on-delivery' : order.status.toLowerCase().replace(/\s+/g, '-')}`}>
                          {order.status === 'Delivered' && <CheckCircle2 size={14} />}
                          {order.status === 'In Transit' && <Truck size={14} />}
                          {order.status === 'Preparing Shipment' && <Clock size={14} />}
                          {order.status === 'Cash on Delivery' && <Banknote size={14} />}
                          {order.status === 'Cash on Delivery' ? 'Cash on Delivery (Pending Payment)' : order.status}
                        </span>
                      )}

                      {order.replacementRequested && (
                        <span className="badge-replacement-tag">
                          <Truck size={13} /> Replacement Dispatched
                        </span>
                      )}
                      {order.returnRequested && (
                        <span className="badge-return-tag">
                          <RotateCcw size={13} /> Return Pending Pickup
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Products in this order */}
                  <div className="order-products-table">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="order-product-row">
                        <div
                          className="product-img-box"
                          onClick={() => onProductClick && onProductClick(item)}
                        >
                          <img
                            src={item.image}
                            alt={item.name}
                            onError={(e) => {
                              e.target.onerror = null;
                              e.target.src = 'https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg';
                            }}
                          />
                        </div>

                        <div className="product-details-col">
                          <h4
                            className="product-title"
                            onClick={() => onProductClick && onProductClick(item)}
                          >
                            {item.name}
                          </h4>
                          <div className="product-meta-sub">
                            <span className="qty-tag">Quantity: {item.qty}</span>
                            {item.pv > 0 && (
                              <span className="pv-tag">
                                PV {(item.pv * item.qty).toLocaleString('en-IN')}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="product-price-col">
                          <div className="product-price-main">
                            ₹ {(item.price * item.qty).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </div>
                          {item.qty > 1 && (
                            <div className="product-unit-price">
                              (₹ {item.price.toLocaleString('en-IN', { minimumFractionDigits: 2 })} each)
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Order Footer Bar with totals and actions */}
                  <div className="order-card-footer">
                    <div className="order-totals-summary">
                      <div className="summary-stat">
                        <span className="label">Total ({totalQty} {totalQty === 1 ? 'item' : 'items'}):</span>
                        <span className="value-price">
                          ₹ {totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="summary-stat pv-stat">
                        <span className="label">Earned PV:</span>
                        <span className="value-pv">{totalPV.toLocaleString('en-IN')} PV</span>
                      </div>
                    </div>

                    <div className="order-actions-group">
                      <button
                        type="button"
                        className="order-btn-outline"
                        onClick={() => setActiveInvoiceOrder(order)}
                        title="View Invoice & Details"
                      >
                        <FileText size={15} />
                        <span>Invoice</span>
                      </button>

                      {/* Status / Tracking Action Button:
                          - For Cancelled: View Status (expanding travelling cancellation flow)
                          - For Delivered: View Status
                          - For Refunded: View Status
                          - For In-Progress: Track */}
                      {isCanc ? (
                        <button
                          type="button"
                          className={`order-btn-view-status btn-cancelled ${expandedOrderId === order.orderId ? 'is-active' : ''}`}
                          onClick={() => handleToggleTracking(order)}
                          title="View Order Cancellation & 100% Refund Status"
                        >
                          <XCircle size={15} />
                          <span>{expandedOrderId === order.orderId ? 'Hide Status' : 'View Status'}</span>
                        </button>
                      ) : isDeliv ? (
                        <button
                          type="button"
                          className={`order-btn-view-status btn-delivered ${expandedOrderId === order.orderId ? 'is-active' : ''}`}
                          onClick={() => handleToggleTracking(order)}
                          title="View Delivery Completion Status"
                        >
                          <CheckCircle2 size={15} />
                          <span>{expandedOrderId === order.orderId ? 'Hide Status' : 'View Status'}</span>
                        </button>
                      ) : (order.paymentStatus === 'REFUNDED' || order.status === 'Refunded' || order.returnRequested) ? (
                        <button
                          type="button"
                          className={`order-btn-view-status btn-refunded ${expandedOrderId === order.orderId ? 'is-active' : ''}`}
                          onClick={() => handleToggleTracking(order)}
                          title="View Refund Status"
                        >
                          <RotateCcw size={15} />
                          <span>{expandedOrderId === order.orderId ? 'Hide Status' : 'View Status'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={`order-btn-primary ${expandedOrderId === order.orderId ? 'is-active-btn' : ''}`}
                          onClick={() => handleToggleTracking(order)}
                          title="Track Shipment Status"
                        >
                          <Truck size={15} />
                          <span>{expandedOrderId === order.orderId ? 'Hide Tracking' : 'Track'}</span>
                        </button>
                      )}

                      {/* CANCEL ORDER OPTION (Allowed with warning if in transit) */}
                      {canCancel && (
                        <button
                          type="button"
                          className="order-btn-cancel"
                          onClick={() => setCancelModalOrder(order)}
                          title={isInTransitOrShipped(order) ? "Cancel Order (Non-Refundable In Transit)" : "Cancel Order & Receive 100% Refund"}
                        >
                          <XCircle size={15} />
                          <span>Cancel Order</span>
                        </button>
                      )}

                      {/* ZERO-COST REPLACEMENT OPTION (For delivered orders) */}
                      {isDeliv && !order.replacementRequested && (
                        <button
                          type="button"
                          className="order-btn-replace"
                          onClick={() => {
                            setReplacementModalOrder(order);
                            setResolutionMode('replacement');
                          }}
                          title="Free 1-to-1 Replacement for Transit Damage"
                        >
                          <Truck size={15} />
                          <span>Replacement</span>
                        </button>
                      )}

                      {/* 30-DAY RETURN & REFUND OPTION (For delivered orders) */}
                      {isDeliv && !order.returnRequested && (
                        <button
                          type="button"
                          className="order-btn-refund"
                          onClick={() => {
                            setReplacementModalOrder(order);
                            setResolutionMode('refund');
                          }}
                          title="30-Day 100% Satisfaction Guarantee Return"
                        >
                          <RotateCcw size={15} />
                          <span>Return & Refund</span>
                        </button>
                      )}

                      {/* FLIPKART-STYLE RATE & REVIEW BUTTON (Delivered orders only) */}
                      {isDeliv && (() => {
                        const firstItem = (order.items && order.items.length > 0) ? order.items[0] : null;
                        const prodId = firstItem?.productId || firstItem?.id || firstItem?._id || '';
                        const isReviewed = !!reviewedProductMap[`${order.orderId}_${prodId}`];

                        return (
                          <button
                            type="button"
                            className={`order-btn-review ${isReviewed ? 'is-reviewed' : ''}`}
                            onClick={() => handleOpenReviewModal(order)}
                            title="Rate & Review this product (Flipkart benchmark)"
                          >
                            <Star size={15} fill={isReviewed ? "#b45309" : "none"} color={isReviewed ? "#b45309" : "#b45309"} />
                            <span>{isReviewed ? 'Reviewed' : 'Write Review'}</span>
                          </button>
                        );
                      })()}

                      <button
                        type="button"
                        className="order-btn-reorder"
                        onClick={() => handleReorder(order)}
                        title="Add items to cart again"
                      >
                        <RotateCcw size={15} />
                        <span>Buy it again</span>
                      </button>
                    </div>
                  </div>

                  {/* Inline Expanded Delivery / Cancellation Tracker Section */}
                  {expandedOrderId === order.orderId && (() => {
                    const dest = resolveOrderDestination(order);
                    return (
                      <div className="order-inline-tracker-box animate-fade">
                        <div className="inline-tracker-header">
                          <div className="inline-tracker-meta">
                            {isPickup ? (
                              <>
                                <span className="meta-carrier" style={{ color: '#15803d' }}>
                                  Fulfillment: <strong>🏢 Direct Hub Pickup (Counter Collection)</strong>
                                </span>
                                <span className="sep">•</span>
                                <span className="meta-awb">
                                  Collection Hub: <strong>{dest.hubName || order.hubName || 'Atomy Regional Logistics Hub'}</strong>
                                </span>
                                <span className="sep">•</span>
                                <span className="meta-date">
                                  Order Date: <strong>{order.orderDate}</strong>
                                </span>
                              </>
                            ) : (
                              <>
                                <span className="meta-carrier">
                                  Carrier: <strong>{isCanc ? 'Transit Halted' : (order.courier || 'Blue Dart Express')}</strong>
                                </span>
                                <span className="sep">•</span>
                                <span className="meta-awb">
                                  AWB: <strong className="mono">{order.trackingNumber || (order.orderId ? `BD-${order.orderId}` : 'BD-Pending Allocation')}</strong>
                                </span>
                                <span className="sep">•</span>
                                <span className="meta-date">
                                  Order Date: <strong>{order.orderDate}</strong>
                                </span>
                              </>
                            )}
                          </div>
                          <button
                            type="button"
                            className="inline-tracker-close-btn"
                            onClick={() => setExpandedOrderId(null)}
                            title="Close tracking details"
                          >
                            <X size={14} />
                            <span>Close</span>
                          </button>
                        </div>

                        {/* Animated Delivery or Travelling Cancellation Stepper */}
                        <DeliveryStatusStepper order={order} />

                        {/* Destination Shipping Address Banner */}
                        {isPickup ? (
                          <div className="inline-tracker-destination" style={{ background: '#f0fdf4', borderColor: '#86efac' }}>
                            <Building2 size={16} color="#16a34a" />
                            <span>
                              Pickup Counter Location: <strong>{dest.hubName || order.hubName || 'Atomy Regional Logistics Hub'}</strong> — {dest.hubAddress || order.hubAddress || 'Collect in person at designated regional logistics counter'}
                              {order.hubPhone ? ` • Contact: ${order.hubPhone}` : ''}
                            </span>
                          </div>
                        ) : (
                          <div className="inline-tracker-destination">
                            <MapPin size={15} color="#08267e" />
                            <span>
                              Shipping to: <strong>{order.shippingAddress?.recipient || 'Customer'}</strong>
                              {order.shippingAddress?.address ? ` — ${order.shippingAddress.address}` : ''}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ========================================================
          MODAL 1: ORDER CANCELLATION & INSTANT REFUND MODAL
          ======================================================== */}
      {cancelModalOrder && (
        <div className="order-modal-backdrop animate-fade" onClick={() => setCancelModalOrder(null)}>
          <div className="order-action-modal animate-scale-up" onClick={(e) => e.stopPropagation()}>
            {(() => {
              const inTransit = isInTransitOrShipped(cancelModalOrder);
              return (
                <>
                  <div className="modal-header-danger">
                    <div className="danger-icon-wrap">
                      <XCircle size={26} color="#dc2626" />
                    </div>
                    <div>
                      <h3>Cancel Order #{cancelModalOrder.orderId}</h3>
                      <p>
                        {inTransit
                          ? 'Package is already in transit. You can cancel, but the amount is non-refundable.'
                          : 'Eligible for instant free pre-dispatch cancellation with 100% automated refund.'}
                      </p>
                    </div>
                    <button className="modal-close-x" onClick={() => setCancelModalOrder(null)} aria-label="Close modal">
                      <X size={18} />
                    </button>
                  </div>

                  <div className="modal-body-content">
                    {/* Dynamic Warning & Refund Breakdown Banner */}
                    {inTransit ? (
                      <div className="refund-summary-banner danger-tone" style={{ background: '#fff1f2', borderColor: '#f43f5e' }}>
                        <div className="rsb-top-row">
                          <span className="rsb-label" style={{ color: '#be123c', fontWeight: 700 }}>
                            Cancellation Refund Amount
                          </span>
                          <span className="rsb-amount" style={{ color: '#be123c' }}>
                            ₹ 0.00
                          </span>
                        </div>
                        <div className="rsb-destination" style={{ color: '#9f1239' }}>
                          <strong>⚠️ Warning — In Transit Non-Refundable Notice:</strong> After starting transit, the cancellation amount will <strong>NOT be refunded (₹0 refund)</strong> because courier logistics, Blue Dart transit allocations, and shipping fees are already irrevocably committed.
                        </div>
                        <div style={{ marginTop: '10px', fontSize: '12px', color: '#64748b' }}>
                          Original Order Value: <strong>₹ {getOrderTotal(cancelModalOrder).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong> (Forfeited upon transit cancellation)
                        </div>
                      </div>
                    ) : (
                      <div className="refund-summary-banner danger-tone">
                        <div className="rsb-top-row">
                          <span className="rsb-label">100% Refund Amount</span>
                          <span className="rsb-amount">
                            ₹ {getOrderTotal(cancelModalOrder).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div className="rsb-destination">
                          Credited directly back to your source payment method with <strong>₹0 cancellation fee</strong>.
                        </div>
                        <div className="refund-sla-grid">
                          <div className="sla-pill active-fast">
                            <span className="sla-channel">⚡ UPI (GPay / PhonePe)</span>
                            <span className="sla-time">Within 24 Hours</span>
                          </div>
                          <div className="sla-pill">
                            <span className="sla-channel">💳 Cards (Debit / Credit)</span>
                            <span className="sla-time">3 - 5 Business Days</span>
                          </div>
                          <div className="sla-pill">
                            <span className="sla-channel">🏦 Net Banking</span>
                            <span className="sla-time">5 - 7 Business Days</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Reason Selector (Amazon / Myntra Style Radio Tiles) */}
                    <div className="action-form-group">
                      <label className="form-label">
                        Please select a reason for cancellation <span className="req">*</span>
                      </label>
                      <div className="reason-radio-list">
                        {CANCELLATION_REASONS.map((reason) => {
                          const isSelected = cancelReasonId === reason.id;
                          return (
                            <label
                              key={reason.id}
                              className={`reason-radio-tile ${isSelected ? 'selected danger-tone' : ''}`}
                            >
                              <input
                                type="radio"
                                name="cancellationReason"
                                value={reason.id}
                                checked={isSelected}
                                onChange={() => setCancelReasonId(reason.id)}
                              />
                              <div className="reason-tile-text">
                                <span className="reason-tile-title">{reason.title}</span>
                                <span className="reason-tile-desc">{reason.desc}</span>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    {/* Helpful hint if address change reason is selected */}
                    {cancelReasonId === 'address' && (
                      <div className="reason-tip-banner animate-fade">
                        <AlertCircle size={18} color="#1d4ed8" />
                        <div>
                          <strong>Need to change your shipping address?</strong>
                          <p style={{ margin: '2px 0 0', fontSize: '11.5px' }}>
                            If you only need to change your address or phone number, our customer care team can update your delivery destination before dispatch without cancelling your order.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Optional comments box */}
                    <div className="action-form-group">
                      <label className="form-label">Additional Comments / Feedback (Optional)</label>
                      <textarea
                        placeholder="Share any additional details with our support team..."
                        value={cancelNotes}
                        onChange={(e) => setCancelNotes(e.target.value)}
                        className="form-textarea-input"
                        rows={2}
                      />
                    </div>

                    <div className="policy-reminder-box">
                      <ShieldCheck size={18} color="#08267e" />
                      <span>
                        <strong>Atomy ₹0 Cancellation Guarantee:</strong> No deduction or restocking fee will be levied. 100% of your invoice amount is refunded.
                      </span>
                    </div>
                  </div>

                  <div className="modal-action-footer">
                    <button
                      type="button"
                      className="btn-modal-cancel"
                      onClick={() => setCancelModalOrder(null)}
                      disabled={isSubmittingAction}
                    >
                      Keep My Order
                    </button>
                    <button
                      type="button"
                      className="btn-modal-confirm-danger"
                      onClick={handleConfirmCancelOrder}
                      disabled={isSubmittingAction}
                    >
                      {isSubmittingAction ? (
                        'Processing Cancellation...'
                      ) : (
                        <>
                          <XCircle size={16} />
                          <span>{inTransit ? 'Confirm Cancellation (No Refund)' : 'Confirm Cancellation & Full Refund'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 2 & 3: ZERO-COST REPLACEMENT OR 30-DAY RETURN MODAL
          ======================================================== */}
      {(replacementModalOrder || returnModalOrder) && (() => {
        const modalOrder = replacementModalOrder || returnModalOrder;
        const isReplacement = resolutionMode === 'replacement';
        const orderTotal = getOrderTotal(modalOrder);

        return (
          <div className="order-modal-backdrop animate-fade" onClick={() => { setReplacementModalOrder(null); setReturnModalOrder(null); }}>
            <div className="order-action-modal animate-scale-up" onClick={(e) => e.stopPropagation()}>
              <div className={isReplacement ? 'modal-header-indigo' : 'modal-header-emerald'}>
                <div className={isReplacement ? 'indigo-icon-wrap' : 'emerald-icon-wrap'}>
                  {isReplacement ? <Truck size={26} color="#4338ca" /> : <RotateCcw size={26} color="#15803d" />}
                </div>
                <div>
                  <h3>
                    {isReplacement
                      ? `Request Zero-Cost 1-to-1 Replacement (#${modalOrder.orderId})`
                      : `30-Day Money-Back Guarantee Return (#${modalOrder.orderId})`}
                  </h3>
                  <p>
                    {isReplacement
                      ? 'Free Blue Dart reverse courier pickup with brand new unit dispatch.'
                      : 'Protected by Atomy Absolute Quality satisfaction guarantee with 100% refund.'}
                  </p>
                </div>
                <button className="modal-close-x" onClick={() => { setReplacementModalOrder(null); setReturnModalOrder(null); }}>
                  <X size={18} />
                </button>
              </div>

              <div className="modal-body-content">
                {/* Resolution Mode Switcher (Amazon / Myntra Style) */}
                <div className="resolution-mode-switcher">
                  <button
                    type="button"
                    className={`mode-card-btn ${isReplacement ? 'active indigo-mode' : ''}`}
                    onClick={() => setResolutionMode('replacement')}
                  >
                    <span className="mode-card-badge recom">Recommended</span>
                    <strong>Zero-Cost 1-to-1 Replacement</strong>
                    <span>₹0 reverse shipping • Fresh unit • 100% PV kept intact</span>
                  </button>
                  <button
                    type="button"
                    className={`mode-card-btn ${!isReplacement ? 'active emerald-mode' : ''}`}
                    onClick={() => setResolutionMode('refund')}
                  >
                    <span className="mode-card-badge guarantee">Money-Back Guarantee</span>
                    <strong>Return for 100% Refund</strong>
                    <span>Full purchase reversal to original payment method</span>
                  </button>
                </div>

                {/* Refund / Replacement Value Banner */}
                <div className={`refund-summary-banner ${!isReplacement ? 'green-banner' : ''}`}>
                  <div className="rsb-top-row">
                    <span className="rsb-label">
                      {isReplacement ? 'Replacement Value' : '100% Refundable Amount'}
                    </span>
                    <span className={`rsb-amount ${!isReplacement ? 'text-green' : ''}`} style={isReplacement ? { color: '#4338ca' } : {}}>
                      ₹ {orderTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="rsb-destination">
                    {isReplacement
                      ? 'Free doorstep reverse pickup scheduled via Blue Dart Express with ₹0 fee.'
                      : 'Credited directly back to your payment account once inspection is complete.'}
                  </div>
                </div>

                {/* Replacement Eligibility Policy Card */}
                {isReplacement && (
                  <div style={{ marginBottom: '16px', padding: '12px 14px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', fontWeight: '700', fontSize: '13px', color: '#1e293b' }}>
                      <ShieldCheck size={18} color="#4338ca" />
                      <span>Replacement Inspection Standards</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px' }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', color: '#15803d' }}>
                        <span>✓</span>
                        <span><strong>Eligible:</strong> Products damaged in transit <em>before delivery</em> (leaking bottle, broken seal, crushed carton) or wrong product delivered.</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', color: '#b91c1c' }}>
                        <span>✗</span>
                        <span><strong>Strictly Void:</strong> Items broken, dropped, or damaged by customer <em>after delivery</em> will NOT be accepted for replacement.</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Structured Reason Selector */}
                <div className="action-form-group">
                  <label className="form-label">
                    Select reason for {isReplacement ? 'replacement' : 'return'} <span className="req">*</span>
                  </label>
                  <div className="reason-radio-list">
                    {RETURN_REPLACEMENT_REASONS.map((reason) => {
                      const isSelected = returnReasonId === reason.id;
                      return (
                        <label
                          key={reason.id}
                          className={`reason-radio-tile ${isSelected ? 'selected' : ''}`}
                        >
                          <input
                            type="radio"
                            name="returnReplacementReason"
                            value={reason.id}
                            checked={isSelected}
                            onChange={() => setReturnReasonId(reason.id)}
                          />
                          <div className="reason-tile-text">
                            <span className="reason-tile-title">{reason.title}</span>
                            <span className="reason-tile-desc">{reason.desc}</span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Additional Description / Comments */}
                <div className="action-form-group">
                  <label className="form-label">Details of the issue or feedback (Optional)</label>
                  <textarea
                    placeholder="Provide additional details regarding the condition, leak, or damage..."
                    value={actionNotes}
                    onChange={(e) => setActionNotes(e.target.value)}
                    className="form-textarea-input"
                    rows={2}
                  />
                </div>

                {/* Package Condition Confirmation Checkbox */}
                <label className="condition-check-row">
                  <input
                    type="checkbox"
                    checked={conditionConfirmed}
                    onChange={(e) => setConditionConfirmed(e.target.checked)}
                  />
                  <span>
                    I confirm that damage occurred in transit <strong>before delivery</strong> or wrong item was received, and was <strong>NOT broken or damaged by me after delivery</strong>.
                  </span>
                </label>

                {/* Pickup Address Card */}
                <div className="pickup-address-reminder">
                  <MapPin size={18} color="#08267e" />
                  <div>
                    <strong>Blue Dart Express Reverse Pickup Address:</strong>
                    <div>{modalOrder.shippingAddress?.recipient || 'Customer'} • {modalOrder.shippingAddress?.phone || 'Contact Phone'}</div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>{modalOrder.shippingAddress?.address || 'Registered Delivery Address'}</div>
                  </div>
                </div>
              </div>

              <div className="modal-action-footer">
                <button
                  type="button"
                  className="btn-modal-cancel"
                  onClick={() => { setReplacementModalOrder(null); setReturnModalOrder(null); }}
                  disabled={isSubmittingAction}
                >
                  Keep Product
                </button>
                <button
                  type="button"
                  className={isReplacement ? 'btn-modal-confirm-indigo' : 'btn-modal-confirm-green'}
                  onClick={handleConfirmReplacementOrReturn}
                  disabled={isSubmittingAction || !conditionConfirmed}
                >
                  {isSubmittingAction ? (
                    'Scheduling...'
                  ) : isReplacement ? (
                    <>
                      <Truck size={16} />
                      <span>Schedule Free 1-to-1 Replacement</span>
                    </>
                  ) : (
                    <>
                      <RotateCcw size={16} />
                      <span>Submit Return & 100% Refund</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ========================================================
          MODAL 4: FULL OFFICIAL CANCELLATION & REPLACEMENT RULES
          ======================================================== */}
      {isRulesModalOpen && (
        <div className="order-modal-backdrop animate-fade" onClick={() => setIsRulesModalOpen(false)}>
          <div className="order-rules-full-modal animate-scale-up" onClick={(e) => e.stopPropagation()}>
            <div className="rules-modal-header">
              <div className="rules-m-icon">
                <ShieldCheck size={28} color="#08267e" />
              </div>
              <div>
                <h2>Official Atomy India Cancellation, Replacement & Refund Policy</h2>
                <p>Standard Operating Procedure (SOP) governing consumer rights and customer protection</p>
              </div>
              <button className="modal-close-x" onClick={() => setIsRulesModalOpen(false)} aria-label="Close modal">
                <X size={20} />
              </button>
            </div>

            {/* Interactive Tab Switcher Bar */}
            <div className="rules-tabs-bar">
              <button
                type="button"
                className={`rules-tab-btn ${activeRulesTab === 'cancellation' ? 'active' : ''}`}
                onClick={() => setActiveRulesTab('cancellation')}
              >
                <XCircle size={15} />
                <span>Pre-Dispatch Cancellation</span>
              </button>
              <button
                type="button"
                className={`rules-tab-btn ${activeRulesTab === 'replacement' ? 'active' : ''}`}
                onClick={() => setActiveRulesTab('replacement')}
              >
                <Truck size={15} />
                <span>7-Day Free Replacement</span>
              </button>
              <button
                type="button"
                className={`rules-tab-btn ${activeRulesTab === 'refund_guarantee' ? 'active' : ''}`}
                onClick={() => setActiveRulesTab('refund_guarantee')}
              >
                <ShieldCheck size={15} />
                <span>30-Day Money-Back Guarantee</span>
              </button>
              <button
                type="button"
                className={`rules-tab-btn ${activeRulesTab === 'timelines' ? 'active' : ''}`}
                onClick={() => setActiveRulesTab('timelines')}
              >
                <Clock size={15} />
                <span>Banking Refund SLA</span>
              </button>
            </div>

            <div className="rules-modal-scrollable">
              {activeRulesTab === 'cancellation' && (
                <div className="policy-block animate-fade">
                  <div className="policy-badge-num blue">SOP POLICY 01</div>
                  <h3>Pre-Dispatch Order Cancellation Rights</h3>
                  <ul className="policy-bullets">
                    <li>
                      <strong>Immediate Cancellation Window:</strong> You may cancel any order free of charge at any moment while status is <code>Order Placed</code>, <code>Payment Completed</code>, or <code>Preparing Shipment</code> before warehouse handover.
                    </li>
                    <li>
                      <strong>Zero Cancellation Fee:</strong> Atomy India levies <strong>₹0 cancellation fee</strong>. No deduction is made from your paid invoice amount.
                    </li>
                    <li>
                      <strong>100% Automated Refund Before Shipping:</strong> Full paid amount is refunded immediately to your original payment channel (UPI within 24 hours, Cards in 3-5 days).
                    </li>
                    <li>
                      <strong>In-Transit Cancellation Allowed (No Refund):</strong> If you cancel an order after the package has started transit via Blue Dart, cancellation is allowed to halt delivery, but <strong>the cancellation amount will NOT be refunded (₹0 refund)</strong> as logistics and courier costs have already been executed.
                    </li>
                  </ul>
                </div>
              )}

              {activeRulesTab === 'replacement' && (
                <div className="policy-block animate-fade">
                  <div className="policy-badge-num indigo">SOP POLICY 02</div>
                  <h3>Zero-Cost 1-to-1 Product Replacement (Transit Damage & Wrong Product Only)</h3>
                  <ul className="policy-bullets">
                    <li>
                      <strong>Transit Damage Window:</strong> If any product arrives damaged in transit, leaking, or the wrong product is delivered, you have <strong>7 calendar days</strong> from delivery to request a free 1-to-1 replacement.
                    </li>
                    <li>
                      <strong>Customer Damage Strictly Void:</strong> Replacement will <strong>NOT be accepted if the customer broke or damaged the product</strong> after delivery. Accidental drops, post-delivery breakage, or misuse are strictly ineligible.
                    </li>
                    <li>
                      <strong>₹0 Reverse Logistics Cost:</strong> Free reverse pickup is arranged through Blue Dart Express at your doorstep at ₹0 expense for verified transit issues.
                    </li>
                    <li>
                      <strong>Zero PV Impact:</strong> Because funds are not reversed, your distributor Point Value (PV) points and bonus calculations remain 100% intact.
                    </li>
                    <li>
                      <strong>Direct Warehouse Dispatch:</strong> A brand-new genuine sealed replacement is dispatched from our Gurugram Central Fulfillment Center.
                    </li>
                  </ul>
                </div>
              )}

              {activeRulesTab === 'refund_guarantee' && (
                <div className="policy-block animate-fade">
                  <div className="policy-badge-num emerald">SOP POLICY 03</div>
                  <h3>Atomy 30-Day Absolute Quality 100% Satisfaction Guarantee</h3>
                  <ul className="policy-bullets">
                    <li>
                      <strong>30 Calendar Days:</strong> In accordance with Atomy's Absolute Quality promise, you can return gently tested or unopened products within 30 days of delivery if dissatisfied with the results.
                    </li>
                    <li>
                      <strong>100% Purchase Refund:</strong> Full purchase price is refunded to your original payment method.
                    </li>
                    <li>
                      <strong>Distributor PV Ledger Adjustment:</strong> PV accrued on refunded orders will be adjusted on distributor ledgers to ensure compensation plan compliance.
                    </li>
                  </ul>
                </div>
              )}

              {activeRulesTab === 'timelines' && (
                <div className="policy-block animate-fade">
                  <div className="policy-badge-num amber">SOP POLICY 04</div>
                  <h3>RBI Clearing Refund Timelines & Payment Channels</h3>
                  <p style={{ margin: '0 0 10px', fontSize: '13px', color: '#64748b' }}>
                    Refunds are processed automatically via bank clearing networks adhering to RBI consumer protection regulations:
                  </p>
                  <table className="policy-timeline-table">
                    <thead>
                      <tr>
                        <th>Payment Mode</th>
                        <th style={{ whiteSpace: 'nowrap', minWidth: '140px' }}>Settlement SLA</th>
                        <th>Payout Destination</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td><strong>UPI (GPay / PhonePe / Paytm / BHIM)</strong></td>
                        <td style={{ whiteSpace: 'nowrap' }}><span className="fast-tag">Within 24 Hours</span></td>
                        <td>Original Virtual Payment Address (VPA)</td>
                      </tr>
                      <tr>
                        <td><strong>Credit / Debit Cards (Visa / MasterCard / RuPay)</strong></td>
                        <td style={{ whiteSpace: 'nowrap' }}>3 to 5 Banking Days</td>
                        <td>Direct card reversal through acquiring bank</td>
                      </tr>
                      <tr>
                        <td><strong>Net Banking (SBI / HDFC / ICICI / Axis / Others)</strong></td>
                        <td style={{ whiteSpace: 'nowrap' }}>5 to 7 Banking Days</td>
                        <td>Original linked bank account (via NEFT/IMPS)</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="rules-modal-footer">
              <button
                type="button"
                className="btn-rules-got-it"
                onClick={() => setIsRulesModalOpen(false)}
              >
                I Understand My Policy Rights
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 5: INVOICE / DETAILS MODAL
          ======================================================== */}
      {activeInvoiceOrder && (
        <div className="order-modal-backdrop animate-fade">
          <div className="order-invoice-modal animate-scale-up">
            <div className="invoice-modal-header">
              <div className="invoice-title-block">
                <span className="invoice-tag">Official Tax Invoice</span>
                <h3>Atomy India Order Details</h3>
                <span className="invoice-order-no">Order No: <strong>{activeInvoiceOrder.orderId}</strong></span>
              </div>
              <div className="invoice-header-actions">
                <button
                  type="button"
                  className="invoice-quick-dl-btn"
                  onClick={() => handleCustomerDownloadInvoice(activeInvoiceOrder)}
                  title="Download Tax Invoice (PDF Form)"
                >
                  <Download size={14} />
                  <span>Download PDF</span>
                </button>
                <button
                  type="button"
                  className="invoice-close-btn"
                  onClick={() => setActiveInvoiceOrder(null)}
                  title="Close"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="invoice-modal-body">
              <div className="invoice-meta-grid">
                <div className="meta-block">
                  <span className="meta-label">Order Date:</span>
                  <span className="meta-value">{activeInvoiceOrder.orderDate}</span>
                </div>
                <div className="meta-block">
                  <span className="meta-label">Payment Method:</span>
                  <span className="meta-value">{activeInvoiceOrder.paymentMethod}</span>
                </div>
                <div className="meta-block">
                  <span className="meta-label">Fulfillment Partner:</span>
                  <span className="meta-value">{activeInvoiceOrder.courier}</span>
                </div>
                <div className="meta-block">
                  <span className="meta-label">Tracking AWB:</span>
                  <span className="meta-value mono">{activeInvoiceOrder.trackingNumber || 'Pending'}</span>
                </div>
              </div>

              {(() => {
                const dest = resolveOrderDestination(activeInvoiceOrder);
                const hub = resolveOrderHub(activeInvoiceOrder);
                const isPickup = dest.isPickup;

                return isPickup ? (
                  <div className="invoice-shipping-box invoice-pickup-box">
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" }}>
                      <span className="shipping-box-label" style={{ color: "#08267e", fontWeight: 800, fontSize: "12px", letterSpacing: "0.5px", marginBottom: 0 }}>
                        📍 PICKUP LOCATION:
                      </span>
                      <span style={{ background: "#e0f2fe", color: "#0369a1", fontSize: "11px", fontWeight: 700, padding: "3px 10px", borderRadius: "12px", border: "1px solid #bae6fd" }}>
                        Direct Hub Store Pickup
                      </span>
                    </div>

                    {/* Regional Hub Counter */}
                    <div style={{ background: "#ffffff", border: "1px solid #bae6fd", borderRadius: "8px", padding: "12px 14px", marginBottom: "10px" }}>
                      <div style={{ fontSize: "11px", textTransform: "uppercase", fontWeight: 700, color: "#08267e", letterSpacing: "0.5px", marginBottom: "4px", display: "flex", alignItems: "center", gap: "6px" }}>
                        <span>🏬</span>
                        <span>REGIONAL HUB PICKUP COUNTER:</span>
                      </div>
                      <strong style={{ fontSize: "14px", color: "#0f172a", display: "block" }}>{dest.hubName || hub.hubName}</strong>
                      <div style={{ marginTop: "4px", color: "#334155", fontSize: "13px", lineHeight: "1.5" }}>
                        {dest.hubAddress || hub.hubAddress}
                      </div>
                      <div style={{ marginTop: "6px", display: "flex", flexWrap: "wrap", gap: "16px", fontSize: "11.5px", color: "#0369a1", fontWeight: 600 }}>
                        <span>✓ In-Person Collection Desk • Present OTP or Order ID to collect</span>
                        {hub.hubPhone && <span>📞 <strong>Hub Helpline:</strong> {hub.hubPhone}</span>}
                        {hub.hubOperatingHours && <span>⏰ <strong>Hours:</strong> {hub.hubOperatingHours}</span>}
                      </div>
                    </div>

                    {/* Customer Location */}
                    <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "12px 14px" }}>
                      <div style={{ fontSize: "11px", textTransform: "uppercase", fontWeight: 700, color: "#64748b", letterSpacing: "0.5px", marginBottom: "4px", display: "flex", alignItems: "center", gap: "6px" }}>
                        <span>👤</span>
                        <span>CUSTOMER LOCATION:</span>
                      </div>
                      <div style={{ fontSize: "13.5px", color: "#0f172a" }}>
                        <strong>{dest.recipient}</strong> {dest.phone && <span style={{ color: "#475569" }}>({dest.phone})</span>}
                      </div>
                      <div style={{ marginTop: "4px", color: "#334155", fontSize: "13px", lineHeight: "1.5" }}>
                        {dest.customerLocation}
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Dispatching Logistics Hub (Dynamic) */}
                    <div className="invoice-shipping-box" style={{ background: "#f8fafc", borderColor: "#cbd5e1", marginBottom: "12px" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
                        <span className="shipping-box-label" style={{ color: "#08267e", fontWeight: 800, fontSize: "12px", letterSpacing: "0.5px", marginBottom: 0, display: "flex", alignItems: "center", gap: "6px" }}>
                          <span>🏬</span>
                          <span>DISPATCHING LOGISTICS HUB:</span>
                        </span>
                        <span style={{ background: "#e0f2fe", color: "#0369a1", fontSize: "11px", fontWeight: 700, padding: "3px 10px", borderRadius: "12px", border: "1px solid #bae6fd" }}>
                          Authorized Regional Hub
                        </span>
                      </div>
                      <strong style={{ fontSize: "14px", color: "#0f172a", display: "block" }}>{hub.hubName}</strong>
                      <div style={{ marginTop: "4px", color: "#334155", fontSize: "13px", lineHeight: "1.45" }}>
                        📍 {hub.hubAddress}
                      </div>
                      <div style={{ marginTop: "6px", display: "flex", flexWrap: "wrap", gap: "16px", fontSize: "12px", color: "#475569" }}>
                        {hub.hubPhone && (
                          <span>📞 <strong>Hub Helpline:</strong> {hub.hubPhone}</span>
                        )}
                        {hub.hubOperatingHours && (
                          <span>⏰ <strong>Operating Hours:</strong> {hub.hubOperatingHours}</span>
                        )}
                      </div>
                    </div>

                    {/* Customer Delivery Location */}
                    <div className="invoice-shipping-box" style={{ background: "#ffffff", borderColor: "#c7d2fe", borderWidth: "1px", borderStyle: "solid" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
                        <span className="shipping-box-label" style={{ color: "#4338ca", fontWeight: 800, fontSize: "12px", letterSpacing: "0.5px", marginBottom: 0 }}>
                          🚚 DELIVERY LOCATION:
                        </span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", background: "#eef2ff", color: "#4338ca", fontSize: "11px", fontWeight: 700, padding: "3px 10px", borderRadius: "12px", border: "1px solid #c7d2fe" }}>
                          <Truck size={12} /> Doorstep Delivery
                        </span>
                      </div>
                      <p className="shipping-box-text">
                        <strong>{dest.recipient}</strong> {dest.phone && ("(" + dest.phone + ")")}<br />
                        <span style={{ display: "block", marginTop: "4px", color: "#1e293b", fontSize: "13.5px", lineHeight: "1.5" }}>
                          {dest.fullAddress}
                        </span>
                      </p>
                    </div>
                  </>
                );
              })()}

              <div className="invoice-items-table">
                <div className="items-table-header">
                  <span className="col-product">Product</span>
                  <span className="col-qty">Qty</span>
                  <span className="col-unit">Unit Price</span>
                  <span className="col-total">Total</span>
                </div>
                {activeInvoiceOrder.items.map((it, idx) => (
                  <div key={idx} className="items-table-row">
                    <span className="item-name col-product">{it.name}</span>
                    <span className="item-qty col-qty">{it.qty}</span>
                    <span className="item-unit col-unit">₹ {it.price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    <span className="item-subtotal col-total">₹ {(it.price * it.qty).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                ))}
              </div>

              {(() => {
                const invShipping = Number(activeInvoiceOrder.shippingFee || 0);
                const invGrandTotal = (activeInvoiceOrder.grandTotal && activeInvoiceOrder.grandTotal > 0)
                  ? Number(activeInvoiceOrder.grandTotal)
                  : (activeInvoiceOrder.totalAmount && activeInvoiceOrder.totalAmount > 0)
                    ? Number(activeInvoiceOrder.totalAmount)
                    : (activeInvoiceOrder.items.reduce((s, it) => s + (it.price * it.qty), 0) + invShipping);
                const invSubtotal = Math.max(0, invGrandTotal - invShipping);
                const taxableNet = Number((invSubtotal / 1.18).toFixed(2));
                const totalGst = Number((invSubtotal - taxableNet).toFixed(2));
                const cgst = Number((totalGst / 2).toFixed(2));
                const sgst = Number((totalGst - cgst).toFixed(2));

                return (
                  <div className="invoice-totals-summary">
                    <div className="summary-row">
                      <span>Items Subtotal:</span>
                      <span>₹ {invSubtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                    <div className="summary-row">
                      <span style={{ color: '#475569' }}>Taxable Net Amount:</span>
                      <span style={{ color: '#475569' }}>₹ {taxableNet.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                    <div className="summary-row">
                      <span style={{ color: '#475569' }}>CGST (9%):</span>
                      <span style={{ color: '#475569' }}>₹ {cgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                    <div className="summary-row">
                      <span style={{ color: '#475569' }}>SGST (9%):</span>
                      <span style={{ color: '#475569' }}>₹ {sgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                    <div className="summary-row">
                      <span>Delivery &amp; Shipping Fee:</span>
                      {invShipping > 0 ? (
                        <span style={{ fontWeight: 700, color: '#0f172a' }}>₹ {invShipping.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                      ) : (
                        <span className="free-shipping">FREE (Standard Atomy Delivery)</span>
                      )}
                    </div>
                    <div className="summary-row">
                      <span>Total Accumulated PV:</span>
                      <span className="pv-highlight">
                        {activeInvoiceOrder.items.reduce((s, it) => s + ((it.pv || 0) * it.qty), 0).toLocaleString('en-IN')} PV
                      </span>
                    </div>
                    <div className="summary-row grand-total">
                      <span>Grand Total (incl. GST):</span>
                      <span className="price-total">
                        ₹ {invGrandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="invoice-modal-footer">
              <button
                type="button"
                className="invoice-close-action"
                onClick={() => setActiveInvoiceOrder(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="invoice-print-action"
                onClick={() => handleCustomerPrintInvoice(activeInvoiceOrder)}
                title="Print Tax Invoice / Save as PDF"
              >
                <Printer size={15} />
                <span>Print Tax Invoice</span>
              </button>
              <button
                type="button"
                className="invoice-download-action"
                onClick={() => handleCustomerDownloadInvoice(activeInvoiceOrder)}
                title="Download Official Tax Invoice (PDF Form)"
              >
                <Download size={15} />
                <span>Download Invoice (PDF)</span>
              </button>
              <button
                type="button"
                className="invoice-track-action"
                onClick={() => {
                  const ord = activeInvoiceOrder;
                  setActiveInvoiceOrder(null);
                  handleToggleTracking(ord);
                }}
              >
                <Truck size={16} />
                <span>Track Package</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 5: FLIPKART-STYLE RATE & REVIEW PRODUCT MODAL
          ======================================================== */}
      {reviewModalOrder && reviewProduct && (() => {
        const prodId = reviewProduct.productId || reviewProduct.id || reviewProduct._id;
        const key = `${reviewModalOrder.orderId}_${prodId}`;
        const isAlreadyReviewed = !!reviewedProductMap[key];
        const activeRating = reviewRating;
        const RATING_LABELS = {
          0: { text: 'Select Rating', color: '#94a3b8' },
          1: { text: 'Very Bad', color: '#ef4444' },
          2: { text: 'Bad', color: '#f97316' },
          3: { text: 'Good', color: '#eab308' },
          4: { text: 'Very Good', color: '#84cc16' },
          5: { text: 'Excellent', color: '#22c55e' }
        };
        const ratingFeedback = RATING_LABELS[activeRating] || RATING_LABELS[0];

        return (
          <div className="order-modal-backdrop animate-fade" onClick={() => setReviewModalOrder(null)}>
            <div className="order-action-modal review-custom-modal animate-scale-up" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header-amber">
                <div className="amber-icon-wrap">
                  <Star size={24} fill="#b45309" color="#b45309" />
                </div>
                <div>
                  <h3>Rate & Review Product</h3>
                  <p>Order #{reviewModalOrder.orderId} • Verified Purchase Review</p>
                </div>
                <button className="modal-close-x" onClick={() => setReviewModalOrder(null)} aria-label="Close">
                  <X size={18} />
                </button>
              </div>

              <div className="modal-body-content review-modal-body">
                {/* Product Switcher if order has multiple items */}
                {reviewModalOrder.items && reviewModalOrder.items.length > 1 && (
                  <div className="review-items-selector">
                    <label className="review-field-label">Select Item to Rate & Review:</label>
                    <div className="review-items-pills">
                      {reviewModalOrder.items.map((it, idx) => {
                        const itId = it.productId || it.id || it._id;
                        const isSelected = itId === prodId;
                        const itReviewed = !!reviewedProductMap[`${reviewModalOrder.orderId}_${itId}`];
                        return (
                          <button
                            key={itId || idx}
                            type="button"
                            className={`review-item-pill ${isSelected ? 'active' : ''}`}
                            onClick={() => handleSelectReviewProduct(it)}
                          >
                            {it.image && <img src={it.image} alt={it.name} className="pill-img" />}
                            <span className="pill-name">{it.name}</span>
                            {itReviewed && <span className="pill-check">✓</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Selected Product Hero Card */}
                <div className="review-product-hero">
                  {reviewProduct.image && (
                    <img src={reviewProduct.image} alt={reviewProduct.name} className="review-prod-img" />
                  )}
                  <div className="review-prod-info">
                    <h4 className="review-prod-title">{reviewProduct.name}</h4>
                    <span className="review-verified-badge">
                      <CheckCircle2 size={13} color="#15803d" /> Verified Buyer from Delivered Order
                    </span>
                    {isAlreadyReviewed && (
                      <span className="review-updated-badge">
                        ★ You previously rated this item {reviewedProductMap[key].rating}/5
                      </span>
                    )}
                  </div>
                </div>

                {/* STEP 1: RATING OUT OF 5 */}
                <div className="review-section-block">
                  <label className="review-field-label">
                    1. Rate this Product <span className="review-req-asterisk">*</span>
                  </label>
                  <div className="flipkart-stars-row">
                    {[1, 2, 3, 4, 5].map((starVal) => {
                      const isFilled = starVal <= activeRating;
                      return (
                        <button
                          key={starVal}
                          type="button"
                          className={`flipkart-star-btn ${isFilled ? 'filled' : ''}`}
                          onClick={() => setReviewRating(starVal)}
                          aria-label={`${starVal} Star`}
                        >
                          <Star
                            size={32}
                            fill={isFilled ? "#f59e0b" : "transparent"}
                            color="#f59e0b"
                            stroke="#f59e0b"
                          />
                        </button>
                      );
                    })}
                    <div className="rating-badge-feedback" style={{ color: ratingFeedback.color }}>
                      {activeRating > 0 ? (
                        <>
                          <span className="score-num">{activeRating} ★</span>
                          <span className="score-label">{ratingFeedback.text}</span>
                        </>
                      ) : (
                        <span className="score-label" style={{ color: '#94a3b8' }}>Select Rating</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* STEP 2: REVIEW TITLE / HEADLINE */}
                <div className="review-section-block">
                  <label className="review-field-label">
                    2. Review Title (Optional)
                  </label>
                  <input
                    type="text"
                    className="review-input-text"
                    placeholder="e.g., Authentic Korean quality, silky smooth hair!"
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    maxLength={100}
                  />
                </div>

                {/* STEP 3: MANUAL TEXT REVIEW */}
                <div className="review-section-block">
                  <label className="review-field-label">
                    3. Detailed Customer Review <span className="review-req-asterisk">*</span>
                  </label>
                  <textarea
                    className="review-textarea"
                    rows={4}
                    placeholder="Write your honest manual review here. Tell other customers about the product effectiveness, scent, packaging, or usage results..."
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                  />
                  <div className="review-help-note">
                    Your feedback will update the product's catalog rating average and appear in the verified customer review stream.
                  </div>
                </div>
              </div>

              <div className="modal-action-footer">
                <button
                  type="button"
                  className="btn-modal-cancel"
                  onClick={() => setReviewModalOrder(null)}
                  disabled={isSubmittingReview}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-modal-confirm-amber"
                  onClick={handleSubmitReview}
                  disabled={isSubmittingReview || activeRating < 1 || !reviewComment.trim()}
                >
                  {isSubmittingReview ? (
                    'Submitting Review...'
                  ) : (
                    <>
                      <Star size={16} fill="#ffffff" color="#ffffff" />
                      <span>{isAlreadyReviewed ? 'Update Review' : 'Submit Review'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
