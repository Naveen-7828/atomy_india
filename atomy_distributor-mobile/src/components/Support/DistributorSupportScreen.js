import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, formatInr } from '../../constants/theme';
import {
  replyDistributorTicket,
  updateDistributorTicketStatus,
  processDistributorRefund,
  processDistributorReplacement,
} from '../../services/distributorApi';

const STATUS_OPTIONS = [
  { id: 'ALL', label: 'All Statuses' },
  { id: 'OPEN', label: 'Open' },
  { id: 'IN_PROGRESS', label: 'In Progress' },
  { id: 'RESOLVED', label: 'Resolved' },
  { id: 'CLOSED', label: 'Closed' },
];

const THREAD_STATUSES = [
  { id: 'OPEN', label: 'OPEN', bg: '#EEF2FF', color: COLORS.primary },
  { id: 'IN_PROGRESS', label: 'IN PROGRESS', bg: COLORS.amberBg, color: COLORS.amber },
  { id: 'RESOLVED', label: 'RESOLVED', bg: COLORS.emeraldBg, color: COLORS.emeraldDark },
  { id: 'CLOSED', label: 'CLOSED', bg: '#F1F5F9', color: COLORS.textMuted },
];

function getStatusColors(status) {
  const s = String(status || 'OPEN').toUpperCase();
  if (s === 'RESOLVED') return { bg: COLORS.emeraldBg, color: COLORS.emeraldDark };
  if (s === 'CLOSED') return { bg: '#F1F5F9', color: COLORS.textMuted };
  if (s === 'IN_PROGRESS') return { bg: COLORS.amberBg, color: COLORS.amber };
  return { bg: COLORS.primaryLight, color: COLORS.primary };
}

