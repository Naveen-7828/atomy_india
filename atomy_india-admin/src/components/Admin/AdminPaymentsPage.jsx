import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  X,
  Eye,
  IndianRupee,
  CheckCircle2,
  Clock,
  RotateCcw,
  Download,
  Building2,
  User,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Wallet,
  ShieldCheck,
  Send,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import {
  fetchDistributorList,
  fetchWarehouseCatalog,
  fetchWarehousePurchases,
} from '../../services/distributorService';
import './FinanceSettlementPage.css';
import './AdminPaymentsPage.css';
import CustomDropdown from '../common/CustomDropdown';

const PAYOUT_STORAGE_KEY = 'atomy_hub_payout_settlements';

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

function getOrderTimestamp(order) {
  const raw = order?.createdAt || order?.orderDate || order?.updatedAt;
  if (!raw) return 0;
  const t = new Date(raw).getTime();
  return Number.isNaN(t) ? 0 : t;
}

function getCustomerDisplay(order) {
  const email = String(order?.customerEmail || '').trim();
  const phone = String(order?.customerPhone || '').trim();
  const rawName = String(order?.customerName || '').trim();
  const recipient = String(order?.recipientName || '').trim();
  const isNameEmail =
    !rawName || rawName.includes('@') || rawName.toLowerCase() === email.toLowerCase();
  const primaryName = !isNameEmail
    ? rawName
    : recipient && !recipient.includes('@')
      ? recipient
      : email
        ? email.split('@')[0]
        : 'Atomy Customer';
  return { primaryName, email: email || '—', phone: phone || '—' };
}

