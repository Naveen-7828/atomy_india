import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, formatInr } from '../../constants/theme';
import {
  updateDistributorStock,
  updateAdminProduct,
  fetchAvailableProducts,
  addProductToInventory,
  removeProductFromInventory,
} from '../../services/distributorApi';
import ProductEditorScreen from './ProductEditorScreen';

const FALLBACK_IMG = 'https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg';

const CATEGORIES = [
  { id: 'ALL', label: 'All Categories' },
  { id: 'hemohim', label: 'HemoHIM' },
  { id: 'health', label: 'Health Care' },
  { id: 'beauty', label: 'Beauty' },
  { id: 'personal_care', label: 'Personal Care' },
  { id: 'home', label: 'Home & Living' },
  { id: 'food', label: 'Food & Drinks' },
  { id: 'others', label: 'ETC / Others' },
];

const STOCK_OPTIONS = [
  { id: 'ALL', label: 'All Stock Statuses' },
  { id: 'IN_STOCK', label: 'In Stock Only' },
  { id: 'LOW', label: 'Low Stock Only (≤ 10)' },
  { id: 'OUT', label: 'Out of Stock (0)' },
];

function formatCategoryLabel(item) {
  const cat = String(item.categoryId || '').toLowerCase();
  const pName = String(item.name || item.productName || '').toLowerCase();
  if (cat === 'hemohim' || pName.includes('hemohim')) return 'HemoHIM';
  if (!cat || cat === 'others' || cat === 'etc') return 'ETC / Others';
  return cat.charAt(0).toUpperCase() + cat.slice(1).replace(/_/g, ' ');
}

