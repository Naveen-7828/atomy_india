import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Pin, AlertTriangle, Package, Tag, Calendar, Building2, Search, X } from 'lucide-react';
import { fetchPublishedNotices, getNoticesStreamUrl } from '../../services/api';
import './NoticePage.css';

const CATEGORIES = [
  { id: 'ALL', label: 'All Notices' },
  { id: 'PRODUCT', label: 'Product', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe', icon: Package },
  { id: 'OFFER', label: 'Offer', bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0', icon: Tag },
  { id: 'EVENT', label: 'Event / Seminar', bg: '#faf5ff', color: '#7e22ce', border: '#e9d5ff', icon: Calendar },
  { id: 'WARNING', label: 'Warning', bg: '#fef2f2', color: '#b91c1c', border: '#fecaca', icon: AlertTriangle },
  { id: 'COMPANY', label: 'Company', bg: '#f1f5f9', color: '#08267e', border: '#cbd5e1', icon: Building2 },
];

function getCatMeta(catId) {
  return CATEGORIES.find((c) => c.id === catId) || CATEGORIES[5];
}

function formatNoticeDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function NoticePage({ onNavigateHome, onNavigateView }) {
  const [notices, setNotices] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const loadNotices = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const data = await fetchPublishedNotices();
      setNotices(Array.isArray(data) ? data : []);
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotices(false);

    let eventSource = null;
    try {
      eventSource = new EventSource(getNoticesStreamUrl());
      eventSource.addEventListener('notices-updated', () => {
        loadNotices(true);
      });
    } catch {
      // Fallback polling covers environments without EventSource
    }

    const onFocus = () => loadNotices(true);
    window.addEventListener('focus', onFocus);
    const poll = setInterval(() => loadNotices(true), 20000);

    return () => {
      clearInterval(poll);
      window.removeEventListener('focus', onFocus);
      if (eventSource) eventSource.close();
    };
  }, [loadNotices]);

  const filteredNotices = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return notices.filter((n) => {
      if (activeCategory !== 'ALL' && n.category !== activeCategory) return false;
      if (q) {
        const t = (n.title || '').toLowerCase();
        const m = (n.message || '').toLowerCase();
        if (!t.includes(q) && !m.includes(q)) return false;
      }
      return true;
    });
  }, [notices, activeCategory, searchTerm]);

  return (
    <div className="atomy-official-notice-page">
      <div className="atomy-notice-center-container">
        {/* Page Header Title & Breadcrumb */}
        <div className="atomy-notice-top-row">
          <h1 className="atomy-notice-page-title">Notice</h1>
          <div className="atomy-notice-breadcrumb">
            <span
              className="crumb-gray"
              style={{ cursor: 'pointer' }}
              onClick={() => (onNavigateView ? onNavigateView('home') : onNavigateHome && onNavigateHome())}
            >
              Home
            </span>
            <span className="crumb-sep">&gt;</span>
            <span className="crumb-cyan">Notice</span>
          </div>
        </div>

        {/* Category Filter Pills & Search */}
        <div className="customer-notice-toolbar">
          <div className="customer-notice-pills">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`customer-notice-pill ${activeCategory === cat.id ? 'active' : ''}`}
                onClick={() => setActiveCategory(cat.id)}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="customer-notice-search">
            <Search size={15} color="#64748b" />
            <input
              type="text"
              placeholder="Search notices..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button type="button" onClick={() => setSearchTerm('')} aria-label="Clear search">
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Notices List */}
        {isLoading ? (
          <div className="customer-notice-empty">
            <p>Loading official notices...</p>
          </div>
        ) : filteredNotices.length === 0 ? (
          <div className="customer-notice-empty">
            <p>No notices currently published.</p>
          </div>
        ) : (
          <div className="customer-notice-list">
            {filteredNotices.map((notice) => {
              const meta = getCatMeta(notice.category);
              const CatIcon = meta.icon || Building2;
              const isWarning = notice.category === 'WARNING';
              return (
                <article
                  key={notice.id}
                  className={`customer-notice-card ${notice.pinned ? 'is-pinned' : ''} ${isWarning ? 'is-warning' : ''}`}
                >
                  <div className="customer-notice-card-top">
                    <div className="customer-notice-badges">
                      {notice.pinned && (
                        <span className="customer-notice-pin">
                          <Pin size={12} /> Pinned
                        </span>
                      )}
                      <span
                        className="customer-notice-cat"
                        style={{
                          background: meta.bg,
                          color: meta.color,
                          border: `1px solid ${meta.border}`,
                        }}
                      >
                        <CatIcon size={12} />
                        {meta.label}
                      </span>
                    </div>
                    <span className="customer-notice-date">
                      {formatNoticeDate(notice.updatedAt || notice.createdAt)}
                    </span>
                  </div>

                  <h2 className="customer-notice-title">{notice.title}</h2>
                  <p className="customer-notice-body">{notice.message}</p>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