export default function AdminPaymentsPage({
  orders = [],
  tickets = [],
  distributors = [],
  onProcessRefund,
  onInspectOrder,
}) {
  // Sub-tabs: 'payouts' | 'refunds' | 'history'
  const [activeSubTab, setActiveSubTab] = useState('payouts');
  // Payout cycle: 'WEEKLY' | 'MONTHLY' | 'ALL'
  const [payoutCycle, setPayoutCycle] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [refundFilter, setRefundFilter] = useState('ALL'); // 'ALL' | 'REFUNDED' | 'CANCELLED' | 'REPLACEMENT'
  const [hubFilter, setHubFilter] = useState('ALL');

  const [loadedDistributors, setLoadedDistributors] = useState(distributors || []);
  const [warehouseCatalog, setWarehouseCatalog] = useState([]);
  const [warehousePurchases, setWarehousePurchases] = useState([]);
  const [payoutModalHub, setPayoutModalHub] = useState(null);
  const [payoutAmountInput, setPayoutAmountInput] = useState('');
  const [payoutMode, setPayoutMode] = useState('NEFT / Bank Transfer');
  const [payoutRefInput, setPayoutRefInput] = useState('');
  const [payoutNotes, setPayoutNotes] = useState('');

  const [settlements, setSettlements] = useState(() => {
    try {
      const raw = localStorage.getItem(PAYOUT_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    Promise.all([
      fetchWarehouseCatalog().catch(() => []),
      fetchWarehousePurchases().catch(() => []),
    ]).then(([catList, purList]) => {
      if (Array.isArray(catList)) setWarehouseCatalog(catList);
      if (Array.isArray(purList)) setWarehousePurchases(purList);
    });
  }, []);

  const dpLookup = useMemo(() => {
    const byId = new Map();
    const byName = new Map();
    (warehouseCatalog || []).forEach((p) => {
      const dp = Number(p.dpPrice || p.price || 0);
      if (p.id && dp > 0) byId.set(String(p.id).trim().toLowerCase(), dp);
      if (p.name && dp > 0) byName.set(String(p.name).trim().toLowerCase(), dp);
    });
    return { byId, byName };
  }, [warehouseCatalog]);

  useEffect(() => {
    if (Array.isArray(distributors) && distributors.length > 0) {
      setLoadedDistributors(distributors);
      return;
    }
    fetchDistributorList()
      .then((list) => {
        if (Array.isArray(list)) setLoadedDistributors(list);
      })
      .catch(() => { });
  }, [distributors]);

  const saveSettlements = (next) => {
    setSettlements(next);
    try {
      localStorage.setItem(PAYOUT_STORAGE_KEY, JSON.stringify(next));
    } catch { }
  };

  // Build primary hubs map + alias lookup + sub-distributor-to-primary-hub mapping
  const { primaryHubs, subToPrimaryMap, hubAliasMap } = useMemo(() => {
    const hubs = new Map();
    const subMap = new Map();
    const aliasMap = new Map();

    (loadedDistributors || []).forEach((d) => {
      if (!d) return;
      const role = String(d.distributorRole || '').toUpperCase();
      const id = String(d.distributorId || d.id || '');
      if (role === 'SUB_DISTRIBUTOR' && d.parentHubId) {
        subMap.set(id, String(d.parentHubId));
        if (d.id) subMap.set(String(d.id), String(d.parentHubId));
        if (d.businessName) subMap.set(d.businessName.toLowerCase(), String(d.parentHubId));
        return;
      }
      if (!id) return;
      const fullAddr = [d.address || d.hubAddress || d.street, d.city, d.state, d.primaryPincode]
        .filter(Boolean)
        .join(', ');
      const hubName = d.businessName || d.hubName || 'Atomy Regional Hub';
      hubs.set(id, {
        id,
        hubName,
        distributorName: d.contactPerson || d.ownerName || d.fullName || d.name || 'Hub Manager',
        phone: d.phone || d.mobile || '—',
        email: d.email || '—',
        address: fullAddr || 'Address not provided',
        city: d.city || '',
        state: d.state || '',
        pincode: d.primaryPincode || (Array.isArray(d.assignedPincodes) ? d.assignedPincodes[0] : '') || '',
        assignedPincodes: Array.isArray(d.assignedPincodes) ? d.assignedPincodes : [],
        commissionRate: Number(d.commissionRate || 8.0),
      });
      aliasMap.set(id, id);
      if (d.id) aliasMap.set(String(d.id), id);
      if (d.distributorId) aliasMap.set(String(d.distributorId), id);
      if (hubName) aliasMap.set(`name:${hubName.trim().toLowerCase()}`, id);
    });

    return { primaryHubs: hubs, subToPrimaryMap: subMap, hubAliasMap: aliasMap };
  }, [loadedDistributors]);

  const resolveOrderToHub = (order) => {
    let assignedId = String(order?.assignedDistributorId || order?.distributorId || '').trim();
    if (assignedId && subToPrimaryMap.has(assignedId)) {
      assignedId = subToPrimaryMap.get(assignedId);
    }
    if (assignedId && hubAliasMap.has(assignedId)) {
      const canonical = hubAliasMap.get(assignedId);
      if (primaryHubs.has(canonical)) return primaryHubs.get(canonical);
    }
    const orderHubName = String(order?.assignedDistributorName || order?.regionalHubName || '').trim().toLowerCase();
    if (orderHubName) {
      if (subToPrimaryMap.has(orderHubName)) {
        const parentId = subToPrimaryMap.get(orderHubName);
        if (primaryHubs.has(parentId)) return primaryHubs.get(parentId);
      }
      const byNameId = hubAliasMap.get(`name:${orderHubName}`);
      if (byNameId && primaryHubs.has(byNameId)) {
        return primaryHubs.get(byNameId);
      }
    }
    const orderPin = String(
      order?.pincode || order?.shippingPincode || order?.deliveryPincode || order?.shippingAddress?.pincode || ''
    ).trim();
    if (orderPin) {
      for (const hub of primaryHubs.values()) {
        if (hub.pincode === orderPin || hub.assignedPincodes.includes(orderPin)) {
          return hub;
        }
      }
    }
    return {
      id: assignedId || 'CENTRAL_SUPER_HUB',
      hubName: order?.assignedDistributorName || order?.regionalHubName || 'Central Atomy Hub',
      distributorName: 'Central Hub Operations',
      phone: '—',
      email: '—',
      address: order?.hubAddress || [order?.city, order?.state, orderPin].filter(Boolean).join(', ') || 'Central Warehouse',
      pincode: orderPin || '—',
      commissionRate: 8.0,
    };
  };

  // Cycle cutoff timestamp
  const cycleStartMs = useMemo(() => {
    const now = new Date();
    if (payoutCycle === 'WEEKLY') {
      return Date.now() - 7 * 86400000;
    }
    if (payoutCycle === 'MONTHLY') {
      return new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    }
    return 0;
  }, [payoutCycle]);

  // Compute Hub-wise DP Cost Returned + Commissions + Delivery Fees = Total Payout Owed
  const hubPayoutRows = useMemo(() => {
    const depositMap = new Map();
    (warehousePurchases || []).forEach((po) => {
      const rawId = String(po?.distributorId || '').trim();
      const poName = String(po?.hubName || '').trim().toLowerCase();
      let dKey = (rawId && hubAliasMap.get(rawId)) || (poName && hubAliasMap.get(`name:${poName}`)) || rawId;
      if (!dKey && po?.primaryPincode) {
        for (const hub of primaryHubs.values()) {
          if (hub.pincode === String(po.primaryPincode).trim()) {
            dKey = hub.id;
            break;
          }
        }
      }
      if (!dKey) return;
      const prev = depositMap.get(dKey) || { amount: 0, count: 0 };
      prev.amount += Number(po.totalAmount || 0);
      prev.count += 1;
      depositMap.set(dKey, prev);
    });

    const map = new Map();
    for (const hub of primaryHubs.values()) {
      const dep = depositMap.get(String(hub.id)) || { amount: 0, count: 0 };
      map.set(hub.id, {
        ...hub,
        ordersCount: 0,
        grossSales: 0,
        stockDepositReceived: dep.amount,
        depositCount: dep.count,
        stockCostReturned: 0,
        commissionEarned: 0,
        deliveryFeesTotal: 0,
        totalPayoutOwed: 0,
        paidAmount: 0,
        pendingAmount: 0,
      });
    }

    (orders || []).forEach((ord) => {
      const st = String(ord.orderStatus || '').toUpperCase();
      const ps = String(ord.paymentStatus || '').toUpperCase();
      if (st === 'CANCELLED' || ps === 'REFUNDED') return;

      const ts = getOrderTimestamp(ord);
      if (cycleStartMs > 0 && ts > 0 && ts < cycleStartMs) return;

      const hub = resolveOrderToHub(ord);
      if (!map.has(hub.id)) {
        const dep = depositMap.get(String(hub.id)) || { amount: 0, count: 0 };
        map.set(hub.id, {
          ...hub,
          ordersCount: 0,
          grossSales: 0,
          stockDepositReceived: dep.amount,
          depositCount: dep.count,
          stockCostReturned: 0,
          commissionEarned: 0,
          deliveryFeesTotal: 0,
          totalPayoutOwed: 0,
          paidAmount: 0,
          pendingAmount: 0,
        });
      }
      const entry = map.get(hub.id);
      const amt = Number(ord.totalAmount || ord.amount || 0);
      const deliveryFee = Number(ord.shippingFee || ord.shippingCharge || 0);
      const explicitComm = Number(ord.distributorCommission || 0);
      const comm = explicitComm > 0 ? explicitComm : amt * ((entry.commissionRate || 8) / 100);

      // Compute exact Warehouse DP cost of items sold in this order
      let orderDpCost = 0;
      const items = Array.isArray(ord.items) ? ord.items : [];
      if (items.length > 0) {
        items.forEach((it) => {
          const qty = Number(it.quantity || it.qty || 1);
          const pid = String(it.productId || it.id || '').trim().toLowerCase();
          const pname = String(it.productName || it.name || '').trim().toLowerCase();
          const unitDp = dpLookup.byId.get(pid) ?? dpLookup.byName.get(pname) ?? Number(it.dpPrice || it.price || 0);
          orderDpCost += unitDp * qty;
        });
      } else {
        orderDpCost = Math.max(0, amt - deliveryFee) * 0.8;
      }

      entry.ordersCount += 1;
      entry.grossSales += amt;
      entry.stockCostReturned += orderDpCost;
      entry.commissionEarned += comm;
      entry.deliveryFeesTotal += deliveryFee;
    });

    (settlements || []).forEach((s) => {
      if (!s || !s.hubId) return;
      if (payoutCycle !== 'ALL' && s.cycle && s.cycle !== payoutCycle && cycleStartMs > 0) {
        const sTs = new Date(s.paidAt || 0).getTime();
        if (sTs < cycleStartMs) return;
      }
      const entry = map.get(String(s.hubId));
      if (entry) {
        entry.paidAmount += Number(s.amount || 0);
      }
    });

    const rows = Array.from(map.values()).map((r) => {
      const totalPayoutOwed = r.stockCostReturned + r.commissionEarned + r.deliveryFeesTotal;
      return {
        ...r,
        totalPayoutOwed,
        pendingAmount: Math.max(0, totalPayoutOwed - r.paidAmount),
      };
    });

    return rows.sort((a, b) => b.pendingAmount - a.pendingAmount || b.totalPayoutOwed - a.totalPayoutOwed);
  }, [orders, primaryHubs, subToPrimaryMap, hubAliasMap, settlements, payoutCycle, cycleStartMs, dpLookup, warehousePurchases]);

  // Refunds & Replacements Records (with explicit Hub + Customer details)
  const refundRecords = useMemo(() => {
    return (orders || [])
      .filter((o) => {
        const st = String(o.orderStatus || '').toUpperCase();
        const ps = String(o.paymentStatus || '').toUpperCase();
        return st === 'CANCELLED' || ps === 'REFUNDED' || o.isReplacement || String(o.notes || '').toLowerCase().includes('replacement');
      })
      .map((o) => {
        const st = String(o.orderStatus || '').toUpperCase();
        const ps = String(o.paymentStatus || '').toUpperCase();
        const isRep = Boolean(o.isReplacement || String(o.notes || '').toLowerCase().includes('replacement'));
        const type = isRep ? 'REPLACEMENT' : ps === 'REFUNDED' ? 'REFUNDED' : 'CANCELLED';
        const hub = resolveOrderToHub(o);
        const cust = getCustomerDisplay(o);
        return {
          raw: o,
          orderId: o.orderId || o.id,
          createdAt: o.createdAt || o.orderDate,
          type,
          amount: Number(o.totalAmount || o.amount || 0),
          reason: o.cancelReason || o.refundReason || o.notes || (isRep ? 'Transit replacement' : 'Order cancelled / refunded'),
          paymentStatus: ps || 'PENDING',
          orderStatus: st,
          hub,
          customer: cust,
        };
      })
      .sort((a, b) => getOrderTimestamp(b.raw) - getOrderTimestamp(a.raw));
  }, [orders, primaryHubs]);

  // Overall KPI Metrics
  const kpiStats = useMemo(() => {
    const totalPendingPayout = hubPayoutRows.reduce((s, r) => s + r.pendingAmount, 0);
    const pendingHubCount = hubPayoutRows.filter((r) => r.pendingAmount > 0).length;
    const totalPaidPayout = hubPayoutRows.reduce((s, r) => s + r.paidAmount, 0);
    const totalCommissions = hubPayoutRows.reduce((s, r) => s + r.commissionEarned, 0);
    const totalRefundAmount = refundRecords.reduce((s, r) => s + r.amount, 0);
    const totalOutgoing = totalCommissions + totalRefundAmount;

    return {
      totalPendingPayout,
      pendingHubCount,
      totalPaidPayout,
      totalCommissions,
      totalRefundAmount,
      refundCount: refundRecords.length,
      totalOutgoing,
    };
  }, [hubPayoutRows, refundRecords]);

  // Filtered rows
  const filteredHubPayouts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return hubPayoutRows.filter((h) => {
      if (hubFilter !== 'ALL' && h.hubName !== hubFilter) return false;
      if (!q) return true;
      const hay = [h.hubName, h.distributorName, h.address, h.pincode, h.phone, h.email, h.id]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [hubPayoutRows, searchQuery, hubFilter]);

  const filteredRefunds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return refundRecords.filter((r) => {
      if (refundFilter !== 'ALL' && r.type !== refundFilter) return false;
      if (hubFilter !== 'ALL' && r.hub.hubName !== hubFilter) return false;
      if (!q) return true;
      const hay = [
        r.orderId,
        r.hub.hubName,
        r.hub.distributorName,
        r.hub.address,
        r.hub.pincode,
        r.customer.primaryName,
        r.customer.email,
        r.customer.phone,
        r.reason,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [refundRecords, refundFilter, hubFilter, searchQuery]);

  const hubNames = useMemo(() => {
    const s = new Set(hubPayoutRows.map((h) => h.hubName).filter(Boolean));
    return Array.from(s).sort();
  }, [hubPayoutRows]);

  const openPayoutModal = (hubRow) => {
    setPayoutModalHub(hubRow);
    setPayoutAmountInput(hubRow.pendingAmount > 0 ? hubRow.pendingAmount.toFixed(2) : '');
    setPayoutRefInput(`PAY-${Date.now().toString().slice(-6)}`);
    setPayoutNotes(`${payoutCycle === 'WEEKLY' ? 'Weekly' : payoutCycle === 'MONTHLY' ? 'Monthly' : 'Manual'} commission payout`);
  };

  const handleConfirmPayout = (e) => {
    e.preventDefault();
    if (!payoutModalHub) return;
    const amt = Number(payoutAmountInput);
    if (!amt || amt <= 0) return;

    const record = {
      id: `SET-${Date.now()}`,
      hubId: payoutModalHub.id,
      hubName: payoutModalHub.hubName,
      distributorName: payoutModalHub.distributorName,
      address: payoutModalHub.address,
      phone: payoutModalHub.phone,
      cycle: payoutCycle === 'ALL' ? 'MONTHLY' : payoutCycle,
      amount: amt,
      mode: payoutMode,
      referenceId: payoutRefInput.trim() || `PAY-${Date.now()}`,
      notes: payoutNotes.trim(),
      paidAt: new Date().toISOString(),
    };

    saveSettlements([record, ...settlements]);
    setPayoutModalHub(null);
  };

  const handleExportCsv = () => {
    const headers = ['Hub Name', 'Distributor Name', 'Address', 'PIN', 'Cycle', 'Orders', 'Gross Sales', 'Commission Earned', 'Paid Out', 'Pending Amount'];
    const rows = filteredHubPayouts.map((h) =>
      [
        h.hubName,
        h.distributorName,
        h.address,
        h.pincode,
        payoutCycle,
        h.ordersCount,
        h.grossSales.toFixed(2),
        h.commissionEarned.toFixed(2),
        h.paidAmount.toFixed(2),
        h.pendingAmount.toFixed(2),
      ]
        .map((c) => `"${String(c).replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `atomy-hub-payouts-${payoutCycle.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="admin-payments-page">
      {/* Header */}
      <div className="ap-header-row">
        <div>
          <h2 className="content-title">Payments, Distributor Payouts &amp; Refunds</h2>
          <p className="content-subtitle">
            Manage outgoing expenses: weekly/monthly hub distributor commission payouts, pending hub balances, and customer refunds &amp; replacements.
          </p>
        </div>
        <div className="ap-header-actions">
          <button type="button" className="ap-export-btn" onClick={handleExportCsv}>
            <Download size={15} />
            <span>Export Payouts CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="ap-kpi-grid">
        <div className="finance-kpi-card kpi-card-amber">
          <div className="card-top-beam beam-amber" />
          <div className="card-watermark"><Clock size={78} /></div>
          <div className="finance-kpi-header">
            <div>
              <span className="finance-kpi-title">PENDING HUB PAYOUTS</span>
              <span className="kpi-micro-tag tag-amber">DUE TO HUBS</span>
            </div>
            <div className="finance-kpi-icon-circle amber-circle">
              <Clock size={19} />
            </div>
          </div>
          <div className="finance-kpi-value">
            <span className="finance-currency-symbol">₹</span>
            {formatInr(kpiStats.totalPendingPayout)}
          </div>
          <div className="finance-kpi-sub">
            <span className="sub-stat-pill pill-amber">{kpiStats.pendingHubCount} hub{kpiStats.pendingHubCount === 1 ? '' : 's'}</span>
            <span className="sub-text">awaiting payout ({payoutCycle.toLowerCase()})</span>
          </div>
        </div>

        <div className="finance-kpi-card kpi-card-emerald">
          <div className="card-top-beam beam-emerald" />
          <div className="card-watermark"><CheckCircle2 size={78} /></div>
          <div className="finance-kpi-header">
            <div>
              <span className="finance-kpi-title">PAID OUT TO HUBS</span>
              <span className="kpi-micro-tag tag-emerald">SETTLED</span>
            </div>
            <div className="finance-kpi-icon-circle emerald-circle">
              <CheckCircle2 size={19} />
            </div>
          </div>
          <div className="finance-kpi-value text-emerald">
            <span className="finance-currency-symbol">₹</span>
            {formatInr(kpiStats.totalPaidPayout)}
          </div>
          <div className="finance-kpi-sub">
            <span className="sub-stat-pill pill-emerald">{settlements.length} payouts</span>
            <span className="sub-text">completed hub settlements</span>
          </div>
        </div>

        <div className="finance-kpi-card kpi-card-blue">
          <div className="card-top-beam beam-blue" />
          <div className="card-watermark"><Wallet size={78} /></div>
          <div className="finance-kpi-header">
            <div>
              <span className="finance-kpi-title">DISTRIBUTOR COMMISSIONS</span>
              <span className="kpi-micro-tag tag-blue">EARNED IN CYCLE</span>
            </div>
            <div className="finance-kpi-icon-circle blue-circle">
              <Wallet size={19} />
            </div>
          </div>
          <div className="finance-kpi-value">
            <span className="finance-currency-symbol">₹</span>
            {formatInr(kpiStats.totalCommissions)}
          </div>
          <div className="finance-kpi-sub">
            <span className="sub-stat-pill pill-blue">{payoutCycle.toLowerCase()}</span>
            <span className="sub-text">Total hub commission earned</span>
          </div>
        </div>

        <div className="finance-kpi-card kpi-card-rose">
          <div className="card-top-beam beam-rose" />
          <div className="card-watermark"><RotateCcw size={78} /></div>
          <div className="finance-kpi-header">
            <div>
              <span className="finance-kpi-title">REFUNDS &amp; REPLACEMENTS</span>
              <span className="kpi-micro-tag tag-rose">REVERSALS</span>
            </div>
            <div className="finance-kpi-icon-circle rose-circle">
              <RotateCcw size={19} />
            </div>
          </div>
          <div className="finance-kpi-value text-rose">
            <span className="finance-currency-symbol">₹</span>
            {formatInr(kpiStats.totalRefundAmount)}
          </div>
          <div className="finance-kpi-sub">
            <span className="sub-stat-pill pill-rose">{kpiStats.refundCount} orders</span>
            <span className="sub-text">refund / cancel / replacement</span>
          </div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="ap-status-tabs">
        <button
          type="button"
          className={`ap-status-tab ${activeSubTab === 'payouts' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('payouts')}
        >
          <Wallet size={15} />
          <span>Distributor Commissions &amp; Payouts</span>
          <span className="ap-tab-badge">{kpiStats.pendingHubCount}</span>
        </button>

        <button
          type="button"
          className={`ap-status-tab ${activeSubTab === 'refunds' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('refunds')}
        >
          <RotateCcw size={15} />
          <span>Refunds &amp; Replacements</span>
          <span className="ap-tab-badge">{refundRecords.length}</span>
        </button>

        <button
          type="button"
          className={`ap-status-tab ${activeSubTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('history')}
        >
          <ShieldCheck size={15} />
          <span>Payout History &amp; Rules</span>
          <span className="ap-tab-badge">{settlements.length}</span>
        </button>
      </div>

      {/* Filter Strip */}
      <div className="ap-filter-bar">
        <div className="ap-search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder={
              activeSubTab === 'refunds'
                ? 'Search order ID, hub name, customer name, email, phone...'
                : 'Search hub name, distributor name, address, PIN...'
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button type="button" className="ap-clear-btn" onClick={() => setSearchQuery('')}>
              <X size={14} />
            </button>
          )}
        </div>

        {activeSubTab === 'payouts' && (
          <div className="ap-cycle-pills">
            {[
              { id: 'WEEKLY', label: 'Weekly Payout' },
              { id: 'MONTHLY', label: 'Monthly Payout' },
              { id: 'ALL', label: 'All Time' },
            ].map((c) => (
              <button
                key={c.id}
                type="button"
                className={`ap-cycle-pill ${payoutCycle === c.id ? 'active' : ''}`}
                onClick={() => setPayoutCycle(c.id)}
              >
                <Calendar size={13} />
                <span>{c.label}</span>
              </button>
            ))}
          </div>
        )}

        {activeSubTab === 'refunds' && (
          <CustomDropdown
            value={refundFilter}
            onChange={(val) => setRefundFilter(val)}
            options={[
              { value: 'ALL', label: 'All Types' },
              { value: 'REFUNDED', label: 'Refunded' },
              { value: 'CANCELLED', label: 'Cancelled' },
              { value: 'REPLACEMENT', label: 'Replacement' }
            ]}
            style={{ minWidth: '155px' }}
          />
        )}

        <CustomDropdown
          value={hubFilter}
          onChange={(val) => setHubFilter(val)}
          options={[
            { value: 'ALL', label: 'All Hubs' },
            ...hubNames.map((h) => ({ value: h, label: h }))
          ]}
          style={{ minWidth: '190px' }}
        />
      </div>

      {/* TAB 1: DISTRIBUTOR COMMISSIONS & PAYOUTS */}
      {activeSubTab === 'payouts' && (
        <>
          <div className="ap-deposit-summary-bar">
            <div className="ap-deposit-summary-item">
              <span>Stock Deposits Received from Hubs:</span>{' '}
              <strong style={{ color: '#08267e' }}>
                ₹{formatInr(hubPayoutRows.reduce((s, r) => s + Number(r.stockDepositReceived || 0), 0))}
              </strong>{' '}
              <span>({hubPayoutRows.reduce((s, r) => s + Number(r.depositCount || 0), 0)} challans)</span>
            </div>
            <div className="ap-deposit-summary-item">
              <span>Total Repayable on Sales (DP + Comm + Deliv):</span>{' '}
              <strong style={{ color: '#0369a1' }}>
                ₹{formatInr(hubPayoutRows.reduce((s, r) => s + Number(r.totalPayoutOwed || 0), 0))}
              </strong>
            </div>
            <div className="ap-deposit-summary-item">
              <span>Unsettled Deposit Held:</span>{' '}
              <strong style={{ color: '#7c3aed' }}>
                ₹{formatInr(
                  hubPayoutRows.reduce(
                    (s, r) => s + Math.max(0, Number(r.stockDepositReceived || 0) - Number(r.stockCostReturned || 0)),
                    0
                  )
                )}
              </strong>
            </div>
          </div>
          <div className="ap-table-wrap">
            <table className="ap-table">
              <thead>
                <tr>
                  <th>HUB &amp; DISTRIBUTOR DETAILS</th>
                  <th>HUB ADDRESS</th>
                  <th>STOCK DEPOSIT RECEIVED</th>
                  <th>ORDERS &amp; SALES</th>
                  <th>REPAY (DP + COMM + DELIV)</th>
                  <th>PAID OUT</th>
                  <th>PENDING TO PAY</th>
                  <th style={{ textAlign: 'center' }}>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {filteredHubPayouts.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="ap-empty-cell">
                      No hubs match the current filters.
                    </td>
                  </tr>
                ) : (
                  filteredHubPayouts.map((hub) => (
                    <tr key={hub.id}>
                      <td>
                        <div className="ap-hub-name">
                          <Building2 size={14} style={{ marginRight: 5, verticalAlign: 'middle', color: '#08267e' }} />
                          {hub.hubName}
                        </div>
                        <div className="ap-cust-sub">
                          <User size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                          <strong>{hub.distributorName}</strong>
                        </div>
                        <div className="ap-cust-sub">
                          {hub.phone} · {hub.email}
                        </div>
                      </td>
                      <td>
                        <div className="ap-address-cell">
                          <MapPin size={13} style={{ flexShrink: 0, marginTop: 2, color: '#64748b' }} />
                          <span>{hub.address}</span>
                        </div>
                        {hub.pincode && (
                          <div className="ap-hub-sub">PIN: {hub.pincode}</div>
                        )}
                      </td>
                      <td>
                        <div className="ap-amount" style={{ color: '#7c3aed' }}>
                          ₹{formatInr(hub.stockDepositReceived)}
                        </div>
                        <div className="ap-hub-sub">
                          {hub.depositCount || 0} challan{hub.depositCount === 1 ? '' : 's'} · Held: ₹
                          {formatInr(Math.max(0, Number(hub.stockDepositReceived || 0) - Number(hub.stockCostReturned || 0)))}
                        </div>
                      </td>
                      <td>
                        <div className="ap-amount">₹{formatInr(hub.grossSales)}</div>
                        <div className="ap-hub-sub">{hub.ordersCount} orders ({payoutCycle.toLowerCase()})</div>
                      </td>
                      <td>
                        <div className="ap-amount" style={{ color: '#0369a1' }}>
                          ₹{formatInr(hub.totalPayoutOwed)}
                        </div>
                        <div className="ap-hub-sub">
                          DP ₹{formatInr(hub.stockCostReturned)} + Comm ₹{formatInr(hub.commissionEarned)} ({hub.commissionRate}%) + Del ₹{formatInr(hub.deliveryFeesTotal)}
                        </div>
                      </td>
                      <td>
                        <div className="ap-amount" style={{ color: '#047857' }}>
                          ₹{formatInr(hub.paidAmount)}
                        </div>
                      </td>
                      <td>
                        <span className={`ap-pending-pill ${hub.pendingAmount > 0 ? 'has-due' : 'settled'}`}>
                          ₹{formatInr(hub.pendingAmount)}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          className="ap-pay-btn"
                          disabled={hub.pendingAmount <= 0}
                          onClick={() => openPayoutModal(hub)}
                        >
                          <Send size={13} />
                          <span>{hub.pendingAmount > 0 ? 'Pay Payout' : 'Settled'}</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* TAB 2: REFUNDS & REPLACEMENTS (WITH HUB + CUSTOMER DETAILS) */}
      {activeSubTab === 'refunds' && (
        <div className="ap-table-wrap">
          <table className="ap-table">
            <thead>
              <tr>
                <th>ORDER &amp; TYPE</th>
                <th>HUB WHERE REFUND HAPPENED</th>
                <th>CUSTOMER DETAILS</th>
                <th>REASON</th>
                <th style={{ textAlign: 'right' }}>AMOUNT</th>
                <th style={{ textAlign: 'center' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filteredRefunds.length === 0 ? (
                <tr>
                  <td colSpan={6} className="ap-empty-cell">
                    No refund, cancellation, or replacement records found.
                  </td>
                </tr>
              ) : (
                filteredRefunds.map((rec) => (
                  <tr key={rec.orderId}>
                    <td>
                      <div className="ap-order-id">#{rec.orderId}</div>
                      <span className={`ap-status-badge status-${rec.type === 'REPLACEMENT' ? 'pending' : 'refunded'}`} style={{ marginTop: 4 }}>
                        {rec.type}
                      </span>
                      <div className="ap-date-text">{formatDate(rec.createdAt)}</div>
                    </td>
                    <td>
                      <div className="ap-hub-name">{rec.hub.hubName}</div>
                      <div className="ap-cust-sub">Distributor: {rec.hub.distributorName}</div>
                      <div className="ap-hub-sub">{rec.hub.address}</div>
                    </td>
                    <td>
                      <div className="ap-cust-name">{rec.customer.primaryName}</div>
                      <div className="ap-cust-sub">{rec.customer.email}</div>
                      <div className="ap-cust-sub">{rec.customer.phone}</div>
                    </td>
                    <td>
                      <div className="ap-reason-text">{rec.reason}</div>
                      <div className="ap-hub-sub">Payment: {rec.paymentStatus}</div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div className="ap-amount" style={{ color: '#b91c1c' }}>
                        ₹{formatInr(rec.amount)}
                      </div>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div className="ap-action-stack">
                        {onInspectOrder && (
                          <button
                            type="button"
                            className="ap-view-btn"
                            onClick={() => onInspectOrder(rec.raw)}
                          >
                            <Eye size={13} />
                            <span>Details</span>
                          </button>
                        )}
                        {onProcessRefund && rec.paymentStatus !== 'REFUNDED' && rec.type !== 'REPLACEMENT' && (
                          <button
                            type="button"
                            className="ap-refund-btn"
                            onClick={() => onProcessRefund(rec.raw)}
                          >
                            <RotateCcw size={13} />
                            <span>Mark Refunded</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: PAYOUT HISTORY & POLICY RULES */}
      {activeSubTab === 'history' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="ap-table-wrap">
            <table className="ap-table">
              <thead>
                <tr>
                  <th>SETTLEMENT DATE &amp; REF</th>
                  <th>HUB &amp; DISTRIBUTOR</th>
                  <th>CYCLE</th>
                  <th>PAYMENT MODE</th>
                  <th style={{ textAlign: 'right' }}>AMOUNT PAID</th>
                </tr>
              </thead>
              <tbody>
                {settlements.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="ap-empty-cell">
                      No payouts have been settled yet. Use "Pay Payout" on the Distributor Commissions tab.
                    </td>
                  </tr>
                ) : (
                  settlements.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <div className="ap-order-id">{s.referenceId}</div>
                        <div className="ap-date-text">{formatDate(s.paidAt)}</div>
                      </td>
                      <td>
                        <div className="ap-hub-name">{s.hubName}</div>
                        <div className="ap-cust-sub">{s.distributorName} · {s.phone}</div>
                        <div className="ap-hub-sub">{s.address}</div>
                      </td>
                      <td>
                        <span className="ap-method-badge online">{s.cycle || 'MONTHLY'}</span>
                      </td>
                      <td>
                        <div>{s.mode}</div>
                        {s.notes && <div className="ap-hub-sub">{s.notes}</div>}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="ap-amount" style={{ color: '#047857' }}>₹{formatInr(s.amount)}</div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="ap-rules-grid">
            <div className="ap-rule-card">
              <h4>Distributor Payout Schedule</h4>
              <p>
                Supports both <strong>Weekly</strong> (every 7 days) and <strong>Monthly</strong> (calendar month) commission payout cycles for regional hubs. Pending amounts reflect earned commissions minus completed settlements.
              </p>
            </div>
            <div className="ap-rule-card">
              <h4>Refund &amp; Replacement Policy</h4>
              <p>
                Pre-dispatch cancellations receive 100% instant reversal. Damaged-in-transit items qualify for 1-to-1 replacement with free reverse logistics and preserved PV.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* PAYOUT SETTLEMENT MODAL */}
      {payoutModalHub && (
        <div className="ap-modal-backdrop" onClick={() => setPayoutModalHub(null)}>
          <div className="ap-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="ap-modal-header">
              <div>
                <h3>Settle Hub Payout · {payoutModalHub.hubName}</h3>
                <p>
                  Distributor: {payoutModalHub.distributorName} ({payoutModalHub.phone}) · {payoutModalHub.address}
                </p>
              </div>
              <button
                type="button"
                className="ap-modal-close"
                onClick={() => setPayoutModalHub(null)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmPayout}>
              <div className="ap-modal-body">
                <div className="ap-detail-box">
                  <div className="ap-kv">
                    <span>Payout Cycle</span>
                    <strong>{payoutCycle === 'ALL' ? 'MONTHLY' : payoutCycle}</strong>
                  </div>
                  <div className="ap-kv">
                    <span>Pending Balance</span>
                    <strong style={{ color: '#b45309' }}>₹{formatInr(payoutModalHub.pendingAmount)}</strong>
                  </div>
                </div>

                <div className="ap-form-group">
                  <label>Payout Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={payoutAmountInput}
                    onChange={(e) => setPayoutAmountInput(e.target.value)}
                  />
                </div>

                <div className="ap-form-group">
                  <label>Payment Mode</label>
                  <select value={payoutMode} onChange={(e) => setPayoutMode(e.target.value)}>
                    <option value="NEFT / Bank Transfer">NEFT / Bank Transfer</option>
                    <option value="IMPS Instant Transfer">IMPS Instant Transfer</option>
                    <option value="UPI Business Transfer">UPI Business Transfer</option>
                    <option value="Cheque / DD">Cheque / DD</option>
                  </select>
                </div>

                <div className="ap-form-group">
                  <label>Transaction / UTR Reference</label>
                  <input
                    type="text"
                    required
                    value={payoutRefInput}
                    onChange={(e) => setPayoutRefInput(e.target.value)}
                  />
                </div>

                <div className="ap-form-group">
                  <label>Notes</label>
                  <input
                    type="text"
                    value={payoutNotes}
                    onChange={(e) => setPayoutNotes(e.target.value)}
                  />
                </div>
              </div>

              <div className="ap-modal-footer">
                <button type="button" className="ap-secondary-btn" onClick={() => setPayoutModalHub(null)}>
                  Cancel
                </button>
                <button type="submit" className="ap-primary-btn">
                  <CheckCircle2 size={15} />
                  <span>Confirm Payout</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
