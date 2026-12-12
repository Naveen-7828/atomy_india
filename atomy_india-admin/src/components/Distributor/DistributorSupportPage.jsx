import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Headphones,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertCircle,
  MessageSquare,
  Send,
  Phone,
  Mail,
  Package,
  Plus,
  RefreshCw,
  X,
  User,
  ShieldCheck,
  ChevronRight,
  ChevronDown,
  Check,
  ExternalLink,
  MapPin,
  Sparkles,
  RotateCcw,
  AlertTriangle,
  Truck,
  IndianRupee
} from 'lucide-react';
import {
  processDistributorRefund,
  processDistributorReplacement
} from '../../services/distributorService';
import { isDemoTicket } from '../../services/api';
import CustomDropdown from '../common/CustomDropdown';
import '../Admin/AdminDashboard.css';
import './DistributorDashboard.css';

const isLocalhost = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const defaultBaseUrl = isLocalhost ? 'http://localhost:8085/api' : 'https://atomy-india-368j.onrender.com/api';
const rawBase = (import.meta.env.VITE_API_BASE_URL || defaultBaseUrl).trim().replace(/\/+$/, '');
const API_BASE = rawBase.endsWith('/api') ? rawBase : `${rawBase}/api`;

export default function DistributorSupportPage({ 
  distributor, 
  orders = [], 
  customers = [],
  isLeaveLocked = false,
  substituteName = 'Temporary Substitute',
  onResumeDuty
}) {
  const [tickets, setTickets] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [replyMessage, setReplyMessage] = useState('');
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  // Refund & Replacement Action States
  const [refundModalOrder, setRefundModalOrder] = useState(null);
  const [refundReason, setRefundReason] = useState('Customer requested refund via support ticket');
  const [restockInventory, setRestockInventory] = useState(true);
  const [isProcessingRefund, setIsProcessingRefund] = useState(false);

  const [replacementModalOrder, setReplacementModalOrder] = useState(null);
  const [replacementProductId, setReplacementProductId] = useState('');
  const [replacementReason, setReplacementReason] = useState('Damaged during delivery / package crushed');
  const [replacementNotes, setReplacementNotes] = useState('');
  const [isProcessingReplacement, setIsProcessingReplacement] = useState(false);

  // Modal: Log New Inquiry
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newTicketForm, setNewTicketForm] = useState({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    orderId: '',
    category: 'ORDER_ISSUE',
    priority: 'MEDIUM',
    subject: '',
    message: ''
  });
  const [isCreatingTicket, setIsCreatingTicket] = useState(false);
  const [ticketPhoneError, setTicketPhoneError] = useState('');

  // Custom Controlled Dropdowns
  const [isTicketStatusOpen, setIsTicketStatusOpen] = useState(false);
  const ticketStatusRef = useRef(null);
  const [isStatusFilterOpen, setIsStatusFilterOpen] = useState(false);
  const statusFilterRef = useRef(null);
  const [isCategoryFilterOpen, setIsCategoryFilterOpen] = useState(false);
  const categoryFilterRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (ticketStatusRef.current && !ticketStatusRef.current.contains(e.target)) {
        setIsTicketStatusOpen(false);
      }
      if (statusFilterRef.current && !statusFilterRef.current.contains(e.target)) {
        setIsStatusFilterOpen(false);
      }
      if (categoryFilterRef.current && !categoryFilterRef.current.contains(e.target)) {
        setIsCategoryFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  const assignedPins = distributor?.assignedPincodes || [distributor?.primaryPincode].filter(Boolean);
  const territoryCustomerEmails = useMemo(() => {
    const set = new Set();
    (customers || []).forEach(c => c.email && set.add(c.email.toLowerCase().trim()));
    (orders || []).forEach(o => o.customerEmail && set.add(o.customerEmail.toLowerCase().trim()));
    return set;
  }, [customers, orders]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  // Fetch support tickets from backend API for this distributor
  const fetchTickets = async () => {
    setIsLoading(true);
    const distId = distributor?.distributorId;
    try {
      let data = null;
      if (distId) {
        const distRes = await fetch(`${API_BASE}/distributor/tickets?distributorId=${encodeURIComponent(distId)}`);
        if (distRes.ok) {
          data = await distRes.json();
        }
      }
      if (!data) {
        const res = await fetch(`${API_BASE}/admin/support/tickets`);
        if (res.ok) {
          data = await res.json();
        }
      }

      if (Array.isArray(data)) {
        const clean = data.filter(t => !isDemoTicket(t)).filter(t => {
          if (!distId) return true;
          if (t.assignedDistributorId && t.assignedDistributorId.toLowerCase() === distId.toLowerCase()) return true;
          if (t.customerEmail && territoryCustomerEmails.has(t.customerEmail.toLowerCase().trim())) return true;
          if (t.orderId && (orders || []).some(o => o.orderId === t.orderId)) return true;
          if (t.pincode && assignedPins.includes(t.pincode)) return true;
          // If unassigned, allow primary distributor to view
          if (!t.assignedDistributorId && !t.pincode) return true;
          return false;
        });
        setTickets(clean);
        try {
          localStorage.setItem('atomy_admin_tickets', JSON.stringify(clean));
          window.dispatchEvent(new Event('atomy:ticket-updated'));
        } catch {}
        if (clean.length > 0 && !selectedTicket) {
          setSelectedTicket(clean[0]);
        } else if (clean.length === 0) {
          setSelectedTicket(null);
        }
        return;
      }
      // Fallback to local storage if API returned non-array
      const saved = localStorage.getItem('atomy_admin_tickets');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const clean = parsed.filter(t => !isDemoTicket(t));
          setTickets(clean);
          try {
            localStorage.setItem('atomy_admin_tickets', JSON.stringify(clean));
            window.dispatchEvent(new Event('atomy:ticket-updated'));
          } catch {}
          if (clean.length > 0 && !selectedTicket) {
            setSelectedTicket(clean[0]);
          } else if (clean.length === 0) {
            setSelectedTicket(null);
          }
          return;
        }
      }
      setTickets([]);
      setSelectedTicket(null);
    } catch (err) {
      console.warn('Using local tickets fallback:', err.message);
      const saved = localStorage.getItem('atomy_admin_tickets');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          const clean = Array.isArray(parsed) ? parsed.filter(t => !isDemoTicket(t)) : [];
          setTickets(clean);
          localStorage.setItem('atomy_admin_tickets', JSON.stringify(clean));
          window.dispatchEvent(new Event('atomy:ticket-updated'));
          if (clean.length > 0 && !selectedTicket) {
            setSelectedTicket(clean[0]);
          } else if (clean.length === 0) {
            setSelectedTicket(null);
          }
        } catch {
          setTickets([]);
          setSelectedTicket(null);
        }
      } else {
        setTickets([]);
        setSelectedTicket(null);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, []);

  useEffect(() => {
    if (Array.isArray(tickets)) {
      try {
        localStorage.setItem('atomy_admin_tickets', JSON.stringify(tickets));
        window.dispatchEvent(new Event('atomy:ticket-updated'));
      } catch {}
    }
  }, [tickets]);

  // Filtered tickets
  const filteredTickets = useMemo(() => {
    return tickets.filter(t => {
      // Status filter
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;

      // Category filter
      if (categoryFilter !== 'ALL' && t.category !== categoryFilter) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchId = (t.ticketId || '').toLowerCase().includes(q);
        const matchName = (t.customerName || '').toLowerCase().includes(q);
        const matchEmail = (t.customerEmail || '').toLowerCase().includes(q);
        const matchPhone = (t.customerPhone || '').toLowerCase().includes(q);
        const matchSubject = (t.subject || '').toLowerCase().includes(q);
        const matchOrder = (t.orderId || '').toLowerCase().includes(q);
        if (!matchId && !matchName && !matchEmail && !matchPhone && !matchSubject && !matchOrder) {
          return false;
        }
      }

      return true;
    });
  }, [tickets, statusFilter, categoryFilter, searchQuery]);

  // Keep selected ticket in sync with updated list
  useEffect(() => {
    if (selectedTicket) {
      const match = tickets.find(t => (t.ticketId || t.id) === (selectedTicket.ticketId || selectedTicket.id));
      if (match) setSelectedTicket(match);
    }
  }, [tickets]);

  // Handle Update Status
  const handleUpdateStatus = async (ticketId, nextStatus) => {
    try {
      const res = await fetch(`${API_BASE}/admin/support/tickets/${encodeURIComponent(ticketId)}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus })
      });

      // Update local state
      setTickets(prev => prev.map(t => {
        if ((t.ticketId || t.id) === ticketId) {
          return { ...t, status: nextStatus, updatedAt: new Date().toISOString() };
        }
        return t;
      }));

      showToast(`Ticket #${ticketId} status updated to ${nextStatus}!`);
    } catch (err) {
      // Local fallback update
      setTickets(prev => prev.map(t => {
        if ((t.ticketId || t.id) === ticketId) {
          return { ...t, status: nextStatus, updatedAt: new Date().toISOString() };
        }
        return t;
      }));
      showToast(`Ticket status updated to ${nextStatus}!`);
    }
  };

  // Handle Send Reply
  const handleSendReply = async (e) => {
    e.preventDefault();
    if (isLeaveLocked) {
      showToast(`Action Locked: You are on leave. Ticket resolution and replies are delegated to ${substituteName}.`);
      return;
    }
    if (!replyMessage.trim() || !selectedTicket) return;

    setIsSubmittingReply(true);
    const ticketId = selectedTicket.ticketId || selectedTicket.id;
    const senderName = distributor?.businessName || distributor?.contactPerson || 'Regional Hub Support';

    const newMsgObj = {
      messageId: `MSG-${Date.now()}`,
      sender: 'ADMIN',
      senderName,
      message: replyMessage.trim(),
      timestamp: new Date().toISOString()
    };

    try {
      await fetch(`${API_BASE}/admin/support/tickets/${encodeURIComponent(ticketId)}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: replyMessage.trim() })
      });

      // Update local list
      setTickets(prev => prev.map(t => {
        if ((t.ticketId || t.id) === ticketId) {
          const updatedMessages = [...(t.messages || []), newMsgObj];
          return {
            ...t,
            messages: updatedMessages,
            status: t.status === 'OPEN' ? 'IN_PROGRESS' : t.status,
            updatedAt: new Date().toISOString()
          };
        }
        return t;
      }));

      setReplyMessage('');
      showToast(`Response dispatched to customer ${selectedTicket.customerName}!`);
    } catch (err) {
      // Graceful local update
      setTickets(prev => prev.map(t => {
        if ((t.ticketId || t.id) === ticketId) {
          return {
            ...t,
            messages: [...(t.messages || []), newMsgObj],
            status: t.status === 'OPEN' ? 'IN_PROGRESS' : t.status,
            updatedAt: new Date().toISOString()
          };
        }
        return t;
      }));
      setReplyMessage('');
      showToast(`Response recorded for ticket #${ticketId}!`);
    } finally {
      setIsSubmittingReply(false);
    }
  };

  // Quick Template Auto-Fill
  const handleApplyTemplate = (text) => {
    setReplyMessage(text);
  };

  const distId = distributor?.distributorId || distributor?.id || 'DIST-635002';

  // Find matching order in territory orders for selected ticket
  const matchedOrder = useMemo(() => {
    if (!selectedTicket) return null;
    if (selectedTicket.orderId) {
      const byId = (orders || []).find(o => String(o.orderId || o.id).toLowerCase() === String(selectedTicket.orderId).toLowerCase());
      if (byId) return byId;
    }
    if (selectedTicket.customerEmail) {
      const byEmail = (orders || []).find(o => (o.customerEmail || '').toLowerCase() === selectedTicket.customerEmail.toLowerCase());
      if (byEmail) return byEmail;
    }
    return null;
  }, [selectedTicket, orders]);

  const handleConfirmRefund = async () => {
    if (!refundModalOrder) return;
    setIsProcessingRefund(true);
    const orderId = refundModalOrder.orderId || refundModalOrder.id;
    try {
      await processDistributorRefund(orderId, distId, {
        reason: refundReason,
        restockInventory
      });

      if (selectedTicket) {
        const resolutionMsg = {
          messageId: `MSG-RES-${Date.now()}`,
          sender: 'ADMIN',
          senderName: `${distributor?.businessName || 'Regional Hub'} (Authorized Action)`,
          message: `✅ RETURN & REFUND APPROVED: A full refund of ₹${Number(refundModalOrder.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })} has been processed for Order #${orderId}. Reason: ${refundReason}.${restockInventory ? ' Returned items have been restocked into Krishnagiri Hub Inventory.' : ''}`,
          timestamp: new Date().toISOString()
        };

        const ticketId = selectedTicket.ticketId || selectedTicket.id;
        try {
          await fetch(`${API_BASE}/admin/support/tickets/${encodeURIComponent(ticketId)}/reply`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(resolutionMsg)
          });
          await fetch(`${API_BASE}/admin/support/tickets/${encodeURIComponent(ticketId)}/status`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'RESOLVED' })
          });
        } catch (e) {
          console.warn('Ticket sync error:', e);
        }

        setTickets(prev => prev.map(t => {
          if ((t.ticketId || t.id) === ticketId) {
            return {
              ...t,
              status: 'RESOLVED',
              messages: [...(t.messages || []), resolutionMsg],
              updatedAt: new Date().toISOString()
            };
          }
          return t;
        }));
      }

      showToast(`Return & Refund processed successfully for Order #${orderId}!`);
      setRefundModalOrder(null);
    } catch (err) {
      console.error('Failed to process refund:', err);
      showToast(err.message || 'Failed to process refund');
    } finally {
      setIsProcessingRefund(false);
    }
  };

  const handleConfirmReplacement = async () => {
    if (!replacementModalOrder) return;
    setIsProcessingReplacement(true);
    const orderId = replacementModalOrder.orderId || replacementModalOrder.id;
    try {
      await processDistributorReplacement(orderId, distId, {
        productId: replacementProductId,
        quantity: 1,
        reason: replacementReason,
        notes: replacementNotes
      });

      if (selectedTicket) {
        const resolutionMsg = {
          messageId: `MSG-REP-${Date.now()}`,
          sender: 'ADMIN',
          senderName: `${distributor?.businessName || 'Regional Hub'} (Authorized Action)`,
          message: `ðŸ”„ REPLACEMENT UNIT DISPATCHED: A replacement unit has been dispatched from Krishnagiri Hub stock for Order #${orderId}. Reason: ${replacementReason}.${replacementNotes ? ' Dispatch note: ' + replacementNotes : ''}`,
          timestamp: new Date().toISOString()
        };

        const ticketId = selectedTicket.ticketId || selectedTicket.id;
        try {
          await fetch(`${API_BASE}/admin/support/tickets/${encodeURIComponent(ticketId)}/reply`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(resolutionMsg)
          });
          await fetch(`${API_BASE}/admin/support/tickets/${encodeURIComponent(ticketId)}/status`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'RESOLVED' })
          });
        } catch (e) {
          console.warn('Ticket sync error:', e);
        }

        setTickets(prev => prev.map(t => {
          if ((t.ticketId || t.id) === ticketId) {
            return {
              ...t,
              status: 'RESOLVED',
              messages: [...(t.messages || []), resolutionMsg],
              updatedAt: new Date().toISOString()
            };
          }
          return t;
        }));
      }

      showToast(`Replacement dispatched successfully for Order #${orderId}!`);
      setReplacementModalOrder(null);
    } catch (err) {
      console.error('Failed to dispatch replacement:', err);
      showToast(err.message || 'Failed to dispatch replacement');
    } finally {
      setIsProcessingReplacement(false);
    }
  };

  // Handle Create Manual Ticket
  const handleCreateTicketSubmit = async (e) => {
    e.preventDefault();
    if (!newTicketForm.customerName || !newTicketForm.customerEmail || !newTicketForm.subject) {
      showToast('Please fill in customer name, email, and subject.');
      return;
    }

    const rawDigits = (newTicketForm.customerPhone || '').replace(/\D/g, '');
    if (!rawDigits) {
      showToast('Please provide Customer Mobile Number');
      setTicketPhoneError('Mobile number is required');
      return;
    }
    if (!['6', '7', '8', '9'].includes(rawDigits[0])) {
      showToast('Mobile number must start only with 6, 7, 8, or 9');
      setTicketPhoneError('Mobile number must start only with 6, 7, 8, or 9');
      return;
    }
    if (rawDigits.length !== 10) {
      showToast('Mobile number must be exactly 10 digits');
      setTicketPhoneError('Mobile number must be exactly 10 digits');
      return;
    }

    setIsCreatingTicket(true);
    const newId = `TICK-${Date.now().toString().slice(-4)}`;
    const ticketPayload = {
      ticketId: newId,
      customerName: newTicketForm.customerName,
      customerEmail: newTicketForm.customerEmail,
      customerPhone: rawDigits,
      orderId: newTicketForm.orderId || null,
      category: newTicketForm.category,
      priority: newTicketForm.priority,
      subject: newTicketForm.subject,
      status: 'OPEN',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [
        {
          messageId: `MSG-${Date.now()}`,
          sender: 'CUSTOMER',
          senderName: newTicketForm.customerName,
          message: newTicketForm.message || newTicketForm.subject,
          timestamp: new Date().toISOString()
        }
      ]
    };

    try {
      await fetch(`${API_BASE}/support/tickets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ticketPayload)
      });
    } catch (err) {
      console.warn('Saved ticket locally:', err.message);
    }

    setTickets(prev => [ticketPayload, ...prev]);
    setSelectedTicket(ticketPayload);
    setIsCreateModalOpen(false);
    setIsCreatingTicket(false);
    setTicketPhoneError('');
    setNewTicketForm({
      customerName: '',
      customerEmail: '',
      customerPhone: '',
      orderId: '',
      category: 'ORDER_ISSUE',
      priority: 'MEDIUM',
      subject: '',
      message: ''
    });
    showToast(`Support Ticket #${newId} logged successfully!`);
  };

  // Metrics
  const openCount = tickets.filter(t => t.status === 'OPEN').length;
  const inProgressCount = tickets.filter(t => t.status === 'IN_PROGRESS').length;
  const resolvedCount = tickets.filter(t => t.status === 'RESOLVED' || t.status === 'CLOSED').length;

  return (
    <div className="admin-tab-content">
      {/* 1. Header Row */}
      <div className="content-heading-row with-filter">
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#eef2ff', color: '#08267e', padding: '4px 10px', borderRadius: '16px', fontSize: '11px', fontWeight: 700, letterSpacing: '0.5px', textTransform: 'uppercase', marginBottom: '6px' }}>
            <Headphones size={13} />
            <span>Regional Customer Care &amp; Assistance Desk</span>
          </div>
          <h2 className="content-title">Customer Support &amp; Order Inquiries</h2>
          <p className="content-subtitle">
            Resolve delivery queries, damaged item reports, customer return assistance, and order inquiries for territory PIN: <strong>{distributor?.primaryPincode}</strong> ({distributor?.city || 'Regional Hub'}, {distributor?.state}).
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexShrink: 0 }}>
          <button
            type="button"
            className="quick-refresh-btn"
            onClick={fetchTickets}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#f1f5f9', border: '1px solid #cbd5e1', color: '#475569', borderRadius: '8px', padding: '8px 14px', fontSize: '13px', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}
            title="Refresh Tickets"
          >
            <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            className="btn-create-category"
            onClick={() => setIsCreateModalOpen(true)}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#08267e', color: '#ffffff', border: 'none', borderRadius: '8px', padding: '8px 16px', fontSize: '13px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}
          >
            <Plus size={16} />
            <span>Log Customer Inquiry</span>
          </button>
        </div>
      </div>

      {/* Dynamic Primary On-Leave Banner */}
      {isLeaveLocked && (
        <div className="distributor-onleave-banner" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '14px', padding: '14px 20px', background: '#fffbeb', border: '1.5px solid #fde68a', borderRadius: '10px', marginBottom: '20px', color: '#92400e', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#fef3c7', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <AlertTriangle size={20} color="#d97706" />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '13.5px', color: '#92400e' }}>
                Customer Support — View-Only Mode
              </div>
              <div style={{ fontSize: '12.5px', color: '#78350f', marginTop: '2px' }}>
                Action Locked: You are on leave. Ticket replies, refund processing, and replacement dispatches are delegated to <strong>{substituteName}</strong>.
              </div>
            </div>
          </div>
          {onResumeDuty && (
            <button
              type="button"
              onClick={onResumeDuty}
              style={{ background: '#059669', color: '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '6px', fontWeight: 700, fontSize: '12.5px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <CheckCircle2 size={14} />
              <span>Resume Active Duty</span>
            </button>
          )}
        </div>
      )}

      {/* 2. KPI Cards */}
      <div 
        className="dist-support-kpi-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '16px',
          margin: '20px 0 24px'
        }}
      >
        {/* Card 1: Total Inquiries */}
        <div 
          className="dist-support-kpi-card" 
          style={{ 
            background: '#ffffff', 
            border: '1.5px solid #e2e8f0',
            borderRadius: '14px',
            padding: '20px 22px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span className="dist-support-kpi-title" style={{ color: '#475569', fontSize: '12px', fontWeight: 800, letterSpacing: '0.5px', textTransform: 'uppercase' }}>
              Total Inquiries
            </span>
            <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Headphones size={18} color="#475569" />
            </div>
          </div>
          <div className="dist-support-kpi-val" style={{ fontSize: '28px', fontWeight: 800, color: '#0f172a', lineHeight: 1.1 }}>
            {tickets.length}
          </div>
          <div className="dist-support-kpi-sub" style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
            Lifetime customer tickets
          </div>
        </div>

        {/* Card 2: Awaiting Action */}
        <div 
          className="dist-support-kpi-card" 
          style={{ 
            background: '#ffffff', 
            border: '1.5px solid #fed7aa',
            borderRadius: '14px',
            padding: '20px 22px',
            boxShadow: '0 2px 8px rgba(234, 88, 12, 0.06)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span className="dist-support-kpi-title" style={{ color: '#c2410c', fontSize: '12px', fontWeight: 800, letterSpacing: '0.5px', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#ea580c' }}></span>
              <span>Awaiting Action</span>
            </span>
            <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#ffedd5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <AlertCircle size={18} color="#ea580c" />
            </div>
          </div>
          <div className="dist-support-kpi-val" style={{ fontSize: '28px', fontWeight: 800, color: '#ea580c', lineHeight: 1.1 }}>
            {openCount}
          </div>
          <div className="dist-support-kpi-sub" style={{ fontSize: '12px', color: '#9a3412', marginTop: '6px' }}>
            Open tickets requiring response
          </div>
        </div>

        {/* Card 3: In Progress */}
        <div 
          className="dist-support-kpi-card" 
          style={{ 
            background: '#ffffff', 
            border: '1.5px solid #c7d2fe',
            borderRadius: '14px',
            padding: '20px 22px',
            boxShadow: '0 2px 8px rgba(8, 38, 126, 0.06)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span className="dist-support-kpi-title" style={{ color: '#08267e', fontSize: '12px', fontWeight: 800, letterSpacing: '0.5px', textTransform: 'uppercase' }}>
              In Progress
            </span>
            <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#eef2ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Clock size={18} color="#08267e" />
            </div>
          </div>
          <div className="dist-support-kpi-val" style={{ fontSize: '28px', fontWeight: 800, color: '#08267e', lineHeight: 1.1 }}>
            {inProgressCount}
          </div>
          <div className="dist-support-kpi-sub" style={{ fontSize: '12px', color: '#08267e', marginTop: '6px' }}>
            Discussions actively underway
          </div>
        </div>

        {/* Card 4: Resolved / Closed */}
        <div 
          className="dist-support-kpi-card" 
          style={{ 
            background: '#ffffff', 
            border: '1.5px solid #bbf7d0',
            borderRadius: '14px',
            padding: '20px 22px',
            boxShadow: '0 2px 8px rgba(22, 163, 74, 0.06)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span className="dist-support-kpi-title" style={{ color: '#15803d', fontSize: '12px', fontWeight: 800, letterSpacing: '0.5px', textTransform: 'uppercase' }}>
              Resolved / Closed
            </span>
            <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#dcfce7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CheckCircle2 size={18} color="#16a34a" />
            </div>
          </div>
          <div className="dist-support-kpi-val" style={{ fontSize: '28px', fontWeight: 800, color: '#16a34a', lineHeight: 1.1 }}>
            {resolvedCount}
          </div>
          <div className="dist-support-kpi-sub" style={{ fontSize: '12px', color: '#16a34a', marginTop: '6px' }}>
            Successfully resolved inquiries
          </div>
        </div>
      </div>

      {/* 3. Toolbar: Search & Filters */}
      <div className="support-toolbar-row" style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px', background: '#f8fafc', padding: '12px 16px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
        <div className="support-search-wrap" style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1', minWidth: '240px', background: '#ffffff', border: '1.5px solid #cbd5e1', borderRadius: '8px', padding: '7px 12px' }}>
          <Search size={16} color="#64748b" style={{ flexShrink: 0 }} />
          <input
            type="text"
            placeholder="Search by ticket ID, customer name, email, phone, or order ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ width: '100%', border: 'none', background: 'transparent', outline: 'none', fontSize: '13.5px', color: '#0f172a' }}
          />
          {searchQuery && (
            <button type="button" onClick={() => setSearchQuery('')} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
              <X size={15} />
            </button>
          )}
        </div>

        <div className="support-filters-bar" style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          {/* Status Filter Dropdown */}
          <div className="custom-select-container" ref={statusFilterRef} style={{ position: 'relative' }}>
            <button
              type="button"
              className={`support-filter-trigger ${isStatusFilterOpen ? 'active' : ''}`}
              onClick={() => {
                setIsStatusFilterOpen(!isStatusFilterOpen);
                setIsCategoryFilterOpen(false);
              }}
              aria-expanded={isStatusFilterOpen}
              title="Filter by status"
            >
              <span className="filter-prefix" style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Status:</span>
              <strong className="filter-selected-val" style={{ fontSize: '13px', color: '#0f172a', fontWeight: 700 }}>
                {statusFilter === 'ALL' && `All Statuses (${tickets.length})`}
                {statusFilter === 'OPEN' && `Open Only (${openCount})`}
                {statusFilter === 'IN_PROGRESS' && `In Progress (${inProgressCount})`}
                {statusFilter === 'RESOLVED' && `Resolved (${resolvedCount})`}
                {statusFilter === 'CLOSED' && 'Closed'}
              </strong>
              <ChevronDown size={14} className={`dropdown-chevron ${isStatusFilterOpen ? 'rotate' : ''}`} />
            </button>

            {isStatusFilterOpen && (
              <div className="custom-dropdown-menu" style={{ minWidth: '180px' }}>
                {[
                  { id: 'ALL', label: `All Statuses (${tickets.length})` },
                  { id: 'OPEN', label: `Open Only (${openCount})` },
                  { id: 'IN_PROGRESS', label: `In Progress (${inProgressCount})` },
                  { id: 'RESOLVED', label: `Resolved (${resolvedCount})` },
                  { id: 'CLOSED', label: 'Closed' }
                ].map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`custom-dropdown-item ${statusFilter === opt.id ? 'selected' : ''}`}
                    onClick={() => {
                      setStatusFilter(opt.id);
                      setIsStatusFilterOpen(false);
                    }}
                  >
                    <span>{opt.label}</span>
                    {statusFilter === opt.id && <Check size={14} color="#08267e" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Category Filter Dropdown */}
          <div className="custom-select-container" ref={categoryFilterRef} style={{ position: 'relative' }}>
            <button
              type="button"
              className={`support-filter-trigger ${isCategoryFilterOpen ? 'active' : ''}`}
              onClick={() => {
                setIsCategoryFilterOpen(!isCategoryFilterOpen);
                setIsStatusFilterOpen(false);
              }}
              aria-expanded={isCategoryFilterOpen}
              title="Filter by category"
            >
              <span className="filter-prefix" style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Category:</span>
              <strong className="filter-selected-val" style={{ fontSize: '13px', color: '#0f172a', fontWeight: 700 }}>
                {categoryFilter === 'ALL' && 'All Categories'}
                {categoryFilter === 'ORDER_ISSUE' && 'Order Inquiries'}
                {categoryFilter === 'DELIVERY_DELAY' && 'Delivery & Delay'}
                {categoryFilter === 'DAMAGED_PRODUCT' && 'Damaged / Missing'}
                {categoryFilter === 'REFUND_REQUEST' && 'Refunds & Returns'}
                {categoryFilter === 'PRODUCT_INQUIRY' && 'Product Questions'}
                {categoryFilter === 'GENERAL_SUPPORT' && 'General Support'}
              </strong>
              <ChevronDown size={14} className={`dropdown-chevron ${isCategoryFilterOpen ? 'rotate' : ''}`} />
            </button>

            {isCategoryFilterOpen && (
              <div className="custom-dropdown-menu" style={{ minWidth: '200px' }}>
                {[
                  { id: 'ALL', label: 'All Categories' },
                  { id: 'ORDER_ISSUE', label: 'Order Inquiries' },
                  { id: 'DELIVERY_DELAY', label: 'Delivery & Delay' },
                  { id: 'DAMAGED_PRODUCT', label: 'Damaged / Missing Items' },
                  { id: 'REFUND_REQUEST', label: 'Refunds & Returns' },
                  { id: 'PRODUCT_INQUIRY', label: 'Product Questions' },
                  { id: 'GENERAL_SUPPORT', label: 'General Support' }
                ].map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`custom-dropdown-item ${categoryFilter === opt.id ? 'selected' : ''}`}
                    onClick={() => {
                      setCategoryFilter(opt.id);
                      setIsCategoryFilterOpen(false);
                    }}
                  >
                    <span>{opt.label}</span>
                    {categoryFilter === opt.id && <Check size={14} color="#08267e" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4. Split-Pane Workspace */}
      {tickets.length === 0 ? (
        <div className="support-empty-state-box" style={{ padding: '60px 20px', textAlign: 'center', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
          <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#eef2ff', color: '#08267e', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <Headphones size={32} />
          </div>
          <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', margin: '0 0 8px' }}>Customer Support Inbox is Clear</h3>
          <p style={{ fontSize: '14px', color: '#64748b', maxWidth: '480px', margin: '0 auto 20px' }}>
            No customer inquiries logged yet for this regional hub territory. Any inquiries submitted via the customer storefront will appear here in real time.
          </p>
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            style={{ background: '#08267e', color: '#ffffff', border: 'none', borderRadius: '8px', padding: '10px 20px', fontSize: '14px', fontWeight: 700, cursor: 'pointer' }}
          >
            + Log First Customer Inquiry
          </button>
        </div>
      ) : (
        <div className="atomy-support-split" style={{ display: 'grid', gridTemplateColumns: '360px 1fr', gap: '16px', minHeight: '620px' }}>
          {/* Left Column: Ticket List */}
          <div className="atomy-tickets-sidebar" style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '12px 16px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', fontSize: '12.5px', fontWeight: 700, color: '#475569', display: 'flex', justifyContent: 'space-between' }}>
              <span>INQUIRIES LIST</span>
              <span>{filteredTickets.length} Found</span>
            </div>

            <div style={{ overflowY: 'auto', flex: 1, maxHeight: '600px' }}>
              {filteredTickets.length === 0 ? (
                <div style={{ padding: '30px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
                  No tickets matched your filter.
                </div>
              ) : (
                filteredTickets.map((t) => {
                  const isSelected = selectedTicket && (selectedTicket.ticketId || selectedTicket.id) === (t.ticketId || t.id);
                  const isTerritoryCustomer = territoryCustomerEmails.has((t.customerEmail || '').toLowerCase().trim());
                  return (
                    <div
                      key={t.ticketId || t.id}
                      onClick={() => setSelectedTicket(t)}
                      style={{
                        padding: '14px 16px',
                        borderBottom: '1px solid #f1f5f9',
                        cursor: 'pointer',
                        background: isSelected ? '#f8fafc' : '#ffffff',
                        borderLeft: isSelected ? '4px solid #08267e' : '4px solid transparent',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                        <span style={{ fontFamily: 'monospace', fontSize: '12px', fontWeight: 700, color: '#08267e' }}>
                          #{t.ticketId || t.id}
                        </span>
                        <span style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '12px',
                          background: t.status === 'OPEN' ? '#fed7aa' : t.status === 'IN_PROGRESS' ? '#c7d2fe' : '#bbf7d0',
                          color: t.status === 'OPEN' ? '#9a3412' : t.status === 'IN_PROGRESS' ? '#08267e' : '#15803d'
                        }}>
                          {t.status}
                        </span>
                      </div>

                      <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a', marginBottom: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {t.subject || 'Customer Support Request'}
                      </div>

                      <div style={{ fontSize: '12.5px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                        <User size={12} />
                        <span>{t.customerName || 'Customer'}</span>
                        {isTerritoryCustomer && (
                          <span style={{ background: '#dcfce7', color: '#15803d', fontSize: '10.5px', fontWeight: 700, padding: '1px 6px', borderRadius: '8px' }}>
                            Territory
                          </span>
                        )}
                      </div>

                      <div style={{ fontSize: '11.5px', color: '#94a3b8', display: 'flex', justifyContent: 'space-between' }}>
                        <span>{t.category ? t.category.replace('_', ' ') : 'Inquiry'}</span>
                        <span>{t.createdAt ? new Date(t.createdAt).toLocaleDateString() : 'Recent'}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Conversation Thread Pane */}
          <div className="atomy-ticket-thread-pane" style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {selectedTicket ? (
              <>
                {/* Thread Header */}
                <div style={{ padding: '18px 24px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                  <div className="thread-top-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', padding: 0 }}>
                    <div className="thread-title-info" style={{ flex: '1 1 auto', minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontFamily: 'monospace', fontSize: '13px', fontWeight: 800, color: '#08267e', background: '#eef2ff', padding: '3px 8px', borderRadius: '6px' }}>
                          #{selectedTicket.ticketId || selectedTicket.id}
                        </span>
                        <span style={{ fontSize: '11.5px', fontWeight: 700, padding: '3px 8px', borderRadius: '6px', background: '#f1f5f9', color: '#475569' }}>
                          Category: {selectedTicket.category || 'General'}
                        </span>
                        {selectedTicket.orderId && (
                          <span style={{ fontSize: '11.5px', fontWeight: 700, padding: '3px 8px', borderRadius: '6px', background: '#ede9fe', color: '#6d28d9' }}>
                            Order #{selectedTicket.orderId}
                          </span>
                        )}
                      </div>
                      <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#0f172a', wordBreak: 'break-word' }}>
                        {selectedTicket.subject || 'Customer Support Request'}
                      </h3>
                    </div>

                    <div className="thread-status-select-wrap">
                      <span className="thread-status-label">Status:</span>
                      <div className="custom-select-container" ref={ticketStatusRef} style={{ position: 'relative' }}>
                        <button
                          type="button"
                          className={`support-status-trigger ${isTicketStatusOpen ? 'active' : ''}`}
                          onClick={() => setIsTicketStatusOpen(!isTicketStatusOpen)}
                          aria-expanded={isTicketStatusOpen}
                          title="Update ticket status"
                        >
                          <span className={`status-badge-chip status-${(selectedTicket.status || 'OPEN').toLowerCase()}`}>
                            {selectedTicket.status ? selectedTicket.status.replace('_', ' ') : 'OPEN'}
                          </span>
                          <ChevronDown size={14} className={`dropdown-chevron ${isTicketStatusOpen ? 'rotate' : ''}`} />
                        </button>

                        {isTicketStatusOpen && (
                          <div className="custom-dropdown-menu thread-status-menu">
                            {[
                              { id: 'OPEN', label: 'OPEN', color: '#08267e', bg: '#eef2ff' },
                              { id: 'IN_PROGRESS', label: 'IN PROGRESS', color: '#d97706', bg: '#fef3c7' },
                              { id: 'RESOLVED', label: 'RESOLVED', color: '#16a34a', bg: '#dcfce7' },
                              { id: 'CLOSED', label: 'CLOSED', color: '#64748b', bg: '#f1f5f9' }
                            ].map(opt => (
                              <button
                                key={opt.id}
                                type="button"
                                className={`custom-dropdown-item ${selectedTicket.status === opt.id ? 'selected' : ''}`}
                                onClick={() => {
                                  handleUpdateStatus(selectedTicket.ticketId || selectedTicket.id, opt.id);
                                  setIsTicketStatusOpen(false);
                                }}
                              >
                                <span style={{
                                  display: 'inline-block',
                                  padding: '2px 8px',
                                  borderRadius: '5px',
                                  fontSize: '11px',
                                  fontWeight: 800,
                                  background: opt.bg,
                                  color: opt.color,
                                  textTransform: 'uppercase'
                                }}>
                                  {opt.label}
                                </span>
                                {selectedTicket.status === opt.id && <Check size={14} color="#08267e" strokeWidth={2.5} />}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedTicket(null)}
                        className="thread-close-btn"
                        title="Close Chat Panel"
                      >
                        <X size={15} />
                        <span>Close</span>
                      </button>
                    </div>
                  </div>

                  {/* Customer Quick Info Card */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', marginTop: '14px', paddingTop: '12px', borderTop: '1px solid #e2e8f0', fontSize: '12.5px', color: '#475569' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <User size={13} color="#08267e" />
                      <strong>{selectedTicket.customerName || 'Customer'}</strong>
                    </div>

                    {selectedTicket.customerEmail && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Mail size={13} color="#08267e" />
                        <a href={`mailto:${selectedTicket.customerEmail}`} style={{ color: '#08267e', textDecoration: 'none' }}>
                          {selectedTicket.customerEmail}
                        </a>
                      </div>
                    )}

                    {selectedTicket.customerPhone && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Phone size={13} color="#08267e" />
                        <a href={`tel:${selectedTicket.customerPhone}`} style={{ color: '#08267e', textDecoration: 'none' }}>
                          {selectedTicket.customerPhone}
                        </a>
                      </div>
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginLeft: 'auto', color: '#94a3b8' }}>
                      <Clock size={13} />
                      <span>Logged: {selectedTicket.createdAt ? new Date(selectedTicket.createdAt).toLocaleString() : 'Recent'}</span>
                    </div>
                  </div>
                </div>

                {/* Order Return & Replacement Action Desk */}
                {(matchedOrder || selectedTicket.orderId || selectedTicket.category === 'REFUND_REQUEST' || selectedTicket.category === 'DAMAGED_PRODUCT') && (
                  <div style={{
                    margin: '12px 18px',
                    padding: '14px 18px',
                    background: '#f8fafc',
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '12px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{
                        width: '38px',
                        height: '38px',
                        borderRadius: '8px',
                        background: '#eef2ff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#08267e'
                      }}>
                        <Package size={20} />
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <strong style={{ fontSize: '13.5px', color: '#0f172a' }}>
                            Order #{matchedOrder ? (matchedOrder.orderId || matchedOrder.id) : (selectedTicket.orderId || 'Select Order')}
                          </strong>
                          {matchedOrder && (
                            <span style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: '12px',
                              background: String(matchedOrder.orderStatus).toUpperCase() === 'REFUNDED' ? '#fee2e2' : '#dcfce7',
                              color: String(matchedOrder.orderStatus).toUpperCase() === 'REFUNDED' ? '#dc2626' : '#15803d'
                            }}>
                              {matchedOrder.orderStatus || 'PLACED'}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                          {matchedOrder ? (
                            <span>
                              Amount: <strong style={{ color: '#0f172a' }}>₹ {Number(matchedOrder.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
                              {' • '}{(matchedOrder.items || []).length} item{(matchedOrder.items || []).length !== 1 ? 's' : ''}
                              {' • '}PIN: {matchedOrder.pincode}
                            </span>
                          ) : (
                            <span>Select a territory order below to issue refund or replacement</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      {(!matchedOrder || (orders || []).length > 1) && (
                        <CustomDropdown
                          value={matchedOrder ? (matchedOrder.orderId || matchedOrder.id) : ''}
                          onChange={(val) => {
                            const found = orders.find(o => (o.orderId || o.id) === val);
                            if (found && selectedTicket) {
                              setSelectedTicket(prev => ({ ...prev, orderId: found.orderId || found.id }));
                            }
                          }}
                          placeholder={matchedOrder ? 'Switch Order...' : 'Select Territory Order...'}
                          options={[
                            { value: '', label: matchedOrder ? 'Switch Order...' : 'Select Territory Order...' },
                            ...(orders || []).map(o => ({
                              value: o.orderId || o.id,
                              label: `#${o.orderId || o.id} - ₹${Number(o.totalAmount || 0).toFixed(0)}`,
                              sublabel: o.customerName || 'Customer'
                            }))
                          ]}
                          style={{ minWidth: '180px' }}
                          triggerStyle={{ padding: '6px 10px', fontSize: '12px' }}
                        />
                      )}

                      {matchedOrder && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setReplacementModalOrder(matchedOrder);
                              setReplacementProductId('');
                              setReplacementReason('Damaged during delivery / package crushed');
                              setReplacementNotes('');
                            }}
                            style={{
                              padding: '7px 14px',
                              borderRadius: '8px',
                              border: 'none',
                              background: '#7c3aed',
                              color: '#ffffff',
                              fontSize: '12.5px',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              cursor: 'pointer'
                            }}
                            title="Dispatch replacement unit from hub stock"
                          >
                            <RefreshCw size={14} />
                            <span>Dispatch Replacement</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setRefundModalOrder(matchedOrder);
                              setRefundReason('Customer requested refund via support ticket');
                              setRestockInventory(true);
                            }}
                            style={{
                              padding: '7px 14px',
                              borderRadius: '8px',
                              border: 'none',
                              background: '#dc2626',
                              color: '#ffffff',
                              fontSize: '12.5px',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              cursor: 'pointer'
                            }}
                            title="Process return & refund to customer"
                          >
                            <RotateCcw size={14} />
                            <span>Process Return &amp; Refund</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {/* Messages Stream */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '20px', maxHeight: '420px', display: 'flex', flexDirection: 'column', gap: '14px', background: '#fafafa' }}>
                  {(!selectedTicket.messages || selectedTicket.messages.length === 0) ? (
                    <div style={{ padding: '20px', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
                      <p style={{ margin: 0, fontSize: '14px', color: '#334155', lineHeight: '1.6' }}>
                        {selectedTicket.message || 'Customer submitted this inquiry.'}
                      </p>
                    </div>
                  ) : (
                    selectedTicket.messages.map((m, idx) => {
                      const isAdmin = m.sender === 'ADMIN';
                      return (
                        <div
                          key={m.messageId || idx}
                          style={{
                            alignSelf: isAdmin ? 'flex-end' : 'flex-start',
                            maxWidth: '75%',
                            background: isAdmin ? '#08267e' : '#ffffff',
                            color: isAdmin ? '#ffffff' : '#0f172a',
                            borderRadius: '12px',
                            borderTopRightRadius: isAdmin ? '2px' : '12px',
                            borderTopLeftRadius: isAdmin ? '12px' : '2px',
                            padding: '12px 16px',
                            border: isAdmin ? 'none' : '1px solid #e2e8f0',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
                          }}
                        >
                          <div style={{ fontSize: '11px', fontWeight: 700, color: isAdmin ? '#EEF2FF' : '#64748b', marginBottom: '4px' }}>
                            {isAdmin ? `${distributor?.businessName || 'Hub Logistics Support'} (You)` : selectedTicket.customerName}
                          </div>
                          <p style={{ margin: 0, fontSize: '13.5px', lineHeight: '1.5' }}>
                            {m.message}
                          </p>
                          <div style={{ fontSize: '10.5px', textAlign: 'right', marginTop: '6px', color: isAdmin ? '#C7D2FE' : '#94a3b8' }}>
                            {m.timestamp ? new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Now'}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Reply Composer & Quick Templates */}
                <div style={{ padding: '16px 20px', background: '#ffffff', borderTop: '1px solid #e2e8f0' }}>
                  {/* Quick Chips */}
                  <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '10px', marginBottom: '8px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', alignSelf: 'center' }}>QUICK:</span>
                    <button
                      type="button"
                      onClick={() => handleApplyTemplate('Hello, your parcel has been dispatched from our regional hub via Blue Dart express and will arrive tomorrow.')}
                      style={{ padding: '4px 10px', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '16px', fontSize: '11.5px', color: '#334155', cursor: 'pointer', whiteSpace: 'nowrap' }}
                    >
                      Out for Delivery
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyTemplate('We have verified your delivery address with our courier logistics partner. Expected delivery is within 24 hours.')}
                      style={{ padding: '4px 10px', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '16px', fontSize: '11.5px', color: '#334155', cursor: 'pointer', whiteSpace: 'nowrap' }}
                    >
                      Address Verified
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyTemplate('We apologize for the damaged packaging. A priority replacement unit has been allocated from our local warehouse.')}
                      style={{ padding: '4px 10px', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '16px', fontSize: '11.5px', color: '#334155', cursor: 'pointer', whiteSpace: 'nowrap' }}
                    >
                      Replacement Dispatched
                    </button>
                  </div>

                  <form onSubmit={handleSendReply} style={{ display: 'flex', gap: '10px' }}>
                    <textarea
                      rows={2}
                      placeholder={isLeaveLocked ? `Action locked: You are on leave. Delegated to ${substituteName}...` : `Reply directly to ${selectedTicket.customerName || 'customer'}...`}
                      value={replyMessage}
                      onChange={(e) => setReplyMessage(e.target.value)}
                      disabled={isSubmittingReply || isLeaveLocked}
                      style={{ flex: 1, padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13.5px', outline: 'none', resize: 'none', ...(isLeaveLocked ? { background: '#f8fafc', cursor: 'not-allowed' } : {}) }}
                    />
                    <button
                      type="submit"
                      disabled={isSubmittingReply || !replyMessage.trim() || isLeaveLocked}
                      style={{
                        padding: '0 20px',
                        background: isLeaveLocked ? '#94a3b8' : '#08267e',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        fontSize: '13.5px',
                        fontWeight: 700,
                        cursor: isSubmittingReply || !replyMessage.trim() || isLeaveLocked ? 'not-allowed' : 'pointer',
                        opacity: isSubmittingReply || !replyMessage.trim() || isLeaveLocked ? 0.6 : 1,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                      title={isLeaveLocked ? `Action Locked: You are on leave. Delegated to ${substituteName}.` : "Send Reply"}
                    >
                      <Send size={15} />
                      <span>{isSubmittingReply ? 'Sending...' : 'Send'}</span>
                    </button>
                  </form>
                </div>
              </>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, padding: '40px', color: '#94a3b8', fontSize: '14px' }}>
                Select a support inquiry from the left panel to review message thread.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. Modal: Log Manual Customer Support Ticket */}
      {isCreateModalOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '16px' }}>
          <div style={{ background: '#ffffff', borderRadius: '14px', width: '100%', maxWidth: '540px', maxHeight: '88vh', overflowY: 'auto', padding: '24px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#eef2ff', color: '#08267e', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Headphones size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#0f172a' }}>Log Customer Inquiry / Call</h3>
                  <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>Record an offline call or inquiry received at your regional hub.</p>
                </div>
              </div>
              <button type="button" onClick={() => { setIsCreateModalOpen(false); setTicketPhoneError(''); }} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateTicketSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Customer Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Patel"
                    value={newTicketForm.customerName}
                    onChange={(e) => setNewTicketForm({ ...newTicketForm, customerName: e.target.value })}
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Customer Email *</label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. customer@gmail.com"
                    value={newTicketForm.customerEmail}
                    onChange={(e) => setNewTicketForm({ ...newTicketForm, customerEmail: e.target.value })}
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Customer Phone Number *</label>
                  <input
                    type="tel"
                    required
                    placeholder="10-digit number (starts with 6, 7, 8, or 9)"
                    maxLength={10}
                    value={newTicketForm.customerPhone}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                      setNewTicketForm({ ...newTicketForm, customerPhone: val });
                      if (!val) {
                        setTicketPhoneError('');
                      } else if (!['6', '7', '8', '9'].includes(val[0])) {
                        setTicketPhoneError('Mobile number must start only with 6, 7, 8, or 9');
                      } else if (val.length < 10) {
                        setTicketPhoneError(`Enter 10 digits (${val.length}/10)`);
                      } else {
                        setTicketPhoneError('');
                      }
                    }}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      border: ticketPhoneError && !ticketPhoneError.includes('Enter 10') ? '1px solid #dc2626' : '1px solid #cbd5e1',
                      borderRadius: '8px',
                      fontSize: '13px',
                      boxSizing: 'border-box'
                    }}
                  />
                  {ticketPhoneError && (
                    <small style={{ color: ticketPhoneError.includes('Enter 10') ? '#64748b' : '#dc2626', fontSize: '11px', marginTop: '3px', display: 'block', fontWeight: 600 }}>
                      {ticketPhoneError}
                    </small>
                  )}
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Related Order ID (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. AT-20261005-9281"
                    value={newTicketForm.orderId}
                    onChange={(e) => setNewTicketForm({ ...newTicketForm, orderId: e.target.value })}
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Category</label>
                  <CustomDropdown
                    value={newTicketForm.category}
                    onChange={(val) => setNewTicketForm({ ...newTicketForm, category: val })}
                    options={[
                      { value: 'ORDER_ISSUE', label: 'Order Issue / Status' },
                      { value: 'DELIVERY_DELAY', label: 'Delivery Delay' },
                      { value: 'DAMAGED_PRODUCT', label: 'Damaged / Missing Item' },
                      { value: 'REFUND_REQUEST', label: 'Refund / Return Request' },
                      { value: 'PRODUCT_INQUIRY', label: 'Product Inquiry' },
                      { value: 'GENERAL_SUPPORT', label: 'General Support' }
                    ]}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Priority</label>
                  <CustomDropdown
                    value={newTicketForm.priority}
                    onChange={(val) => setNewTicketForm({ ...newTicketForm, priority: val })}
                    options={[
                      { value: 'LOW', label: 'Low' },
                      { value: 'MEDIUM', label: 'Medium' },
                      { value: 'HIGH', label: 'High' },
                      { value: 'URGENT', label: 'Urgent' }
                    ]}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Subject / Summary *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Customer inquiring about expected delivery time for Delhi Central PIN"
                  value={newTicketForm.subject}
                  onChange={(e) => setNewTicketForm({ ...newTicketForm, subject: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13px', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Initial Inquiry Details / Message</label>
                <textarea
                  rows={3}
                  placeholder="Provide customer notes, call details, or complaint description..."
                  value={newTicketForm.message}
                  onChange={(e) => setNewTicketForm({ ...newTicketForm, message: e.target.value })}
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13px', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button
                  type="button"
                  onClick={() => { setIsCreateModalOpen(false); setTicketPhoneError(''); }}
                  style={{ padding: '8px 16px', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingTicket}
                  style={{ padding: '8px 20px', background: '#08267e', color: '#ffffff', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}
                >
                  {isCreatingTicket ? 'Saving...' : 'Register Ticket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Return & Refund Modal */}
      {refundModalOrder && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(3px)',
          zIndex: 99999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            maxWidth: '520px',
            maxHeight: '88vh',
            overflowY: 'auto',
            width: '100%',
            padding: '24px',
            boxShadow: '0 20px 40px rgba(0,0,0,0.2)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#fee2e2', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <RotateCcw size={18} color="#dc2626" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#0f172a' }}>Process Return &amp; Refund</h3>
                  <div style={{ fontSize: '12px', color: '#64748b' }}>Order #{refundModalOrder.orderId || refundModalOrder.id}</div>
                </div>
              </div>
              <button type="button" onClick={() => setRefundModalOrder(null)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ background: '#f8fafc', padding: '12px 16px', borderRadius: '8px', marginBottom: '16px', border: '1px solid #e2e8f0', fontSize: '13px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                <span style={{ color: '#64748b' }}>Customer:</span>
                <strong>{refundModalOrder.customerName || 'Customer'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Refund Amount:</span>
                <strong style={{ color: '#dc2626', fontSize: '14px' }}>₹ {Number(refundModalOrder.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
              </div>
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>Return &amp; Refund Reason</label>
              <CustomDropdown
                value={refundReason}
                onChange={(val) => setRefundReason(val)}
                options={[
                  'Customer requested refund via support ticket',
                  'Customer returned product to regional hub',
                  'Customer rejected delivery at doorstep',
                  'Defective / damaged item returned',
                  'Order cancelled by customer before delivery',
                  'Incorrect address / uncontactable customer'
                ]}
              />
            </div>

            <div style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px', background: '#ecfdf5', padding: '10px 14px', borderRadius: '8px', border: '1px solid #a7f3d0' }}>
              <input
                type="checkbox"
                id="restockInventoryCheckboxSupport"
                checked={restockInventory}
                onChange={(e) => setRestockInventory(e.target.checked)}
                style={{ width: '16px', height: '16px', accentColor: '#10b981', cursor: 'pointer' }}
              />
              <label htmlFor="restockInventoryCheckboxSupport" style={{ fontSize: '12.5px', color: '#065f46', fontWeight: 600, cursor: 'pointer' }}>
                Automatically Restock Items into Hub Inventory
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setRefundModalOrder(null)}
                style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#475569', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRefund}
                disabled={isProcessingRefund}
                style={{ padding: '8px 18px', borderRadius: '8px', border: 'none', background: '#dc2626', color: '#ffffff', fontSize: '13px', fontWeight: 600, cursor: isProcessingRefund ? 'not-allowed' : 'pointer', opacity: isProcessingRefund ? 0.7 : 1 }}
              >
                {isProcessingRefund ? 'Processing...' : 'Confirm Return & Refund'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Replacement Modal */}
      {replacementModalOrder && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(3px)',
          zIndex: 99999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            maxWidth: '540px',
            maxHeight: '88vh',
            overflowY: 'auto',
            width: '100%',
            padding: '24px',
            boxShadow: '0 20px 40px rgba(0,0,0,0.2)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#ede9fe', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <RefreshCw size={18} color="#7c3aed" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#0f172a' }}>Issue Replacement Unit</h3>
                  <div style={{ fontSize: '12px', color: '#64748b' }}>Order #{replacementModalOrder.orderId || replacementModalOrder.id}</div>
                </div>
              </div>
              <button type="button" onClick={() => setReplacementModalOrder(null)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>Select Product to Replace</label>
              <CustomDropdown
                value={replacementProductId}
                onChange={(val) => setReplacementProductId(val)}
                options={[
                  { value: '', label: 'All Items in Order (Full Replacement)' },
                  ...(replacementModalOrder.items || []).map((it, idx) => ({
                    value: it.productId,
                    label: it.productName || it.name || `Item ${idx + 1}`,
                    sublabel: `Qty: ${it.quantity || 1}`
                  }))
                ]}
              />
            </div>

            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>Replacement Reason</label>
              <CustomDropdown
                value={replacementReason}
                onChange={(val) => setReplacementReason(val)}
                options={[
                  'Damaged during delivery / package crushed',
                  'Bottle seal leakage / defective container',
                  'Wrong product SKU dispatched by mistake',
                  'Customer complaint verified & approved'
                ]}
              />
            </div>

            <div style={{ marginBottom: '18px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>Hub Dispatch Notes (Optional)</label>
              <textarea
                value={replacementNotes}
                onChange={(e) => setReplacementNotes(e.target.value)}
                placeholder="e.g. Dispatched new sealed box via Blue Dart Express, AWB will follow."
                rows={2}
                style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', resize: 'vertical' }}
              />
              <span style={{ fontSize: '11.5px', color: '#64748b', display: 'block', marginTop: '4px' }}>
                * Replacement item will be automatically deducted from your hub stock inventory.
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setReplacementModalOrder(null)}
                style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#475569', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReplacement}
                disabled={isProcessingReplacement}
                style={{ padding: '8px 18px', borderRadius: '8px', border: 'none', background: '#7c3aed', color: '#ffffff', fontSize: '13px', fontWeight: 600, cursor: isProcessingReplacement ? 'not-allowed' : 'pointer', opacity: isProcessingReplacement ? 0.7 : 1 }}
              >
                {isProcessingReplacement ? 'Dispatching...' : 'Dispatch Replacement'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Toast Notification */}
      {toastMessage && (
        <div style={{ position: 'fixed', bottom: '24px', right: '24px', background: '#0f172a', color: '#ffffff', padding: '12px 20px', borderRadius: '10px', fontSize: '13.5px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '10px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)', zIndex: 10000 }}>
          <CheckCircle2 size={16} color="#10b981" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

