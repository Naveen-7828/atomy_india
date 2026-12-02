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
  { id: 'PRODUCT', label: 'Product Update', short: 'Product', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe', icon: Package },
  { id: 'OFFER', label: 'Offer & Promotion', short: 'Offer', bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0', icon: Tag },
  { id: 'EVENT', label: 'Seminar & Event', short: 'Event', bg: '#faf5ff', color: '#7e22ce', border: '#e9d5ff', icon: Calendar },
  { id: 'WARNING', label: 'Warning / Alert', short: 'Warning', bg: '#fef2f2', color: '#b91c1c', border: '#fecaca', icon: AlertTriangle },
  { id: 'COMPANY', label: 'Company Notice', short: 'Company', bg: '#f1f5f9', color: '#08267e', border: '#cbd5e1', icon: Building2 },
];

function getCategoryMeta(catId) {
  return NOTICE_CATEGORIES.find((c) => c.id === catId) || NOTICE_CATEGORIES[4];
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
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    category: 'COMPANY',
    message: '',
    pinned: false,
    showInTicker: false,
    status: 'PUBLISHED',
    expiryDate: '',
  });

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
  }, [notices, searchQuery, categoryFilter]);

  const openCreateModal = () => {
    setEditingNotice(null);
    setFormData({
      title: '',
      category: 'COMPANY',
      message: '',
      pinned: false,
      showInTicker: false,
      status: 'PUBLISHED',
      expiryDate: '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (notice) => {
    setEditingNotice(notice);
    setFormData({
      title: notice.title || '',
      category: notice.category || 'COMPANY',
      message: notice.message || '',
      pinned: Boolean(notice.pinned),
      showInTicker: Boolean(notice.showInTicker),
      status: notice.status || 'PUBLISHED',
      expiryDate: notice.expiryDate || '',
    });
    setIsModalOpen(true);
  };

  const handleSaveNotice = async (e) => {
    e.preventDefault();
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
      <div className="notice-mgr-header">
        <div>
          <h2 className="notice-mgr-title">
            <Megaphone size={22} color="#08267E" />
            Customer Notice Board Manager
          </h2>
          <p className="notice-mgr-subtitle">
            Publish Product Updates, Offers, Seminars & Events, Warnings, and Company Notices in real time.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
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
          <button type="button" className="notice-create-btn" onClick={openCreateModal}>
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
                <th style={{ width: '38%' }}>Notice Title & Message</th>
                <th style={{ width: '14%' }}>Category</th>
                <th style={{ width: '14%' }}>Visibility</th>
                <th style={{ width: '12%' }}>Updated</th>
                <th style={{ width: '10%', textAlign: 'center' }}>Status</th>
                <th style={{ width: '12%', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredNotices.map((item) => {
                const meta = getCategoryMeta(item.category);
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
        <div className="notice-modal-backdrop" onClick={() => setIsModalOpen(false)}>
          <div className="notice-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="notice-modal-header">
              <h3>{editingNotice ? 'Edit Notice' : 'Publish New Customer Notice'}</h3>
              <button type="button" className="notice-modal-close" onClick={() => setIsModalOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveNotice} className="notice-modal-form">
              <div className="notice-form-group">
                <label>Notice Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Official Warning: Beware of Unauthorized Sellers"
                  value={formData.title}
                  onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
                />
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
                <label>Notice Message / Details *</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Write the full announcement details for customers..."
                  value={formData.message}
                  onChange={(e) => setFormData((prev) => ({ ...prev, message: e.target.value }))}
                />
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
                <button type="button" className="notice-cancel-btn" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="notice-submit-btn" disabled={isSaving}>
                  {isSaving ? 'Saving...' : editingNotice ? 'Save Changes' : 'Publish Notice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
