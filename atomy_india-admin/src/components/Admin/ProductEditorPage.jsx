import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  Save,
  X,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Heading1,
  Heading2,
  Heading3,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  List,
  ListOrdered,
  Image as ImageIcon,
  Link,
  Undo,
  Redo,
  UploadCloud,
  FileText,
  Sparkles,
  Check,
  Boxes,
  HelpCircle,
  IndianRupee,
  Maximize2,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Star,
  Layers,
  RefreshCw,
  ChevronDown,
  ShieldCheck,
  Percent
} from 'lucide-react';
import officialProductDetails from '../../data/officialProductDetails.json';
import './ProductEditorPage.css';

const CATEGORY_OPTIONS = [
  { value: 'hemohim', label: 'HemoHIM' },
  { value: 'health', label: 'Health Care' },
  { value: 'beauty', label: 'Beauty & Cosmetics' },
  { value: 'personal_care', label: 'Personal Care' },
  { value: 'home', label: 'Living & Home' },
  { value: 'food', label: 'Food & Groceries' },
  { value: 'others', label: 'ETC / Supplementary' }
];

const HEADING_OPTIONS = [
  { value: 'p', label: 'Normal Text' },
  { value: 'h1', label: 'Heading 1 (Main Title)' },
  { value: 'h2', label: 'Heading 2 (Section)' },
  { value: 'h3', label: 'Heading 3 (Subsection)' }
];

