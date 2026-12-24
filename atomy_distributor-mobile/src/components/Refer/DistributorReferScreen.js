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
  Platform,
  PanResponder,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { COLORS } from '../../constants/theme';
import { fetchReferralTree, referOnboardDistributor } from '../../services/distributorApi';

const formatINR = (val) =>
  `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function countNetworkStats(node) {
  if (!node) return { nodes: 0, sales: 0, stock: 0, pv: 0 };
  const l = countNetworkStats(node.left);
  const r = countNetworkStats(node.right);
  return {
    nodes: 1 + l.nodes + r.nodes,
    sales: Number(node.totalSales || 0) + l.sales + r.sales,
    stock: Number(node.totalStockPurchased || 0) + l.stock + r.stock,
    pv: Number(node.personalPv || 0) + l.pv + r.pv,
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

function attachDemoBranches(rootNode) {
  if (!rootNode) return rootNode;
  const makeDemoNode = (id, name, person, pin, city, pos, sales, stock, ordersCount) => ({
    distributorId: id,
    businessName: name,
    contactPerson: person,
    primaryPincode: pin,
    city,
    treePosition: pos,
    totalSales: sales,
    totalStockPurchased: stock,
    ordersCount,
    stockOrdersCount: 1,
    downlineCount: 0,
    recentOrders: [
      {
        orderId: `ORD-DEMO-${pin}`,
        customerName: `${person} Customer`,
        createdAt: new Date().toISOString(),
        orderStatus: 'DELIVERED',
        totalAmount: sales,
      },
    ],
    recentPurchases: [
      {
        purchaseOrderId: `PO-${pin}`,
        purchasedAt: new Date().toISOString(),
        paymentMethod: 'ONLINE_UPI',
        itemCount: 5,
        totalAmount: stock,
      },
    ],
    left: null,
    right: null,
  });

  const leftSamples = [
    ['DEMO-L1', 'Dharmapuri Central Hub', 'Arun Kumar', '635203', 'Dharmapuri', 'LEFT', 42500, 25000, 6],
    ['DEMO-L2', 'Palacode Atomy Hub', 'Karthik S', '635204', 'Palacode', 'RIGHT', 31800, 25000, 4],
    ['DEMO-L3', 'Pennagaram Atomy Hub', 'Vignesh R', '635205', 'Pennagaram', 'LEFT', 19400, 25000, 3],
    ['DEMO-L4', 'Harur Atomy Hub', 'Sathish M', '635206', 'Harur', 'RIGHT', 27600, 25000, 5],
    ['DEMO-L5', 'Pappireddipatti Hub', 'Prakash V', '635207', 'Pappireddipatti', 'LEFT', 15200, 25000, 2],
    ['DEMO-L6', 'Karimangalam Hub', 'Deepak N', '635208', 'Karimangalam', 'RIGHT', 22900, 25000, 4],
    ['DEMO-L7', 'Kaveripattinam Hub', 'Suresh B', '635209', 'Kaveripattinam', 'LEFT', 34100, 25000, 5],
    ['DEMO-L8', 'Pochampalli Hub', 'Manoj K', '635210', 'Pochampalli', 'RIGHT', 18700, 25000, 3],
    ['DEMO-L9', 'Uthangarai Hub', 'Ramesh P', '635211', 'Uthangarai', 'LEFT', 26300, 25000, 4],
    ['DEMO-L10', 'Bargur Atomy Hub', 'Ganesh T', '635212', 'Bargur', 'RIGHT', 14800, 25000, 2],
  ].map((a) => makeDemoNode(...a));

  const rightSamples = [
    ['DEMO-R1', 'Vaniyambadi Atomy Hub', 'Imran Khan', '635652', 'Vaniyambadi', 'LEFT', 38400, 25000, 6],
    ['DEMO-R2', 'Ambur Atomy Hub', 'Senthil R', '635653', 'Ambur', 'RIGHT', 29500, 25000, 5],
    ['DEMO-R3', 'Jolarpettai Hub', 'Naveen Raj', '635654', 'Jolarpettai', 'LEFT', 21200, 25000, 3],
    ['DEMO-R4', 'Natrampalli Hub', 'Murugan K', '635655', 'Natrampalli', 'RIGHT', 16900, 25000, 2],
    ['DEMO-R5', 'Gudiyatham Hub', 'Balaji S', '635656', 'Gudiyatham', 'LEFT', 33200, 25000, 5],
    ['DEMO-R6', 'Pernambut Hub', 'Saravanan D', '635657', 'Pernambut', 'RIGHT', 18400, 25000, 3],
    ['DEMO-R7', 'Katpadi Atomy Hub', 'Lokesh M', '635658', 'Katpadi', 'LEFT', 44100, 25000, 7],
    ['DEMO-R8', 'Vellore Fort Hub', 'Harish V', '635659', 'Vellore', 'RIGHT', 36700, 25000, 6],
    ['DEMO-R9', 'Ranipet Atomy Hub', 'Dinesh B', '635660', 'Ranipet', 'LEFT', 24800, 25000, 4],
    ['DEMO-R10', 'Arcot Atomy Hub', 'Yogesh P', '635661', 'Arcot', 'RIGHT', 19300, 25000, 3],
  ].map((a) => makeDemoNode(...a));

  const buildBinaryFromList = (anchor, list) => {
    if (!anchor || (anchor.left && anchor.right)) return;
    const queue = [anchor];
    let idx = 0;
    while (queue.length > 0 && idx < list.length) {
      const curr = queue.shift();
      if (!curr.left && idx < list.length) {
        const n = list[idx++];
        n.treePosition = 'LEFT';
        curr.left = n;
        queue.push(n);
      } else if (curr.left) {
        queue.push(curr.left);
      }
      if (!curr.right && idx < list.length) {
        const n = list[idx++];
        n.treePosition = 'RIGHT';
        curr.right = n;
        queue.push(n);
      } else if (curr.right) {
        queue.push(curr.right);
      }
    }
  };

  const recalcCounts = (n) => {
    if (!n) return 0;
    const c = (n.left ? 1 + recalcCounts(n.left) : 0) + (n.right ? 1 + recalcCounts(n.right) : 0);
    n.downlineCount = c;
    return c;
  };

  const cloned = JSON.parse(JSON.stringify(rootNode));
  if (cloned.left && !cloned.left.left && !cloned.left.right) {
    buildBinaryFromList(cloned.left, leftSamples);
  }
  if (cloned.right && !cloned.right.left && !cloned.right.right) {
    buildBinaryFromList(cloned.right, rightSamples);
  }
  recalcCounts(cloned);
  return cloned;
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
  const [detailPeriod, setDetailPeriod] = useState('ALL');
  const [onboardModal, setOnboardModal] = useState(null);
  const { width: windowWidth } = useWindowDimensions();
  const [treeZoom, setTreeZoom] = useState(0.68);
  const [treeContentHeight, setTreeContentHeight] = useState(460);
  const [viewportWidth, setViewportWidth] = useState(Math.max(300, windowWidth - 28));
  const [autoPan, setAutoPan] = useState({ x: 0, y: 12 });
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const dragOffsetRef = React.useRef({ x: 0, y: 0 });
  const dragStartRef = React.useRef({ x: 0, y: 0 });
  const mapViewportRef = React.useRef(null);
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

  const panResponder = React.useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (evt, gs) => {
        if (evt?.nativeEvent?.touches && evt.nativeEvent.touches.length >= 2) return false;
        return Math.abs(gs.dx) > 5 || Math.abs(gs.dy) > 5;
      },
      onPanResponderGrant: () => {
        dragStartRef.current = { ...dragOffsetRef.current };
      },
      onPanResponderMove: (_, gs) => {
        const next = {
          x: Math.max(-420, Math.min(420, dragStartRef.current.x + gs.dx)),
          y: Math.max(-420, Math.min(320, dragStartRef.current.y + gs.dy)),
        };
        dragOffsetRef.current = next;
        setDragOffset(next);
      },
    })
  ).current;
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
      const enriched = res?.root ? { ...res, root: attachDemoBranches(res.root) } : res;
      setTreeData(enriched);
      if (enriched?.root?.distributorId) {
        setFocusedId((prev) => prev || enriched.root.distributorId);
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

  const leftStats = useMemo(() => countNetworkStats(root?.left), [root]);
  const rightStats = useMemo(() => countNetworkStats(root?.right), [root]);

  const treeLayoutMeta = useMemo(() => {
    const levelCenters = [0];
    for (let i = 0; i < focusedPath.length - 1; i++) {
      const pNode = focusedPath[i];
      const cNode = focusedPath[i + 1];
      const isChildLeft = pNode?.left?.distributorId === cNode?.distributorId;
      levelCenters.push(levelCenters[i] + (isChildLeft ? -140 : 140));
    }
    const minX = Math.min(...levelCenters) - 270;
    const maxX = Math.max(...levelCenters) + 270;
    const canvasBaseWidth = Math.max(540, maxX - minX);
    const rootLeftOffset = -270 - minX;
    return { levelCenters, minX, canvasBaseWidth, rootLeftOffset };
  }, [focusedPath]);

  const focusBranch = useCallback((targetId) => {
    if (!targetId) return;
    dragOffsetRef.current = { x: 0, y: 0 };
    setDragOffset({ x: 0, y: 0 });
    setFocusedId(targetId);
  }, []);

  const currentFocusNode = focusedPath[focusedPath.length - 1] || null;

  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const el = mapViewportRef.current;
    if (!el || typeof el.addEventListener !== 'function') return undefined;

    let wheelAccum = 0;
    let lastStepTs = 0;

    const onTreeWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();

      let targetId = null;
      const cardEl = e.target && e.target.closest ? e.target.closest('[data-branch-id]') : null;
      if (cardEl) {
        targetId = cardEl.getAttribute('data-branch-id');
      }

      if (!targetId && currentFocusNode) {
        const rect = el.getBoundingClientRect();
        const isLeftHalf = e.clientX < rect.left + rect.width / 2;
        const sideNode = isLeftHalf ? currentFocusNode?.left : currentFocusNode?.right;
        if (sideNode?.distributorId) {
          targetId = sideNode.distributorId;
        }
      }

      const targetPath = targetId && root ? findPathToNode(root, targetId) : null;
      const targetNode = targetPath ? targetPath[targetPath.length - 1] : null;
      const targetHasChildren = Boolean(targetNode && (targetNode.left || targetNode.right));

      const canStepDown = Boolean(targetId && targetHasChildren);
      const canStepUp = focusedPath.length > 1;

      if ((e.deltaY < 0 && !canStepUp) || (e.deltaY > 0 && !canStepDown)) {
        wheelAccum = 0;
        return;
      }

      const now = Date.now();
      if (now - lastStepTs < 380) {
        wheelAccum = 0;
        return;
      }

      if ((e.deltaY > 0 && wheelAccum < 0) || (e.deltaY < 0 && wheelAccum > 0)) {
        wheelAccum = 0;
      }
      wheelAccum += e.deltaY;

      if (wheelAccum >= 45 && canStepDown) {
        lastStepTs = now;
        wheelAccum = 0;
        focusBranch(targetId);
      } else if (wheelAccum <= -45 && canStepUp) {
        lastStepTs = now;
        wheelAccum = 0;
        const parentId = focusedPath[focusedPath.length - 2].distributorId;
        focusBranch(parentId);
      }
    };

    el.addEventListener('wheel', onTreeWheel, { passive: false });
    return () => el.removeEventListener('wheel', onTreeWheel);
  }, [focusedPath, focusedId, root, currentFocusNode, focusBranch]);

  useEffect(() => {
    const { levelCenters, minX, canvasBaseWidth } = treeLayoutMeta;
    const activeCenterLocal = levelCenters[levelCenters.length - 1] - minX;
    const targetX =
      focusedPath.length <= 1
        ? Math.round((viewportWidth - canvasBaseWidth * treeZoom) / 2)
        : Math.round(viewportWidth / 2 - activeCenterLocal * treeZoom);
    const viewportHeight = 500;
    const targetY =
      focusedPath.length <= 1
        ? 12
        : Math.min(12, Math.round(viewportHeight - treeContentHeight * treeZoom - 16));
    setAutoPan({ x: targetX, y: targetY });
  }, [focusedId, focusedPath.length, treeLayoutMeta, viewportWidth, treeZoom, treeContentHeight]);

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

  const renderBranchCard = (childNode, position, parentSponsor, activeChild) => {
    const isLeft = position === 'LEFT';
    const accent = isLeft ? '#2563EB' : '#059669';
    const bgTint = isLeft ? '#F8FAFF' : '#F4FBF8';
    const isActiveBranch = Boolean(childNode && activeChild && childNode.distributorId === activeChild.distributorId);
    const isCollapsedSibling = Boolean(activeChild && !isActiveBranch);

    if (!childNode) {
      if (isCollapsedSibling) {
        return (
          <View style={[styles.collapsedSiblingCard, { borderColor: '#CBD5E1', borderStyle: 'dashed', backgroundColor: '#F8FAFC' }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={[styles.branchTag, { color: accent }]}>{position} • OPEN</Text>
              <Text style={{ fontSize: 11, color: '#64748B', fontWeight: '700' }}>Vacant</Text>
            </View>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#475569', marginTop: 4 }}>Open {isLeft ? 'Left' : 'Right'} Slot</Text>
            {!isReadOnly && (
              <TouchableOpacity
                style={[styles.onboardBtn, { backgroundColor: accent, marginTop: 8, alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: 12 }]}
                onPress={() => openOnboardModal(parentSponsor, position)}
                activeOpacity={0.85}
              >
                <Ionicons name="person-add" size={13} color="#FFFFFF" />
                <Text style={[styles.onboardBtnText, { fontSize: 11.5 }]}>Refer &amp; Onboard</Text>
              </TouchableOpacity>
            )}
          </View>
        );
      }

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
              onPress={() => openOnboardModal(parentSponsor, position)}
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

    if (isCollapsedSibling) {
      return (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => focusBranch(childNode.distributorId)}
          style={[styles.collapsedSiblingCard, { borderColor: '#CBD5E1', backgroundColor: '#FFFFFF' }]}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={[styles.branchTag, { color: accent }]}>{position}</Text>
            <Text style={{ fontSize: 11, color: '#64748B', fontWeight: '700' }}>PIN {childNode.primaryPincode}</Text>
          </View>
          <Text style={{ fontSize: 14, fontWeight: '800', color: '#0F172A', marginTop: 4 }} numberOfLines={1}>
            {childNode.businessName}
          </Text>
          <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }} numberOfLines={1}>
            {childNode.contactPerson} • {childBranches}/2 branches
          </Text>
        </TouchableOpacity>
      );
    }

    return (
      <View
        style={[
          styles.branchCard,
          {
            borderColor: accent,
            borderWidth: isActiveBranch ? 2 : 1.5,
            backgroundColor: bgTint,
          },
        ]}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
          <Text style={[styles.branchTag, { color: accent }]}>
            {position} BRANCH{isActiveBranch ? ' • ACTIVE' : ''}
          </Text>
          <Text style={{ fontSize: 11, fontWeight: '700', color: '#64748B' }}>PIN {childNode.primaryPincode}</Text>
        </View>
        <Text style={styles.branchHubName}>{childNode.businessName}</Text>
        <Text style={styles.branchMeta}>
          {childNode.contactPerson} • {childNode.city || 'Regional Hub'}
        </Text>

        <View style={styles.branchMetricsRow}>
          <View style={styles.branchMetricBox}>
            <Text style={styles.branchMetricLabel}>Hub Sales ({childNode.ordersCount ?? childNode.totalOrders ?? 0})</Text>
            <Text style={styles.branchMetricVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {formatINR(childNode.totalSales)}
            </Text>
          </View>
          <View style={styles.branchMetricBox}>
            <Text style={styles.branchMetricLabel}>Stock Bought ({childNode.stockOrdersCount || 0})</Text>
            <Text style={styles.branchMetricVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {formatINR(childNode.totalStockPurchased)}
            </Text>
          </View>
        </View>

        <Text style={styles.branchSubMeta}>
          Personal PV: {Number(childNode.personalPv || 0).toLocaleString('en-IN')} PV • Direct: {childBranches}/2
        </Text>

        <View style={styles.branchActionsRow}>
          <TouchableOpacity
            style={[styles.branchPrimaryBtn, { backgroundColor: accent }]}
            onPress={() => focusBranch(childNode.distributorId)}
            activeOpacity={0.85}
          >
            <Ionicons name="chevron-down" size={14} color="#FFFFFF" />
            <Text style={styles.branchPrimaryBtnText} numberOfLines={1}>
              {isActiveBranch ? 'Focused Branch' : `Explore 2 Branches (${childBranches}/2)`}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.branchOutlineBtn}
            onPress={() => {
              setDetailPeriod('ALL');
              setInspectNode({ node: childNode, position });
            }}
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

    const matchesDetailPeriod = (rawDate) => {
      if (detailPeriod === 'ALL') return true;
      if (!rawDate) return true;
      const d = new Date(rawDate);
      if (isNaN(d.getTime())) return true;
      const now = new Date();
      const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      if (detailPeriod === 'TODAY') return d.getTime() >= startToday;
      if (detailPeriod === 'WEEK') return d.getTime() >= startToday - 7 * 86400000;
      if (detailPeriod === 'MONTH') return d.getTime() >= new Date(now.getFullYear(), now.getMonth(), 1).getTime();
      return true;
    };

    const filteredSales = recentSales.filter((o) => matchesDetailPeriod(o.createdAt));
    const filteredStock = recentStock.filter((s) => matchesDetailPeriod(s.purchasedAt || s.createdAt));
    const filteredSalesSum = filteredSales.reduce((acc, o) => acc + Number(o.totalAmount ?? o.amount ?? 0), 0);
    const filteredStockSum = filteredStock.reduce((acc, s) => acc + Number(s.totalAmount ?? s.amount ?? 0), 0);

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

        {/* Hub & Distributor Details Card Above KPIs */}
        <View style={styles.detailHeaderCard}>
          <Text style={styles.detailBranchTag}>{branchPos || hub?.treePosition || 'DOWNLINE'} BRANCH</Text>
          <Text style={styles.detailHubTitle}>{hub?.businessName}</Text>
          <Text style={styles.detailHubSub}>
            Hub ID: {hub?.ficdId || hub?.distributorId} • {hub?.contactPerson} • PIN {hub?.primaryPincode}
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

        {/* Period Filter Above Customer Sales & Stock */}
        <View style={styles.detailSectionCard}>
          <Text style={{ fontSize: 12, fontWeight: '800', color: '#334155', marginBottom: 8 }}>Filter by Period</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {[
              { id: 'ALL', label: 'All Time' },
              { id: 'TODAY', label: 'Today' },
              { id: 'WEEK', label: 'Last 7 Days' },
              { id: 'MONTH', label: 'This Month' },
            ].map((p) => {
              const active = detailPeriod === p.id;
              return (
                <TouchableOpacity
                  key={p.id}
                  onPress={() => setDetailPeriod(p.id)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: active ? COLORS.primary : '#CBD5E1',
                    backgroundColor: active ? COLORS.primary : '#FFFFFF',
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#FFFFFF' : '#334155' }}>
                    {p.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.detailSectionCard}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <Text style={styles.inspectSectionTitle}>Recent Customer Sales ({filteredSales.length})</Text>
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#15803D' }}>{formatINR(filteredSalesSum)}</Text>
          </View>
          {filteredSales.length === 0 ? (
            <Text style={styles.inspectEmpty}>No customer sales recorded for this period.</Text>
          ) : (
            filteredSales.map((o) => {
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
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <Text style={styles.inspectSectionTitle}>Recent Warehouse Stock Deposits ({filteredStock.length})</Text>
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#047857' }}>{formatINR(filteredStockSum)}</Text>
          </View>
          {filteredStock.length === 0 ? (
            <Text style={styles.inspectEmpty}>No warehouse stock purchases for this period.</Text>
          ) : (
            filteredStock.map((s) => (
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

      {/* KPI Summary Grid (Matches Website) */}
      <View style={styles.kpiGrid}>
        <View style={[styles.kpiCard, { borderTopWidth: 3, borderTopColor: '#2563EB' }]}>
          <Text style={styles.kpiLabel}>LEFT BRANCH MEMBERS</Text>
          <Text style={styles.kpiValue}>{leftStats.nodes}</Text>
          <Text style={styles.kpiSubText} numberOfLines={1}>
            {root?.left ? root.left.businessName : 'No hub assigned'}
          </Text>
        </View>
        <View style={[styles.kpiCard, { borderTopWidth: 3, borderTopColor: '#059669' }]}>
          <Text style={styles.kpiLabel}>RIGHT BRANCH MEMBERS</Text>
          <Text style={styles.kpiValue}>{rightStats.nodes}</Text>
          <Text style={styles.kpiSubText} numberOfLines={1}>
            {root?.right ? root.right.businessName : 'No hub assigned'}
          </Text>
        </View>
        <View style={[styles.kpiCard, { borderTopWidth: 3, borderTopColor: '#7C3AED' }]}>
          <Text style={styles.kpiLabel}>LEFT BRANCH SALES</Text>
          <Text style={[styles.kpiValue, { color: '#0F172A' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
            {formatINR(leftStats.sales)}
          </Text>
          <Text style={[styles.kpiSubPill, { color: '#7C3AED', backgroundColor: '#F5F3FF' }]} numberOfLines={1}>
            Left PV: {Number(root?.leftLegPv ?? leftStats.pv).toLocaleString('en-IN')} PV
          </Text>
        </View>
        <View style={[styles.kpiCard, { borderTopWidth: 3, borderTopColor: '#D97706' }]}>
          <Text style={styles.kpiLabel}>RIGHT BRANCH SALES</Text>
          <Text style={[styles.kpiValue, { color: '#059669' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
            {formatINR(rightStats.sales)}
          </Text>
          <Text style={[styles.kpiSubPill, { color: '#B45309', backgroundColor: '#FFFBEB' }]} numberOfLines={1}>
            Right PV: {Number(root?.rightLegPv ?? rightStats.pv).toLocaleString('en-IN')} PV
          </Text>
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
                  onPress={() => focusBranch(root.distributorId)}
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
                      onPress={() => focusBranch(node.distributorId)}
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

          {/* 2D Pannable & Pinch-Zoomable Map Viewport (Matches Website .dr-map-viewport) */}
          {(() => {
            const { levelCenters, minX, canvasBaseWidth, rootLeftOffset } = treeLayoutMeta;
            const panX = autoPan.x + dragOffset.x;
            const panY = autoPan.y + dragOffset.y;

            return (
              <View
                ref={mapViewportRef}
                style={styles.mapViewport}
                onLayout={(e) => {
                  const w = Math.floor(e?.nativeEvent?.layout?.width || 0);
                  if (w > 100 && Math.abs(w - viewportWidth) > 2) {
                    setViewportWidth(w);
                  }
                }}
                onTouchStart={handleTreeTouchStart}
                onTouchMove={handleTreeTouchMove}
                onTouchEnd={handleTreeTouchEnd}
                {...panResponder.panHandlers}
              >
                <View
                  style={[
                    styles.treeCanvas,
                    {
                      width: canvasBaseWidth * treeZoom,
                      height: treeContentHeight * treeZoom,
                      transform: [{ translateX: panX }, { translateY: panY }],
                    },
                  ]}
                >
                  <View
                    onLayout={(e) => {
                      const h = Math.ceil(e?.nativeEvent?.layout?.height || 0);
                      if (h > 100 && Math.abs(h - treeContentHeight) > 2) {
                        setTreeContentHeight(h);
                      }
                    }}
                    style={{
                      width: canvasBaseWidth,
                      ...(Platform.OS === 'web'
                        ? {
                            transform: [{ scale: treeZoom }],
                            transformOrigin: 'top left',
                          }
                        : {
                            transform: [
                              { translateX: -(canvasBaseWidth * (1 - treeZoom)) / 2 },
                              { translateY: -(treeContentHeight * (1 - treeZoom)) / 2 },
                              { scale: treeZoom },
                            ],
                          }),
                    }}
                  >
                    {/* Referred By Pill + Root Card (Always stays visible at top like website) */}
                    <View style={{ width: 540, marginLeft: rootLeftOffset }}>
                      {Boolean(referredByName) && (
                        <View style={{ alignItems: 'center' }}>
                          <View style={styles.bossPill}>
                            <Text style={styles.bossPillText}>REFERRED BY: {referredByName}</Text>
                          </View>
                          <View style={{ width: 3.5, height: 18, backgroundColor: '#78350F' }} />
                        </View>
                      )}

                      <TouchableOpacity
                        activeOpacity={0.9}
                        onPress={() => focusBranch(root.distributorId)}
                        style={styles.rootCard}
                      >
                        <Text style={styles.rootTag}>ROOT (YOU)</Text>
                        <Text style={styles.rootTitle}>{root.businessName}</Text>
                        <Text style={styles.rootSub}>
                          {root.contactPerson} • PIN {root.primaryPincode}
                        </Text>
                        <View style={styles.rootStatsRow}>
                          <Text style={styles.rootStatText}>
                            Personal: {Number(root.personalPv || 0).toLocaleString('en-IN')} PV
                          </Text>
                          <Text style={styles.rootStatText}>
                            L: {Number(root.leftLegPv ?? leftStats.pv).toLocaleString('en-IN')}
                          </Text>
                          <Text style={styles.rootStatText}>
                            R: {Number(root.rightLegPv ?? rightStats.pv).toLocaleString('en-IN')}
                          </Text>
                        </View>
                      </TouchableOpacity>

                      {/* Curved Brown Branch Connectors from Root to Level 1 */}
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
                    </View>

                    {/* Progressive Levels: Each focused branch grows its 2 child branches directly underneath */}
                    {focusedPath.map((levelParent, idx) => {
                      const activeChild = focusedPath[idx + 1] || null;
                      const levelOffset = levelCenters[idx] - 270 - minX;
                      const nextOffset = activeChild ? levelCenters[idx + 1] - 270 - minX : 0;

                      return (
                        <React.Fragment key={`${levelParent.distributorId}-${idx}`}>
                          <View style={[styles.branchesRow, { width: 540, marginLeft: levelOffset }]}>
                            <View style={{ width: 260 }}>
                              {renderBranchCard(levelParent.left, 'LEFT', levelParent, activeChild)}
                            </View>
                            <View style={{ width: 260 }}>
                              {renderBranchCard(levelParent.right, 'RIGHT', levelParent, activeChild)}
                            </View>
                          </View>

                          {activeChild && (
                            <View style={[styles.branchSvgWrap, { marginLeft: nextOffset }]}>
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
                          )}
                        </React.Fragment>
                      );
                    })}
                  </View>
                </View>
              </View>
            );
          })()}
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
  kpiLabel: { fontSize: 10.5, color: '#64748B', fontWeight: '700', letterSpacing: 0.3 },
  kpiValue: { fontSize: 17, fontWeight: '800', color: '#0F172A', marginTop: 4 },
  kpiSubText: { fontSize: 11, color: '#64748B', fontWeight: '600', marginTop: 4 },
  kpiSubPill: {
    alignSelf: 'flex-start',
    fontSize: 10.5,
    fontWeight: '700',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 5,
    overflow: 'hidden',
  },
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
  mapViewport: {
    height: 500,
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...(Platform.OS === 'web' ? { cursor: 'grab', userSelect: 'none', touchAction: 'none' } : {}),
  },
  treeCanvas: { position: 'relative' },
  rootCard: {
    backgroundColor: '#08267E',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    width: 340,
    alignSelf: 'center',
  },
  rootTag: { fontSize: 10.5, fontWeight: '800', color: '#FDE68A', letterSpacing: 0.6 },
  rootTitle: { fontSize: 17, fontWeight: '800', color: '#FFFFFF', marginTop: 4, textAlign: 'center' },
  rootSub: { fontSize: 12, color: '#DBEAFE', marginTop: 2 },
  rootStatsRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 12, rowGap: 4, marginTop: 10 },
  rootStatText: { fontSize: 11.5, fontWeight: '700', color: '#FFFFFF' },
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
  branchMetricVal: { fontSize: 11.5, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  branchSubMeta: { fontSize: 11.5, color: '#475569', fontWeight: '600', marginTop: 4 },
  collapsedSiblingCard: {
    width: 260,
    borderRadius: 12,
    borderWidth: 1,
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
