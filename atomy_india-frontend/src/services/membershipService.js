// Membership Service for Atomy India
// Manages single-class Atomy Distributor Membership, Monthly & Annual plans, DP / PV pricing logic
// Synced with Spring Boot MySQL backend on port 8085

const isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const defaultBase = isLocal ? 'http://localhost:8085/api' : 'https://atomy-india-mfoh.onrender.com/api';
const rawBackendUrl = (import.meta.env.VITE_API_BASE_URL || defaultBase).trim().replace(/\/+$/, '');
const BACKEND_URL = rawBackendUrl.endsWith('/api') ? rawBackendUrl : `${rawBackendUrl}/api`;
const API_BASE = `${BACKEND_URL}/membership`;
const ADMIN_API_BASE = `${BACKEND_URL}/admin/membership`;

import { OFFICIAL_DISTRIBUTOR_PRICES } from '../data/officialDistributorPrices';
import { getMembershipExpiryInfo } from '../components/Membership/MembershipExpiryBanner';

const SETTINGS_KEY = 'atomy_membership_settings';
const MEMBERS_KEY = 'atomy_members_registry';

export const DEFAULT_MEMBERSHIP_SETTINGS = {
  className: 'Atomy Distributor Membership',
  code: 'DISTRIBUTOR_MEMBER',
  monthlyFee: 299,
  annualFee: 2499,
  annualDiscountLabel: 'Save 30%',
  wholesaleDiscountPercent: 18, // Wholesale DP is approx ~18% lower than retail MRP
  pvMultiplier: 1.0,
  active: true,
  description: 'Unlocks wholesale Distributor Price (DP) and earns Personal PV on every purchase.'
};

export const INITIAL_MEMBERS_REGISTRY = [];

export function getMembershipSettings() {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_MEMBERSHIP_SETTINGS;
  } catch {
    return DEFAULT_MEMBERSHIP_SETTINGS;
  }
}

export async function fetchMembershipSettingsFromBackend() {
  try {
    const res = await fetch(`${API_BASE}/settings`);
    if (res.ok) {
      const data = await res.json();
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(data));
      window.dispatchEvent(new CustomEvent('atomy:membership-settings-updated', { detail: data }));
      return data;
    }
  } catch (e) {
    console.warn('Backend membership settings sync fallback to cache:', e);
  }
  return getMembershipSettings();
}

