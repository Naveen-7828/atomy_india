import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Package,
  Truck,
  Search,
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  Eye,
  X,
  ChevronRight,
  ExternalLink,
  Calendar,
  Phone,
  Mail,
  IndianRupee,
  ShieldCheck,
  Store,
  Check,
  FileText,
  Printer,
  ArrowLeft,
  Download,
  RotateCcw,
  RefreshCw,
  Building2,
  Map as MapIcon,
  SlidersHorizontal
} from 'lucide-react';
import DeliveryStatusStepper from '../Orders/DeliveryStatusStepper';
import CustomDropdown from '../common/CustomDropdown';
import {
  sendDelayApologyEmail,
  triggerAllDelayedEmails
} from '../../services/api';
import { updateDistributorPaymentStatus } from '../../services/distributorService';
import { INITIAL_ADMIN_PRODUCTS } from '../../data/defaultAdminProducts';
import { formatDateIST, formatTimeIST, parseDateSafe } from '../../utils/dateUtils';
import '../Admin/AdminDashboard.css';
import './DistributorOrdersPage.css';

// Helper to reliably extract complete destination address across all order formats
export const resolveOrderDestination = (order) => {
  if (!order) return { recipient: 'Customer', phone: '', street: '', city: '', state: '', pincode: '', fullAddress: 'Registered Delivery Destination' };

  const recipient = order.customerName || order.recipient || order.shippingAddress?.recipient || order.address?.recipient || 'Customer';
  const phone = order.customerPhone || order.phone || order.shippingAddress?.phone || order.address?.phone || '';

  let street = '';
  if (typeof order.shippingAddress === 'string' && order.shippingAddress.trim()) {
    street = order.shippingAddress.trim();
  } else if (order.shippingAddress && typeof order.shippingAddress === 'object') {
    street = order.shippingAddress.address || order.shippingAddress.fullAddress || order.shippingAddress.street || '';
  } else if (typeof order.address === 'string' && order.address.trim()) {
    street = order.address.trim();
  } else if (order.address && typeof order.address === 'object') {
    street = order.address.address || order.address.fullAddress || order.address.street || '';
  }

  const city = order.city || order.shippingAddress?.city || order.address?.city || '';
  const state = order.state || order.shippingAddress?.state || order.address?.state || '';
  const pincode = order.pincode || order.shippingAddress?.pincode || order.address?.pincode || '';

  const parts = [];
  if (street) parts.push(street);
  if (city && !street.toLowerCase().includes(city.toLowerCase())) parts.push(city);
  if (state && !street.toLowerCase().includes(state.toLowerCase())) parts.push(state);
  if (pincode && !street.includes(pincode)) parts.push(`PIN: ${pincode}`);

  const fullAddress = parts.length > 0 ? parts.join(', ') : [city, state, pincode ? `PIN: ${pincode}` : ''].filter(Boolean).join(', ') || 'Registered Delivery Destination';

  return { recipient, phone, street, city, state, pincode, fullAddress };
};

