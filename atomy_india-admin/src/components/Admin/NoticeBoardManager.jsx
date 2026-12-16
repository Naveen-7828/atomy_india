import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  Megaphone,
  Plus,
  Search,
  Pin,
  PinOff,
  Edit2,
  Trash2,
  EyeOff,
  Radio,
  Calendar,
  AlertTriangle,
  Package,
  Tag,
  Building2,
  X,
  CheckCircle2,
  RefreshCw,
  Plane,
  Users,
} from 'lucide-react';
import {
  fetchAdminNotices,
  createAdminNotice,
  updateAdminNotice,
  toggleAdminNoticePin,
  toggleAdminNoticeStatus,
  deleteAdminNotice,
  getNoticesStreamUrl,
} from '../../services/api';
import './NoticeBoardManager.css';

const NOTICE_CATEGORIES = [
  { id: 'PRIVILEGE', label: 'Privileges & Foreign Trips', short: 'Privileges & Trips', bg: '#fffbeb', color: '#b45309', border: '#fde68a', icon: Plane },
  { id: 'PRODUCT', label: 'Product Update', short: 'Product', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe', icon: Package },
  { id: 'OFFER', label: 'Offer & Promotion', short: 'Offer', bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0', icon: Tag },
  { id: 'EVENT', label: 'Seminar & Event', short: 'Event', bg: '#faf5ff', color: '#7e22ce', border: '#e9d5ff', icon: Calendar },
  { id: 'WARNING', label: 'Warning / Alert', short: 'Warning', bg: '#fef2f2', color: '#b91c1c', border: '#fecaca', icon: AlertTriangle },
  { id: 'COMPANY', label: 'Company Notice', short: 'Company', bg: '#f1f5f9', color: '#08267e', border: '#cbd5e1', icon: Building2 },
];

const AUDIENCE_META = {
  CUSTOMER: { label: 'Customers', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
  DISTRIBUTOR: { label: 'Distributors', bg: '#fef3c7', color: '#92400e', border: '#fde68a' },
  ALL: { label: 'All (Customers & Hubs)', bg: '#ecfdf5', color: '#065f46', border: '#a7f3d0' },
};

function getAudienceMeta(audience) {
  const key = String(audience || 'CUSTOMER').toUpperCase();
  return AUDIENCE_META[key] || AUDIENCE_META.CUSTOMER;
}

function getCategoryMeta(catId) {
  return NOTICE_CATEGORIES.find((c) => c.id === catId) || NOTICE_CATEGORIES[NOTICE_CATEGORIES.length - 1];
}

function formatShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function NoticeBoardManager({ showToast }) {
  const [notices, setNotices] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [audienceFilter, setAudienceFilter] = useState('ALL_ITEMS');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [editingNotice, setEditingNotice] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    category: 'COMPANY',
    audience: 'CUSTOMER',
    message: '',
    imageUrl: '',
    pinned: false,
    showInTicker: false,
    status: 'PUBLISHED',
    expiryDate: '',
  });

  const handleNoticeImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFormData((prev) => ({ ...prev, imageUrl: reader.result }));
      }
    };
    reader.readAsDataURL(file);
  };

  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  const loadFromBackend = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const data = await fetchAdminNotices();
      setNotices(Array.isArray(data) ? data : []);
    } catch (err) {
      if (!silent) {
        showToastRef.current && showToastRef.current(err.message || 'Unable to load notices from server.');
      }
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFromBackend(false);

    let eventSource = null;
    try {
      eventSource = new EventSource(getNoticesStreamUrl());
      eventSource.addEventListener('notices-updated', () => {
        loadFromBackend(true);
      });
    } catch {
      // Fallback polling handles environments without EventSource
    }

    const pollInterval = setInterval(() => loadFromBackend(true), 20000);
    return () => {
      clearInterval(pollInterval);
      if (eventSource) eventSource.close();
    };
  }, [loadFromBackend]);

  const stats = useMemo(() => {
    const total = notices.length;
    const published = notices.filter((n) => n.status === 'PUBLISHED').length;
    const warningsPinned = notices.filter((n) => n.pinned || n.category === 'WARNING').length;
    const tickerCount = notices.filter((n) => n.showInTicker && n.status === 'PUBLISHED').length;
    return { total, published, warningsPinned, tickerCount };
  }, [notices]);

  const filteredNotices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...notices]
      .filter((n) => {
        const aud = String(n.audience || 'CUSTOMER').toUpperCase();
        if (audienceFilter === 'CUSTOMER' && aud !== 'CUSTOMER' && aud !== 'ALL') return false;
        if (audienceFilter === 'DISTRIBUTOR' && aud !== 'DISTRIBUTOR' && aud !== 'ALL') return false;
        if (categoryFilter !== 'ALL' && n.category !== categoryFilter) return false;
        if (q) {
          const matchTitle = (n.title || '').toLowerCase().includes(q);
          const matchMsg = (n.message || '').toLowerCase().includes(q);
          if (!matchTitle && !matchMsg) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime();
      });
  }, [notices, searchQuery, categoryFilter, audienceFilter]);

  const openCreateModal = (preset = null) => {
    setEditingNotice(null);
    setIsPreviewMode(false);
    if (preset === 'DISTRIBUTOR_REWARD') {
      setFormData({
        title: 'Monthly Highest Selling & Target Finisher — Privileges & Foreign Trips',
        category: 'PRIVILEGE',
        audience: 'DISTRIBUTOR',
        message:
          'Every month, our Highest Selling Distributors and Target-Finishing Distributors receive exclusive VIP Privileges (priority warehouse stock allocation, leadership recognition & special hub perks) and an all-expenses-paid Foreign Trip! Achieve your monthly target or rank at the top of hub sales to qualify.',
        imageUrl: '',
        pinned: true,
        showInTicker: true,
        status: 'PUBLISHED',
        expiryDate: '',
      });
    } else {
      setFormData({
        title: '',
        category: 'COMPANY',
        audience: 'CUSTOMER',
        message: '',
        imageUrl: '',
        pinned: false,
        showInTicker: false,
        status: 'PUBLISHED',
        expiryDate: '',
      });
    }
    setIsModalOpen(true);
  };

  const openEditModal = (notice) => {
    setEditingNotice(notice);
    setIsPreviewMode(false);
    setFormData({
      title: notice.title || '',
      category: notice.category || 'COMPANY',
      audience: String(notice.audience || 'CUSTOMER').toUpperCase(),
      message: notice.message || '',
      imageUrl: notice.imageUrl || '',
      pinned: Boolean(notice.pinned),
      showInTicker: Boolean(notice.showInTicker),
      status: notice.status || 'PUBLISHED',
      expiryDate: notice.expiryDate || '',
    });
    setIsModalOpen(true);
  };

  const handleSaveNotice = async (e) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    const cleanTitle = formData.title.trim();
    const cleanMsg = formData.message.trim();
    if (!cleanTitle || !cleanMsg) {
      showToast && showToast('Please enter both a notice title and message.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = { ...formData, title: cleanTitle, message: cleanMsg };
      if (editingNotice) {
        const updated = await updateAdminNotice(editingNotice.id, payload);
        setNotices((prev) => prev.map((n) => (n.id === editingNotice.id ? updated : n)));
        showToast && showToast('Notice updated & synced to customers.');
      } else {
        const created = await createAdminNotice(payload);
        setNotices((prev) => [created, ...prev]);
        showToast && showToast('New notice published live to customers.');
      }
      setIsModalOpen(false);
    } catch (err) {
      showToast && showToast(err.message || 'Failed to save notice.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTogglePin = async (id) => {
    try {
      const updated = await toggleAdminNoticePin(id);
      setNotices((prev) => prev.map((n) => (n.id === id ? updated : n)));
    } catch (err) {
      showToast && showToast(err.message || 'Failed to update pin status.');
    }
  };

  const handleToggleStatus = async (id) => {
    try {
      const updated = await toggleAdminNoticeStatus(id);
      setNotices((prev) => prev.map((n) => (n.id === id ? updated : n)));
    } catch (err) {
      showToast && showToast(err.message || 'Failed to update publish status.');
    }
  };

  const handleDeleteNotice = async (id) => {
    try {
      await deleteAdminNotice(id);
      setNotices((prev) => prev.filter((n) => n.id !== id));
      showToast && showToast('Notice deleted from server.');
    } catch (err) {
      showToast && showToast(err.message || 'Failed to delete notice.');
    }
  };

  return (
    <div className="admin-tab-content notice-manager-root">
      {/* Header */}
      <div className="notice-mgr-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: '260px' }}>
          <h2 className="notice-mgr-title">
            <Megaphone size={22} color="#08267E" />
            Notice &amp; Announcement Manager
          </h2>
          <p className="notice-mgr-subtitle">
            Publish Product Updates, Offers, Seminars, Warnings, and Distributor Privileges &amp; Foreign Trip announcements in real time.
          </p>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '10px' }}>
            <button
              type="button"
              className="notice-cancel-btn"
              onClick={() => loadFromBackend(false)}
              disabled={isLoading}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <RefreshCw size={15} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              className="notice-cancel-btn"
              onClick={() => openCreateModal('DISTRIBUTOR_REWARD')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', borderColor: '#f59e0b', color: '#b45309', background: '#fffbeb' }}
            >
              <Plane size={15} />
              <span>Monthly Trip &amp; Privilege</span>
            </button>
          </div>
        </div>
        <div style={{ flexShrink: 0, marginLeft: 'auto' }}>
          <button type="button" className="notice-create-btn" onClick={() => openCreateModal()}>
            <Plus size={17} />
            <span>Publish Notice</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="notice-kpi-strip">
        <div className="notice-kpi-card">
          <span className="notice-kpi-label">Total Notices</span>
          <strong className="notice-kpi-val">{stats.total}</strong>
        </div>
        <div className="notice-kpi-card">
          <span className="notice-kpi-label">Published Live</span>
          <strong className="notice-kpi-val" style={{ color: '#15803d' }}>{stats.published}</strong>
        </div>
        <div className="notice-kpi-card">
          <span className="notice-kpi-label">Pinned / Warnings</span>
          <strong className="notice-kpi-val" style={{ color: '#b91c1c' }}>{stats.warningsPinned}</strong>
        </div>
        <div className="notice-kpi-card">
          <span className="notice-kpi-label">Home Ticker Active</span>
          <strong className="notice-kpi-val" style={{ color: '#08267E' }}>{stats.tickerCount}</strong>
        </div>
      </div>

      {/* Toolbar: Search + Category Filter Pills */}
      <div className="notice-toolbar-card">
        <div className="notice-search-wrap">
          <Search size={16} color="#64748b" />
          <input
            type="text"
            placeholder="Search notice title or content..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="notice-search-input"
          />
          {searchQuery && (
            <button type="button" className="notice-clear-btn" onClick={() => setSearchQuery('')}>
              <X size={14} />
            </button>
          )}
        </div>

        <div className="notice-filter-pills">
          <select
            value={audienceFilter}
            onChange={(e) => setAudienceFilter(e.target.value)}
            className="notice-filter-pill"
            style={{ fontWeight: 600, cursor: 'pointer' }}
            aria-label="Filter by audience"
          >
            <option value="ALL_ITEMS">All Audiences</option>
            <option value="CUSTOMER">Customers</option>
            <option value="DISTRIBUTOR">Distributors</option>
          </select>
          <button
            type="button"
            className={`notice-filter-pill ${categoryFilter === 'ALL' ? 'active' : ''}`}
            onClick={() => setCategoryFilter('ALL')}
          >
            All ({notices.length})
          </button>
          {NOTICE_CATEGORIES.map((cat) => {
            const count = notices.filter((n) => n.category === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                className={`notice-filter-pill ${categoryFilter === cat.id ? 'active' : ''}`}
                onClick={() => setCategoryFilter(cat.id)}
              >
                {cat.short} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Notices List Table */}
      <div className="atomy-table-responsive notice-table-wrap">
        {isLoading ? (
          <div className="notice-empty-state">
            <RefreshCw size={28} color="#08267E" />
            <p>Loading notices from server...</p>
          </div>
        ) : filteredNotices.length === 0 ? (
          <div className="notice-empty-state">
            <Megaphone size={36} color="#94a3b8" />
            <p>No notices published yet. Click &ldquo;Publish Notice&rdquo; to create one.</p>
          </div>
        ) : (
          <table className="atomy-data-table notice-table">
            <thead>
              <tr>
                <th style={{ width: '34%' }}>Notice Title &amp; Message</th>
                <th style={{ width: '13%' }}>Audience</th>
                <th style={{ width: '14%' }}>Category</th>
                <th style={{ width: '12%' }}>Visibility</th>
                <th style={{ width: '11%' }}>Updated</th>
                <th style={{ width: '8%', textAlign: 'center' }}>Status</th>
                <th style={{ width: '8%', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredNotices.map((item) => {
                const meta = getCategoryMeta(item.category);
                const audMeta = getAudienceMeta(item.audience);
                const CatIcon = meta.icon;
                const isPublished = item.status === 'PUBLISHED';
                return (
                  <tr key={item.id} className={item.pinned ? 'notice-row-pinned' : ''}>
                    <td>
                      <div className="notice-cell-main">
                        <div className="notice-cell-title-row">
                          {item.pinned && (
                            <span className="notice-pin-badge" title="Pinned at top">
                              <Pin size={11} /> Pinned
                            </span>
                          )}
                          <strong className="notice-cell-title">{item.title}</strong>
                        </div>
                        <p className="notice-cell-msg">{item.message}</p>
                        {item.expiryDate && (
                          <span className="notice-expiry-note">Expires: {item.expiryDate}</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span
                        className="notice-cat-badge"
                        style={{
                          background: audMeta.bg,
                          color: audMeta.color,
                          border: `1px solid ${audMeta.border}`,
                        }}
                      >
                        <Users size={12} />
                        {audMeta.label}
                      </span>
                    </td>
                    <td>
                      <span
                        className="notice-cat-badge"
                        style={{
                          background: meta.bg,
                          color: meta.color,
                          border: `1px solid ${meta.border}`,
                        }}
                      >
                        <CatIcon size={12} />
                        {meta.short}
                      </span>
                    </td>
                    <td>
                      <div className="notice-vis-col">
                        {item.showInTicker ? (
                          <span className="notice-ticker-tag on">
                            <Radio size={11} /> In Ticker
                          </span>
                        ) : (
                          <span className="notice-ticker-tag off">Board Only</span>
                        )}
                      </div>
                    </td>
                    <td className="notice-date-cell">{formatShortDate(item.updatedAt || item.createdAt)}</td>
                    <td style={{ textAlign: 'center' }}>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(item.id)}
                        className={`notice-status-btn ${isPublished ? 'published' : 'draft'}`}
                        title="Click to toggle Published / Draft"
                      >
                        {isPublished ? (
                          <>
                            <CheckCircle2 size={12} /> Published
                          </>
                        ) : (
                          <>
                            <EyeOff size={12} /> Draft
                          </>
                        )}
                      </button>
                    </td>
                    <td>
                      <div className="notice-actions-row">
                        <button
                          type="button"
                          className={`notice-icon-btn ${item.pinned ? 'active-pin' : ''}`}
                          onClick={() => handleTogglePin(item.id)}
                          title={item.pinned ? 'Unpin Notice' : 'Pin to Top'}
                        >
                          {item.pinned ? <PinOff size={15} /> : <Pin size={15} />}
                        </button>
                        <button
                          type="button"
                          className="notice-icon-btn"
                          onClick={() => openEditModal(item)}
                          title="Edit Notice"
                        >
                          <Edit2 size={15} />
                        </button>
                        <button
                          type="button"
                          className="notice-icon-btn danger"
                          onClick={() => handleDeleteNotice(item.id)}
                          title="Delete Notice"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="notice-modal-backdrop" onClick={() => { setIsModalOpen(false); setIsPreviewMode(false); }}>
          <div className="notice-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="notice-modal-header">
              <h3>{isPreviewMode ? 'Preview Notice Before Publishing' : editingNotice ? 'Edit Notice' : 'Publish New Notice Announcement'}</h3>
              <button type="button" className="notice-modal-close" onClick={() => { setIsModalOpen(false); setIsPreviewMode(false); }}>
                <X size={20} />
              </button>
            </div>

            {isPreviewMode ? (
              <div className="notice-modal-form" style={{ gap: '16px' }}>
                <div style={{ background: '#f8fafc', border: '1.5px solid #cbd5e1', borderRadius: '14px', padding: '18px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 800, padding: '3px 10px', borderRadius: '999px', background: formData.audience === 'DISTRIBUTOR' ? '#dbeafe' : '#fef3c7', color: formData.audience === 'DISTRIBUTOR' ? '#1e40af' : '#b45309' }}>
                      {formData.audience === 'DISTRIBUTOR' ? 'DISTRIBUTORS' : formData.audience === 'ALL' ? 'ALL AUDIENCE' : 'CUSTOMERS'}
                    </span>
                    <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 10px', borderRadius: '999px', background: '#e2e8f0', color: '#334155' }}>
                      {getCategoryMeta(formData.category).label}
                    </span>
                    {formData.pinned && (
                      <span style={{ fontSize: '11px', fontWeight: 800, padding: '3px 10px', borderRadius: '999px', background: '#fee2e2', color: '#b91c1c' }}>
                        PINNED
                      </span>
                    )}
                  </div>

                  <h3 style={{ margin: '0 0 10px', fontSize: '18px', color: '#0f172a' }}>
                    {formData.title}
                  </h3>

                  {formData.imageUrl && (
                    <div style={{ marginBottom: '12px' }}>
                      <img
                        src={formData.imageUrl}
                        alt="Notice preview"
                        style={{ width: '100%', maxHeight: '220px', objectFit: 'cover', borderRadius: '10px', border: '1px solid #e2e8f0' }}
                      />
                    </div>
                  )}

                  <p style={{ margin: 0, fontSize: '13.5px', color: '#334155', lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>
                    {formData.message}
                  </p>
                </div>

                <div className="notice-modal-footer">
                  <button type="button" className="notice-cancel-btn" onClick={() => setIsPreviewMode(false)}>
                    Back to Edit
                  </button>
                  <button type="button" className="notice-submit-btn" disabled={isSaving} onClick={handleSaveNotice}>
                    {isSaving ? 'Publishing...' : editingNotice ? 'Save & Publish' : 'Confirm & Publish'}
                  </button>
                </div>
              </div>
            ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setIsPreviewMode(true);
              }}
              className="notice-modal-form"
            >
              {/* Separate Customer vs Distributor Audience Selector */}
              <div className="notice-form-group">
                <label>Who is this Notice for? *</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
                  {[
                    { id: 'CUSTOMER', label: 'Customer', desc: 'Storefront & Customer App' },
                    { id: 'DISTRIBUTOR', label: 'Distributor', desc: 'Regional Hub Dashboard' },
                    { id: 'ALL', label: 'Both', desc: 'Customers & Distributors' },
                  ].map((aud) => {
                    const active = formData.audience === aud.id;
                    return (
                      <button
                        key={aud.id}
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, audience: aud.id }))}
                        style={{
                          padding: '10px 12px',
                          borderRadius: '10px',
                          border: active ? '2px solid #08267e' : '1px solid #cbd5e1',
                          background: active ? '#eff6ff' : '#ffffff',
                          textAlign: 'left',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ fontSize: '13px', fontWeight: 800, color: active ? '#08267e' : '#0f172a' }}>{aud.label}</div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>{aud.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="notice-form-row">
                <div className="notice-form-group">
                  <label>Category *</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value }))}
                  >
                    {NOTICE_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="notice-form-group">
                  <label>Expiry Date (Optional)</label>
                  <input
                    type="date"
                    value={formData.expiryDate}
                    onChange={(e) => setFormData((prev) => ({ ...prev, expiryDate: e.target.value }))}
                  />
                </div>
              </div>

              <div className="notice-form-group">
                <label>{formData.audience === 'DISTRIBUTOR' ? 'Distributor Notice Title *' : 'Notice Title *'}</label>
                <input
                  type="text"
                  required
                  placeholder={formData.audience === 'DISTRIBUTOR' ? 'e.g., Monthly Top Seller & Target Finisher Privileges + Foreign Trips' : 'Enter customer notice title...'}
                  value={formData.title}
                  onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
                />
              </div>

              <div className="notice-form-group">
                <label>{formData.audience === 'DISTRIBUTOR' ? 'Distributor Benefits & Details *' : 'Notice Message / Details *'}</label>
                <textarea
                  rows={4}
                  required
                  placeholder={formData.audience === 'DISTRIBUTOR' ? 'Describe distributor benefits, commission upgrades, foreign trips, or rewards...' : 'Write the full announcement details...'}
                  value={formData.message}
                  onChange={(e) => setFormData((prev) => ({ ...prev, message: e.target.value }))}
                />
              </div>

              {/* Image Upload Section (Distributor / All Notices) */}
              {(formData.audience === 'DISTRIBUTOR' || formData.audience === 'ALL') && (
                <div className="notice-form-group">
                  <label>Upload Announcement Banner / Image (Optional)</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleNoticeImageUpload}
                    />
                    {formData.imageUrl && (
                      <button
                        type="button"
                        className="notice-cancel-btn"
                        style={{ padding: '5px 10px', fontSize: '12px' }}
                        onClick={() => setFormData((prev) => ({ ...prev, imageUrl: '' }))}
                      >
                        Remove Image
                      </button>
                    )}
                  </div>
                  {formData.imageUrl && (
                    <img
                      src={formData.imageUrl}
                      alt="Uploaded notice banner"
                      style={{ marginTop: '8px', maxHeight: '140px', borderRadius: '10px', border: '1px solid #cbd5e1', objectFit: 'cover' }}
                    />
                  )}
                </div>
              )}

              <div className="notice-form-row">
                <div className="notice-form-group">
                  <label>Status</label>
                  <div className="notice-status-segmented" role="group" aria-label="Notice status">
                    <button
                      type="button"
                      className={`notice-seg-btn ${formData.status === 'PUBLISHED' ? 'active-pub' : ''}`}
                      onClick={() => setFormData((prev) => ({ ...prev, status: 'PUBLISHED' }))}
                    >
                      Published
                    </button>
                    <button
                      type="button"
                      className={`notice-seg-btn ${formData.status === 'DRAFT' ? 'active-draft' : ''}`}
                      onClick={() => setFormData((prev) => ({ ...prev, status: 'DRAFT' }))}
                    >
                      Draft
                    </button>
                  </div>
                </div>
              </div>

              <div className="notice-toggles-row">
                <label className="notice-checkbox-label">
                  <input
                    type="checkbox"
                    checked={formData.pinned}
                    onChange={(e) => setFormData((prev) => ({ ...prev, pinned: e.target.checked }))}
                  />
                  <span>Pin to top of Notice Board</span>
                </label>

                <label className="notice-checkbox-label">
                  <input
                    type="checkbox"
                    checked={formData.showInTicker}
                    onChange={(e) => setFormData((prev) => ({ ...prev, showInTicker: e.target.checked }))}
                  />
                  <span>Show in Home Notice Ticker</span>
                </label>
              </div>

              <div className="notice-modal-footer">
                <button type="button" className="notice-cancel-btn" onClick={() => { setIsModalOpen(false); setIsPreviewMode(false); }}>
                  Cancel
                </button>
                <button type="submit" className="notice-submit-btn">
                  Preview
                </button>
              </div>
            </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
