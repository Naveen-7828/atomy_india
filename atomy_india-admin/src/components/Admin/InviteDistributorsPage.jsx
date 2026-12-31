import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  UserPlus,
  MapPin,
  Building2,
  Mail,
  Phone,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  Copy,
  Send,
  Plus,
  X,
  Layers,
  ShieldCheck,
  RefreshCw,
  ExternalLink,
  ChevronRight,
  ChevronDown,
  Sparkles,
  Filter,
  Check,
  Trash2
} from 'lucide-react';
import {
  fetchDistributorList,
  createDistributor,
  fetchPincodes,
  assignPincode,
  resendDistributorInvite,
  deleteDistributor,
  clearAllDistributors,
  updateDistributorApprovalStatus,
  updateHubLeaveStatus,
  fetchReferralApplications,
  verifyReferralApplication
} from '../../services/distributorService';
import { normalizeIndianMobile, isValidIndianMobile } from '../../utils/phoneUtils';
import './FinanceSettlementPage.css';
import './InviteDistributorsPage.css';

export default function InviteDistributorsPage({ showToast, onPendingCountChange }) {
  const [distributors, setDistributors] = useState([]);
  const [referralApplications, setReferralApplications] = useState([]);
  const [isVerifyModalOpen, setIsVerifyModalOpen] = useState(false);
  const [verifyingAppId, setVerifyingAppId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [copiedInviteId, setCopiedInviteId] = useState(null);
  const [sendingInviteId, setSendingInviteId] = useState(null);

  // Real-time PIN checker state
  const [pinCheckInput, setPinCheckInput] = useState('');
  const [pinCheckResult, setPinCheckResult] = useState(null);
  const [hubSearchQuery, setHubSearchQuery] = useState('');
  const [isHubDropdownOpen, setIsHubDropdownOpen] = useState(false);
  const hubDropdownRef = useRef(null);

  // Custom Filter Dropdowns State
  const [isStateDropdownOpen, setIsStateDropdownOpen] = useState(false);
  const stateDropdownRef = useRef(null);
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);
  const statusDropdownRef = useRef(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (hubDropdownRef.current && !hubDropdownRef.current.contains(event.target)) {
        setIsHubDropdownOpen(false);
      }
      if (stateDropdownRef.current && !stateDropdownRef.current.contains(event.target)) {
        setIsStateDropdownOpen(false);
      }
      if (statusDropdownRef.current && !statusDropdownRef.current.contains(event.target)) {
        setIsStatusDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  // Invite Form State (1 Sub-Admin = strictly 1 PIN code)
  const [inviteForm, setInviteForm] = useState({
    businessName: '',
    contactPerson: '',
    email: '',
    phone: '',
    primaryPincode: '',
    city: '',
    state: 'Delhi',
    hubAddress: '',
    commissionRate: 7.5,
    territoryFee: 25000,
    password: 'Admin@123',
    sendEmailInvite: true
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch real distributor list from live database
  const loadDistributors = async () => {
    setIsLoading(true);
    try {
      // Clear legacy localStorage cache of demo invites
      try {
        localStorage.removeItem('atomy_invited_distributors');
      } catch { }

      const data = await fetchDistributorList().catch(() => null);
      if (Array.isArray(data) && data.length > 0) {
        const normalized = data.map(d => ({
          ...d,
          id: d.distributorId || d.id,
          assignedPincodes: d.assignedPincode || d.assignedPincodes || [d.primaryPincode],
          status: d.status || 'ACTIVE'
        }));
        setDistributors(normalized);
      }
      const apps = await fetchReferralApplications('ALL').catch(() => []);
      if (Array.isArray(apps)) {
        setReferralApplications(apps);
      }
      if (!Array.isArray(data) || data.length === 0) {
        setDistributors([
          {
            distributorId: 'DIST-635002',
            businessName: 'Selva Regional Logistics Hub',
            contactPerson: 'Selva',
            email: 'selva@atomy.com',
            phone: '+91 98765 43210',
            primaryPincode: '635002',
            assignedPincodes: ['635002'],
            city: 'Krishnagiri',
            state: 'Tamil Nadu',
            hubAddress: 'Krishnagiri Regional Logistics Centre, Tamil Nadu - 635002',
            commissionRate: 7.5,
            territoryFee: 25000,
            status: 'ACTIVE',
            onboardedAt: '2026-11-01'
          }
        ]);
      }
    } catch (err) {
      console.warn('Notice: loading fallback active distributor:', err.message);
      setDistributors([
        {
          distributorId: 'DIST-635002',
          businessName: 'Selva Regional Logistics Hub',
          contactPerson: 'Selva',
          email: 'selva@atomy.com',
          phone: '+91 98765 43210',
          primaryPincode: '635002',
          assignedPincodes: ['635002'],
          city: 'Krishnagiri',
          state: 'Tamil Nadu',
          hubAddress: 'Krishnagiri Regional Logistics Centre, Tamil Nadu - 635002',
          commissionRate: 7.5,
          territoryFee: 25000,
          status: 'ACTIVE',
          onboardedAt: '2026-11-01'
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDistributors();
  }, []);

  // Real-time PIN Code Availability Check
  const handleCheckPincode = (val) => {
    const cleaned = val.replace(/\D/g, '').slice(0, 6);
    setPinCheckInput(cleaned);

    if (cleaned.length === 6) {
      const assignedDist = distributors.find(d =>
        d.primaryPincode === cleaned || (d.assignedPincodes && d.assignedPincodes.includes(cleaned))
      );

      if (assignedDist) {
        setPinCheckResult({
          status: 'ASSIGNED',
          pincode: cleaned,
          distributor: assignedDist
        });
      } else {
        setPinCheckResult({
          status: 'VACANT',
          pincode: cleaned
        });
      }
    } else {
      setPinCheckResult(null);
    }
  };

  // Open invite modal with prefilled PIN
  const handleInviteForPincode = (pin) => {
    setInviteForm(prev => ({
      ...prev,
      primaryPincode: pin,
      isSubDistributor: false,
      parentHubId: null,
      parentHubName: null
    }));
    setIsInviteModalOpen(true);
  };

  // Handle Send Invitation & Onboard
  const handleSubmitInvite = async (e) => {
    e.preventDefault();
    if (inviteForm.isSubDistributor) {
      if (!inviteForm.parentHubId) {
        if (showToast) showToast('Please choose a Primary Hub to co-manage.', 'error');
        return;
      }
      if (!inviteForm.email || !inviteForm.contactPerson) {
        if (showToast) showToast('Please enter the Co-Manager name and email address.', 'error');
        return;
      }
    } else {
      if (!inviteForm.email || !inviteForm.primaryPincode || !inviteForm.businessName) {
        if (showToast) showToast('Please complete all required fields.', 'error');
        return;
      }
    }

    const cleanPhone = normalizeIndianMobile(inviteForm.phone);
    if (!isValidIndianMobile(cleanPhone)) {
      if (cleanPhone.length > 0 && !/^[6-9]/.test(cleanPhone)) {
        if (showToast) showToast('Contact Mobile Number must start with 6, 7, 8, or 9.', 'error');
      } else {
        if (showToast) showToast('Please enter a valid 10-digit Indian mobile number.', 'error');
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const bizName = inviteForm.isSubDistributor
        ? (inviteForm.businessName || `${inviteForm.parentHubName} (Co-Manager)`)
        : inviteForm.businessName;

      const payload = {
        businessName: bizName,
        contactPerson: inviteForm.contactPerson || 'Hub Co-Manager',
        email: inviteForm.email.toLowerCase().trim(),
        phone: cleanPhone,
        primaryPincode: inviteForm.primaryPincode,
        city: inviteForm.city || 'Hub City',
        state: inviteForm.state,
        hubAddress: inviteForm.hubAddress || `${inviteForm.city || 'Hub'} Regional Logistics Centre`,
        commissionRate: parseFloat(inviteForm.commissionRate) || 7.5,
        territoryFee: parseInt(inviteForm.territoryFee, 10) || 0,
        password: inviteForm.password || 'Admin@123',
        sendEmail: inviteForm.sendEmailInvite !== false,
        isSubDistributor: Boolean(inviteForm.isSubDistributor),
        parentHubId: inviteForm.parentHubId || null,
        parentHubName: inviteForm.parentHubName || null
      };

      // Create distributor on server & trigger Brevo invitation email
      const savedDist = await createDistributor(payload);

      if (showToast) {
        showToast(`Invitation email & portal access link sent to ${payload.email} for ${payload.businessName} [${payload.primaryPincode}]!`, 'success');
      }

      // Reset form & close modal
      setIsInviteModalOpen(false);
      setInviteForm({
        businessName: '',
        contactPerson: '',
        email: '',
        phone: '',
        primaryPincode: '',
        city: '',
        state: 'Delhi',
        hubAddress: '',
        commissionRate: 7.5,
        territoryFee: 25000,
        password: 'Admin@123',
        sendEmailInvite: true
      });
      setPinCheckResult(null);
      setPinCheckInput('');
      setHubSearchQuery('');

      // Reload live list
      await loadDistributors();
    } catch (err) {
      if (showToast) showToast('Failed to onboard distributor: ' + err.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Copy Onboarding Link
  const handleCopyInviteLink = (dist) => {
    const distId = dist.distributorId || dist.id;
    const inviteLink = `${window.location.origin}/admin?invite=${encodeURIComponent(distId)}&email=${encodeURIComponent(dist.email)}&pin=${encodeURIComponent(dist.primaryPincode)}`;
    navigator.clipboard.writeText(inviteLink);
    setCopiedInviteId(distId);
    if (showToast) showToast(`Onboarding invite link copied to clipboard!`, 'info');
    setTimeout(() => setCopiedInviteId(null), 3000);
  };

  // Resend Invite Email via Brevo
  const handleResendInvite = async (dist) => {
    const distId = dist.distributorId || dist.id;
    setSendingInviteId(distId);
    try {
      await resendDistributorInvite(distId);
      if (showToast) {
        showToast(`Invitation email with portal access link dispatched to ${dist.email}!`, 'success');
      }
    } catch (err) {
      if (showToast) {
        showToast(`Failed to dispatch email: ${err.message}`, 'error');
      }
    } finally {
      setSendingInviteId(null);
    }
  };

  const handleSubstituteApproval = async (dist, nextStatus) => {
    const id = dist.distributorId || dist.id;
    try {
      await updateDistributorApprovalStatus(id, nextStatus);
      await loadInitialData();
      if (showToast) {
        showToast(
          nextStatus === 'APPROVED'
            ? `Approved ${dist.contactPerson || id}! Invitation credentials sent.`
            : `Declined ${dist.contactPerson || id}.`,
          nextStatus === 'APPROVED' ? 'success' : 'info'
        );
      }
    } catch (err) {
      if (showToast) showToast(err.message || 'Failed to update approval', 'error');
    }
  };

  // Toggle Status (ACTIVE / INVITED / PAUSED)
  const handleToggleStatus = (distId) => {
    setDistributors(prev => prev.map(d => {
      if ((d.distributorId || d.id) === distId) {
        const nextStatus = d.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
        return {
          ...d,
          status: nextStatus,
          onboardedAt: nextStatus === 'ACTIVE' ? (d.onboardedAt || new Date().toISOString().split('T')[0]) : d.onboardedAt
        };
      }
      return d;
    }));
    if (showToast) showToast(`Distributor status toggled!`, 'info');
  };

  // Super Admin 1-click Handoff between Primary and Temporary Substitute
  const handleToggleHandover = async (primaryDist, substituteDist) => {
    const isCurrentlyOnLeave = primaryDist.onLeave || primaryDist.status === 'ON_LEAVE';
    const nextOnLeave = !isCurrentlyOnLeave;
    try {
      await updateHubLeaveStatus(primaryDist.distributorId || primaryDist.id, {
        onLeave: nextOnLeave,
        delegatedToId: nextOnLeave && substituteDist ? (substituteDist.distributorId || substituteDist.id) : null,
        delegatedToName: nextOnLeave && substituteDist ? (substituteDist.contactPerson || substituteDist.businessName) : null
      });

      // Broadcast handover change immediately to all tabs
      try {
        const syncChannel = new BroadcastChannel('atomy_sync_channel');
        syncChannel.postMessage({
          type: 'HUB_HANDOVER_STATUS_CHANGED',
          onLeave: nextOnLeave,
          primaryName: primaryDist.contactPerson,
          hubId: primaryDist.distributorId || primaryDist.id
        });
      } catch (e) { }
      if (showToast) {
        showToast(
          nextOnLeave
            ? `Hub handed over to Temporary Substitute (${substituteDist ? substituteDist.contactPerson : 'Backup'})! Substitute is now ACTIVE.`
            : `Hub returned to Primary Manager (${primaryDist.contactPerson})! Substitute is back on STANDBY.`,
          'success'
        );
      }
      await loadDistributors();
    } catch (err) {
      if (showToast) showToast(`Failed to toggle handoff: ${err.message}`, 'error');
    }
  };

  // Delete Individual Distributor
  const handleDeleteDistributor = async (distId, name) => {
    if (!window.confirm(`Are you sure you want to remove distributor "${name || distId}"? Their territory PIN codes will be freed and reset to VACANT.`)) {
      return;
    }
    try {
      await deleteDistributor(distId);
      if (showToast) showToast(`Distributor "${name || distId}" successfully deleted.`, 'success');
      await loadDistributors();
    } catch (err) {
      if (showToast) showToast(`Failed to delete distributor: ${err.message}`, 'error');
    }
  };

  // Clear All Distributors (Purge duplicates / reset)
  const handleClearAllDistributors = async () => {
    if (!window.confirm('Are you sure you want to remove ALL distributors? This will clear all duplicate records in MongoDB and reset territory assignments to vacant.')) {
      return;
    }
    try {
      await clearAllDistributors();
      if (showToast) showToast('All distributors cleared and database reset successfully.', 'success');
      await loadDistributors();
    } catch (err) {
      if (showToast) showToast(`Failed to clear distributors: ${err.message}`, 'error');
    }
  };

  // Filtered List
  const filteredDistributors = useMemo(() => {
    return distributors.filter(d => {
      const q = search.toLowerCase().trim();
      const matchSearch = !q || (
        (d.businessName && d.businessName.toLowerCase().includes(q)) ||
        (d.contactPerson && d.contactPerson.toLowerCase().includes(q)) ||
        (d.email && d.email.toLowerCase().includes(q)) ||
        (d.primaryPincode && d.primaryPincode.includes(q)) ||
        (d.assignedPincodes && d.assignedPincodes.some(p => p.includes(q))) ||
        (d.city && d.city.toLowerCase().includes(q))
      );

      const matchState = stateFilter === 'ALL' || d.state === stateFilter;
      const matchStatus = statusFilter === 'ALL' || d.status === statusFilter;

      return matchSearch && matchState && matchStatus;
    });
  }, [distributors, search, stateFilter, statusFilter]);

  // Primary Hubs for Co-Manager selection dropdown (exclude hubs that already have a substitute/Co-Manager)
  const primaryHubs = useMemo(() => {
    const subs = distributors.filter(d => d.distributorRole === 'SUB_DISTRIBUTOR');
    return distributors.filter(d => {
      if (d.distributorRole === 'SUB_DISTRIBUTOR') return false;
      const alreadyHasSub = subs.some(sub => {
        const subParentId = String(sub.parentHubId || '').trim();
        const subParentName = String(sub.parentHubName || '').trim().toLowerCase();
        return (
          (subParentId && (subParentId === String(d.distributorId || '') || subParentId === String(d.id || ''))) ||
          (subParentName && d.businessName && subParentName === String(d.businessName).trim().toLowerCase())
        );
      });
      return !alreadyHasSub;
    });
  }, [distributors]);

  // Dynamic search filter for hubs by name or PIN code
  const filteredPrimaryHubs = useMemo(() => {
    if (!hubSearchQuery.trim()) return primaryHubs;
    const q = hubSearchQuery.toLowerCase().trim();
    return primaryHubs.filter(h =>
      (h.businessName || '').toLowerCase().includes(q) ||
      (h.primaryPincode || '').includes(q) ||
      (h.city || '').toLowerCase().includes(q) ||
      (h.contactPerson || '').toLowerCase().includes(q)
    );
  }, [primaryHubs, hubSearchQuery]);

  // Select which Hub a Co-Manager will co-manage
  const handleSelectParentHub = (hubId) => {
    if (!hubId) {
      setInviteForm(prev => ({
        ...prev,
        parentHubId: '',
        parentHubName: '',
        businessName: '',
        primaryPincode: '',
        city: '',
        state: 'Delhi',
        hubAddress: '',
        commissionRate: 7.5,
        territoryFee: 0,
        contactPerson: '',
        email: '',
        phone: '',
        password: ''
      }));
      return;
    }
    const hub = distributors.find(d => (d.distributorId || d.id) === hubId);
    if (!hub) return;
    setInviteForm(prev => ({
      ...prev,
      parentHubId: hub.distributorId || hub.id,
      parentHubName: hub.businessName,
      businessName: `${hub.businessName} (Co-Manager)`,
      primaryPincode: hub.primaryPincode,
      city: hub.city,
      state: hub.state,
      hubAddress: hub.hubAddress || `${hub.city} Regional Logistics Centre`,
      commissionRate: hub.commissionRate || 7.5,
      territoryFee: 0,
      contactPerson: '',
      email: '',
      phone: '',
      password: '',
      isSubDistributor: true
    }));
  };

  // Instant search & auto-select by Name or PIN
  const handleHubSearchType = (val) => {
    setHubSearchQuery(val);
    const clean = val.trim().toLowerCase();
    if (!clean) return;

    // Check if directly matches a 6-digit PIN or full business name
    const match = primaryHubs.find(h =>
      h.primaryPincode === clean ||
      (h.businessName && h.businessName.toLowerCase() === clean) ||
      (h.contactPerson && h.contactPerson.toLowerCase() === clean)
    );
    if (match) {
      handleSelectParentHub(match.distributorId || match.id);
    }
  };

  // Open invite modal to onboard a Sub-Distributor / Co-Manager
  const handleInviteSubDistributor = (primaryDist = null) => {
    setHubSearchQuery('');
    setIsHubDropdownOpen(false);
    if (primaryDist && (primaryDist.distributorId || primaryDist.id)) {
      setInviteForm({
        businessName: primaryDist.businessName ? `${primaryDist.businessName} (Co-Manager)` : '',
        contactPerson: '',
        email: '',
        phone: '',
        primaryPincode: primaryDist.primaryPincode || '',
        city: primaryDist.city || '',
        state: primaryDist.state || 'Delhi',
        hubAddress: primaryDist.hubAddress || '',
        commissionRate: primaryDist.commissionRate || 7.5,
        territoryFee: 0,
        password: '',
        sendEmailInvite: true,
        isSubDistributor: true,
        parentHubId: primaryDist.distributorId || primaryDist.id,
        parentHubName: primaryDist.businessName || ''
      });
    } else {
      setInviteForm({
        businessName: '',
        contactPerson: '',
        email: '',
        phone: '',
        primaryPincode: '',
        city: '',
        state: 'Delhi',
        hubAddress: '',
        commissionRate: 7.5,
        territoryFee: 0,
        password: '',
        sendEmailInvite: true,
        isSubDistributor: true,
        parentHubId: '',
        parentHubName: ''
      });
    }
    setIsInviteModalOpen(true);
  };
  const metrics = useMemo(() => {
    const totalHubs = distributors.length;
    const activeHubs = distributors.filter(d => d.status === 'ACTIVE').length;
    const pendingInvites = distributors.filter(d => d.status === 'INVITED').length;
    const allCoveredPins = new Set();
    distributors.forEach(d => {
      if (d.assignedPincodes) d.assignedPincodes.forEach(p => allCoveredPins.add(p));
      else if (d.primaryPincode) allCoveredPins.add(d.primaryPincode);
    });
    return {
      totalHubs,
      activeHubs,
      pendingInvites,
      totalPinsCovered: allCoveredPins.size
    };
  }, [distributors]);

  const uniqueStates = useMemo(() => {
    const s = new Set(distributors.map(d => d.state).filter(Boolean));
    return ['ALL', ...Array.from(s)];
  }, [distributors]);

  const pendingVerifyCount = useMemo(
    () => referralApplications.filter((a) => a.status === 'PENDING').length,
    [referralApplications]
  );

  useEffect(() => {
    if (typeof onPendingCountChange === 'function') {
      onPendingCountChange(pendingVerifyCount);
    }
  }, [pendingVerifyCount, onPendingCountChange]);

  return (
    <div className="invite-distributors-page-wrap">
      {/* Page Header */}
      <div
        className="invite-page-header"
        style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '12px' }}
      >
        <div
          className="invite-header-content"
          style={{ flex: 'none', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}
        >
          <h1 className="invite-page-title">Invite & Onboard Regional Distributors</h1>

          <button
            type="button"
            className="btn-open-invite-modal"
            style={{
              background: '#7c3aed',
              borderColor: '#7c3aed',
              color: '#ffffff',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              marginLeft: 'auto',
              position: 'relative',
              overflow: 'visible',
            }}
            onClick={() => {
              setIsVerifyModalOpen(true);
              fetchReferralApplications('ALL')
                .then((apps) => {
                  if (Array.isArray(apps)) setReferralApplications(apps);
                })
                .catch(() => {});
            }}
          >
            <ShieldCheck size={15} />
            <span>Verify</span>
            {pendingVerifyCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: '-9px',
                  right: '-9px',
                  minWidth: '22px',
                  height: '22px',
                  padding: '0 6px',
                  borderRadius: '999px',
                  background: '#ef4444',
                  color: '#ffffff',
                  fontSize: '11.5px',
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '2px solid #ffffff',
                  boxShadow: '0 2px 8px rgba(239, 68, 68, 0.45)',
                  boxSizing: 'border-box',
                }}
              >
                {pendingVerifyCount}
              </span>
            )}
          </button>
        </div>

        <div className="invite-header-actions">
          <button
            type="button"
            className="btn-open-invite-modal"
            onClick={() => {
              setInviteForm({
                businessName: '',
                contactPerson: '',
                email: '',
                phone: '',
                primaryPincode: '',
                city: '',
                state: 'Delhi',
                hubAddress: '',
                commissionRate: 7.5,
                territoryFee: 25000,
                password: 'Admin@123',
                sendEmailInvite: true,
                isSubDistributor: false,
                parentHubId: null,
                parentHubName: null
              });
              setPinCheckResult(null);
              setPinCheckInput('');
              setIsInviteModalOpen(true);
            }}
          >
            <UserPlus size={15} />
            <span>Invite New Distributor</span>
          </button>

          <button
            type="button"
            className="btn-open-invite-modal"
            style={{ background: '#059669', borderColor: '#059669', color: '#ffffff', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            title="Onboard a Temporary Substitute / Standby Backup Distributor for an existing hub"
            onClick={() => handleInviteSubDistributor(null)}
          >
            <UserPlus size={15} />
            <span>Onboard Temporary Substitute (Backup)</span>
          </button>

          {distributors.length > 0 && (
            <button
              type="button"
              className="btn-clear-all-distributors"
              title="Delete all distributors and clear duplicate records"
              onClick={handleClearAllDistributors}
            >
              <Trash2 size={14} />
              <span>Clear All Distributors</span>
            </button>
          )}
        </div>
      </div>

      {/* Metrics Row */}
      <div className="invite-metrics-grid">
        <div className="finance-kpi-card kpi-card-blue">
          <div className="card-top-beam beam-blue" />
          <div className="card-watermark"><Building2 size={78} /></div>
          <div className="finance-kpi-header">
            <div>
              <span className="finance-kpi-title">TOTAL REGIONAL HUBS</span>
              <span className="kpi-micro-tag tag-blue">NETWORK</span>
            </div>
            <div className="finance-kpi-icon-circle blue-circle">
              <Building2 size={19} />
            </div>
          </div>
          <div className="finance-kpi-value">{metrics.totalHubs}</div>
          <div className="finance-kpi-sub">
            <span className="sub-stat-pill pill-blue">{metrics.activeHubs} Active</span>
            <span className="sub-text">{metrics.pendingInvites} Pending onboarding</span>
          </div>
        </div>

        <div className="finance-kpi-card kpi-card-emerald">
          <div className="card-top-beam beam-emerald" />
          <div className="card-watermark"><MapPin size={78} /></div>
          <div className="finance-kpi-header">
            <div>
              <span className="finance-kpi-title">COVERED PIN CODE AREAS</span>
              <span className="kpi-micro-tag tag-emerald">REACH</span>
            </div>
            <div className="finance-kpi-icon-circle emerald-circle">
              <MapPin size={19} />
            </div>
          </div>
          <div className="finance-kpi-value">{metrics.totalPinsCovered}</div>
          <div className="finance-kpi-sub">
            <span className="sub-stat-pill pill-emerald">PIN Coverage</span>
            <span className="sub-text">Dedicated logistics reach</span>
          </div>
        </div>

        <div className="finance-kpi-card kpi-card-amber">
          <div className="card-top-beam beam-amber" />
          <div className="card-watermark"><Clock size={78} /></div>
          <div className="finance-kpi-header">
            <div>
              <span className="finance-kpi-title">PENDING ONBOARDING</span>
              <span className="kpi-micro-tag tag-amber">INVITES</span>
            </div>
            <div className="finance-kpi-icon-circle amber-circle">
              <Clock size={19} />
            </div>
          </div>
          <div className="finance-kpi-value">{metrics.pendingInvites}</div>
          <div className="finance-kpi-sub">
            <span className="sub-stat-pill pill-amber">Awaiting</span>
            <span className="sub-text">Awaiting link activation</span>
          </div>
        </div>

        <div className="finance-kpi-card kpi-card-purple">
          <div className="card-top-beam beam-purple" />
          <div className="card-watermark"><Sparkles size={78} /></div>
          <div className="finance-kpi-header">
            <div>
              <span className="finance-kpi-title">PARTNER COMMISSION</span>
              <span className="kpi-micro-tag tag-purple">MARGIN MODEL</span>
            </div>
            <div className="finance-kpi-icon-circle purple-circle">
              <Sparkles size={19} />
            </div>
          </div>
          <div className="finance-kpi-value">7.5% - 8.0%</div>
          <div className="finance-kpi-sub">
            <span className="sub-stat-pill pill-purple">Per Order</span>
            <span className="sub-text">Auto-calculated per order</span>
          </div>
        </div>
      </div>

      {/* Interactive PIN Code Availability Checker Card */}
      <div className="pincode-checker-card">
        <div className="pincode-checker-info">
          <div className="checker-title-row">
            <MapPin size={20} className="checker-pin-icon" />
            <div>
              <h3 className="checker-heading">Check Territory PIN Code Availability</h3>
              <p className="checker-sub">
                Enter any 6-digit Indian PIN code to verify if that territory is vacant or already assigned before sending an onboarding invitation through email.
              </p>
            </div>
          </div>
        </div>

        <div className="pincode-checker-controls">
          <div className="pincode-input-wrap">
            <input
              type="text"
              placeholder="e.g. 110001, 560001, 600001..."
              maxLength={6}
              value={pinCheckInput}
              onChange={(e) => handleCheckPincode(e.target.value)}
              className="pincode-search-input"
            />
            {pinCheckInput && (
              <button
                type="button"
                className="btn-clear-pin"
                onClick={() => { setPinCheckInput(''); setPinCheckResult(null); }}
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Checker Result Preview */}
          {pinCheckResult && (
            <div className={`pin-result-badge ${pinCheckResult.status.toLowerCase()}`}>
              {pinCheckResult.status === 'VACANT' ? (
                <>
                  <CheckCircle2 size={16} />
                  <span>PIN {pinCheckResult.pincode} is <strong>VACANT & READY</strong> for onboarding!</span>
                  <button
                    type="button"
                    className="btn-invite-this-pin"
                    onClick={() => handleInviteForPincode(pinCheckResult.pincode)}
                  >
                    Onboard to {pinCheckResult.pincode}
                  </button>
                </>
              ) : (
                <>
                  <AlertCircle size={16} />
                  <span>
                    PIN {pinCheckResult.pincode} is <strong>ASSIGNED</strong> to {pinCheckResult.distributor?.businessName} ({pinCheckResult.distributor?.city})
                  </span>
                  <button
                    type="button"
                    className="btn-invite-this-pin"
                    style={{ background: '#059669', borderColor: '#059669', color: '#fff', marginLeft: 'auto' }}
                    onClick={() => handleInviteSubDistributor(pinCheckResult.distributor)}
                  >
                    + Onboard Hub Co-Manager (Model 1)
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Search & Filters Toolbar */}
      <div className="invite-toolbar">
        <div className="invite-search-box">
          <Search size={18} strokeWidth={2.4} className="search-icon" />
          <input
            type="text"
            placeholder="Search distributor name, contact, PIN, or city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="invite-filter-input"
          />
          {search && (
            <button
              type="button"
              className="clear-search-btn"
              onClick={() => setSearch('')}
              title="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="invite-filter-group">
          {/* State Custom Dropdown */}
          <div className="select-wrap custom-select-container" ref={stateDropdownRef}>
            <button
              type="button"
              className={`invite-select-trigger ${isStateDropdownOpen ? 'active' : ''}`}
              onClick={() => {
                setIsStateDropdownOpen(!isStateDropdownOpen);
                setIsStatusDropdownOpen(false);
              }}
              aria-expanded={isStateDropdownOpen}
              title="Filter by state"
            >
              <span className="filter-prefix">State:</span>
              <strong className="filter-selected-val">
                {stateFilter === 'ALL' ? 'All States' : stateFilter}
              </strong>
              <ChevronDown size={14} className={`dropdown-chevron ${isStateDropdownOpen ? 'rotate' : ''}`} />
            </button>

            {isStateDropdownOpen && (
              <div className="custom-dropdown-menu scrollable-menu">
                {uniqueStates.map(st => (
                  <button
                    key={st}
                    type="button"
                    className={`custom-dropdown-item ${stateFilter === st ? 'selected' : ''}`}
                    onClick={() => {
                      setStateFilter(st);
                      setIsStateDropdownOpen(false);
                    }}
                  >
                    <span>{st === 'ALL' ? 'All States' : st}</span>
                    {stateFilter === st && <Check size={14} color="#08267E" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Status Custom Dropdown */}
          <div className="select-wrap custom-select-container" ref={statusDropdownRef}>
            <button
              type="button"
              className={`invite-select-trigger ${isStatusDropdownOpen ? 'active' : ''}`}
              onClick={() => {
                setIsStatusDropdownOpen(!isStatusDropdownOpen);
                setIsStateDropdownOpen(false);
              }}
              aria-expanded={isStatusDropdownOpen}
              title="Filter by status"
            >
              <span className="filter-prefix">Status:</span>
              <strong className="filter-selected-val">
                {statusFilter === 'ALL' && 'All Statuses'}
                {statusFilter === 'ACTIVE' && 'Active Hubs'}
                {statusFilter === 'INVITED' && 'Pending Invitations'}
                {statusFilter === 'PAUSED' && 'Paused'}
              </strong>
              <ChevronDown size={14} className={`dropdown-chevron ${isStatusDropdownOpen ? 'rotate' : ''}`} />
            </button>

            {isStatusDropdownOpen && (
              <div className="custom-dropdown-menu">
                {[
                  { id: 'ALL', label: 'All Statuses' },
                  { id: 'ACTIVE', label: 'Active Hubs' },
                  { id: 'INVITED', label: 'Pending Invitations' },
                  { id: 'PAUSED', label: 'Paused' }
                ].map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`custom-dropdown-item ${statusFilter === opt.id ? 'selected' : ''}`}
                    onClick={() => {
                      setStatusFilter(opt.id);
                      setIsStatusDropdownOpen(false);
                    }}
                  >
                    <span>{opt.label}</span>
                    {statusFilter === opt.id && <Check size={14} color="#08267E" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Distributors & Invitations Table */}
      <div className="invite-table-container">
        <table className="invite-distributors-table">
          <thead>
            <tr>
              <th>Distributor Hub & ID</th>
              <th>Contact Representative</th>
              <th>Assigned Territory PIN</th>
              <th>Commission</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={6} className="invite-table-empty">
                  <RefreshCw size={36} className="animate-spin" style={{ color: '#08267E', margin: '0 auto 12px' }} />
                  <h4>Loading Regional Distributors...</h4>
                  <p>Fetching active distributor franchises from database.</p>
                </td>
              </tr>
            ) : filteredDistributors.length === 0 ? (
              <tr>
                <td colSpan={6} className="invite-table-empty">
                  <UserPlus size={40} className="empty-table-icon" />
                  <h4>No Regional Distributors Onboarded Yet</h4>
                  <p>Click <strong>+ Invite New Distributor</strong> above to onboard logistics partners and send invitation links through email.</p>
                </td>
              </tr>
            ) : (
              filteredDistributors.map((dist) => {
                const distId = dist.distributorId || dist.id;
                const isSendingThis = sendingInviteId === distId;
                const hasCoManager =
                  dist.distributorRole !== 'SUB_DISTRIBUTOR' &&
                  (distributors || []).some((sub) => {
                    if (sub.distributorRole !== 'SUB_DISTRIBUTOR') return false;
                    const subParentId = String(sub.parentHubId || '').trim();
                    const subParentName = String(sub.parentHubName || '').trim().toLowerCase();
                    return (
                      (subParentId &&
                        (subParentId === String(dist.distributorId || '') || subParentId === String(dist.id || ''))) ||
                      (subParentName &&
                        dist.businessName &&
                        subParentName === String(dist.businessName).trim().toLowerCase())
                    );
                  });
                return (
                  <tr key={distId} className="invite-table-row">
                    <td>
                      <div className="dist-business-cell">
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            flexWrap: 'wrap',
                          }}
                        >
                          <span className="dist-biz-name">{dist.businessName}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          {dist.distributorRole === 'SUB_DISTRIBUTOR' ? (
                            <span style={{ fontSize: '10.5px', background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>
                              Co-Manager (Shared Hub)
                            </span>
                          ) : (
                            <span style={{ fontSize: '10.5px', background: '#EEF2FF', color: '#08267E', border: '1px solid #C7D2FE', padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>
                              Primary Hub
                            </span>
                          )}
                          {dist.onLeave && (
                            <span style={{ fontSize: '10.5px', background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a', padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>
                              ðŸŒ´ On Leave
                            </span>
                          )}
                        </div>
                        <span className="dist-biz-id">{distId}</span>
                        {dist.parentHubId && (
                          <span style={{ fontSize: '11px', color: '#64748b' }}>
                            Linked Hub: <strong>{dist.parentHubId}</strong>
                          </span>
                        )}
                        {dist.hubAddress ? (
                          <span style={{ fontSize: '13px', color: '#475569', marginTop: '4px', display: 'flex', alignItems: 'flex-start', gap: '4px', lineHeight: 1.4 }}>
                            <MapPin size={13} color="#08267E" style={{ flexShrink: 0, marginTop: '3px' }} />
                            <span>{dist.hubAddress}</span>
                          </span>
                        ) : (
                          <span className="dist-biz-city">{dist.city}, {dist.state}</span>
                        )}
                      </div>
                    </td>

                    <td>
                      <div className="dist-contact-cell">
                        <span className="dist-contact-name">{dist.contactPerson}</span>
                        <span className="dist-contact-email">
                          <Mail size={12} /> {dist.email}
                        </span>
                        <span className="dist-contact-phone">
                          <Phone size={12} /> {dist.phone}
                        </span>
                      </div>
                    </td>

                    <td>
                      <span className="primary-pin-badge" style={{ fontWeight: 700, fontSize: '13.5px' }}>
                        <MapPin size={14} /> {dist.primaryPincode}
                      </span>
                    </td>

                    <td>
                      <div className="commission-cell">
                        <span className="comm-rate">{dist.commissionRate || 7.5}%</span>
                        <span className="comm-fee">₹ {(dist.territoryFee || 25000).toLocaleString('en-IN')} Fee</span>
                      </div>
                    </td>

                    <td>
                      {dist.distributorRole === 'SUB_DISTRIBUTOR' ? (
                        <span className={`invite-status-pill ${dist.status === 'ACTIVE' ? 'active' : 'paused'}`} style={{
                          background: dist.status === 'ACTIVE' ? '#ecfdf5' : (dist.status === 'REJECTED' ? '#fef2f2' : '#fffbeb'),
                          color: dist.status === 'ACTIVE' ? '#047857' : (dist.status === 'REJECTED' ? '#dc2626' : '#b45309'),
                          borderColor: dist.status === 'ACTIVE' ? '#a7f3d0' : (dist.status === 'REJECTED' ? '#fecaca' : '#fde68a')
                        }}>
                          {dist.status === 'ACTIVE' ? <Sparkles size={12} /> : <Clock size={12} />}
                          <span>
                            {dist.status === 'PENDING_APPROVAL'
                              ? 'PENDING APPROVAL'
                              : dist.status === 'REJECTED'
                                ? 'DECLINED'
                                : dist.status === 'ACTIVE'
                                  ? 'IN COMMAND'
                                  : 'STANDBY (LOCKED)'}
                          </span>
                        </span>
                      ) : (
                        <span className={`invite-status-pill ${(dist.status || 'ACTIVE').toLowerCase()}`}>
                          {dist.status === 'ACTIVE' && <CheckCircle2 size={12} />}
                          {dist.status === 'ON_LEAVE' && <Clock size={12} color="#b45309" />}
                          {dist.status === 'INVITED' && <Clock size={12} />}
                          {dist.status === 'PAUSED' && <AlertCircle size={12} />}
                          <span>{dist.status || 'ACTIVE'}</span>
                        </span>
                      )}
                    </td>

                    <td>
                      <div className="invite-row-actions">
                        {dist.distributorRole !== 'SUB_DISTRIBUTOR' && (() => {
                          const substitute = distributors.find(d => d.parentHubId === distId);
                          const isPrimaryOnLeave = dist.onLeave || dist.status === 'ON_LEAVE';

                          return (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              {substitute ? (
                                <button
                                  type="button"
                                  onClick={() => handleToggleHandover(dist, substitute)}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    padding: '5px 9px',
                                    background: isPrimaryOnLeave ? '#ecfdf5' : '#fffbeb',
                                    color: isPrimaryOnLeave ? '#047857' : '#b45309',
                                    border: isPrimaryOnLeave ? '1.5px solid #a7f3d0' : '1.5px solid #fde68a',
                                    borderRadius: '6px',
                                    fontWeight: 700,
                                    fontSize: '11px',
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap'
                                  }}
                                  title={isPrimaryOnLeave ? "Primary returns to active duty; Substitute returns to Standby" : "Activate Temporary Substitute and put Primary on leave"}
                                >
                                  {isPrimaryOnLeave ? (
                                    <>
                                      <CheckCircle2 size={12} />
                                      <span>Return to Primary</span>
                                    </>
                                  ) : (
                                    <>
                                      <Sparkles size={12} />
                                      <span>Handover to Backup</span>
                                    </>
                                  )}
                                </button>
                              ) : !hasCoManager ? (
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); handleInviteSubDistributor(dist); }}
                                  style={{
                                    fontSize: '11px',
                                    background: '#ecfdf5',
                                    color: '#047857',
                                    border: '1.5px solid #a7f3d0',
                                    padding: '5px 9px',
                                    borderRadius: '6px',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    whiteSpace: 'nowrap',
                                  }}
                                  title="Onboard a Co-Manager who shares this hub's inventory and dispatches"
                                >
                                  <UserPlus size={12} />
                                  <span>+ Add Co-Manager</span>
                                </button>
                              ) : null}
                            </div>
                          );
                        })()}
                        <button
                          type="button"
                          className="btn-action-icon copy"
                          title="Copy Onboarding Portal Link"
                          onClick={() => handleCopyInviteLink(dist)}
                        >
                          {copiedInviteId === distId ? <Check size={15} color="#16a34a" /> : <Copy size={15} />}
                        </button>

                        <button
                          type="button"
                          disabled={isSendingThis}
                          className="btn-action-icon send"
                          title="Send Invitation Link & Credentials via Email"
                          onClick={() => handleResendInvite(dist)}
                        >
                          {isSendingThis ? (
                            <RefreshCw size={15} className="animate-spin" />
                          ) : (
                            <Send size={15} />
                          )}
                        </button>

                        {dist.distributorRole === 'SUB_DISTRIBUTOR' && dist.status === 'PENDING_APPROVAL' && (
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <button
                              type="button"
                              className="btn-action-toggle activate"
                              onClick={() => handleSubstituteApproval(dist, 'APPROVED')}
                              title="Approve Substitute & Send Credentials"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              className="btn-action-toggle pause"
                              onClick={() => handleSubstituteApproval(dist, 'REJECTED')}
                              title="Decline Substitute Request"
                            >
                              Decline
                            </button>
                          </div>
                        )}

                        <button
                          type="button"
                          className={`btn-action-toggle ${dist.status === 'ACTIVE' ? 'pause' : 'activate'}`}
                          onClick={() => handleToggleStatus(distId)}
                        >
                          {dist.status === 'ACTIVE' ? 'Pause' : 'Activate'}
                        </button>

                        <button
                          type="button"
                          className="btn-action-icon delete"
                          style={{
                            color: '#dc2626',
                            background: '#fef2f2',
                            borderColor: '#fecaca'
                          }}
                          title="Delete this distributor and release PIN code territory"
                          onClick={() => handleDeleteDistributor(distId, dist.businessName)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL 1: Invite & Onboard New Distributor */}
      {isInviteModalOpen && (
        <div className="invite-modal-overlay" onClick={() => setIsInviteModalOpen(false)}>
          <div className="invite-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="invite-modal-header">
              <div className="modal-title-wrap">
                <div className="modal-icon-bubble">
                  <UserPlus size={22} color="#08267E" />
                </div>
                <div>
                  <h3 className="modal-title">
                    {inviteForm.isSubDistributor ? 'Onboard Temporary Substitute (Backup)' : 'Onboard New Regional Distributor'}
                  </h3>
                  <p className="modal-subtitle">
                    {inviteForm.isSubDistributor
                      ? 'Assign a standby backup distributor to take over this regional hub when the primary distributor is unavailable or on leave.'
                      : 'Generate access credentials and dispatch onboarding email with portal link.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn-close-modal"
                onClick={() => setIsInviteModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitInvite} className="invite-modal-form">
              {inviteForm.isSubDistributor ? (
                /* ==============================================================
                   CO-MANAGER ONBOARDING FLOW:
                   1. Choose Hub (Search by Name or PIN)
                   2. Hub details are inherited & locked
                   3. Only ask Co-Manager personal details
                   ============================================================== */
                <div>
                  {/* Step 1: Collapsed Unified Searchable Hub Dropdown */}
                  <div
                    ref={hubDropdownRef}
                    style={{
                      background: '#f8fafc',
                      padding: '16px',
                      borderRadius: '10px',
                      border: '1.5px solid #cbd5e1',
                      marginBottom: '16px',
                      position: 'relative'
                    }}
                  >
                    <label style={{ color: '#0f172a', fontWeight: 700, fontSize: '13.5px', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                      <Building2 size={16} color="#08267E" />
                      <span>Choose Hub *</span>
                    </label>

                    {/* Single Combined Input: Search Bar and Dropdown collided into one */}
                    <div
                      style={{
                        position: 'relative',
                        display: 'flex',
                        alignItems: 'center',
                        background: '#ffffff',
                        border: isHubDropdownOpen ? '1.5px solid #08267E' : '1.5px solid #94a3b8',
                        borderRadius: '6px',
                        boxShadow: isHubDropdownOpen ? '0 0 0 3px rgba(8, 38, 126, 0.15)' : 'none',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <Search size={16} style={{ position: 'absolute', left: '12px', color: '#64748b', pointerEvents: 'none' }} />

                      <input
                        type="text"
                        placeholder="Choose Hub (Search by Hub Name or PIN Code)..."
                        value={isHubDropdownOpen ? hubSearchQuery : (inviteForm.parentHubName ? `${inviteForm.parentHubName} — PIN: ${inviteForm.primaryPincode} (${inviteForm.city}, ${inviteForm.state})` : '')}
                        onChange={(e) => {
                          setHubSearchQuery(e.target.value);
                          if (!isHubDropdownOpen) setIsHubDropdownOpen(true);
                        }}
                        onFocus={() => {
                          setIsHubDropdownOpen(true);
                        }}
                        style={{
                          width: '100%',
                          padding: '10px 65px 10px 36px',
                          border: 'none',
                          borderRadius: '6px',
                          fontSize: '13.5px',
                          fontWeight: (!isHubDropdownOpen && inviteForm.parentHubName) ? 600 : 400,
                          color: (!isHubDropdownOpen && inviteForm.parentHubName) ? '#0f172a' : '#334155',
                          background: 'transparent',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />

                      {/* Right Action Icons (Clear button if chosen & Chevron toggle) */}
                      <div style={{ position: 'absolute', right: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {(inviteForm.parentHubId || hubSearchQuery) && (
                          <button
                            type="button"
                            title="Clear selection"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectParentHub('');
                              setHubSearchQuery('');
                              setIsHubDropdownOpen(false);
                            }}
                            style={{
                              background: '#e2e8f0',
                              border: 'none',
                              borderRadius: '50%',
                              width: '20px',
                              height: '20px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              color: '#475569'
                            }}
                          >
                            <X size={12} />
                          </button>
                        )}

                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsHubDropdownOpen(prev => !prev);
                          }}
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: '4px',
                            cursor: 'pointer',
                            color: '#64748b',
                            display: 'flex',
                            alignItems: 'center'
                          }}
                        >
                          <ChevronDown
                            size={18}
                            style={{
                              transform: isHubDropdownOpen ? 'rotate(180deg)' : 'none',
                              transition: 'transform 0.2s ease'
                            }}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Dropdown Menu List */}
                    {isHubDropdownOpen && (
                      <div
                        style={{
                          marginTop: '8px',
                          background: '#ffffff',
                          border: '1.5px solid #cbd5e1',
                          borderRadius: '8px',
                          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.06)',
                          maxHeight: '210px',
                          overflowY: 'auto'
                        }}
                      >
                        {filteredPrimaryHubs.length === 0 ? (
                          <div style={{ padding: '14px 16px', color: '#94a3b8', fontSize: '13px', textAlign: 'center' }}>
                            No regional hubs found matching "{hubSearchQuery}".
                          </div>
                        ) : (
                          filteredPrimaryHubs.map(hub => {
                            const isSelected = (hub.distributorId || hub.id) === inviteForm.parentHubId;
                            return (
                              <div
                                key={hub.distributorId || hub.id}
                                onClick={() => {
                                  handleSelectParentHub(hub.distributorId || hub.id);
                                  setHubSearchQuery('');
                                  setIsHubDropdownOpen(false);
                                }}
                                style={{
                                  padding: '10px 14px',
                                  borderBottom: '1px solid #f1f5f9',
                                  cursor: 'pointer',
                                  background: isSelected ? '#eff6ff' : 'transparent',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  transition: 'background 0.15s ease'
                                }}
                                onMouseEnter={(e) => {
                                  if (!isSelected) e.currentTarget.style.background = '#f8fafc';
                                }}
                                onMouseLeave={(e) => {
                                  if (!isSelected) e.currentTarget.style.background = 'transparent';
                                }}
                              >
                                <div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                                    <span style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a' }}>
                                      {hub.businessName}
                                    </span>
                                    <span style={{
                                      fontSize: '11px',
                                      fontWeight: 700,
                                      background: '#EEF2FF',
                                      color: '#08267E',
                                      padding: '1px 6px',
                                      borderRadius: '4px'
                                    }}>
                                      PIN: {hub.primaryPincode}
                                    </span>
                                  </div>
                                  <div style={{ fontSize: '12px', color: '#64748b' }}>
                                    {hub.city}, {hub.state} • Manager: {hub.contactPerson || 'N/A'}
                                  </div>
                                </div>

                                {isSelected && (
                                  <Check size={16} color="#08267E" />
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>

                  {/* Step 2: Once Hub is chosen, display locked Hub details and empty personal details form */}
                  {inviteForm.parentHubId ? (
                    <>
                      <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', padding: '14px 16px', borderRadius: '10px', marginBottom: '16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <ShieldCheck size={17} color="#059669" />
                            <strong style={{ fontSize: '14px', color: '#065f46' }}>{inviteForm.parentHubName}</strong>
                          </div>
                          <span style={{ fontSize: '12px', fontWeight: 700, background: '#d1fae5', color: '#047857', padding: '2px 8px', borderRadius: '6px' }}>
                            PIN: {inviteForm.primaryPincode}
                          </span>
                        </div>
                        <div style={{ fontSize: '12.5px', color: '#047857', lineHeight: 1.45 }}>
                          <strong>Warehouse Depot Address:</strong> {inviteForm.hubAddress || `${inviteForm.city}, ${inviteForm.state}`}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#059669', marginTop: '6px', fontWeight: 600 }}>
                          ✓ Standby Relief Model: Exactly ONE manager is active at any time. When Primary is active, the Temporary Substitute is locked in Standby. When Primary activates Leave/Handoff, the Substitute takes operational command.
                        </div>
                      </div>

                      {/* ONLY ASK THE PERSON DETAILS */}
                      <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '14px', marginBottom: '12px' }}>
                        <h4 style={{ margin: '0 0 12px', fontSize: '13px', fontWeight: 800, color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                          Temporary Substitute Personal Information
                        </h4>
                      </div>

                      <div className="modal-form-grid">
                        {/* Substitute Name */}
                        <div className="form-group full-width">
                          <label>Temporary Substitute Full Name *</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Arvind Mehta"
                            value={inviteForm.contactPerson}
                            onChange={(e) => setInviteForm({ ...inviteForm, contactPerson: e.target.value })}
                          />
                        </div>

                        {/* Login Email */}
                        <div className="form-group">
                          <label>Substitute Login Email (Invitation will be sent here) *</label>
                          <input
                            type="email"
                            required
                            placeholder="e.g. arvind.substitute@atomy.com"
                            value={inviteForm.email}
                            onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                          />
                        </div>

                        {/* Phone */}
                        <div className="form-group">
                          <label>Contact Mobile Number (10 Digits) *</label>
                          <input
                            type="tel"
                            required
                            maxLength={15}
                            placeholder="e.g. 9822012345"
                            value={inviteForm.phone}
                            onChange={(e) => {
                              setInviteForm({ ...inviteForm, phone: normalizeIndianMobile(e.target.value) });
                            }}
                          />
                        </div>

                        {/* Temporary Password */}
                        <div className="form-group full-width">
                          <label>Temporary Portal Password *</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Admin@123"
                            value={inviteForm.password}
                            onChange={(e) => setInviteForm({ ...inviteForm, password: e.target.value })}
                          />
                          <span className="field-hint">Sent securely in the invitation email for console access.</span>
                        </div>

                        {/* Send Email Checkbox */}
                        <div className="form-group full-width" style={{ marginTop: '4px' }}>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13.5px', fontWeight: 600, color: '#08267E' }}>
                            <input
                              type="checkbox"
                              checked={inviteForm.sendEmailInvite}
                              onChange={(e) => setInviteForm({ ...inviteForm, sendEmailInvite: e.target.checked })}
                              style={{ width: '16px', height: '16px', accentColor: '#08267E' }}
                            />
                            <span>Automatically send onboarding invitation email &amp; portal credentials</span>
                          </label>
                        </div>
                      </div>
                    </>
                  ) : null}
                </div>
              ) : (
                /* ==============================================================
                   BRAND-NEW PRIMARY DISTRIBUTOR ONBOARDING (ALL FIELDS)
                   ============================================================== */
                <div className="modal-form-grid">
                  {/* Hub & Business Name */}
                  <div className="form-group full-width">
                    <label>Business / Regional Hub Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Pune Central Logistics & Atomy Hub"
                      value={inviteForm.businessName}
                      onChange={(e) => setInviteForm({ ...inviteForm, businessName: e.target.value })}
                    />
                  </div>

                  {/* Contact Person */}
                  <div className="form-group">
                    <label>Contact Person / Hub Manager *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Arvind Mehta"
                      value={inviteForm.contactPerson}
                      onChange={(e) => setInviteForm({ ...inviteForm, contactPerson: e.target.value })}
                    />
                  </div>

                  {/* Email Address */}
                  <div className="form-group">
                    <label>Distributor Login Email (Invitation will be sent here) *</label>
                    <input
                      type="email"
                      required
                      placeholder="e.g. partner.logistics@atomy.com"
                      value={inviteForm.email}
                      onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                    />
                  </div>

                  {/* Phone */}
                  <div className="form-group">
                    <label>Contact Mobile Number (10 Digits) *</label>
                    <input
                      type="tel"
                      required
                      maxLength={15}
                      placeholder="e.g. 9822012345"
                      value={inviteForm.phone}
                      onChange={(e) => {
                        setInviteForm({ ...inviteForm, phone: normalizeIndianMobile(e.target.value) });
                      }}
                    />
                  </div>

                  {/* Primary PIN */}
                  <div className="form-group full-width">
                    <label>Assigned Territory PIN Code (6 Digits) *</label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      placeholder="e.g. 411001"
                      value={inviteForm.primaryPincode}
                      onChange={(e) => {
                        const d = e.target.value.replace(/\D/g, '').slice(0, 6);
                        setInviteForm({ ...inviteForm, primaryPincode: d });
                      }}
                    />
                    <span className="field-hint">This Sub-Admin will strictly manage stock and orders for this specific PIN code territory.</span>
                  </div>

                  {/* City & State */}
                  <div className="form-group">
                    <label>Territory City *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Pune"
                      value={inviteForm.city}
                      onChange={(e) => setInviteForm({ ...inviteForm, city: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label>State *</label>
                    <select
                      value={inviteForm.state}
                      onChange={(e) => setInviteForm({ ...inviteForm, state: e.target.value })}
                    >
                      <option value="Delhi">Delhi</option>
                      <option value="Maharashtra">Maharashtra</option>
                      <option value="Karnataka">Karnataka</option>
                      <option value="Tamil Nadu">Tamil Nadu</option>
                      <option value="Telangana">Telangana</option>
                      <option value="West Bengal">West Bengal</option>
                      <option value="Gujarat">Gujarat</option>
                      <option value="Haryana">Haryana</option>
                      <option value="Uttar Pradesh">Uttar Pradesh</option>
                      <option value="Rajasthan">Rajasthan</option>
                      <option value="Punjab">Punjab</option>
                      <option value="Kerala">Kerala</option>
                    </select>
                  </div>

                  {/* Physical Hub Pickup Address */}
                  <div className="form-group full-width">
                    <label>Physical Hub Address (Customer Store Pickup Location) *</label>
                    <textarea
                      required
                      rows={2}
                      placeholder="e.g. No. 42, NH-44 Rayakottai Road, Near Gandhi Statue, Krishnagiri - 635001"
                      value={inviteForm.hubAddress}
                      onChange={(e) => setInviteForm({ ...inviteForm, hubAddress: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1.5px solid #cbd5e1',
                        fontSize: '13px',
                        fontFamily: 'inherit',
                        resize: 'vertical',
                        boxSizing: 'border-box'
                      }}
                    />
                    <span className="field-hint">
                      This exact hub address, manager name &amp; contact number will be presented to customers when they select "Direct Hub Pickup" at checkout.
                    </span>
                  </div>

                  {/* Commercial Terms: Commission & Deposit */}
                  <div className="form-group">
                    <label>Commission Rate (%) *</label>
                    <input
                      type="number"
                      step="0.5"
                      min="3.0"
                      max="20.0"
                      value={inviteForm.commissionRate}
                      onChange={(e) => setInviteForm({ ...inviteForm, commissionRate: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label>Security Deposit / Territory Fee (₹) *</label>
                    <input
                      type="number"
                      step="1000"
                      value={inviteForm.territoryFee}
                      onChange={(e) => setInviteForm({ ...inviteForm, territoryFee: e.target.value })}
                    />
                  </div>

                  {/* Initial Temporary Password */}
                  <div className="form-group full-width">
                    <label>Initial Temporary Portal Password *</label>
                    <input
                      type="text"
                      required
                      value={inviteForm.password}
                      onChange={(e) => setInviteForm({ ...inviteForm, password: e.target.value })}
                    />
                    <span className="field-hint">Sent securely in the invitation email for login access to the Logistics Console.</span>
                  </div>

                  {/* Send Email Checkbox */}
                  <div className="form-group full-width" style={{ marginTop: '4px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13.5px', fontWeight: 600, color: '#08267E' }}>
                      <input
                        type="checkbox"
                        checked={inviteForm.sendEmailInvite}
                        onChange={(e) => setInviteForm({ ...inviteForm, sendEmailInvite: e.target.checked })}
                        style={{ width: '16px', height: '16px', accentColor: '#08267E' }}
                      />
                      <span>Automatically send onboarding invitation email &amp; login portal link</span>
                    </label>
                  </div>
                </div>
              )}

              {/* Submit Buttons */}
              <div className="invite-modal-footer">
                <button
                  type="button"
                  className="btn-modal-cancel"
                  onClick={() => setIsInviteModalOpen(false)}
                >
                  Cancel
                </button>
                {(!inviteForm.isSubDistributor || inviteForm.parentHubId) ? (
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="btn-modal-submit"
                  >
                    {isSubmitting
                      ? 'Sending Invitation...'
                      : inviteForm.isSubDistributor
                        ? 'Send Invitation & Onboard Substitute'
                        : 'Send Invitation & Onboard Hub'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="btn-modal-submit"
                    style={{ opacity: 0.5, cursor: 'not-allowed', background: '#94a3b8' }}
                  >
                    Select a Hub Above to Continue
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2 removed: 1 Sub-Admin strictly manages 1 PIN code */}

      {/* VERIFY REFERRAL APPLICATIONS MODAL */}
      {isVerifyModalOpen && createPortal(
        <div
          className="modal-backdrop-overlay"
          onClick={() => setIsVerifyModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.68)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            zIndex: 999999,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#ffffff',
              borderRadius: '18px',
              maxWidth: '760px',
              width: '95%',
              maxHeight: '86vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.28)',
              border: '1px solid #e2e8f0',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                padding: '16px 20px',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                background: '#f8fafc',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>Central Distributor Verification Queue</h3>
                <p style={{ margin: '3px 0 0', fontSize: '12.5px', color: '#64748b' }}>Verify referred distributor applications and send dashboard link &amp; credentials</p>
              </div>
              <button
                type="button"
                onClick={() => setIsVerifyModalOpen(false)}
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#475569',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: '16px 20px', maxHeight: '70vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {referralApplications.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '32px 16px', color: '#64748b' }}>
                  <ShieldCheck size={36} color="#94a3b8" style={{ marginBottom: '8px' }} />
                  <p style={{ margin: 0, fontWeight: 600 }}>No referral applications submitted yet.</p>
                </div>
              ) : (
                referralApplications.map((app) => {
                  const isPending = app.status === 'PENDING';
                  const isApproved = app.status === 'APPROVED';
                  return (
                    <div
                      key={app.applicationId || app.id}
                      style={{
                        border: '1px solid #e2e8f0',
                        borderRadius: '12px',
                        padding: '14px 16px',
                        background: isPending ? '#fffbeb' : '#f8fafc',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '14px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ flex: 1, minWidth: '240px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '15px', color: '#0f172a' }}>{app.businessName}</strong>
                          <span style={{ fontSize: '11px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: isPending ? '#fef3c7' : isApproved ? '#dcfce7' : '#fee2e2', color: isPending ? '#b45309' : isApproved ? '#15803d' : '#dc2626' }}>
                            {app.status}
                          </span>
                          <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: '#dbeafe', color: '#1e40af' }}>
                            PIN {app.primaryPincode}
                          </span>
                        </div>
                        <div style={{ fontSize: '13px', color: '#334155' }}>
                          {app.contactPerson} • {app.email} • {app.phone}
                        </div>
                        <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px' }}>
                          Referred by <strong>{app.sponsorName || app.sponsorDistributorId}</strong> ({app.treePosition} Branch)
                          {app.city ? ` • ${app.city}, ${app.state}` : ''}
                        </div>
                      </div>

                      {isPending && (
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button
                            type="button"
                            disabled={verifyingAppId === app.applicationId}
                            onClick={async () => {
                              setVerifyingAppId(app.applicationId);
                              try {
                                const res = await verifyReferralApplication(app.applicationId, { action: 'APPROVE' });
                                showToast && showToast(res.message || 'Approved & credentials sent!', 'success');
                                await loadDistributors();
                              } catch (err) {
                                showToast && showToast(err.message || 'Approval failed', 'error');
                              } finally {
                                setVerifyingAppId(null);
                              }
                            }}
                            style={{ padding: '8px 14px', borderRadius: '8px', border: 'none', background: '#16a34a', color: '#ffffff', fontWeight: 700, fontSize: '12.5px', cursor: 'pointer' }}
                          >
                            {verifyingAppId === app.applicationId ? 'Approving...' : 'Verify & Send Access'}
                          </button>
                          <button
                            type="button"
                            disabled={verifyingAppId === app.applicationId}
                            onClick={async () => {
                              setVerifyingAppId(app.applicationId);
                              try {
                                await verifyReferralApplication(app.applicationId, { action: 'REJECT' });
                                showToast && showToast('Application rejected', 'info');
                                await loadDistributors();
                              } catch (err) {
                                showToast && showToast(err.message || 'Rejection failed', 'error');
                              } finally {
                                setVerifyingAppId(null);
                              }
                            }}
                            style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #fecaca', background: '#ffffff', color: '#dc2626', fontWeight: 700, fontSize: '12.5px', cursor: 'pointer' }}
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