export default function DistributorOrdersPage({
  orders = [],
  distributor,
  onUpdateTracking,
  onUpdateOrderStatus,
  onOpenTrackingModal,
  onRefreshOrders,
  showToast,
  isLoading,
  initialSelectedOrderId = null,
  onClearInitialOrderId,
  isLeaveLocked = false,
  substituteName = 'Temporary Substitute',
  onResumeDuty
}) {
  const [orderStatusFilter, setOrderStatusFilter] = useState('ALL');
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [timeFilterMode, setTimeFilterMode] = useState('ALL'); // 'ALL' | 'TODAY' | 'WEEK' | 'MONTH' | 'CUSTOM'
  const [customFromDateTime, setCustomFromDateTime] = useState('');
  const [customToDateTime, setCustomToDateTime] = useState('');
  const [showTimeFilterPanel, setShowTimeFilterPanel] = useState(false);
  const [localSentApologyIds, setLocalSentApologyIds] = useState(new Set());

  const isOrderApologyDispatched = (order) => {
    if (!order) return false;
    const key = String(order.orderId || order.id || '');
    return Boolean(order.delayEmailSent || (key && localSentApologyIds.has(key)));
  };
  const [showOrderAreaMap, setShowOrderAreaMap] = useState(false);
  const [selectedOrderDetail, setSelectedOrderDetail] = useState(() => {
    if (initialSelectedOrderId) {
      return orders.find(o => String(o.orderId || o.id) === String(initialSelectedOrderId)) || null;
    }
    return null;
  });

  useEffect(() => {
    if (initialSelectedOrderId) {
      const match = orders.find(o => String(o.orderId || o.id) === String(initialSelectedOrderId));
      if (match) setSelectedOrderDetail(match);
    }
  }, [initialSelectedOrderId]);

  // Keep inspected order detail live and reactive when orders state changes
  useEffect(() => {
    if (selectedOrderDetail) {
      const fresh = orders.find(o => (o.orderId === selectedOrderDetail.orderId || o.id === selectedOrderDetail.id));
      if (fresh) {
        setSelectedOrderDetail(prev => ({ ...prev, ...fresh }));
      }
    }
  }, [orders]);

  // Mobile / Browser back button navigation for Order Inspection
  const isPopNavigatingRef = useRef(false);

  useEffect(() => {
    if (isPopNavigatingRef.current) {
      isPopNavigatingRef.current = false;
      return;
    }
    if (selectedOrderDetail) {
      try {
        window.history.pushState({ tab: 'orders', subView: 'distributor-order-inspect' }, '', window.location.href);
      } catch { }
    }
  }, [Boolean(selectedOrderDetail)]);

  useEffect(() => {
    const handlePopState = (e) => {
      if (selectedOrderDetail) {
        isPopNavigatingRef.current = true;
        setSelectedOrderDetail(null);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [selectedOrderDetail]);

  const handleCloseInspection = () => {
    setSelectedOrderDetail(null);
    if (onClearInitialOrderId) onClearInitialOrderId();
    try {
      if (window.history.state?.subView === 'distributor-order-inspect') {
        window.history.replaceState({ tab: 'orders', subView: null }, '', window.location.href);
      }
    } catch { }
  };

  const assignedPins = distributor?.assignedPincodes || [distributor?.primaryPincode].filter(Boolean);

  const validPins = useMemo(() => {
    const set = new Set();
    assignedPins.forEach(p => {
      if (p) set.add(String(p).trim());
    });
    if (distributor?.primaryPincode) {
      set.add(String(distributor.primaryPincode).trim());
    }
    if (set.size === 0) set.add('635002');
    return set;
  }, [assignedPins, distributor]);

  // Strict territory filtering for assigned PIN codes
  const territoryOrders = useMemo(() => {
    return orders.filter(o => {
      const p = String(o.pincode || o.shippingAddress?.pincode || '').trim();
      return p ? validPins.has(p) : false;
    });
  }, [orders, validPins]);

  // Remote terrain detection helper
  const isRemoteTerrain = (order) => {
    if (!order) return false;
    const text = `${order.shippingAddress || ''} ${order.city || ''} ${order.state || ''} ${order.pincode || ''}`.toLowerCase();
    return /forest|mountain|hills?|ghat|ooty|nilgiris|kodaikanal|yercaud|munnar|wayanad|valparai|coonoor|shimla|manali|kullu|leh|ladakh|jammu|kashmir|uttarkashi|chamoli|nainital|mussoorie|arunachal|sikkim|meghalaya|nagaland|mizoram|manipur/i.test(text);
  };

  // Extract immutable order creation date
  const getOrderBaseDate = (order) => {
    if (!order) return new Date();
    const raw = order.createdAt || order.date || order.orderDate;
    if (raw) {
      const d = parseDateSafe(raw);
      if (!isNaN(d.getTime())) return d;
    }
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

  // Static immutable estimated delivery timeline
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

  // Exact 48-hour SLA delivery logic identical to Super Admin
  const getOrderDeliverySLA = (order) => {
    if (!order) return { isDelayed: false, targetDate: null, targetDateStr: '', delayDays: 0, daysLeft: 0, overdueText: '', statusText: 'On Schedule' };

    const isDelivered = String(order.orderStatus || '').toUpperCase() === 'DELIVERED';
    const isCancelled = String(order.orderStatus || '').toUpperCase() === 'CANCELLED';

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

  // Robust resolver for order items with images, PV, SKU, and unit prices
  const resolveOrderItems = (order) => {
    if (!order) return [];
    const rawItems = (Array.isArray(order.items) && order.items.length > 0)
      ? order.items
      : (Number(order.totalAmount) > 0 ? [{ price: order.totalAmount, qty: 1 }] : []);

    return rawItems.map(it => {
      const rawCode = String(it.productId || it.id || it.code || it.productCode || it.sku || '').trim();
      const rawName = String(it.productName || it.name || it.title || '').trim();
      const rawPrice = Number(it.unitPrice ?? it.price ?? 0);

      const matched =
        (rawCode ? INITIAL_ADMIN_PRODUCTS.find(p => p && String(p.id).toLowerCase() === rawCode.toLowerCase()) : null) ||
        (rawName ? INITIAL_ADMIN_PRODUCTS.find(p => p && p.name && p.name.toLowerCase() === rawName.toLowerCase()) : null) ||
        (rawPrice > 0 ? INITIAL_ADMIN_PRODUCTS.find(p => Number(p.price) === rawPrice) : null);

      const resolvedName = rawName || matched?.name || (rawCode ? `Atomy Product (${rawCode})` : 'Atomy Authentic Product');
      const resolvedCode = rawCode || matched?.id || '-';
      const resolvedQty = Number(it.quantity ?? it.qty ?? it.count ?? 1) || 1;
      const resolvedUnitPrice = rawPrice > 0 ? rawPrice : Number(matched?.price || 0);
      const rawPv = Number(it.pv ?? it.pointValue ?? 0);
      const resolvedPv = rawPv > 0 ? rawPv : Number(matched?.pv || 0);
      const resolvedImage = it.productImage || it.image || it.img || matched?.image || "https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg";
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

  // Official Atomy India Tax Invoice HTML generator
  const generateInvoiceHtml = (order) => {
    if (!order) return '';
    const orderId = order.orderId || order.id || 'N/A';
    const invoiceNo = `INV-${orderId}`;
    const dest = resolveOrderDestination(order);
    const orderDate = new Date(order.createdAt || Date.now()).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
    const totalAmount = Number(order.totalAmount || 0);
    const shippingFee = Number(order.shippingFee || 0);
    const merchandiseSubtotal = Math.max(0, totalAmount - shippingFee);
    const taxableAmount = (merchandiseSubtotal / 1.18).toFixed(2);
    const gstAmount = (merchandiseSubtotal - parseFloat(taxableAmount)).toFixed(2);
    const items = resolveOrderItems(order);

    const itemsHtml = items.map((it, idx) => {
      return `
        <tr>
          <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-size: 12px;">${idx + 1}</td>
          <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-size: 12px;">
            <strong>${it.name}</strong><br/>
            <span style="font-size: 10.5px; color: #64748b;">Code: ${it.code}</span>
          </td>
          <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-size: 12px; text-align: center;">${it.quantity}</td>
          <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-size: 12px; text-align: right;">₹ ${Number(it.unitPrice).toFixed(2)}</td>
          <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-size: 12px; text-align: right;">₹ ${Number(it.subtotal).toFixed(2)}</td>
        </tr>
      `;
    }).join('');

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Tax Invoice - ${invoiceNo}</title>
        <style>
          @page { size: A4 portrait; margin: 15mm; }
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #0f172a; margin: 0; padding: 20px; font-size: 13px; line-height: 1.45; }
          .invoice-box { max-width: 800px; margin: auto; border: 1px solid #cbd5e1; padding: 28px; border-radius: 8px; }
          .header-table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
          .header-table td { vertical-align: top; }
          .brand-title { font-size: 24px; font-weight: 800; color: #08267e; letter-spacing: -0.5px; }
          .brand-subtitle { font-size: 11.5px; color: #475569; font-weight: 600; margin-top: 2px; }
          .invoice-title { font-size: 20px; font-weight: 800; color: #0f172a; text-align: right; }
          .invoice-meta { font-size: 12px; color: #475569; text-align: right; margin-top: 4px; }
          .section-divider { border-top: 2px solid #08267e; margin: 18px 0; }
          .grid-2 { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
          .grid-2 td { width: 50%; vertical-align: top; padding: 6px 10px; font-size: 12px; }
          .box-panel { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px 14px; }
          .box-title { font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; margin-bottom: 6px; letter-spacing: 0.5px; }
          .items-table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
          .items-table th { background: #f1f5f9; padding: 10px; text-align: left; font-size: 11.5px; text-transform: uppercase; color: #475569; border-bottom: 2px solid #cbd5e1; }
          .summary-table { width: 45%; margin-left: auto; border-collapse: collapse; margin-bottom: 24px; }
          .summary-table td { padding: 6px 10px; font-size: 12px; }
          .summary-table tr.total-row td { font-size: 15px; font-weight: 800; color: #08267e; border-top: 2px solid #cbd5e1; border-bottom: 2px solid #cbd5e1; }
          .footer-note { font-size: 11px; color: #64748b; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 14px; margin-top: 24px; }
        </style>
      </head>
      <body>
        <div class="invoice-box">
          <table class="header-table">
            <tr>
              <td>
                <div class="brand-title">ATOMY INDIA</div>
                <div class="brand-subtitle">Atomy Enterprise India Private Limited • Regional Logistics Hub</div>
                <div style="font-size: 11px; color: #64748b; margin-top: 4px;">
                  Hub Distributor: <strong>${distributor?.distributorName || 'Regional Hub'}</strong> (${distributor?.primaryPincode || 'PIN 635002'})<br/>
                  GSTIN: <strong>33AAACA0101A1Z5</strong> | PAN: AAACA0101A
                </div>
              </td>
              <td>
                <div class="invoice-title">TAX INVOICE</div>
                <div class="invoice-meta">
                  Invoice No: <strong>${invoiceNo}</strong><br/>
                  Date: <strong>${orderDate}</strong><br/>
                  Order Ref: <strong>${orderId}</strong>
                </div>
              </td>
            </tr>
          </table>

          <div class="section-divider"></div>

          <table class="grid-2">
            <tr>
              <td>
                <div class="box-panel">
                  <div class="box-title">Billed &amp; Dispatched By</div>
                  <strong>Atomy India Regional Hub Logistics</strong><br/>
                  ${distributor?.distributorName || 'Regional Hub'}<br/>
                  ${[distributor?.address || distributor?.hubAddress, distributor?.city, distributor?.state].filter(Boolean).join(', ')}<br/>
                  Territory PIN: ${distributor?.primaryPincode || '635002'}<br/>
                  Phone: ${distributor?.contactPhone || distributor?.phone || '+91 98765 43210'}
                </div>
              </td>
              <td>
                <div class="box-panel">
                  <div class="box-title">Customer Shipping Destination</div>
                  <strong>${dest.recipient}</strong><br/>
                  ${dest.street || dest.fullAddress}<br/>
                  ${dest.city ? `${dest.city}, ` : ''}${dest.state || ''} ${dest.pincode ? `PIN: ${dest.pincode}` : ''}<br/>
                  Phone: ${dest.phone || 'N/A'}<br/>
                  Email: ${order.customerEmail || 'N/A'}
                </div>
              </td>
            </tr>
          </table>

          <table class="items-table">
            <thead>
              <tr>
                <th style="width: 35px;">#</th>
                <th>Item Description</th>
                <th style="text-align: center; width: 60px;">Qty</th>
                <th style="text-align: right; width: 110px;">Unit Rate (₹)</th>
                <th style="text-align: right; width: 120px;">Amount (₹)</th>
              </tr>
            </thead>
            <tbody>
              ${itemsHtml}
            </tbody>
          </table>

          <table class="summary-table">
            <tr>
              <td style="color: #64748b;">Taxable Subtotal:</td>
              <td style="text-align: right; font-weight: 600;">₹ ${taxableAmount}</td>
            </tr>
            <tr>
              <td style="color: #64748b;">CGST (9%):</td>
              <td style="text-align: right;">₹ ${(parseFloat(gstAmount) / 2).toFixed(2)}</td>
            </tr>
            <tr>
              <td style="color: #64748b;">SGST (9%):</td>
              <td style="text-align: right;">₹ ${(parseFloat(gstAmount) / 2).toFixed(2)}</td>
            </tr>
            <tr>
              <td style="color: #64748b;">Shipping / Delivery:</td>
              <td style="text-align: right; color: ${shippingFee > 0 ? '#0f172a' : '#16a34a'};">
                ${shippingFee > 0 ? `₹ ${shippingFee.toFixed(2)}` : 'FREE'}
              </td>
            </tr>
            <tr class="total-row">
              <td>Total Payable:</td>
              <td style="text-align: right;">₹ ${totalAmount.toFixed(2)}</td>
            </tr>
          </table>

          <div class="box-panel" style="margin-top: 14px; font-size: 11.5px; line-height: 1.5;">
            <strong>Payment Mode:</strong> ${order.paymentMethod ? order.paymentMethod.replace(/_/g, ' ') : 'ONLINE UPI'} • Status: <strong style="color: #16a34a;">PAID (CONFIRMED)</strong><br/>
            <strong>Logistics Partner:</strong> ${order.courier || order.tracking?.courierPartner || 'Blue Dart Express'} • AWB: <strong>${order.tracking?.trackingNumber || 'ATMY-' + orderId}</strong>
          </div>

          <div class="footer-note">
            This is a computer-generated official tax invoice authorized under Atomy Enterprise India Pvt. Ltd.<br/>
            Regional Hub Dispatch Certification • For inquiries: support@atomyindia.com | 1800-123-ATOMY
          </div>
        </div>
      </body>
      </html>
    `;
  };

  const handleDownloadInvoice = (order) => {
    try {
      const orderId = order.orderId || order.id || 'order';
      const html = generateInvoiceHtml(order);
      const printWindow = window.open('', '_blank', 'width=850,height=900');
      if (!printWindow) {
        alert('Please allow popups to download / print the invoice.');
        return;
      }
      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
      }, 500);
    } catch (e) {
      console.error('Failed to trigger invoice download:', e);
    }
  };

  const handlePrintInvoice = (order) => {
    handleDownloadInvoice(order);
  };

  // Delayed orders within territory
  const delayedOrders = territoryOrders.filter(o => getOrderDeliverySLA(o).isDelayed);

  // Status Filter options identical to Super Admin
  const statusTabs = [
    { id: 'ALL', label: 'All Orders', count: territoryOrders.length },
    { id: 'PLACED', label: 'New Orders', count: territoryOrders.filter(o => String(o.orderStatus || 'PLACED').toUpperCase() === 'PLACED').length },
    { id: 'PROCESSING', label: 'Processing', count: territoryOrders.filter(o => String(o.orderStatus || '').toUpperCase() === 'PROCESSING').length },
    {
      id: 'SHIPPED', label: 'Shipped & Out for Delivery', count: territoryOrders.filter(o => {
        const st = String(o.orderStatus || '').toUpperCase();
        return st === 'SHIPPED' || st === 'OUT_FOR_DELIVERY';
      }).length
    },
    { id: 'DELIVERED', label: 'Delivered', count: territoryOrders.filter(o => String(o.orderStatus || '').toUpperCase() === 'DELIVERED').length },
    { id: 'CANCELLED', label: 'Cancelled', count: territoryOrders.filter(o => String(o.orderStatus || '').toUpperCase() === 'CANCELLED').length },
    { id: 'DELAYED', label: '⚠️ Delayed Deliveries', count: delayedOrders.length, isDelayedTab: true }
  ];

  const filteredOrders = territoryOrders.filter((o) => {
    const st = String(o.orderStatus || 'PLACED').toUpperCase();
    const sla = getOrderDeliverySLA(o);

    if (orderStatusFilter === 'DELAYED') {
      if (!sla.isDelayed) return false;
    } else if (orderStatusFilter === 'SHIPPED') {
      if (st !== 'SHIPPED' && st !== 'OUT_FOR_DELIVERY') return false;
    } else if (orderStatusFilter !== 'ALL' && st !== orderStatusFilter) {
      return false;
    }

    if (timeFilterMode !== 'ALL') {
      const rawDate = o.createdAt || o.orderDate || o.date;
      let orderTs = rawDate ? new Date(rawDate).getTime() : NaN;
      if (Number.isNaN(orderTs) && o.orderId && /^ORD-(\d{4})(\d{2})(\d{2})/i.test(o.orderId)) {
        const m = o.orderId.match(/^ORD-(\d{4})(\d{2})(\d{2})/i);
        if (m) orderTs = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0).getTime();
      }
      if (!Number.isNaN(orderTs)) {
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        if (timeFilterMode === 'TODAY' && orderTs < startOfToday) return false;
        if (timeFilterMode === 'WEEK' && orderTs < now.getTime() - 7 * 24 * 60 * 60 * 1000) return false;
        if (timeFilterMode === 'MONTH' && orderTs < now.getTime() - 30 * 24 * 60 * 60 * 1000) return false;
        if (timeFilterMode === 'CUSTOM') {
          if (customFromDateTime) {
            const fromTs = new Date(customFromDateTime).getTime();
            if (!Number.isNaN(fromTs) && orderTs < fromTs) return false;
          }
          if (customToDateTime) {
            const toTs = new Date(customToDateTime).getTime();
            if (!Number.isNaN(toTs) && orderTs > toTs) return false;
          }
        }
      }
    }

    if (orderSearchQuery.trim()) {
      const q = orderSearchQuery.toLowerCase().trim();
      const matchId = String(o.orderId || o.id || '').toLowerCase().includes(q);
      const matchCust = String(o.customerName || '').toLowerCase().includes(q);
      const matchPhone = String(o.customerPhone || '').toLowerCase().includes(q);
      const matchPin = String(o.pincode || '').toLowerCase().includes(q);
      const matchCity = String(o.city || '').toLowerCase().includes(q);
      if (!matchId && !matchCust && !matchPhone && !matchPin && !matchCity) return false;
    }

    return true;
  });

  const filteredSaleTotal = filteredOrders.reduce((sum, o) => {
    const st = String(o.orderStatus || '').toUpperCase();
    return st === 'CANCELLED' ? sum : sum + (Number(o.totalAmount) || 0);
  }, 0);

  const handleStatusChange = async (orderId, newStatus) => {
    if (isLeaveLocked) {
      if (showToast) showToast(`Action Locked: You are on leave. Physical fulfillment is delegated to ${substituteName}.`);
      return;
    }
    try {
      if (onUpdateOrderStatus) {
        await onUpdateOrderStatus(orderId, newStatus);
      } else if (onUpdateTracking) {
        await onUpdateTracking(orderId, {
          orderStatus: newStatus,
          currentStatus: newStatus,
          statusNote: `Status updated to ${newStatus} by Regional Hub (${distributor?.distributorId || 'DIST-HUB'})`
        });
      }
      if (selectedOrderDetail && (selectedOrderDetail.orderId === orderId || selectedOrderDetail.id === orderId)) {
        setSelectedOrderDetail(prev => ({
          ...prev,
          orderStatus: newStatus,
          status: newStatus,
          tracking: {
            ...(prev?.tracking || {}),
            currentStatus: newStatus,
            orderStatus: newStatus
          }
        }));
      }
      if (showToast) showToast(`Order ${orderId} status updated to ${newStatus}`);
    } catch (e) {
      console.error('Failed to change status:', e);
      if (showToast) showToast(`Failed to update status: ${e.message}`);
    }
  };

  const handleSendDelayApologyEmail = async (orderId, customerEmail) => {
    if (isLeaveLocked) {
      if (showToast) showToast(`Action Locked: You are on leave. Physical fulfillment is delegated to ${substituteName}.`);
      return;
    }
    try {
      if (showToast) showToast(`Sending delay apology email to ${customerEmail || 'customer'}...`);
      await sendDelayApologyEmail(orderId);
      if (showToast) showToast(`✓ Apology email successfully sent to ${customerEmail || 'customer'}!`);
      const key = String(orderId);
      setLocalSentApologyIds(prev => new Set(prev).add(key));
      const targetOrder = orders.find(o => String(o.orderId || o.id) === key);
      if (targetOrder) {
        targetOrder.delayEmailSent = true;
        targetOrder.delayEmailSentAt = new Date().toISOString();
      }
      if (selectedOrderDetail && String(selectedOrderDetail.orderId || selectedOrderDetail.id) === key) {
        setSelectedOrderDetail(prev => prev ? ({ ...prev, delayEmailSent: true, delayEmailSentAt: new Date().toISOString() }) : null);
      }
      if (onRefreshOrders) onRefreshOrders();
    } catch (err) {
      if (showToast) showToast(`Failed to send apology email: ${err.message}`);
    }
  };

  const handleTriggerAllDelayEmails = async () => {
    if (isLeaveLocked) {
      if (showToast) showToast(`Action Locked: You are on leave. Physical fulfillment is delegated to ${substituteName}.`);
      return;
    }
    try {
      if (showToast) showToast('Scanning delayed territory orders and dispatching apology emails...');
      const res = await triggerAllDelayedEmails();
      if (showToast) showToast(`✓ ${res.emailsSent || 0} apology email(s) dispatched to delayed customers!`);
      const allDelayedKeys = filteredOrders.filter(o => getOrderDeliverySLA(o).isDelayed).map(o => String(o.orderId || o.id));
      setLocalSentApologyIds(prev => {
        const next = new Set(prev);
        allDelayedKeys.forEach(k => next.add(k));
        return next;
      });
      orders.forEach(o => {
        if (getOrderDeliverySLA(o).isDelayed) {
          o.delayEmailSent = true;
          o.delayEmailSentAt = new Date().toISOString();
        }
      });
      if (onRefreshOrders) onRefreshOrders();
    } catch (err) {
      if (showToast) showToast(`Error: ${err.message}`);
    }
  };

  return (
    <div className="admin-tab-content">
      {/* 1. Content Heading Row with Delayed Badge (Identical to Super Admin) */}
      <div className="content-heading-row with-filter">
        <div>
          <h2 className="content-title">
            Customer Orders &amp; Logistics Fulfillment
            {delayedOrders.length > 0 && (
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
                {delayedOrders.length} Delayed Orders
              </span>
            )}
          </h2>
          <p className="content-subtitle">
            Inspect orders placed by direct consumers in your assigned hub territory ({distributor?.primaryPincode || 'PIN 635002'}), update delivery stages, and dispatch courier tracking.
          </p>
        </div>
      </div>

      {/* Dynamic Primary On-Leave Banner */}
      {isLeaveLocked && (
        <div className="distributor-onleave-banner" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '14px', padding: '14px 20px', background: '#fffbeb', border: '1.5px solid #fde68a', borderRadius: '10px', marginBottom: '20px', color: '#92400e', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#fef3c7', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <AlertTriangle size={20} color="#d97706" />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '13.5px', color: '#92400e' }}>
                Customer Orders — View-Only Mode
              </div>
              <div style={{ fontSize: '12.5px', color: '#78350f', marginTop: '2px' }}>
                Action Locked: You are on leave. Physical fulfillment is delegated to <strong>{substituteName}</strong>.
              </div>
            </div>
          </div>
          {onResumeDuty && (
            <button
              type="button"
              onClick={onResumeDuty}
              style={{ background: '#059669', color: '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '6px', fontWeight: 700, fontSize: '12.5px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <CheckCircle2 size={14} />
              <span>Resume Active Duty</span>
            </button>
          )}
        </div>
      )}

      {/* 2. Orders Status Nav Strip (Identical to Super Admin) */}
      <div className="orders-status-nav-strip">
        {statusTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`order-status-tab ${orderStatusFilter === tab.id ? 'active' : ''} ${tab.isDelayedTab ? 'delayed-tab' : ''}`}
            onClick={() => setOrderStatusFilter(tab.id)}
          >
            <span>{tab.label}</span>
            <span className="tab-count-badge">{tab.count}</span>
          </button>
        ))}
      </div>

      {/* 3. Orders Search & Summary Filter Bar (Identical to Super Admin) */}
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
            <button
              type="button"
              className="clear-search-btn"
              onClick={() => setOrderSearchQuery('')}
            >
              <X size={14} />
            </button>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setShowTimeFilterPanel((v) => !v)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '9px 14px',
              borderRadius: '10px',
              border: timeFilterMode !== 'ALL' ? '1.5px solid #08267e' : '1px solid #cbd5e1',
              background: timeFilterMode !== 'ALL' ? '#eff6ff' : '#ffffff',
              color: '#08267e',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            <SlidersHorizontal size={15} />
            <span>
              {timeFilterMode === 'WEEK'
                ? 'Filter: 1 Week Sale'
                : timeFilterMode === 'MONTH'
                ? 'Filter: 1 Month Sale'
                : timeFilterMode === 'TODAY'
                ? 'Filter: Today'
                : timeFilterMode === 'CUSTOM'
                ? 'Filter: Custom Time'
                : 'Filter'}
            </span>
          </button>
          <div className="orders-summary-pill">
            <span>
              Showing <strong>{filteredOrders.length}</strong> of <strong>{territoryOrders.length}</strong> Orders
              {' • '}Sale: <strong>₹{filteredSaleTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
            </span>
          </div>
        </div>
      </div>

      {showTimeFilterPanel && (
        <div
          style={{
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '12px',
            padding: '14px 16px',
            marginBottom: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            boxShadow: '0 6px 18px rgba(15, 23, 42, 0.06)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {[
                { id: 'ALL', label: 'All Time' },
                { id: 'TODAY', label: 'Today Sale' },
                { id: 'WEEK', label: '1 Week Sale' },
                { id: 'MONTH', label: '1 Month Sale' },
                { id: 'CUSTOM', label: 'Custom Time Range' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTimeFilterMode(opt.id)}
                  style={{
                    padding: '7px 13px',
                    borderRadius: '8px',
                    border: timeFilterMode === opt.id ? '1.5px solid #08267e' : '1px solid #cbd5e1',
                    background: timeFilterMode === opt.id ? '#08267e' : '#f8fafc',
                    color: timeFilterMode === opt.id ? '#ffffff' : '#334155',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setTimeFilterMode('ALL');
                setCustomFromDateTime('');
                setCustomToDateTime('');
              }}
              style={{
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                background: '#ffffff',
                color: '#64748b',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Reset Filter
            </button>
          </div>

          {timeFilterMode === 'CUSTOM' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', paddingTop: '4px' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 700, color: '#334155' }}>
                From (Date &amp; Time)
                <input
                  type="datetime-local"
                  value={customFromDateTime}
                  onChange={(e) => setCustomFromDateTime(e.target.value)}
                  style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 700, color: '#334155' }}>
                To (Date &amp; Time)
                <input
                  type="datetime-local"
                  value={customToDateTime}
                  onChange={(e) => setCustomToDateTime(e.target.value)}
                  style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                />
              </label>
            </div>
          )}
        </div>
      )}

      {/* 4. Delayed Orders Control & Batch Apology Notification Bar (Identical to Super Admin) */}
      {orderStatusFilter === 'DELAYED' && (
        <div className="delayed-orders-management-bar">
          <div className="delayed-mgmt-left">
            <AlertTriangle size={20} color="#dc2626" style={{ marginTop: '2px', flexShrink: 0 }} />
            <div>
              <strong>Delayed Orders Delivery Window SLA Control ({delayedOrders.length} Delayed Orders)</strong>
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

      {/* 5. Orders Data Table (Exact Super Admin columns, styling, and action pills) */}
      <div className="atomy-table-responsive orders-table-wrapper">
        <table className="atomy-data-table orders-data-table">
          <thead>
            <tr>
              <th style={{ width: '175px', minWidth: '175px' }}>Order ID &amp; Date</th>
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
              filteredOrders.map((o) => {
                const sla = getOrderDeliverySLA(o);
                const orderDate = new Date(o.createdAt || Date.now());
                const currentStatus = String(o.orderStatus || 'PLACED').toUpperCase();
                const isPickup = Boolean(
                  o.fulfillmentType === 'STORE_PICKUP' ||
                  o.shippingMethod === 'STORE_PICKUP' ||
                  o.isPickup === true ||
                  (o.pickupStatus && o.pickupStatus !== 'NONE') ||
                  (typeof o.shippingAddress === 'string' && o.shippingAddress.toLowerCase().includes('direct store pickup')) ||
                  (o.hubName && !o.courier)
                );
                const dest = resolveOrderDestination(o);
                const resolvedItems = resolveOrderItems(o);
                const totalAmt = Number(o.totalAmount || 0);
                const hubCommission = Number(o.distributorCommission || (totalAmt * 0.075));

                return (
                  <tr key={o.orderId || o.id}>
                    <td>
                      <div className="order-id-badge">
                        <span className="order-id-text">{o.orderId || o.id}</span>
                      </div>
                      <div style={{ marginTop: '4px' }}>
                        {isPickup ? (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            background: '#dcfce7',
                            color: '#15803d',
                            border: '1px solid #86efac',
                            borderRadius: '4px',
                            padding: '2px 6px',
                            fontSize: '10px',
                            fontWeight: 800,
                            letterSpacing: '0.3px'
                          }}>
                            <Building2 size={11} /> DIRECT HUB PICKUP
                          </span>
                        ) : (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            background: '#f1f5f9',
                            color: '#475569',
                            border: '1px solid #e2e8f0',
                            borderRadius: '4px',
                            padding: '2px 6px',
                            fontSize: '10px',
                            fontWeight: 600
                          }}>
                            <Truck size={11} /> HOME DELIVERY
                          </span>
                        )}
                      </div>
                      <div className="order-date-text">
                        {formatDateIST(o.createdAt || o.date || o.orderDate)}
                        <span className="order-time-text">
                          {formatTimeIST(o.createdAt || o.date || o.orderDate)}
                        </span>
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px', fontWeight: 600 }}>
                        Deadline: <strong style={{ color: sla.isDelayed ? '#dc2626' : '#08267e' }}>{sla.targetDateStr}</strong>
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
                    </td>

                    <td>
                      <div className="cell-primary-text">{o.customerName || 'Customer'}</div>
                      <div className="cell-secondary-text">{o.customerPhone || 'N/A'}</div>
                      <div className="cell-secondary-text">{o.customerEmail || ''}</div>
                    </td>

                    <td className="cell-address">
                      {isPickup ? (
                        <>
                          <div style={{ color: '#15803d', fontWeight: 700, fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Building2 size={13} color="#15803d" />
                            <span>Customer Pickup at Hub Counter</span>
                          </div>
                          <div className="address-line-sub" style={{ color: '#475569', fontSize: '11.5px', marginTop: '2px' }}>
                            Hub: {o.hubName || distributor?.hubAddress || 'Designated Regional Hub Counter'}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="address-line-primary" title={dest.fullAddress}>
                            {dest.street || dest.fullAddress}
                          </div>
                          <div className="address-line-sub">
                            {dest.city}, {dest.state} <span className="pincode-pill">{dest.pincode}</span>
                          </div>
                        </>
                      )}
                      <div style={{
                        fontSize: '11px',
                        color: sla.isDelayed ? '#dc2626' : '#08267e',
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
                      {sla.isDelayed && (
                        <div style={{
                          fontSize: '11px',
                          color: isOrderApologyDispatched(o) ? '#16a34a' : '#ea580c',
                          fontWeight: 600,
                          marginTop: '3px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '3px'
                        }}>
                          {isOrderApologyDispatched(o) ? <CheckCircle2 size={11} color="#16a34a" /> : <Mail size={11} color="#ea580c" />}
                          <span>{isOrderApologyDispatched(o) ? 'Apology email dispatched' : 'Apology email pending'}</span>
                        </div>
                      )}
                    </td>

                    <td style={{ textAlign: 'center' }}>
                      <span className="items-count-badge">
                        {resolvedItems.length} item{resolvedItems.length !== 1 ? 's' : ''}
                      </span>
                    </td>

                    <td style={{ textAlign: 'right' }} className="cell-price-col">
                      <span className="order-total-amount">
                        ₹ {totalAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </span>
                      <div style={{ fontSize: '11px', color: '#16a34a', fontWeight: 600, marginTop: '2px' }}>
                        +₹ {hubCommission.toFixed(2)} Hub Margin
                      </div>
                    </td>

                    <td style={{ textAlign: 'center' }}>
                      {(() => {
                        const isCodRow = String(o.paymentMethod || '').toUpperCase() === 'CASH_ON_DELIVERY';
                        const rowStatusUpper = String(o.orderStatus || '').toUpperCase();
                        const rowDelivered = rowStatusUpper === 'DELIVERED' || String(o.pickupStatus || '').toUpperCase() === 'COLLECTED';
                        const rowCancelled = rowStatusUpper === 'CANCELLED';
                        const rowPayStatus = (isCodRow && !rowDelivered && !rowCancelled)
                          ? 'PENDING'
                          : String(o.paymentStatus || (isCodRow ? 'PENDING' : 'PAID')).toUpperCase();
                        return (
                          <span className={`payment-pill ${rowPayStatus.toLowerCase()}`}>
                            {o.paymentMethod ? o.paymentMethod.replace(/_/g, ' ') : 'ONLINE UPI'} ({rowPayStatus})
                          </span>
                        );
                      })()}
                    </td>

                    <td style={{ textAlign: 'center' }}>
                      {(() => {
                        let badgeBg = '#f1f5f9';
                        let badgeBorder = '#cbd5e1';
                        let badgeColor = '#334155';
                        let badgeLabel = currentStatus;
                        let badgeSub = isPickup ? 'Direct Hub Pickup' : 'Courier Dispatch';
                        let badgeIcon = <Package size={12} />;

                        if (isPickup) {
                          if (currentStatus === 'DELIVERED' || o.pickupStatus === 'COLLECTED') {
                            badgeBg = '#dcfce7';
                            badgeBorder = '#86efac';
                            badgeColor = '#15803d';
                            badgeLabel = 'DELIVERED / COLLECTED';
                            badgeSub = 'Handed Over at Counter';
                            badgeIcon = <CheckCircle2 size={12} color="#15803d" />;
                          } else if (currentStatus === 'READY_FOR_PICKUP' || o.pickupStatus === 'READY_FOR_PICKUP') {
                            badgeBg = '#fef3c7';
                            badgeBorder = '#fde68a';
                            badgeColor = '#92400e';
                            badgeLabel = 'READY TO PICK UP';
                            badgeSub = 'Available at Counter';
                            badgeIcon = <Store size={12} color="#b45309" />;
                          } else if (currentStatus === 'PROCESSING') {
                            badgeBg = '#eef2ff';
                            badgeBorder = '#c7d2fe';
                            badgeColor = '#08267e';
                            badgeLabel = 'PREPARING';
                            badgeSub = 'Hub Staff Packing';
                            badgeIcon = <Clock size={12} color="#08267e" />;
                          } else if (currentStatus === 'PLACED') {
                            badgeBg = '#f0fdf4';
                            badgeBorder = '#bbf7d0';
                            badgeColor = '#166534';
                            badgeLabel = 'PLACED (NEW)';
                            badgeSub = 'Payment Confirmed';
                            badgeIcon = <Package size={12} color="#16a34a" />;
                          } else if (currentStatus === 'CANCELLED') {
                            badgeBg = '#fef2f2';
                            badgeBorder = '#fecaca';
                            badgeColor = '#991b1b';
                            badgeLabel = 'CANCELLED';
                            badgeSub = 'Cancelled & Refunded';
                            badgeIcon = <X size={12} color="#dc2626" />;
                          }
                        } else {
                          // Standard Doorstep Courier Delivery
                          if (currentStatus === 'DELIVERED') {
                            badgeBg = '#dcfce7';
                            badgeBorder = '#86efac';
                            badgeColor = '#15803d';
                            badgeLabel = 'DELIVERED';
                            badgeSub = 'Doorstep Delivered';
                            badgeIcon = <CheckCircle2 size={12} color="#15803d" />;
                          } else if (currentStatus === 'OUT_FOR_DELIVERY') {
                            badgeBg = '#fae8ff';
                            badgeBorder = '#f0abfc';
                            badgeColor = '#86198f';
                            badgeLabel = 'OUT FOR DELIVERY';
                            badgeSub = 'On Delivery Vehicle';
                            badgeIcon = <Truck size={12} color="#a21caf" />;
                          } else if (currentStatus === 'SHIPPED') {
                            badgeBg = '#eef2ff';
                            badgeBorder = '#c7d2fe';
                            badgeColor = '#08267e';
                            badgeLabel = 'SHIPPED';
                            badgeSub = 'In Courier Transit';
                            badgeIcon = <Truck size={12} color="#08267e" />;
                          } else if (currentStatus === 'PROCESSING') {
                            badgeBg = '#fef3c7';
                            badgeBorder = '#fde68a';
                            badgeColor = '#92400e';
                            badgeLabel = 'PROCESSING';
                            badgeSub = 'Warehouse Packing';
                            badgeIcon = <Clock size={12} color="#b45309" />;
                          } else if (currentStatus === 'PLACED') {
                            badgeBg = '#f0fdf4';
                            badgeBorder = '#bbf7d0';
                            badgeColor = '#166534';
                            badgeLabel = 'PLACED (NEW)';
                            badgeSub = 'Payment Confirmed';
                            badgeIcon = <Package size={12} color="#16a34a" />;
                          } else if (currentStatus === 'CANCELLED') {
                            badgeBg = '#fef2f2';
                            badgeBorder = '#fecaca';
                            badgeColor = '#991b1b';
                            badgeLabel = 'CANCELLED';
                            badgeSub = 'Refunded';
                            badgeIcon = <X size={12} color="#dc2626" />;
                          }
                        }

                        return (
                          <div
                            onClick={() => setSelectedOrderDetail(o)}
                            title="View-only in list. Click to inspect & update status inside."
                            style={{
                              display: 'inline-flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: '5px 12px',
                              borderRadius: '20px',
                              background: badgeBg,
                              border: `1.5px solid ${badgeBorder}`,
                              color: badgeColor,
                              cursor: 'pointer',
                              userSelect: 'none',
                              transition: 'all 0.15s ease',
                              minWidth: '130px'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 800, fontSize: '11px', letterSpacing: '0.3px', textTransform: 'uppercase' }}>
                              {badgeIcon}
                              <span>{badgeLabel}</span>
                            </div>
                            <span style={{ fontSize: '9.5px', fontWeight: 600, opacity: 0.85, marginTop: '1px' }}>
                              {badgeSub}
                            </span>
                          </div>
                        );
                      })()}
                    </td>

                    <td style={{ width: '310px', minWidth: '310px', textAlign: 'center' }}>
                      <div className="row-actions-group" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                        <button
                          type="button"
                          className="action-pill-btn detail"
                          style={{ minWidth: '82px', justifyContent: 'center' }}
                          onClick={() => setSelectedOrderDetail(o)}
                          title="Inspect Full Order Line Items & Invoice"
                        >
                          <Eye size={13} />
                          <span>Inspect</span>
                        </button>

                        <button
                          type="button"
                          className="action-pill-btn tracking"
                          style={{ minWidth: '88px', justifyContent: 'center', ...(isLeaveLocked ? { opacity: 0.55, cursor: 'not-allowed' } : {}) }}
                          onClick={() => {
                            if (isLeaveLocked) {
                              if (showToast) showToast(`Action Locked: You are on leave. Physical fulfillment is delegated to ${substituteName}.`);
                              return;
                            }
                            if (onOpenTrackingModal) onOpenTrackingModal(o);
                          }}
                          title={isLeaveLocked ? `Action Locked: You are on leave. Physical fulfillment is delegated to ${substituteName}.` : "Update Courier Tracking Details"}
                        >
                          <Truck size={13} />
                          <span>Tracking</span>
                        </button>

                        <div className="action-apology-slot" style={{ minWidth: '116px', display: 'inline-flex', alignItems: 'center' }}>
                          {sla.isDelayed && (
                            <button
                              type="button"
                              className={`action-pill-btn apology ${isOrderApologyDispatched(o) ? 'sent' : ''}`}
                              style={{ width: '100%', justifyContent: 'center' }}
                              onClick={() => handleSendDelayApologyEmail(o.orderId || o.id, o.customerEmail)}
                              title={isOrderApologyDispatched(o) ? `Apology email sent. Click to resend.` : 'Send Customer Delay Apology Email'}
                            >
                              <Mail size={13} />
                              <span>{isOrderApologyDispatched(o) ? 'Resend' : 'Send Apology'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* 6. Full-Page Order Inspection & Live Stepper (Dedicated View Exactly matching Super Admin) */}
      {selectedOrderDetail && (
        <div className="order-inspection-fullscreen-page">
          {/* Top Fullscreen Header Bar */}
          <div className="inspection-fullscreen-topbar">
            <div className="inspection-topbar-left">
              <button
                type="button"
                className="inspection-back-nav-btn"
                onClick={handleCloseInspection}
              >
                <ArrowLeft size={18} />
                <span>Back to All Orders</span>
              </button>
              <div className="inspection-topbar-divider" />
              <div className="inspection-order-headline">
                <Package size={22} color="#08267e" />
                <h3>Order Inspection: <span className="inspection-order-id">{selectedOrderDetail.orderId || selectedOrderDetail.id}</span></h3>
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
                  const currentSt = selectedOrderDetail.orderStatus || selectedOrderDetail.status || 'PLACED';
                  const o = {
                    ...selectedOrderDetail,
                    orderStatus: currentSt,
                    status: currentSt,
                    tracking: {
                      ...(selectedOrderDetail?.tracking || {}),
                      currentStatus: currentSt,
                      orderStatus: currentSt
                    }
                  };
                  if (onOpenTrackingModal) onOpenTrackingModal(o);
                }}
              >
                <Truck size={15} />
                <span className="desktop-btn-label">Courier Tracking Details</span>
                <span className="mobile-btn-label">Tracking</span>
              </button>

              <button
                type="button"
                className="inspection-action-btn download-invoice-btn"
                style={{ background: '#08267e', color: '#ffffff', border: 'none', padding: '8px 14px', borderRadius: '8px', fontWeight: 600, fontSize: '12.5px', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
                onClick={() => handleDownloadInvoice(selectedOrderDetail)}
                title="Download Official Tax Invoice as PDF"
              >
                <Download size={14} />
                <span className="desktop-btn-label">Download Invoice</span>
                <span className="mobile-btn-label">Invoice</span>
              </button>

              <button
                type="button"
                className="inspection-action-btn print-invoice-btn"
                style={{ background: '#f0fdf4', color: '#16a34a', border: '1px solid #bbf7d0', padding: '8px 14px', borderRadius: '8px', fontWeight: 600, fontSize: '12.5px', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
                onClick={() => handlePrintInvoice(selectedOrderDetail)}
                title="Print / Save Tax Invoice"
              >
                <Printer size={14} />
                <span className="desktop-btn-label">Print Invoice</span>
                <span className="mobile-btn-label">Print</span>
              </button>

              <button
                type="button"
                className="inspection-topbar-close-btn"
                onClick={handleCloseInspection}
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
                      <span>CUSTOMER CANCELLATION & RETURN AUDIT</span>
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
                    <span>• <strong>Territory Commission Impact:</strong> Reconciled to ₹0</span>
                  </div>
                </div>
              )}

            {Boolean(
              selectedOrderDetail.fulfillmentType === 'STORE_PICKUP' ||
              selectedOrderDetail.shippingMethod === 'STORE_PICKUP' ||
              selectedOrderDetail.isPickup === true ||
              (selectedOrderDetail.pickupStatus && selectedOrderDetail.pickupStatus !== 'NONE') ||
              (typeof selectedOrderDetail.shippingAddress === 'string' && selectedOrderDetail.shippingAddress.toLowerCase().includes('direct store pickup')) ||
              (selectedOrderDetail.hubName && !selectedOrderDetail.courier)
            ) && (
                <div style={{
                  background: '#f0fdf4',
                  border: '1.5px solid #86efac',
                  borderRadius: '10px',
                  padding: '14px 18px',
                  marginBottom: '18px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px'
                }}>
                  <Building2 size={24} color="#16a34a" />
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '13.5px', color: '#15803d' }}>
                      🏢 DIRECT HUB SELF-PICKUP ORDER
                    </div>
                    <div style={{ fontSize: '12.5px', color: '#334155', marginTop: '3px' }}>
                      The customer will arrive at your hub counter in person to collect this parcel. <strong>Do not assign a courier or dispatch via vehicle.</strong> Pack items and keep them ready at the pickup desk.
                    </div>
                  </div>
                </div>
              )}

            {/* Live Animated Delivery Stepper */}
            <div className="inspection-card stepper-card">
              <DeliveryStatusStepper order={selectedOrderDetail} />
            </div>

            {/* Customer & Delivery Meta Grid (4 Cards identical to Super Admin) */}
            <div className="order-meta-info-grid">
              {(() => {
                const dest = resolveOrderDestination(selectedOrderDetail);
                const sla = getOrderDeliverySLA(selectedOrderDetail);
                const isDelivered = sla.isDelivered;
                const totalAmt = Number(selectedOrderDetail.totalAmount || 0);
                const hubCommission = Number(selectedOrderDetail.distributorCommission || (totalAmt * 0.075));

                return (
                  <>
                    <div className="meta-info-card">
                      <div className="meta-card-label">CUSTOMER DETAILS</div>
                      <div className="meta-card-main">{dest.recipient}</div>
                      <div className="meta-card-sub">{dest.phone || selectedOrderDetail.customerPhone || 'N/A'}</div>
                      <div className="meta-card-sub">{selectedOrderDetail.customerEmail || 'N/A'}</div>
                    </div>

                    <div className="meta-info-card">
                      <div className="meta-card-label">
                        {Boolean(selectedOrderDetail.fulfillmentType === 'STORE_PICKUP' || selectedOrderDetail.isPickup) ? 'PICKUP COUNTER LOCATION' : 'DELIVERY LOCATION'}
                      </div>
                      <div className="meta-card-main">
                        {Boolean(selectedOrderDetail.fulfillmentType === 'STORE_PICKUP' || selectedOrderDetail.isPickup)
                          ? (selectedOrderDetail.hubAddress
                            ? `${selectedOrderDetail.hubName ? selectedOrderDetail.hubName + ' — ' : ''}${selectedOrderDetail.hubAddress}`
                            : (distributor?.hubAddress ? `${distributor?.businessName ? distributor.businessName + ' — ' : ''}${distributor.hubAddress}` : (selectedOrderDetail.assignedDistributorName ? `${selectedOrderDetail.assignedDistributorName} Counter (PIN: ${selectedOrderDetail.pincode || distributor?.primaryPincode || '635002'})` : 'Regional Hub Pickup Counter')))
                          : (dest.street || dest.fullAddress)}
                      </div>
                      <div className="meta-card-sub">
                        {Boolean(selectedOrderDetail.fulfillmentType === 'STORE_PICKUP' || selectedOrderDetail.isPickup)
                          ? `${selectedOrderDetail.city || distributor?.city || 'Krishnagiri'}, ${selectedOrderDetail.state || distributor?.state || 'Tamil Nadu'} - ${selectedOrderDetail.pincode || distributor?.primaryPincode || '635002'}`
                          : `${dest.city}, ${dest.state} - ${dest.pincode}`}
                      </div>
                      {!Boolean(selectedOrderDetail.fulfillmentType === 'STORE_PICKUP' || selectedOrderDetail.isPickup) && (() => {
                        const cleanStreet = String(dest.street || '').trim();
                        const areaCity = dest.city || distributor?.city || '';
                        const areaState = dest.state || distributor?.state || '';
                        const areaPin = dest.pincode || distributor?.primaryPincode || '';
                        const destParts = [
                          cleanStreet.length >= 3 ? cleanStreet : '',
                          areaCity,
                          areaState,
                          areaPin,
                          'India'
                        ].filter(Boolean);
                        const mapQuery = destParts.join(', ');
                        const hubOrigin = [
                          distributor?.hubAddress,
                          distributor?.city || areaCity,
                          distributor?.state || areaState,
                          distributor?.primaryPincode || areaPin,
                          'India'
                        ].filter(Boolean).join(', ');
                        if (!mapQuery) return null;
                        const directionsUrl = `https://www.google.com/maps/dir/?api=1&${hubOrigin ? `origin=${encodeURIComponent(hubOrigin)}&` : ''}destination=${encodeURIComponent(mapQuery)}&travelmode=driving`;
                        const embedDirectionsUrl = hubOrigin
                          ? `https://maps.google.com/maps?saddr=${encodeURIComponent(hubOrigin)}&daddr=${encodeURIComponent(mapQuery)}&output=embed`
                          : `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
                        return (
                          <div style={{ marginTop: '10px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                onClick={() => setShowOrderAreaMap((v) => !v)}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  padding: '5px 10px',
                                  borderRadius: '7px',
                                  border: '1px solid #08267e',
                                  background: showOrderAreaMap ? '#08267e' : '#ffffff',
                                  color: showOrderAreaMap ? '#ffffff' : '#08267e',
                                  fontSize: '11.5px',
                                  fontWeight: 700,
                                  cursor: 'pointer'
                                }}
                              >
                                <MapIcon size={13} />
                                <span>{showOrderAreaMap ? 'Hide Route Map' : 'Show Directions Map'}</span>
                              </button>
                              <a
                                href={directionsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  padding: '5px 10px',
                                  borderRadius: '7px',
                                  background: '#0284c7',
                                  color: '#ffffff',
                                  fontSize: '11.5px',
                                  fontWeight: 700,
                                  textDecoration: 'none'
                                }}
                              >
                                <ExternalLink size={13} />
                                <span>Get Directions (Google Maps)</span>
                              </a>
                            </div>
                            {showOrderAreaMap && (
                              <div style={{ marginTop: '10px', borderRadius: '8px', overflow: 'hidden', border: '1px solid #cbd5e1' }}>
                                <iframe
                                  title="Customer Delivery Route Map"
                                  src={embedDirectionsUrl}
                                  width="100%"
                                  height="210"
                                  style={{ border: 0, display: 'block' }}
                                  loading="lazy"
                                  referrerPolicy="no-referrer-when-downgrade"
                                />
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>

                    <div className="meta-info-card">
                      <div className="meta-card-label">PAYMENT &amp; STATUS</div>
                      <div className="meta-card-main">
                        ₹ {totalAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </div>
                      <div className="meta-card-sub">
                        Method: {selectedOrderDetail.paymentMethod || 'ONLINE UPI'} • {
                          (String(selectedOrderDetail.paymentMethod || '').toUpperCase() === 'CASH_ON_DELIVERY' &&
                            !isDelivered &&
                            String(selectedOrderDetail.orderStatus || '').toUpperCase() !== 'CANCELLED')
                            ? 'PENDING'
                            : (selectedOrderDetail.paymentStatus || (String(selectedOrderDetail.paymentMethod || '').toUpperCase() === 'CASH_ON_DELIVERY' ? 'PENDING' : 'PAID'))
                        }
                      </div>
                      <div className="meta-card-sub" style={{ color: '#16a34a', fontWeight: 600, marginTop: '3px' }}>
                        Hub Margin: ₹ {hubCommission.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </div>
                    </div>

                    <div
                      className="meta-info-card"
                      style={sla.isDelayed ? { border: '1px solid #fecaca', background: '#fff5f5' } : {}}
                    >
                      <div className="meta-card-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>DELIVERY SLA &amp; DEADLINE</span>
                        {sla.isDelayed && (
                          <span style={{ color: '#dc2626', fontWeight: 800, fontSize: '11px', display: 'flex', alignItems: 'center', gap: '3px' }}>
                            <AlertTriangle size={12} color="#dc2626" /> OVERDUE ({(sla.overdueText || `${sla.delayDays}D`).toUpperCase()})
                          </span>
                        )}
                      </div>
                      <div
                        className="meta-card-main"
                        style={{ color: sla.isDelayed ? '#dc2626' : '#08267e', fontWeight: 700 }}
                      >
                        {sla.targetDateStr ? `Deadline: ${sla.targetDateStr}` : getFormattedEstimatedDelivery(selectedOrderDetail)}
                      </div>
                      <div className="meta-card-sub">
                        Status: <strong style={{ color: sla.isDelayed ? '#dc2626' : '#15803d' }}>{sla.statusText}</strong> ({sla.slaDays}-Day SLA) • Carrier: {selectedOrderDetail.courier || selectedOrderDetail.tracking?.courierPartner || 'Blue Dart Express'} {selectedOrderDetail.tracking?.trackingNumber ? `(${selectedOrderDetail.tracking.trackingNumber})` : ''}
                      </div>
                      {sla.isDelayed && (
                        <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px dashed #fecaca', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                          <div style={{ fontSize: '11.5px', color: isOrderApologyDispatched(selectedOrderDetail) ? '#16a34a' : '#b91c1c', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                            {isOrderApologyDispatched(selectedOrderDetail) ? (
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
                            onClick={() => handleSendDelayApologyEmail(selectedOrderDetail.orderId || selectedOrderDetail.id, selectedOrderDetail.customerEmail)}
                          >
                            <Mail size={12} />
                            <span>{isOrderApologyDispatched(selectedOrderDetail) ? 'Resend Apology Email' : 'Send Apology Email Now'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Items Table Card (Identical to Super Admin) */}
            <div className="inspection-card items-card">
              <div className="order-items-detail-title">
                Purchased Items Breakdown ({resolveOrderItems(selectedOrderDetail).length} Items)
              </div>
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
              {isLeaveLocked && (
                <div style={{ padding: '10px 16px', background: '#fffbeb', border: '1.5px solid #fde68a', borderRadius: '8px', color: '#92400e', fontSize: '13px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', width: '100%', marginBottom: '10px' }}>
                  <AlertTriangle size={17} color="#d97706" style={{ flexShrink: 0 }} />
                  <span>Action Locked: You are on leave. Physical fulfillment is delegated to {substituteName}.</span>
                </div>
              )}
              <div className="status-update-control">
                <label className="status-update-label">Update Order Status:</label>
                {Boolean(
                  selectedOrderDetail.fulfillmentType === 'STORE_PICKUP' ||
                  selectedOrderDetail.shippingMethod === 'STORE_PICKUP' ||
                  selectedOrderDetail.isPickup === true ||
                  (selectedOrderDetail.pickupStatus && selectedOrderDetail.pickupStatus !== 'NONE') ||
                  (typeof selectedOrderDetail.shippingAddress === 'string' && selectedOrderDetail.shippingAddress.toLowerCase().includes('direct store pickup')) ||
                  (selectedOrderDetail.hubName && !selectedOrderDetail.courier)
                ) ? (
                  <CustomDropdown
                    value={String(selectedOrderDetail.orderStatus || selectedOrderDetail.status || 'PLACED').toUpperCase()}
                    onChange={(newSt) => {
                      if (newSt === 'DELIVERED' && !selectedOrderDetail.pickupVerifiedAt && selectedOrderDetail.pickupStatus !== 'COLLECTED') {
                        // Anti-False Handover: Open Tracking Modal with OTP verification flow
                        const orderToVerify = { ...selectedOrderDetail };
                        if (onOpenTrackingModal) onOpenTrackingModal(orderToVerify);
                        return;
                      }
                      handleStatusChange(selectedOrderDetail.orderId || selectedOrderDetail.id, newSt);
                      setSelectedOrderDetail(prev => ({
                        ...prev,
                        orderStatus: newSt,
                        status: newSt,
                        pickupStatus: newSt === 'DELIVERED' ? 'COLLECTED' : newSt === 'READY_FOR_PICKUP' ? 'READY_FOR_PICKUP' : 'PENDING_PACKING',
                        tracking: {
                          ...(prev?.tracking || {}),
                          currentStatus: newSt,
                          orderStatus: newSt
                        }
                      }));
                    }}
                    options={[
                      { value: 'PLACED', label: 'Stage 1: PLACED (Payment Confirmed)' },
                      { value: 'PROCESSING', label: 'Stage 2: PREPARING (Staff Packing Goods)' },
                      { value: 'READY_FOR_PICKUP', label: 'Stage 3: READY TO PICK UP (At Counter)' },
                      { value: 'DELIVERED', label: 'Stage 4: DELIVERED (Requires Customer OTP)' },
                      { value: 'CANCELLED', label: 'CANCELLED (Cancelled & Refunded)' }
                    ]}
                    className="status-update-dropdown"
                    triggerStyle={{ borderColor: '#16a34a', color: '#15803d', fontWeight: 700 }}
                  />
                ) : (
                  <CustomDropdown
                    value={String(selectedOrderDetail.orderStatus || selectedOrderDetail.status || 'PLACED').toUpperCase()}
                    onChange={(newSt) => {
                      if (newSt === 'DELIVERED' && !selectedOrderDetail.pickupVerifiedAt && selectedOrderDetail.pickupStatus !== 'COLLECTED') {
                        if (onOpenTrackingModal) onOpenTrackingModal({ ...selectedOrderDetail });
                        return;
                      }
                      handleStatusChange(selectedOrderDetail.orderId || selectedOrderDetail.id, newSt);
                      setSelectedOrderDetail(prev => ({
                        ...prev,
                        orderStatus: newSt,
                        status: newSt,
                        tracking: {
                          ...(prev?.tracking || {}),
                          currentStatus: newSt,
                          orderStatus: newSt
                        }
                      }));
                    }}
                    options={[
                      { value: 'PLACED', label: 'PLACED (New Order)' },
                      { value: 'PROCESSING', label: 'PROCESSING (Warehouse Packed)' },
                      { value: 'SHIPPED', label: 'SHIPPED (In Transit)' },
                      { value: 'OUT_FOR_DELIVERY', label: 'OUT FOR DELIVERY (Local Hub)' },
                      { value: 'DELIVERED', label: 'DELIVERED (Requires Customer PIN)' },
                      { value: 'CANCELLED', label: 'CANCELLED (Cancelled & Refunded)' }
                    ]}
                    className="status-update-dropdown"
                  />
                )}
              </div>

              <div className="modal-actions-right status-actions-buttons">
                {Boolean(
                  String(selectedOrderDetail.paymentMethod || '').toUpperCase() === 'CASH_ON_DELIVERY' &&
                  String(selectedOrderDetail.paymentStatus || '').toUpperCase() !== 'PAID' &&
                  (String(selectedOrderDetail.orderStatus || '').toUpperCase() === 'DELIVERED' ||
                    String(selectedOrderDetail.pickupStatus || '').toUpperCase() === 'COLLECTED')
                ) && (
                    <button
                      type="button"
                      className="order-footer-btn"
                      style={{
                        background: '#16a34a',
                        color: '#ffffff',
                        border: 'none',
                        opacity: isLeaveLocked ? 0.55 : 1,
                        cursor: isLeaveLocked ? 'not-allowed' : 'pointer'
                      }}
                      onClick={async () => {
                        if (isLeaveLocked) {
                          if (showToast) showToast(`Action Locked: You are on leave. Physical fulfillment is delegated to ${substituteName}.`);
                          return;
                        }
                        try {
                          const ordId = selectedOrderDetail.orderId || selectedOrderDetail.id;
                          const distId = distributor?.distributorId || distributor?.id || selectedOrderDetail.assignedDistributorId;
                          await updateDistributorPaymentStatus(ordId, distId, 'PAID');
                          setSelectedOrderDetail(prev => ({ ...prev, paymentStatus: 'PAID' }));
                          if (showToast) showToast(`Cash collected & marked PAID for #${ordId}!`);
                          if (onRefreshOrders) onRefreshOrders();
                        } catch (err) {
                          if (showToast) showToast(err.message || 'Could not mark COD as PAID');
                        }
                      }}
                      title="Confirm cash received from customer after delivery / pickup handover"
                    >
                      <IndianRupee size={15} />
                      <span>Mark Cash Paid (COD)</span>
                    </button>
                  )}
                <button
                  type="button"
                  className="order-footer-btn courier-btn"
                  style={isLeaveLocked ? { opacity: 0.55, cursor: 'not-allowed' } : {}}
                  onClick={() => {
                    if (isLeaveLocked) {
                      if (showToast) showToast(`Action Locked: You are on leave. Physical fulfillment is delegated to ${substituteName}.`);
                      return;
                    }
                    const currentSt = selectedOrderDetail.orderStatus || selectedOrderDetail.status || 'PLACED';
                    const o = {
                      ...selectedOrderDetail,
                      orderStatus: currentSt,
                      status: currentSt,
                      tracking: {
                        ...(selectedOrderDetail?.tracking || {}),
                        currentStatus: currentSt,
                        orderStatus: currentSt
                      }
                    };
                    if (onOpenTrackingModal) onOpenTrackingModal(o);
                  }}
                  title={isLeaveLocked ? `Action Locked: You are on leave. Physical fulfillment is delegated to ${substituteName}.` : "Update Logistics Tracking"}
                >
                  <Truck size={15} />
                  <span>Update Logistics Tracking</span>
                </button>
                <button
                  type="button"
                  className="order-footer-btn done-btn"
                  onClick={handleCloseInspection}
                >
                  <span>Close Inspection</span>
                </button>
              </div>
            </div>

            {/* Dedicated Official GST Tax Invoice & Download Card */}
            <div className="inspection-card invoice-settlement-card" style={{ padding: '22px 26px', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 10px rgba(0,0,0,0.04)', marginBottom: '20px' }}>
              <div className="invoice-settlement-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '16px', marginBottom: '16px', flexWrap: 'wrap', gap: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#eef2ff', color: '#08267e', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <FileText size={22} />
                  </div>
                  <div>
                    <h4 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>Official GST Tax Invoice &amp; Settlement</h4>
                    <span style={{ fontSize: '12.5px', color: '#64748b' }}>
                      Invoice No: <strong style={{ color: '#0f172a' }}>INV-{selectedOrderDetail.orderId || selectedOrderDetail.id}</strong> • GSTIN: <strong>33AAACA0101A1Z5</strong>
                    </span>
                  </div>
                </div>

                <div className="invoice-settlement-actions" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <button
                    type="button"
                    className="invoice-action-btn primary"
                    style={{ background: '#08267e', color: '#ffffff', border: 'none', padding: '9px 18px', borderRadius: '8px', fontWeight: 700, fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', transition: 'all 0.15s ease' }}
                    onClick={() => handleDownloadInvoice(selectedOrderDetail)}
                    title="Download Official Tax Invoice as PDF"
                  >
                    <Download size={15} />
                    <span>Download Invoice (PDF)</span>
                  </button>
                  <button
                    type="button"
                    className="invoice-action-btn secondary"
                    style={{ background: '#f0fdf4', color: '#16a34a', border: '1px solid #bbf7d0', padding: '9px 18px', borderRadius: '8px', fontWeight: 700, fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', transition: 'all 0.15s ease' }}
                    onClick={() => handlePrintInvoice(selectedOrderDetail)}
                    title="Print / Save Tax Invoice"
                  >
                    <Printer size={15} />
                    <span>Print Tax Invoice</span>
                  </button>
                </div>
              </div>

              {/* Invoice Breakdown Grid */}
              {(() => {
                const totalAmt = Number(selectedOrderDetail.totalAmount || 0);
                const shipFee = Number(selectedOrderDetail.shippingFee || 0);
                const merchSubtotal = Math.max(0, totalAmt - shipFee);
                const taxableNet = merchSubtotal / 1.18;
                const totalGst = merchSubtotal - taxableNet;
                return (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '14px', background: '#f8fafc', padding: '16px 20px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                    <div>
                      <div style={{ fontSize: '11px', textTransform: 'uppercase', fontWeight: 700, color: '#64748b' }}>Taxable Net Amount</div>
                      <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>
                        ₹ {taxableNet.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', textTransform: 'uppercase', fontWeight: 700, color: '#64748b' }}>GST (18% Incl.)</div>
                      <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>
                        ₹ {totalGst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', textTransform: 'uppercase', fontWeight: 700, color: '#64748b' }}>Shipping &amp; Delivery Fee</div>
                      <div style={{ fontSize: '14.5px', fontWeight: 800, color: shipFee > 0 ? '#0f172a' : '#16a34a', marginTop: '2px' }}>
                        {shipFee > 0 ? `₹ ${shipFee.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : 'FREE (Atomy Hub)'}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', textTransform: 'uppercase', fontWeight: 700, color: '#64748b' }}>Invoice Grand Total</div>
                      <div style={{ fontSize: '15px', fontWeight: 800, color: '#08267e', marginTop: '2px' }}>
                        ₹ {totalAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', textTransform: 'uppercase', fontWeight: 700, color: '#64748b' }}>Payment Mode</div>
                      {(() => {
                        const isCodDet = String(selectedOrderDetail.paymentMethod || '').toUpperCase() === 'CASH_ON_DELIVERY';
                        const isDeliveredDet = String(selectedOrderDetail.orderStatus || '').toUpperCase() === 'DELIVERED';
                        const isCancelledDet = String(selectedOrderDetail.orderStatus || '').toUpperCase() === 'CANCELLED';
                        const detPayStatus = (isCodDet && !isDeliveredDet && !isCancelledDet)
                          ? 'PENDING'
                          : String(selectedOrderDetail.paymentStatus || (isCodDet ? 'PENDING' : 'PAID')).toUpperCase();
                        return (
                          <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', marginTop: '2px' }}>
                            {selectedOrderDetail.paymentMethod || 'ONLINE UPI'}{' '}
                            <span style={{ color: detPayStatus === 'PAID' ? '#16a34a' : '#d97706' }}>
                              ({detPayStatus})
                            </span>
                          </div>
                        );
                      })()}
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', textTransform: 'uppercase', fontWeight: 700, color: '#64748b' }}>Hub Commission (7.5%)</div>
                      <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#16a34a', marginTop: '2px' }}>
                        ₹ {Number(selectedOrderDetail.distributorCommission || (totalAmt * 0.075)).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
