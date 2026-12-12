// Membership Service for Atomy India
// Manages single-class Atomy Distributor Membership, Monthly & Annual plans, DP / PV pricing logic
// Synced with Spring Boot MySQL backend on port 8085

const isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const defaultBase = isLocal ? 'http://localhost:8085/api' : 'https://atomy-india-368j.onrender.com/api';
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

export function calculateLocalUpgradePreview(memberRecord, settingsInput = null) {
  const settings = settingsInput || getMembershipSettings();
  const yearlyPlanPrice = Number(settings.annualFee || 2499);
  const monthlyFee = Number(settings.monthlyFee || 299);

  if (!memberRecord || String(memberRecord.status || '').toUpperCase() !== 'ACTIVE') {
    return { eligible: false, reason: 'No active Monthly membership found.', yearlyPlanPrice, finalPayableAmount: yearlyPlanPrice };
  }
  if (String(memberRecord.plan || '').toUpperCase() !== 'MONTHLY') {
    return { eligible: false, reason: 'Already on Annual plan.', currentPlan: memberRecord.plan, yearlyPlanPrice, finalPayableAmount: yearlyPlanPrice };
  }

  const start = memberRecord.startDate ? new Date(memberRecord.startDate) : new Date();
  const exp = memberRecord.expiryDate ? new Date(memberRecord.expiryDate) : null;
  if (!exp || Number.isNaN(exp.getTime())) {
    return { eligible: false, reason: 'Invalid expiry date.', yearlyPlanPrice, finalPayableAmount: yearlyPlanPrice };
  }

  const now = new Date();
  const msPerDay = 86400000;
  const rawDiff = Math.round((exp.getTime() - start.getTime()) / msPerDay);
  const totalDays = (rawDiff > 0 && rawDiff <= 35) ? rawDiff : 30;
  const rawRemaining = Math.max(0, Math.ceil((exp.getTime() - now.getTime()) / msPerDay));
  if (rawRemaining <= 0) {
    return { eligible: false, reason: 'Monthly membership has expired.', yearlyPlanPrice, finalPayableAmount: yearlyPlanPrice };
  }
  const remainingDays = Math.min(totalDays, rawRemaining);

  const currentPlanAmount = Number(memberRecord.amountPaid || monthlyFee);
  const rawCredit = Number(((currentPlanAmount / totalDays) * remainingDays).toFixed(2));
  const discountApplied = Math.min(yearlyPlanPrice, Math.max(0, rawCredit));
  const finalPayableAmount = Math.max(0, Number((yearlyPlanPrice - discountApplied).toFixed(2)));

  return {
    eligible: true,
    currentPlan: 'MONTHLY',
    currentPlanAmount,
    startDate: memberRecord.startDate,
    expiryDate: memberRecord.expiryDate,
    totalDays,
    remainingDays,
    existingPlanCredit: discountApplied,
    yearlyPlanPrice,
    discountApplied,
    finalPayableAmount,
  };
}

export async function fetchUpgradePreview(email, fallbackMember = null) {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (cleanEmail) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`${API_BASE}/upgrade-preview?email=${encodeURIComponent(cleanEmail)}`, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (res.ok) {
        return await res.json();
      }
    } catch (err) {
      console.warn('fetchUpgradePreview fallback:', err.message);
    }
  }
  return calculateLocalUpgradePreview(fallbackMember);
}

