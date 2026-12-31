import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  GitBranch,
  UserPlus,
  Users,
  IndianRupee,
  Package,
  MapPin,
  Phone,
  Mail,
  ChevronDown,
  ArrowUp,
  Home,
  Eye,
  X,
  CheckCircle2,
  RefreshCw,
  ShoppingBag,
  Shield,
  ArrowLeft,
  ZoomIn,
  ZoomOut,
  Search,
} from 'lucide-react';
import {
  fetchReferralTree,
  referOnboardDistributor,
  fetchDistributorList,
} from '../../services/distributorService';
import '../Admin/FinanceSettlementPage.css';
import './DistributorReferPage.css';

function formatInr(val) {
  return Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatPv(val) {
  return `${Number(val || 0).toLocaleString('en-IN')} PV`;
}

function formatDate(raw) {
  if (!raw) return 'Recent';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function findPathToNode(node, targetId, acc = []) {
  if (!node) return null;
  const next = [...acc, node];
  if (node.distributorId === targetId) return next;
  if (node.left) {
    const l = findPathToNode(node.left, targetId, next);
    if (l) return l;
  }
  if (node.right) {
    const r = findPathToNode(node.right, targetId, next);
    if (r) return r;
  }
  return null;
}

export default function DistributorReferPage({
  distributor,
  isStandby = false,
  isLeaveLocked = false,
  superAdminBossMode = false,
  onToast,
}) {
  const [treeData, setTreeData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [focusedId, setFocusedId] = useState('');
  const [inspectNode, setInspectNode] = useState(null);
  const [detailPeriod, setDetailPeriod] = useState('ALL'); // ALL | TODAY | WEEK | MONTH | CUSTOM
  const [detailFromDate, setDetailFromDate] = useState('');
  const [detailToDate, setDetailToDate] = useState('');
  const [onboardModal, setOnboardModal] = useState(null); // { targetSponsor, position }
  const [submitting, setSubmitting] = useState(false);
  const [mobileZoom, setMobileZoom] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth <= 900 ? 0.5 : 1
  );
  const pinchRef = React.useRef({ initialDist: 0, initialZoom: 0.5 });
  const [pinAreaInfo, setPinAreaInfo] = useState({ loading: false, text: '', error: '' });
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
  const isReadOnly = isStandby || isLeaveLocked;

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth > 900) {
        setMobileZoom(1);
      } else {
        setMobileZoom((z) => (z === 1 ? 0.5 : z));
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleTreeTouchStart = (e) => {
    const t = e.touches;
    if (t && t.length === 2) {
      dragStartRef.current = null;
      pinchRef.current = {
        initialDist: Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY) || 1,
        initialZoom: mobileZoom,
      };
    } else if (t && t.length === 1 && e.target.closest('.dr-map-viewport') && !e.target.closest('button, input, a')) {
      dragStartRef.current = {
        x: t[0].clientX - mapDragOffset.x,
        y: t[0].clientY - mapDragOffset.y,
      };
    }
  };

  const handleTreeTouchMove = (e) => {
    const t = e.touches;
    if (t && t.length === 2 && pinchRef.current.initialDist > 0) {
      const dist = Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
      const next = Math.min(1.2, Math.max(0.42, Number((pinchRef.current.initialZoom * (dist / pinchRef.current.initialDist)).toFixed(2))));
      setMobileZoom(next);
    } else if (t && t.length === 1 && dragStartRef.current) {
      const rawX = t[0].clientX - dragStartRef.current.x;
      const rawY = t[0].clientY - dragStartRef.current.y;
      const maxX = Math.max(260, Math.ceil(Math.abs(autoMapPan.x)) + 180);
      const minY = -280;
      const maxY = Math.max(140, Math.ceil(-autoMapPan.y) + 40);
      setMapDragOffset({
        x: Math.max(-maxX, Math.min(maxX, rawX)),
        y: Math.max(minY, Math.min(maxY, rawY)),
      });
    }
  };

  const handleTreeTouchEnd = () => {
    pinchRef.current.initialDist = 0;
    dragStartRef.current = null;
  };

  const attachDemoBranches = (rootNode) => {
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
  };

  const loadTree = async () => {
    if (!distId) return;
    setLoading(true);
    try {
      const res = await fetchReferralTree(distId);
      if (superAdminBossMode && res?.root) {
        const selvaTree = { ...attachDemoBranches(res.root), treePosition: 'LEFT' };
        let centralRightTree = null;
        try {
          const allDists = await fetchDistributorList();
          const rightHub = Array.isArray(allDists)
            ? allDists.find((d) => String(d.referredByDistributorId || '').toUpperCase() === 'ATOMY-CENTRAL-HUB' && String(d.treePosition || '').toUpperCase() === 'RIGHT' && !['SUSPENDED', 'INACTIVE'].includes(String(d.status || '').toUpperCase()))
            : null;
          if (rightHub?.distributorId) {
            const rightRes = await fetchReferralTree(rightHub.distributorId).catch(() => null);
            if (rightRes?.root) {
              centralRightTree = { ...rightRes.root, treePosition: 'RIGHT' };
            }
          }
        } catch {}

        const bossRoot = {
          distributorId: 'ATOMY-CENTRAL-HUB',
          businessName: 'Atomy India Central Hub',
          contactPerson: 'Super Admin • Master Boss',
          primaryPincode: 'INDIA',
          city: 'Central HQ',
          treePosition: 'ROOT',
          totalSales: (selvaTree.totalSales || 0) + (centralRightTree?.totalSales || 0),
          totalStockPurchased: (selvaTree.totalStockPurchased || 0) + (centralRightTree?.totalStockPurchased || 0),
          downlineCount: 1 + (selvaTree.downlineCount || 0) + (centralRightTree ? 1 + (centralRightTree.downlineCount || 0) : 0),
          left: selvaTree,
          right: centralRightTree,
        };
        const wrapped = { ...res, root: bossRoot, referredBy: null };
        setTreeData(wrapped);
        setFocusedId((prev) => prev || bossRoot.distributorId);
      } else {
        const enriched = res?.root ? { ...res, root: attachDemoBranches(res.root) } : res;
        setTreeData(enriched);
        if (enriched?.root?.distributorId) {
          setFocusedId((prev) => prev || enriched.root.distributorId);
        }
      }
    } catch (err) {
      onToast && onToast(err.message || 'Failed to load referral tree', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTree();
  }, [distId]);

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

  const [showBranchSearch, setShowBranchSearch] = useState(false);
  const [searchName, setSearchName] = useState('');
  const [searchPincode, setSearchPincode] = useState('');
  const [highlightedNodeId, setHighlightedNodeId] = useState(null);
  const [mapDragOffset, setMapDragOffset] = useState({ x: 0, y: 0 });
  const dragStartRef = useRef(null);
  const explorerRef = useRef(null);

  const [autoMapPan, setAutoMapPan] = useState({ x: 0, y: 0 });
  const [fitScale, setFitScale] = useState(1);

  useEffect(() => {
    if (!focusedPath || focusedPath.length <= 1 || !focusedId) {
      setAutoMapPan({ x: 0, y: 0 });
      setFitScale(mobileZoom);
      return undefined;
    }
    const raf = requestAnimationFrame(() => {
      const viewport = explorerRef.current?.querySelector('.dr-map-viewport');
      const canvas = explorerRef.current?.querySelector('.dr-map-canvas');
      const targetEl = canvas?.querySelector(`[data-node-id="${focusedId}"]`);
      if (!viewport || !canvas || !targetEl) return;

      let top = 0;
      let el = targetEl;
      while (el && el !== canvas && canvas.contains(el)) {
        top += el.offsetTop || 0;
        el = el.offsetParent;
      }

      let rawX = 0;
      for (let i = 0; i < focusedPath.length - 1; i++) {
        const parent = focusedPath[i];
        const child = focusedPath[i + 1];
        const isLeft = parent?.left?.distributorId === child?.distributorId;
        rawX += isLeft ? 195 : -195;
      }

      const viewportHeight = viewport.clientHeight || 480;
      const canvasHeight = canvas.scrollHeight || (top + (targetEl.offsetHeight || 220) * 2 + 60);
      const neededHeight = (targetEl.offsetHeight || 220) + 36 + (targetEl.offsetHeight || 220);
      const nextScale = Math.min(mobileZoom, Math.max(0.42, Number(((viewportHeight - 24) / neededHeight).toFixed(3))));
      const panX = mobileZoom < 0.72 ? (rawX * nextScale * (mobileZoom / 0.72)) : rawX * nextScale;
      const rawPanY = 8 - top * nextScale;
      const panY = mobileZoom < 0.85
        ? Math.min(8, Math.max(rawPanY, viewportHeight - canvasHeight * nextScale - 16))
        : rawPanY;

      setFitScale(nextScale);
      setAutoMapPan({ x: panX, y: panY });
    });
    return () => cancelAnimationFrame(raf);
  }, [focusedPath, focusedId, mobileZoom]);

  const focusNodeKeepingScroll = (targetId) => {
    if (!targetId || targetId === focusedId) return;
    setMapDragOffset({ x: 0, y: 0 });
    setFocusedId(targetId);
    if (root && targetId === root.distributorId && explorerRef.current) {
      explorerRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const isAtTop = focusedPath.length <= 1;
  const currentFocusNode = focusedPath[focusedPath.length - 1] || null;
  const hasDeeperBranches = Boolean(
    (currentFocusNode?.left && (currentFocusNode.left.left || currentFocusNode.left.right)) ||
    (currentFocusNode?.right && (currentFocusNode.right.left || currentFocusNode.right.right))
  );

  useEffect(() => {
    const el = explorerRef.current;
    if (!el) return undefined;

    let wheelAccum = 0;
    let lastStepTs = 0;

    const onTreeWheel = (e) => {
      const inViewport = e.target && e.target.closest ? e.target.closest('.dr-map-viewport') : null;
      if (!inViewport) return;

      e.preventDefault();
      e.stopPropagation();

      const cardEl = e.target.closest('[data-branch-id]');
      let targetId = cardEl ? cardEl.getAttribute('data-branch-id') : null;

      if (!targetId && currentFocusNode) {
        const rect = inViewport.getBoundingClientRect();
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
        focusNodeKeepingScroll(targetId, cardEl);
      } else if (wheelAccum <= -45 && canStepUp) {
        lastStepTs = now;
        wheelAccum = 0;
        const parentId = focusedPath[focusedPath.length - 2].distributorId;
        focusNodeKeepingScroll(parentId);
      }
    };

    el.addEventListener('wheel', onTreeWheel, { passive: false });
    return () => el.removeEventListener('wheel', onTreeWheel);
  }, [focusedPath, focusedId, root, currentFocusNode]);

  const findBranchByDetails = (node, nameQuery, pinQuery) => {
    if (!node) return null;
    const nq = nameQuery.toLowerCase().trim();
    const pq = pinQuery.toLowerCase().trim();
    if (!nq && !pq) return null;
    const nodeNameText = `${node.businessName || ''} ${node.contactPerson || ''}`.toLowerCase();
    const nodePin = String(node.primaryPincode || '').toLowerCase();
    const matchesName = !nq || nodeNameText.includes(nq);
    const matchesPin = !pq || nodePin.includes(pq);
    if (matchesName && matchesPin) return node;
    return findBranchByDetails(node.left, nameQuery, pinQuery) || findBranchByDetails(node.right, nameQuery, pinQuery);
  };

  const handleTreeSearch = (e) => {
    e.preventDefault();
    if (!searchName.trim() && !searchPincode.trim()) {
      onToast && onToast('Please enter Distributor Name or PIN Code', 'error');
      return;
    }
    if (!root) return;
    const found = findBranchByDetails(root, searchName, searchPincode);
    if (found) {
      setMapDragOffset({ x: 0, y: 0 });
      setFocusedId(found.distributorId);
      setHighlightedNodeId(found.distributorId);
      setShowBranchSearch(false);
      setTimeout(() => {
        const el = document.querySelector(`[data-node-id="${found.distributorId}"]`);
        if (el && typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 80);
      onToast && onToast(`Found ${found.businessName} (PIN ${found.primaryPincode})`, 'success');
    } else {
      onToast && onToast('No matching branch found in your tree', 'error');
    }
  };

  const getSubtreeStats = (node) => {
    if (!node) return { members: 0, sales: 0, pv: 0 };
    const left = getSubtreeStats(node.left);
    const right = getSubtreeStats(node.right);
    return {
      members: 1 + left.members + right.members,
      sales: (Number(node.totalSales) || 0) + left.sales + right.sales,
      pv: (Number(node.personalPv) || 0) + left.pv + right.pv,
    };
  };

  const leftStats = useMemo(() => getSubtreeStats(root?.left), [root]);
  const rightStats = useMemo(() => getSubtreeStats(root?.right), [root]);

  const openOnboardModal = (targetSponsor, position) => {
    if (isReadOnly) return;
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

  const handleOnboardSubmit = async (e) => {
    e.preventDefault();
    if (!onboardModal || submitting) return;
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
      await loadTree();
    } catch (err) {
      onToast && onToast(err.message || 'Onboarding failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const renderContinuousChild = (childNode, position, parentNode, activeChild) => {
    const posClass = position === 'LEFT' ? 'left' : 'right';
    const isRootParent = parentNode?.distributorId === root?.distributorId;
    const hasActiveSelection = Boolean(activeChild);
    const isActiveBranch = Boolean(childNode && activeChild && childNode.distributorId === activeChild.distributorId);
    const isCollapsedSibling = hasActiveSelection && !isActiveBranch;

    if (!childNode) {
      if (isCollapsedSibling) {
        return (
          <div className="dr-collapsed-branch-card is-empty">
            <span className={`dr-pos-pill ${posClass}`}>{position}</span>
            <span>Open Slot</span>
          </div>
        );
      }
      return (
        <div className={`dr-branch-card dr-branch-empty ${posClass}`}>
          <div className={`dr-pos-pill ${posClass}`}>{position} BRANCH</div>
          <UserPlus size={26} color="#94a3b8" />
          <h4>Open {position === 'LEFT' ? 'Left' : 'Right'} Slot</h4>
          {isRootParent ? (
            <>
              <p>Refer &amp; onboard a new Primary Distributor for an unassigned PIN code.</p>
              <button
                type="button"
                className="dr-invite-btn"
                disabled={isReadOnly}
                onClick={() => openOnboardModal(root, position)}
              >
                <UserPlus size={15} />
                <span>+ Refer &amp; Onboard {position === 'LEFT' ? 'Left' : 'Right'}</span>
              </button>
            </>
          ) : (
            <p>Only {parentNode?.businessName || 'this distributor'} can refer &amp; onboard their 2 direct branches.</p>
          )}
        </div>
      );
    }

    const childSubCount = (childNode.left ? 1 : 0) + (childNode.right ? 1 : 0);
    const isHighlighted = highlightedNodeId === childNode.distributorId;

    // Collapsed sibling card (hides descendants & connectors)
    if (isCollapsedSibling) {
      return (
        <button
          type="button"
          data-node-id={childNode.distributorId}
          className={`dr-collapsed-branch-card ${posClass} ${isHighlighted ? 'is-search-highlighted' : ''}`}
          onClick={(e) => focusNodeKeepingScroll(childNode.distributorId, e.currentTarget)}
          title={`Expand ${childNode.businessName} branch`}
        >
          <div className="dr-cs-top">
            <span className={`dr-pos-pill ${posClass}`}>{position}</span>
            <span className="dr-cs-pin">PIN {childNode.primaryPincode}</span>
          </div>
          <strong>{childNode.businessName}</strong>
          <span className="dr-cs-meta">
            {childNode.contactPerson} • {childSubCount}/2 branches
          </span>
        </button>
      );
    }

    // Expanded / Active full-size card
    const isFocusedLeaf = !hasActiveSelection;
    return (
      <div
        data-node-id={childNode.distributorId}
        data-branch-id={childNode.distributorId}
        data-progressive-trigger={isFocusedLeaf && childSubCount > 0 ? 'true' : undefined}
        className={`dr-branch-card is-expanded ${posClass} ${isActiveBranch ? 'is-active-branch' : ''} ${isHighlighted ? 'is-search-highlighted' : ''}`}
      >
        <div className="dr-branch-top">
          <span className={`dr-pos-pill ${posClass}`}>
            {position} BRANCH {isActiveBranch ? '• ACTIVE' : ''}
          </span>
          <span className="dr-pin-pill">
            <MapPin size={12} /> PIN {childNode.primaryPincode}
          </span>
        </div>

        <h4 className="dr-hub-name">{childNode.businessName}</h4>
        <div className="dr-contact-line">
          <span>{childNode.contactPerson}</span>
          <span>• {childNode.city || 'Regional Hub'}</span>
        </div>

        <div className="dr-stats-pair">
          <div className="dr-stat-box">
            <span>Hub Sales ({childNode.ordersCount || 0})</span>
            <strong>₹{formatInr(childNode.totalSales)}</strong>
          </div>
          <div className="dr-stat-box">
            <span>Stock Bought ({childNode.stockOrdersCount || 0})</span>
            <strong>₹{formatInr(childNode.totalStockPurchased)}</strong>
          </div>
        </div>

        <div className="dr-pv-strip">
          <div className="dr-pv-legs">
            <span>Personal PV: <strong>{formatPv(childNode.personalPv)}</strong></span>
          </div>
        </div>

        <div className="dr-sub-summary">
          <span>Direct Branches: {childSubCount}/2</span>
          <span>Total Downline: {childNode.downlineCount || 0}</span>
        </div>

        <div className="dr-branch-actions">
          <button
            type="button"
            className="dr-drill-btn"
            onClick={(e) => focusNodeKeepingScroll(childNode.distributorId, e.currentTarget.closest('[data-node-id]'))}
          >
            <ChevronDown size={15} />
            <span>{isActiveBranch ? 'Focused Branch' : `Explore 2 Branches (${childSubCount}/2)`}</span>
          </button>
          <button
            type="button"
            className="dr-inspect-btn"
            onClick={() => setInspectNode(childNode)}
          >
            <Eye size={14} />
            <span>Sales &amp; Stock</span>
          </button>
        </div>
      </div>
    );
  };

  const renderProgressiveLevel = (parentNode, pathIndex) => {
    if (!parentNode) return null;
    const activeChild = focusedPath[pathIndex + 1] || null;
    const activeIsLeft = Boolean(activeChild && parentNode.left?.distributorId === activeChild.distributorId);

    return (
      <React.Fragment key={`${parentNode.distributorId}-${pathIndex}`}>
        <div className="dr-two-branches" data-children-of={parentNode.distributorId}>
          {renderContinuousChild(parentNode.left, 'LEFT', parentNode, activeChild)}
          {renderContinuousChild(parentNode.right, 'RIGHT', parentNode, activeChild)}
        </div>

        {activeChild && (
          <div style={{ width: '100%', transform: `translateX(${activeIsLeft ? '-25%' : '25%'})`, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div className="dr-branch-svg-wrap" aria-hidden="true">
              <svg viewBox="0 0 600 88" preserveAspectRatio="none" className="dr-branch-svg">
                <path
                  d="M 300 0 L 300 24 C 300 42, 150 40, 150 88 M 300 24 C 300 42, 450 40, 450 88"
                  fill="none"
                  stroke="#6d4327"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </div>
            {renderProgressiveLevel(activeChild, pathIndex + 1)}
          </div>
        )}
      </React.Fragment>
    );
  };

  if (inspectNode) {
    const matchesDetailDate = (rawDate) => {
      if (detailPeriod === 'ALL' && !detailFromDate && !detailToDate) return true;
      if (!rawDate) return false;
      const d = new Date(rawDate);
      if (Number.isNaN(d.getTime())) return false;
      const now = new Date();
      if (detailPeriod === 'TODAY') {
        return d.toDateString() === now.toDateString();
      }
      if (detailPeriod === 'WEEK') {
        const weekAgo = new Date(now);
        weekAgo.setHours(0, 0, 0, 0);
        weekAgo.setDate(weekAgo.getDate() - 6);
        return d >= weekAgo && d <= now;
      }
      if (detailPeriod === 'MONTH') {
        return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
      }
      if (detailFromDate) {
        const from = new Date(`${detailFromDate}T00:00:00`);
        if (d < from) return false;
      }
      if (detailToDate) {
        const to = new Date(`${detailToDate}T23:59:59`);
        if (d > to) return false;
      }
      return true;
    };

    const filteredOrders = (inspectNode.recentOrders || []).filter((o) => matchesDetailDate(o.createdAt));
    const filteredPurchases = (inspectNode.recentPurchases || []).filter((po) => matchesDetailDate(po.purchasedAt));
    const filteredOrdersSum = filteredOrders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
    const filteredPurchasesSum = filteredPurchases.reduce((s, po) => s + Number(po.totalAmount || 0), 0);

    return (
      <div className="dr-page">
        <div className="dr-detail-topbar">
          <button
            type="button"
            className="dr-nav-btn"
            onClick={() => setInspectNode(null)}
          >
            <ArrowLeft size={15} />
            <span>Back to Binary Network</span>
          </button>
          <span className={`dr-pos-pill ${inspectNode.treePosition === 'RIGHT' ? 'right' : ''}`}>
            {inspectNode.treePosition || 'DOWNLINE'} BRANCH • PIN {inspectNode.primaryPincode}
          </span>
        </div>

        <div className="dr-header-row">
          <div>
            <h2 className="content-title">{inspectNode.businessName}</h2>
            <p className="content-subtitle">
              Full downline sales &amp; warehouse instocking report for {inspectNode.contactPerson} ({inspectNode.ficdId || inspectNode.distributorId})
            </p>
          </div>
        </div>

        <div className="dr-detail-info-card">
          <h3>Hub &amp; Distributor Details</h3>
          <div className="dr-inspect-contact">
            <span><MapPin size={14} /> <strong>Hub ID:</strong> {inspectNode.ficdId || inspectNode.distributorId}</span>
            <span><Users size={14} /> <strong>Manager:</strong> {inspectNode.contactPerson}</span>
            <span><Phone size={14} /> {inspectNode.phone || '—'}</span>
            <span><Mail size={14} /> {inspectNode.email || '—'}</span>
            <span><MapPin size={14} /> {inspectNode.hubAddress || `${inspectNode.city || ''}, ${inspectNode.state || ''}`}</span>
          </div>
        </div>

        <div className="finance-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
          <div className="finance-kpi-card kpi-card-blue">
            <div className="card-top-beam beam-blue" />
            <div className="card-watermark"><IndianRupee size={78} /></div>
            <div className="finance-kpi-header">
              <div>
                <span className="finance-kpi-title">TOTAL SALES</span>
              </div>
              <div className="finance-kpi-icon-circle blue-circle">
                <IndianRupee size={19} />
              </div>
            </div>
            <div className="finance-kpi-value">
              <span className="finance-currency-symbol">₹</span>
              {formatInr(inspectNode.totalSales)}
            </div>
            <div className="finance-kpi-sub">
              <span className="sub-stat-pill pill-blue">{inspectNode.ordersCount || 0} orders</span>
              <span className="sub-text">customer orders</span>
            </div>
          </div>

          <div className="finance-kpi-card kpi-card-emerald">
            <div className="card-top-beam beam-emerald" />
            <div className="card-watermark"><Package size={78} /></div>
            <div className="finance-kpi-header">
              <div>
                <span className="finance-kpi-title">STOCK PURCHASED (DEPOSITS)</span>
              </div>
              <div className="finance-kpi-icon-circle emerald-circle">
                <Package size={19} />
              </div>
            </div>
            <div className="finance-kpi-value text-emerald">
              <span className="finance-currency-symbol">₹</span>
              {formatInr(inspectNode.totalStockPurchased)}
            </div>
            <div className="finance-kpi-sub">
              <span className="sub-stat-pill pill-emerald">{inspectNode.stockOrdersCount || 0} challans</span>
              <span className="sub-text">delivery challans</span>
            </div>
          </div>

          <div className="finance-kpi-card kpi-card-purple">
            <div className="card-top-beam beam-purple" />
            <div className="card-watermark"><ShoppingBag size={78} /></div>
            <div className="finance-kpi-header">
              <div>
                <span className="finance-kpi-title">CURRENT HUB STOCK</span>
              </div>
              <div className="finance-kpi-icon-circle purple-circle">
                <ShoppingBag size={19} />
              </div>
            </div>
            <div className="finance-kpi-value">{inspectNode.currentStockUnits || 0} units</div>
            <div className="finance-kpi-sub">
              <span className="sub-stat-pill pill-purple">Live Stock</span>
              <span className="sub-text">inventory at hub</span>
            </div>
          </div>

          <div className="finance-kpi-card kpi-card-amber">
            <div className="card-top-beam beam-amber" />
            <div className="card-watermark"><Users size={78} /></div>
            <div className="finance-kpi-header">
              <div>
                <span className="finance-kpi-title">DOWNLINE UNDER HUB</span>
              </div>
              <div className="finance-kpi-icon-circle amber-circle">
                <Users size={19} />
              </div>
            </div>
            <div className="finance-kpi-value">{inspectNode.downlineCount || 0} hubs</div>
            <div className="finance-kpi-sub">
              <span className="sub-stat-pill pill-amber">₹{formatInr(inspectNode.downlineSales)}</span>
              <span className="sub-text">sub-branch sales</span>
            </div>
          </div>
        </div>

        <div
          style={{
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '12px',
            padding: '12px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#334155', marginRight: '4px' }}>
              Filter by Period:
            </span>
            {[
              { id: 'ALL', label: 'All Time' },
              { id: 'TODAY', label: 'Today' },
              { id: 'WEEK', label: 'Last 7 Days' },
              { id: 'MONTH', label: 'This Month' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setDetailPeriod(p.id);
                  setDetailFromDate('');
                  setDetailToDate('');
                }}
                style={{
                  padding: '6px 12px',
                  borderRadius: '999px',
                  border: detailPeriod === p.id ? '1.5px solid #08267e' : '1px solid #cbd5e1',
                  background: detailPeriod === p.id ? '#08267e' : '#ffffff',
                  color: detailPeriod === p.id ? '#ffffff' : '#334155',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <span>From:</span>
              <input
                type="date"
                className="dr-date-input"
                value={detailFromDate}
                onChange={(e) => {
                  setDetailFromDate(e.target.value);
                  setDetailPeriod('CUSTOM');
                }}
              />
            </label>
            <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <span>To:</span>
              <input
                type="date"
                className="dr-date-input"
                value={detailToDate}
                onChange={(e) => {
                  setDetailToDate(e.target.value);
                  setDetailPeriod('CUSTOM');
                }}
              />
            </label>
            {(detailFromDate || detailToDate || detailPeriod !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setDetailPeriod('ALL');
                  setDetailFromDate('');
                  setDetailToDate('');
                }}
                style={{
                  padding: '5px 10px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  color: '#08267e',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="dr-detail-tables-grid">
          <div className="dr-detail-table-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
              <h3 style={{ margin: 0 }}><ShoppingBag size={16} /> Customer Sales ({filteredOrders.length})</h3>
              <span style={{ fontSize: '12px', fontWeight: 800, color: '#08267e' }}>₹{formatInr(filteredOrdersSum)}</span>
            </div>
            {filteredOrders.length === 0 ? (
              <p className="dr-empty-mini">No customer orders found for the selected date/period.</p>
            ) : (
              <div className="dr-table-scroll">
                <table className="dr-table">
                  <thead>
                    <tr>
                      <th>ORDER ID</th>
                      <th>CUSTOMER</th>
                      <th>DATE</th>
                      <th>STATUS</th>
                      <th style={{ textAlign: 'right' }}>AMOUNT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((o) => (
                      <tr key={o.orderId}>
                        <td style={{ fontWeight: 700, color: '#08267e' }}>{o.orderId}</td>
                        <td>{o.customerName || 'Customer'}</td>
                        <td>{formatDate(o.createdAt)}</td>
                        <td><span className="dr-status-pill">{o.orderStatus || 'PLACED'}</span></td>
                        <td style={{ textAlign: 'right', fontWeight: 800 }}>₹{formatInr(o.totalAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="dr-detail-table-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
              <h3 style={{ margin: 0 }}><Package size={16} /> Warehouse Instocking &amp; Challans ({filteredPurchases.length})</h3>
              <span style={{ fontSize: '12px', fontWeight: 800, color: '#047857' }}>₹{formatInr(filteredPurchasesSum)}</span>
            </div>
            {filteredPurchases.length === 0 ? (
              <p className="dr-empty-mini">No warehouse stock deposits found for the selected date/period.</p>
            ) : (
              <div className="dr-table-scroll">
                <table className="dr-table">
                  <thead>
                    <tr>
                      <th>CHALLAN NO.</th>
                      <th>DATE</th>
                      <th>METHOD</th>
                      <th style={{ textAlign: 'center' }}>ITEMS</th>
                      <th style={{ textAlign: 'right' }}>DEPOSIT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPurchases.map((po) => (
                      <tr key={po.purchaseOrderId}>
                        <td style={{ fontWeight: 700, color: '#08267e' }}>DC-{po.purchaseOrderId}</td>
                        <td>{formatDate(po.purchasedAt)}</td>
                        <td>{String(po.paymentMethod || 'ONLINE_UPI').replace(/_/g, ' ')}</td>
                        <td style={{ textAlign: 'center' }}>{po.itemCount || 0}</td>
                        <td style={{ textAlign: 'right', fontWeight: 800, color: '#047857' }}>₹{formatInr(po.totalAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="dr-page">
      {/* Header */}
      <div className="dr-header-row">
        <div>
          <h2 className="content-title">Refer &amp; Binary Network Tree</h2>
          <p className="content-subtitle">
            Refer &amp; onboard new PIN code distributors in your Left and Right branches and monitor downline sales &amp; stock.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {referredByName && (
            <div className="dr-upline-pill" title="Upline privacy: only your sponsor's name is visible">
              <Shield size={14} />
              <span>Referred by: <strong>{referredByName}</strong></span>
            </div>
          )}
          <button type="button" className="dr-refresh-btn" onClick={loadTree}>
            <RefreshCw size={14} />
            <span>Refresh Tree</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="finance-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
        <div className="finance-kpi-card kpi-card-blue">
          <div className="card-top-beam beam-blue" />
          <div className="card-watermark"><Users size={78} /></div>
          <div className="finance-kpi-header">
            <div>
              <span className="finance-kpi-title">LEFT BRANCH MEMBERS</span>
            </div>
            <div className="finance-kpi-icon-circle blue-circle">
              <Users size={19} />
            </div>
          </div>
          <div className="finance-kpi-value">{leftStats.members}</div>
          <div className="finance-kpi-sub">
            <span className="sub-stat-pill pill-blue">Left Side</span>
            <span className="sub-text">{root?.left ? root.left.businessName : 'No hub assigned'}</span>
          </div>
        </div>

        <div className="finance-kpi-card kpi-card-emerald">
          <div className="card-top-beam beam-emerald" />
          <div className="card-watermark"><Users size={78} /></div>
          <div className="finance-kpi-header">
            <div>
              <span className="finance-kpi-title">RIGHT BRANCH MEMBERS</span>
            </div>
            <div className="finance-kpi-icon-circle emerald-circle">
              <Users size={19} />
            </div>
          </div>
          <div className="finance-kpi-value">{rightStats.members}</div>
          <div className="finance-kpi-sub">
            <span className="sub-stat-pill pill-emerald">Right Side</span>
            <span className="sub-text">{root?.right ? root.right.businessName : 'No hub assigned'}</span>
          </div>
        </div>

        <div className="finance-kpi-card kpi-card-purple">
          <div className="card-top-beam beam-purple" />
          <div className="card-watermark"><IndianRupee size={78} /></div>
          <div className="finance-kpi-header">
            <div>
              <span className="finance-kpi-title">LEFT BRANCH SALES</span>
            </div>
            <div className="finance-kpi-icon-circle purple-circle">
              <IndianRupee size={19} />
            </div>
          </div>
          <div className="finance-kpi-value">
            <span className="finance-currency-symbol">₹</span>
            {formatInr(leftStats.sales)}
          </div>
          <div className="finance-kpi-sub">
            <span className="sub-stat-pill pill-purple">Left PV: {formatPv(root?.leftLegPv ?? leftStats.pv)}</span>
            <span className="sub-text">Left branch total sales &amp; PV</span>
          </div>
        </div>

        <div className="finance-kpi-card kpi-card-amber">
          <div className="card-top-beam beam-amber" />
          <div className="card-watermark"><IndianRupee size={78} /></div>
          <div className="finance-kpi-header">
            <div>
              <span className="finance-kpi-title">RIGHT BRANCH SALES</span>
            </div>
            <div className="finance-kpi-icon-circle amber-circle">
              <IndianRupee size={19} />
            </div>
          </div>
          <div className="finance-kpi-value text-emerald">
            <span className="finance-currency-symbol">₹</span>
            {formatInr(rightStats.sales)}
          </div>
          <div className="finance-kpi-sub">
            <span className="sub-stat-pill pill-amber">Right PV: {formatPv(root?.rightLegPv ?? rightStats.pv)}</span>
            <span className="sub-text">Right branch total sales &amp; PV</span>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="dr-loading-box">Loading your binary referral tree...</div>
      ) : !root ? (
        <div className="dr-loading-box">Unable to load referral tree for this hub.</div>
      ) : (
        <>
          {/* 2-by-2 Step-Down Binary Explorer (directly on page, no outer box) */}
          <div
            ref={explorerRef}
            className="dr-explorer-plain"
            onTouchStart={handleTreeTouchStart}
            onTouchMove={handleTreeTouchMove}
            onTouchEnd={handleTreeTouchEnd}
          >
            <div className="dr-explorer-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'nowrap', flex: 1, minWidth: 0 }}>
                {focusedPath.length > 1 && (
                  <button
                    type="button"
                    className="dr-back-root-btn"
                    onClick={() => focusNodeKeepingScroll(root.distributorId)}
                  >
                    <ArrowLeft size={14} />
                    <span>Back to Top (You)</span>
                  </button>
                )}
                <div className="dr-breadcrumbs">
                  {focusedPath.map((node, idx) => (
                    <React.Fragment key={node.distributorId}>
                      {idx > 0 && <span className="dr-crumb-sep">/</span>}
                      <button
                        type="button"
                        className={`dr-crumb-btn ${idx === focusedPath.length - 1 ? 'active' : ''}`}
                        onClick={() => focusNodeKeepingScroll(node.distributorId)}
                      >
                        {idx === 0 ? 'You (Root)' : node.businessName}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              </div>
              <div className="dr-explorer-actions" style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="dr-tree-search-btn"
                  onClick={() => setShowBranchSearch((v) => !v)}
                >
                  <Search size={14} />
                  <span>Search</span>
                </button>
                {showBranchSearch && (
                  <form className="dr-tree-search-popover" onSubmit={handleTreeSearch}>
                    <div className="dr-search-pop-title">Search Distributor Branch</div>
                    <label className="dr-search-pop-field">
                      <span>Distributor / Hub Name</span>
                      <input
                        type="text"
                        placeholder="e.g. krishnapuram or Munusamy"
                        value={searchName}
                        onChange={(e) => setSearchName(e.target.value)}
                        autoFocus
                      />
                    </label>
                    <label className="dr-search-pop-field">
                      <span>PIN Code</span>
                      <input
                        type="text"
                        placeholder="e.g. 635202"
                        maxLength={6}
                        value={searchPincode}
                        onChange={(e) => setSearchPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      />
                    </label>
                    <div className="dr-search-pop-actions">
                      <button
                        type="button"
                        className="dr-nav-btn"
                        onClick={() => setShowBranchSearch(false)}
                      >
                        Cancel
                      </button>
                      <button type="submit" className="dr-tree-search-btn">
                        <Search size={13} />
                        <span>Find Branch</span>
                      </button>
                    </div>
                  </form>
                )}
                <div className="dr-mobile-zoom-btns">
                  <button
                    type="button"
                    className="dr-zoom-icon-btn"
                    aria-label="Zoom out tree"
                    onClick={() => setMobileZoom((z) => Math.max(0.42, Number((z - 0.1).toFixed(2))))}
                  >
                    <ZoomOut size={16} />
                  </button>
                  <button
                    type="button"
                    className="dr-zoom-icon-btn"
                    aria-label="Zoom in tree"
                    onClick={() => setMobileZoom((z) => Math.min(1.2, Number((z + 0.1).toFixed(2))))}
                  >
                    <ZoomIn size={16} />
                  </button>
                </div>
              </div>
            </div>

            {/* Fixed Map Viewport: Explorer Bar stays constant; Tree canvas pans & zooms like a map */}
            <div
              className="dr-map-viewport"
              onMouseDown={(e) => {
                if (e.target.closest('button, input, a')) return;
                dragStartRef.current = { x: e.clientX - mapDragOffset.x, y: e.clientY - mapDragOffset.y };
              }}
              onMouseMove={(e) => {
                if (!dragStartRef.current) return;
                const rawX = e.clientX - dragStartRef.current.x;
                const rawY = e.clientY - dragStartRef.current.y;
                const minY = hasDeeperBranches ? -280 : -240;
                const maxY = isAtTop ? 0 : Math.max(140, Math.ceil(-autoMapPan.y) + 40);
                const maxX = Math.max(260, Math.ceil(Math.abs(autoMapPan.x)) + 180);
                setMapDragOffset({
                  x: Math.max(-maxX, Math.min(maxX, rawX)),
                  y: Math.max(minY, Math.min(maxY, rawY)),
                });
              }}
              onMouseUp={() => { dragStartRef.current = null; }}
              onMouseLeave={() => { dragStartRef.current = null; }}
            >
              <div
                className="dr-tree-stage dr-map-canvas"
                style={{
                  transform: `translate(${autoMapPan.x + mapDragOffset.x}px, ${autoMapPan.y + mapDragOffset.y}px) scale(${fitScale})`,
                  transformOrigin: 'top center',
                }}
              >
              {referredByName && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <div className="dr-compact-root-card" style={{ cursor: 'default' }}>
                    <span className="dr-compact-tag">REFERRED BY</span>
                    <strong>{referredByName}</strong>
                  </div>
                  <div style={{ width: '4px', height: '18px', background: '#6d4327', borderRadius: '2px' }} />
                </div>
              )}

              <div
                data-node-id={root.distributorId}
                className={`dr-root-node ${highlightedNodeId === root.distributorId ? 'is-search-highlighted' : ''}`}
              >
                <div className="dr-root-badge">
                  <GitBranch size={13} />
                  <span>ROOT (YOU)</span>
                </div>
                <h3>{root.businessName}</h3>
                <p>{root.contactPerson} • PIN {root.primaryPincode}</p>
                <div className="dr-root-mini-stats">
                  <span>Personal: {formatPv(root.personalPv)}</span>
                  <span>L Leg: {formatPv(root.leftLegPv ?? leftStats.pv)}</span>
                  <span>R Leg: {formatPv(root.rightLegPv ?? rightStats.pv)}</span>
                </div>
              </div>

              {/* Tapered Curved Wooden Branch Connectors from Root (Node 1) to Node 2 & Node 3 */}
              <div className="dr-branch-svg-wrap" aria-hidden="true">
                <svg viewBox="0 0 600 88" preserveAspectRatio="none" className="dr-branch-svg">
                  <path
                    d="M 300 0 L 300 24 C 300 42, 150 40, 150 88 M 300 24 C 300 42, 450 40, 450 88"
                    fill="none"
                    stroke="#6d4327"
                    strokeWidth="6"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              </div>

              {renderProgressiveLevel(root, 0)}
              </div>
            </div>
          </div>
        </>
      )}


      {/* Share Referral Invite Link Modal (Portaled above Header) */}
      {onboardModal && typeof document !== 'undefined' && (() => {
        const isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
        const origin = typeof window !== 'undefined' && !isLocal
          ? window.location.origin
          : (import.meta.env.VITE_ADMIN_URL || 'https://atomy-india-admin.vercel.app').replace(/\/+$/, '');
        const inviteUrl = `${origin}/?referJoin=1&sponsorId=${encodeURIComponent(onboardModal.targetSponsor.distributorId)}&sponsorName=${encodeURIComponent(onboardModal.targetSponsor.businessName)}&position=${encodeURIComponent(onboardModal.position)}`;
        const shareText = `You are invited by ${onboardModal.targetSponsor.businessName} to join Atomy India as a Regional Distributor (${onboardModal.position} Branch)! Complete your partner registration & submit for Central verification here: ${inviteUrl}`;
        const waUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
        const mailUrl = `mailto:?subject=${encodeURIComponent('Atomy India Regional Distributor Partner Invitation')}&body=${encodeURIComponent(shareText)}`;

        return createPortal(
          <div className="dr-modal-backdrop" onClick={() => setOnboardModal(null)}>
            <div className="dr-modal-card" style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
              <div className="dr-modal-head">
                <div>
                  <h3>Share {onboardModal.position} Branch Invite Link</h3>
                  <p>
                    Referring under <strong>{onboardModal.targetSponsor.businessName}</strong> ({onboardModal.position} slot)
                  </p>
                </div>
                <button type="button" className="dr-close-btn" onClick={() => setOnboardModal(null)}>
                  <X size={18} />
                </button>
              </div>

              <div className="dr-onboard-form" style={{ gap: '14px' }}>
                <div
                  style={{
                    background: '#eff6ff',
                    border: '1px solid #bfdbfe',
                    borderRadius: '10px',
                    padding: '12px',
                    fontSize: '13px',
                    color: '#1e3a8a',
                    lineHeight: 1.5,
                  }}
                >
                  Share this invite link with your prospective distributor via <strong>WhatsApp</strong> or <strong>Email</strong>. They will enter their hub &amp; PIN details and submit directly to <strong>Central (Superadmin)</strong> for verification.
                </div>

                <div className="dr-field">
                  <label>Unique Referral Invite Link</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="text"
                      readOnly
                      value={inviteUrl}
                      style={{ flex: 1, background: '#f8fafc', fontSize: '12px', color: '#334155' }}
                    />
                    <button
                      type="button"
                      className="dr-submit-btn"
                      style={{ whiteSpace: 'nowrap', padding: '0 14px' }}
                      onClick={() => {
                        if (navigator?.clipboard?.writeText) {
                          navigator.clipboard.writeText(inviteUrl);
                        }
                        onToast && onToast('Referral invite link copied!', 'success');
                      }}
                    >
                      Copy Link
                    </button>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '4px' }}>
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      padding: '11px 14px',
                      borderRadius: '10px',
                      background: '#16a34a',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '13.5px',
                      textDecoration: 'none',
                    }}
                  >
                    <span>Share via WhatsApp</span>
                  </a>
                  <a
                    href={mailUrl}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      padding: '11px 14px',
                      borderRadius: '10px',
                      background: '#08267e',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '13.5px',
                      textDecoration: 'none',
                    }}
                  >
                    <Mail size={15} />
                    <span>Share via Email</span>
                  </a>
                </div>
              </div>
            </div>
          </div>,
          document.body
        );
      })()}
    </div>
  );
}
