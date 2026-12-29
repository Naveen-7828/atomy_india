import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  X,
  Eye,
  ArrowLeft,
  Building2,
  User,
  Phone,
  Mail,
  MapPin,
  Package,
  Calendar,
  IndianRupee,
  CreditCard,
  CheckCircle2,
  Receipt,
  RefreshCw,
  FileText,
} from 'lucide-react';
import {
  fetchWarehousePurchases,
  fetchDistributorList,
  fetchCentralHubLocation,
  updateCentralHubLocation,
  updateWarehousePurchasePickup,
} from '../../services/distributorService';
import DeliveryChallanModal from '../Distributor/DeliveryChallanModal';
import './FinanceSettlementPage.css';
import './AdminDistributorOrdersPage.css';
import CustomDropdown from '../common/CustomDropdown';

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

export default function AdminDistributorOrdersPage({ distributors = [] }) {
  const [orders, setOrders] = useState([]);
  const [loadedDistributors, setLoadedDistributors] = useState(distributors || []);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [hubFilter, setHubFilter] = useState('ALL');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [challanOrder, setChallanOrder] = useState(null);
  const [centralHubCfg, setCentralHubCfg] = useState({
    centralHubName: 'Atomy India Central Hub (Gurugram)',
    centralHubLocation: 'Plot 42, Sector 18, Udyog Vihar Phase IV, Gurugram, Haryana - 122015',
    centralHubTimings: 'Mon - Sat, 9:30 AM - 6:30 PM',
    centralHubContact: '+91 1800-120-2866',
  });
  const [editingHubCfg, setEditingHubCfg] = useState(false);
  const [savingHubCfg, setSavingHubCfg] = useState(false);
  const [orderPickupForm, setOrderPickupForm] = useState({
    centralHubName: '',
    centralHubLocation: '',
    centralHubTimings: '',
    centralHubContact: '',
    pickupStatus: 'READY_FOR_PICKUP',
    pickupNotes: '',
  });
  const [savingOrderPickup, setSavingOrderPickup] = useState(false);
  const [pickupBannerMsg, setPickupBannerMsg] = useState('');

  const loadOrders = async () => {
    setLoading(true);
    try {
      const [poList, distRes, hubCfgRes] = await Promise.all([
        fetchWarehousePurchases(),
        Array.isArray(distributors) && distributors.length > 0
          ? Promise.resolve(distributors)
          : fetchDistributorList(),
        fetchCentralHubLocation().catch(() => null),
      ]);
      setOrders(Array.isArray(poList) ? poList : []);
      if (Array.isArray(distRes)) setLoadedDistributors(distRes);
      if (hubCfgRes && hubCfgRes.centralHubLocation) {
        setCentralHubCfg(hubCfgRes);
      }
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedOrder) {
      setOrderPickupForm({
        centralHubName: selectedOrder.centralHubName || centralHubCfg.centralHubName || '',
        centralHubLocation: selectedOrder.centralHubLocation || centralHubCfg.centralHubLocation || '',
        centralHubTimings: selectedOrder.centralHubTimings || centralHubCfg.centralHubTimings || '',
        centralHubContact: selectedOrder.centralHubContact || centralHubCfg.centralHubContact || '',
        pickupStatus: selectedOrder.pickupStatus || 'READY_FOR_PICKUP',
        pickupNotes: selectedOrder.pickupNotes || '',
      });
      setPickupBannerMsg('');
    }
  }, [selectedOrder]);

  const handleSaveDefaultCentralHub = async (e) => {
    e.preventDefault();
    if (!centralHubCfg.centralHubLocation.trim()) return;
    setSavingHubCfg(true);
    try {
      const saved = await updateCentralHubLocation(centralHubCfg);
      setCentralHubCfg(saved);
      setEditingHubCfg(false);
      setPickupBannerMsg('Default Central Hub pickup location updated for all new distributor orders.');
    } catch (err) {
      setPickupBannerMsg(err.message || 'Failed to update Central Hub location');
    } finally {
      setSavingHubCfg(false);
    }
  };

  const handleSaveOrderPickup = async (e) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setSavingOrderPickup(true);
    setPickupBannerMsg('');
    try {
      const updated = await updateWarehousePurchasePickup(
        selectedOrder.purchaseOrderId || selectedOrder.id,
        orderPickupForm
      );
      setOrders((prev) =>
        prev.map((o) =>
          (o.purchaseOrderId || o.id) === (updated.purchaseOrderId || updated.id) ? { ...o, ...updated } : o
        )
      );
      setSelectedOrder((prev) => (prev ? { ...prev, ...updated } : prev));
      setPickupBannerMsg('Central Hub pickup location & status saved!');
    } catch (err) {
      setPickupBannerMsg(err.message || 'Failed to save pickup details');
    } finally {
      setSavingOrderPickup(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  useEffect(() => {
    if (Array.isArray(distributors) && distributors.length > 0) {
      setLoadedDistributors(distributors);
    }
  }, [distributors]);

  const distMap = useMemo(() => {
    const m = new Map();
    (loadedDistributors || []).forEach((d) => {
      if (d?.distributorId) m.set(String(d.distributorId), d);
      if (d?.id) m.set(String(d.id), d);
    });
    return m;
  }, [loadedDistributors]);

  const enrichedOrders = useMemo(() => {
    return (orders || []).map((po) => {
      const dist = distMap.get(String(po.distributorId || '')) || {};
      const fullAddress =
        [dist.address || dist.hubAddress || dist.street, dist.city, dist.state, dist.primaryPincode || po.primaryPincode]
          .filter(Boolean)
          .join(', ') || 'Address on file';
      const items = Array.isArray(po.items) ? po.items : [];
      const totalUnits = items.reduce((s, it) => s + Number(it.quantity || 0), 0);
      return {
        ...po,
        hubName: po.hubName || dist.businessName || 'Regional Hub',
        distributorName: po.distributorName || dist.contactPerson || dist.ownerName || 'Hub Distributor',
        phone: dist.phone || dist.mobile || '—',
        email: dist.email || '—',
        pincode: po.primaryPincode || dist.primaryPincode || '—',
        address: fullAddress,
        items,
        totalUnits,
      };
    });
  }, [orders, distMap]);

  const hubOptions = useMemo(() => {
    const s = new Set(enrichedOrders.map((o) => o.hubName).filter(Boolean));
    return Array.from(s).sort();
  }, [enrichedOrders]);

  const kpis = useMemo(() => {
    const totalOrders = enrichedOrders.length;
    const totalUnits = enrichedOrders.reduce((s, o) => s + o.totalUnits, 0);
    const totalAmount = enrichedOrders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
    return { totalOrders, totalUnits, totalAmount };
  }, [enrichedOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedOrders.filter((o) => {
      if (hubFilter !== 'ALL' && o.hubName !== hubFilter) return false;
      if (methodFilter !== 'ALL' && String(o.paymentMethod || '').toUpperCase() !== methodFilter) return false;
      if (!q) return true;
      const itemNames = o.items.map((it) => `${it.productName || ''} ${it.productId || ''}`).join(' ');
      const hay = [
        o.purchaseOrderId,
        o.hubName,
        o.distributorName,
        o.pincode,
        o.paymentReference,
        itemNames,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [enrichedOrders, searchQuery, hubFilter, methodFilter]);

  // ===================== OVERVIEW DETAIL PAGE =====================
  if (selectedOrder) {
    return (
      <div className="ado-page">
        <div className="ado-detail-topbar">
          <button
            type="button"
            className="ado-back-btn"
            onClick={() => setSelectedOrder(null)}
          >
            <ArrowLeft size={16} />
            <span>Back to Distributor Orders</span>
          </button>
          <div className="ado-detail-badges">
            <button
              type="button"
              className="ado-back-btn"
              onClick={() => setChallanOrder(selectedOrder)}
            >
              <FileText size={15} />
              <span>View / Print Challan &amp; Deposit Receipt</span>
            </button>
            <span className="ado-badge-paid">
              <CheckCircle2 size={14} /> {selectedOrder.paymentStatus || 'PAID'}
            </span>
            <span className="ado-badge-status">{selectedOrder.status || 'COMPLETED'}</span>
          </div>
        </div>

        <div className="ado-detail-header">
          <div>
            <h2 className="content-title">Distributor Order Overview · {selectedOrder.purchaseOrderId}</h2>
            <p className="content-subtitle">
              Consigned on {formatDate(selectedOrder.purchasedAt)} · {selectedOrder.totalUnits} units under Delivery Challan DC-{selectedOrder.purchaseOrderId}
            </p>
          </div>
          <div className="ado-detail-grand-total">
            <span>Refundable Stock Deposit</span>
            <strong>₹{formatInr(selectedOrder.totalAmount)}</strong>
          </div>
        </div>

        <div className="ado-detail-grid">
          {/* Hub & Distributor Details */}
          <div className="ado-detail-card">
            <h3>
              <Building2 size={17} />
              <span>Hub &amp; Distributor Details</span>
            </h3>
            <div className="ado-kv-list">
              <div className="ado-kv">
                <span>Hub Name</span>
                <strong>{selectedOrder.hubName}</strong>
              </div>
              <div className="ado-kv">
                <span>Distributor ID</span>
                <strong>{selectedOrder.distributorId || '—'}</strong>
              </div>
              <div className="ado-kv">
                <span>Distributor Name</span>
                <strong>
                  <User size={13} /> {selectedOrder.distributorName}
                </strong>
              </div>
              <div className="ado-kv">
                <span>Phone</span>
                <strong>
                  <Phone size={13} /> {selectedOrder.phone}
                </strong>
              </div>
              <div className="ado-kv">
                <span>Email</span>
                <strong>
                  <Mail size={13} /> {selectedOrder.email}
                </strong>
              </div>
              <div className="ado-kv">
                <span>Hub Address</span>
                <strong style={{ maxWidth: '65%', textAlign: 'right' }}>
                  <MapPin size={13} /> {selectedOrder.address}
                </strong>
              </div>
            </div>
          </div>

          {/* Payment & Transaction Details */}
          <div className="ado-detail-card">
            <h3>
              <Receipt size={17} />
              <span>Payment &amp; Settlement Details</span>
            </h3>
            <div className="ado-kv-list">
              <div className="ado-kv">
                <span>Delivery Challan No.</span>
                <strong>DC-{selectedOrder.purchaseOrderId}</strong>
              </div>
              <div className="ado-kv">
                <span>Stock Deposit Receipt</span>
                <strong>SDR-{selectedOrder.paymentReference || selectedOrder.purchaseOrderId}</strong>
              </div>
              <div className="ado-kv">
                <span>Tax / Movement Mode</span>
                <strong>Consignment Challan (No B2B GST)</strong>
              </div>
              <div className="ado-kv">
                <span>Payment Method</span>
                <strong>
                  <CreditCard size={13} /> {String(selectedOrder.paymentMethod || 'ONLINE_UPI').replace(/_/g, ' ')}
                </strong>
              </div>
              <div className="ado-kv">
                <span>Payment Status</span>
                <strong style={{ color: '#047857' }}>{selectedOrder.paymentStatus || 'PAID'}</strong>
              </div>
              <div className="ado-kv">
                <span>Total Items / Units</span>
                <strong>
                  {selectedOrder.items.length} products ({selectedOrder.totalUnits} units)
                </strong>
              </div>
              <div className="ado-kv ado-kv-total">
                <span>Refundable Stock Deposit (DP)</span>
                <strong>₹{formatInr(selectedOrder.totalAmount)}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Central Hub Direct Pickup Management Card */}
        <div className="ado-detail-card" style={{ marginTop: 16 }}>
          <h3>
            <MapPin size={17} />
            <span>Direct Central Hub Pickup Location &amp; Status</span>
          </h3>
          <p style={{ fontSize: 12.5, color: '#475569', margin: '0 0 12px' }}>
            Distributor orders are fulfilled by <strong>Direct Central Hub Pickup Only</strong>. Pickup Code:{' '}
            <strong>{selectedOrder.pickupCode || 'PKP-HUB'}</strong>
          </p>
          {pickupBannerMsg && (
            <div style={{ marginBottom: 12, padding: '8px 12px', borderRadius: 8, background: '#ecfdf5', color: '#065f46', fontSize: 12.5, fontWeight: 600 }}>
              {pickupBannerMsg}
            </div>
          )}
          <form onSubmit={handleSaveOrderPickup} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <div>
              <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#475569', marginBottom: 4 }}>Central Hub Name</label>
              <input
                type="text"
                value={orderPickupForm.centralHubName}
                onChange={(e) => setOrderPickupForm((p) => ({ ...p, centralHubName: e.target.value }))}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#475569', marginBottom: 4 }}>Pickup Status</label>
              <select
                value={orderPickupForm.pickupStatus}
                onChange={(e) => setOrderPickupForm((p) => ({ ...p, pickupStatus: e.target.value }))}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, background: '#fff' }}
              >
                <option value="PREPARING">PREPARING</option>
                <option value="READY_FOR_PICKUP">READY FOR PICKUP</option>
                <option value="PICKED_UP">PICKED UP</option>
              </select>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#475569', marginBottom: 4 }}>Central Hub Pickup Address</label>
              <input
                type="text"
                required
                value={orderPickupForm.centralHubLocation}
                onChange={(e) => setOrderPickupForm((p) => ({ ...p, centralHubLocation: e.target.value }))}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#475569', marginBottom: 4 }}>Pickup Timings</label>
              <input
                type="text"
                value={orderPickupForm.centralHubTimings}
                onChange={(e) => setOrderPickupForm((p) => ({ ...p, centralHubTimings: e.target.value }))}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#475569', marginBottom: 4 }}>Central Hub Contact</label>
              <input
                type="text"
                value={orderPickupForm.centralHubContact}
                onChange={(e) => setOrderPickupForm((p) => ({ ...p, centralHubContact: e.target.value }))}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="ado-overview-btn" disabled={savingOrderPickup}>
                <CheckCircle2 size={14} />
                <span>{savingOrderPickup ? 'Saving...' : 'Save Central Hub Pickup Details'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Ordered Products Breakdown */}
        <div className="ado-table-wrap">
          <div className="ado-table-title">
            <Package size={17} />
            <span>Ordered Products ({selectedOrder.items.length})</span>
          </div>
          <table className="ado-table">
            <thead>
              <tr>
                <th>PRODUCT</th>
                <th>PRODUCT ID</th>
                <th style={{ textAlign: 'center' }}>QUANTITY</th>
                <th style={{ textAlign: 'right' }}>UNIT BUY PRICE (DP)</th>
                <th style={{ textAlign: 'right' }}>LINE TOTAL</th>
              </tr>
            </thead>
            <tbody>
              {selectedOrder.items.map((it, idx) => (
                <tr key={idx}>
                  <td>
                    <div className="ado-prod-cell">
                      <img
                        src={it.productImage || FALLBACK_IMG}
                        alt={it.productName}
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_IMG;
                        }}
                      />
                      <strong>{it.productName}</strong>
                    </div>
                  </td>
                  <td>{it.productId}</td>
                  <td style={{ textAlign: 'center', fontWeight: 700 }}>{it.quantity}</td>
                  <td style={{ textAlign: 'right' }}>₹{formatInr(it.unitDpPrice)}</td>
                  <td style={{ textAlign: 'right', fontWeight: 800, color: '#08267e' }}>
                    ₹{formatInr(it.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {challanOrder && (
          <DeliveryChallanModal
            order={challanOrder}
            onClose={() => setChallanOrder(null)}
          />
        )}
      </div>
    );
  }

  // ===================== LIST VIEW =====================
  return (
    <div className="ado-page">
      <div className="ado-header-row">
        <div>
          <h2 className="content-title">Distributor Warehouse Orders</h2>
          <p className="content-subtitle">
            Monitor all stock purchase orders placed by regional hubs, ordered product quantities, and DP payments received.
          </p>
        </div>

        <button type="button" className="ado-refresh-btn" onClick={loadOrders} disabled={loading}>
          <RefreshCw size={15} />
          <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
        </button>
      </div>

      {/* Default Central Hub Direct Pickup Location Banner */}
      <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 12, padding: '14px 16px', marginBottom: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, color: '#08267e', fontSize: 14 }}>
              <MapPin size={16} />
              <span>Central Hub Direct Pickup Location (All Distributor Orders)</span>
            </div>
            <div style={{ fontSize: 13, color: '#334155', marginTop: 4 }}>
              <strong>{centralHubCfg.centralHubName}</strong> — {centralHubCfg.centralHubLocation}
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
              Timings: {centralHubCfg.centralHubTimings} · Contact: {centralHubCfg.centralHubContact}
            </div>
          </div>
          <button
            type="button"
            className="ado-back-btn"
            onClick={() => setEditingHubCfg((v) => !v)}
          >
            <MapPin size={14} />
            <span>{editingHubCfg ? 'Close Editor' : 'Edit Central Hub Location'}</span>
          </button>
        </div>
        {pickupBannerMsg && !selectedOrder && (
          <div style={{ marginTop: 10, padding: '8px 12px', borderRadius: 8, background: '#ecfdf5', color: '#065f46', fontSize: 12.5, fontWeight: 600 }}>
            {pickupBannerMsg}
          </div>
        )}
        {editingHubCfg && (
          <form onSubmit={handleSaveDefaultCentralHub} style={{ marginTop: 12, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            <input
              type="text"
              placeholder="Central Hub Name"
              value={centralHubCfg.centralHubName}
              onChange={(e) => setCentralHubCfg((p) => ({ ...p, centralHubName: e.target.value }))}
              style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
            />
            <input
              type="text"
              placeholder="Timings (e.g. Mon - Sat, 9:30 AM - 6:30 PM)"
              value={centralHubCfg.centralHubTimings}
              onChange={(e) => setCentralHubCfg((p) => ({ ...p, centralHubTimings: e.target.value }))}
              style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
            />
            <input
              type="text"
              placeholder="Contact Number"
              value={centralHubCfg.centralHubContact}
              onChange={(e) => setCentralHubCfg((p) => ({ ...p, centralHubContact: e.target.value }))}
              style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
            />
            <input
              type="text"
              required
              placeholder="Full Central Hub Pickup Address"
              value={centralHubCfg.centralHubLocation}
              onChange={(e) => setCentralHubCfg((p) => ({ ...p, centralHubLocation: e.target.value }))}
              style={{ gridColumn: '1 / -1', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
            />
            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="ado-overview-btn" disabled={savingHubCfg}>
                <CheckCircle2 size={14} />
                <span>{savingHubCfg ? 'Saving...' : 'Save Central Hub Location'}</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* KPI Cards */}
      <div className="finance-kpi-grid">
        <div className="finance-kpi-card kpi-card-indigo">
          <div className="card-top-beam beam-indigo" />
          <div className="card-watermark"><Package size={78} /></div>
          <div className="finance-kpi-header">
            <div>
              <span className="finance-kpi-title">DISTRIBUTOR ORDERS</span>
              <span className="kpi-micro-tag tag-indigo">HUB PURCHASES</span>
            </div>
            <div className="finance-kpi-icon-circle indigo-circle">
              <Package size={19} />
            </div>
          </div>
          <div className="finance-kpi-value">{kpis.totalOrders}</div>
          <div className="finance-kpi-sub">
            <span className="sub-stat-pill pill-indigo">{hubOptions.length} hubs</span>
            <span className="sub-text">Warehouse stock orders placed</span>
          </div>
        </div>

        <div className="finance-kpi-card kpi-card-blue">
          <div className="card-top-beam beam-blue" />
          <div className="card-watermark"><Building2 size={78} /></div>
          <div className="finance-kpi-header">
            <div>
              <span className="finance-kpi-title">TOTAL UNITS STOCKED</span>
              <span className="kpi-micro-tag tag-blue">QUANTITY</span>
            </div>
            <div className="finance-kpi-icon-circle blue-circle">
              <Building2 size={19} />
            </div>
          </div>
          <div className="finance-kpi-value">{kpis.totalUnits.toLocaleString('en-IN')}</div>
          <div className="finance-kpi-sub">
            <span className="sub-stat-pill pill-blue">Dispatched</span>
            <span className="sub-text">Units transferred to hub inventories</span>
          </div>
        </div>

        <div className="finance-kpi-card kpi-card-emerald">
          <div className="card-top-beam beam-emerald" />
          <div className="card-watermark"><IndianRupee size={78} /></div>
          <div className="finance-kpi-header">
            <div>
              <span className="finance-kpi-title">TOTAL AMOUNT RECEIVED</span>
              <span className="kpi-micro-tag tag-emerald">PAID BY HUBS</span>
            </div>
            <div className="finance-kpi-icon-circle emerald-circle">
              <IndianRupee size={19} />
            </div>
          </div>
          <div className="finance-kpi-value">
            <span className="finance-currency-symbol">₹</span>
            {formatInr(kpis.totalAmount)}
          </div>
          <div className="finance-kpi-sub">
            <span className="sub-stat-pill pill-emerald">Incl. GST</span>
            <span className="sub-text">Collected from hub stock purchases</span>
          </div>
        </div>
      </div>

      {/* Filter Strip */}
      <div className="ado-filter-bar">
        <div className="ado-search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search PO ID, hub name, distributor, product, or ref..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button type="button" className="ado-clear-btn" onClick={() => setSearchQuery('')}>
              <X size={14} />
            </button>
          )}
        </div>

        <CustomDropdown
          value={hubFilter}
          onChange={(val) => setHubFilter(val)}
          options={[
            { value: 'ALL', label: `All Hubs (${hubOptions.length})` },
            ...hubOptions.map((h) => ({ value: h, label: h }))
          ]}
          style={{ minWidth: '180px' }}
        />

        <CustomDropdown
          value={methodFilter}
          onChange={(val) => setMethodFilter(val)}
          options={[
            { value: 'ALL', label: 'All Payment Methods' },
            { value: 'ONLINE_UPI', label: 'Online / UPI' },
            { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
            { value: 'CARD', label: 'Card' }
          ]}
          style={{ minWidth: '185px' }}
        />
      </div>

      {/* Orders Table */}
      <div className="ado-table-wrap">
        <table className="ado-table">
          <thead>
            <tr>
              <th>PURCHASE ORDER</th>
              <th>HUB NAME &amp; DISTRIBUTOR</th>
              <th>ORDERED PRODUCTS</th>
              <th style={{ textAlign: 'right' }}>AMOUNT &amp; PAYMENT</th>
              <th style={{ textAlign: 'center' }}>OVERVIEW</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="ado-empty-cell">
                  Loading distributor warehouse orders...
                </td>
              </tr>
            ) : filteredOrders.length === 0 ? (
              <tr>
                <td colSpan={5} className="ado-empty-cell">
                  No distributor warehouse orders found.
                </td>
              </tr>
            ) : (
              filteredOrders.map((ord) => (
                <tr key={ord.purchaseOrderId || ord.id}>
                  <td>
                    <div className="ado-po-id">{ord.purchaseOrderId}</div>
                    <div className="ado-sub-text">
                      <Calendar size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                      {formatDate(ord.purchasedAt)}
                    </div>
                  </td>
                  <td>
                    <div className="ado-hub-name">{ord.hubName}</div>
                    <div className="ado-sub-text">
                      {ord.distributorName} · PIN {ord.pincode}
                    </div>
                    <div className="ado-sub-text" style={{ color: '#0369a1', fontWeight: 600, marginTop: 2 }}>
                      <MapPin size={11} style={{ marginRight: 3, verticalAlign: 'middle' }} />
                      Pickup: {String(ord.pickupStatus || 'READY_FOR_PICKUP').replace(/_/g, ' ')} · {ord.pickupCode || 'PKP'}
                    </div>
                  </td>
                  <td>
                    <div className="ado-items-preview">
                      {ord.items.slice(0, 2).map((it, idx) => (
                        <div key={idx} className="ado-item-chip">
                          <img
                            src={it.productImage || FALLBACK_IMG}
                            alt={it.productName}
                            onError={(e) => {
                              e.currentTarget.src = FALLBACK_IMG;
                            }}
                          />
                          <span>
                            {it.productName} <strong>× {it.quantity}</strong>
                          </span>
                        </div>
                      ))}
                      {ord.items.length > 2 && (
                        <span className="ado-more-items">+{ord.items.length - 2} more item(s)</span>
                      )}
                    </div>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div className="ado-amount">₹{formatInr(ord.totalAmount)}</div>
                    <div className="ado-sub-text">
                      {String(ord.paymentMethod || 'ONLINE_UPI').replace(/_/g, ' ')} ·{' '}
                      <strong style={{ color: '#047857' }}>{ord.paymentStatus || 'PAID'}</strong>
                    </div>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <button
                      type="button"
                      className="ado-overview-btn"
                      onClick={() => setSelectedOrder(ord)}
                    >
                      <Eye size={14} />
                      <span>Overview</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