/**
 * Enroll, renew, or upgrade current user membership with payment verification & idempotency.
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
  const defaultAmount = plan === 'MONTHLY' ? settings.monthlyFee : settings.annualFee;
  const amountPaid = paymentDetails.amount !== undefined ? Number(paymentDetails.amount) : defaultAmount;
  const paymentMethod = paymentDetails.method || 'RAZORPAY_UPI';
  const paymentId = paymentDetails.id || `pay_atomy_${Date.now()}`;
  const idempotencyKey = paymentDetails.idempotencyKey || paymentId;
  const actionType = paymentDetails.actionType || '';

  const payload = {
    name,
    email,
    phone,
    plan,
    amountPaid,
    paymentMethod,
    paymentId,
    idempotencyKey,
    actionType,
    paymentStatus: paymentDetails.paymentStatus || 'PAID'
  };

  let savedMember = null;
  let serverHandled = false;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(`${API_BASE}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      savedMember = await res.json();
      serverHandled = true;
    } else if (res.status === 400 || res.status === 409) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Membership request rejected by server.');
    }
  } catch (err) {
    if (err.message && (err.message.includes('already have an active') || err.message.includes('Payment not completed') || err.message.includes('rejected'))) {
      throw err;
    }
    console.warn('Database membership save error, applying local fallback:', err);
  }

  let memberRecord;
  if (serverHandled && savedMember) {
    // Use backend record & purchaseHistory directly (no duplicate client append!)
    const hist = Array.isArray(savedMember.purchaseHistory) ? savedMember.purchaseHistory : [];
    memberRecord = {
      ...savedMember,
      id: savedMember.id || savedMember.memberId,
      memberId: savedMember.id || savedMember.memberId,
      name: savedMember.customerName || name,
      email: savedMember.customerEmail || email,
      phone: savedMember.customerPhone || phone,
      timesPurchased: savedMember.timesPurchased || Math.max(1, hist.length),
      purchaseHistory: hist,
    };
  } else {
    // Local offline fallback with duplicate prevention & proration support
    const existingReg = registry.find(m => (m.customerEmail || m.email || '').toLowerCase() === email);
    const existingActive = existingReg && String(existingReg.status || '').toUpperCase() === 'ACTIVE' && existingReg.expiryDate && new Date(existingReg.expiryDate) > new Date();
    const prevHistory = Array.isArray(existingReg?.purchaseHistory) ? [...existingReg.purchaseHistory] : [];

    // Idempotency check in local fallback
    if (prevHistory.some(h => h.paymentId === paymentId)) {
      return existingReg;
    }

    const now = new Date();
    const isUpgrade = existingActive && String(existingReg.plan || '').toUpperCase() === 'MONTHLY' && plan === 'ANNUAL';
    const expiry = new Date(isUpgrade || !existingActive ? now : new Date(existingReg.expiryDate));
    if (plan === 'ANNUAL') {
      expiry.setFullYear(expiry.getFullYear() + 1);
    } else {
      expiry.setMonth(expiry.getMonth() + 1);
    }

    const retainedId = existingReg?.id || existingReg?.memberId || `ATM-MEM-${Math.floor(100 + Math.random() * 900)}`;
    const normalizedPrev = prevHistory.map(h =>
      String(h.status || '').toUpperCase() === 'ACTIVE'
        ? { ...h, status: isUpgrade ? 'UPGRADED' : 'COMPLETED' }
        : h
    );

    const newCycle = {
      cycle: normalizedPrev.length + 1,
      plan,
      actionType: isUpgrade ? 'UPGRADE' : existingActive ? 'RENEW' : 'NEW',
      amountPaid,
      paymentMethod,
      paymentId,
      startDate: now.toISOString(),
      expiryDate: expiry.toISOString(),
      status: 'ACTIVE'
    };

    const consolidatedHistory = [...normalizedPrev, newCycle];
    memberRecord = {
      ...(existingReg || {}),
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
      startDate: isUpgrade || !existingActive ? now.toISOString() : existingReg.startDate,
      expiryDate: expiry.toISOString(),
      timesPurchased: consolidatedHistory.length,
      purchaseHistory: consolidatedHistory,
      lifetimePv: existingReg?.lifetimePv || 0,
      totalSavings: existingReg?.totalSavings || 0
    };
  }

  const updatedRegistry = [memberRecord, ...registry.filter(m => (m.customerEmail || m.email || '').toLowerCase() !== email)];
  saveMembersRegistry(updatedRegistry);

  try {
    const rawSession = localStorage.getItem('atomy_current_user');
    const sessionUser = rawSession ? JSON.parse(rawSession) : {};
    if (sessionUser && (sessionUser.email === email || sessionUser.username === effectiveUser.username || !sessionUser.email)) {
      sessionUser.isMember = true;
      sessionUser.membership = {
        active: true,
        status: 'ACTIVE',
        plan: memberRecord.plan || plan,
        startDate: memberRecord.startDate,
        joinedAt: memberRecord.startDate,
        expiryDate: memberRecord.expiryDate,
        id: memberRecord.id,
        memberId: memberRecord.id,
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