function formatTimeShort(raw) {
  if (!raw) return 'Recent';
  const d = new Date(raw);
  if (isNaN(d.getTime())) return String(raw);
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function DistributorSupportScreen({
  distributor,
  tickets = [],
  orders = [],
  isReadOnly = false,
  refreshing = false,
  onRefresh,
  onTicketsUpdated,
  onToast,
  registerBackHandler,
}) {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [busy, setBusy] = useState(false);

  const distributorId = distributor?.distributorId || distributor?.id || '';

  useEffect(() => {
    if (!registerBackHandler) return undefined;
    registerBackHandler(() => {
      if (selectedTicket) {
        setSelectedTicket(null);
        return true;
      }
      return false;
    });
    return () => registerBackHandler(null);
  }, [selectedTicket, registerBackHandler]);

  // Keep selectedTicket synchronized with fresh backend updates
  useEffect(() => {
    if (selectedTicket) {
      const tid = selectedTicket.ticketId || selectedTicket.id;
      const fresh = tickets.find((t) => (t.ticketId || t.id) === tid);
      if (fresh) setSelectedTicket(fresh);
    }
  }, [tickets]);

  const openCount = tickets.filter((t) => String(t.status || '').toUpperCase() === 'OPEN').length;
  const inProgressCount = tickets.filter((t) => String(t.status || '').toUpperCase() === 'IN_PROGRESS').length;
  const resolvedCount = tickets.filter((t) => {
    const s = String(t.status || '').toUpperCase();
    return s === 'RESOLVED' || s === 'CLOSED';
  }).length;

  const filtered = useMemo(() => {
    return (tickets || []).filter((t) => {
      const st = String(t.status || 'OPEN').toUpperCase();
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${t.ticketId || ''} ${t.subject || ''} ${t.customerName || ''} ${t.customerEmail || ''} ${t.orderId || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tickets, statusFilter, search]);

  const handleSendReply = async () => {
    if (!selectedTicket || !replyText.trim() || isReadOnly) return;
    const tid = selectedTicket.ticketId || selectedTicket.id;
    const msgText = replyText.trim();
    setBusy(true);
    try {
      await replyDistributorTicket(tid, msgText);
      const newMsg = {
        messageId: `MSG-${Date.now()}`,
        sender: 'ADMIN',
        senderName: distributor?.businessName || distributor?.contactPerson || 'Hub Support',
        message: msgText,
        timestamp: new Date().toISOString(),
      };
      setSelectedTicket((prev) =>
        prev
          ? {
              ...prev,
              status: String(prev.status || '').toUpperCase() === 'OPEN' ? 'IN_PROGRESS' : prev.status,
              messages: [...(Array.isArray(prev.messages) ? prev.messages : []), newMsg],
            }
          : prev
      );
      setReplyText('');
      onToast && onToast('Reply sent to customer!', 'success');
      onTicketsUpdated && onTicketsUpdated();
    } catch (err) {
      onToast && onToast(err.message || 'Failed to send reply', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (ticket, nextStatus) => {
    if (!ticket || isReadOnly) return;
    const tid = ticket.ticketId || ticket.id;
    setBusy(true);
    try {
      await updateDistributorTicketStatus(tid, nextStatus);
      setSelectedTicket((prev) => (prev ? { ...prev, status: nextStatus } : prev));
      onToast && onToast(`Ticket #${tid} marked ${nextStatus}`, 'success');
      onTicketsUpdated && onTicketsUpdated();
    } catch (err) {
      onToast && onToast(err.message || 'Status update failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  // ===================== SEPARATE FULL-SCREEN CHAT PAGE =====================
  if (selectedTicket) {
    const tid = selectedTicket.ticketId || selectedTicket.id;
    const stUpper = String(selectedTicket.status || 'OPEN').toUpperCase();
    const matchedOrder = selectedTicket.orderId
      ? (orders || []).find((o) => String(o.orderId || o.id) === String(selectedTicket.orderId))
      : null;

    const rawMsgs = Array.isArray(selectedTicket.messages) ? selectedTicket.messages : [];
    const threadMessages =
      rawMsgs.length > 0
        ? rawMsgs
        : selectedTicket.message
          ? [
              {
                messageId: 'initial',
                sender: 'CUSTOMER',
                senderName: selectedTicket.customerName || 'Customer',
                message: selectedTicket.message,
                timestamp: selectedTicket.createdAt,
              },
            ]
          : [];

    return (
      <View style={styles.container}>
        <ScrollView style={styles.chatScroll} contentContainerStyle={styles.chatScrollContent}>
          {/* Ticket & Customer Header Card */}
          <View style={styles.chatHeaderCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <View style={styles.ticketCodePill}>
                <Text style={styles.ticketCodeText}>#{tid}</Text>
              </View>
            </View>
            <Text style={styles.chatSubject}>{selectedTicket.subject || 'Customer Support Inquiry'}</Text>
            <View style={styles.metaLine}>
              <Ionicons name="person-outline" size={13} color={COLORS.primary} />
              <Text style={styles.metaText}>{selectedTicket.customerName || 'Customer'}</Text>
              {selectedTicket.customerEmail ? (
                <Text style={styles.metaMuted}>• {selectedTicket.customerEmail}</Text>
              ) : null}
            </View>
            {selectedTicket.customerPhone ? (
              <View style={styles.metaLine}>
                <Ionicons name="call-outline" size={13} color={COLORS.textMuted} />
                <Text style={styles.metaMuted}>{selectedTicket.customerPhone}</Text>
              </View>
            ) : null}

            {/* Status Switcher */}
            {!isReadOnly && (
              <View style={styles.statusRow}>
                {THREAD_STATUSES.map((st) => {
                  const active = stUpper === st.id;
                  return (
                    <TouchableOpacity
                      key={st.id}
                      disabled={busy}
                      style={[
                        styles.statusChip,
                        { backgroundColor: active ? COLORS.primary : st.bg },
                      ]}
                      onPress={() => handleStatusChange(selectedTicket, st.id)}
                    >
                      <Text style={[styles.statusChipText, { color: active ? '#FFFFFF' : st.color }]}>
                        {st.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>

          {/* Linked Order Action Desk (if ticket references an Order) */}
          {matchedOrder && (
            <View style={styles.orderDeskCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.orderDeskTitle}>
                  Order #{matchedOrder.orderId} • {matchedOrder.orderStatus}
                </Text>
                <Text style={styles.orderDeskSub}>
                  ₹ {formatInr(matchedOrder.totalAmount)} • PIN {matchedOrder.pincode || '—'}
                </Text>
              </View>
              {!isReadOnly && (
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <TouchableOpacity
                    style={styles.deskBtnPurple}
                    disabled={busy}
                    onPress={async () => {
                      setBusy(true);
                      try {
                        await processDistributorReplacement(matchedOrder.orderId, distributorId, {
                          reason: 'Replacement issued via Support Chat',
                        });
                        onToast && onToast(`Replacement issued for #${matchedOrder.orderId}`, 'success');
                        onTicketsUpdated && onTicketsUpdated();
                      } catch (e) {
                        onToast && onToast(e.message || 'Replacement failed', 'error');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <Text style={styles.deskBtnText}>Replace</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.deskBtnRose}
                    disabled={busy}
                    onPress={async () => {
                      setBusy(true);
                      try {
                        await processDistributorRefund(matchedOrder.orderId, distributorId, {
                          reason: 'Refunded via Support Chat',
                        });
                        onToast && onToast(`Refund processed for #${matchedOrder.orderId}`, 'success');
                        onTicketsUpdated && onTicketsUpdated();
                      } catch (e) {
                        onToast && onToast(e.message || 'Refund failed', 'error');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <Text style={styles.deskBtnText}>Refund</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {/* Conversation Chat Thread */}
          <View style={styles.threadBox}>
            {threadMessages.length === 0 ? (
              <Text style={styles.emptySub}>No messages in this conversation yet.</Text>
            ) : (
              threadMessages.map((msg, idx) => {
                const senderUpper = String(msg.sender || '').toUpperCase();
                const isAdmin =
                  senderUpper === 'ADMIN' ||
                  senderUpper === 'DISTRIBUTOR' ||
                  senderUpper === 'SUPPORT';
                return (
                  <View
                    key={msg.messageId || idx}
                    style={[styles.bubbleWrap, isAdmin ? styles.bubbleRight : styles.bubbleLeft]}
                  >
                    <View style={[styles.bubble, isAdmin ? styles.bubbleAdmin : styles.bubbleCustomer]}>
                      <Text style={[styles.bubbleSender, isAdmin && { color: '#BFDBFE' }]}>
                        {msg.senderName || (isAdmin ? 'Hub Support' : selectedTicket.customerName || 'Customer')}
                      </Text>
                      <Text style={[styles.bubbleMsg, isAdmin && { color: '#FFFFFF' }]}>
                        {msg.message || msg.text || ''}
                      </Text>
                      <Text style={[styles.bubbleTime, isAdmin && { color: '#DBEAFE' }]}>
                        {formatTimeShort(msg.timestamp || msg.createdAt)}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>

        {/* Bottom Reply Bar */}
        {!isReadOnly && (
          <View style={styles.replyBar}>
            <TextInput
              style={styles.replyInput}
              placeholder="Write your response to the customer..."
              placeholderTextColor={COLORS.textLight}
              value={replyText}
              onChangeText={setReplyText}
              multiline
            />
            <TouchableOpacity
              style={[styles.sendBtn, (!replyText.trim() || busy) && { opacity: 0.5 }]}
              disabled={!replyText.trim() || busy}
              onPress={handleSendReply}
            >
              {busy ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="send" size={18} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }

  // ===================== TICKETS INBOX LIST =====================
  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.listScroll}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
      >
        {/* 2x2 Website KPI Cards */}
        <View style={styles.kpiGrid}>
          <View style={[styles.kpiCard, { backgroundColor: '#EEF2FF', borderColor: '#C7D2FE' }]}>
            <Text style={[styles.kpiTitle, { color: COLORS.primary }]}>Total Inquiries</Text>
            <Text style={styles.kpiVal}>{tickets.length}</Text>
            <Text style={styles.kpiSub}>Territory tickets</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: '#FEFCE8', borderColor: '#FDE047' }]}>
            <Text style={[styles.kpiTitle, { color: '#A16207' }]}>Open Action</Text>
            <Text style={[styles.kpiVal, { color: '#B45309' }]}>{openCount}</Text>
            <Text style={styles.kpiSub}>Needs reply</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: '#F8FAFC', borderColor: COLORS.border }]}>
            <Text style={[styles.kpiTitle, { color: COLORS.primary }]}>In Progress</Text>
            <Text style={styles.kpiVal}>{inProgressCount}</Text>
            <Text style={styles.kpiSub}>Active chat</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
            <Text style={[styles.kpiTitle, { color: '#15803D' }]}>Resolved</Text>
            <Text style={[styles.kpiVal, { color: '#15803D' }]}>{resolvedCount}</Text>
            <Text style={styles.kpiSub}>Closed &amp; solved</Text>
          </View>
        </View>

        {/* Search & Status Filter */}
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={17} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search Ticket ID, customer, order ID..."
            placeholderTextColor={COLORS.textLight}
            value={search}
            onChangeText={setSearch}
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {STATUS_OPTIONS.map((f) => {
            const active = statusFilter === f.id;
            return (
              <TouchableOpacity
                key={f.id}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setStatusFilter(f.id)}
              >
                <Text style={[styles.chipText, active && { color: '#FFFFFF' }]}>{f.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Tickets List */}
        {filtered.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="chatbubbles-outline" size={40} color={COLORS.textLight} />
            <Text style={styles.emptyTitle}>No Support Tickets</Text>
            <Text style={styles.emptySub}>Customer inquiries for your territory will appear here.</Text>
          </View>
        ) : (
          filtered.map((t) => {
            const tid = t.ticketId || t.id;
            const st = String(t.status || 'OPEN').toUpperCase();
            const colors = getStatusColors(st);
            return (
              <TouchableOpacity
                key={tid}
                activeOpacity={0.78}
                style={styles.card}
                onPress={() => setSelectedTicket(t)}
              >
                <View style={styles.cardTop}>
                  <Text style={styles.ticketId}>#{tid}</Text>
                  <View style={[styles.pill, { backgroundColor: colors.bg }]}>
                    <Text style={[styles.pillText, { color: colors.color }]}>{st}</Text>
                  </View>
                </View>
                <Text style={styles.subject} numberOfLines={2}>
                  {t.subject || 'Customer Support Inquiry'}
                </Text>
                <Text style={styles.customerMeta} numberOfLines={1}>
                  {t.customerName || 'Customer'} {t.customerEmail ? `• ${t.customerEmail}` : ''}
                </Text>
                <View style={styles.cardFooter}>
                  <Text style={styles.footerDate}>
                    {t.orderId ? `Order #${t.orderId} • ` : ''}
                    {formatTimeShort(t.createdAt)}
                  </Text>
                  <View style={styles.openChatBadge}>
                    <Ionicons name="chatbubble-ellipses-outline" size={13} color={COLORS.primary} />
                    <Text style={styles.openChatText}>Open Chat →</Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  listScroll: { flex: 1 },
  listContent: { padding: 14, paddingBottom: 110 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  kpiCard: { width: '48.4%', borderRadius: 14, padding: 12, borderWidth: 1 },
  kpiTitle: { fontSize: 11.5, fontWeight: '800', marginBottom: 4 },
  kpiVal: { fontSize: 20, fontWeight: '900', color: COLORS.textDark },
  kpiSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 13, color: COLORS.textDark },
  chipsRow: { gap: 8, marginBottom: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, backgroundColor: COLORS.borderLight },
  chipActive: { backgroundColor: COLORS.primary },
  chipText: { fontSize: 12.5, fontWeight: '700', color: COLORS.textBody },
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
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  ticketId: { fontSize: 12, fontWeight: '800', color: COLORS.primary },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  pillText: { fontSize: 10.5, fontWeight: '800' },
  subject: { fontSize: 14, fontWeight: '800', color: COLORS.textDark, marginBottom: 4 },
  customerMeta: { fontSize: 12, color: COLORS.textMuted, marginBottom: 8 },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  footerDate: { fontSize: 11, color: COLORS.textMuted },
  openChatBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  openChatText: { fontSize: 12, fontWeight: '800', color: COLORS.primary },

  // Separate Chat Page Styles
  chatTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  backText: { fontSize: 13.5, fontWeight: '800', color: COLORS.primary },
  ticketCodePill: { backgroundColor: COLORS.primaryLight, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 8 },
  ticketCodeText: { fontSize: 11.5, fontWeight: '800', color: COLORS.primary },
  chatScroll: { flex: 1 },
  chatScrollContent: { padding: 14, paddingBottom: 24, gap: 12 },
  chatHeaderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chatSubject: { fontSize: 15.5, fontWeight: '800', color: COLORS.textDark, marginBottom: 8 },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 3, flexWrap: 'wrap' },
  metaText: { fontSize: 12.5, fontWeight: '700', color: COLORS.textDark },
  metaMuted: { fontSize: 12, color: COLORS.textMuted },
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  statusChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  statusChipText: { fontSize: 10.5, fontWeight: '800' },

  orderDeskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  orderDeskTitle: { fontSize: 13, fontWeight: '800', color: COLORS.textDark },
  orderDeskSub: { fontSize: 11.5, color: COLORS.textMuted, marginTop: 2 },
  deskBtnPurple: { backgroundColor: '#7C3AED', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  deskBtnRose: { backgroundColor: COLORS.rose, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  deskBtnText: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },

  threadBox: { gap: 10 },
  bubbleWrap: { flexDirection: 'row' },
  bubbleLeft: { justifyContent: 'flex-start' },
  bubbleRight: { justifyContent: 'flex-end' },
  bubble: {
    maxWidth: '84%',
    borderRadius: 14,
    padding: 11,
    borderWidth: 1,
  },
  bubbleCustomer: { backgroundColor: '#FFFFFF', borderColor: COLORS.border },
  bubbleAdmin: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  bubbleSender: { fontSize: 10.5, fontWeight: '800', color: COLORS.primary, marginBottom: 3 },
  bubbleMsg: { fontSize: 13.5, color: COLORS.textDark, lineHeight: 19 },
  bubbleTime: { fontSize: 10, color: COLORS.textMuted, marginTop: 4, textAlign: 'right' },

  replyBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 92,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  replyInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: COLORS.textDark,
    maxHeight: 90,
    backgroundColor: COLORS.background,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
