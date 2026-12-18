import React, { useState, useEffect, useMemo } from 'react';
import { 
  IndianRupee, 
  Package, 
  Boxes,
  Truck, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  MapPin, 
  Users, 
  ShoppingBag,
  Sparkles, 
  Crown, 
  ArrowRight, 
  ShieldCheck, 
  Send, 
  Eye, 
  TrendingUp,
  Plus,
  Bell,
  Headphones,
  Volume2,
  Megaphone,
  Plane,
  X
} from 'lucide-react';
import { ALL_CATALOG_PRODUCTS } from '../../data/mockData';
import { fetchDistributorInventory } from '../../services/distributorService';
import { fetchAdminTickets, fetchDistributorNotices, isDemoTicket } from '../../services/api';
import { formatTimeIST } from '../../utils/dateUtils';
import '../Admin/AdminDashboard.css';

export default function DistributorOverviewTab({ 
  stats, 
  orders = [], 
  customers = [], 
  distributor, 
  onNavigateTab, 
  onSelectOrderForDispatch 
}) {
  const assignedPins = distributor?.assignedPincodes || [distributor?.primaryPincode].filter(Boolean);
  const validPins = new Set(Array.isArray(assignedPins) ? assignedPins.map(p => String(p).trim()) : []);
  if (distributor?.primaryPincode) validPins.add(String(distributor.primaryPincode).trim());

  const currentDistId = String(distributor?.distributorId || distributor?.id || '').trim();

  // Territory orders strictly for assigned PIN codes or assigned distributor
  const territoryOrders = orders.filter(o => {
    if (currentDistId && o.assignedDistributorId && String(o.assignedDistributorId).trim() === currentDistId) {
      return true;
    }
    const p = String(o.pincode || o.shippingAddress?.pincode || '').trim();
    return p && validPins.size > 0 ? validPins.has(p) : false;
  });

  const displayOrders = territoryOrders.length > 0 ? territoryOrders : orders;

  const commRate = Number(distributor?.commissionRate || 8.0);
  const totalRev = Number(stats?.totalRevenue || displayOrders.filter(o => String(o.orderStatus || '').toUpperCase() !== 'CANCELLED').reduce((sum, o) => sum + Number(o.totalAmount || 0), 0));
  const totalComm = Number(stats?.totalCommission || (totalRev * commRate) / 100);

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const todayTerritoryOrders = displayOrders.filter(o => {
    const d = new Date(o.createdAt || o.date || o.orderDate || Date.now());
    return d >= todayStart && String(o.orderStatus || '').toUpperCase() !== 'CANCELLED';
  });

  const todaySale = todayTerritoryOrders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
  const todayOrdersCount = todayTerritoryOrders.length;
  const overallSale = totalRev;

  const placedCount = displayOrders.filter(o => {
    const st = String(o.orderStatus || 'PLACED').toUpperCase();
    return st === 'PLACED' || st === 'NEW';
  }).length;

  const processingCount = displayOrders.filter(o => {
    const st = String(o.orderStatus || '').toUpperCase();
    return st === 'PROCESSING';
  }).length;

  const shippedCount = displayOrders.filter(o => {
    const st = String(o.orderStatus || '').toUpperCase();
    return st === 'SHIPPED' || st === 'OUT_FOR_DELIVERY';
  }).length;

  const deliveredCount = displayOrders.filter(o => {
    const st = String(o.orderStatus || '').toUpperCase();
    return st === 'DELIVERED';
  }).length;

  const delayedOrders = displayOrders.filter(o => {
    const st = String(o.orderStatus || 'PLACED').toUpperCase();
    if (st === 'DELIVERED' || st === 'CANCELLED') return false;
    const base = new Date(o.createdAt || Date.now());
    const deadline = new Date(base.getTime() + 2 * 24 * 60 * 60 * 1000);
    return new Date() > deadline;
  });

  // Fetch live distributor regional stock
  const [inventoryList, setInventoryList] = useState([]);
  const [openTicketsCount, setOpenTicketsCount] = useState(0);

  useEffect(() => {
    let isMounted = true;
    async function loadStock() {
      try {
        const dId = distributor?.distributorId || distributor?.id || '';
        if (dId) {
          const liveStock = await fetchDistributorInventory(dId);
          if (isMounted && Array.isArray(liveStock) && liveStock.length > 0) {
            setInventoryList(liveStock);
            return;
          }
        }
      } catch (err) {
        console.debug('Distributor inventory load note:', err?.message);
      }
      if (isMounted && Array.isArray(ALL_CATALOG_PRODUCTS)) {
        setInventoryList(ALL_CATALOG_PRODUCTS);
      }
    }
    loadStock();

    // Load open tickets count live from backend API and clean stale demo tickets
    async function loadTicketsCount() {
      try {
        const liveTickets = await fetchAdminTickets();
        if (isMounted && Array.isArray(liveTickets)) {
          const valid = liveTickets.filter(t => !isDemoTicket(t));
          const openCount = valid.filter(t => t.status === 'OPEN' || t.status === 'IN_PROGRESS' || !t.status).length;
          setOpenTicketsCount(openCount);
          try {
            localStorage.setItem('atomy_admin_tickets', JSON.stringify(valid));
          } catch {}
          return;
        }
      } catch (e) {
        console.debug('Distributor tickets live count note:', e?.message);
      }

      // Fallback to localStorage after strictly sanitizing demo tickets
      try {
        const saved = localStorage.getItem('atomy_admin_tickets');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            const valid = parsed.filter(t => !isDemoTicket(t));
            const openCount = valid.filter(t => t.status === 'OPEN' || t.status === 'IN_PROGRESS' || !t.status).length;
            if (isMounted) setOpenTicketsCount(openCount);
            localStorage.setItem('atomy_admin_tickets', JSON.stringify(valid));
            return;
          }
        }
        if (isMounted) setOpenTicketsCount(0);
      } catch (e) {
        if (isMounted) setOpenTicketsCount(0);
      }
    }
    loadTicketsCount();

    const handleTicketsUpdated = () => {
      loadTicketsCount();
    };
    window.addEventListener('storage', handleTicketsUpdated);
    window.addEventListener('atomy:ticket-updated', handleTicketsUpdated);

    return () => { 
      isMounted = false; 
      window.removeEventListener('storage', handleTicketsUpdated);
      window.removeEventListener('atomy:ticket-updated', handleTicketsUpdated);
    };
  }, [distributor?.distributorId, distributor?.id]);

  const stockStats = useMemo(() => {
    const list = Array.isArray(inventoryList) && inventoryList.length > 0 ? inventoryList : (ALL_CATALOG_PRODUCTS || []);
    const totalSkus = list.length;
    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;

    list.forEach(p => {
      const q = Number(p.stockQuantity ?? p.stock ?? (p.inStock ? 25 : 0));
      const th = Number(p.lowStockThreshold || 10);
      if (q > th) {
        inStock++;
      } else if (q > 0) {
        lowStock++;
      } else {
        outOfStock++;
      }
    });

    return { 
      totalSkus, 
      inStockCount: inStock, 
      lowStockCount: lowStock, 
      outOfStockCount: outOfStock 
    };
  }, [inventoryList]);

  // Robust order items resolver to guarantee product name and quantity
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
        (rawCode ? (ALL_CATALOG_PRODUCTS || []).find(p => p && String(p.id).toLowerCase() === rawCode.toLowerCase()) : null) ||
        (rawName ? (ALL_CATALOG_PRODUCTS || []).find(p => p && p.name && p.name.toLowerCase() === rawName.toLowerCase()) : null) ||
        (rawPrice > 0 ? (ALL_CATALOG_PRODUCTS || []).find(p => Number(p.price) === rawPrice) : null);

      const resolvedName = rawName || matched?.name || (rawCode ? `Atomy Product (${rawCode})` : 'Atomy Authentic Product');
      const resolvedQty = Number(it.quantity ?? it.qty ?? it.count ?? 1) || 1;

      return {
        name: resolvedName,
        quantity: resolvedQty
      };
    });
  };

  const noticeDismissKey = `atomy_dist_notice_dismissed_${currentDistId || 'default'}`;
  const [noticeDismissed, setNoticeDismissed] = useState(() => {
    try {
      return localStorage.getItem(noticeDismissKey) === '1';
    } catch {
      return false;
    }
  });
  const [lateAlertDismissed, setLateAlertDismissed] = useState(false);

  const handleDismissNoticeBanner = () => {
    setNoticeDismissed(true);
    try {
      localStorage.setItem(noticeDismissKey, '1');
    } catch {}
  };

  const [latestNotice, setLatestNotice] = useState(null);

  useEffect(() => {
    let active = true;
    fetchDistributorNotices()
      .then((list) => {
        if (active && Array.isArray(list) && list.length > 0) {
          setLatestNotice(list[0]);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const recentOrders = displayOrders.slice(0, 6);

  return (
    <div>
      {/* 1. Header Heading Row with Subtitle & Quick Controls */}
      <div className="content-heading-row" style={{ paddingTop: '4px', marginBottom: '20px' }}>
        <div>
          <h2 className="content-title">Territory Overview</h2>
          <p className="content-subtitle">
            Real-time fulfillment metrics, Blue Dart dispatch SLAs, and territory performance for PIN: <strong>{distributor?.primaryPincode || 'Assigned Territory'}</strong> ({distributor?.city || 'Regional Hub'}, {distributor?.state || 'India'})
          </p>
        </div>
        <div className="heading-actions-cluster">
          <button 
            type="button" 
            className="primary-action-btn" 
            onClick={() => onNavigateTab('orders')}
          >
            <Package size={15} />
            <span>Manage Orders ({displayOrders.length})</span>
          </button>
        </div>
      </div>

      {/* Notice & Monthly Privileges / Foreign Trips Strip */}
      {!noticeDismissed && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '14px',
            flexWrap: 'wrap',
            padding: '14px 18px',
            marginBottom: '20px',
            borderRadius: '14px',
            background: 'linear-gradient(135deg, #eff6ff 0%, #fffbeb 100%)',
            border: '1px solid #bfdbfe',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: '1 1 280px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: '#08267e',
                color: '#fde68a',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {latestNotice?.category === 'PRIVILEGE' || !latestNotice ? <Plane size={18} /> : <Megaphone size={18} />}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '14px', fontWeight: 700, color: '#08267e' }}>
                {latestNotice?.title || 'Monthly Privileges & Foreign Trips for Top-Selling & Target-Finishing Distributors'}
              </div>
              <div style={{ fontSize: '12.5px', color: '#475569', marginTop: '2px' }}>
                {latestNotice?.message ||
                  'Every month, our highest selling distributors and target-finishing hubs unlock exclusive VIP privileges and sponsored foreign trips.'}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => onNavigateTab && onNavigateTab('notices')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                borderRadius: '9px',
                border: 'none',
                background: '#08267e',
                color: '#ffffff',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <span>View Notice Board</span>
              <ArrowRight size={14} />
            </button>
            <button
              type="button"
              onClick={handleDismissNoticeBanner}
              aria-label="Dismiss notice banner"
              title="Dismiss until next login"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#475569',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Late Orders Alert Strip on Overview */}
      {delayedOrders.length > 0 && !lateAlertDismissed && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '14px',
            flexWrap: 'wrap',
            padding: '12px 18px',
            marginBottom: '20px',
            borderRadius: '14px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: '1 1 260px' }}>
            <span
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '50%',
                background: '#dc2626',
                flexShrink: 0,
                boxShadow: '0 0 0 3px rgba(220, 38, 38, 0.2)',
              }}
            />
            <div style={{ fontSize: '13.5px', color: '#991b1b', fontWeight: 600 }}>
              <strong>{delayedOrders.length} Late {delayedOrders.length === 1 ? 'Order' : 'Orders'}</strong> overdue (past 2-day dispatch SLA). Please review and dispatch promptly.
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => onNavigateTab && onNavigateTab('orders')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                borderRadius: '9px',
                border: 'none',
                background: '#dc2626',
                color: '#ffffff',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <span>View Late Orders</span>
              <ArrowRight size={14} />
            </button>
            <button
              type="button"
              onClick={() => setLateAlertDismissed(true)}
              aria-label="Dismiss delayed orders warning"
              title="Dismiss for now"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '30px',
                height: '30px',
                borderRadius: '8px',
                border: '1px solid #fecaca',
                background: '#ffffff',
                color: '#991b1b',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {/* 2. Top Sales KPI Cards (Curved Wave with Circular Icon Badge - 6 Cards matching Super Admin) */}
      <div className="kpi-curve-grid three-cols">
        {/* Card 1: Today's Orders */}
        <div 
          className="kpi-curve-card interactive-kpi-card" 
          style={{ '--accent-color': '#15803d', cursor: 'pointer' }}
          onClick={() => onNavigateTab('orders')}
          title="Inspect Today's Orders & Customer Fulfillment"
        >
          <div className="kpi-curve-corner-accent"></div>
          <div className="kpi-curve-content">
            <div className="kpi-curve-tag">TODAY'S ORDERS</div>
            <div className="kpi-curve-val">
              {todayOrdersCount} <span style={{ fontSize: '15px', fontWeight: 600, color: '#64748b' }}>orders</span>
            </div>
            <div className="kpi-curve-sub">
              <span className="kpi-sub-desc">Direct public consumer orders received</span>
              <span className="kpi-sub-action" style={{ color: '#15803d' }}>View Orders →</span>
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

        {/* Card 2: Today's Total Sale */}
        <div 
          className="kpi-curve-card interactive-kpi-card" 
          style={{ '--accent-color': '#08267e', cursor: 'pointer' }}
          onClick={() => onNavigateTab('finance')}
          title="View Today's Financial Settlement & Details"
        >
          <div className="kpi-curve-corner-accent"></div>
          <div className="kpi-curve-content">
            <div className="kpi-curve-tag">TODAY'S SALE (TERRITORY)</div>
            <div className="kpi-curve-val">
              ₹ {todaySale.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="kpi-curve-sub">
              <span className="kpi-sub-desc">From <strong>{todayOrdersCount} orders</strong> placed today</span>
              <span className="kpi-sub-action" style={{ color: '#08267e' }}>View Finance →</span>
            </div>
          </div>
          <div className="kpi-curve-right-wing">
            <svg viewBox="0 0 120 140" preserveAspectRatio="none" className="kpi-curve-wing-svg">
              <path d="M 50 0 C 15 35 15 105 50 140 L 120 140 L 120 0 Z" fill="#eef2ff" />
            </svg>
            <div className="kpi-curve-icon-badge">
              <TrendingUp size={22} color="#08267e" />
            </div>
          </div>
        </div>

        {/* Card 3: Overall Total Sale */}
        <div 
          className="kpi-curve-card interactive-kpi-card" 
          style={{ '--accent-color': '#08267e', cursor: 'pointer' }}
          onClick={() => onNavigateTab('finance')}
          title="Open Financial Ledger, Refunds & Settlements"
        >
          <div className="kpi-curve-corner-accent"></div>
          <div className="kpi-curve-content">
            <div className="kpi-curve-tag">OVERALL SALES</div>
            <div className="kpi-curve-val">
              ₹ {overallSale.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="kpi-curve-sub">
              <span className="kpi-sub-desc">Total lifetime gross revenue in territory</span>
              <span className="kpi-sub-action" style={{ color: '#08267e' }}>Ledger &amp; Audit →</span>
            </div>
          </div>
          <div className="kpi-curve-right-wing">
            <svg viewBox="0 0 120 140" preserveAspectRatio="none" className="kpi-curve-wing-svg">
              <path d="M 50 0 C 15 35 15 105 50 140 L 120 140 L 120 0 Z" fill="#f1f5f9" />
            </svg>
            <div className="kpi-curve-icon-badge">
              <IndianRupee size={22} color="#08267e" />
            </div>
          </div>
        </div>

        {/* Card 4: Partner Commission */}
        <div 
          className="kpi-curve-card interactive-kpi-card" 
          style={{ '--accent-color': '#ea580c', cursor: 'pointer' }}
          onClick={() => onNavigateTab('finance')}
          title="Inspect Partner Commission Accruals & Remittance"
        >
          <div className="kpi-curve-corner-accent"></div>
          <div className="kpi-curve-content">
            <div className="kpi-curve-tag">PARTNER COMMISSION</div>
            <div className="kpi-curve-val">
              ₹ {totalComm.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="kpi-curve-sub">
              <span className="kpi-sub-desc">{commRate}% Margin per delivery</span>
              <span className="kpi-sub-action" style={{ color: '#ea580c' }}>Settlements →</span>
            </div>
          </div>
          <div className="kpi-curve-right-wing">
            <svg viewBox="0 0 120 140" preserveAspectRatio="none" className="kpi-curve-wing-svg">
              <path d="M 50 0 C 15 35 15 105 50 140 L 120 140 L 120 0 Z" fill="#ffedd5" />
            </svg>
            <div className="kpi-curve-icon-badge">
              <Sparkles size={22} color="#ea580c" />
            </div>
          </div>
        </div>

        {/* Card 5: Total Customers */}
        <div 
          className="kpi-curve-card interactive-kpi-card" 
          style={{ '--accent-color': '#7c3aed', cursor: 'pointer' }}
          onClick={() => onNavigateTab('customers')}
          title="View Registered Territory Consumers & Profiles"
        >
          <div className="kpi-curve-corner-accent"></div>
          <div className="kpi-curve-content">
            <div className="kpi-curve-tag">TOTAL CUSTOMERS</div>
            <div className="kpi-curve-val">
              {customers.length} <span style={{ fontSize: '15px', fontWeight: 600, color: '#64748b' }}>Customers</span>
            </div>
            <div className="kpi-curve-sub">
              <span className="kpi-sub-desc">Registered territory buyers</span>
              <span className="kpi-sub-action" style={{ color: '#7c3aed' }}>View Customers →</span>
            </div>
          </div>
          <div className="kpi-curve-right-wing">
            <svg viewBox="0 0 120 140" preserveAspectRatio="none" className="kpi-curve-wing-svg">
              <path d="M 50 0 C 15 35 15 105 50 140 L 120 140 L 120 0 Z" fill="#f3e8ff" />
            </svg>
            <div className="kpi-curve-icon-badge">
              <Users size={22} color="#7c3aed" />
            </div>
          </div>
        </div>

        {/* Card 6: In-Stock Health */}
        <div 
          className="kpi-curve-card interactive-kpi-card" 
          style={{ '--accent-color': '#08267e', cursor: 'pointer' }}
          onClick={() => onNavigateTab('inventory')}
          title="Manage Warehouse Inventory & Stock Levels"
        >
          <div className="kpi-curve-corner-accent"></div>
          <div className="kpi-curve-content">
            <div className="kpi-curve-tag">IN-STOCK HEALTH</div>
            <div className="kpi-curve-val">
              {stockStats.inStockCount} <span style={{ fontSize: '15px', fontWeight: 600, color: '#64748b' }}>In-Stock</span>
            </div>
            <div className="kpi-curve-sub">
              <span className="kpi-sub-desc">Out of {stockStats.totalSkus} catalog items</span>
              <span className="kpi-sub-action" style={{ color: '#08267e' }}>Manage Stock →</span>
            </div>
          </div>
          <div className="kpi-curve-right-wing">
            <svg viewBox="0 0 120 140" preserveAspectRatio="none" className="kpi-curve-wing-svg">
              <path d="M 50 0 C 15 35 15 105 50 140 L 120 140 L 120 0 Z" fill="#eef2ff" />
            </svg>
            <div className="kpi-curve-icon-badge">
              <Boxes size={22} color="#08267e" />
            </div>
          </div>
        </div>
      </div>

      {/* Mastership Bonus (1/7 - 7/7) & Binary Leg PV Rollup Card */}
      {(() => {
        const personalPv = Number(distributor?.personalPv || 0);
        const leftLegPv = Number(distributor?.leftLegPv || 0);
        const rightLegPv = Number(distributor?.rightLegPv || 0);
        const personalTarget = Number(distributor?.nextPersonalPvTarget || 700001);
        const legTarget = Number(distributor?.nextLegPvTarget || 2500000);
        const personalPct = Math.min(100, Math.round((personalPv / personalTarget) * 100));
        const leftPct = Math.min(100, Math.round((leftLegPv / legTarget) * 100));
        const rightPct = Math.min(100, Math.round((rightLegPv / legTarget) * 100));
        const stageLabel = distributor?.mastershipQualified
          ? `${distributor.mastershipStage} • ${distributor.mastershipRank}`
          : `0/7 • Next: ${distributor?.nextMastershipRank || 'Sales Master'} (1/7)`;

        return (
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '16px',
              padding: '18px 20px',
              marginBottom: '20px',
              boxShadow: '0 4px 14px rgba(15, 23, 42, 0.04)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#eef2ff', color: '#08267e', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Crown size={18} />
                </div>
                <div>
                  <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                    Mastership Bonus &amp; Binary PV Rollup
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748b' }}>
                    Dealership Rank: <strong style={{ color: '#08267e' }}>{distributor?.dealershipRank || 'Member'}</strong> • {stageLabel}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab && onNavigateTab('refer')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 14px',
                  borderRadius: '9px',
                  border: '1.5px solid #08267e',
                  background: '#ffffff',
                  color: '#08267e',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <span>View Binary Tree PV</span>
                <ArrowRight size={14} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px 14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#475569', fontWeight: 600 }}>
                  <span>Personal PV</span>
                  <span>{personalPct}%</span>
                </div>
                <div style={{ fontSize: '17px', fontWeight: 800, color: '#08267e', margin: '4px 0 6px' }}>
                  {personalPv.toLocaleString('en-IN')} PV
                </div>
                <div style={{ height: '6px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                  <div style={{ width: `${personalPct}%`, height: '100%', background: '#08267e', borderRadius: '999px' }} />
                </div>
                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '5px' }}>
                  Target: {personalTarget.toLocaleString('en-IN')} PV
                </div>
              </div>

              <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '12px', padding: '12px 14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#1e40af', fontWeight: 600 }}>
                  <span>Left Leg Group PV</span>
                  <span>{leftPct}%</span>
                </div>
                <div style={{ fontSize: '17px', fontWeight: 800, color: '#1d4ed8', margin: '4px 0 6px' }}>
                  {leftLegPv.toLocaleString('en-IN')} PV
                </div>
                <div style={{ height: '6px', background: '#dbeafe', borderRadius: '999px', overflow: 'hidden' }}>
                  <div style={{ width: `${leftPct}%`, height: '100%', background: '#2563eb', borderRadius: '999px' }} />
                </div>
                <div style={{ fontSize: '11px', color: '#1e40af', marginTop: '5px' }}>
                  Target: {legTarget.toLocaleString('en-IN')} PV
                </div>
              </div>

              <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '12px', padding: '12px 14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#065f46', fontWeight: 600 }}>
                  <span>Right Leg Group PV</span>
                  <span>{rightPct}%</span>
                </div>
                <div style={{ fontSize: '17px', fontWeight: 800, color: '#059669', margin: '4px 0 6px' }}>
                  {rightLegPv.toLocaleString('en-IN')} PV
                </div>
                <div style={{ height: '6px', background: '#d1fae5', borderRadius: '999px', overflow: 'hidden' }}>
                  <div style={{ width: `${rightPct}%`, height: '100%', background: '#059669', borderRadius: '999px' }} />
                </div>
                <div style={{ fontSize: '11px', color: '#065f46', marginTop: '5px' }}>
                  Target: {legTarget.toLocaleString('en-IN')} PV
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 3. The 5 Core Status KPI Cards (01 Placed, 02 Processing, 03 In Transit, 04 Delivered, 05 Delayed SLA) */}
      <div className="kpi-step-grid five-cols">
        {/* Step 01: PLACED */}
        <div
          className="kpi-step-card"
          style={{ '--step-bg': '#eef2ff', '--step-color': '#08267e' }}
          onClick={() => onNavigateTab('orders')}
          title="Filter New Placed Orders"
        >
          <div className="kpi-step-top-header">
            <div className="kpi-step-icon-badge">
              <Package size={20} color="#08267e" />
            </div>
            <div className="kpi-step-number">01</div>
            <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="kpi-step-wave-svg">
              <path d="M 0 12 Q 25 22 50 14 T 100 16 L 100 24 L 0 24 Z" fill="#ffffff" />
            </svg>
          </div>
          <div className="kpi-step-body">
            <div className="kpi-step-title">NEW (PLACED)</div>
            <div className="kpi-step-val">{placedCount}</div>
            <div className="kpi-step-sub">Awaiting warehouse pack</div>
          </div>
        </div>

        {/* Step 02: PROCESSING */}
        <div
          className="kpi-step-card"
          style={{ '--step-bg': '#fefce8', '--step-color': '#ca8a04' }}
          onClick={() => onNavigateTab('orders')}
          title="Filter Processing Orders"
        >
          <div className="kpi-step-top-header">
            <div className="kpi-step-icon-badge">
              <Clock size={20} color="#ca8a04" />
            </div>
            <div className="kpi-step-number">02</div>
            <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="kpi-step-wave-svg">
              <path d="M 0 12 Q 25 22 50 14 T 100 16 L 100 24 L 0 24 Z" fill="#ffffff" />
            </svg>
          </div>
          <div className="kpi-step-body">
            <div className="kpi-step-title">PROCESSING</div>
            <div className="kpi-step-val">{processingCount}</div>
            <div className="kpi-step-sub">Preparing for courier</div>
          </div>
        </div>

        {/* Step 03: IN TRANSIT */}
        <div
          className="kpi-step-card"
          style={{ '--step-bg': '#f5f3ff', '--step-color': '#7c3aed' }}
          onClick={() => onNavigateTab('orders')}
          title="Filter In Transit Orders"
        >
          <div className="kpi-step-top-header">
            <div className="kpi-step-icon-badge">
              <Truck size={20} color="#7c3aed" />
            </div>
            <div className="kpi-step-number">03</div>
            <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="kpi-step-wave-svg">
              <path d="M 0 12 Q 25 22 50 14 T 100 16 L 100 24 L 0 24 Z" fill="#ffffff" />
            </svg>
          </div>
          <div className="kpi-step-body">
            <div className="kpi-step-title">IN TRANSIT</div>
            <div className="kpi-step-val">{shippedCount}</div>
            <div className="kpi-step-sub">Dispatched with AWB</div>
          </div>
        </div>

        {/* Step 04: DELIVERED */}
        <div
          className="kpi-step-card"
          style={{ '--step-bg': '#f0fdf4', '--step-color': '#16a34a' }}
          onClick={() => onNavigateTab('orders')}
          title="Filter Delivered Orders"
        >
          <div className="kpi-step-top-header">
            <div className="kpi-step-icon-badge">
              <CheckCircle2 size={20} color="#16a34a" />
            </div>
            <div className="kpi-step-number">04</div>
            <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="kpi-step-wave-svg">
              <path d="M 0 12 Q 25 22 50 14 T 100 16 L 100 24 L 0 24 Z" fill="#ffffff" />
            </svg>
          </div>
          <div className="kpi-step-body">
            <div className="kpi-step-title">DELIVERED</div>
            <div className="kpi-step-val">{deliveredCount}</div>
            <div className="kpi-step-sub">Handover complete</div>
          </div>
        </div>

        {/* Step 05: DELAYED SLA */}
        <div
          className="kpi-step-card"
          style={{ '--step-bg': '#fee2e2', '--step-color': '#dc2626' }}
          onClick={() => onNavigateTab('orders')}
          title="Filter Delayed Orders"
        >
          <div className="kpi-step-top-header">
            <div className="kpi-step-icon-badge">
              <AlertTriangle size={20} color="#dc2626" />
            </div>
            <div className="kpi-step-number">05</div>
            <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="kpi-step-wave-svg">
              <path d="M 0 12 Q 25 22 50 14 T 100 16 L 100 24 L 0 24 Z" fill="#ffffff" />
            </svg>
          </div>
          <div className="kpi-step-body">
            <div className="kpi-step-title">DELAYED SLA</div>
            <div className="kpi-step-val" style={{ color: delayedOrders.length > 0 ? '#dc2626' : '#0f172a' }}>
              {delayedOrders.length}
            </div>
            <div className="kpi-step-sub">
              {delayedOrders.length > 0 ? 'Overdue 2-day delivery' : 'All within SLA'}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Superadmin-Style Overview Split: Recent Orders & Stock Health with Shortcuts */}
      <div className="atomy-overview-split" style={{ marginBottom: '32px' }}>
        {/* Left Card: Recent Customer Orders */}
        <div className="atomy-card-box">
          <div className="card-box-header">
            <div className="box-title-group">
              <Package size={18} color="#08267e" />
              <h3>Recent Customer Orders</h3>
            </div>
            <button className="link-button" onClick={() => onNavigateTab('orders')}>
              View All Orders ({displayOrders.length}) →
            </button>
          </div>

          {recentOrders.length === 0 ? (
            <div className="empty-box-note" style={{ padding: '36px', textAlign: 'center', color: '#64748b' }}>
              <Package size={32} color="#cbd5e1" style={{ marginBottom: '8px' }} />
              <div>No customer orders recorded in your territory yet.</div>
            </div>
          ) : (
            <div className="recent-orders-list">
              {recentOrders.map((o) => (
                <div
                  key={o.orderId || o.id}
                  className="recent-order-row clickable"
                  onClick={() => {
                    if (onNavigateTab) {
                      onNavigateTab('orders', null, o.orderId || o.id);
                    }
                  }}
                >
                  <div className="recent-order-left">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span className="order-id-badge">{o.orderId || o.id}</span>
                      {o.fulfillmentType === 'STORE_PICKUP' && (
                        <span style={{ fontSize: '10.5px', fontWeight: 700, background: '#fef3c7', color: '#b45309', padding: '1px 6px', borderRadius: '4px' }}>
                          🏢 Pickup
                        </span>
                      )}
                    </div>
                    <div className="customer-info-line">
                      <strong>{o.customerName || 'Customer'}</strong> • {o.city || o.state || distributor?.city || 'Local Territory'} ({formatTimeIST(o.createdAt || o.date)})
                    </div>
                    <div className="order-items-snippet">
                      {resolveOrderItems(o).map(it => `${it.name} (x${it.quantity})`).join(', ') || '1 item'}
                    </div>
                  </div>
                  <div className="order-row-right">
                    <span className="order-price">₹ {Number(o.totalAmount || 0).toLocaleString('en-IN')}</span>
                    <span className={`status-badge ${(o.orderStatus || 'PLACED').toLowerCase()}`}>{o.orderStatus || 'PLACED'}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Card: Warehouse Stock Health & Quick Action Center */}
        <div className="atomy-card-box">
          <div className="card-box-header">
            <div className="box-title-group">
              <Boxes size={18} color="#08267e" />
              <h3>Inventory &amp; Stock Health</h3>
            </div>
            <button className="link-button" onClick={() => onNavigateTab('inventory')}>
              Manage Catalog →
            </button>
          </div>

          <div className="inv-health-list">
            <div className="health-row">
              <span>Total Registered Catalog SKUs</span>
              <strong>{stockStats.totalSkus}</strong>
            </div>
            <div className="health-row">
              <span>In Stock Products</span>
              <strong className="text-green">
                {stockStats.inStockCount}
              </strong>
            </div>
            <div className="health-row">
              <span>Low Stock Warnings (&le; 10 units)</span>
              <strong className="text-yellow">{stockStats.lowStockCount}</strong>
            </div>
            <div className="health-row">
              <span>Out of Stock SKUs</span>
              <strong className="text-red">{stockStats.outOfStockCount}</strong>
            </div>
          </div>

          <div className="quick-actions-box">
            <div className="quick-actions-title">OPERATIONAL SHORTCUTS</div>
            <div className="quick-btn-grid">
              <button className="quick-action-tile tile-blue" onClick={() => onNavigateTab('inventory')}>
                <div className="quick-action-icon-wrap icon-blue">
                  <Plus size={16} />
                </div>
                <span>Add Product</span>
              </button>
              <button className="quick-action-tile tile-orange" onClick={() => onNavigateTab('orders')}>
                <div className="quick-action-icon-wrap icon-orange">
                  <Bell size={16} />
                </div>
                <span>Review New ({placedCount})</span>
              </button>
              <button className="quick-action-tile tile-purple" onClick={() => onNavigateTab('support')}>
                <div className="quick-action-icon-wrap icon-purple">
                  <Headphones size={16} />
                </div>
                <span>Support Desk ({openTicketsCount})</span>
              </button>
              <button className="quick-action-tile tile-teal" onClick={() => onNavigateTab('settings')}>
                <div className="quick-action-icon-wrap icon-teal">
                  <Volume2 size={16} />
                </div>
                <span>Sound Controls</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
