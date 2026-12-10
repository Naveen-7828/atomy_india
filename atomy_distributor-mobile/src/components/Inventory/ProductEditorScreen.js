import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Switch,
  Image,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, formatInr } from '../../constants/theme';
import useKeyboardHeight from '../../hooks/useKeyboardHeight';

const CATEGORY_OPTIONS = [
  { value: 'hemohim', label: 'HemoHIM' },
  { value: 'health', label: 'Health Care' },
  { value: 'beauty', label: 'Beauty' },
  { value: 'personal_care', label: 'Personal Care' },
  { value: 'home', label: 'Living & Home' },
  { value: 'food', label: 'Food & Drinks' },
  { value: 'others', label: 'ETC / Others' },
];

const FALLBACK_IMG = 'https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg';

export default function ProductEditorScreen({
  initialData,
  hubPincode = '',
  saving = false,
  onSave,
  onCancel,
}) {
  const pid = initialData?.productId || initialData?.id || '';
  const keyboardHeight = useKeyboardHeight();
  const initMrp = Number(initialData?.originalPrice || initialData?.price || 0);
  const initPrice = Number(initialData?.price || initMrp || 0);
  const initDisc =
    initialData?.discountPercent != null && Number(initialData.discountPercent) > 0
      ? Number(initialData.discountPercent)
      : initMrp > 0 && initPrice > 0 && initMrp > initPrice
        ? Math.round(((initMrp - initPrice) / initMrp) * 100)
        : 0;

  const initGallery =
    Array.isArray(initialData?.galleryImages) && initialData.galleryImages.length > 0
      ? initialData.galleryImages.filter(Boolean)
      : [initialData?.image || FALLBACK_IMG];

  const [name, setName] = useState(initialData?.name || initialData?.productName || '');
  const [categoryId, setCategoryId] = useState(initialData?.categoryId || 'health');
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [subcategory, setSubcategory] = useState(initialData?.subcategory || '');

  const [originalPrice, setOriginalPrice] = useState(String(initMrp));
  const [discountPercent, setDiscountPercent] = useState(String(initDisc));
  const [price, setPrice] = useState(String(initPrice));
  const [dpPrice, setDpPrice] = useState(
    initialData?.dpPrice != null ? String(initialData.dpPrice) : ''
  );
  const [pv, setPv] = useState(String(initialData?.pv ?? 0));

  const [stockQuantity, setStockQuantity] = useState(String(initialData?.stockQuantity ?? 0));
  const [lowStockThreshold, setLowStockThreshold] = useState(
    String(initialData?.lowStockThreshold ?? 10)
  );

  const [image, setImage] = useState(initialData?.image || initGallery[0] || FALLBACK_IMG);
  const [galleryImages, setGalleryImages] = useState(initGallery);
  const [newGalleryUrl, setNewGalleryUrl] = useState('');

  const [volumeDesc, setVolumeDesc] = useState(initialData?.volumeDesc || 'Standard Package');
  const [weight, setWeight] = useState(String(initialData?.weight ?? '1.0'));
  const [tags, setTags] = useState(
    Array.isArray(initialData?.tags) ? initialData.tags.join(', ') : String(initialData?.tags || '')
  );
  const [features, setFeatures] = useState(
    initialData?.features || 'Absolute Quality, Absolute Price, Natural Botanical Ingredients'
  );
  const [ingredients, setIngredients] = useState(
    initialData?.ingredients || 'Natural botanical extracts, patented herbal formulation'
  );
  const [precautions, setPrecautions] = useState(
    initialData?.precautions || 'Store in cool and dry place. Keep out of reach of children.'
  );
  const [description, setDescription] = useState(initialData?.description || '');

  const [isVeg, setIsVeg] = useState(initialData?.isVeg ?? true);
  const [isNonVeg, setIsNonVeg] = useState(initialData?.isNonVeg ?? false);
  const [gstReduced, setGstReduced] = useState(initialData?.gstReduced ?? true);
  const [freeDelivery, setFreeDelivery] = useState(initialData?.freeDelivery ?? true);
  const [isNew, setIsNew] = useState(initialData?.isNew ?? false);

  const handleMrpChange = (val) => {
    setOriginalPrice(val);
    const mrpNum = Number(val) || 0;
    const discNum = Number(discountPercent) || 0;
    if (mrpNum > 0 && discNum > 0) {
      setPrice(String(Math.max(0, Math.round(mrpNum * (1 - discNum / 100)))));
    }
  };

  const handleDiscountChange = (val) => {
    const clean = val === '' ? '' : String(Math.max(0, Math.min(100, Number(val) || 0)));
    setDiscountPercent(clean);
    const mrpNum = Number(originalPrice) || 0;
    const discNum = Number(clean) || 0;
    if (mrpNum > 0) {
      setPrice(String(Math.max(0, Math.round(mrpNum * (1 - discNum / 100)))));
    }
  };

  const handlePriceChange = (val) => {
    setPrice(val);
    const mrpNum = Number(originalPrice) || 0;
    const priceNum = Number(val) || 0;
    if (mrpNum > 0 && priceNum > 0 && mrpNum > priceNum) {
      setDiscountPercent(String(Math.round(((mrpNum - priceNum) / mrpNum) * 100)));
    } else if (priceNum >= mrpNum) {
      setDiscountPercent('0');
    }
  };

  const handleAddGalleryUrl = () => {
    const url = newGalleryUrl.trim();
    if (!url) return;
    if (!galleryImages.includes(url)) {
      setGalleryImages((prev) => [...prev, url]);
    }
    setNewGalleryUrl('');
  };

  const handleSubmit = () => {
    if (!name.trim()) return;
    onSave &&
      onSave({
        ...initialData,
        id: pid,
        productId: pid,
        name: name.trim(),
        categoryId,
        subcategory: subcategory.trim(),
        price: Number(price) || 0,
        originalPrice: Number(originalPrice) || Number(price) || 0,
        discountPercent: Number(discountPercent) || 0,
        dpPrice: dpPrice ? Number(dpPrice) : 0,
        pv: Number(pv) || 0,
        stockQuantity: Math.max(0, parseInt(stockQuantity, 10) || 0),
        lowStockThreshold: Math.max(1, parseInt(lowStockThreshold, 10) || 10),
        image: image.trim() || galleryImages[0] || FALLBACK_IMG,
        galleryImages,
        volumeDesc: volumeDesc.trim(),
        weight: Number(weight) || 1.0,
        tags: tags.trim(),
        features: features.trim(),
        ingredients: ingredients.trim(),
        precautions: precautions.trim(),
        description,
        isVeg,
        isNonVeg,
        gstReduced,
        freeDelivery,
        isNew,
      });
  };

  return (
    <View style={styles.container}>
      {/* Sticky Editor Action Bar (no duplicate Back button — top subHeader handles Back) */}
      <View style={styles.topBar}>
        <View style={styles.topBarActions}>
          <View style={styles.skuPill}>
            <Text style={styles.skuPillText}>SKU: {pid}</Text>
          </View>
          <TouchableOpacity style={styles.cancelTopBtn} onPress={onCancel} disabled={saving}>
            <Text style={styles.cancelTopText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.saveTopBtn, saving && { opacity: 0.6 }]}
            onPress={handleSubmit}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="save-outline" size={15} color="#FFFFFF" />
                <Text style={styles.saveTopBtnText}>Save &amp; Publish Product</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          Platform.OS === 'android' && keyboardHeight > 0 && { paddingBottom: keyboardHeight + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Product Summary Banner */}
        <View style={styles.summaryBanner}>
          <Image source={{ uri: image || FALLBACK_IMG }} style={styles.previewImg} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.bannerEyebrow}>Edit Product Details</Text>
            <Text style={styles.bannerTitle} numberOfLines={2}>
              {name || 'Product Name'}
            </Text>
            <Text style={styles.bannerSub}>
              ₹ {formatInr(price)} • {pv || 0} PV • PIN {hubPincode || 'Hub'}
            </Text>
          </View>
        </View>

        {/* 1. Product Identity & Classification */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>1. Product Identity &amp; Category</Text>
          <Text style={styles.sectionSub}>
            Basic information displayed in catalog browsing and search autocomplete
          </Text>

          <Text style={styles.label}>Product Code / Number *</Text>
          <TextInput
            style={[styles.input, { backgroundColor: '#F1F5F9', color: COLORS.textMuted }]}
            value={pid}
            editable={false}
          />

          <Text style={styles.label}>Category *</Text>
          <TouchableOpacity
            style={styles.dropdownTrigger}
            onPress={() => setCategoryMenuOpen(!categoryMenuOpen)}
          >
            <Text style={styles.dropdownTriggerText}>
              {CATEGORY_OPTIONS.find((c) => c.value === categoryId)?.label || 'Select Category'}
            </Text>
            <Ionicons
              name={categoryMenuOpen ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={COLORS.textMuted}
            />
          </TouchableOpacity>

          {categoryMenuOpen && (
            <View style={styles.dropdownMenu}>
              {CATEGORY_OPTIONS.map((cat) => {
                const selected = categoryId === cat.value;
                return (
                  <TouchableOpacity
                    key={cat.value}
                    style={[styles.dropdownItem, selected && styles.dropdownItemSelected]}
                    onPress={() => {
                      setCategoryId(cat.value);
                      setCategoryMenuOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownItemText,
                        selected && { color: COLORS.primary, fontWeight: '800' },
                      ]}
                    >
                      {cat.label}
                    </Text>
                    {selected && <Ionicons name="checkmark" size={15} color={COLORS.primary} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <Text style={styles.label}>Subcategory</Text>
          <TextInput
            style={styles.input}
            value={subcategory}
            onChangeText={setSubcategory}
            placeholder="e.g. Immunity Supplement / Skincare"
          />

          <Text style={styles.label}>Product Display Name *</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Product title" />
        </View>

        {/* 2. Pricing, Discount & PV */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>2. Pricing, Discount &amp; PV Points</Text>
          <View style={styles.row2}>
            <View style={styles.col}>
              <Text style={styles.label}>MRP / Original Price (₹)</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={originalPrice}
                onChangeText={handleMrpChange}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Discount (%)</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={discountPercent}
                onChangeText={handleDiscountChange}
              />
            </View>
          </View>

          <View style={styles.row2}>
            <View style={styles.col}>
              <Text style={styles.label}>Customer Offer Price (₹)</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={price}
                onChangeText={handlePriceChange}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Distributor Price (DP ₹)</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={dpPrice}
                onChangeText={setDpPrice}
                placeholder="Optional"
              />
            </View>
          </View>

          <Text style={styles.label}>Point Value (PV)</Text>
          <TextInput style={styles.input} keyboardType="numeric" value={pv} onChangeText={setPv} />
        </View>

        {/* 3. Hub Warehouse Stock & Alerts */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>3. Hub Warehouse Stock &amp; Alerts</Text>
          <View style={styles.row2}>
            <View style={styles.col}>
              <Text style={styles.label}>Physical Warehouse Units</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                value={stockQuantity}
                onChangeText={setStockQuantity}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Low Stock Alert Threshold</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                value={lowStockThreshold}
                onChangeText={setLowStockThreshold}
              />
            </View>
          </View>
          <Text style={styles.hint}>
            Setting 0 units marks this SKU Out of Stock for PIN {hubPincode || 'territory'} customers.
          </Text>
        </View>

        {/* 4. Product Images & Gallery */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>4. Product Thumbnail &amp; Gallery</Text>
          <Text style={styles.label}>Primary Image URL</Text>
          <TextInput style={styles.input} value={image} onChangeText={setImage} placeholder="https://..." />

          <Text style={styles.label}>Add Gallery Image URL</Text>
          <View style={styles.galleryAddRow}>
            <TextInput
              style={[styles.input, { flex: 1, marginBottom: 0 }]}
              value={newGalleryUrl}
              onChangeText={setNewGalleryUrl}
              placeholder="https://..."
            />
            <TouchableOpacity style={styles.addUrlBtn} onPress={handleAddGalleryUrl}>
              <Text style={styles.addUrlText}>Add</Text>
            </TouchableOpacity>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.galleryStrip}>
            {galleryImages.map((gUrl, idx) => (
              <View key={`${gUrl}-${idx}`} style={styles.galleryItem}>
                <Image source={{ uri: gUrl }} style={styles.galleryThumb} />
                <TouchableOpacity
                  style={styles.galleryRemoveBadge}
                  onPress={() => setGalleryImages((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <Ionicons name="close" size={12} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        </View>

        {/* 5. Specifications, Description & Badges */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>5. Details, Ingredients &amp; Badges</Text>

          <View style={styles.row2}>
            <View style={styles.col}>
              <Text style={styles.label}>Volume / Package</Text>
              <TextInput style={styles.input} value={volumeDesc} onChangeText={setVolumeDesc} />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Weight (kg)</Text>
              <TextInput style={styles.input} keyboardType="numeric" value={weight} onChangeText={setWeight} />
            </View>
          </View>

          <Text style={styles.label}>Search Tags (comma separated)</Text>
          <TextInput style={styles.input} value={tags} onChangeText={setTags} placeholder="immunity, herbal, best seller" />

          <Text style={styles.label}>Key Features</Text>
          <TextInput style={[styles.input, styles.multiline]} multiline value={features} onChangeText={setFeatures} />

          <Text style={styles.label}>Ingredients</Text>
          <TextInput style={[styles.input, styles.multiline]} multiline value={ingredients} onChangeText={setIngredients} />

          <Text style={styles.label}>Precautions</Text>
          <TextInput style={[styles.input, styles.multiline]} multiline value={precautions} onChangeText={setPrecautions} />

          <Text style={styles.label}>Product Description</Text>
          <TextInput style={[styles.input, styles.multiline]} multiline value={description} onChangeText={setDescription} />

          <View style={styles.toggleRow}>
            <Text style={styles.toggleLbl}>5% GST Reduced</Text>
            <Switch value={gstReduced} onValueChange={setGstReduced} trackColor={{ true: COLORS.primary }} />
          </View>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLbl}>Free Delivery Eligible</Text>
            <Switch value={freeDelivery} onValueChange={setFreeDelivery} trackColor={{ true: COLORS.primary }} />
          </View>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLbl}>Vegetarian Product</Text>
            <Switch
              value={isVeg}
              onValueChange={(v) => {
                setIsVeg(v);
                if (v) setIsNonVeg(false);
              }}
              trackColor={{ true: COLORS.emerald }}
            />
          </View>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLbl}>Mark as New Arrival</Text>
            <Switch value={isNew} onValueChange={setIsNew} trackColor={{ true: COLORS.primary }} />
          </View>
        </View>

        {/* Bottom Save / Cancel Buttons */}
        <View style={styles.footerBtns}>
          <TouchableOpacity style={styles.cancelBtn} onPress={onCancel} disabled={saving}>
            <Text style={styles.cancelBtnText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.saveBtn} onPress={handleSubmit} disabled={saving}>
            <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save & Sync Product'}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  topBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 8,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  topBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  backText: { fontSize: 13.5, fontWeight: '800', color: COLORS.primary },
  cancelTopBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: COLORS.borderLight,
  },
  cancelTopText: { fontSize: 12.5, fontWeight: '700', color: COLORS.textDark },
  saveTopBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
  },
  saveTopBtnText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
  bannerEyebrow: { fontSize: 10.5, fontWeight: '800', color: COLORS.primary, textTransform: 'uppercase' },
  sectionSub: { fontSize: 11.5, color: COLORS.textMuted, marginTop: -8, marginBottom: 12 },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FAFAFC',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 40,
    marginBottom: 10,
  },
  dropdownTriggerText: { fontSize: 13.5, fontWeight: '700', color: COLORS.textDark },
  dropdownMenu: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    marginBottom: 10,
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  dropdownItemSelected: { backgroundColor: '#F8FAFC' },
  dropdownItemText: { fontSize: 13, fontWeight: '600', color: COLORS.textDark },
  scroll: { flex: 1 },
  scrollContent: { padding: 14, paddingBottom: 110, gap: 12 },
  summaryBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  previewImg: { width: 58, height: 58, borderRadius: 10, backgroundColor: COLORS.background },
  skuPill: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 4,
  },
  skuPillText: { fontSize: 10.5, fontWeight: '800', color: COLORS.primary },
  bannerTitle: { fontSize: 14.5, fontWeight: '800', color: COLORS.textDark },
  bannerSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2, fontWeight: '600' },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: COLORS.primary, marginBottom: 12 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textBody, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    minHeight: 40,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 13.5,
    color: COLORS.textDark,
    backgroundColor: '#FAFAFC',
    marginBottom: 10,
  },
  multiline: { minHeight: 68, textAlignVertical: 'top' },
  row2: { flexDirection: 'row', gap: 10 },
  col: { flex: 1 },
  catRow: { gap: 7, paddingVertical: 2 },
  catChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: COLORS.borderLight,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  catChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  catChipText: { fontSize: 12, fontWeight: '700', color: COLORS.textDark },
  hint: { fontSize: 11, color: COLORS.textMuted, lineHeight: 15 },

  galleryAddRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  addUrlBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addUrlText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
  galleryStrip: { gap: 10, paddingVertical: 4 },
  galleryItem: { position: 'relative' },
  galleryThumb: { width: 56, height: 56, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border },
  galleryRemoveBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.rose,
    alignItems: 'center',
    justifyContent: 'center',
  },

  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  toggleLbl: { fontSize: 13, fontWeight: '600', color: COLORS.textDark },
  footerBtns: { flexDirection: 'row', gap: 10, marginTop: 4 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: COLORS.borderLight,
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 14, fontWeight: '700', color: COLORS.textDark },
  saveBtn: {
    flex: 2,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
  },
  saveBtnText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
});
