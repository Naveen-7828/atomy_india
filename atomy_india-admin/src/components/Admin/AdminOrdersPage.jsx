import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  X,
  Eye,
  ArrowLeft,
  MapPin,
  Store,
  Truck,
  User,
  Phone,
  Mail,
  Package,
  Calendar,
  IndianRupee,
  Building2,
  Receipt,
  Filter,
  RotateCcw,
  CheckCircle2,
  Clock,
  Navigation,
} from 'lucide-react';
import { fetchDistributorList } from '../../services/distributorService';
import './FinanceSettlementPage.css';
import './AdminOrdersPage.css';

const FALLBACK_IMG = 'https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg';

function formatInr(val) {
  return Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDate(raw) {
  if (!raw) return 'Recent';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isStorePickupOrder(order) {
  if (!order) return false;
  const ft = String(order.fulfillmentType || '').toUpperCase().trim();
  const sm = String(order.shippingMethod || '').toUpperCase().trim();
  const pk = String(order.pickupStatus || '').toUpperCase().trim();
  const addr = String(order.shippingAddress || '').toLowerCase();
  return Boolean(
    ft === 'STORE_PICKUP' ||
      ft === 'HUB_PICKUP' ||
      sm === 'STORE_PICKUP' ||
      sm === 'HUB_PICKUP' ||
      order.isPickup === true ||
      (pk && pk !== 'NONE' && pk !== 'NULL') ||
      addr.includes('direct store pickup') ||
      addr.includes('direct counter pickup') ||
      addr.includes('hub pickup')
  );
}

function getCustomerDisplay(order) {
  const email = String(order?.customerEmail || '').trim();
  const phone = String(order?.customerPhone || '').trim();
  const rawName = String(order?.customerName || '').trim();
  const recipient = String(order?.recipientName || '').trim();
  const isNameEmail = !rawName || rawName.includes('@') || rawName.toLowerCase() === email.toLowerCase();
  const primaryName = !isNameEmail
    ? rawName
    : recipient && !recipient.includes('@')
    ? recipient
    : email
    ? email.split('@')[0]
    : 'Atomy Customer';
  return { primaryName, email: email || '—', phone: phone || '—' };
}

function isDeliveredStatus(order) {
  const st = String(order?.orderStatus || '').toUpperCase().trim();
  const pk = String(order?.pickupStatus || '').toUpperCase().trim();
  if (pk === 'COLLECTED' || pk === 'DELIVERED') return true;
  if (st === 'OUT_FOR_DELIVERY' || st.includes('OUT_FOR')) return false;
  return st === 'DELIVERED' || st === 'COLLECTED';
}

function getEffectivePaymentStatus(order) {
  const method = String(order?.paymentMethod || '').toUpperCase();
  const isCod = method === 'CASH_ON_DELIVERY';
  const st = String(order?.orderStatus || '').toUpperCase();
  const isDelivered = isDeliveredStatus(order);
  const isCancelled = st.includes('CANCEL') || st.includes('REFUND');
  if (isCod && !isDelivered && !isCancelled) return 'PENDING';
  return String(order?.paymentStatus || (isCod ? 'PENDING' : 'PAID')).toUpperCase();
}

export default function AdminOrdersPage({
  orders = [],
  products = [],
  initialStatusFilter = 'ALL',
  initialDatePreset = 'ALL',
}) {
  const [distributors, setDistributors] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [hubFilter, setHubFilter] = useState('ALL');
  const [orderTypeFilter, setOrderTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter || 'ALL');
  const [datePreset, setDatePreset] = useState(initialDatePreset || 'ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [priceRange, setPriceRange] = useState('ALL');

  useEffect(() => {
    setStatusFilter(initialStatusFilter || 'ALL');
  }, [initialStatusFilter]);

  useEffect(() => {
    setDatePreset(initialDatePreset || 'ALL');
  }, [initialDatePreset]);

  useEffect(() => {
    let active = true;
    fetchDistributorList()
      .then((list) => {
        if (active && Array.isArray(list)) setDistributors(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const orderKpis = useMemo(() => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayMs = todayStart.getTime();

    let todaysOrders = 0;
    let pendingOrders = 0;

    (orders || []).forEach((o) => {
      const rawDate = o?.createdAt || o?.orderDate || o?.updatedAt;
      const ts = rawDate ? new Date(rawDate).getTime() : 0;
      if (ts >= todayMs) {
        todaysOrders += 1;
      }
      const st = String(o?.orderStatus || '').toUpperCase();
      if (!isDeliveredStatus(o) && !st.includes('CANCEL') && !st.includes('REFUND')) {
        pendingOrders += 1;
      }
    });

    return {
      todaysOrders,
      totalOrders: (orders || []).length,
      pendingOrders,
    };
  }, [orders]);

  // Build product image lookup map from catalog
  const productMap = useMemo(() => {
    const map = new Map();
    (products || []).forEach((p) => {
      const id = String(p.id || p.productId || '').trim().toLowerCase();
      const name = String(p.name || p.productName || '').trim().toLowerCase();
      const img = p.image || p.img || p.imageUrl || '';
      if (id && img) map.set(id, img);
      if (name && img) map.set(name, img);
    });
    return map;
  }, [products]);

  // Build hub lookup maps by distributorId and pincode (preferring Primary Hub over Substitute)
  const hubLookup = useMemo(() => {
    const byId = new Map();
    const byPin = new Map();
    const sorted = [...(distributors || [])].sort((a, b) => {
      const aSub = String(a?.distributorRole || '').toUpperCase() === 'SUB_DISTRIBUTOR' ? 1 : 0;
      const bSub = String(b?.distributorRole || '').toUpperCase() === 'SUB_DISTRIBUTOR' ? 1 : 0;
      return aSub - bSub;
    });
    sorted.forEach((d) => {
      const id = String(d.distributorId || d.id || '').trim();
      const pin = String(d.primaryPincode || '').trim();
      if (id) byId.set(id, d);
      if (pin && !byPin.has(pin)) byPin.set(pin, d);
      if (Array.isArray(d.assignedPincodes)) {
        d.assignedPincodes.forEach((p) => {
          const clean = String(p || '').trim();
          if (clean && !byPin.has(clean)) byPin.set(clean, d);
        });
      }
    });
    return { byId, byPin };
  }, [distributors]);

  const resolveOrderHub = (order) => {
    const distId = String(order?.distributorId || order?.hubId || '').trim();
    const pin = String(order?.pincode || order?.shippingPincode || '').trim();
    const matched = (distId && hubLookup.byId.get(distId)) || (pin && hubLookup.byPin.get(pin)) || null;
    const isSubMatch = String(matched?.distributorRole || '').toUpperCase() === 'SUB_DISTRIBUTOR';
    const primaryForPin = pin ? hubLookup.byPin.get(pin) : null;
    const primaryHub = isSubMatch
      ? (matched?.parentHubId && hubLookup.byId.get(String(matched.parentHubId))) ||
        (primaryForPin && String(primaryForPin.distributorRole || '').toUpperCase() !== 'SUB_DISTRIBUTOR' ? primaryForPin : null)
      : matched;

    const hubName =
      primaryHub?.businessName ||
      matched?.parentHubName ||
      order?.hubName ||
      order?.regionalHubName ||
      matched?.businessName ||
      order?.distributorName ||
      (pin ? `Regional Hub (PIN ${pin})` : 'Unassigned Hub');
    const hubId = primaryHub?.distributorId || primaryHub?.id || distId || matched?.distributorId || matched?.id || '';
    const hubPin = primaryHub?.primaryPincode || matched?.primaryPincode || pin || '—';
    const hubManager = primaryHub?.contactPerson || matched?.contactPerson || order?.hubManagerName || '—';
    const hubPhone = primaryHub?.phone || matched?.phone || order?.hubPhone || '—';
    const hubAddress = primaryHub?.hubAddress || primaryHub?.address || matched?.hubAddress || order?.hubAddress || '—';
    const hubKey = hubId || hubName;
    return { hubKey, hubName, hubId, hubPin, hubManager, hubPhone, hubAddress };
  };

  const resolveItemImage = (item) => {
    if (!item) return FALLBACK_IMG;
    const direct = item.image || item.img || item.imageUrl || item.thumbnail;
    if (direct) return direct;
    const idKey = String(item.productId || item.id || '').trim().toLowerCase();
    const nameKey = String(item.productName || item.name || '').trim().toLowerCase();
    return productMap.get(idKey) || productMap.get(nameKey) || FALLBACK_IMG;
  };

  // Distinct hubs for Hub filter dropdown
  const hubOptions = useMemo(() => {
    const map = new Map();
    (distributors || []).forEach((d) => {
      const id = String(d.distributorId || d.id || '').trim();
      const label = `${d.businessName || d.contactPerson || id}${d.primaryPincode ? ` (PIN ${d.primaryPincode})` : ''}`;
      if (id) map.set(id, label);
    });
    (orders || []).forEach((o) => {
      const hub = resolveOrderHub(o);
      if (hub.hubKey && !map.has(hub.hubKey)) {
        map.set(hub.hubKey, `${hub.hubName}${hub.hubPin && hub.hubPin !== '—' ? ` (PIN ${hub.hubPin})` : ''}`);
      }
    });
    return Array.from(map.entries()).map(([key, label]) => ({ key, label }));
  }, [distributors, orders]);

  const filteredOrders = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    return (orders || [])
      .filter((o) => {
        const st = String(o.orderStatus || 'PLACED').toUpperCase();
        const isPickup = isStorePickupOrder(o);
        const amt = Number(o.totalAmount || 0);
        const hub = resolveOrderHub(o);

      // 1. Status filter
      if (statusFilter === 'PLACED' && st !== 'PLACED') return false;
      if (statusFilter === 'PROCESSING' && st !== 'PROCESSING' && st !== 'PREPARING') return false;
      if (
        statusFilter === 'ACTIVE_DISPATCH' &&
        !['SHIPPED', 'OUT_FOR_DELIVERY', 'READY_FOR_PICKUP'].includes(st)
      ) {
        return false;
      }
      if (statusFilter === 'DELIVERED' && !isDeliveredStatus(o)) return false;
      if (statusFilter === 'CANCELLED' && !st.includes('CANCEL') && !st.includes('REFUND')) return false;

      // 2. Hub filter
      if (hubFilter !== 'ALL' && hub.hubKey !== hubFilter) return false;

      // 3. Order Type filter
      if (orderTypeFilter === 'HOME_DELIVERY' && isPickup) return false;
      if (orderTypeFilter === 'STORE_PICKUP' && !isPickup) return false;

      // 4. Date filter
      const createdTime = o.createdAt ? new Date(o.createdAt).getTime() : 0;
      if (datePreset === 'TODAY') {
        if (!createdTime || createdTime < startOfToday) return false;
      } else if (datePreset === 'LAST_7_DAYS') {
        if (!createdTime || createdTime < startOfToday - 6 * 86400000) return false;
      } else if (datePreset === 'LAST_30_DAYS') {
        if (!createdTime || createdTime < startOfToday - 29 * 86400000) return false;
      }
      if (dateFrom) {
        const fromTs = new Date(`${dateFrom}T00:00:00`).getTime();
        if (!createdTime || createdTime < fromTs) return false;
      }
      if (dateTo) {
        const toTs = new Date(`${dateTo}T23:59:59`).getTime();
        if (!createdTime || createdTime > toTs) return false;
      }

      // 5. Price filter
      if (priceRange === 'UNDER_1000' && amt >= 1000) return false;
      if (priceRange === '1000_5000' && (amt < 1000 || amt > 5000)) return false;
      if (priceRange === '5000_15000' && (amt < 5000 || amt > 15000)) return false;
      if (priceRange === 'ABOVE_15000' && amt <= 15000) return false;

      // 6. Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const itemNames = Array.isArray(o.items)
          ? o.items.map((it) => `${it.productName || it.name || ''} ${it.productId || ''}`).join(' ')
          : '';
        const hay = `${o.orderId || ''} ${o.customerName || ''} ${o.customerEmail || ''} ${o.customerPhone || ''} ${o.pincode || ''} ${hub.hubName} ${itemNames}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

        return true;
      })
      .sort((a, b) => {
        const ta = a?.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b?.createdAt ? new Date(b.createdAt).getTime() : 0;
        if (tb !== ta) return tb - ta;
        return String(b?.orderId || '').localeCompare(String(a?.orderId || ''));
      });
  }, [orders, hubFilter, orderTypeFilter, statusFilter, datePreset, dateFrom, dateTo, priceRange, searchQuery, hubLookup]);

  const hasActiveFilters =
    hubFilter !== 'ALL' ||
    orderTypeFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    datePreset !== 'ALL' ||
    Boolean(dateFrom) ||
    Boolean(dateTo) ||
    priceRange !== 'ALL' ||
    Boolean(searchQuery.trim());

  const resetFilters = () => {
    setSearchQuery('');
    setHubFilter('ALL');
    setOrderTypeFilter('ALL');
    setStatusFilter('ALL');
    setDatePreset('ALL');
    setDateFrom('');
    setDateTo('');
    setPriceRange('ALL');
  };

  // ===================== ORDER OVERVIEW / DETAILS VIEW =====================
  if (selectedOrder) {
    const ord = selectedOrder;
    const isPickup = isStorePickupOrder(ord);
    const cust = getCustomerDisplay(ord);
    const stUpper = String(ord.orderStatus || 'PLACED').toUpperCase();
    const isDelivered = isDeliveredStatus(ord);
    const isCancelled = stUpper.includes('CANCEL') || stUpper.includes('REFUND');
    const payStatus = getEffectivePaymentStatus(ord);
    const payMethod = String(ord.paymentMethod || 'ONLINE_UPI').replace(/_/g, ' ');
    const hub = resolveOrderHub(ord);
    const items = Array.isArray(ord.items) ? ord.items : [];
    const totalAmt = Number(ord.totalAmount || 0);
    const shipFee = Number(ord.shippingFee || 0);
    const merchTotal = Math.max(0, totalAmt - shipFee);
    const taxableNet = merchTotal / 1.18;
    const gstAmount = merchTotal - taxableNet;
    const commission = Number(ord.distributorCommission ?? totalAmt * 0.075);
    const tracking = ord.tracking || {};

    return (
      <div className="admin-orders-page">
        {/* Top Back & Title Bar */}
        <div className="ao-detail-topbar">
          <button
            type="button"
            className="ao-back-btn"
            onClick={() => setSelectedOrder(null)}
          >
            <ArrowLeft size={16} />
            <span>Back to Orders</span>
          </button>

          <div className="ao-detail-header-meta">
            <span className="ao-detail-id">#{ord.orderId}</span>
            <span className={`ao-type-badge ${isPickup ? 'pickup' : 'delivery'}`}>
              {isPickup ? <Store size={13} /> : <Truck size={13} />}
              {isPickup ? 'Store Pickup' : 'Home Delivery'}
            </span>
            <span
              className={`ao-status-pill ${
                isDelivered ? 'delivered' : isCancelled ? 'cancelled' : 'active'
              }`}
            >
              {stUpper}
            </span>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="ao-detail-summary-strip">
          <div className="ao-summary-box">
            <span className="ao-summary-lbl">Order Placed</span>
            <strong className="ao-summary-val">{formatDate(ord.createdAt)}</strong>
          </div>
          <div className="ao-summary-box">
            <span className="ao-summary-lbl">Grand Total</span>
            <strong className="ao-summary-val primary">₹ {formatInr(totalAmt)}</strong>
          </div>
          <div className="ao-summary-box">
            <span className="ao-summary-lbl">Payment</span>
            <strong className="ao-summary-val">
              {payMethod}{' '}
              <span className={`ao-pay-tag ${payStatus === 'PAID' ? 'paid' : 'pending'}`}>
                ({payStatus})
              </span>
            </strong>
          </div>
          <div className="ao-summary-box">
            <span className="ao-summary-lbl">Receiver Hub</span>
            <strong className="ao-summary-val">{hub.hubName}</strong>
          </div>
        </div>

        {/* Detail Grid: Customer + Locations + Receiver Hub */}
        <div className="ao-detail-grid">
          {/* Customer Details */}
          <div className="ao-detail-card">
            <div className="ao-card-head">
              <User size={17} color="#08267e" />
              <h3>Customer Details</h3>
            </div>
            <div className="ao-info-list">
              <div className="ao-info-row">
                <span>Customer Name</span>
                <strong>{cust.primaryName}</strong>
              </div>
              <div className="ao-info-row">
                <span>Email Address</span>
                <strong>{cust.email}</strong>
              </div>
              <div className="ao-info-row">
                <span>Phone Number</span>
                <strong>{cust.phone}</strong>
              </div>
              {ord.customerId ? (
                <div className="ao-info-row">
                  <span>Customer ID</span>
                  <strong>{ord.customerId}</strong>
                </div>
              ) : null}
              {ord.deliveryMessage || ord.notes ? (
                <div className="ao-info-row">
                  <span>Order Notes</span>
                  <strong>{ord.deliveryMessage || ord.notes}</strong>
                </div>
              ) : null}
            </div>
          </div>

          {/* Delivery / Pickup Location */}
          <div className="ao-detail-card">
            <div className="ao-card-head">
              <MapPin size={17} color="#08267e" />
              <h3>{isPickup ? 'Store Pickup Location' : 'Customer Delivery Location'}</h3>
            </div>
            <div className="ao-info-list">
              <div className="ao-info-row">
                <span>Address</span>
                <strong>{ord.shippingAddress || (isPickup ? hub.hubAddress : '—')}</strong>
              </div>
              <div className="ao-info-row">
                <span>City / District</span>
                <strong>{ord.city || '—'}</strong>
              </div>
              <div className="ao-info-row">
                <span>State</span>
                <strong>{ord.state || '—'}</strong>
              </div>
              <div className="ao-info-row">
                <span>PIN Code</span>
                <strong>{ord.pincode || ord.shippingPincode || '—'}</strong>
              </div>
              {isPickup ? (
                <div className="ao-info-row">
                  <span>Pickup Status</span>
                  <strong>{ord.pickupStatus || stUpper}</strong>
                </div>
              ) : null}
            </div>
          </div>

          {/* Order Receiver Hub */}
          <div className="ao-detail-card">
            <div className="ao-card-head">
              <Building2 size={17} color="#08267e" />
              <h3>Order Receiver Hub</h3>
            </div>
            <div className="ao-info-list">
              <div className="ao-info-row">
                <span>Hub Name</span>
                <strong>{hub.hubName}</strong>
              </div>
              <div className="ao-info-row">
                <span>Hub ID</span>
                <strong>{hub.hubId || '—'}</strong>
              </div>
              <div className="ao-info-row">
                <span>Territory PIN</span>
                <strong>{hub.hubPin}</strong>
              </div>
              <div className="ao-info-row">
                <span>Hub Manager</span>
                <strong>{hub.hubManager}</strong>
              </div>
              <div className="ao-info-row">
                <span>Hub Contact</span>
                <strong>{hub.hubPhone}</strong>
              </div>
              <div className="ao-info-row">
                <span>Hub Address</span>
                <strong>{hub.hubAddress}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Ordered Products Card with Images */}
        <div className="ao-detail-card ao-products-card">
          <div className="ao-card-head">
            <Package size={17} color="#08267e" />
            <h3>Ordered Products ({items.length})</h3>
          </div>
          <div className="ao-products-table-wrap">
            <table className="ao-products-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Product ID</th>
                  <th style={{ textAlign: 'center' }}>Qty</th>
                  <th style={{ textAlign: 'right' }}>Unit Price</th>
                  <th style={{ textAlign: 'right' }}>PV</th>
                  <th style={{ textAlign: 'right' }}>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: '#64748b', padding: '18px' }}>
                      No line items recorded for this order.
                    </td>
                  </tr>
                ) : (
                  items.map((it, idx) => {
                    const qty = Number(it.quantity ?? it.qty ?? 1);
                    const unitPrice = Number(it.unitPrice ?? it.price ?? 0);
                    const pv = Number(it.pv ?? 0);
                    return (
                      <tr key={it.productId || idx}>
                        <td>
                          <div className="ao-prod-cell">
                            <img
                              src={resolveItemImage(it)}
                              alt={it.productName || it.name || 'Product'}
                              className="ao-prod-img"
                              onError={(e) => {
                                e.currentTarget.src = FALLBACK_IMG;
                              }}
                            />
                            <span className="ao-prod-name">{it.productName || it.name || 'Atomy Product'}</span>
                          </div>
                        </td>
                        <td>
                          <span className="ao-sku-pill">{it.productId || it.id || '—'}</span>
                        </td>
                        <td style={{ textAlign: 'center', fontWeight: 700 }}>{qty}</td>
                        <td style={{ textAlign: 'right' }}>₹ {formatInr(unitPrice)}</td>
                        <td style={{ textAlign: 'right', color: '#08267e', fontWeight: 600 }}>
                          {pv > 0 ? `${(pv * qty).toLocaleString('en-IN')} PV` : '—'}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 800 }}>₹ {formatInr(unitPrice * qty)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Bottom Row: GST & Settlement + Live Tracking */}
        <div className="ao-detail-grid two-col">
          <div className="ao-detail-card">
            <div className="ao-card-head">
              <Receipt size={17} color="#08267e" />
              <h3>Payment &amp; GST Breakdown</h3>
            </div>
            <div className="ao-info-list">
              <div className="ao-info-row">
                <span>Payment Method</span>
                <strong>{payMethod}</strong>
              </div>
              <div className="ao-info-row">
                <span>Payment Status</span>
                <strong style={{ color: payStatus === 'PAID' ? '#15803d' : '#b45309' }}>{payStatus}</strong>
              </div>
              <div className="ao-info-row">
                <span>Taxable Net (Excl. GST)</span>
                <strong>₹ {formatInr(taxableNet)}</strong>
              </div>
              <div className="ao-info-row">
                <span>GST (18%)</span>
                <strong>₹ {formatInr(gstAmount)}</strong>
              </div>
              <div className="ao-info-row">
                <span>Shipping Fee</span>
                <strong>{shipFee > 0 ? `₹ ${formatInr(shipFee)}` : 'FREE'}</strong>
              </div>
              <div className="ao-info-row">
                <span>Hub Margin</span>
                <strong style={{ color: '#15803d' }}>₹ {formatInr(commission)}</strong>
              </div>
              <div className="ao-info-row total">
                <span>Grand Total</span>
                <strong>₹ {formatInr(totalAmt)}</strong>
              </div>
            </div>
          </div>

          <div className="ao-detail-card">
            <div className="ao-card-head">
              <Navigation size={17} color="#08267e" />
              <h3>Live Shipment Tracking</h3>
            </div>
            <div className="ao-info-list">
              <div className="ao-info-row">
                <span>Courier Partner</span>
                <strong>{tracking.courierPartner || (isPickup ? 'Regional Hub Counter' : 'Blue Dart Express')}</strong>
              </div>
              <div className="ao-info-row">
                <span>AWB / Tracking ID</span>
                <strong>{tracking.trackingNumber || ord.trackingNumber || `ATMY-${ord.orderId}`}</strong>
              </div>
              <div className="ao-info-row">
                <span>Current Location</span>
                <strong>{tracking.currentLocation || hub.hubAddress || 'Regional Hub'}</strong>
              </div>
              <div className="ao-info-row">
                <span>Estimated Delivery</span>
                <strong>{tracking.estimatedDelivery || (isPickup ? 'Direct Counter Pickup' : 'Within 2 Days')}</strong>
              </div>
              <div className="ao-info-row">
                <span>Tracking Status</span>
                <strong>{tracking.currentStatus || stUpper}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ===================== ORDERS LIST VIEW =====================
  return (
    <div className="admin-orders-page">
      <div className="ao-header-row">
        <div>
          <h2 className="content-title">Orders &amp; Hub Dispatch Overview</h2>
          <p className="content-subtitle">
            Monitor all customer orders, ordered product thumbnails, assigned receiver hubs, and full order details.
          </p>
        </div>
        <div className="ao-count-pill">
          Showing <strong>{filteredOrders.length}</strong> of <strong>{orders.length}</strong> Orders
        </div>
      </div>

      {/* 3 KPI Cards: Today's Orders, Total Orders, Pending Orders */}
      <div className="finance-kpi-grid">
        <div
          role="button"
          tabIndex={0}
          className={`finance-kpi-card kpi-card-blue ${datePreset === 'TODAY' ? 'ao-kpi-selected' : ''}`}
          style={{ cursor: 'pointer' }}
          onClick={() => {
            setDatePreset('TODAY');
            setStatusFilter('ALL');
          }}
        >
          <div className="card-top-beam beam-blue" />
          <div className="card-watermark"><Calendar size={78} /></div>
          <div className="finance-kpi-header">
            <div>
              <span className="finance-kpi-title">TODAY&apos;S ORDERS</span>
              <span className="kpi-micro-tag tag-blue">● LIVE TODAY</span>
            </div>
            <div className="finance-kpi-icon-circle blue-circle">
              <Calendar size={19} />
            </div>
          </div>
          <div className="finance-kpi-value">{orderKpis.todaysOrders}</div>
          <div className="finance-kpi-sub">
            <span className="sub-stat-pill pill-blue">Today</span>
            <span className="sub-text">Placed today across all hubs</span>
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          className={`finance-kpi-card kpi-card-purple ${datePreset === 'ALL' && statusFilter === 'ALL' ? 'ao-kpi-selected' : ''}`}
          style={{ cursor: 'pointer' }}
          onClick={() => {
            setDatePreset('ALL');
            setStatusFilter('ALL');
          }}
        >
          <div className="card-top-beam beam-purple" />
          <div className="card-watermark"><Package size={78} /></div>
          <div className="finance-kpi-header">
            <div>
              <span className="finance-kpi-title">TOTAL ORDERS</span>
              <span className="kpi-micro-tag tag-purple">ALL-TIME VOLUME</span>
            </div>
            <div className="finance-kpi-icon-circle purple-circle">
              <Package size={19} />
            </div>
          </div>
          <div className="finance-kpi-value">{orderKpis.totalOrders}</div>
          <div className="finance-kpi-sub">
            <span className="sub-stat-pill pill-purple">All Hubs</span>
            <span className="sub-text">All-time customer orders</span>
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          className={`finance-kpi-card kpi-card-amber ${statusFilter === 'PLACED' ? 'ao-kpi-selected' : ''}`}
          style={{ cursor: 'pointer' }}
          onClick={() => {
            setDatePreset('ALL');
            setStatusFilter('PLACED');
          }}
        >
          <div className="card-top-beam beam-amber" />
          <div className="card-watermark"><Clock size={78} /></div>
          <div className="finance-kpi-header">
            <div>
              <span className="finance-kpi-title">PENDING ORDERS</span>
              <span className="kpi-micro-tag tag-amber">ACTION NEEDED</span>
            </div>
            <div className="finance-kpi-icon-circle amber-circle">
              <Clock size={19} />
            </div>
          </div>
          <div className="finance-kpi-value">{orderKpis.pendingOrders}</div>
          <div className="finance-kpi-sub">
            <span className="sub-stat-pill pill-amber">In Progress</span>
            <span className="sub-text">Awaiting delivery or pickup</span>
          </div>
        </div>
      </div>

      {/* Status Tabs */}
      <div className="ao-status-tabs">
        {[
          { id: 'ALL', label: 'All Orders', count: orders.length },
          { id: 'PLACED', label: 'Placed', count: orders.filter((o) => String(o.orderStatus || '').toUpperCase() === 'PLACED').length },
          { id: 'PROCESSING', label: 'Processing', count: orders.filter((o) => ['PROCESSING', 'PREPARING'].includes(String(o.orderStatus || '').toUpperCase())).length },
          { id: 'ACTIVE_DISPATCH', label: 'Shipped / Ready', count: orders.filter((o) => ['SHIPPED', 'OUT_FOR_DELIVERY', 'READY_FOR_PICKUP'].includes(String(o.orderStatus || '').toUpperCase())).length },
          { id: 'DELIVERED', label: 'Delivered', count: orders.filter((o) => isDeliveredStatus(o)).length },
          { id: 'CANCELLED', label: 'Cancelled', count: orders.filter((o) => String(o.orderStatus || '').toUpperCase().includes('CANCEL')).length },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`ao-status-tab ${statusFilter === tab.id ? 'active' : ''}`}
            onClick={() => setStatusFilter(tab.id)}
          >
            <span>{tab.label}</span>
            <span className="ao-tab-badge">{tab.count}</span>
          </button>
        ))}
      </div>

      {/* Comprehensive Filter Bar (Search, Hub, Order Type, Date, Price) */}
      <div className="ao-filters-card">
        <div className="ao-filters-top">
          <div className="ao-search-box">
            <Search size={16} color="#64748b" />
            <input
              type="text"
              placeholder="Search Order ID, Customer, Product, Phone, or PIN..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery ? (
              <button type="button" className="ao-clear-x" onClick={() => setSearchQuery('')}>
                <X size={14} />
              </button>
            ) : null}
          </div>

          {hasActiveFilters ? (
            <button type="button" className="ao-reset-btn" onClick={resetFilters}>
              <RotateCcw size={14} />
              <span>Clear Filters</span>
            </button>
          ) : null}
        </div>

        <div className="ao-filters-grid">
          {/* Filter by Hub */}
          <div className="ao-filter-field">
            <label>
              <Building2 size={13} /> Receiver Hub
            </label>
            <select value={hubFilter} onChange={(e) => setHubFilter(e.target.value)}>
              <option value="ALL">All Hubs ({hubOptions.length})</option>
              {hubOptions.map((h) => (
                <option key={h.key} value={h.key}>
                  {h.label}
                </option>
              ))}
            </select>
          </div>

          {/* Filter by Order Type */}
          <div className="ao-filter-field">
            <label>
              <Truck size={13} /> Order Type
            </label>
            <select value={orderTypeFilter} onChange={(e) => setOrderTypeFilter(e.target.value)}>
              <option value="ALL">All Types</option>
              <option value="HOME_DELIVERY">Home Delivery (Courier)</option>
              <option value="STORE_PICKUP">Store Pickup (Hub Counter)</option>
            </select>
          </div>

          {/* Filter by Date */}
          <div className="ao-filter-field">
            <label>
              <Calendar size={13} /> Date Range
            </label>
            <select value={datePreset} onChange={(e) => setDatePreset(e.target.value)}>
              <option value="ALL">All Dates</option>
              <option value="TODAY">Today</option>
              <option value="LAST_7_DAYS">Last 7 Days</option>
              <option value="LAST_30_DAYS">Last 30 Days</option>
            </select>
          </div>

          {/* Filter by Price */}
          <div className="ao-filter-field">
            <label>
              <IndianRupee size={13} /> Order Price
            </label>
            <select value={priceRange} onChange={(e) => setPriceRange(e.target.value)}>
              <option value="ALL">All Prices</option>
              <option value="UNDER_1000">Under ₹ 1,000</option>
              <option value="1000_5000">₹ 1,000 – ₹ 5,000</option>
              <option value="5000_15000">₹ 5,000 – ₹ 15,000</option>
              <option value="ABOVE_15000">Above ₹ 15,000</option>
            </select>
          </div>

          {/* Custom From / To Date */}
          <div className="ao-filter-field">
            <label>From Date</label>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </div>

          <div className="ao-filter-field">
            <label>To Date</label>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="ao-table-card">
        <div className="ao-table-scroll">
          <table className="ao-table">
            <thead>
              <tr>
                <th>ORDER &amp; TYPE</th>
                <th>ORDERED PRODUCTS</th>
                <th>CUSTOMER</th>
                <th>RECEIVER HUB</th>
                <th style={{ textAlign: 'right' }}>AMOUNT &amp; PAYMENT</th>
                <th style={{ textAlign: 'center' }}>STATUS</th>
                <th style={{ textAlign: 'right' }}>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="ao-empty-cell">
                    No orders match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((ord) => {
                  const isPickup = isStorePickupOrder(ord);
                  const cust = getCustomerDisplay(ord);
                  const stUpper = String(ord.orderStatus || 'PLACED').toUpperCase();
                  const isDelivered = isDeliveredStatus(ord);
                  const isCancelled = stUpper.includes('CANCEL') || stUpper.includes('REFUND');
                  const payStatus = getEffectivePaymentStatus(ord);
                  const payMethod = String(ord.paymentMethod || 'ONLINE_UPI').replace(/_/g, ' ');
                  const items = Array.isArray(ord.items) ? ord.items : [];
                  const firstItem = items[0] || {};
                  const extraCount = Math.max(0, items.length - 1);
                  const hub = resolveOrderHub(ord);

                  return (
                    <tr key={ord.orderId}>
                      <td>
                        <div className="ao-order-id">#{ord.orderId}</div>
                        <div className="ao-order-date">{formatDate(ord.createdAt)}</div>
                        <span className={`ao-type-badge small ${isPickup ? 'pickup' : 'delivery'}`}>
                          {isPickup ? <Store size={11} /> : <Truck size={11} />}
                          {isPickup ? 'Hub Pickup' : 'Home Delivery'}
                        </span>
                      </td>

                      <td>
                        <div className="ao-prod-cell">
                          <img
                            src={resolveItemImage(firstItem)}
                            alt={firstItem.productName || firstItem.name || 'Product'}
                            className="ao-prod-img"
                            onError={(e) => {
                              e.currentTarget.src = FALLBACK_IMG;
                            }}
                          />
                          <div className="ao-prod-text">
                            <span className="ao-prod-name">
                              {firstItem.productName || firstItem.name || 'Atomy Order'}
                            </span>
                            <span className="ao-prod-sub">
                              {items.length > 0
                                ? `Qty ${firstItem.quantity ?? firstItem.qty ?? 1}${extraCount > 0 ? ` • +${extraCount} more item${extraCount > 1 ? 's' : ''}` : ''}`
                                : '1 item'}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="ao-cust-name">{cust.primaryName}</div>
                        <div className="ao-cust-sub">{cust.email}</div>
                        <div className="ao-cust-sub">{cust.phone}</div>
                      </td>

                      <td>
                        <div className="ao-hub-name">{hub.hubName}</div>
                        <div className="ao-hub-sub">
                          PIN {hub.hubPin}{hub.hubId ? ` • ${hub.hubId}` : ''}
                        </div>
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <div className="ao-amt">₹ {formatInr(ord.totalAmount)}</div>
                        <div className="ao-pay-line">
                          {payMethod}{' '}
                          <span className={`ao-pay-tag ${payStatus === 'PAID' ? 'paid' : 'pending'}`}>
                            ({payStatus})
                          </span>
                        </div>
                      </td>

                      <td style={{ textAlign: 'center' }}>
                        <span
                          className={`ao-status-pill ${
                            isDelivered ? 'delivered' : isCancelled ? 'cancelled' : 'active'
                          }`}
                        >
                          {stUpper}
                        </span>
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="ao-overview-btn"
                          onClick={() => setSelectedOrder(ord)}
                        >
                          <Eye size={14} />
                          <span>Overview</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
