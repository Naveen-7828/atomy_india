import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  ActivityIndicator,
  Modal,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';
import {
  fetchWarehouseCatalog,
  fetchWarehousePurchases,
  purchaseWarehouseStock,
} from '../../services/distributorApi';

const FALLBACK_IMG = 'https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg';

function formatInr(val) {
  return Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function DistributorPurchaseScreen({
  distributorId,
  distributor,
  isReadOnly = false,
  onInventoryUpdated,
  onToast,
  registerBackHandler,
}) {
  const [subTab, setSubTab] = useState('catalog'); // 'catalog' | 'payment' | 'history'
  const [catalog, setCatalog] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [cartQty, setCartQty] = useState({});
  const [showCartItems, setShowCartItems] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('ONLINE_UPI');
  const [upiId, setUpiId] = useState('');
  const [bankRef, setBankRef] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [paying, setPaying] = useState(false);
  const [completedOrder, setCompletedOrder] = useState(null);
  const [challanOrder, setChallanOrder] = useState(null);

  useEffect(() => {
    if (!registerBackHandler) return undefined;
    registerBackHandler(() => {
      if (subTab === 'payment') {
        setCompletedOrder(null);
        setSubTab('catalog');
        return true;
      }
      return false;
    });
    return () => registerBackHandler(null);
  }, [registerBackHandler, subTab]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [cat, pur] = await Promise.all([
        fetchWarehouseCatalog(),
        distributorId ? fetchWarehousePurchases(distributorId) : Promise.resolve([]),
      ]);
      setCatalog(Array.isArray(cat) ? cat : []);
      setPurchases(Array.isArray(pur) ? pur : []);
    } catch (err) {
      onToast && onToast(err.message || 'Failed to load warehouse catalog', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [distributorId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter(
      (p) =>
        !q ||
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.id || '').toLowerCase().includes(q)
    );
  }, [catalog, search]);

  const cartItems = useMemo(() => {
    return Object.entries(cartQty)
      .filter(([, q]) => q > 0)
      .map(([pid, q]) => {
        const prod = catalog.find((p) => String(p.id) === String(pid));
        if (!prod) return null;
        const dp = Number(prod.dpPrice || prod.price || 0);
        return { product: prod, quantity: q, unitDp: dp, lineTotal: dp * q };
      })
      .filter(Boolean);
  }, [cartQty, catalog]);

  const totalCost = useMemo(
    () => cartItems.reduce((s, it) => s + it.lineTotal, 0),
    [cartItems]
  );

  const totalUnits = useMemo(
    () => cartItems.reduce((s, it) => s + it.quantity, 0),
    [cartItems]
  );

  const setQty = (pid, next, maxStock = null) => {
    if (isReadOnly) return;
    let clean = Math.max(0, Math.floor(Number(next) || 0));
    const cap = maxStock !== null && maxStock !== undefined ? Math.min(10, Math.max(0, Number(maxStock))) : 10;
    clean = Math.min(clean, cap);
    setCartQty((prev) => {
      const copy = { ...prev };
      if (clean <= 0) delete copy[pid];
      else copy[pid] = clean;
      return copy;
    });
  };

  const handleProceedToPayment = () => {
    if (isReadOnly || cartItems.length === 0) return;
    setCompletedOrder(null);
    setSubTab('payment');
  };

  const handlePurchase = async () => {
    if (isReadOnly || cartItems.length === 0 || paying) return;
    setPaying(true);
    try {
      const items = cartItems.map((it) => ({
        productId: it.product.id,
        quantity: it.quantity,
      }));
      const trimmedBankRef = bankRef.trim();
      const ref =
        paymentMethod === 'BANK_TRANSFER' && trimmedBankRef
          ? trimmedBankRef
          : `HPO-MOB-${Date.now().toString().slice(-6)}`;
      const res = await purchaseWarehouseStock(distributorId, items, paymentMethod, ref);
      const poId = res.purchaseOrderId || res.order?.purchaseOrderId || `HPO-${Date.now().toString().slice(-6)}`;
      setCompletedOrder({
        purchaseOrderId: poId,
        paymentReference: ref,
        paymentMethod,
        totalAmount: totalCost,
        totalUnits,
        items: cartItems.map((it) => ({
          productId: it.product.id,
          productName: it.product.name,
          quantity: it.quantity,
          unitDpPrice: it.unitDp,
          lineTotal: it.lineTotal,
        })),
      });
      onToast && onToast(res.message || 'Deposit paid & Hub stocked under Delivery Challan!', 'success');
      setCartQty({});
      await loadAll();
      onInventoryUpdated && onInventoryUpdated();
    } catch (err) {
      onToast && onToast(err.message || 'Purchase failed', 'error');
    } finally {
      setPaying(false);
    }
  };

  return (
    <View style={styles.container}>
      {subTab !== 'payment' && (
        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[styles.tabBtn, subTab === 'catalog' && styles.tabBtnActive]}
            onPress={() => setSubTab('catalog')}
          >
            <Text style={[styles.tabText, subTab === 'catalog' && styles.tabTextActive]}>
              Stock Deposit
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, subTab === 'history' && styles.tabBtnActive]}
            onPress={() => setSubTab('history')}
          >
            <Text style={[styles.tabText, subTab === 'history' && styles.tabTextActive]}>
              Challans ({purchases.length})
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {subTab === 'catalog' && (
        <>
          <View style={styles.challanNote}>
            <Ionicons name="document-text-outline" size={15} color={COLORS.primary} />
            <Text style={styles.challanNoteText}>
              Delivery Challan &amp; Refundable Stock Deposit (No B2B GST — GST billed once to customer)
            </Text>
          </View>

          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={16} color={COLORS.textMuted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search warehouse products..."
              placeholderTextColor={COLORS.textLight}
              value={search}
              onChangeText={setSearch}
            />
          </View>

          {loading ? (
            <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 40 }} />
          ) : (
            <ScrollView contentContainerStyle={{ paddingBottom: cartItems.length > 0 ? 185 : 115 }}>
              {filtered.map((prod) => {
                const qty = cartQty[prod.id] || 0;
                const dp = Number(prod.dpPrice || prod.price || 0);
                const stockLeft = prod.warehouseStock ?? 50;
                return (
                  <View key={prod.id} style={styles.card}>
                    <Image
                      source={{ uri: prod.image || FALLBACK_IMG }}
                      style={styles.img}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.prodName} numberOfLines={2}>
                        {prod.name}
                      </Text>
                      <Text style={styles.dpText}>
                        Deposit: ₹{dp.toLocaleString('en-IN')} • MRP: ₹
                        {Number(prod.price || dp).toLocaleString('en-IN')}
                      </Text>
                      <View style={styles.qtyRow}>
                        {qty === 0 ? (
                          <TouchableOpacity
                            style={styles.addBtn}
                            disabled={isReadOnly || stockLeft <= 0}
                            onPress={() => setQty(prod.id, 1, stockLeft)}
                          >
                            <Text style={styles.addBtnText}>
                              {stockLeft <= 0 ? 'Out of Product' : '+ Select Qty (Max 10)'}
                            </Text>
                          </TouchableOpacity>
                        ) : (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <View style={styles.stepper}>
                              <TouchableOpacity onPress={() => setQty(prod.id, qty - 1, stockLeft)} style={styles.stepBtn}>
                                <Text style={styles.stepBtnText}>-</Text>
                              </TouchableOpacity>
                              <Text style={styles.qtyVal}>{qty}</Text>
                              <TouchableOpacity onPress={() => setQty(prod.id, qty + 1, stockLeft)} style={styles.stepBtn}>
                                <Text style={styles.stepBtnText}>+</Text>
                              </TouchableOpacity>
                            </View>
                            <TouchableOpacity onPress={() => setQty(prod.id, 0)} style={styles.trashBtn}>
                              <Ionicons name="trash-outline" size={16} color="#dc2626" />
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          )}

          {cartItems.length > 0 && (
            <View style={styles.checkoutBar}>
              {showCartItems && (
                <ScrollView style={styles.checkoutItemsList} nestedScrollEnabled showsVerticalScrollIndicator={false}>
                  {cartItems.map((c) => {
                    const pid = c.product?.id;
                    const pName = c.product?.name || pid || 'Product';
                    const pQty = c.quantity || 0;
                    const pTotal = c.lineTotal ?? Number(c.product?.dpPrice || c.product?.price || 0) * pQty;
                    return (
                      <View key={pid} style={styles.checkoutItemRow}>
                        <Text style={styles.checkoutItemName} numberOfLines={1}>
                          {pName}
                        </Text>
                        <Text style={styles.checkoutItemQty}>×{pQty}</Text>
                        <Text style={styles.checkoutItemAmt}>₹{formatInr(pTotal)}</Text>
                        <TouchableOpacity
                          onPress={() => setQty(pid, 0)}
                          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                        >
                          <Ionicons name="close-circle" size={16} color="#EF4444" />
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </ScrollView>
              )}

              <TouchableOpacity
                style={styles.checkoutPreviewRow}
                activeOpacity={0.8}
                onPress={() => setShowCartItems((v) => !v)}
              >
                <Text style={styles.checkoutPreviewText} numberOfLines={1}>
                  Added: {cartItems.map((c) => `${c.product?.name || c.product?.id} (×${c.quantity})`).join(', ')}
                </Text>
                <View style={styles.checkoutToggleBadge}>
                  <Text style={styles.checkoutToggleText}>
                    {showCartItems ? 'Hide' : 'Items'}
                  </Text>
                  <Ionicons
                    name={showCartItems ? 'chevron-down' : 'chevron-up'}
                    size={13}
                    color={COLORS.primary}
                  />
                </View>
              </TouchableOpacity>

              <View style={styles.checkoutBottomRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.checkoutLabel} numberOfLines={1}>
                    {cartItems.length} item(s) • {totalUnits} units
                  </Text>
                  <Text style={styles.checkoutTotal}>₹{formatInr(totalCost)}</Text>
                </View>
                <TouchableOpacity
                  onPress={() => {
                    setCartQty({});
                    setShowCartItems(false);
                  }}
                  style={styles.checkoutClearBtn}
                  accessibilityLabel="Clear cart"
                >
                  <Ionicons name="trash-outline" size={17} color="#DC2626" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.payBtn}
                  disabled={isReadOnly}
                  onPress={handleProceedToPayment}
                >
                  <Text style={styles.payBtnText}>Proceed to Pay →</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </>
      )}

      {subTab === 'payment' && (
        <ScrollView contentContainerStyle={{ paddingBottom: 105 }}>

          {completedOrder ? (
            <View style={styles.successCard}>
              <Ionicons name="checkmark-circle" size={48} color="#047857" />
              <Text style={styles.successTitle}>Deposit Paid &amp; Hub Stocked!</Text>
              <Text style={styles.successSub}>
                {completedOrder.totalUnits} units added to your Hub Inventory under Delivery Challan.
              </Text>
              <View style={styles.metaBox}>
                <View style={styles.metaRow}>
                  <Text style={styles.metaLbl}>Delivery Challan</Text>
                  <Text style={styles.metaVal}>DC-{completedOrder.purchaseOrderId}</Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaLbl}>Deposit Receipt</Text>
                  <Text style={styles.metaVal}>SDR-{completedOrder.paymentReference}</Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaLbl}>Refundable Deposit</Text>
                  <Text style={styles.metaVal}>₹{formatInr(completedOrder.totalAmount)}</Text>
                </View>
              </View>
              <TouchableOpacity
                style={[styles.primaryFullBtn, { backgroundColor: COLORS.primary }]}
                onPress={() => setChallanOrder(completedOrder)}
              >
                <Ionicons name="document-text-outline" size={16} color="#fff" />
                <Text style={styles.primaryFullBtnText}>View Challan &amp; Deposit Receipt</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.outlineFullBtn}
                onPress={() => {
                  setCompletedOrder(null);
                  setSubTab('history');
                }}
              >
                <Text style={styles.outlineFullBtnText}>View Challan History</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={styles.payCard}>
                <Text style={styles.sectionTitle}>Select Payment Method</Text>
                <View style={styles.methodRow}>
                  {[
                    { id: 'ONLINE_UPI', label: 'Online / UPI' },
                    { id: 'BANK_TRANSFER', label: 'NEFT / IMPS' },
                    { id: 'CARD', label: 'Card' },
                  ].map((m) => (
                    <TouchableOpacity
                      key={m.id}
                      style={[styles.methodChip, paymentMethod === m.id && styles.methodChipActive]}
                      onPress={() => setPaymentMethod(m.id)}
                    >
                      <Text style={[styles.methodChipText, paymentMethod === m.id && styles.methodChipTextActive]}>
                        {m.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {paymentMethod === 'ONLINE_UPI' && (
                  <TextInput
                    style={styles.input}
                    placeholder="Enter UPI ID (optional, e.g. hub@okaxis)"
                    placeholderTextColor={COLORS.textLight}
                    value={upiId}
                    onChangeText={setUpiId}
                  />
                )}

                {paymentMethod === 'BANK_TRANSFER' && (
                  <View style={{ gap: 8 }}>
                    <View style={styles.bankInfoBox}>
                      <Text style={styles.bankInfoText}>A/C: 50200084719230 • IFSC: HDFC0000148</Text>
                      <Text style={styles.bankInfoText}>Atomy India Central Warehouse (Bengaluru)</Text>
                    </View>
                    <TextInput
                      style={styles.input}
                      placeholder="UTR / Reference (optional)"
                      placeholderTextColor={COLORS.textLight}
                      value={bankRef}
                      onChangeText={setBankRef}
                    />
                  </View>
                )}

                {paymentMethod === 'CARD' && (
                  <View style={{ gap: 8 }}>
                    <TextInput
                      style={styles.input}
                      placeholder="Card Number"
                      placeholderTextColor={COLORS.textLight}
                      keyboardType="number-pad"
                      value={cardNumber}
                      onChangeText={setCardNumber}
                    />
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TextInput
                        style={[styles.input, { flex: 1 }]}
                        placeholder="MM/YY"
                        placeholderTextColor={COLORS.textLight}
                        value={cardExpiry}
                        onChangeText={setCardExpiry}
                      />
                      <TextInput
                        style={[styles.input, { flex: 1 }]}
                        placeholder="CVV"
                        placeholderTextColor={COLORS.textLight}
                        secureTextEntry
                        value={cardCvv}
                        onChangeText={setCardCvv}
                      />
                    </View>
                  </View>
                )}
              </View>

              <View style={styles.payCard}>
                <Text style={styles.sectionTitle}>Stock Deposit Summary ({totalUnits} units)</Text>
                {cartItems.map((it) => (
                  <View key={it.product.id} style={styles.summaryLine}>
                    <Text style={{ flex: 1, fontSize: 12.5, color: '#334155' }}>
                      {it.product.name} × {it.quantity}
                    </Text>
                    <Text style={{ fontWeight: '700', color: '#0f172a' }}>₹{formatInr(it.lineTotal)}</Text>
                  </View>
                ))}
                <View style={styles.summaryDivider} />
                <View style={styles.summaryLine}>
                  <Text style={{ fontSize: 12, color: '#64748b' }}>B2B GST on Challan</Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#047857' }}>₹0.00 (Consignment)</Text>
                </View>
                <View style={styles.summaryLine}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.primary }}>Refundable Deposit</Text>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: COLORS.primary }}>₹{formatInr(totalCost)}</Text>
                </View>

                <TouchableOpacity
                  style={[styles.primaryFullBtn, { backgroundColor: COLORS.primary, marginTop: 10 }]}
                  disabled={paying || isReadOnly}
                  onPress={handlePurchase}
                >
                  <Ionicons name="lock-closed" size={16} color="#fff" />
                  <Text style={styles.primaryFullBtnText}>
                    {paying ? 'Confirming Deposit...' : `Pay ₹${formatInr(totalCost)} Deposit & Stock Hub`}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Basic Hub & Consignment Information Card */}
              <View style={styles.payCard}>
                <Text style={styles.sectionTitle}>Basic Information &amp; Policy</Text>
                <View style={styles.summaryLine}>
                  <Text style={styles.infoLbl}>Receiving Hub</Text>
                  <Text style={styles.infoVal}>
                    {distributor?.businessName || 'Regional Hub'} (PIN {distributor?.primaryPincode || '—'})
                  </Text>
                </View>
                <View style={styles.summaryLine}>
                  <Text style={styles.infoLbl}>Source Warehouse</Text>
                  <Text style={styles.infoVal}>Central Warehouse (Bengaluru)</Text>
                </View>
                <View style={styles.summaryLine}>
                  <Text style={styles.infoLbl}>Document Type</Text>
                  <Text style={styles.infoVal}>Delivery Challan (Consignment)</Text>
                </View>
                <View style={styles.summaryLine}>
                  <Text style={styles.infoLbl}>Stock Credit</Text>
                  <Text style={[styles.infoVal, { color: '#047857' }]}>Instant upon payment</Text>
                </View>
                <View style={styles.bankInfoBox}>
                  <Text style={styles.bankInfoText}>
                    • 100% Refundable Security Deposit — no B2B GST is charged on Delivery Challans.
                  </Text>
                  <Text style={styles.bankInfoText}>
                    • Deposit is refunded along with your hub commission &amp; delivery fee when customer orders are completed.
                  </Text>
                </View>
              </View>
            </>
          )}
        </ScrollView>
      )}

      {subTab === 'history' && (
        <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
          {purchases.length === 0 ? (
            <Text style={styles.emptyText}>No warehouse stock deposits recorded yet.</Text>
          ) : (
            purchases.map((po) => (
              <View key={po.purchaseOrderId || po.id} style={styles.histCard}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View>
                    <Text style={styles.histId}>DC-{po.purchaseOrderId}</Text>
                    <Text style={{ fontSize: 11, color: '#64748b' }}>SDR-{po.paymentReference || po.purchaseOrderId}</Text>
                  </View>
                  <Text style={styles.histAmt}>₹{formatInr(po.totalAmount)}</Text>
                </View>
                {(po.items || []).map((it, idx) => (
                  <Text key={idx} style={styles.histItem}>
                    {it.productName} × {it.quantity}
                  </Text>
                ))}
                <TouchableOpacity
                  style={styles.challanBtn}
                  onPress={() => setChallanOrder(po)}
                >
                  <Ionicons name="document-text-outline" size={14} color={COLORS.primary} />
                  <Text style={styles.challanBtnText}>View Challan &amp; Deposit Receipt</Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </ScrollView>
      )}

      {/* Delivery Challan & Stock Deposit Receipt Modal */}
      <Modal visible={Boolean(challanOrder)} transparent animationType="slide" onRequestClose={() => setChallanOrder(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Delivery Challan &amp; Deposit Receipt</Text>
              <TouchableOpacity onPress={() => setChallanOrder(null)}>
                <Ionicons name="close" size={22} color="#334155" />
              </TouchableOpacity>
            </View>
            {challanOrder && (
              <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 12 }}>
                <View style={styles.bankInfoBox}>
                  <Text style={{ fontWeight: '800', color: COLORS.primary, fontSize: 13 }}>
                    DELIVERY CHALLAN (GST RULE 55): DC-{challanOrder.purchaseOrderId}
                  </Text>
                  <Text style={styles.bankInfoText}>
                    Consignor: Atomy India Central Warehouse, Bengaluru
                  </Text>
                  <Text style={styles.bankInfoText}>
                    Consignee: {distributor?.businessName || 'Regional Hub'} ({distributorId || 'HUB'})
                  </Text>
                </View>
                {(challanOrder.items || []).map((it, idx) => (
                  <View key={idx} style={styles.summaryLine}>
                    <Text style={{ flex: 1, fontSize: 12.5, color: '#0f172a' }}>
                      {it.productName} × {it.quantity}
                    </Text>
                    <Text style={{ fontWeight: '700', color: COLORS.primary }}>
                      ₹{formatInr(it.lineTotal)}
                    </Text>
                  </View>
                ))}
                <View style={[styles.bankInfoBox, { backgroundColor: '#ecfdf5', borderColor: '#a7f3d0' }]}>
                  <Text style={{ fontWeight: '800', color: '#065f46', fontSize: 12.5 }}>
                    DEPOSIT RECEIPT: SDR-{challanOrder.paymentReference || challanOrder.purchaseOrderId}
                  </Text>
                  <Text style={{ fontSize: 12, color: '#047857', marginTop: 4 }}>
                    Refundable Stock Deposit: ₹{formatInr(challanOrder.totalAmount)} (No B2B GST charged; refunded + commission + delivery fee on customer orders).
                  </Text>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 14, paddingTop: 10 },
  tabRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  tabBtn: { flex: 1, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#fff', alignItems: 'center' },
  tabBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  tabText: { fontSize: 13, fontWeight: '700', color: '#334155' },
  tabTextActive: { color: '#fff' },
  challanNote: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#eef2ff', borderColor: '#c7d2fe', borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7, marginBottom: 10 },
  challanNoteText: { flex: 1, fontSize: 11.5, color: COLORS.primary, fontWeight: '600' },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 12, gap: 8 },
  searchInput: { flex: 1, fontSize: 13.5, color: '#0f172a' },
  card: { flexDirection: 'row', gap: 12, backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  img: { width: 68, height: 68, borderRadius: 8, backgroundColor: '#f8fafc' },
  prodName: { fontSize: 13.5, fontWeight: '700', color: '#0f172a' },
  dpText: { fontSize: 12, color: COLORS.primary, fontWeight: '700', marginTop: 4 },
  qtyRow: { marginTop: 8, flexDirection: 'row' },
  addBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: COLORS.primary },
  addBtnText: { color: COLORS.primary, fontWeight: '700', fontSize: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: COLORS.primary, borderRadius: 8 },
  stepBtn: { paddingHorizontal: 12, paddingVertical: 4, backgroundColor: '#eef2ff' },
  stepBtnText: { fontWeight: '800', color: COLORS.primary, fontSize: 15 },
  qtyVal: { paddingHorizontal: 14, fontWeight: '800', color: '#0f172a' },
  trashBtn: { padding: 6, borderRadius: 8, backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca' },
  checkoutBar: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 84,
    zIndex: 30,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 14,
  },
  checkoutItemsList: {
    maxHeight: 130,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingBottom: 6,
  },
  checkoutItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  checkoutItemName: { flex: 1, fontSize: 12, fontWeight: '700', color: '#0F172A' },
  checkoutItemQty: { fontSize: 11.5, fontWeight: '800', color: COLORS.primary },
  checkoutItemAmt: { fontSize: 12, fontWeight: '800', color: '#0F172A', minWidth: 68, textAlign: 'right' },
  checkoutPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  checkoutPreviewText: { flex: 1, fontSize: 11.5, fontWeight: '600', color: '#334155' },
  checkoutToggleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  checkoutToggleText: { fontSize: 10.5, fontWeight: '800', color: COLORS.primary },
  checkoutBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkoutLabel: { color: '#64748B', fontSize: 11, fontWeight: '700' },
  checkoutTotal: { color: '#0F172A', fontSize: 18, fontWeight: '900', marginTop: 1 },
  checkoutClearBtn: {
    padding: 8,
    borderRadius: 9,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  payBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10 },
  payBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12.5 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12, paddingVertical: 6 },
  backBtnText: { color: COLORS.primary, fontWeight: '700', fontSize: 13 },
  payCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#e2e8f0', gap: 10 },
  sectionTitle: { fontSize: 14.5, fontWeight: '800', color: COLORS.primary },
  methodRow: { flexDirection: 'row', gap: 8 },
  methodChip: { flex: 1, paddingVertical: 9, borderRadius: 9, borderWidth: 1, borderColor: '#cbd5e1', alignItems: 'center', backgroundColor: '#f8fafc' },
  methodChipActive: { borderColor: COLORS.primary, backgroundColor: '#eef2ff' },
  methodChipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  methodChipTextActive: { color: COLORS.primary },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 9, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13, color: '#0f172a', backgroundColor: '#fff' },
  bankInfoBox: { backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 9, padding: 10 },
  bankInfoText: { fontSize: 12, color: '#334155', marginTop: 2, lineHeight: 17 },
  infoLbl: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  infoVal: { fontSize: 12, color: '#0F172A', fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  summaryLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  summaryDivider: { height: 1, backgroundColor: '#e2e8f0', marginVertical: 4 },
  primaryFullBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 10, width: '100%' },
  primaryFullBtnText: { color: '#fff', fontWeight: '800', fontSize: 13.5 },
  outlineFullBtn: { paddingVertical: 11, borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', width: '100%', alignItems: 'center' },
  outlineFullBtnText: { color: COLORS.primary, fontWeight: '700', fontSize: 13 },
  successCard: { backgroundColor: '#fff', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: '#a7f3d0', alignItems: 'center', gap: 10 },
  successTitle: { fontSize: 18, fontWeight: '800', color: '#065f46' },
  successSub: { fontSize: 12.5, color: '#475569', textAlign: 'center' },
  metaBox: { width: '100%', backgroundColor: '#f8fafc', borderRadius: 10, padding: 12, gap: 6, borderWidth: 1, borderColor: '#e2e8f0' },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between' },
  metaLbl: { fontSize: 12, color: '#64748b' },
  metaVal: { fontSize: 12.5, fontWeight: '800', color: COLORS.primary },
  emptyText: { textAlign: 'center', marginTop: 40, color: '#64748b' },
  histCard: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  histId: { fontWeight: '800', color: COLORS.primary },
  histAmt: { fontWeight: '800', color: '#047857' },
  histItem: { fontSize: 12.5, color: '#475569', marginTop: 4 },
  challanBtn: { marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: '#c7d2fe', backgroundColor: '#eef2ff' },
  challanBtnText: { color: COLORS.primary, fontWeight: '700', fontSize: 12 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', padding: 16 },
  modalCard: { backgroundColor: '#fff', borderRadius: 16, padding: 16, maxHeight: '85%' },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  modalTitle: { fontSize: 15, fontWeight: '800', color: COLORS.primary },
});