export function saveMembershipSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    window.dispatchEvent(new CustomEvent('atomy:membership-settings-updated', { detail: settings }));
    // Push to backend
    fetch(`${ADMIN_API_BASE}/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings)
    }).catch(err => console.warn('Backend save settings error:', err));
  } catch (e) {
    console.error('Failed to save membership settings', e);
  }
}

export function getMembersRegistry() {
  try {
    const saved = localStorage.getItem(MEMBERS_KEY);
    if (!saved) {
      return [];
    }
    const parsed = JSON.parse(saved);
    if (Array.isArray(parsed)) {
      // Filter out any legacy hardcoded demo IDs or demo customers
      const clean = parsed.filter(m => 
        !['ATM-MEM-001', 'ATM-MEM-002', 'ATM-MEM-003', 'ATM-MEM-414'].includes(m.id) && 
        !m.paymentId?.includes('test') &&
        !['Naveen Test Customer', 'Test Shopper'].includes(m.customerName) &&
        !m.email?.includes('example.com') &&
        !m.customerEmail?.includes('example.com')
      );
      if (clean.length !== parsed.length) {
        localStorage.setItem(MEMBERS_KEY, JSON.stringify(clean));
      }
      return clean;
    }
    return [];
  } catch {
    return [];
  }
}

export async function fetchMembersRegistryFromBackend() {
  try {
    const res = await fetch(`${ADMIN_API_BASE}/members`);
    if (res.ok) {
      const list = await res.json();
      if (Array.isArray(list)) {
        const clean = list.filter(m => 
          !['ATM-MEM-001', 'ATM-MEM-002', 'ATM-MEM-003', 'ATM-MEM-414'].includes(m.id) && 
          !m.paymentId?.includes('test') &&
          !m.email?.includes('example.com') &&
          !m.customerEmail?.includes('example.com')
        ).map(m => {
          const startDateStr = m.startDate ? (typeof m.startDate === 'string' ? m.startDate.split('T')[0] : m.startDate) : (m.createdAt ? String(m.createdAt).split('T')[0] : '');
          let expiryDateStr = m.expiryDate ? (typeof m.expiryDate === 'string' ? m.expiryDate.split('T')[0] : m.expiryDate) : '';
          if (!expiryDateStr && startDateStr) {
            try {
              const s = new Date(startDateStr);
              if (!isNaN(s.getTime())) {
                if (String(m.plan).toUpperCase() === 'MONTHLY') s.setMonth(s.getMonth() + 1);
                else s.setFullYear(s.getFullYear() + 1);
                expiryDateStr = s.toISOString().split('T')[0];
              }
            } catch {}
          }
          return {
            ...m,
            id: m.id || m.memberId,
            memberId: m.id || m.memberId,
            name: m.customerName || m.name,
            customerName: m.customerName || m.name,
            email: m.customerEmail || m.email,
            customerEmail: m.customerEmail || m.email,
            phone: m.customerPhone || m.phone,
            customerPhone: m.customerPhone || m.phone,
            plan: m.plan || 'ANNUAL',
            status: m.status || 'ACTIVE',
            startDate: startDateStr,
            joinedAt: startDateStr,
            enrolledAt: startDateStr,
            expiryDate: expiryDateStr,
            createdAt: m.createdAt || startDateStr
          };
        });
        localStorage.setItem(MEMBERS_KEY, JSON.stringify(clean));
        window.dispatchEvent(new CustomEvent('atomy:members-registry-updated', { detail: clean }));
        return clean;
      }
    }
  } catch (e) {
    console.warn('Backend members fetch fallback to cache:', e);
  }
  return getMembersRegistry();
}

export function saveMembersRegistry(list) {
  try {
    localStorage.setItem(MEMBERS_KEY, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent('atomy:members-registry-updated', { detail: list }));
  } catch (e) {
    console.error('Failed to save members registry', e);
  }
}

export function cancelMembership(user) {
  if (!user) return user;
  const updatedUser = {
    ...user,
    isMember: false,
    membership: {
      ...(user.membership || {}),
      status: 'CANCELLED',
      cancelledAt: new Date().toISOString()
    }
  };
  try {
    localStorage.setItem('atomy_current_user', JSON.stringify(updatedUser));
    const reg = getMembersRegistry().filter(m => 
      m.customerEmail !== user.email &&
      m.email !== user.email &&
      m.customerName !== user.name
    );
    saveMembersRegistry(reg);
  } catch (e) {
    console.error('Failed to cancel membership', e);
  }
  window.dispatchEvent(new CustomEvent('atomy:members-registry-updated'));
  window.dispatchEvent(new CustomEvent('atomy:membership-cancelled', { detail: updatedUser }));
  return updatedUser;
}

/**
 * Check if the given user currently has active membership.
 * RULE: Unauthenticated visitors (null/guest) ALWAYS return false.
 */
export function isUserMember(currentUser) {
  if (!currentUser) return false;

  // 0. Check expiration first: if membership object has expired, user is NOT an active member
  try {
    const memObj = currentUser.membership || currentUser;
    const expiryInfo = getMembershipExpiryInfo(memObj);
    if (expiryInfo && expiryInfo.status === 'EXPIRED') {
      return false;
    }
  } catch {}

  // Check registry for expiration or active record by email
  try {
    const reg = getMembersRegistry();
    const userEmail = (currentUser.email || '').toLowerCase().trim();
    if (userEmail) {
      const regRecord = reg.find(m => (m.customerEmail || m.email || '').toLowerCase().trim() === userEmail);
      if (regRecord) {
        const regExpiryInfo = getMembershipExpiryInfo(regRecord);
        if (regExpiryInfo && regExpiryInfo.status === 'EXPIRED') {
          return false;
        }
        if (regRecord.status === 'ACTIVE' || !regRecord.status) {
          return true;
        }
      }
    }
  } catch {}

  // 1. Explicit membership flag from database / session
  if (currentUser.isMember === true) {
    return true;
  }

  // 2. Active membership sub-object on user
  if (currentUser.membership && (currentUser.membership.status === 'ACTIVE' || currentUser.membership.active === true)) {
    return true;
  }

  return false;
}

/**
 * Verify active membership status with MySQL backend database
 */
export async function verifyUserMembershipWithBackend(email) {
  if (!email) return false;
  try {
    const res = await fetch(`${API_BASE}/status?email=${encodeURIComponent(email)}`);
    if (res.ok) {
      const data = await res.json();
      return Boolean(data.isMember);
    }
  } catch (e) {
    console.warn('Backend membership verification failed:', e);
  }
  return false;
}

/**
 * Fetch full membership details (including plan, expiryDate, status) from MySQL backend
 */
export async function fetchFullMembershipStatusWithBackend(email) {
  if (!email) return null;
  try {
    const res = await fetch(`${API_BASE}/status?email=${encodeURIComponent(email)}`);
    if (res.ok) {
      const data = await res.json();
      if (data && data.membership) {
        const m = data.membership;
        const startDateStr = m.startDate ? (typeof m.startDate === 'string' ? m.startDate.split('T')[0] : m.startDate) : (m.createdAt ? String(m.createdAt).split('T')[0] : '');
        let expiryDateStr = m.expiryDate ? (typeof m.expiryDate === 'string' ? m.expiryDate.split('T')[0] : m.expiryDate) : '';
        if (!expiryDateStr && startDateStr) {
          try {
            const s = new Date(startDateStr);
            if (!isNaN(s.getTime())) {
              if (String(m.plan).toUpperCase() === 'MONTHLY') s.setMonth(s.getMonth() + 1);
              else s.setFullYear(s.getFullYear() + 1);
              expiryDateStr = s.toISOString().split('T')[0];
            }
          } catch {}
        }
        data.membership = {
          ...m,
          id: m.id || m.memberId,
          memberId: m.id || m.memberId,
          startDate: startDateStr,
          joinedAt: startDateStr,
          enrolledAt: startDateStr,
          expiryDate: expiryDateStr
        };
      }
      return data;
    }
  } catch (e) {
    console.warn('Backend full membership fetch failed:', e);
  }
  return null;
}

/**
 * Calculate pricing for a product based on membership status.
 */
export function calculateProductPricing(product, isMember) {
  if (!product) {
    return {
      mrp: 0,
      offerPrice: 0,
      dpPrice: 0,
      activePrice: 0,
      pv: 0,
      isMember: false,
      showPv: true,
      hasOffer: false,
      discountPercent: 0
    };
  }

  const official = product.id ? OFFICIAL_DISTRIBUTOR_PRICES[product.id] : null;
  const rawPrice = Number(product.price) > 0
    ? Number(product.price)
    : Number(product.originalPrice || official?.mrp || official?.dpPrice || 1000);

  const mrp = Number(product.originalPrice) || Number(product.mrp) || (official?.mrp ? official.mrp : Math.round(rawPrice * 1.15));
  const offerPrice = Number(product.price) > 0 ? Number(product.price) : (official?.mrp || mrp);

  // Use explicit DP price or official distributor price from live logged-in session, fallback ~18%
  const dpPrice = Number(product.dpPrice || product.distributorPrice || official?.dpPrice) || Math.round((offerPrice || mrp) * 0.82);
  const pv = Number(product.pv || official?.pv) || Math.round((offerPrice || mrp) * 4.5);

  const activePrice = isMember ? dpPrice : offerPrice;
  const showPv = true;

  const hasOffer = mrp > activePrice;
  const discountPercent = hasOffer ? Math.round(((mrp - activePrice) / mrp) * 100) : 0;

  return {
    mrp,
    offerPrice,
    dpPrice,
    activePrice,
    pv,
    isMember,
    showPv,
    hasOffer,
    discountPercent,
    savings: Math.max(0, mrp - activePrice)
  };
}

/**
 * Enroll or subscribe current user into membership with payment details.
 * Stores in MySQL Database through Spring Boot on port 8085!
 */
export async function enrollMembership(user, plan = 'ANNUAL', paymentDetails = {}) {
  const effectiveUser = user || {
    name: 'Atomy Member',
    email: 'member@atomy.in',
    phone: '+91 98000 00000'
  };
  const registry = getMembersRegistry();
  const email = (effectiveUser.email || `${effectiveUser.username || 'user'}@atomy.in`).toLowerCase();
  const name = effectiveUser.name || effectiveUser.username || 'Atomy Customer';
  const phone = effectiveUser.phone || '+91 98000 00000';

  const settings = getMembershipSettings();
  const amountPaid = plan === 'MONTHLY' ? settings.monthlyFee : settings.annualFee;
  const paymentMethod = paymentDetails.method || 'RAZORPAY_UPI';
  const paymentId = paymentDetails.id || `pay_atomy_${Date.now()}`;

  const payload = {
    name,
    email,
    phone,
    plan,
    amountPaid,
    paymentMethod,
    paymentId,
    paymentStatus: 'PAID'
  };

  let savedMember = null;

  try {
    // 1. Post to MySQL database via Spring Boot with 3000ms timeout protection
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`${API_BASE}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      savedMember = await res.json();
    }
  } catch (err) {
    console.warn('Database membership save error, applying local fallback:', err);
  }

  // 2. Format member record for UI cache & retain existing Member ID
  const now = new Date();
  const expiry = new Date();
  if (plan === 'ANNUAL') {
    expiry.setFullYear(expiry.getFullYear() + 1);
  } else {
    expiry.setMonth(expiry.getMonth() + 1);
  }

  const existingReg = registry.find(m => (m.customerEmail || m.email || '').toLowerCase() === email);
  const retainedId = (savedMember?.id || savedMember?.memberId) || existingReg?.id || existingReg?.memberId || `ATM-MEM-${Math.floor(100 + Math.random() * 900)}`;

  const prevHistory = Array.isArray(savedMember?.purchaseHistory && savedMember.purchaseHistory.length > 0 ? savedMember.purchaseHistory : existingReg?.purchaseHistory)
    ? (savedMember?.purchaseHistory || existingReg.purchaseHistory)
    : (existingReg?.startDate ? [{
        cycle: 1,
        plan: existingReg.plan || 'MONTHLY',
        amountPaid: existingReg.amountPaid || (existingReg.plan === 'ANNUAL' ? 2499 : 299),
        paymentMethod: existingReg.paymentMethod || 'UPI',
        startDate: existingReg.startDate,
        expiryDate: existingReg.expiryDate,
        status: 'EXPIRED'
      }] : []);

  const currentCycleItem = {
    cycle: prevHistory.length + 1,
    plan,
    amountPaid,
    paymentMethod,
    paymentId,
    startDate: now.toISOString().split('T')[0],
    expiryDate: expiry.toISOString().split('T')[0],
    status: 'ACTIVE'
  };

  const consolidatedHistory = [...prevHistory.filter(h => h.status !== 'ACTIVE'), currentCycleItem];

  const memberRecord = {
    ...(savedMember || {}),
    id: retainedId,
    memberId: retainedId,
    name,
    customerName: name,
    email,
    customerEmail: email,
    phone,
    customerPhone: phone,
    plan,
    status: 'ACTIVE',
    amountPaid,
    paymentMethod,
    paymentId,
    paymentStatus: 'PAID',
    startDate: now.toISOString().split('T')[0],
    expiryDate: expiry.toISOString().split('T')[0],
    timesPurchased: consolidatedHistory.length,
    purchaseHistory: consolidatedHistory,
    lifetimePv: savedMember?.lifetimePv || existingReg?.lifetimePv || 0,
    totalSavings: savedMember?.totalSavings || existingReg?.totalSavings || 0
  };

  const updatedRegistry = [memberRecord, ...registry.filter(m => (m.customerEmail || m.email || '').toLowerCase() !== email)];
  saveMembersRegistry(updatedRegistry);

  // Update current user session in localStorage so customer dashboard immediately reflects active status
  try {
    const rawSession = localStorage.getItem('atomy_current_user');
    const sessionUser = rawSession ? JSON.parse(rawSession) : {};
    if (sessionUser && (sessionUser.email === email || sessionUser.username === user.username || !sessionUser.email)) {
      sessionUser.isMember = true;
      sessionUser.membership = {
        active: true,
        status: 'ACTIVE',
        plan,
        startDate: memberRecord.startDate,
        joinedAt: memberRecord.startDate,
        expiryDate: memberRecord.expiryDate,
        id: retainedId,
        memberId: retainedId,
        timesPurchased: memberRecord.timesPurchased,
        purchaseHistory: memberRecord.purchaseHistory
      };
      localStorage.setItem('atomy_current_user', JSON.stringify(sessionUser));
      localStorage.setItem('atomy_current_membership_data', JSON.stringify(memberRecord));
      window.dispatchEvent(new CustomEvent('atomy:auth-change', { detail: sessionUser }));
    }
  } catch {}

  window.dispatchEvent(new CustomEvent('atomy:membership-activated', { detail: memberRecord }));
  window.dispatchEvent(new CustomEvent('atomy:membership-updated', { detail: memberRecord }));
  return memberRecord;
}