export default function ProductEditorPage({
  initialData,
  onSave,
  onCancel
}) {
  const officialData = (initialData?.id && officialProductDetails[initialData.id]) ? officialProductDetails[initialData.id] : {};

  // Calculate discount percentage helper
  const computeDiscount = (mrp, offerPrice) => {
    const m = Number(mrp) || 0;
    const p = Number(offerPrice) || 0;
    if (m > 0 && p > 0 && m > p) {
      return Math.round(((m - p) / m) * 100);
    }
    return 0;
  };

  const initialMrp = Number(initialData?.originalPrice || officialData.originalPrice || initialData?.price || officialData.price || 0);
  let initialPrice = Number(initialData?.price || officialData.price || initialMrp || 0);
  if (initialPrice <= 0 && initialMrp > 0) {
    initialPrice = initialMrp;
  }

  const initialDiscount = (initialData?.discountPercent !== undefined && initialData?.discountPercent !== null && initialData?.discountPercent !== '' && Number(initialData.discountPercent) > 0)
    ? Number(initialData.discountPercent)
    : computeDiscount(initialMrp, initialPrice);

  if (initialDiscount > 0 && initialMrp > 0 && initialPrice >= initialMrp) {
    initialPrice = Math.max(0, Math.round(initialMrp * (1 - initialDiscount / 100)));
  }

  const [discountPercent, setDiscountPercent] = useState(initialDiscount);

  const defaultPlaceholderImg = 'https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg';
  const initialGallery = (
    Array.isArray(initialData?.galleryImages) && initialData.galleryImages.length > 0
      ? initialData.galleryImages
      : (Array.isArray(officialData?.galleryImages) && officialData.galleryImages.length > 0
          ? officialData.galleryImages
          : [initialData?.image || officialData?.baseImage || defaultPlaceholderImg])
  ).filter(Boolean);

  const [galleryImages, setGalleryImages] = useState(initialGallery);
  const [newGalleryUrl, setNewGalleryUrl] = useState('');

  // Controlled Category & Heading Custom Dropdown State
  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
  const categoryDropdownRef = useRef(null);

  const [isHeadingDropdownOpen, setIsHeadingDropdownOpen] = useState(false);
  const headingDropdownRef = useRef(null);

  useEffect(() => {
    const handleDropdownClickOutside = (e) => {
      if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(e.target)) {
        setIsCategoryDropdownOpen(false);
      }
      if (headingDropdownRef.current && !headingDropdownRef.current.contains(e.target)) {
        setIsHeadingDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleDropdownClickOutside);
    document.addEventListener('touchstart', handleDropdownClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleDropdownClickOutside);
      document.removeEventListener('touchstart', handleDropdownClickOutside);
    };
  }, []);

  const [formData, setFormData] = useState({
    id: initialData?.id || `D0${Math.floor(1000 + Math.random() * 9000)}`,
    name: initialData?.name || officialData.name || '',
    categoryId: initialData?.categoryId || 'health',
    subcategory: initialData?.subcategory || '',
    price: initialPrice,
    originalPrice: initialMrp > 0 ? initialMrp : initialPrice,
    discountPercent: initialDiscount,
    dpPrice: initialData?.dpPrice ?? (initialData?.distributorPrice || officialData?.dpPrice || ''),
    pv: initialData?.pv !== undefined && initialData?.pv !== null ? initialData.pv : (officialData.pv || 0),
    stockQuantity: initialData?.stockQuantity !== undefined && initialData?.stockQuantity !== null ? initialData.stockQuantity : 50,
    lowStockThreshold: initialData?.lowStockThreshold !== undefined && initialData?.lowStockThreshold !== null ? initialData.lowStockThreshold : 10,
    image: initialData?.image || officialData.baseImage || (initialGallery[0] || defaultPlaceholderImg),
    description: initialData?.description || officialData.goodsDescHtml || '',
    features: initialData?.features || 'Absolute Quality, Absolute Price, Natural Botanical Ingredients',
    ingredients: initialData?.ingredients || 'Natural botanical extracts, patented herbal formulation',
    precautions: initialData?.precautions || 'Store in cool and dry place. Keep out of reach of children.',
    volumeDesc: initialData?.volumeDesc || officialData.volumeDesc || 'Standard Package',
    weight: initialData?.weight || officialData.weight || 1.0,
    tags: initialData?.tags !== undefined && initialData?.tags !== null ? initialData.tags : '',
    isVeg: initialData?.isVeg ?? true,
    isNonVeg: initialData?.isNonVeg ?? false,
    gstReduced: initialData?.gstReduced ?? true,
    freeDelivery: initialData?.freeDelivery ?? true,
    isNew: initialData?.isNew ?? false
  });

  // Handle Discount Percentage changes -> automatically deducts Offer Price from MRP
  const handleDiscountChange = (newDiscountVal) => {
    const val = newDiscountVal === '' ? '' : Math.max(0, Math.min(100, Number(newDiscountVal)));
    setDiscountPercent(val);
    const mrp = Number(formData.originalPrice) || 0;
    if (mrp > 0) {
      if (val !== '' && Number(val) > 0) {
        const discountAmount = (mrp * Number(val)) / 100;
        const computedPrice = Math.max(0, Math.round(mrp - discountAmount));
        setFormData(prev => ({
          ...prev,
          price: computedPrice,
          discountPercent: val
        }));
      } else {
        setFormData(prev => ({
          ...prev,
          price: mrp,
          discountPercent: val === '' ? '' : 0
        }));
      }
    } else {
      setFormData(prev => ({
        ...prev,
        discountPercent: val
      }));
    }
  };

  // Handle Original / MRP changes -> recalculates Price based on Discount %
  const handleMrpChange = (newMrpVal) => {
    const mrp = newMrpVal === '' ? '' : Number(newMrpVal);
    setFormData(prev => {
      let updatedPrice = prev.price;
      const numMrp = Number(mrp) || 0;
      if (numMrp > 0) {
        if (discountPercent !== '' && Number(discountPercent) > 0) {
          const discountAmount = (numMrp * Number(discountPercent)) / 100;
          updatedPrice = Math.max(0, Math.round(numMrp - discountAmount));
        } else if (Number(updatedPrice) > 0 && numMrp > Number(updatedPrice)) {
          const disc = computeDiscount(numMrp, updatedPrice);
          setDiscountPercent(disc);
        } else {
          updatedPrice = numMrp;
        }
      }
      return {
        ...prev,
        originalPrice: newMrpVal,
        price: updatedPrice
      };
    });
  };

  // Handle Customer Price change directly -> auto-updates Discount %
  const handlePriceChange = (newPriceVal) => {
    const price = newPriceVal === '' ? '' : Number(newPriceVal);
    const mrp = Number(formData.originalPrice) || 0;
    if (mrp > 0 && price !== '') {
      const disc = computeDiscount(mrp, price);
      setDiscountPercent(disc);
      setFormData(prev => ({
        ...prev,
        price: newPriceVal,
        discountPercent: disc
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        price: newPriceVal
      }));
    }
  };

  // Handle DP (Distributor Price) change in text form
  const handleDpPriceChange = (newDpVal) => {
    setFormData(prev => ({
      ...prev,
      dpPrice: newDpVal
    }));
  };

  const editorRef = useRef(null);
  const fileInputRef = useRef(null);
  const [activeHeading, setActiveHeading] = useState('p');
  const [wordCount, setWordCount] = useState(0);

  // Initialize editor content and reset scroll position to top
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    const mainPanel = document.querySelector('.admin-main-panel');
    if (mainPanel) mainPanel.scrollTop = 0;

    if (editorRef.current) {
      const descToLoad = formData.description || officialData.goodsDescHtml;
      if (descToLoad && descToLoad.trim()) {
        editorRef.current.innerHTML = descToLoad;
      } else {
        // Default clean document structure
        editorRef.current.innerHTML = `
          <h2>${formData.name || 'Product Overview & Highlights'}</h2>
          <p>Write or paste your product overview, clinical certifications, and patented technology details here...</p>
          <p><br/></p>
          <h3>Key Benefits & Features</h3>
          <ul>
            <li>Clinically researched patented botanical formulation</li>
            <li>Absolute Quality at Absolute Price guarantee</li>
            <li>Certified by international wellness regulatory standards</li>
          </ul>
        `;
      }
      updateWordCount();
    }
  }, [initialData?.id]);

  const updateWordCount = () => {
    if (!editorRef.current) return;
    const text = editorRef.current.innerText || '';
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    setWordCount(words);
  };

  // MS Word Formatting Command Handler
  const execCmd = (cmd, val = null) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    document.execCommand(cmd, false, val);
    updateWordCount();
  };

  // Insert Photo at current cursor position
  const insertImageHtml = (src, caption = 'Product Image') => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    const imgHtml = `
      <div style="text-align: center; margin: 18px 0; max-width: 100%;">
        <img src="${src}" alt="${caption}" style="max-width: 100%; max-height: 480px; object-fit: contain; border-radius: 8px; box-shadow: 0 4px 14px rgba(0,0,0,0.12); border: 1px solid #e2e8f0;" />
        <div style="color: #64748b; font-size: 12px; margin-top: 6px; font-style: italic;">${caption}</div>
      </div>
      <p><br/></p>
    `;
    document.execCommand('insertHTML', false, imgHtml);
    updateWordCount();
  };

  // Handle local photo file upload
  const handleLocalPhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (loadEvt) => {
        if (loadEvt.target?.result) {
          insertImageHtml(loadEvt.target.result, file.name);
        }
      };
      reader.readAsDataURL(file);
    }
    // reset input so the same file can be re-selected if needed
    e.target.value = '';
  };

  // Handle web photo URL prompt
  const handleInsertWebPhoto = () => {
    const url = prompt('Enter the web image URL (https://...):', 'https://');
    if (url && url.trim()) {
      insertImageHtml(url.trim(), 'Atomy Brochure Graphic');
    }
  };

  // Handle clipboard paste (Ctrl+V) directly inside Word canvas
  const handleCanvasPaste = (e) => {
    const items = (e.clipboardData || window.clipboardData)?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        e.preventDefault();
        const blob = items[i].getAsFile();
        const reader = new FileReader();
        reader.onload = (event) => {
          if (event.target?.result) {
            insertImageHtml(event.target.result, 'Pasted Photo from Clipboard');
          }
        };
        reader.readAsDataURL(blob);
        return;
      }
    }
    // Plain text or HTML paste will update count after paste
    setTimeout(updateWordCount, 10);
  };

  // Handle Drag-and-drop of photo files directly onto the MS Word canvas
  const handleCanvasDrop = (e) => {
    e.preventDefault();
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (event) => {
          if (event.target?.result) {
            insertImageHtml(event.target.result, file.name);
          }
        };
        reader.readAsDataURL(file);
      }
    }
  };

  // Load Official Atomy Brochure Template
  const handleLoadAtomyTemplate = () => {
    if (!editorRef.current) return;
    const templateHtml = `
      <div style="text-align: center; margin-bottom: 24px;">
        <h1 style="color: #002c6c; font-size: 26px; font-weight: 800; margin-bottom: 6px;">${formData.name || 'Atomy Official Product Brochure'}</h1>
        <p style="color: #08267E; font-size: 15px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em;">Absolute Quality • Absolute Price</p>
      </div>

      <div style="text-align: center; margin: 20px 0;">
        <img src="${formData.image}" alt="${formData.name}" style="max-width: 320px; border-radius: 8px; box-shadow: 0 4px 16px rgba(0,0,0,0.1);" />
      </div>

      <h2 style="color: #08267E; border-bottom: 2px solid #EEF2FF; padding-bottom: 6px;">1. Product Information & Description</h2>
      <p style="line-height: 1.6; font-size: 14.5px;">This premium Atomy formulation provides comprehensive wellness support utilizing advanced bio-fermentation extraction technology. Tested rigorously for purity, high bioavailability, and maximum consumer satisfaction.</p>

      <h2 style="color: #08267E; border-bottom: 2px solid #EEF2FF; padding-bottom: 6px; margin-top: 24px;">2. Key Benefits & Technological Highlights</h2>
      <ul style="line-height: 1.8; font-size: 14px;">
        <li><strong>Patented Biotechnology:</strong> Engineered through advanced natural purification systems.</li>
        <li><strong>Immunity & Vitality:</strong> Designed to replenish energy and awaken body defense mechanisms.</li>
        <li><strong>Clean Formula:</strong> Free from harmful chemicals, heavy metals, or synthetic fillers.</li>
      </ul>

      <h2 style="color: #08267E; border-bottom: 2px solid #EEF2FF; padding-bottom: 6px; margin-top: 24px;">3. Recommended Usage & Directions</h2>
      <p style="line-height: 1.6; font-size: 14px;">Consume 1 packet twice daily with water or take as directed by your healthcare specialist. Store in a cool, dry place away from direct sunlight.</p>
    `;
    editorRef.current.innerHTML = templateHtml;
    updateWordCount();
  };

  // Multi-Angle Gallery Handlers
  const handleAddGalleryUrl = () => {
    const trimmed = newGalleryUrl.trim();
    if (!trimmed) return;
    if (galleryImages.includes(trimmed)) {
      alert('This image URL is already in the gallery.');
      return;
    }
    const updated = [...galleryImages, trimmed];
    setGalleryImages(updated);
    if (!formData.image) {
      setFormData(prev => ({ ...prev, image: trimmed }));
    }
    setNewGalleryUrl('');
  };

  const handleBatchGalleryUpload = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    let processed = 0;
    const newUrls = [];

    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (loadEvt) => {
        if (loadEvt.target?.result) {
          newUrls.push(loadEvt.target.result);
        }
        processed++;
        if (processed === files.length) {
          setGalleryImages(prev => {
            const merged = [...prev, ...newUrls];
            if (!formData.image && merged.length > 0) {
              setFormData(f => ({ ...f, image: merged[0] }));
            }
            return merged;
          });
        }
      };
      reader.readAsDataURL(file);
    });

    e.target.value = '';
  };

  const handleRemoveGalleryImage = (index) => {
    const targetImg = galleryImages[index];
    const updated = galleryImages.filter((_, i) => i !== index);
    setGalleryImages(updated);
    if (formData.image === targetImg) {
      setFormData(prev => ({ ...prev, image: updated[0] || '' }));
    }
  };

  const handleSetPrimaryCover = (imgUrl) => {
    setFormData(prev => ({ ...prev, image: imgUrl }));
    setGalleryImages(prev => [imgUrl, ...prev.filter(url => url !== imgUrl)]);
  };

  const handleMoveGalleryImage = (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= galleryImages.length) return;
    const updated = [...galleryImages];
    const temp = updated[index];
    updated[index] = updated[targetIdx];
    updated[targetIdx] = temp;
    setGalleryImages(updated);
  };

  const handleLoadOfficialAngles = () => {
    if (officialData?.galleryImages && officialData.galleryImages.length > 0) {
      setGalleryImages(officialData.galleryImages);
      if (!formData.image || !officialData.galleryImages.includes(formData.image)) {
        setFormData(prev => ({ ...prev, image: officialData.galleryImages[0] }));
      }
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.id || !formData.name) {
      alert('Product Code and Name are required.');
      return;
    }

    const editorHtml = editorRef.current ? editorRef.current.innerHTML : formData.description;
    const finalGallery = galleryImages.filter(Boolean);
    const finalCover = formData.image || finalGallery[0] || '';

    const rawPrice = Number(formData.price) || 0;
    const rawMrp = Number(formData.originalPrice) || 0;
    const finalPrice = rawPrice > 0 ? rawPrice : (rawMrp > 0 ? rawMrp : 0);
    const finalMrp = rawMrp > 0 ? rawMrp : finalPrice;

    onSave({
      ...formData,
      image: finalCover,
      galleryImages: finalGallery.length > 0 ? finalGallery : (finalCover ? [finalCover] : []),
      description: editorHtml,
      price: finalPrice,
      originalPrice: finalMrp,
      discountPercent: Number(discountPercent) || 0,
      dpPrice: formData.dpPrice ? Number(formData.dpPrice) : 0,
      pv: Number(formData.pv) || 0,
      stockQuantity: Number(formData.stockQuantity) || 0,
      lowStockThreshold: Number(formData.lowStockThreshold) || 10,
      isVeg: Boolean(formData.isVeg),
      isNonVeg: Boolean(formData.isNonVeg),
      gstReduced: Boolean(formData.gstReduced),
      freeDelivery: Boolean(formData.freeDelivery),
      active: formData.active !== undefined ? Boolean(formData.active) : true,
      likesCount: Number(formData.likesCount) || 0
    });
  };

  return (
    <div className="product-editor-full-page">
      {/* 1. Header Bar with Back and Save Actions */}
      <div className="editor-top-nav-bar">
        <div className="top-nav-left">
          <button type="button" className="editor-back-btn" onClick={onCancel}>
            <ArrowLeft size={18} />
            <span>Back to Inventory</span>
          </button>
          <div className="editor-title-group">
            <h1 className="editor-main-title">
              {formData.isNew ? 'Add New Product to Atomy Catalog' : `Edit Product Details: ${formData.name}`}
            </h1>
            <span className="editor-id-pill">SKU Code: {formData.id}</span>
          </div>
        </div>

        <div className="top-nav-right">
          <button type="button" className="atomy-btn-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="editor-save-btn" onClick={handleSubmit}>
            <Save size={16} />
            <span>Save & Publish Product</span>
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="editor-page-container">
        {/* SECTION 1: Product Classification & Identity */}
        <div className="editor-card-panel">
          <div className="panel-header">
            <Boxes size={20} color="#08267e" />
            <div>
              <h3>1. Product Identity & Category</h3>
              <p>Basic information displayed in catalog browsing and search autocomplete</p>
            </div>
          </div>

          <div className="panel-body">
            <div className="editor-grid-3">
              <div className="editor-form-group">
                <label>Product Code / Number *</label>
                <input
                  type="text"
                  value={formData.id}
                  onChange={(e) => setFormData({ ...formData, id: e.target.value.toUpperCase() })}
                  placeholder="e.g. D00101"
                  required
                  disabled={!formData.isNew}
                />
              </div>

              <div className="editor-form-group custom-select-container" ref={categoryDropdownRef}>
                <label>Category *</label>
                <button
                  type="button"
                  className={`editor-select-trigger ${isCategoryDropdownOpen ? 'active' : ''}`}
                  onClick={() => setIsCategoryDropdownOpen(!isCategoryDropdownOpen)}
                  aria-expanded={isCategoryDropdownOpen}
                  title="Select product category"
                >
                  <span className="selected-category-text">
                    {CATEGORY_OPTIONS.find(opt => opt.value === formData.categoryId)?.label || 'Select Category'}
                  </span>
                  <ChevronDown size={15} className={`dropdown-chevron ${isCategoryDropdownOpen ? 'rotate' : ''}`} />
                </button>

                {isCategoryDropdownOpen && (
                  <div className="custom-dropdown-menu">
                    {CATEGORY_OPTIONS.map(opt => (
                      <button
                        key={opt.value}
                        type="button"
                        className={`custom-dropdown-item ${formData.categoryId === opt.value ? 'selected' : ''}`}
                        onClick={() => {
                          setFormData({ ...formData, categoryId: opt.value });
                          setIsCategoryDropdownOpen(false);
                        }}
                      >
                        <span>{opt.label}</span>
                        {formData.categoryId === opt.value && <Check size={14} color="#08267e" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="editor-form-group">
                <label>Subcategory</label>
                <input
                  type="text"
                  value={formData.subcategory}
                  onChange={(e) => setFormData({ ...formData, subcategory: e.target.value })}
                  placeholder="e.g. Immune & Nutrition"
                />
              </div>
            </div>

            <div className="editor-form-group" style={{ marginTop: '14px' }}>
              <label>Product Display Name *</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Atomy HemoHIM 1 Set"
                required
                className="input-large-text"
              />
            </div>
          </div>
        </div>

        {/* SECTION 2: Pricing, Automated Discount Deduction, DP Price & Stock */}
        <div className="editor-card-panel">
          <div className="panel-header">
            <IndianRupee size={20} color="#08267e" />
            <div>
              <h3>2. Pricing, Discount Deduction, DP (Distributor Price) & Stock</h3>
              <p>Commercial pricing, automated discount deductions, member distributor rates, and fulfillment</p>
            </div>
          </div>

          <div className="panel-body">
            <div className="editor-grid-4">
              {/* Original / MRP (₹) */}
              <div className="editor-form-group">
                <div className="editor-label-row">
                  <label>Original / MRP (₹) *</label>
                </div>
                <div className="input-with-affix">
                  <span className="input-affix-left">₹</span>
                  <input
                    type="number"
                    className="input-has-left-affix"
                    value={formData.originalPrice}
                    onChange={(e) => handleMrpChange(e.target.value)}
                    placeholder="e.g. 15000"
                    required
                  />
                </div>
                <span className="editor-field-helper">Maximum Retail Price</span>
              </div>

              {/* Discount Percentage (%) */}
              <div className="editor-form-group">
                <div className="editor-label-row">
                  <label>Discount Percentage (%)</label>
                  {discountPercent > 0 && (
                    <span className="discount-calc-badge">
                      <Percent size={10} /> {discountPercent}% OFF
                    </span>
                  )}
                </div>
                <div className="input-with-affix">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={discountPercent}
                    onChange={(e) => handleDiscountChange(e.target.value)}
                    placeholder="e.g. 20"
                  />
                  <span className="input-affix-right">%</span>
                </div>
                <div className="discount-presets-row">
                  {[5, 10, 15, 20].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      className={`discount-preset-btn ${Number(discountPercent) === pct ? 'active' : ''}`}
                      onClick={() => handleDiscountChange(pct)}
                      title={`Apply ${pct}% discount`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
                <span className="editor-field-helper text-sky-helper">
                  ⚡ Auto-deducts Offer Price from MRP
                </span>
              </div>

              {/* Customer / Offer Price (₹) */}
              <div className="editor-form-group">
                <div className="editor-label-row">
                  <label>Customer Offer Price (₹) *</label>
                </div>
                <div className="input-with-affix">
                  <span className="input-affix-left text-blue">₹</span>
                  <input
                    type="number"
                    className="input-has-left-affix customer-price-input"
                    value={formData.price}
                    onChange={(e) => handlePriceChange(e.target.value)}
                    placeholder="e.g. 12000"
                    required
                  />
                </div>
                <span className="editor-field-helper">
                  Selling price for direct customers
                </span>
              </div>

              {/* Distributor Price / DP (₹) */}
              <div className="editor-form-group dp-highlight-group">
                <div className="editor-label-row">
                  <label>Distributor Price (₹ DP)</label>
                  <span className="dp-plan-badge">
                    <ShieldCheck size={11} /> Member DP Plan
                  </span>
                </div>
                <div className="input-with-affix">
                  <span className="input-affix-left text-emerald">₹</span>
                  <input
                    type="text"
                    className="input-has-left-affix dp-input-field"
                    value={formData.dpPrice}
                    onChange={(e) => handleDpPriceChange(e.target.value)}
                    placeholder="e.g. 10000"
                  />
                </div>
                <span className="editor-field-helper text-emerald-helper">
                  Exclusive wholesale price for active members
                </span>
              </div>
            </div>

            <div className="editor-grid-4" style={{ marginTop: '16px' }}>
              <div className="editor-form-group">
                <label>Atomy PV (Point Value) *</label>
                <input
                  type="number"
                  value={formData.pv}
                  onChange={(e) => setFormData({ ...formData, pv: e.target.value })}
                  required
                />
              </div>

              <div className="editor-form-group">
                <label>Warehouse Stock Quantity *</label>
                <input
                  type="number"
                  value={formData.stockQuantity}
                  onChange={(e) => setFormData({ ...formData, stockQuantity: e.target.value })}
                  required
                />
              </div>

              <div className="editor-form-group">
                <label>Low Stock Warning Threshold</label>
                <input
                  type="number"
                  value={formData.lowStockThreshold}
                  onChange={(e) => setFormData({ ...formData, lowStockThreshold: e.target.value })}
                />
              </div>

              <div className="editor-form-group">
                <label>Net Weight / Volume</label>
                <input
                  type="text"
                  value={formData.volumeDesc}
                  onChange={(e) => setFormData({ ...formData, volumeDesc: e.target.value })}
                  placeholder="e.g. 20ml x 60 packets (1,200ml)"
                />
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 3: Primary Showcase Image & Badges */}
        <div className="editor-card-panel">
          <div className="panel-header">
            <ImageIcon size={20} color="#08267e" />
            <div>
              <h3>3. Primary Product Photography & Consumer Badges</h3>
              <p>Primary thumbnail shown in catalog grid, cart, and order sheets</p>
            </div>
          </div>

          <div className="panel-body">
            <div className="photo-preview-grid">
              <div className="photo-preview-box">
                <img
                  src={formData.image || "https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg"}
                  alt="Thumbnail Preview"
                  onError={(e) => {
                    e.currentTarget.src = "https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg";
                  }}
                />
              </div>

              <div className="photo-input-group">
                <label>Primary Image URL *</label>
                <input
                  type="text"
                  value={formData.image}
                  onChange={(e) => setFormData({ ...formData, image: e.target.value })}
                  placeholder="https://image.atomy.com/IN/goods/..."
                  required
                />
                <span className="input-hint">Paste an authentic Atomy product photography link or image asset.</span>

                {/* Flags and Badges */}
                <div className="editor-flags-row">
                  <label className="checkbox-flag">
                    <input
                      type="checkbox"
                      checked={formData.isVeg}
                      onChange={(e) => setFormData({ ...formData, isVeg: e.target.checked, isNonVeg: !e.target.checked })}
                    />
                    <span>Pure Vegetarian (Green)</span>
                  </label>

                  <label className={`checkbox-flag ${formData.gstReduced ? 'active-flag-gst' : ''}`}>
                    <input
                      type="checkbox"
                      checked={formData.gstReduced}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        let updatedTags = Array.isArray(formData.tags)
                          ? [...formData.tags]
                          : typeof formData.tags === 'string'
                            ? formData.tags.split(',').map(t => t.trim()).filter(Boolean)
                            : [];
                        if (checked && !updatedTags.some(t => t.toUpperCase().includes('GST REDUCED'))) {
                          updatedTags.push('#GST REDUCED');
                        } else if (!checked) {
                          updatedTags = updatedTags.filter(t => !t.toUpperCase().includes('GST REDUCED'));
                        }
                        setFormData({ ...formData, gstReduced: checked, tags: updatedTags });
                      }}
                    />
                    <span>5% GST Reduced Rate Badge (#GST REDUCED)</span>
                  </label>

                  <label className={`checkbox-flag ${formData.freeDelivery ? 'active-flag-delivery' : ''}`}>
                    <input
                      type="checkbox"
                      checked={formData.freeDelivery}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setFormData({ ...formData, freeDelivery: checked });
                      }}
                    />
                    <span>Free Home Delivery Eligible (Free Delivery Badge)</span>
                  </label>
                </div>

                {/* Quick Promotional Tag Chips */}
                <div className="editor-tag-chips-section" style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px dashed #e2e8f0' }}>
                  <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '6px' }}>
                    Quick Promotional Tags:
                  </label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {[
                      { tag: '#GST REDUCED', isGst: true },
                      { tag: '#Immunity' }
                    ].map(({ tag, isGst }) => {
                      const tagsArr = Array.isArray(formData.tags) 
                        ? formData.tags 
                        : typeof formData.tags === 'string' 
                          ? formData.tags.split(',').map(t => t.trim()).filter(Boolean) 
                          : [];
                      const isSelected = isGst ? formData.gstReduced : tagsArr.some(t => t.toUpperCase() === tag.toUpperCase());
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => {
                            let nextTags = [...tagsArr];
                            if (isGst) {
                              const nextVal = !formData.gstReduced;
                              if (nextVal && !nextTags.some(t => t.toUpperCase().includes('GST'))) nextTags.push('#GST REDUCED');
                              if (!nextVal) nextTags = nextTags.filter(t => !t.toUpperCase().includes('GST'));
                              setFormData({ ...formData, gstReduced: nextVal, tags: nextTags });
                            } else {
                              if (isSelected) {
                                nextTags = nextTags.filter(t => t.toUpperCase() !== tag.toUpperCase());
                              } else {
                                nextTags.push(tag);
                              }
                              setFormData({ ...formData, tags: nextTags });
                            }
                          }}
                          style={{
                            padding: '4px 11px',
                            borderRadius: '20px',
                            fontSize: '12px',
                            fontWeight: 600,
                            cursor: 'pointer',
                            border: isSelected ? '1.5px solid #08267e' : '1px solid #cbd5e1',
                            background: isSelected ? '#eef2ff' : '#ffffff',
                            color: isSelected ? '#08267e' : '#64748b',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          {isSelected ? `✓ ${tag}` : `+ ${tag}`}
                        </button>
                      );
                    })}
                  </div>
                  <div style={{ marginTop: '10px' }}>
                    <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '4px' }}>
                      Configured Product Hashtags (Customizable):
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. GST REDUCED, FREE DELIVERY"
                      value={Array.isArray(formData.tags) ? formData.tags.join(', ') : (formData.tags || '')}
                      onChange={(e) => {
                        const val = e.target.value;
                        const parsed = val.split(',')
                          .map(s => s.trim().replace(/^#+/, '').trim())
                          .filter(Boolean);
                        setFormData({
                          ...formData,
                          tags: parsed,
                          gstReduced: parsed.some(t => t.toUpperCase().includes('GST')),
                          freeDelivery: parsed.some(t => t.toUpperCase().includes('FREE DELIVERY'))
                        });
                      }}
                      style={{
                        width: '100%',
                        padding: '7px 12px',
                        border: '1px solid #cbd5e1',
                        borderRadius: '6px',
                        fontSize: '13px',
                        color: '#1e293b'
                      }}
                    />
                    <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block', marginTop: '3px' }}>
                      Tip: You can add or remove any custom hashtag here. Changes sync dynamically across Inventory and Customer Storefront.
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Multi-Angle Showcase Gallery Manager */}
            <div className="gallery-manager-section">
              <div className="gallery-manager-header">
                <div className="gallery-header-left">
                  <div className="gallery-counter-pill">
                    <Layers size={14} />
                    <span>{galleryImages.length} Gallery Photos</span>
                  </div>
                  <span className="gallery-header-subtitle">
                    Multi-angle views displayed in the interactive customer carousel (e.g. 1/5, 2/5, 3/5...)
                  </span>
                </div>

                <div className="gallery-header-actions">
                  {officialData?.galleryImages && officialData.galleryImages.length > 0 && (
                    <button
                      type="button"
                      className="gallery-action-secondary-btn"
                      onClick={handleLoadOfficialAngles}
                      title="Load official multi-angle studio shots for this product"
                    >
                      <Sparkles size={13} />
                      <span>Load Studio Shots ({officialData.galleryImages.length})</span>
                    </button>
                  )}
                  {galleryImages.length > 0 && (
                    <button
                      type="button"
                      className="gallery-action-secondary-btn danger"
                      onClick={() => {
                        if (window.confirm("Clear all additional gallery photos? (The primary cover will remain)")) {
                          setGalleryImages(formData.image ? [formData.image] : []);
                        }
                      }}
                    >
                      <Trash2 size={13} />
                      <span>Clear Gallery</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Upload & Add Bar */}
              <div className="gallery-upload-bar">
                <div className="gallery-url-input-wrap">
                  <input
                    type="text"
                    value={newGalleryUrl}
                    onChange={(e) => setNewGalleryUrl(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddGalleryUrl();
                      }
                    }}
                    placeholder="Paste additional product image URL (https://...) and press Add"
                    className="gallery-url-input"
                  />
                  <button
                    type="button"
                    className="gallery-add-url-btn"
                    onClick={handleAddGalleryUrl}
                  >
                    <Plus size={15} />
                    <span>Add URL</span>
                  </button>
                </div>

                <span className="gallery-upload-or">OR</span>

                <label className="gallery-upload-file-btn">
                  <UploadCloud size={16} />
                  <span>Upload Local Photos</span>
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={handleBatchGalleryUpload}
                    style={{ display: 'none' }}
                  />
                </label>
              </div>

              {/* Visual Gallery Cards Grid */}
              <div className="gallery-thumbnails-grid">
                {galleryImages.map((imgUrl, idx) => {
                  const isPrimary = formData.image === imgUrl || (!formData.image && idx === 0);
                  return (
                    <div key={idx} className={`gallery-card ${isPrimary ? 'is-primary-card' : ''}`}>
                      <div className="gallery-card-img-wrap">
                        <img
                          src={imgUrl}
                          alt={`Angle ${idx + 1}`}
                          onError={(e) => {
                            e.currentTarget.src = "https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg";
                          }}
                        />
                        <div className="gallery-card-index">#{idx + 1}</div>
                        {isPrimary && (
                          <div className="gallery-card-primary-tag">
                            <Star size={11} fill="#ffffff" />
                            <span>Cover</span>
                          </div>
                        )}
                      </div>

                      <div className="gallery-card-actions">
                        {!isPrimary && (
                          <button
                            type="button"
                            className="gallery-card-btn make-primary"
                            onClick={() => handleSetPrimaryCover(imgUrl)}
                            title="Make this the Primary Catalog Cover Photo"
                          >
                            <Star size={12} />
                            <span>Set Cover</span>
                          </button>
                        )}
                        <div className="gallery-card-move-group">
                          <button
                            type="button"
                            className="gallery-card-btn nav"
                            disabled={idx === 0}
                            onClick={() => handleMoveGalleryImage(idx, -1)}
                            title="Move Earlier in Slider"
                          >
                            <ChevronLeft size={13} />
                          </button>
                          <button
                            type="button"
                            className="gallery-card-btn nav"
                            disabled={idx === galleryImages.length - 1}
                            onClick={() => handleMoveGalleryImage(idx, 1)}
                            title="Move Later in Slider"
                          >
                            <ChevronRight size={13} />
                          </button>
                          <button
                            type="button"
                            className="gallery-card-btn delete"
                            onClick={() => handleRemoveGalleryImage(idx)}
                            title="Remove Photo"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {galleryImages.length === 0 && (
                  <div className="gallery-empty-state">
                    <ImageIcon size={32} color="#94a3b8" />
                    <p>No gallery photos configured yet.</p>
                    <span>Upload multiple photos or paste image URLs to populate the customer product carousel slider.</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 4: MICROSOFT WORD STYLE INFORMATION & BROCHURE EDITOR */}
        <div className="editor-card-panel ms-word-container-panel">
          <div className="panel-header word-panel-header">
            <div className="ms-word-header-title">
              <div className="ms-word-app-badge">
                <span>W</span>
              </div>
              <div>
                <h3>Product Information, About Details & Brochure Editor</h3>
                <p>Microsoft Word Style WYSIWYG Editor — Type text, format headings, and paste/insert photos directly</p>
              </div>
            </div>

            <div className="ms-word-actions-right">
              <button
                type="button"
                className="word-template-btn"
                onClick={handleLoadAtomyTemplate}
                title="Populate an authentic Atomy product brochure layout"
              >
                <Sparkles size={14} />
                <span>Load Sample Atomy Layout</span>
              </button>
            </div>
          </div>

          {/* Microsoft Word Ribbon Toolbar */}
          <div className="ms-word-ribbon">
            {/* Quick Undo/Redo */}
            <div className="ribbon-btn-group">
              <button type="button" className="ribbon-icon-btn" onClick={() => execCmd('undo')} title="Undo (Ctrl+Z)">
                <Undo size={15} />
              </button>
              <button type="button" className="ribbon-icon-btn" onClick={() => execCmd('redo')} title="Redo (Ctrl+Y)">
                <Redo size={15} />
              </button>
            </div>

            <div className="ribbon-divider"></div>

            {/* Heading / Style Selector */}
            <div className="ribbon-btn-group ribbon-dropdown-container" ref={headingDropdownRef}>
              <button
                type="button"
                className={`ribbon-select-trigger ${isHeadingDropdownOpen ? 'active' : ''}`}
                onClick={() => setIsHeadingDropdownOpen(!isHeadingDropdownOpen)}
                aria-expanded={isHeadingDropdownOpen}
                title="Heading Styles"
              >
                <span className="selected-heading-text">
                  {HEADING_OPTIONS.find(opt => opt.value === activeHeading)?.label || 'Normal Text'}
                </span>
                <ChevronDown size={14} className={`dropdown-chevron ${isHeadingDropdownOpen ? 'rotate' : ''}`} />
              </button>

              {isHeadingDropdownOpen && (
                <div className="custom-dropdown-menu ribbon-dropdown-menu">
                  {HEADING_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`custom-dropdown-item ${activeHeading === opt.value ? 'selected' : ''}`}
                      onClick={() => {
                        execCmd('formatBlock', opt.value);
                        setActiveHeading(opt.value);
                        setIsHeadingDropdownOpen(false);
                      }}
                    >
                      <span>{opt.label}</span>
                      {activeHeading === opt.value && <Check size={13} color="#08267e" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="ribbon-divider"></div>

            {/* Font Styling: Bold, Italic, Underline, Strikethrough */}
            <div className="ribbon-btn-group">
              <button type="button" className="ribbon-icon-btn" onClick={() => execCmd('bold')} title="Bold (Ctrl+B)">
                <Bold size={15} />
              </button>
              <button type="button" className="ribbon-icon-btn" onClick={() => execCmd('italic')} title="Italic (Ctrl+I)">
                <Italic size={15} />
              </button>
              <button type="button" className="ribbon-icon-btn" onClick={() => execCmd('underline')} title="Underline (Ctrl+U)">
                <Underline size={15} />
              </button>
              <button type="button" className="ribbon-icon-btn" onClick={() => execCmd('strikeThrough')} title="Strikethrough">
                <Strikethrough size={15} />
              </button>
            </div>

            <div className="ribbon-divider"></div>

            {/* Colors */}
            <div className="ribbon-btn-group">
              <label className="ribbon-color-picker" title="Text Color">
                <span className="color-label">A</span>
                <input
                  type="color"
                  onChange={(e) => execCmd('foreColor', e.target.value)}
                  defaultValue="#0f172a"
                />
              </label>
              <label className="ribbon-color-picker" title="Highlight Color">
                <span className="color-label highlight-label">H</span>
                <input
                  type="color"
                  onChange={(e) => execCmd('hiliteColor', e.target.value)}
                  defaultValue="#fef08a"
                />
              </label>
            </div>

            <div className="ribbon-divider"></div>

            {/* Alignment */}
            <div className="ribbon-btn-group">
              <button type="button" className="ribbon-icon-btn" onClick={() => execCmd('justifyLeft')} title="Align Left">
                <AlignLeft size={15} />
              </button>
              <button type="button" className="ribbon-icon-btn" onClick={() => execCmd('justifyCenter')} title="Center">
                <AlignCenter size={15} />
              </button>
              <button type="button" className="ribbon-icon-btn" onClick={() => execCmd('justifyRight')} title="Align Right">
                <AlignRight size={15} />
              </button>
              <button type="button" className="ribbon-icon-btn" onClick={() => execCmd('justifyFull')} title="Justify">
                <AlignJustify size={15} />
              </button>
            </div>

            <div className="ribbon-divider"></div>

            {/* Lists */}
            <div className="ribbon-btn-group">
              <button type="button" className="ribbon-icon-btn" onClick={() => execCmd('insertUnorderedList')} title="Bulleted List">
                <List size={15} />
              </button>
              <button type="button" className="ribbon-icon-btn" onClick={() => execCmd('insertOrderedList')} title="Numbered List">
                <ListOrdered size={15} />
              </button>
            </div>

            <div className="ribbon-divider"></div>

            {/* Photo & Image Insertion Buttons */}
            <div className="ribbon-btn-group photo-ribbon-group">
              {/* Hidden file input for local photo */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleLocalPhotoUpload}
              />
              <button
                type="button"
                className="ribbon-photo-action-btn"
                onClick={() => fileInputRef.current?.click()}
                title="Upload Photo from Computer (Embeds directly into document)"
              >
                <UploadCloud size={15} />
                <span>Insert Photo File</span>
              </button>

              <button
                type="button"
                className="ribbon-photo-action-btn secondary"
                onClick={handleInsertWebPhoto}
                title="Insert Web Image by URL"
              >
                <ImageIcon size={15} />
                <span>Photo via URL</span>
              </button>
            </div>
          </div>

          {/* Microsoft Word Document Canvas Sheet */}
          <div className="ms-word-workspace">
            <div className="ms-word-ruler-bar">
              <div className="ruler-line"></div>
              <span className="ruler-label">Document Page 1 — Paste Photos directly (Ctrl+V) or Drag & Drop</span>
              <span className="word-count-badge">{wordCount} words</span>
            </div>

            <div
              ref={editorRef}
              className="ms-word-page-canvas"
              contentEditable={true}
              suppressContentEditableWarning={true}
              onPaste={handleCanvasPaste}
              onDrop={handleCanvasDrop}
              onInput={updateWordCount}
              onKeyUp={updateWordCount}
              spellCheck={true}
              data-placeholder="Start typing your product details, descriptions, ingredients, directions of use, or paste photos directly here..."
            />
          </div>

          <div className="word-canvas-footer-tip">
            <HelpCircle size={14} color="#08267e" />
            <span>
              <strong>Tip:</strong> You can copy any image from your computer or internet and press <code>Ctrl+V</code> inside the document to paste photos instantly, or drag & drop image files onto the page!
            </span>
          </div>
        </div>

        {/* Floating Bottom Action Bar */}
        <div className="editor-bottom-bar">
          <div className="bottom-bar-left">
            <span>Editing SKU: <strong>{formData.id}</strong> ({formData.name || 'New Product'})</span>
          </div>
          <div className="bottom-bar-right">
            <button type="button" className="atomy-btn-secondary" onClick={onCancel}>
              Cancel
            </button>
            <button type="submit" className="editor-save-btn">
              <Save size={16} />
              <span>Save & Publish Product</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
