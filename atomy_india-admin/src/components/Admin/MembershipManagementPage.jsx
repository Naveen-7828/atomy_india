import React, { useState, useEffect } from 'react';
import {
  Crown,
  ShieldCheck,
  TrendingUp,
  Gift,
  Percent,
  Sparkles,
  Users,
  Search,
  Plus,
  CheckCircle2,
  Zap,
  Calendar,
  Save,
  Check,
  X,
  CreditCard,
  UserCheck,
  UserX,
  RefreshCw,
  RotateCw,
  Clock
} from 'lucide-react';
import {
  getMembershipSettings,
  saveMembershipSettings,
  getMembersRegistry,
  saveMembersRegistry,
  addMemberToRegistry,
  updateMemberStatus,
  fetchMembersFromBackend,
  fetchMembershipSettingsFromBackend
} from '../../services/membershipService';
import './MembershipManagementPage.css';

export default function MembershipManagementPage() {
  const [settings, setSettings] = useState(getMembershipSettings);
  const [members, setMembers] = useState(getMembersRegistry);
  const [searchQuery, setSearchQuery] = useState('');
  const [planFilter, setPlanFilter] = useState('ALL');
  const [isSavedToast, setIsSavedToast] = useState(false);
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const formatDateDisplay = (dateStr) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return String(dateStr).split('T')[0];
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return String(dateStr).split('T')[0];
    }
  };

  // New Member form state
  const [newMemberForm, setNewMemberForm] = useState({
    name: '',
    email: '',
    phone: '',
    plan: 'ANNUAL'
  });

  // Load from backend MongoDB database on mount
  useEffect(() => {
    setIsLoading(true);
    Promise.all([
      fetchMembersFromBackend(),
      fetchMembershipSettingsFromBackend()
    ]).then(([m, s]) => {
      if (m && Array.isArray(m)) setMembers(m);
      if (s) setSettings(s);
    }).catch(err => {
      console.warn('Initial membership fetch error:', err);
    }).finally(() => {
      setIsLoading(false);
    });

    const handleUpdate = () => {
      setSettings(getMembershipSettings());
      setMembers(getMembersRegistry());
    };
    window.addEventListener('atomy:membership-settings-updated', handleUpdate);
    window.addEventListener('atomy:members-registry-updated', handleUpdate);
    return () => {
      window.removeEventListener('atomy:membership-settings-updated', handleUpdate);
      window.removeEventListener('atomy:members-registry-updated', handleUpdate);
    };
  }, []);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await saveMembershipSettings(settings);
      setIsSavedToast(true);
      setTimeout(() => setIsSavedToast(false), 3000);
    } catch (err) {
      console.error('Failed to save settings:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEnrollMemberSubmit = async (e) => {
    e.preventDefault();
    if (!newMemberForm.name.trim() || !newMemberForm.email.trim()) {
      alert('Please fill in member name and email.');
      return;
    }
    setIsLoading(true);
    try {
      const added = await addMemberToRegistry(newMemberForm);
      if (added) {
        setMembers(getMembersRegistry());
      } else {
        const refreshed = await fetchMembersFromBackend();
        if (refreshed) setMembers(refreshed);
      }
      setIsEnrollModalOpen(false);
      setNewMemberForm({ name: '', email: '', phone: '', plan: 'ANNUAL' });
    } catch (err) {
      console.error('Failed to enroll member:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleMemberStatus = async (memberId, currentStatus, isExpired = false) => {
    let newStatus = currentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const now = new Date();
    let newExpiryDate = null;

    if (isExpired || newStatus === 'ACTIVE') {
      newStatus = 'ACTIVE';
      const mObj = members.find(m => m.id === memberId);
      const isMonthly = String(mObj?.plan || '').toUpperCase() === 'MONTHLY';
      const d = new Date();
      if (isMonthly) d.setMonth(d.getMonth() + 1);
      else d.setFullYear(d.getFullYear() + 1);
      newExpiryDate = d.toISOString().split('T')[0];
    }

    // Optimistic UI update
    setMembers(prev => prev.map(m => {
      if (m.id === memberId) {
        return {
          ...m,
          status: newStatus,
          ...(newExpiryDate ? { expiryDate: newExpiryDate, startDate: now.toISOString().split('T')[0] } : {})
        };
      }
      return m;
    }));

    try {
      const updated = await updateMemberStatus(memberId, newStatus, newExpiryDate);
      if (Array.isArray(updated)) {
        setMembers(updated);
      }
    } catch (err) {
      console.error('Failed to toggle member status:', err);
      const refreshed = await fetchMembersFromBackend();
      if (refreshed) setMembers(refreshed);
    }
  };

  const handleSyncDatabase = async () => {
    setIsLoading(true);
    try {
      const [m, s] = await Promise.all([
        fetchMembersFromBackend(),
        fetchMembershipSettingsFromBackend()
      ]);
      if (m && Array.isArray(m)) setMembers(m);
      if (s) setSettings(s);
      setIsSavedToast(true);
      setTimeout(() => setIsSavedToast(false), 2500);
    } catch (e) {
      console.warn('Sync failed:', e);
    } finally {
      setIsLoading(false);
    }
  };

  // Filter members
  const filteredMembers = members.filter((m) => {
    const matchPlan =
      planFilter === 'ALL' ||
      (planFilter === 'MONTHLY' && m.plan === 'MONTHLY') ||
      (planFilter === 'ANNUAL' && m.plan === 'ANNUAL') ||
      (planFilter === 'ACTIVE' && m.status === 'ACTIVE') ||
      (planFilter === 'INACTIVE' && m.status === 'INACTIVE');

    const q = searchQuery.toLowerCase().trim();
    const name = (m.customerName || m.name || '').toLowerCase();
    const email = (m.customerEmail || m.email || '').toLowerCase();
    const phone = (m.customerPhone || m.phone || '');
    const id = (m.id || '').toLowerCase();
    const payId = (m.paymentId || '').toLowerCase();

    const matchSearch = !q ||
      name.includes(q) ||
      email.includes(q) ||
      id.includes(q) ||
      phone.includes(q) ||
      payId.includes(q);

    return matchPlan && matchSearch;
  });

  const isMemberExpired = (m) => {
    if (m.status === 'EXPIRED') return true;
    if (m.expiryDate) {
      try {
        const exp = new Date(m.expiryDate);
        if (!isNaN(exp.getTime())) {
          if (typeof m.expiryDate === 'string' && (m.expiryDate.length === 10 || !m.expiryDate.includes(':'))) {
            exp.setHours(23, 59, 59, 999);
          }
          const now = new Date();
          const isToday = exp.getFullYear() === now.getFullYear() && exp.getMonth() === now.getMonth() && exp.getDate() === now.getDate();
          return exp <= now && !isToday;
        }
      } catch { }
    }
    return false;
  };

  const isMemberActive = (m) => m.status === 'ACTIVE' && !isMemberExpired(m);

  // Calculate KPIs
  const activeMembers = members.filter(isMemberActive);
  const annualSubscribers = activeMembers.filter(m => m.plan === 'ANNUAL').length;
  const monthlySubscribers = activeMembers.filter(m => m.plan === 'MONTHLY').length;
  const totalPvAccumulated = activeMembers.reduce((sum, m) => sum + (m.lifetimePv || 0), 0);

  return (
    <div className="membership-mgmt-container" id="admin-membership-page">
      {/* 1. Header & Actions Strip */}
      <div className="membership-page-header">
        <div>
          <div className="membership-header-badge">
            <Crown size={15} />
            <span>SINGLE-CLASS ATOMY DISTRIBUTOR MEMBERSHIP</span>
          </div>
          <h2 className="membership-page-title">Membership Management</h2>
          <p className="membership-page-subtitle">
            Single class membership model with Monthly & Annual billing plans. Active members automatically unlock wholesale
            <strong> Distributor Price (DP)</strong> instead of MRP and earn <strong>Personal PV Points</strong> on every purchase.
          </p>
        </div>

        <div className="membership-header-actions" style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <button
            type="button"
            className="membership-btn-secondary"
            onClick={handleSyncDatabase}
            disabled={isLoading}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 14px',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#334155',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '13px'
            }}
          >
            <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
            <span>{isLoading ? 'Syncing...' : 'Sync Database'}</span>
          </button>

          <button
            type="button"
            className="membership-btn-primary"
            onClick={() => setIsEnrollModalOpen(true)}
          >
            <Plus size={16} />
            <span>Enroll Customer</span>
          </button>
        </div>
      </div>

      {isSavedToast && (
        <div className="membership-toast-success">
          <CheckCircle2 size={16} />
          <span>Membership billing plans and wholesale rules updated successfully!</span>
        </div>
      )}

      {/* 2. Top Summary KPI Cards - Design 3 (Image 3: Dim Light Gradient Wave Cards) */}
      <div className="membership-kpi-grid">
        <div
          className="kpi-gradient-wave-card"
          style={{
            '--card-grad': 'linear-gradient(145deg, #EEF2FF 0%, #EEF2FF 100%)',
            '--card-border': '#C7D2FE',
            '--card-title-color': '#08267E'
          }}
        >
          <div className="kpi-grad-top">
            <div className="kpi-grad-title">Active Distributor Members</div>
            <div className="kpi-grad-icon-wrap">
              <Users size={19} color="#08267E" />
            </div>
          </div>
          <div className="kpi-grad-val">{activeMembers.length} <span className="kpi-grad-unit">members</span></div>
          <div className="kpi-grad-bottom">
            <div className="kpi-grad-trend">▲ Wholesale DP & PV unlocked</div>
            <svg viewBox="0 0 160 35" preserveAspectRatio="none" className="kpi-grad-wave-svg">
              <path d="M 0 25 Q 20 10 40 22 T 80 14 T 120 24 T 160 8" fill="none" stroke="#08267E" strokeWidth="2.2" strokeOpacity="0.6" />
              <path d="M 0 25 Q 20 10 40 22 T 80 14 T 120 24 T 160 8 L 160 35 L 0 35 Z" fill="rgba(2, 132, 199, 0.08)" />
            </svg>
          </div>
        </div>

        <div
          className="kpi-gradient-wave-card"
          style={{
            '--card-grad': 'linear-gradient(145deg, #fffbeb 0%, #fef3c7 100%)',
            '--card-border': '#fde68a',
            '--card-title-color': '#b45309'
          }}
        >
          <div className="kpi-grad-top">
            <div className="kpi-grad-title">Annual Membership (₹{settings.annualFee}/yr)</div>
            <div className="kpi-grad-icon-wrap">
              <Crown size={19} color="#d97706" />
            </div>
          </div>
          <div className="kpi-grad-val">{annualSubscribers} <span className="kpi-grad-unit">plans</span></div>
          <div className="kpi-grad-bottom">
            <div className="kpi-grad-trend">▲ {Math.round((annualSubscribers / (activeMembers.length || 1)) * 100)}% of total members</div>
            <svg viewBox="0 0 160 35" preserveAspectRatio="none" className="kpi-grad-wave-svg">
              <path d="M 0 25 Q 20 10 40 22 T 80 14 T 120 24 T 160 8" fill="none" stroke="#d97706" strokeWidth="2.2" strokeOpacity="0.6" />
              <path d="M 0 25 Q 20 10 40 22 T 80 14 T 120 24 T 160 8 L 160 35 L 0 35 Z" fill="rgba(217, 119, 6, 0.08)" />
            </svg>
          </div>
        </div>

        <div
          className="kpi-gradient-wave-card"
          style={{
            '--card-grad': 'linear-gradient(145deg, #f5f3ff 0%, #ede9fe 100%)',
            '--card-border': '#ddd6fe',
            '--card-title-color': '#6d28d9'
          }}
        >
          <div className="kpi-grad-top">
            <div className="kpi-grad-title">Monthly Membership (₹{settings.monthlyFee}/mo)</div>
            <div className="kpi-grad-icon-wrap">
              <Calendar size={19} color="#7c3aed" />
            </div>
          </div>
          <div className="kpi-grad-val">{monthlySubscribers} <span className="kpi-grad-unit">plans</span></div>
          <div className="kpi-grad-bottom">
            <div className="kpi-grad-trend">▲ Auto-renewing cycles</div>
            <svg viewBox="0 0 160 35" preserveAspectRatio="none" className="kpi-grad-wave-svg">
              <path d="M 0 25 Q 20 10 40 22 T 80 14 T 120 24 T 160 8" fill="none" stroke="#7c3aed" strokeWidth="2.2" strokeOpacity="0.6" />
              <path d="M 0 25 Q 20 10 40 22 T 80 14 T 120 24 T 160 8 L 160 35 L 0 35 Z" fill="rgba(124, 58, 237, 0.08)" />
            </svg>
          </div>
        </div>

        <div
          className="kpi-gradient-wave-card"
          style={{
            '--card-grad': 'linear-gradient(145deg, #f0fdf4 0%, #dcfce7 100%)',
            '--card-border': '#bbf7d0',
            '--card-title-color': '#15803d'
          }}
        >
          <div className="kpi-grad-top">
            <div className="kpi-grad-title">Personal PV Accumulated</div>
            <div className="kpi-grad-icon-wrap">
              <Zap size={19} color="#16a34a" />
            </div>
          </div>
          <div className="kpi-grad-val">{totalPvAccumulated > 0 ? `${(totalPvAccumulated / 1000000).toFixed(1)}M PV` : '0 PV'}</div>
          <div className="kpi-grad-bottom">
            <div className="kpi-grad-trend">▲ 1.0x Base PV credited</div>
            <svg viewBox="0 0 160 35" preserveAspectRatio="none" className="kpi-grad-wave-svg">
              <path d="M 0 25 Q 20 10 40 22 T 80 14 T 120 24 T 160 8" fill="none" stroke="#16a34a" strokeWidth="2.2" strokeOpacity="0.6" />
              <path d="M 0 25 Q 20 10 40 22 T 80 14 T 120 24 T 160 8 L 160 35 L 0 35 Z" fill="rgba(22, 163, 74, 0.08)" />
            </svg>
          </div>
        </div>
      </div>

      {/* 3. Membership Configuration & Billing Plans Card */}
      <div className="membership-section-block">
        <div className="section-block-header">
          <div>
            <h3 className="section-block-title">Membership Architecture & Billing Plans</h3>
            <p className="section-block-subtitle">
              Configure the single-class membership pricing for Monthly and Annual payment cycles.
            </p>
          </div>
          <span className="single-tier-pill">Single Membership Class</span>
        </div>

        <form onSubmit={handleSaveSettings} className="membership-plans-form">
          <div className="plans-dual-grid">
            {/* Monthly Plan Card */}
            <div className="plan-setting-card">
              <div className="plan-recommended-tag standard">STANDARD ACCESS</div>
              <div className="plan-card-header">
                <div className="plan-icon-wrap monthly">
                  <Clock size={20} />
                </div>
                <div>
                  <h4 className="plan-title">Monthly Membership</h4>
                  <span className="plan-badge">Recurring 30-Day Access</span>
                </div>
              </div>

              <div className="plan-card-body">
                <div className="plan-input-group">
                  <label htmlFor="plan-monthly-fee">Monthly Subscription Fee (₹)</label>
                  <div className="currency-input-wrap">
                    <span className="currency-symbol">₹</span>
                    <input
                      id="plan-monthly-fee"
                      type="number"
                      min="1"
                      value={settings.monthlyFee}
                      onChange={(e) => setSettings({ ...settings, monthlyFee: Number(e.target.value) })}
                      className="plan-number-input"
                      required
                    />
                    <span className="fee-period">/ month</span>
                  </div>
                </div>

                <div className="plan-perks-box">
                  <div className="perk-bullet">
                    <CheckCircle2 size={14} color="#16a34a" />
                    <span>Instant access to <strong>Wholesale DP Prices</strong></span>
                  </div>
                  <div className="perk-bullet">
                    <CheckCircle2 size={14} color="#16a34a" />
                    <span>Personal PV Point Value credited on every order</span>
                  </div>
                  <div className="perk-bullet">
                    <CheckCircle2 size={14} color="#16a34a" />
                    <span>Billed monthly with flexible cancellation anytime</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Annual Plan Card */}
            <div className="plan-setting-card recommended">
              <div className="plan-recommended-tag">BEST VALUE FOR MEMBERS</div>
              <div className="plan-card-header">
                <div className="plan-icon-wrap annual">
                  <Crown size={20} />
                </div>
                <div>
                  <h4 className="plan-title">Annual Membership</h4>
                  <span className="plan-badge gold">Full 365-Day Access</span>
                </div>
              </div>

              <div className="plan-card-body">
                <div className="plan-input-group">
                  <label htmlFor="plan-annual-fee">Annual Subscription Fee (₹)</label>
                  <div className="currency-input-wrap">
                    <span className="currency-symbol">₹</span>
                    <input
                      id="plan-annual-fee"
                      type="number"
                      min="1"
                      value={settings.annualFee}
                      onChange={(e) => setSettings({ ...settings, annualFee: Number(e.target.value) })}
                      className="plan-number-input"
                      required
                    />
                    <span className="fee-period">/ year</span>
                  </div>
                </div>

                <div className="plan-perks-box">
                  <div className="perk-bullet">
                    <CheckCircle2 size={14} color="#16a34a" />
                    <span>Instant access to <strong>Wholesale DP Prices</strong></span>
                  </div>
                  <div className="perk-bullet">
                    <CheckCircle2 size={14} color="#16a34a" />
                    <span>Full 12 months uninterrupted PV accumulation</span>
                  </div>
                  <div className="perk-bullet">
                    <CheckCircle2 size={14} color="#16a34a" />
                    <span>Save over 30% compared to monthly plan billing</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Pricing Rule Description Box */}
          <div className="pricing-rules-summary-box">
            <div className="rule-item">
              <ShieldCheck size={18} color="#08267E" />
              <div>
                <strong className="rule-item-title">Wholesale DP Price Behavior:</strong>
                <p>When a signed-in customer has an active membership, the store dynamically replaces MRP with the <strong>Wholesale DP Price</strong> and displays their earnable <strong>PV points.</strong></p>
              </div>
            </div>
            <div className="rule-item">
              <Users size={18} color="#64748b" />
              <div>
                <strong className="rule-item-title">Non-Member / Guest Behavior:</strong>
                <p>Visitors who are NOT signed in, or customers without active membership, will ONLY view the <strong>MRP price and regular offer price.</strong> They cannot access DP prices or PV values.</p>
              </div>
            </div>
          </div>

          <div className="form-submit-row">
            <button type="submit" className="membership-btn-primary">
              <Save size={15} />
              <span>Save Membership Configuration</span>
            </button>
          </div>
        </form>
      </div>

      {/* 4. Customer Member Directory Table */}
      <div className="membership-section-block">
        <div className="section-block-header">
          <div>
            <h3 className="section-block-title">Enrolled Members Directory</h3>
            <p className="section-block-subtitle">
              Manage enrolled Atomy Distributor members, monitor active billing cycles, and review accumulated PV.
            </p>
          </div>
          <span className="members-count-indicator">{filteredMembers.length} Members Listed</span>
        </div>

        {/* Filter and Search Bar */}
        <div className="membership-table-toolbar">
          <div className="toolbar-search-wrap">
            <Search size={16} className="search-icon" />
            <input
              type="text"
              placeholder="Search member by Name, Email, or Member Code..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="toolbar-search-input"
            />
          </div>

          <div className="toolbar-filter-tabs">
            {[
              { id: 'ALL', label: 'All Members' },
              { id: 'ANNUAL', label: 'Annual Plan' },
              { id: 'MONTHLY', label: 'Monthly Plan' },
              { id: 'ACTIVE', label: 'Active Only' },
              { id: 'INACTIVE', label: 'Inactive' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`filter-tab-pill ${planFilter === tab.id ? 'active' : ''}`}
                onClick={() => setPlanFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Members Table */}
        <div className="members-table-wrap">
          <table className="members-table" style={{ width: '100%', tableLayout: 'fixed' }}>
            <thead>
              <tr>
                <th style={{ width: '28%', padding: '12px 14px' }}>Member Details</th>
                <th style={{ width: '13%', padding: '12px 10px' }}>Billing Plan</th>
                <th style={{ width: '15%', padding: '12px 10px' }}>Payment & Fee</th>
                <th style={{ width: '12%', padding: '12px 10px' }}>Cycle Start</th>
                <th style={{ width: '12%', padding: '12px 10px' }}>Renewal / Expiry</th>
                <th style={{ width: '10%', textAlign: 'center', padding: '12px 10px' }}>Status</th>
                <th style={{ width: '10%', textAlign: 'center', padding: '12px 10px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredMembers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="table-empty-row" style={{ padding: '32px 14px' }}>
                    No members found matching your search or filter.
                  </td>
                </tr>
              ) : (
                filteredMembers.map((member) => {
                  const displayName = member.customerName || member.name || 'Member';
                  const displayEmail = member.customerEmail || member.email || '';
                  const displayPhone = member.customerPhone || member.phone || '';
                  const amount = Number(member.amountPaid || (member.plan === 'ANNUAL' ? 2499 : 299));
                  const payMethod = member.paymentMethod || 'ONLINE';
                  const payId = member.paymentId || 'PAID';
                  const expired = isMemberExpired(member);
                  const active = isMemberActive(member);

                  return (
                    <tr key={member.id}>
                      <td style={{ padding: '12px 14px' }}>
                        <div className="member-name-cell">
                          <div className="member-avatar-circle">
                            {displayName.charAt(0)}
                          </div>
                          <div style={{ minWidth: 0, overflow: 'hidden' }}>
                            <div className="member-name" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {displayName}
                            </div>
                            <div className="member-meta" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              <span>{member.id}</span> • <span>{displayEmail}</span>
                              {displayPhone && <span> • {displayPhone}</span>}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '12px 10px' }}>
                        <span className={`plan-pill ${String(member.plan || 'MONTHLY').toLowerCase()}`}>
                          {String(member.plan || '').toUpperCase() === 'ANNUAL' ? 'Annual Plan' : 'Monthly Plan'}
                        </span>
                      </td>
                      <td style={{ padding: '12px 10px' }}>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>
                          ₹ {amount.toLocaleString('en-IN')}
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b', display: 'flex', gap: '4px', alignItems: 'center', marginTop: '2px', whiteSpace: 'nowrap' }}>
                          <CreditCard size={11} />
                          <span>{payMethod}</span>
                          <span style={{ color: '#94a3b8' }}>•</span>
                          <span style={{ fontFamily: 'monospace', fontSize: '10.5px' }}>{payId.slice(0, 14)}...</span>
                        </div>
                      </td>
                      <td style={{ padding: '12px 10px' }}>
                        <div className="member-date" style={{ whiteSpace: 'nowrap' }}>
                          {formatDateDisplay(member.startDate || member.joinedAt || member.enrolledAt || member.createdAt)}
                        </div>
                      </td>
                      <td style={{ padding: '12px 10px' }}>
                        <div className="member-date" style={{ whiteSpace: 'nowrap', color: expired ? '#dc2626' : '#15803d', fontWeight: expired ? 700 : 500 }}>
                          {formatDateDisplay(member.expiryDate)}
                        </div>
                      </td>
                      <td style={{ textAlign: 'center', padding: '12px 10px' }}>
                        {active ? (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '3px 10px',
                            borderRadius: '9999px',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            background: '#dcfce7',
                            color: '#15803d',
                            border: '1px solid #bbf7d0',
                            whiteSpace: 'nowrap'
                          }}>
                            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#16a34a' }} />
                            Active
                          </span>
                        ) : expired ? (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            padding: '3px 10px',
                            borderRadius: '9999px',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            background: '#fee2e2',
                            color: '#dc2626',
                            border: '1px solid #fecdd3',
                            whiteSpace: 'nowrap'
                          }}>
                            Expired
                          </span>
                        ) : (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            padding: '3px 10px',
                            borderRadius: '9999px',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            background: '#f1f5f9',
                            color: '#64748b',
                            border: '1px solid #cbd5e1',
                            whiteSpace: 'nowrap'
                          }}>
                            Suspended
                          </span>
                        )}
                      </td>
                      <td style={{ textAlign: 'center', padding: '12px 10px' }}>
                        {active ? (
                          <button
                            type="button"
                            onClick={() => handleToggleMemberStatus(member.id, member.status)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '5px 12px',
                              borderRadius: '6px',
                              border: '1px solid #fed7aa',
                              background: '#fff7ed',
                              color: '#c2410c',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              whiteSpace: 'nowrap'
                            }}
                            title="Temporarily suspend this customer's membership"
                          >
                            <UserX size={12} />
                            <span>Suspend</span>
                          </button>
                        ) : expired ? (
                          <button
                            type="button"
                            onClick={() => handleToggleMemberStatus(member.id, member.status, true)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '5px 12px',
                              borderRadius: '6px',
                              border: '1px solid #86efac',
                              background: '#f0fdf4',
                              color: '#15803d',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              whiteSpace: 'nowrap'
                            }}
                            title="Renew & extend this expired membership by 1 billing cycle"
                          >
                            <RotateCw size={12} />
                            <span>Renew Plan</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleMemberStatus(member.id, member.status)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '5px 12px',
                              borderRadius: '6px',
                              border: '1px solid #C7D2FE',
                              background: '#EEF2FF',
                              color: '#08267E',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              whiteSpace: 'nowrap'
                            }}
                            title="Restore active membership privileges"
                          >
                            <UserCheck size={12} />
                            <span>Activate</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Enroll Customer Modal */}
      {isEnrollModalOpen && (
        <div className="modal-backdrop-overlay" onClick={() => setIsEnrollModalOpen(false)}>
          <div className="enroll-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="enroll-modal-header">
              <div className="enroll-header-left">
                <Crown size={20} color="#08267E" />
                <h3>Enroll Customer into Atomy Membership</h3>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setIsEnrollModalOpen(false)}
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleEnrollMemberSubmit} className="enroll-modal-form">
              <div className="enroll-field-group">
                <label>Customer Full Name</label>
                <input
                  type="text"
                  placeholder="e.g. Ramesh Kumar"
                  value={newMemberForm.name}
                  onChange={(e) => setNewMemberForm({ ...newMemberForm, name: e.target.value })}
                  className="enroll-input"
                  required
                />
              </div>

              <div className="enroll-field-group">
                <label>Customer Email Address</label>
                <input
                  type="email"
                  placeholder="e.g. ramesh.kumar@example.com"
                  value={newMemberForm.email}
                  onChange={(e) => setNewMemberForm({ ...newMemberForm, email: e.target.value })}
                  className="enroll-input"
                  required
                />
              </div>

              <div className="enroll-field-group">
                <label>Phone Number (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. +91 98765 43210"
                  value={newMemberForm.phone}
                  onChange={(e) => setNewMemberForm({ ...newMemberForm, phone: e.target.value })}
                  className="enroll-input"
                />
              </div>

              <div className="enroll-field-group">
                <label>Select Membership Billing Plan</label>
                <div className="plan-selector-grid">
                  <label className={`plan-choice-card ${newMemberForm.plan === 'MONTHLY' ? 'selected' : ''}`}>
                    <input
                      type="radio"
                      name="enroll-plan"
                      value="MONTHLY"
                      checked={newMemberForm.plan === 'MONTHLY'}
                      onChange={() => setNewMemberForm({ ...newMemberForm, plan: 'MONTHLY' })}
                    />
                    <div className="choice-title">Monthly Plan</div>
                    <div className="choice-price">₹ {settings.monthlyFee} / month</div>
                    <div className="choice-sub">30 days validity</div>
                  </label>

                  <label className={`plan-choice-card ${newMemberForm.plan === 'ANNUAL' ? 'selected' : ''}`}>
                    <input
                      type="radio"
                      name="enroll-plan"
                      value="ANNUAL"
                      checked={newMemberForm.plan === 'ANNUAL'}
                      onChange={() => setNewMemberForm({ ...newMemberForm, plan: 'ANNUAL' })}
                    />
                    <div className="choice-title">Annual Plan</div>
                    <div className="choice-price">₹ {settings.annualFee} / year</div>
                    <div className="choice-sub">365 days (Best Value)</div>
                  </label>
                </div>
              </div>

              <div className="enroll-modal-footer">
                <button
                  type="button"
                  className="membership-btn-secondary"
                  onClick={() => setIsEnrollModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="membership-btn-primary">
                  <Check size={16} />
                  <span>Activate & Enroll Member</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
