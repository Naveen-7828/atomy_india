import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Megaphone,
  Plane,
  Award,
  Pin,
  Search,
  RefreshCw,
  Calendar,
  AlertTriangle,
  Package,
  Tag,
  Building2,
  X,
} from 'lucide-react';
import { fetchDistributorNotices, getNoticesStreamUrl } from '../../services/api';
import './DistributorNoticesPage.css';

const CATEGORY_META = {
  PRIVILEGE: { label: 'Privileges & Trips', bg: '#fffbeb', color: '#b45309', border: '#fde68a', icon: Plane },
  PRODUCT: { label: 'Product', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe', icon: Package },
  OFFER: { label: 'Offer', bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0', icon: Tag },
  EVENT: { label: 'Event', bg: '#faf5ff', color: '#7e22ce', border: '#e9d5ff', icon: Calendar },
  WARNING: { label: 'Alert', bg: '#fef2f2', color: '#b91c1c', border: '#fecaca', icon: AlertTriangle },
  COMPANY: { label: 'Company', bg: '#f1f5f9', color: '#08267e', border: '#cbd5e1', icon: Building2 },
};

function getCategoryMeta(catId) {
  return CATEGORY_META[String(catId || '').toUpperCase()] || CATEGORY_META.COMPANY;
}

function formatNoticeDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function DistributorNoticesPage() {
  const [notices, setNotices] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const loadNotices = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const data = await fetchDistributorNotices();
      setNotices(Array.isArray(data) ? data : []);
    } catch {
      if (!silent) setNotices([]);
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
      // Fallback polling handles environments without EventSource
    }

    const pollInterval = setInterval(() => loadNotices(true), 30000);
    return () => {
      clearInterval(pollInterval);
      if (eventSource) eventSource.close();
    };
  }, [loadNotices]);

  const filteredNotices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notices.filter((n) => {
      if (categoryFilter !== 'ALL' && n.category !== categoryFilter) return false;
      if (q) {
        const titleMatch = (n.title || '').toLowerCase().includes(q);
        const msgMatch = (n.message || '').toLowerCase().includes(q);
        if (!titleMatch && !msgMatch) return false;
      }
      return true;
    });
  }, [notices, searchQuery, categoryFilter]);

  return (
    <div className="dn-page">
      <div className="dn-header">
        <div>
          <h2 className="dn-title">
            <Megaphone size={22} color="#08267E" />
            Notice &amp; Announcements
          </h2>
          <p className="dn-subtitle">
            Official Atomy India announcements, monthly top-seller privileges, foreign trip qualifications, and company updates.
          </p>
        </div>
        <button
          type="button"
          className="dn-refresh-btn"
          onClick={() => loadNotices(false)}
          disabled={isLoading}
        >
          <RefreshCw size={15} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Standing Monthly Privileges & Foreign Trips Announcement */}
      <div className="dn-spotlight">
        <div className="dn-spotlight-top">
          <div className="dn-spotlight-heading">
            <div className="dn-spotlight-icon">
              <Plane size={22} />
            </div>
            <div>
              <h3>Monthly Distributor Privileges &amp; Foreign Trips</h3>
              <p>Every month, top-performing and target-completing hubs unlock exclusive rewards from Atomy India.</p>
            </div>
          </div>
        </div>

        <div className="dn-spotlight-grid">
          <div className="dn-perk-card">
            <div className="dn-perk-icon">
              <Award size={18} />
            </div>
            <div>
              <h4>Highest Selling Distributors</h4>
              <p>
                Top monthly regional hubs earn VIP distributor privileges, priority central warehouse stock dispatch, leadership recognition, and sponsored foreign trip invitations.
              </p>
            </div>
          </div>

          <div className="dn-perk-card">
            <div className="dn-perk-icon">
              <Plane size={18} />
            </div>
            <div>
              <h4>Target-Finishing Distributors</h4>
              <p>
                Distributors who complete their assigned monthly sales target qualify for special monthly privileges, bonus incentives, and annual/monthly foreign trip eligibility.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="dn-toolbar">
        <div className="dn-search-wrap">
          <Search size={16} color="#64748b" />
          <input
            type="text"
            className="dn-search-input"
            placeholder="Search announcements..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button type="button" className="dn-clear-btn" onClick={() => setSearchQuery('')}>
              <X size={14} />
            </button>
          )}
        </div>

        <div className="dn-filters">
          <button
            type="button"
            className={`dn-filter-btn ${categoryFilter === 'ALL' ? 'active' : ''}`}
            onClick={() => setCategoryFilter('ALL')}
          >
            All ({notices.length})
          </button>
          {Object.entries(CATEGORY_META).map(([id, meta]) => {
            const count = notices.filter((n) => n.category === id).length;
            return (
              <button
                key={id}
                type="button"
                className={`dn-filter-btn ${categoryFilter === id ? 'active' : ''}`}
                onClick={() => setCategoryFilter(id)}
              >
                {meta.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Announcements List */}
      <div className="dn-list">
        {isLoading ? (
          <div className="dn-empty">
            <RefreshCw size={24} color="#08267E" />
            <p>Loading announcements...</p>
          </div>
        ) : filteredNotices.length === 0 ? (
          <div className="dn-empty">
            <Megaphone size={32} color="#94a3b8" />
            <p>No announcements published for distributors yet. Check back soon for new updates.</p>
          </div>
        ) : (
          filteredNotices.map((notice) => {
            const meta = getCategoryMeta(notice.category);
            const CatIcon = meta.icon;
            const isPrivilege = notice.category === 'PRIVILEGE';
            return (
              <div
                key={notice.id}
                className={`dn-card ${notice.pinned ? 'pinned' : ''} ${isPrivilege ? 'privilege' : ''}`}
              >
                <div className="dn-card-top">
                  <div className="dn-card-title-group">
                    {notice.pinned && (
                      <span className="dn-pin-tag">
                        <Pin size={11} /> Pinned
                      </span>
                    )}
                    <h4 className="dn-card-title">{notice.title}</h4>
                  </div>

                  <span
                    className="dn-cat-tag"
                    style={{
                      background: meta.bg,
                      color: meta.color,
                      border: `1px solid ${meta.border}`,
                    }}
                  >
                    <CatIcon size={13} />
                    {meta.label}
                  </span>
                </div>

                {notice.imageUrl && (
                  <img
                    src={notice.imageUrl}
                    alt={notice.title}
                    style={{ width: '100%', maxHeight: '220px', objectFit: 'cover', borderRadius: '10px', marginBottom: '10px', border: '1px solid #e2e8f0' }}
                  />
                )}

                <p className="dn-card-msg">{notice.message}</p>

                <div className="dn-card-meta">
                  <span>Published: {formatNoticeDate(notice.updatedAt || notice.createdAt)}</span>
                  {notice.expiryDate && <span>Valid until: {notice.expiryDate}</span>}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
