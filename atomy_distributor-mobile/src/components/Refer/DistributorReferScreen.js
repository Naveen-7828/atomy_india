import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { COLORS } from '../../constants/theme';
import { fetchReferralTree, referOnboardDistributor } from '../../services/distributorApi';

const formatINR = (val) =>
  `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function countNetworkStats(node) {
  if (!node) return { nodes: 0, sales: 0, stock: 0 };
  const l = countNetworkStats(node.left);
  const r = countNetworkStats(node.right);
  return {
    nodes: 1 + l.nodes + r.nodes,
    sales: Number(node.totalSales || 0) + l.sales + r.sales,
    stock: Number(node.totalStockPurchased || 0) + l.stock + r.stock,
  };
}

function findPathToNode(node, targetId) {
  if (!node) return null;
  if (node.distributorId === targetId) return [node];
  const leftPath = findPathToNode(node.left, targetId);
  if (leftPath) return [node, ...leftPath];
  const rightPath = findPathToNode(node.right, targetId);
  if (rightPath) return [node, ...rightPath];
  return null;
}

function findBranchByDetails(node, nameQuery, pinQuery) {
  if (!node) return null;
  const nq = (nameQuery || '').toLowerCase().trim();
  const pq = (pinQuery || '').toLowerCase().trim();
  if (!nq && !pq) return null;
  const nodeNameText = `${node.businessName || ''} ${node.contactPerson || ''}`.toLowerCase();
  const nodePin = String(node.primaryPincode || '').toLowerCase();
  if ((!nq || nodeNameText.includes(nq)) && (!pq || nodePin.includes(pq))) {
    return node;
  }
  return findBranchByDetails(node.left, nameQuery, pinQuery) || findBranchByDetails(node.right, nameQuery, pinQuery);
}

export default function DistributorReferScreen({
  distributor,
  isStandby = false,
  isOnLeave = false,
  onToast,
  registerBackHandler,
}) {
  const [treeData, setTreeData] = useState(null);
  const [treeError, setTreeError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [focusedId, setFocusedId] = useState(null);
  const [inspectNode, setInspectNode] = useState(null);
  const [onboardModal, setOnboardModal] = useState(null);
  const [treeZoom, setTreeZoom] = useState(0.68);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [searchName, setSearchName] = useState('');
  const [searchPincode, setSearchPincode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [pinAreaInfo, setPinAreaInfo] = useState({ loading: false, text: '', error: '' });
  const pinchStateRef = React.useRef({ initialDist: 0, initialZoom: 0.68 });

  const handleTreeTouchStart = (e) => {
    const touches = e?.nativeEvent?.touches;
    if (touches && touches.length === 2) {
      const dx = touches[0].pageX - touches[1].pageX;
      const dy = touches[0].pageY - touches[1].pageY;
      pinchStateRef.current = {
        initialDist: Math.hypot(dx, dy) || 1,
        initialZoom: treeZoom,
      };
    }
  };

  const handleTreeTouchMove = (e) => {
    const touches = e?.nativeEvent?.touches;
    if (touches && touches.length === 2 && pinchStateRef.current.initialDist > 0) {
      const dx = touches[0].pageX - touches[1].pageX;
      const dy = touches[0].pageY - touches[1].pageY;
      const dist = Math.hypot(dx, dy);
      const scaleFactor = dist / pinchStateRef.current.initialDist;
      const nextZoom = Math.min(1.5, Math.max(0.45, Number((pinchStateRef.current.initialZoom * scaleFactor).toFixed(2))));
      setTreeZoom(nextZoom);
    }
  };

  const handleTreeTouchEnd = () => {
    pinchStateRef.current.initialDist = 0;
  };
  const [form, setForm] = useState({
    businessName: '',
    contactPerson: '',
    email: '',
    phone: '',
    primaryPincode: '',
    city: '',
    state: '',
    hubAddress: '',
    password: '',
  });

  const distId = distributor?.distributorId || distributor?.id || '';
  const isReadOnly = isStandby || isOnLeave;

  const loadTree = useCallback(async (isPull = false) => {
    if (!distId) return;
    if (isPull) setRefreshing(true);
    else setLoading(true);
    setTreeError('');
    try {
      const res = await fetchReferralTree(distId);
      setTreeData(res);
      if (res?.root?.distributorId) {
        setFocusedId((prev) => prev || res.root.distributorId);
      }
    } catch (err) {
      const msg = err.message || 'Failed to load referral tree';
      setTreeError(msg);
      onToast && onToast(msg, 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [distId, onToast]);

  useEffect(() => {
    loadTree(false);
  }, [loadTree]);

  useEffect(() => {
    const pin = String(form.primaryPincode || '').trim();
    if (pin.length !== 6) {
      setPinAreaInfo({ loading: false, text: '', error: '' });
      return undefined;
    }
    let active = true;
    setPinAreaInfo({ loading: true, text: '', error: '' });
    fetch(`https://api.postalpincode.in/pincode/${pin}`)
      .then((r) => r.json())
      .then((arr) => {
        if (!active) return;
        const first = Array.isArray(arr) ? arr[0] : null;
        const offices = first?.Status === 'Success' && Array.isArray(first.PostOffice) ? first.PostOffice : [];
        if (offices.length === 0) {
          setPinAreaInfo({ loading: false, text: '', error: `No area found for PIN ${pin}` });
          return;
        }
        const names = offices.slice(0, 3).map((po) => po.Name).filter(Boolean).join(', ');
        const district = offices[0]?.District || '';
        const stateName = offices[0]?.State || '';
        const summary = [names, district, stateName].filter(Boolean).join(' • ');
        setPinAreaInfo({ loading: false, text: summary, error: '' });
        setForm((prev) => ({
          ...prev,
          city: prev.city || district,
          state: prev.state || stateName,
        }));
      })
      .catch(() => {
        if (active) setPinAreaInfo({ loading: false, text: '', error: '' });
      });
    return () => { active = false; };
  }, [form.primaryPincode]);

  const root = treeData?.root || null;
  const referredByName = treeData?.referredByName || '';

  const focusedPath = useMemo(() => {
    if (!root) return [];
    const p = focusedId ? findPathToNode(root, focusedId) : null;
    return p || [root];
  }, [root, focusedId]);

  const focusedNode = focusedPath[focusedPath.length - 1] || root;
  const directCount = (root?.left ? 1 : 0) + (root?.right ? 1 : 0);

  useEffect(() => {
    if (!registerBackHandler) return undefined;
    registerBackHandler(() => {
      if (onboardModal) {
        setOnboardModal(null);
        return true;
      }
      if (inspectNode) {
        setInspectNode(null);
        return true;
      }
      if (focusedPath.length > 1) {
        setFocusedId(focusedPath[focusedPath.length - 2].distributorId);
        return true;
      }
      return false;
    });
    return () => registerBackHandler(null);
  }, [registerBackHandler, onboardModal, inspectNode, focusedPath]);

  const downlineStats = useMemo(() => {
    if (!root) return { nodes: 0, sales: 0, stock: 0 };
    const l = countNetworkStats(root.left);
    const r = countNetworkStats(root.right);
    return {
      nodes: l.nodes + r.nodes,
      sales: l.sales + r.sales,
      stock: l.stock + r.stock,
    };
  }, [root]);

  const openOnboardModal = (targetSponsor, position) => {
    if (isReadOnly) {
      onToast && onToast('Read-only mode: cannot onboard while on standby or leave.', 'error');
      return;
    }
    setForm({
      businessName: '',
      contactPerson: '',
      email: '',
      phone: '',
      primaryPincode: '',
      city: '',
      state: '',
      hubAddress: '',
      password: '',
    });
    setOnboardModal({ targetSponsor, position });
  };

  const handleOnboardSubmit = async () => {
    if (!onboardModal || submitting) return;
    if (!form.businessName.trim() || !form.contactPerson.trim() || !form.email.trim() || form.primaryPincode.length !== 6) {
      onToast && onToast('Please fill Hub Name, Distributor Name, Email, and a 6-digit PIN Code.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const cleanPin = String(form.primaryPincode || '').trim();
      const rawAddr = String(form.hubAddress || '').trim();
      const fullHubAddress = rawAddr
        ? (cleanPin.length === 6 && !rawAddr.includes(cleanPin)
            ? `${rawAddr}${form.city ? `, ${form.city}` : ''}${form.state ? `, ${form.state}` : ''} - ${cleanPin}`
            : rawAddr)
        : (pinAreaInfo.text ? `${pinAreaInfo.text} - ${cleanPin}` : '');
      const res = await referOnboardDistributor(distId, {
        targetSponsorId: onboardModal.targetSponsor.distributorId,
        position: onboardModal.position,
        ...form,
        hubAddress: fullHubAddress,
      });
      onToast && onToast(res.message || 'Referred distributor onboarded!', 'success');
      setOnboardModal(null);
      await loadTree(false);
    } catch (err) {
      onToast && onToast(err.message || 'Onboarding failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const renderBranchCard = (childNode, position) => {
    const isLeft = position === 'LEFT';
    const accent = isLeft ? '#2563EB' : '#059669';
    const bgTint = isLeft ? '#F8FAFF' : '#F4FBF8';

    if (!childNode) {
      return (
        <View style={[styles.branchCard, styles.branchCardOpen, { borderColor: accent, backgroundColor: bgTint }]}>
          <Text style={[styles.branchTag, { color: accent }]}>{position} BRANCH</Text>
          <Ionicons name="person-add-outline" size={24} color="#64748B" style={{ marginVertical: 6 }} />
          <Text style={styles.branchOpenTitle}>Open {isLeft ? 'Left' : 'Right'} Slot</Text>
          <Text style={styles.branchOpenSub}>
            Refer &amp; onboard a Primary Distributor for an unassigned PIN code (₹25,000 basic investment).
          </Text>
          {!isReadOnly && (
            <TouchableOpacity
              style={[styles.onboardBtn, { backgroundColor: accent }]}
              onPress={() => openOnboardModal(focusedNode, position)}
              activeOpacity={0.85}
            >
              <Ionicons name="person-add" size={14} color="#FFFFFF" />
              <Text style={styles.onboardBtnText}>Refer &amp; Onboard {isLeft ? 'Left' : 'Right'}</Text>
            </TouchableOpacity>
          )}
        </View>
      );
    }

    const childBranches = (childNode.left ? 1 : 0) + (childNode.right ? 1 : 0);
    return (
      <View style={[styles.branchCard, { borderColor: accent, backgroundColor: bgTint }]}>
        <Text style={[styles.branchTag, { color: accent }]}>{position} BRANCH</Text>
        <Text style={styles.branchHubName}>{childNode.businessName}</Text>
        <Text style={styles.branchMeta}>
          {childNode.contactPerson} • PIN {childNode.primaryPincode}
        </Text>

        <View style={styles.branchMetricsRow}>
          <View style={styles.branchMetricBox}>
            <Text style={styles.branchMetricLabel}>Sales ({childNode.ordersCount ?? childNode.totalOrders ?? 0})</Text>
            <Text style={styles.branchMetricVal}>{formatINR(childNode.totalSales)}</Text>
          </View>
          <View style={styles.branchMetricBox}>
            <Text style={styles.branchMetricLabel}>Stock ({childNode.stockOrdersCount || 0})</Text>
            <Text style={styles.branchMetricVal}>{formatINR(childNode.totalStockPurchased)}</Text>
          </View>
        </View>

        <Text style={styles.branchSubMeta}>Direct Branches: {childBranches}/2</Text>

        <View style={styles.branchActionsRow}>
          <TouchableOpacity
            style={[styles.branchPrimaryBtn, { backgroundColor: accent }]}
            onPress={() => setFocusedId(childNode.distributorId)}
            activeOpacity={0.85}
          >
            <Ionicons name="chevron-down" size={14} color="#FFFFFF" />
            <Text style={styles.branchPrimaryBtnText} numberOfLines={1}>
              Open 2 Branches ({childBranches}/2)
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.branchOutlineBtn}
            onPress={() => setInspectNode({ node: childNode, position })}
            activeOpacity={0.85}
          >
            <Ionicons name="eye-outline" size={14} color="#0F172A" />
            <Text style={styles.branchOutlineBtnText} numberOfLines={1}>Sales &amp; Stock</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  if (inspectNode) {
    const { node: hub, position: branchPos } = inspectNode;
    const recentSales = hub?.recentOrders || hub?.recentCustomerOrders || [];
    const recentStock = hub?.recentPurchases || hub?.recentStockPurchases || [];
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <TouchableOpacity
          style={styles.backToTreeBtn}
          onPress={() => setInspectNode(null)}
          activeOpacity={0.8}
        >
          <Ionicons name="arrow-back" size={16} color={COLORS.primary} />
          <Text style={styles.backToTreeText}>Back to Referral Tree</Text>
        </TouchableOpacity>

        <View style={styles.detailHeaderCard}>
          <Text style={styles.detailBranchTag}>{branchPos || hub?.treePosition || 'DOWNLINE'} BRANCH</Text>
          <Text style={styles.detailHubTitle}>{hub?.businessName}</Text>
          <Text style={styles.detailHubSub}>
            {hub?.contactPerson} • PIN {hub?.primaryPincode}
          </Text>
          {Boolean(hub?.phone || hub?.email || hub?.hubAddress) && (
            <View style={styles.detailContactBox}>
              {Boolean(hub?.phone) && <Text style={styles.detailContactText}>Phone: {hub.phone}</Text>}
              {Boolean(hub?.email) && <Text style={styles.detailContactText}>Email: {hub.email}</Text>}
              {Boolean(hub?.hubAddress) && <Text style={styles.detailContactText}>Address: {hub.hubAddress}</Text>}
            </View>
          )}
        </View>

        <View style={styles.kpiGrid}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Total Sales ({hub?.ordersCount ?? hub?.totalOrders ?? 0})</Text>
            <Text style={[styles.kpiValue, { color: '#15803D' }]}>{formatINR(hub?.totalSales)}</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Stock Purchased ({hub?.stockOrdersCount || 0})</Text>
            <Text style={[styles.kpiValue, { color: '#B45309' }]}>{formatINR(hub?.totalStockPurchased)}</Text>
          </View>
          <View style={[styles.kpiCard, { width: '100%' }]}>
            <Text style={styles.kpiLabel}>Current Hub Stock</Text>
            <Text style={[styles.kpiValue, { color: COLORS.primary }]}>{hub?.currentStockUnits || 0} units</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Personal PV ({hub?.dealershipRank || 'Member'})</Text>
            <Text style={[styles.kpiValue, { color: '#08267E' }]}>{Number(hub?.personalPv || 0).toLocaleString('en-IN')} PV</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>
              {hub?.mastershipQualified ? `${hub.mastershipStage} ${hub.mastershipRank}` : 'Binary Leg PV'}
            </Text>
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginTop: 2 }}>
              L: {Number(hub?.leftLegPv || 0).toLocaleString('en-IN')} • R: {Number(hub?.rightLegPv || 0).toLocaleString('en-IN')}
            </Text>
          </View>
        </View>

        <View style={styles.detailSectionCard}>
          <Text style={styles.inspectSectionTitle}>Recent Customer Sales</Text>
          {recentSales.length === 0 ? (
            <Text style={styles.inspectEmpty}>No customer sales recorded yet.</Text>
          ) : (
            recentSales.map((o) => {
              const st = String(o.orderStatus || 'PLACED').toUpperCase();
              const stColor =
                st === 'DELIVERED' || st === 'COLLECTED'
                  ? '#15803D'
                  : st === 'CANCELLED'
                    ? '#DC2626'
                    : st === 'PLACED'
                      ? '#B45309'
                      : COLORS.primary;
              return (
                <View key={o.orderId} style={styles.inspectListRow}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.inspectRowLeft}>{o.orderId} • {o.customerName}</Text>
                    <Text style={{ fontSize: 11.5, fontWeight: '700', color: stColor, marginTop: 2 }}>{st}</Text>
                  </View>
                  <Text style={styles.inspectRowRight}>{formatINR(o.totalAmount ?? o.amount)}</Text>
                </View>
              );
            })
          )}
        </View>

        <View style={styles.detailSectionCard}>
          <Text style={styles.inspectSectionTitle}>Recent Warehouse Stock Deposits</Text>
          {recentStock.length === 0 ? (
            <Text style={styles.inspectEmpty}>No warehouse stock purchases yet.</Text>
          ) : (
            recentStock.map((s) => (
              <View key={s.challanId || s.poId} style={styles.inspectListRow}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={styles.inspectRowLeft}>{s.challanId || s.poId}</Text>
                  <Text style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>{s.itemCount || 0} items</Text>
                </View>
                <Text style={styles.inspectRowRight}>{formatINR(s.totalAmount ?? s.amount)}</Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      stickyHeaderIndices={!loading && root ? [2] : undefined}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadTree(true)} colors={[COLORS.primary]} />}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Referral Network Tree</Text>
        <Text style={styles.subtitle}>
          Build your Left &amp; Right distributor network (₹25,000 mandatory basic investment per new hub).
        </Text>
        {Boolean(referredByName) && (
          <View style={styles.referredByRow}>
            <Ionicons name="shield-checkmark" size={14} color={COLORS.primary} />
            <Text style={styles.referredByText}>Referred By: {referredByName}</Text>
          </View>
        )}
      </View>

      {/* KPI Summary Grid */}
      <View style={styles.kpiGrid}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Direct Branches</Text>
          <Text style={styles.kpiValue}>{directCount} / 2</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Total Network Hubs</Text>
          <Text style={styles.kpiValue}>{downlineStats.nodes}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Network Sales</Text>
          <Text style={[styles.kpiValue, { color: '#15803D' }]}>{formatINR(downlineStats.sales)}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Network Stock</Text>
          <Text style={[styles.kpiValue, { color: '#B45309' }]}>{formatINR(downlineStats.stock)}</Text>
        </View>
      </View>

      {!loading && root ? (
        <View style={styles.stickyExplorerWrap}>
          <View style={styles.explorerBarRow}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.breadcrumbsScroll}
              style={{ flex: 1 }}
            >
              {focusedPath.length > 1 && (
                <TouchableOpacity
                  style={styles.backRootBtn}
                  onPress={() => setFocusedId(root.distributorId)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="arrow-back" size={13} color="#08267E" />
                  <Text style={styles.backRootBtnText}>Back to Top (You)</Text>
                </TouchableOpacity>
              )}
              {focusedPath.map((node, idx) => {
                const isLast = idx === focusedPath.length - 1;
                return (
                  <React.Fragment key={node.distributorId}>
                    {idx > 0 && <Text style={styles.crumbSep}>/</Text>}
                    <TouchableOpacity
                      style={[styles.crumbBtn, isLast && styles.crumbBtnActive]}
                      onPress={() => setFocusedId(node.distributorId)}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.crumbBtnText, isLast && styles.crumbBtnTextActive]}>
                        {idx === 0 ? 'You (Root)' : node.businessName}
                      </Text>
                    </TouchableOpacity>
                  </React.Fragment>
                );
              })}
            </ScrollView>

            <View style={styles.explorerRightActions}>
              <TouchableOpacity
                style={styles.searchTriggerBtn}
                onPress={() => setShowSearchModal(true)}
                activeOpacity={0.85}
              >
                <Ionicons name="search" size={13} color="#FFFFFF" />
                <Text style={styles.searchTriggerText}>Search</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.zoomIconBtn}
                onPress={() => setTreeZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
                activeOpacity={0.8}
              >
                <Ionicons name="remove-circle-outline" size={16} color="#08267E" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.zoomIconBtn}
                onPress={() => setTreeZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
                activeOpacity={0.8}
              >
                <Ionicons name="add-circle-outline" size={16} color="#08267E" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading binary referral tree...</Text>
        </View>
      ) : !root ? (
        <View style={styles.loadingBox}>
          <Text style={styles.loadingText}>{treeError || 'Unable to load referral tree.'}</Text>
          <TouchableOpacity style={styles.navBtn} onPress={() => loadTree(false)} activeOpacity={0.8}>
            <Ionicons name="refresh" size={14} color={COLORS.primary} />
            <Text style={styles.navBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>

          {/* Horizontally Scrollable & Pinch-Zoomable Side-by-Side Binary Tree */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            minimumZoomScale={0.45}
            maximumZoomScale={1.5}
            contentContainerStyle={styles.treeCanvasScroll}
            onTouchStart={handleTreeTouchStart}
            onTouchMove={handleTreeTouchMove}
            onTouchEnd={handleTreeTouchEnd}
          >
            <View
              style={[
                styles.treeCanvas,
                {
                  width: 540 * treeZoom,
                  minHeight: (focusedPath.length > 1 ? 470 : 410) * treeZoom,
                },
              ]}
            >
              <View
                style={{
                  width: 540,
                  transform: [{ scale: treeZoom }],
                  transformOrigin: 'top left',
                }}
              >
                {/* Compressed Ancestor Boss + Sibling Pair (matches website hierarchy) */}
                {focusedPath.length > 1 ? (() => {
                  const parentNode = focusedPath[focusedPath.length - 2];
                  const isFocusedLeft = parentNode?.left?.distributorId === focusedNode.distributorId;
                  const topBoss = focusedPath[0];
                  return (
                    <View style={{ width: 540 }}>
                      {/* Top Boss Pill */}
                      <View style={{ alignItems: 'center' }}>
                        <TouchableOpacity
                          style={styles.bossPill}
                          onPress={() => setFocusedId(topBoss.distributorId)}
                          activeOpacity={0.85}
                        >
                          <Text style={styles.bossPillText}>
                            ROOT (YOU)  {topBoss.businessName}  PIN {topBoss.primaryPincode}  •  {Number(topBoss.personalPv || 0).toLocaleString('en-IN')} PV
                          </Text>
                        </TouchableOpacity>
                      </View>

                      {/* Brown Curved Branches from Boss to Left & Right Siblings */}
                      <View style={{ height: 38, width: 540 }}>
                        <Svg width={540} height={38} viewBox="0 0 540 38">
                          <Path
                            d="M 270 0 L 270 10 C 270 24, 130 16, 130 38"
                            stroke="#78350F"
                            strokeWidth="4"
                            fill="none"
                            strokeLinecap="round"
                          />
                          <Path
                            d="M 270 0 L 270 10 C 270 24, 410 16, 410 38"
                            stroke="#78350F"
                            strokeWidth="4"
                            fill="none"
                            strokeLinecap="round"
                          />
                        </Svg>
                      </View>

                      {/* Sibling Pair Row (Left & Right under Parent) */}
                      <View style={styles.branchesRow}>
                        {[
                          { node: parentNode?.left, pos: 'LEFT', accent: '#2563EB', bg: '#EFF6FF' },
                          { node: parentNode?.right, pos: 'RIGHT', accent: '#059669', bg: '#ECFDF5' },
                        ].map(({ node: sib, pos, accent, bg }) => {
                          if (!sib) {
                            return (
                              <View
                                key={pos}
                                style={[styles.siblingCard, { borderColor: '#CBD5E1', borderStyle: 'dashed', backgroundColor: '#F8FAFC' }]}
                              >
                                <Text style={[styles.branchTag, { color: accent }]}>{pos} • OPEN</Text>
                                <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>Vacant Slot</Text>
                              </View>
                            );
                          }
                          const isSelected = sib.distributorId === focusedNode.distributorId;
                          return (
                            <TouchableOpacity
                              key={sib.distributorId}
                              activeOpacity={0.85}
                              onPress={() => setFocusedId(sib.distributorId)}
                              style={[
                                styles.siblingCard,
                                {
                                  borderColor: isSelected ? accent : '#CBD5E1',
                                  borderWidth: isSelected ? 2 : 1,
                                  backgroundColor: isSelected ? bg : '#FFFFFF',
                                },
                              ]}
                            >
                              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Text style={[styles.branchTag, { color: accent }]}>{pos}</Text>
                                <Text style={{ fontSize: 11, color: '#64748B', fontWeight: '700' }}>PIN {sib.primaryPincode}</Text>
                              </View>
                              <Text style={{ fontSize: 14, fontWeight: '800', color: '#0F172A', marginTop: 3 }} numberOfLines={1}>
                                {sib.businessName}
                              </Text>
                              <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }} numberOfLines={1}>
                                Sales: {formatINR(sib.totalSales)} • Stock: {formatINR(sib.totalStockPurchased)}
                              </Text>
                              <Text style={{ fontSize: 11, color: '#08267E', fontWeight: '700', marginTop: 2 }} numberOfLines={1}>
                                PV: {Number(sib.personalPv || 0).toLocaleString('en-IN')} • L: {Number(sib.leftLegPv || 0).toLocaleString('en-IN')} • R: {Number(sib.rightLegPv || 0).toLocaleString('en-IN')}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>

                      {/* Brown Curved Branches from Focused Sibling (Left or Right) to its 2 Child Slots */}
                      <View style={styles.branchSvgWrap}>
                        <Svg width={540} height={46} viewBox="0 0 540 46">
                          <Path
                            d={`M ${isFocusedLeft ? 130 : 410} 0 C ${isFocusedLeft ? 130 : 410} 24, 130 20, 130 46`}
                            stroke="#78350F"
                            strokeWidth="4"
                            fill="none"
                            strokeLinecap="round"
                          />
                          <Path
                            d={`M ${isFocusedLeft ? 130 : 410} 0 C ${isFocusedLeft ? 130 : 410} 24, 410 20, 410 46`}
                            stroke="#78350F"
                            strokeWidth="4"
                            fill="none"
                            strokeLinecap="round"
                          />
                        </Svg>
                      </View>
                    </View>
                  );
                })() : (
                  <>
                    {Boolean(referredByName) && (
                      <View style={{ alignItems: 'center' }}>
                        <View style={styles.bossPill}>
                          <Text style={styles.bossPillText}>REFERRED BY: {referredByName}</Text>
                        </View>
                        <View style={{ width: 3.5, height: 18, backgroundColor: '#78350F' }} />
                      </View>
                    )}
                    {/* Current Focused Root Node Card */}
                    <View style={styles.rootCard}>
                      <Text style={styles.rootTag}>ROOT (YOU)</Text>
                      <Text style={styles.rootTitle}>{focusedNode.businessName}</Text>
                      <Text style={styles.rootSub}>
                        {focusedNode.contactPerson} • PIN {focusedNode.primaryPincode}
                      </Text>
                      <View style={styles.rootStatsRow}>
                        <Text style={styles.rootStatText}>Sales: {formatINR(focusedNode.totalSales)}</Text>
                        <Text style={styles.rootStatText}>Stock: {formatINR(focusedNode.totalStockPurchased)}</Text>
                      </View>
                    </View>

                    {/* Curved Brown Branch Connectors */}
                    <View style={styles.branchSvgWrap}>
                      <Svg width={540} height={46} viewBox="0 0 540 46">
                        <Path
                          d="M 270 0 L 270 15 C 270 30, 130 22, 130 46"
                          stroke="#78350F"
                          strokeWidth="4"
                          fill="none"
                          strokeLinecap="round"
                        />
                        <Path
                          d="M 270 0 L 270 15 C 270 30, 410 22, 410 46"
                          stroke="#78350F"
                          strokeWidth="4"
                          fill="none"
                          strokeLinecap="round"
                        />
                      </Svg>
                    </View>
                  </>
                )}

                {/* Side-by-Side Left & Right Branch Cards */}
                <View style={styles.branchesRow}>
                  <View style={{ width: 260 }}>{renderBranchCard(focusedNode.left, 'LEFT')}</View>
                  <View style={{ width: 260 }}>{renderBranchCard(focusedNode.right, 'RIGHT')}</View>
                </View>
              </View>
            </View>
          </ScrollView>
        </>
      )}

      {/* Refer & Onboard Modal */}
      <Modal visible={Boolean(onboardModal)} transparent animationType="slide" onRequestClose={() => setOnboardModal(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeaderCentered}>
              <Text style={styles.modalTitle}>Refer &amp; Onboard {onboardModal?.position} Distributor</Text>
              <Text style={styles.modalSub}>
                Placing under {onboardModal?.targetSponsor?.businessName} ({onboardModal?.position} branch)
              </Text>
              <TouchableOpacity style={styles.modalCloseAbs} onPress={() => setOnboardModal(null)}>
                <Ionicons name="close" size={20} color="#475569" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 460 }} showsVerticalScrollIndicator={false}>
              <View style={styles.mandatoryBanner}>
                <Text style={styles.mandatoryBannerText}>
                  Mandatory Basic Investment: ₹25,000 — The referred distributor will select ₹25,000+ worth of products from our Central Warehouse to activate their hub.
                </Text>
              </View>

              <Text style={styles.inputLabel}>New Hub Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Salem Atomy Regional Hub"
                placeholderTextColor="#94A3B8"
                value={form.businessName}
                onChangeText={(v) => setForm({ ...form, businessName: v })}
              />

              <Text style={styles.inputLabel}>Distributor Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="Full Name"
                placeholderTextColor="#94A3B8"
                value={form.contactPerson}
                onChangeText={(v) => setForm({ ...form, contactPerson: v })}
              />

              <Text style={styles.inputLabel}>Email Address *</Text>
              <TextInput
                style={styles.input}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="distributor@email.com"
                placeholderTextColor="#94A3B8"
                value={form.email}
                onChangeText={(v) => setForm({ ...form, email: v })}
              />

              <Text style={styles.inputLabel}>Phone Number *</Text>
              <TextInput
                style={styles.input}
                keyboardType="phone-pad"
                placeholder="10-digit mobile"
                placeholderTextColor="#94A3B8"
                value={form.phone}
                onChangeText={(v) => setForm({ ...form, phone: v })}
              />

              <Text style={styles.inputLabel}>Assigned 6-Digit PIN Code *</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                maxLength={6}
                placeholder="e.g. 636001"
                placeholderTextColor="#94A3B8"
                value={form.primaryPincode}
                onChangeText={(v) => setForm({ ...form, primaryPincode: v.replace(/\D/g, '').slice(0, 6) })}
              />
              {pinAreaInfo.loading && (
                <Text style={{ fontSize: 11.5, color: COLORS.primary, fontWeight: '600', marginTop: 3 }}>
                  Looking up PIN area...
                </Text>
              )}
              {!pinAreaInfo.loading && Boolean(pinAreaInfo.text) && (
                <Text style={{ fontSize: 11.5, color: '#15803D', fontWeight: '600', marginTop: 3 }}>
                  Area: {pinAreaInfo.text}
                </Text>
              )}
              {!pinAreaInfo.loading && Boolean(pinAreaInfo.error) && (
                <Text style={{ fontSize: 11.5, color: '#DC2626', fontWeight: '600', marginTop: 3 }}>
                  {pinAreaInfo.error}
                </Text>
              )}

              <View style={styles.row2}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>City</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="City"
                    placeholderTextColor="#94A3B8"
                    value={form.city}
                    onChangeText={(v) => setForm({ ...form, city: v })}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>State</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="State"
                    placeholderTextColor="#94A3B8"
                    value={form.state}
                    onChangeText={(v) => setForm({ ...form, state: v })}
                  />
                </View>
              </View>

              <View style={styles.row2}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Commission Rate (%)</Text>
                  <TextInput style={[styles.input, styles.readOnlyInput]} editable={false} value="7.5%" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Security Deposit / Investment</Text>
                  <TextInput style={[styles.input, styles.readOnlyInput]} editable={false} value="₹25,000" />
                </View>
              </View>

              <Text style={styles.inputLabel}>Portal Password (Optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="Default: Admin@123"
                placeholderTextColor="#94A3B8"
                value={form.password}
                onChangeText={(v) => setForm({ ...form, password: v })}
              />
              <Text style={styles.fieldHint}>
                Sent securely in the invitation email for login access to the Logistics Console.
              </Text>

              <Text style={styles.inputLabel}>Hub Address</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter address"
                placeholderTextColor="#94A3B8"
                value={form.hubAddress}
                onChangeText={(v) => setForm({ ...form, hubAddress: v })}
              />

              <View style={styles.inviteNoteBox}>
                <Ionicons name="checkmark-circle" size={16} color={COLORS.primary} />
                <Text style={styles.inviteNoteText}>
                  Automatically sends onboarding invitation email &amp; login portal link.
                </Text>
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setOnboardModal(null)}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
                  onPress={handleOnboardSubmit}
                  disabled={submitting}
                >
                  <Text style={styles.submitBtnText}>
                    {submitting ? 'Onboarding...' : `Onboard on ${onboardModal?.position} Branch`}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
      {/* Branch Search Modal */}
      <Modal visible={showSearchModal} animationType="fade" transparent onRequestClose={() => setShowSearchModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Find Distributor Branch</Text>
              <TouchableOpacity onPress={() => setShowSearchModal(false)}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>
            <Text style={styles.inputLabel}>Distributor / Hub Name</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Krishnapuram or Munusamy"
              placeholderTextColor="#94A3B8"
              value={searchName}
              onChangeText={setSearchName}
            />
            <Text style={styles.inputLabel}>PIN Code</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 635202"
              placeholderTextColor="#94A3B8"
              keyboardType="number-pad"
              maxLength={6}
              value={searchPincode}
              onChangeText={setSearchPincode}
            />
            <TouchableOpacity
              style={styles.submitBtn}
              onPress={() => {
                if (!searchName.trim() && !searchPincode.trim()) {
                  onToast && onToast('Please enter Distributor Name or PIN Code', 'error');
                  return;
                }
                const found = findBranchByDetails(root, searchName, searchPincode);
                if (found) {
                  setFocusedId(found.distributorId);
                  setShowSearchModal(false);
                  onToast && onToast(`Found ${found.businessName} (PIN ${found.primaryPincode})`, 'success');
                } else {
                  onToast && onToast('No matching branch found in your tree', 'error');
                }
              }}
            >
              <Text style={styles.submitBtnText}>Go to Branch</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 14, paddingBottom: 110, gap: 14 },
  header: { gap: 4 },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.primary },
  subtitle: { fontSize: 12.5, color: '#475569', lineHeight: 18 },
  referredByRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  referredByText: { fontSize: 12.5, fontWeight: '700', color: COLORS.primary },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  kpiLabel: { fontSize: 11.5, color: '#64748B', fontWeight: '600' },
  kpiValue: { fontSize: 17, fontWeight: '800', color: '#0F172A', marginTop: 4 },
  loadingBox: { padding: 36, alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 13, color: '#64748B' },
  navBar: { flexDirection: 'row', gap: 10 },
  stickyExplorerWrap: {
    backgroundColor: '#F8FAFC',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    marginHorizontal: -14,
    paddingHorizontal: 14,
    zIndex: 20,
  },
  explorerBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  breadcrumbsScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: 8,
  },
  backRootBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#08267E',
    backgroundColor: '#FFFFFF',
  },
  backRootBtnText: { fontSize: 11.5, fontWeight: '800', color: '#08267E' },
  crumbSep: { fontSize: 12, fontWeight: '700', color: '#94A3B8' },
  crumbBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
  },
  crumbBtnActive: { backgroundColor: '#08267E' },
  crumbBtnText: { fontSize: 11.5, fontWeight: '700', color: '#334155' },
  crumbBtnTextActive: { color: '#FFFFFF' },
  explorerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  searchTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#08267E',
  },
  searchTriggerText: { fontSize: 11.5, fontWeight: '700', color: '#FFFFFF' },
  zoomIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  navBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  bossPill: {
    alignSelf: 'center',
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  bossPillText: { fontSize: 11.5, fontWeight: '700', color: COLORS.primary },
  zoomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  zoomLabel: { fontSize: 12, fontWeight: '700', color: '#475569' },
  zoomBtns: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  zoomBtn: {
    width: 28,
    height: 28,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomResetBtn: {
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomResetText: { fontSize: 11.5, fontWeight: '700', color: COLORS.primary },
  treeCanvasScroll: { paddingVertical: 4 },
  treeCanvas: { overflow: 'hidden' },
  rootCard: {
    backgroundColor: '#08267E',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    width: 300,
    alignSelf: 'center',
  },
  rootTag: { fontSize: 10.5, fontWeight: '800', color: '#FDE68A', letterSpacing: 0.6 },
  rootTitle: { fontSize: 17, fontWeight: '800', color: '#FFFFFF', marginTop: 4, textAlign: 'center' },
  rootSub: { fontSize: 12, color: '#DBEAFE', marginTop: 2 },
  rootStatsRow: { flexDirection: 'row', gap: 14, marginTop: 10 },
  rootStatText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  branchSvgWrap: { height: 46, width: 540 },
  branchesRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 20 },
  fullTreeHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  branchCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 14,
    gap: 6,
  },
  branchCardOpen: { borderStyle: 'dashed', alignItems: 'center' },
  branchTag: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  branchOpenTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  branchOpenSub: { fontSize: 12, color: '#475569', textAlign: 'center', lineHeight: 17 },
  onboardBtn: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 9,
  },
  onboardBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  branchHubName: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  branchMeta: { fontSize: 12.5, color: '#475569' },
  branchMetricsRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  branchMetricBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  branchMetricLabel: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  branchMetricVal: { fontSize: 13.5, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  branchSubMeta: { fontSize: 11.5, color: '#475569', fontWeight: '600', marginTop: 4 },
  siblingCard: {
    width: 260,
    borderRadius: 12,
    padding: 12,
  },
  branchActionsRow: { flexDirection: 'column', gap: 8, marginTop: 6 },
  branchPrimaryBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
  },
  branchPrimaryBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  branchOutlineBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  branchOutlineBtnText: { color: '#0F172A', fontSize: 12, fontWeight: '700' },
  fullTreeBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  fullTreeTitle: { fontSize: 15, fontWeight: '800', color: COLORS.primary },
  fullTreeSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  miniNodeWrap: { alignItems: 'center', marginHorizontal: 6 },
  miniNodeCard: {
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minWidth: 150,
    alignItems: 'center',
  },
  miniNodeTag: { fontSize: 10, fontWeight: '800' },
  miniNodeTitle: { fontSize: 12.5, fontWeight: '800', marginTop: 2 },
  miniNodeMeta: { fontSize: 11, marginTop: 2 },
  miniChildrenRow: { flexDirection: 'row', marginTop: 12, gap: 10 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    maxHeight: '90%',
  },
  modalHeaderCentered: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    marginBottom: 12,
    position: 'relative',
  },
  modalCloseAbs: { position: 'absolute', right: 0, top: 0, padding: 4 },
  modalTitle: { fontSize: 16, fontWeight: '800', color: COLORS.primary, textAlign: 'center' },
  modalSub: { fontSize: 12, color: '#64748B', textAlign: 'center', marginTop: 3 },
  mandatoryBanner: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  mandatoryBannerText: { fontSize: 12, color: '#92400E', lineHeight: 17, fontWeight: '600' },
  inputLabel: { fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4, marginTop: 8 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13.5,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  readOnlyInput: { backgroundColor: '#F8FAFC', color: COLORS.primary, fontWeight: '700' },
  row2: { flexDirection: 'row', gap: 10 },
  fieldHint: { fontSize: 11, color: '#64748B', marginTop: 3 },
  inviteNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 10,
    padding: 10,
    marginTop: 12,
  },
  inviteNoteText: { flex: 1, fontSize: 12, fontWeight: '600', color: COLORS.primary },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 16, marginBottom: 10 },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 13.5, fontWeight: '700', color: '#475569' },
  submitBtn: {
    flex: 2,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  submitBtnText: { fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' },
  inspectGrid: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  inspectBox: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  inspectLabel: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  inspectVal: { fontSize: 14, fontWeight: '800', color: COLORS.primary, marginTop: 3 },
  backToTreeBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  backToTreeText: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  detailHeaderCard: {
    backgroundColor: '#08267E',
    borderRadius: 14,
    padding: 16,
    gap: 4,
  },
  detailBranchTag: { fontSize: 10.5, fontWeight: '800', color: '#FDE68A', letterSpacing: 0.6 },
  detailHubTitle: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  detailHubSub: { fontSize: 12.5, color: '#DBEAFE' },
  detailContactBox: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.18)',
    gap: 3,
  },
  detailContactText: { fontSize: 12, color: '#E2E8F0' },
  detailSectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  inspectSectionTitle: { fontSize: 13, fontWeight: '800', color: '#0F172A', marginBottom: 6 },
  inspectEmpty: { fontSize: 12, color: '#64748B', fontStyle: 'italic' },
  inspectListRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  inspectRowLeft: { fontSize: 12, color: '#334155', flex: 1 },
  inspectRowRight: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
});
