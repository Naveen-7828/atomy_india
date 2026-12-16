import React, { useState, useEffect, useMemo } from 'react';
import {
  ShoppingBag,
  Search,
  Plus,
  Minus,
  CheckCircle2,
  Package,
  IndianRupee,
  Clock,
  CreditCard,
  RefreshCw,
  X,
  ArrowRight,
  ArrowLeft,
  History,
  Trash2,
  Smartphone,
  Building2,
  Lock,
  ShieldCheck,
  QrCode,
  FileText,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import {
  fetchWarehouseCatalog,
  fetchWarehousePurchases,
  purchaseWarehouseStock,
} from '../../services/distributorService';
import DeliveryChallanModal from './DeliveryChallanModal';
import './DistributorPurchasePage.css';

const FALLBACK_IMG = 'https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg';

function formatInr(val) {
  return Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function DistributorPurchasePage({
  distributor,
  stockInterestsByProduct = {},
  onInventoryUpdated,
  isStandby = false,
  isLeaveLocked = false,
}) {
  const [subTab, setSubTab] = useState('catalog'); // 'catalog' | 'payment' | 'history'
  const [catalog, setCatalog] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [cartQty, setCartQty] = useState({}); // { productId: qty }
  const [paymentMethod, setPaymentMethod] = useState('ONLINE_UPI');
  const [upiApp, setUpiApp] = useState('gpay');
  const [upiId, setUpiId] = useState('');
  const [showQr, setShowQr] = useState(false);
  const [bankRef, setBankRef] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardName, setCardName] = useState('');
  const [completedOrder, setCompletedOrder] = useState(null);
  const [challanOrder, setChallanOrder] = useState(null);
  const [isMobileSummaryOpen, setIsMobileSummaryOpen] = useState(true);
  const [isPaying, setIsPaying] = useState(false);
  const [toast, setToast] = useState(null);

  const distId = distributor?.distributorId || distributor?.id || '';
  const isReadOnly = isStandby || isLeaveLocked;

  const loadData = async () => {
    setLoading(true);
    try {
      const [catRes, purRes] = await Promise.all([
        fetchWarehouseCatalog(),
        distId ? fetchWarehousePurchases(distId) : Promise.resolve([]),
      ]);
      setCatalog(Array.isArray(catRes) ? catRes : []);
      setPurchases(Array.isArray(purRes) ? purRes : []);
    } catch (err) {
      setToast({ type: 'error', text: err.message || 'Failed to load warehouse catalog' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [distId]);

  const categories = useMemo(() => {
    const s = new Set(catalog.map((p) => p.categoryId).filter(Boolean));
    return Array.from(s).sort();
  }, [catalog]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((p) => {
      if (categoryFilter !== 'ALL' && p.categoryId !== categoryFilter) return false;
      if (!q) return true;
      return (
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.id || '').toLowerCase().includes(q) ||
        String(p.categoryId || '').toLowerCase().includes(q)
      );
    });
  }, [catalog, searchQuery, categoryFilter]);

  const cartItems = useMemo(() => {
    const list = [];
    Object.entries(cartQty).forEach(([pid, qty]) => {
      if (qty > 0) {
        const prod = catalog.find((p) => String(p.id) === String(pid));
        if (prod) {
          const unitDp = Number(prod.dpPrice || prod.price || 0);
          list.push({
            product: prod,
            quantity: qty,
            unitDp,
            lineTotal: unitDp * qty,
          });
        }
      }
    });
    return list;
  }, [cartQty, catalog]);

  const cartSummary = useMemo(() => {
    const totalUnits = cartItems.reduce((s, it) => s + it.quantity, 0);
    const totalCost = cartItems.reduce((s, it) => s + it.lineTotal, 0);
    return { totalUnits, totalCost };
  }, [cartItems]);

  const updateQty = (pid, nextQty, maxStock = null) => {
    if (isReadOnly) return;
    let clean = Math.max(0, Math.floor(Number(nextQty) || 0));
    const cap = maxStock !== null && maxStock !== undefined ? Math.min(10, Math.max(0, Number(maxStock))) : 10;
    clean = Math.min(clean, cap);
    setCartQty((prev) => {
      const copy = { ...prev };
      if (clean <= 0) delete copy[pid];
      else copy[pid] = clean;
      return copy;
    });
  };

  const totalSpent = useMemo(
    () => (purchases || []).reduce((s, p) => s + Number(p.totalAmount || 0), 0),
    [purchases]
  );

  const needsInitial25k =
    distributor?.distributorRole !== 'SUB_DISTRIBUTOR' &&
    distributor?.initialStockCompleted === false &&
    totalSpent < 25000;
  const remainingForMin25k = needsInitial25k
    ? Math.max(0, 25000 - totalSpent - cartSummary.totalCost)
    : 0;

  const handleProceedToPayment = () => {
    if (isReadOnly || cartItems.length === 0) return;
    if (remainingForMin25k > 0) {
      setToast({
        type: 'error',
        text: `Mandatory ₹25,000 initial stock investment required. Add ₹${formatInr(remainingForMin25k)} more.`,
      });
      return;
    }
    setToast(null);
    setCompletedOrder(null);
    setSubTab('payment');
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCheckoutPurchase = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (isReadOnly || cartItems.length === 0 || isPaying) return;
    setIsPaying(true);
    setToast(null);
    try {
      const payloadItems = cartItems.map((it) => ({
        productId: it.product.id,
        quantity: it.quantity,
      }));
      const trimmedBankRef = bankRef.trim();
      const ref =
        paymentMethod === 'BANK_TRANSFER' && trimmedBankRef
          ? trimmedBankRef
          : `HPO-PAY-${Date.now().toString().slice(-6)}`;
      const res = await purchaseWarehouseStock(distId, payloadItems, paymentMethod, ref);
      setCompletedOrder({
        purchaseOrderId: res.purchaseOrderId || res.order?.purchaseOrderId || `HPO-${Date.now().toString().slice(-6)}`,
        paymentReference: ref,
        paymentMethod,
        totalAmount: cartSummary.totalCost,
        totalUnits: cartSummary.totalUnits,
        itemCount: cartItems.length,
        items: cartItems.map((it) => ({
          name: it.product.name,
          quantity: it.quantity,
          lineTotal: it.lineTotal,
        })),
      });
      setToast({
        type: 'success',
        text: res.message || 'Payment successful! Stock purchased and added to your Hub Inventory.',
      });
      setCartQty({});
      await loadData();
      if (onInventoryUpdated) onInventoryUpdated();
    } catch (err) {
      setToast({ type: 'error', text: err.message || 'Warehouse purchase failed' });
    } finally {
      setIsPaying(false);
    }
  };

  return (
    <div className="dp-purchase-page">
      {subTab !== 'payment' && (
        <div className="dp-header-row">
          <div>
            <h2 className="content-title">Warehouse Stock Deposit &amp; Challan</h2>
            <p className="content-subtitle">
              Stock your hub via Delivery Challan &amp; Refundable Stock Deposit (No B2B GST).
            </p>
          </div>

          <div className="dp-tabs">
            <button
              type="button"
              className={`dp-tab-btn ${subTab === 'catalog' ? 'active' : ''}`}
              onClick={() => setSubTab('catalog')}
            >
              <ShoppingBag size={15} />
              <span>Buy Warehouse Stock</span>
            </button>
            <button
              type="button"
              className={`dp-tab-btn ${subTab === 'history' ? 'active' : ''}`}
              onClick={() => setSubTab('history')}
            >
              <History size={15} />
              <span>Purchase History ({purchases.length})</span>
            </button>
          </div>
        </div>
      )}

      {needsInitial25k && subTab === 'catalog' && (
        <div
          style={{
            background: '#fffbeb',
            border: '1.5px solid #fde68a',
            borderRadius: '12px',
            padding: '12px 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <strong style={{ color: '#92400e', fontSize: '13.5px' }}>
              Mandatory Initial Hub Investment: ₹25,000.00 Minimum Stock Deposit
            </strong>
            <span style={{ fontSize: '12.5px', fontWeight: 700, color: remainingForMin25k > 0 ? '#b45309' : '#047857' }}>
              {remainingForMin25k > 0
                ? `Add ₹${formatInr(remainingForMin25k)} more to activate hub`
                : '₹25,000+ minimum reached! Ready to pay'}
            </span>
          </div>
          <div style={{ height: '7px', background: '#fef3c7', borderRadius: '999px', overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${Math.min(100, ((totalSpent + cartSummary.totalCost) / 25000) * 100)}%`,
                background: remainingForMin25k > 0 ? '#d97706' : '#059669',
                transition: 'width 0.2s ease',
              }}
            />
          </div>
        </div>
      )}

      {toast && (
        <div className={`dp-toast ${toast.type}`}>
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      {subTab === 'catalog' && (
        <div className="dp-split-layout">
          {/* Left: Warehouse Product Catalog */}
          <div className="dp-catalog-col">
            <div className="dp-filter-bar">
              <div className="dp-search-box">
                <Search size={16} />
                <input
                  type="text"
                  placeholder="Search warehouse products by name or ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <select
                className="dp-cat-select"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="ALL">All Categories</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c.replace(/_/g, ' ').toUpperCase()}
                  </option>
                ))}
              </select>
            </div>

            {loading ? (
              <div className="dp-loading">Loading central warehouse catalog...</div>
            ) : (
              <div className="dp-products-grid">
                {filteredCatalog.map((prod) => {
                  const qty = cartQty[prod.id] || 0;
                  const dp = Number(prod.dpPrice || prod.price || 0);
                  const mrp = Number(prod.price || dp);

                  return (
                    <div key={prod.id} className={`dp-product-card ${qty > 0 ? 'in-cart' : ''}`}>
                      <img
                        src={prod.image || FALLBACK_IMG}
                        alt={prod.name}
                        className="dp-prod-img"
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_IMG;
                        }}
                      />
                      <div className="dp-prod-body">
                        <div className="dp-prod-id">{prod.id}</div>
                        <h4 className="dp-prod-name">{prod.name}</h4>
                        {Number(stockInterestsByProduct[prod.id] || 0) > 0 && (
                          <div style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            background: '#fff7ed',
                            color: '#c2410c',
                            border: '1px solid #fed7aa',
                            borderRadius: '999px',
                            padding: '3px 9px',
                            fontSize: '11px',
                            fontWeight: 700,
                            marginBottom: '6px',
                          }}>
                            🔥 {stockInterestsByProduct[prod.id]} Customer{stockInterestsByProduct[prod.id] > 1 ? 's' : ''} Interested
                          </div>
                        )}
                        <div className="dp-price-row">
                          <div>
                            <span className="dp-dp-label">Hub Buy Price (DP)</span>
                            <div className="dp-dp-val">₹{formatInr(dp)}</div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <span className="dp-dp-label">Customer MRP</span>
                            <div className="dp-mrp-val">₹{formatInr(mrp)}</div>
                          </div>
                        </div>

                        <div className="dp-stock-meta">
                          <span>Max 10 / order</span>
                          {prod.pv > 0 && <span>{Number(prod.pv).toLocaleString('en-IN')} PV</span>}
                        </div>

                        <div className="dp-qty-controls">
                          {(prod.warehouseStock ?? 50) <= 0 ? (
                            <button type="button" className="dp-add-btn" disabled style={{ opacity: 0.65, cursor: 'not-allowed', borderColor: '#fecaca', color: '#dc2626', background: '#fef2f2' }}>
                              Out of Product
                            </button>
                          ) : (
                            <div className="dp-stepper">
                              <button
                                type="button"
                                disabled={isReadOnly || qty <= 0}
                                onClick={() => updateQty(prod.id, qty - 1, prod.warehouseStock ?? 50)}
                              >
                                <Minus size={14} />
                              </button>
                              <input
                                type="number"
                                min="0"
                                max={Math.min(10, prod.warehouseStock ?? 50)}
                                placeholder="0"
                                disabled={isReadOnly}
                                value={qty === 0 ? '' : qty}
                                onChange={(e) => updateQty(prod.id, e.target.value, prod.warehouseStock ?? 50)}
                              />
                              <button
                                type="button"
                                disabled={isReadOnly || qty >= Math.min(10, prod.warehouseStock ?? 50)}
                                onClick={() => updateQty(prod.id, qty + 1, prod.warehouseStock ?? 50)}
                              >
                                <Plus size={14} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Purchase Checkout Summary */}
          <div className={`dp-cart-col ${cartItems.length > 0 ? 'has-items' : ''} ${isMobileSummaryOpen ? 'mobile-expanded' : ''}`}>
            <div className="dp-cart-card">
              <div className="dp-cart-header-row">
                <h3>
                  <ShoppingBag size={18} />
                  <span>Hub Purchase Summary</span>
                </h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {cartItems.length > 0 && (
                    <button
                      type="button"
                      className="dp-mobile-summary-toggle"
                      onClick={() => setIsMobileSummaryOpen((v) => !v)}
                    >
                      <span>{isMobileSummaryOpen ? 'Hide' : `Items (${cartSummary.totalUnits})`}</span>
                      {isMobileSummaryOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                    </button>
                  )}
                  {cartItems.length > 0 && (
                    <button
                      type="button"
                      className="dp-clear-all-btn"
                      onClick={() => {
                        setCartQty({});
                        setIsMobileSummaryOpen(false);
                      }}
                      title="Remove all items"
                    >
                      Clear All
                    </button>
                  )}
                </div>
              </div>

              {cartItems.length === 0 ? (
                <p className="dp-cart-empty">
                  Select products from the warehouse catalog to restock your hub inventory.
                </p>
              ) : (
                <>
                  <div className="dp-cart-items">
                    {cartItems.map((it) => {
                      const maxAllowed = Math.min(10, it.product.warehouseStock ?? 50);
                      return (
                        <div key={it.product.id} className="dp-cart-item dp-cart-item-col">
                          <div className="dp-ci-top-row">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                              <img
                                src={it.product.image || FALLBACK_IMG}
                                alt={it.product.name}
                                className="dp-ci-thumb"
                                onError={(e) => {
                                  e.currentTarget.src = FALLBACK_IMG;
                                }}
                              />
                              <div className="dp-ci-info" style={{ minWidth: 0 }}>
                                <strong>{it.product.name}</strong>
                                <span>₹{formatInr(it.unitDp)} deposit / unit</span>
                              </div>
                            </div>
                            <div className="dp-ci-total">₹{formatInr(it.lineTotal)}</div>
                          </div>
                          <div className="dp-ci-actions-row">
                            <div className="dp-ci-stepper">
                              <button
                                type="button"
                                disabled={isReadOnly || it.quantity <= 1}
                                onClick={() => updateQty(it.product.id, it.quantity - 1, it.product.warehouseStock ?? 50)}
                                aria-label="Decrease quantity"
                              >
                                <Minus size={12} />
                              </button>
                              <span>{it.quantity}</span>
                              <button
                                type="button"
                                disabled={isReadOnly || it.quantity >= maxAllowed}
                                onClick={() => updateQty(it.product.id, it.quantity + 1, it.product.warehouseStock ?? 50)}
                                aria-label="Increase quantity"
                              >
                                <Plus size={12} />
                              </button>
                            </div>
                            <button
                              type="button"
                              className="dp-ci-trash-btn"
                              onClick={() => updateQty(it.product.id, 0)}
                              aria-label={`Remove ${it.product.name}`}
                              title="Remove product"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="dp-cart-totals">
                    <div className="dp-total-row">
                      <span>Total Units</span>
                      <strong>{cartSummary.totalUnits}</strong>
                    </div>
                    <div className="dp-total-row grand">
                      <span>Refundable Stock Deposit</span>
                      <strong>₹{formatInr(cartSummary.totalCost)}</strong>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="dp-checkout-btn"
                    disabled={isReadOnly || remainingForMin25k > 0}
                    style={remainingForMin25k > 0 ? { opacity: 0.6, cursor: 'not-allowed' } : undefined}
                    onClick={handleProceedToPayment}
                  >
                    <CreditCard size={16} />
                    <span>
                      {remainingForMin25k > 0
                        ? `Add ₹${formatInr(remainingForMin25k)} more (Min ₹25,000)`
                        : `Proceed to Pay ₹${formatInr(cartSummary.totalCost)}`}
                    </span>
                    {remainingForMin25k <= 0 && <ArrowRight size={16} />}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'payment' && (
        <div className="dp-payment-page">
          <div className="dp-payment-topbar">
            <button
              type="button"
              className="dp-back-btn"
              onClick={() => {
                setCompletedOrder(null);
                setSubTab('catalog');
              }}
            >
              <ArrowLeft size={16} />
              <span>Back to Warehouse Catalog</span>
            </button>
            <div className="dp-payment-hub-pill">
              <ShieldCheck size={15} />
              <span>{distributor?.hubName || distributor?.name || 'Hub'} • {distId || 'HUB'}</span>
            </div>
          </div>

          {completedOrder ? (
            <div className="dp-payment-success-card">
              <div className="dp-success-icon">
                <CheckCircle2 size={36} />
              </div>
              <h3>Payment Successful &amp; Hub Stocked!</h3>
              <p>
                Your warehouse order has been paid and {completedOrder.totalUnits} unit(s) across{' '}
                {completedOrder.itemCount} product(s) have been added to your Hub Inventory.
              </p>

              <div className="dp-success-meta">
                <div>
                  <span>Delivery Challan No.</span>
                  <strong>DC-{completedOrder.purchaseOrderId}</strong>
                </div>
                <div>
                  <span>Stock Deposit Receipt</span>
                  <strong>SDR-{completedOrder.paymentReference}</strong>
                </div>
                <div>
                  <span>Payment Method</span>
                  <strong>{String(completedOrder.paymentMethod).replace(/_/g, ' ')}</strong>
                </div>
                <div>
                  <span>Refundable Deposit Paid</span>
                  <strong>₹{formatInr(completedOrder.totalAmount)}</strong>
                </div>
              </div>

              <div className="dp-success-actions">
                <button
                  type="button"
                  className="dp-checkout-btn"
                  onClick={() => setChallanOrder(completedOrder)}
                >
                  <FileText size={16} />
                  <span>View / Print Challan &amp; Deposit Receipt</span>
                </button>
                <button
                  type="button"
                  className="dp-secondary-btn"
                  onClick={() => {
                    setCompletedOrder(null);
                    setSubTab('history');
                  }}
                >
                  <History size={16} />
                  <span>View Purchase History</span>
                </button>
                <button
                  type="button"
                  className="dp-secondary-btn"
                  onClick={() => {
                    setCompletedOrder(null);
                    setSubTab('catalog');
                  }}
                >
                  <ShoppingBag size={16} />
                  <span>Back to Catalog</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="dp-payment-grid">
              <form className="dp-payment-form-card" onSubmit={handleCheckoutPurchase}>
                <div className="dp-payment-card-head">
                  <h3>Select Payment Method</h3>
                  <span className="dp-secure-tag">
                    <Lock size={13} />
                    <span>256-Bit Encrypted Checkout</span>
                  </span>
                </div>

                <div className="dp-method-tabs">
                  <button
                    type="button"
                    className={`dp-method-tab ${paymentMethod === 'ONLINE_UPI' ? 'active' : ''}`}
                    onClick={() => setPaymentMethod('ONLINE_UPI')}
                  >
                    <Smartphone size={17} />
                    <span>Online / UPI</span>
                  </button>
                  <button
                    type="button"
                    className={`dp-method-tab ${paymentMethod === 'BANK_TRANSFER' ? 'active' : ''}`}
                    onClick={() => setPaymentMethod('BANK_TRANSFER')}
                  >
                    <Building2 size={17} />
                    <span>NEFT / IMPS</span>
                  </button>
                  <button
                    type="button"
                    className={`dp-method-tab ${paymentMethod === 'CARD' ? 'active' : ''}`}
                    onClick={() => setPaymentMethod('CARD')}
                  >
                    <CreditCard size={17} />
                    <span>Corporate / Debit Card</span>
                  </button>
                </div>

                {paymentMethod === 'ONLINE_UPI' && (
                  <div className="dp-method-body">
                    <div className="dp-upi-apps">
                      {[
                        { id: 'gpay', label: 'Google Pay' },
                        { id: 'phonepe', label: 'PhonePe' },
                        { id: 'paytm', label: 'Paytm' },
                        { id: 'bhim', label: 'BHIM UPI' },
                      ].map((app) => (
                        <button
                          key={app.id}
                          type="button"
                          className={`dp-upi-chip ${upiApp === app.id ? 'active' : ''}`}
                          onClick={() => setUpiApp(app.id)}
                        >
                          {app.label}
                        </button>
                      ))}
                    </div>

                    <div className="dp-field-group">
                      <label>UPI ID (Optional for Quick Request)</label>
                      <input
                        type="text"
                        placeholder="e.g. yourhub@okaxis"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                      />
                    </div>

                    <button
                      type="button"
                      className="dp-qr-toggle"
                      onClick={() => setShowQr((v) => !v)}
                    >
                      <QrCode size={15} />
                      <span>{showQr ? 'Hide UPI QR Code' : 'Show Instant UPI QR Code'}</span>
                    </button>

                    {showQr && (
                      <div className="dp-qr-box">
                        <QrCode size={96} strokeWidth={1.5} color="#08267e" />
                        <div>
                          <strong>Scan &amp; Pay ₹{formatInr(cartSummary.totalCost)}</strong>
                          <span>Atomy India Central Warehouse • UPI Merchant</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {paymentMethod === 'BANK_TRANSFER' && (
                  <div className="dp-method-body">
                    <div className="dp-bank-details">
                      <div><span>Beneficiary</span><strong>Atomy India Central Warehouse</strong></div>
                      <div><span>Account No.</span><strong>50200084719230</strong></div>
                      <div><span>IFSC Code</span><strong>HDFC0000148</strong></div>
                      <div><span>Branch</span><strong>Bengaluru Corporate Hub</strong></div>
                    </div>
                    <div className="dp-field-group">
                      <label>UTR / IMPS Transaction Reference (Optional)</label>
                      <input
                        type="text"
                        placeholder="Enter 12-digit UTR or leave blank to auto-generate"
                        value={bankRef}
                        onChange={(e) => setBankRef(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {paymentMethod === 'CARD' && (
                  <div className="dp-method-body">
                    <div className="dp-field-group">
                      <label>Card Number</label>
                      <input
                        type="text"
                        placeholder="4532 •••• •••• 8891"
                        maxLength={19}
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                      />
                    </div>
                    <div className="dp-field-row">
                      <div className="dp-field-group">
                        <label>Expiry (MM/YY)</label>
                        <input
                          type="text"
                          placeholder="08/29"
                          maxLength={5}
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                        />
                      </div>
                      <div className="dp-field-group">
                        <label>CVV</label>
                        <input
                          type="password"
                          placeholder="•••"
                          maxLength={4}
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="dp-field-group">
                      <label>Cardholder / Hub Name</label>
                      <input
                        type="text"
                        placeholder="Name on corporate/debit card"
                        value={cardName}
                        onChange={(e) => setCardName(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  className="dp-checkout-btn dp-pay-submit-btn"
                  disabled={isPaying || isReadOnly || cartItems.length === 0}
                >
                  {isPaying ? (
                    <span>Confirming Deposit &amp; Issuing Challan...</span>
                  ) : (
                    <>
                      <Lock size={16} />
                      <span>Pay ₹{formatInr(cartSummary.totalCost)} Deposit &amp; Stock Hub</span>
                    </>
                  )}
                </button>
              </form>

              <div className="dp-payment-summary-card">
                <h3>Stock Deposit Summary ({cartSummary.totalUnits} units)</h3>
                <div className="dp-payment-items-list">
                  {cartItems.map((it) => (
                    <div key={it.product.id} className="dp-payment-item-row">
                      <div>
                        <strong>{it.product.name}</strong>
                        <span>{it.quantity} × ₹{formatInr(it.unitDp)} refundable deposit</span>
                      </div>
                      <strong>₹{formatInr(it.lineTotal)}</strong>
                    </div>
                  ))}
                </div>
                <div className="dp-cart-totals">
                  <div>
                    <span>Total Units</span>
                    <strong>{cartSummary.totalUnits}</strong>
                  </div>
                  <div>
                    <span>B2B GST on Challan</span>
                    <strong>₹0.00 (Consignment)</strong>
                  </div>
                  <div className="dp-total-pay">
                    <span>Refundable Stock Deposit</span>
                    <strong>₹{formatInr(cartSummary.totalCost)}</strong>
                  </div>
                </div>
                <p className="dp-settlement-note">
                  Issued via Delivery Challan &amp; Stock Deposit Receipt (No B2B GST). Deposit + commission + delivery fee settled in Payouts.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'history' && (
        <div className="dp-history-wrap">
          <div className="dp-history-banner">
            <span>Total Warehouse Purchases Paid:</span>
            <strong>₹{formatInr(totalSpent)}</strong>
          </div>

          <div className="dp-table-wrap">
            <table className="dp-table">
              <thead>
                <tr>
                  <th>CHALLAN &amp; ORDER</th>
                  <th>CONSIGNMENT ITEMS</th>
                  <th style={{ paddingRight: '24px' }}>DEPOSIT RECEIPT</th>
                  <th style={{ textAlign: 'center', whiteSpace: 'nowrap', paddingLeft: '20px', paddingRight: '20px' }}>
                    DEPOSIT PAID<br />(DP)
                  </th>
                  <th>DOCUMENT</th>
                </tr>
              </thead>
              <tbody>
                {purchases.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>
                      No warehouse stock deposits recorded yet.
                    </td>
                  </tr>
                ) : (
                  purchases.map((po) => (
                    <tr key={po.purchaseOrderId || po.id}>
                      <td>
                        <div style={{ fontWeight: 800, color: '#08267e' }}>DC-{po.purchaseOrderId}</div>
                        <div style={{ fontSize: 12, color: '#64748b' }}>
                          {po.purchasedAt ? new Date(po.purchasedAt).toLocaleString('en-IN') : 'Recent'}
                        </div>
                      </td>
                      <td>
                        {(po.items || []).map((it, idx) => (
                          <div key={idx} style={{ fontSize: 12.5 }}>
                            <strong>{it.productName}</strong> × {it.quantity} (₹{formatInr(it.unitDpPrice)})
                          </div>
                        ))}
                      </td>
                      <td>
                        <div>{String(po.paymentMethod || 'ONLINE_UPI').replace(/_/g, ' ')}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>SDR-{po.paymentReference}</div>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 800 }}>
                        ₹{formatInr(po.totalAmount)}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="dp-secondary-btn"
                          style={{ padding: '6px 10px', fontSize: '12px' }}
                          onClick={() => setChallanOrder(po)}
                        >
                          <FileText size={13} />
                          <span>Challan &amp; Receipt</span>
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
      {challanOrder && (
        <DeliveryChallanModal
          order={challanOrder}
          distributor={distributor}
          onClose={() => setChallanOrder(null)}
        />
      )}
    </div>
  );
}