export default function DistributorInventoryScreen({
  distributorId,
  hubPincode = '',
  inventory = [],
  isReadOnly = false,
  refreshing = false,
  onRefresh,
  onInventoryUpdated,
  onToast,
  registerBackHandler,
}) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [stockFilter, setStockFilter] = useState('ALL');
  const [stockMenuOpen, setStockMenuOpen] = useState(false);
  const [busyId, setBusyId] = useState(null);

  // Add Product from Master Catalog modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [availableProducts, setAvailableProducts] = useState([]);
  const [loadingAvail, setLoadingAvail] = useState(false);
  const [modalSearch, setModalSearch] = useState('');
  const [addQtyMap, setAddQtyMap] = useState({});

  // Full Product Editor Page
  const [editingProduct, setEditingProduct] = useState(null);
  const [savingProduct, setSavingProduct] = useState(false);

  useEffect(() => {
    if (!registerBackHandler) return undefined;
    registerBackHandler(() => {
      if (editingProduct) {
        setEditingProduct(null);
        return true;
      }
      return false;
    });
    return () => registerBackHandler(null);
  }, [editingProduct, registerBackHandler]);

  // Remove confirmation modal
  const [confirmRemoveItem, setConfirmRemoveItem] = useState(null);

  const totalSkus = inventory.length;
  const inStockCount = useMemo(
    () => inventory.filter((i) => Number(i.stockQuantity ?? 0) > Number(i.lowStockThreshold ?? 10)).length,
    [inventory]
  );
  const lowStockCount = useMemo(
    () =>
      inventory.filter((i) => {
        const qty = Number(i.stockQuantity ?? 0);
        const thr = Number(i.lowStockThreshold ?? 10);
        return qty > 0 && qty <= thr;
      }).length,
    [inventory]
  );
  const outOfStockCount = useMemo(
    () => inventory.filter((i) => Number(i.stockQuantity ?? 0) === 0).length,
    [inventory]
  );

  const filtered = useMemo(() => {
    return (inventory || []).filter((i) => {
      const cat = String(i.categoryId || i.category || '').toLowerCase();
      const pName = String(i.name || i.productName || '').toLowerCase();
      const pid = String(i.productId || i.id || '').toUpperCase();
      const isHemohim =
        cat === 'hemohim' ||
        cat.includes('hemohim') ||
        pName.includes('hemohim') ||
        pid === 'D00101' ||
        pid === 'D00102' ||
        pid === 'D00104';

      if (selectedCategory !== 'ALL') {
        if (selectedCategory === 'hemohim' && !isHemohim) return false;
        else if (selectedCategory === 'health' && (cat !== 'health' || isHemohim)) return false;
        else if (selectedCategory === 'others') {
          const isEtc = cat === 'others' || cat === 'etc' || cat === 'others_etc' || !cat;
          if (!isEtc) return false;
        } else if (
          selectedCategory !== 'hemohim' &&
          selectedCategory !== 'health' &&
          cat !== selectedCategory.toLowerCase()
        ) {
          return false;
        }
      }

      const qty = Number(i.stockQuantity ?? 0);
      const thr = Number(i.lowStockThreshold ?? 10);
      if (stockFilter === 'IN_STOCK' && qty <= thr) return false;
      if (stockFilter === 'LOW' && (qty === 0 || qty > thr)) return false;
      if (stockFilter === 'OUT' && qty > 0) return false;

      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${pid} ${pName} ${cat}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [inventory, selectedCategory, stockFilter, search]);

  const filteredAvail = useMemo(() => {
    if (!modalSearch.trim()) return availableProducts;
    const q = modalSearch.toLowerCase();
    return availableProducts.filter((p) => {
      const hay = `${p.id || p.productId || ''} ${p.name || ''} ${p.categoryId || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [availableProducts, modalSearch]);

  const handleAdjustStock = async (item, delta) => {
    if (isReadOnly) {
      onToast && onToast('View-only mode: cannot modify stock.', 'info');
      return;
    }
    const prodId = item.productId || item.id;
    const nextQty = Math.max(0, Number(item.stockQuantity ?? 0) + delta);
    setBusyId(prodId);
    try {
      await updateDistributorStock(distributorId, prodId, nextQty, item.lowStockThreshold ?? 10);
      onToast && onToast(`Updated ${item.name || item.productName || prodId} to ${nextQty} units`, 'success');
      onInventoryUpdated && onInventoryUpdated();
    } catch (err) {
      onToast && onToast(err.message || 'Stock update failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveFullProduct = async (productData) => {
    if (isReadOnly || !productData) return;
    const pid = productData.id || productData.productId;
    setSavingProduct(true);
    try {
      await updateAdminProduct(pid, productData);
      await updateDistributorStock(
        distributorId,
        pid,
        productData.stockQuantity ?? 0,
        productData.lowStockThreshold ?? 10
      ).catch(() => {});
      setEditingProduct(null);
      onToast && onToast(`Product "${productData.name}" updated and synced!`, 'success');
      onInventoryUpdated && onInventoryUpdated();
    } catch (err) {
      onToast && onToast(err.message || 'Failed to save product', 'error');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleOpenAddModal = async () => {
    if (isReadOnly) return;
    setModalSearch('');
    setAddModalOpen(true);
    setLoadingAvail(true);
    try {
      const list = await fetchAvailableProducts(distributorId);
      const arr = Array.isArray(list) ? list : [];
      setAvailableProducts(arr);
      const initMap = {};
      arr.forEach((p) => {
        initMap[p.id || p.productId] = '25';
      });
      setAddQtyMap(initMap);
    } catch (err) {
      onToast && onToast(err.message || 'Failed to load catalog', 'error');
    } finally {
      setLoadingAvail(false);
    }
  };

  const handleAddProduct = async (prod) => {
    const pid = prod.id || prod.productId;
    const qty = Math.max(1, parseInt(addQtyMap[pid] || '25', 10) || 25);
    setBusyId(pid);
    try {
      await addProductToInventory(distributorId, pid, qty, 10);
      onToast && onToast(`Added ${prod.name || pid} (+${qty} units) to Hub`, 'success');
      setAvailableProducts((prev) => prev.filter((p) => (p.id || p.productId) !== pid));
      onInventoryUpdated && onInventoryUpdated();
    } catch (err) {
      onToast && onToast(err.message || 'Failed to add SKU', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveProduct = async (item) => {
    if (isReadOnly || !item) return;
    const prodId = item.productId || item.id;
    setBusyId(prodId);
    try {
      await removeProductFromInventory(distributorId, prodId);
      setConfirmRemoveItem(null);
      onToast && onToast(`Removed ${item.name || item.productName || prodId} from hub`, 'success');
      onInventoryUpdated && onInventoryUpdated();
    } catch (err) {
      onToast && onToast(err.message || 'Failed to remove SKU', 'error');
    } finally {
      setBusyId(null);
    }
  };

  if (editingProduct) {
    return (
      <ProductEditorScreen
        initialData={editingProduct}
        hubPincode={hubPincode}
        saving={savingProduct}
        onSave={handleSaveFullProduct}
        onCancel={() => setEditingProduct(null)}
      />
    );
  }

  const activeStockLabel =
    STOCK_OPTIONS.find((s) => s.id === stockFilter)?.label || 'All Stock Statuses';

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.listScroll}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
      >
        {/* 1. Centered Sync Stock + Full-Width Navy Add Button (exact website mobile view) */}
        <TouchableOpacity style={styles.syncCenterBtn} onPress={onRefresh} disabled={refreshing}>
          <Ionicons name="refresh" size={15} color={COLORS.textDark} />
          <Text style={styles.syncCenterText}>{refreshing ? 'Refreshing...' : 'Sync Stock'}</Text>
        </TouchableOpacity>

        {!isReadOnly && (
          <TouchableOpacity style={styles.addFullBtn} onPress={handleOpenAddModal}>
            <Ionicons name="add" size={18} color="#FFFFFF" />
            <Text style={styles.addFullBtnText}>Add Products from Catalog</Text>
          </TouchableOpacity>
        )}

        {/* 2. 4-Card Gradient KPI Grid (2x2 matching website mobile view) */}
        <View style={styles.kpiGrid}>
          <View style={[styles.kpiCard, { backgroundColor: '#EEF2FF', borderColor: '#C7D2FE' }]}>
            <View style={styles.kpiTop}>
              <Text style={[styles.kpiTitle, { color: COLORS.primary }]}>Stocked in Hub</Text>
              <View style={styles.kpiIconCircle}>
                <Ionicons name="cube-outline" size={14} color={COLORS.primary} />
              </View>
            </View>
            <View style={styles.kpiValRow}>
              <Text style={styles.kpiVal}>{totalSkus}</Text>
              <Text style={styles.kpiUnit}>products</Text>
            </View>
            <Text style={[styles.kpiTrend, { color: COLORS.primary }]} numberOfLines={1}>
              ▲ Active in PIN {hubPincode || 'Hub'}
            </Text>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
            <View style={styles.kpiTop}>
              <Text style={[styles.kpiTitle, { color: '#15803D' }]}>In Stock Available</Text>
              <View style={styles.kpiIconCircle}>
                <Ionicons name="checkmark-circle-outline" size={14} color="#16A34A" />
              </View>
            </View>
            <View style={styles.kpiValRow}>
              <Text style={styles.kpiVal}>{inStockCount}</Text>
              <Text style={styles.kpiUnit}>items</Text>
            </View>
            <Text style={[styles.kpiTrend, { color: '#15803D' }]} numberOfLines={1}>
              ▲ Ready for immediate dispatch
            </Text>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: '#FEFCE8', borderColor: '#FDE047' }]}>
            <View style={styles.kpiTop}>
              <Text style={[styles.kpiTitle, { color: '#A16207' }]}>Low Stock Alerts</Text>
              <View style={styles.kpiIconCircle}>
                <Ionicons name="warning-outline" size={14} color="#CA8A04" />
              </View>
            </View>
            <View style={styles.kpiValRow}>
              <Text style={[styles.kpiVal, lowStockCount > 0 && { color: '#B45309' }]}>{lowStockCount}</Text>
              <Text style={styles.kpiUnit}>(≤ 10 units)</Text>
            </View>
            <Text style={[styles.kpiTrend, { color: '#A16207' }]} numberOfLines={1}>
              ▲ Reorder required from central depot
            </Text>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' }]}>
            <View style={styles.kpiTop}>
              <Text style={[styles.kpiTitle, { color: '#B91C1C' }]}>Out of Stock</Text>
              <View style={styles.kpiIconCircle}>
                <Ionicons name="close-circle-outline" size={14} color="#DC2626" />
              </View>
            </View>
            <View style={styles.kpiValRow}>
              <Text style={[styles.kpiVal, outOfStockCount > 0 && { color: '#DC2626' }]}>{outOfStockCount}</Text>
              <Text style={styles.kpiUnit}>depleted</Text>
            </View>
            <Text style={[styles.kpiTrend, { color: '#B91C1C' }]} numberOfLines={1}>
              ▲ Shows &quot;Out of stock&quot; to customers
            </Text>
          </View>
        </View>

        {/* 3. Search + Stock Dropdown + Category Pills */}
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={17} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by Product Name, Code, or Category..."
            placeholderTextColor={COLORS.textLight}
            value={search}
            onChangeText={setSearch}
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={16} color={COLORS.textLight} />
            </TouchableOpacity>
          ) : null}
        </View>

        <TouchableOpacity
          style={styles.dropdownTrigger}
          onPress={() => setStockMenuOpen(!stockMenuOpen)}
        >
          <Text style={styles.dropdownTriggerText}>{activeStockLabel}</Text>
          <Ionicons name={stockMenuOpen ? 'chevron-up' : 'chevron-down'} size={16} color={COLORS.textMuted} />
        </TouchableOpacity>

        {stockMenuOpen && (
          <View style={styles.dropdownMenu}>
            {STOCK_OPTIONS.map((opt) => {
              const selected = stockFilter === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  style={[styles.dropdownItem, selected && styles.dropdownItemSelected]}
                  onPress={() => {
                    setStockFilter(opt.id);
                    setStockMenuOpen(false);
                  }}
                >
                  <Text style={[styles.dropdownItemText, selected && { color: COLORS.primary, fontWeight: '800' }]}>
                    {opt.label}
                  </Text>
                  {selected && <Ionicons name="checkmark" size={15} color={COLORS.primary} />}
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0, flexShrink: 0 }}
          contentContainerStyle={styles.catRow}
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[styles.catPill, active && styles.catPillActive]}
                onPress={() => setSelectedCategory(cat.id)}
              >
                <Text style={[styles.catPillText, active && { color: '#FFFFFF' }]}>{cat.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* 4. Horizontal Scrollable Data Table matching Website Mobile View */}
        {filtered.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="cube-outline" size={40} color={COLORS.textLight} />
            <Text style={styles.emptyTitle}>No Inventory Items</Text>
            <Text style={styles.emptySub}>
              {inventory.length === 0
                ? 'Tap "Add Products from Catalog" above to stock products in this hub.'
                : 'Try adjusting your search or category filter.'}
            </Text>
          </View>
        ) : (
          <View style={styles.tableCard}>
            <ScrollView horizontal showsHorizontalScrollIndicator style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}>
              <View style={{ flex: 1 }}>
                {/* Table Header */}
                <View style={styles.tableHeaderRow}>
                  <Text style={[styles.thCell, { width: 76 }]}>THUMBNAIL</Text>
                  <Text style={[styles.thCell, { width: 96 }]}>PRODUCT NO.</Text>
                  <Text style={[styles.thCell, { width: 170 }]}>PRODUCT DETAILS</Text>
                  <Text style={[styles.thCell, { width: 105 }]}>CATEGORY</Text>
                  <Text style={[styles.thCell, { width: 108 }]}>CUSTOMER PRICE</Text>
                  <Text style={[styles.thCell, { width: 95 }]}>PV POINTS</Text>
                  <Text style={[styles.thCell, { width: 95, textAlign: 'center' }]}>HUB STOCK</Text>
                  <Text style={[styles.thCell, { width: 105, textAlign: 'center' }]}>STATUS</Text>
                  <Text style={[styles.thCell, { width: 110, textAlign: 'center' }]}>QUICK ADJUST</Text>
                  <Text style={[styles.thCell, { width: 92, textAlign: 'right' }]}>ACTIONS</Text>
                </View>

                {/* Table Rows */}
                <ScrollView style={styles.tableBodyScroll} nestedScrollEnabled showsVerticalScrollIndicator>
                {filtered.map((item) => {
                  const prodId = item.productId || item.id;
                  const qty = Number(item.stockQuantity ?? 0);
                  const thr = Number(item.lowStockThreshold ?? 10);
                  const isOut = qty === 0;
                  const isLow = !isOut && qty <= thr;
                  const isBusy = busyId === prodId;
                  const imgUri = item.image || FALLBACK_IMG;

                  return (
                    <View key={prodId} style={styles.tableRow}>
                      <View style={[styles.tdCell, { width: 76 }]}>
                        <Image source={{ uri: imgUri }} style={styles.thumb} resizeMode="cover" />
                      </View>

                      <View style={[styles.tdCell, { width: 96 }]}>
                        <View style={styles.codeBadge}>
                          <Text style={styles.codeBadgeText}>{prodId}</Text>
                        </View>
                      </View>

                      <View style={[styles.tdCell, { width: 170 }]}>
                        <Text style={styles.prodName} numberOfLines={2}>
                          {item.name || item.productName || prodId}
                        </Text>
                        <Text style={styles.prodSub} numberOfLines={1}>
                          {item.subcategory || 'Official Atomy Product'}
                        </Text>
                      </View>

                      <View style={[styles.tdCell, { width: 105 }]}>
                        <View style={styles.catBadge}>
                          <Text style={styles.catBadgeText} numberOfLines={1}>
                            {formatCategoryLabel(item)}
                          </Text>
                        </View>
                      </View>

                      <View style={[styles.tdCell, { width: 108 }]}>
                        <Text style={styles.priceText}>
                          ₹ {formatInr(item.price || item.originalPrice || 0)}
                        </Text>
                      </View>

                      <View style={[styles.tdCell, { width: 95 }]}>
                        <View style={styles.pvBadge}>
                          <Text style={styles.pvBadgeText}>{item.pv || 0} PV</Text>
                        </View>
                      </View>

                      <View style={[styles.tdCell, { width: 95, alignItems: 'center' }]}>
                        <View
                          style={[
                            styles.stockBubble,
                            isOut ? styles.bubbleOut : isLow ? styles.bubbleLow : styles.bubbleOk,
                          ]}
                        >
                          <Text
                            style={[
                              styles.stockBubbleText,
                              isOut ? { color: COLORS.rose } : isLow ? { color: '#B45309' } : { color: '#15803D' },
                            ]}
                          >
                            {qty} units
                          </Text>
                        </View>
                      </View>

                      <View style={[styles.tdCell, { width: 105, alignItems: 'center' }]}>
                        <View
                          style={[
                            styles.statusPill,
                            isOut ? styles.bubbleOut : isLow ? styles.bubbleLow : styles.bubbleOk,
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusPillText,
                              isOut ? { color: COLORS.rose } : isLow ? { color: '#B45309' } : { color: '#15803D' },
                            ]}
                          >
                            {isOut ? 'OUT OF STOCK' : isLow ? 'LOW STOCK' : 'IN STOCK'}
                          </Text>
                        </View>
                      </View>

                      <View style={[styles.tdCell, { width: 110, alignItems: 'center' }]}>
                        <View style={styles.stepGroup}>
                          <TouchableOpacity
                            style={styles.stepBtn}
                            disabled={isReadOnly || isBusy || qty <= 0}
                            onPress={() => handleAdjustStock(item, -5)}
                          >
                            <Text style={styles.stepBtnText}>-5</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.stepBtn}
                            disabled={isReadOnly || isBusy}
                            onPress={() => handleAdjustStock(item, 10)}
                          >
                            <Text style={styles.stepBtnText}>+10</Text>
                          </TouchableOpacity>
                        </View>
                      </View>

                      <View style={[styles.tdCell, { width: 92, alignItems: 'flex-end' }]}>
                        <View style={styles.rowActions}>
                          <TouchableOpacity
                            style={styles.editBtn}
                            disabled={isReadOnly || isBusy}
                            onPress={() => setEditingProduct(item)}
                          >
                            <Ionicons name="create-outline" size={15} color={COLORS.primary} />
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.removeBtn}
                            disabled={isReadOnly || isBusy}
                            onPress={() => setConfirmRemoveItem(item)}
                          >
                            <Ionicons name="trash-outline" size={15} color={COLORS.rose} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  );
                })}
                </ScrollView>
              </View>
            </ScrollView>
          </View>
        )}
      </ScrollView>

      {/* Confirm Remove from Hub Inventory Modal */}
      <Modal
        visible={Boolean(confirmRemoveItem)}
        transparent
        animationType="slide"
        onRequestClose={() => setConfirmRemoveItem(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: COLORS.rose }]}>Remove from Hub Inventory</Text>
              <TouchableOpacity onPress={() => setConfirmRemoveItem(null)}>
                <Ionicons name="close" size={22} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={styles.removePromptText}>
              Are you sure you want to stop stocking{' '}
              <Text style={{ fontWeight: '800', color: COLORS.textDark }}>
                {confirmRemoveItem?.name || confirmRemoveItem?.productName || confirmRemoveItem?.productId}
              </Text>{' '}
              (Code: {confirmRemoveItem?.productId || confirmRemoveItem?.id}) in your hub?
            </Text>

            <View style={styles.removeWarnBox}>
              <Text style={styles.removeWarnText}>
                Customers delivering to PIN {hubPincode || 'your territory'} will see this product as unavailable. You can re-add it anytime from the Master Catalog.
              </Text>
            </View>

            <View style={[styles.confirmActions, { marginTop: 18 }]}>
              <TouchableOpacity style={styles.confirmCancelBtn} onPress={() => setConfirmRemoveItem(null)}>
                <Text style={styles.confirmCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmDeleteBtn}
                disabled={busyId === (confirmRemoveItem?.productId || confirmRemoveItem?.id)}
                onPress={() => handleRemoveProduct(confirmRemoveItem)}
              >
                <Text style={styles.confirmDeleteText}>Yes, Remove from Hub</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Add Catalog SKU Modal */}
      <Modal
        visible={addModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setAddModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Products from Master Catalog</Text>
              <TouchableOpacity onPress={() => setAddModalOpen(false)}>
                <Ionicons name="close" size={22} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={[styles.searchBox, { marginBottom: 10 }]}>
              <Ionicons name="search-outline" size={16} color={COLORS.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search catalog by name or code..."
                placeholderTextColor={COLORS.textLight}
                value={modalSearch}
                onChangeText={setModalSearch}
              />
            </View>

            {loadingAvail ? (
              <ActivityIndicator size="large" color={COLORS.primary} style={{ marginVertical: 28 }} />
            ) : filteredAvail.length === 0 ? (
              <Text style={{ textAlign: 'center', color: COLORS.textMuted, paddingVertical: 24 }}>
                All catalog products are already stocked in your hub!
              </Text>
            ) : (
              <ScrollView style={{ maxHeight: 380 }}>
                {filteredAvail.map((prod) => {
                  const pid = prod.id || prod.productId;
                  return (
                    <View key={pid} style={styles.availRow}>
                      <Image source={{ uri: prod.image || FALLBACK_IMG }} style={styles.availThumb} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.skuCode}>{pid}</Text>
                        <Text style={styles.prodName} numberOfLines={1}>
                          {prod.name || pid}
                        </Text>
                        <Text style={styles.prodSub}>
                          ₹ {formatInr(prod.price || 0)} {prod.pv ? `• ${prod.pv} PV` : ''}
                        </Text>
                      </View>
                      <TextInput
                        style={styles.qtyMiniInput}
                        keyboardType="number-pad"
                        value={String(addQtyMap[pid] ?? '25')}
                        onChangeText={(v) => setAddQtyMap((prev) => ({ ...prev, [pid]: v }))}
                      />
                      <TouchableOpacity
                        style={styles.addMiniPill}
                        disabled={busyId === pid}
                        onPress={() => handleAddProduct(prod)}
                      >
                        <Text style={styles.addMiniText}>+ Add</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  listScroll: { flex: 1 },
  listContent: { flexGrow: 1, padding: 14, paddingBottom: 92 },

  syncCenterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    marginBottom: 8,
  },
  syncCenterText: { fontSize: 13.5, fontWeight: '700', color: COLORS.textDark },
  addFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    height: 44,
    marginBottom: 16,
  },
  addFullBtnText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },

  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  kpiCard: {
    width: '48.4%',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
  },
  kpiTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  kpiTitle: { fontSize: 11.5, fontWeight: '800', flex: 1 },
  kpiIconCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValRow: { flexDirection: 'row', alignItems: 'baseline', gap: 5, marginBottom: 6 },
  kpiVal: { fontSize: 21, fontWeight: '900', color: COLORS.textDark },
  kpiUnit: { fontSize: 11.5, fontWeight: '600', color: COLORS.textMuted },
  kpiTrend: { fontSize: 10.5, fontWeight: '700' },

  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 13, color: COLORS.textDark },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 42,
    marginBottom: 10,
  },
  dropdownTriggerText: { fontSize: 13, fontWeight: '700', color: COLORS.textDark },
  dropdownMenu: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    marginBottom: 10,
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  dropdownItemSelected: { backgroundColor: '#F8FAFC' },
  dropdownItemText: { fontSize: 13, fontWeight: '600', color: COLORS.textDark },

  catRow: { gap: 8, marginBottom: 14 },
  catPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  catPillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  catPillText: { fontSize: 12.5, fontWeight: '700', color: COLORS.textBody },

  tableCard: {
    flex: 1,
    minHeight: 280,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  tableBodyScroll: {
    flex: 1,
    maxHeight: 520,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingVertical: 11,
    paddingHorizontal: 10,
  },
  thCell: { fontSize: 10.5, fontWeight: '800', color: COLORS.textMuted, letterSpacing: 0.4 },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  tdCell: { justifyContent: 'center', paddingRight: 8 },
  thumb: { width: 50, height: 50, borderRadius: 8, backgroundColor: COLORS.background },
  codeBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  codeBadgeText: { fontSize: 11, fontWeight: '800', color: COLORS.primary },
  prodName: { fontSize: 13, fontWeight: '800', color: COLORS.textDark },
  prodSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  catBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  catBadgeText: { fontSize: 11, fontWeight: '700', color: COLORS.primary },
  priceText: { fontSize: 13, fontWeight: '800', color: COLORS.textDark },
  pvBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  pvBadgeText: { fontSize: 11, fontWeight: '800', color: COLORS.primary },
  stockBubble: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10 },
  stockBubbleText: { fontSize: 11.5, fontWeight: '800' },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  statusPillText: { fontSize: 10, fontWeight: '800' },
  bubbleOk: { backgroundColor: COLORS.emeraldBg },
  bubbleLow: { backgroundColor: COLORS.amberBg },
  bubbleOut: { backgroundColor: COLORS.roseBg },

  stepGroup: { flexDirection: 'row', gap: 5 },
  stepBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
    backgroundColor: COLORS.borderLight,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stepBtnText: { fontSize: 11.5, fontWeight: '800', color: COLORS.textDark },
  rowActions: { flexDirection: 'row', gap: 6 },
  editBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: COLORS.roseBg,
    borderWidth: 1,
    borderColor: COLORS.roseBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textDark },
  emptySub: { fontSize: 12.5, color: COLORS.textMuted, textAlign: 'center' },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textDark },
  removePromptText: { fontSize: 13.5, color: COLORS.textBody, lineHeight: 20 },
  removeWarnBox: {
    backgroundColor: COLORS.roseBg,
    borderWidth: 1,
    borderColor: COLORS.roseBorder,
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
  },
  removeWarnText: { fontSize: 12, color: '#991B1B', lineHeight: 17 },
  confirmActions: { flexDirection: 'row', gap: 10, width: '100%' },
  confirmCancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: COLORS.borderLight,
    alignItems: 'center',
  },
  confirmCancelText: { fontSize: 13.5, fontWeight: '700', color: COLORS.textDark },
  confirmDeleteBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: COLORS.rose,
    alignItems: 'center',
  },
  confirmDeleteText: { fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' },

  availRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    gap: 10,
  },
  availThumb: { width: 44, height: 44, borderRadius: 8, backgroundColor: COLORS.background },
  skuCode: { fontSize: 11, fontWeight: '700', color: COLORS.primary },
  qtyMiniInput: {
    width: 46,
    height: 32,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    textAlign: 'center',
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textDark,
  },
  addMiniPill: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
  },
  addMiniText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
});
