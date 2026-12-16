import { Platform, NativeModules } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const CLOUD_API_BASE = 'https://atomy-india-368j.onrender.com/api';

const getLocalApiBase = () => {
  if (Platform.OS === 'web') {
    if (
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ) {
      return 'http://localhost:8085/api';
    }
    return null;
  }
  try {
    const scriptURL = NativeModules?.SourceCode?.scriptURL;
    if (scriptURL) {
      const host = scriptURL.split('://')[1]?.split('/')[0]?.split(':')[0];
      if (host && host !== 'localhost' && host !== '127.0.0.1') {
        return `http://${host}:8085/api`;
      }
    }
  } catch {}
  return 'http://192.168.100.203:8085/api';
};

export const getApiBase = () => {
  const local = getLocalApiBase();
  if (Platform.OS === 'web' && local) {
    return local;
  }
  return CLOUD_API_BASE;
};

const SESSION_KEY = 'atomy_distributor_mobile_session';
const SETTINGS_CACHE_PREFIX = 'atomy_hub_settings_';

export async function saveDistributorSession(session) {
  try {
    const raw = JSON.stringify(session);
    await AsyncStorage.setItem(SESSION_KEY, raw);
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SESSION_KEY, raw);
    }
  } catch (e) {
    console.warn('saveDistributorSession error:', e);
  }
}

export async function loadDistributorSession() {
  try {
    let raw = await AsyncStorage.getItem(SESSION_KEY);
    if (!raw && Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      raw = window.localStorage.getItem(SESSION_KEY);
    }
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function clearDistributorSession() {
  try {
    await AsyncStorage.removeItem(SESSION_KEY);
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(SESSION_KEY);
    }
  } catch {}
}

async function apiFetch(path, options = {}) {
  const base = getApiBase();
  const localBase = getLocalApiBase();
  const res = await fetch(`${base}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  if (res.status === 404 && localBase && base !== localBase) {
    const localRes = await fetch(`${localBase}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    const localData = await localRes.json().catch(() => ({}));
    if (!localRes.ok) {
      throw new Error(localData.error || localData.message || `Request failed (${localRes.status})`);
    }
    return localData;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || `Request failed (${res.status})`);
  }
  return data;
}

// Partner Authentication (Primary Distributor & Substitute Distributor ONLY - blocks Super Admin)
export async function loginDistributorApi(username, password) {
  const authUser = await apiFetch('/admin/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username: username.trim(), password }),
  });

  if (authUser.role !== 'DISTRIBUTOR_ADMIN') {
    throw new Error(
      'Super Admin accounts cannot sign in here. This Partner App is exclusively for Regional Distributors and Substitute Distributors.'
    );
  }

  return {
    ...authUser,
    distributorId: authUser.distributorId || authUser.id,
    loginTimestamp: Date.now(),
  };
}

export async function registerDistributorApi(payload) {
  const created = await apiFetch('/admin/pincodes/distributors', {
    method: 'POST',
    body: JSON.stringify({
      businessName: payload.businessName?.trim(),
      contactPerson: payload.contactPerson?.trim(),
      email: payload.email?.trim().toLowerCase(),
      phone: payload.phone?.trim(),
      primaryPincode: payload.primaryPincode?.trim(),
      city: payload.city?.trim() || 'City Hub',
      state: payload.state?.trim() || 'Tamil Nadu',
      hubAddress: payload.hubAddress?.trim() || '',
      password: payload.password,
      isSubDistributor: Boolean(payload.isSubDistributor),
    }),
  });

  // Auto sign-in right after successful hub registration
  try {
    return await loginDistributorApi(payload.email.trim().toLowerCase(), payload.password);
  } catch {
    return {
      ...created,
      role: 'DISTRIBUTOR_ADMIN',
      distributorId: created.distributorId || `DIST-${payload.primaryPincode?.trim()}`,
      distributorRole: payload.isSubDistributor ? 'SUB_DISTRIBUTOR' : 'PRIMARY_MANAGER',
      loginTimestamp: Date.now(),
    };
  }
}

export async function requestDistributorForgotOtp(identifier) {
  return apiFetch('/admin/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({
      email: identifier.trim(),
      distributorId: identifier.trim(),
      username: identifier.trim(),
    }),
  });
}

export async function verifyDistributorOtp(email, otp) {
  return apiFetch('/admin/auth/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim(), otp: otp.trim() }),
  });
}

export async function resetDistributorPassword(email, otp, newPassword) {
  return apiFetch('/admin/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim(), otp: otp.trim(), newPassword }),
  });
}

// Profile, Stats, Team & Leave Delegation
export async function fetchDistributorProfile(distributorId, email = '') {
  const q = new URLSearchParams();
  if (distributorId) q.set('distributorId', distributorId);
  if (email) q.set('email', email);
  return apiFetch(`/distributor/profile?${q.toString()}`);
}

export async function fetchDistributorStats(distributorId) {
  return apiFetch(`/distributor/stats?distributorId=${encodeURIComponent(distributorId)}`);
}

export async function fetchHubTeam(distributorId) {
  return apiFetch(`/distributor/team?distributorId=${encodeURIComponent(distributorId)}`);
}

export async function updateHubLeaveStatus(distributorId, { onLeave, delegatedToId, delegatedToName }) {
  return apiFetch(`/distributor/leave-status?distributorId=${encodeURIComponent(distributorId)}`, {
    method: 'PUT',
    body: JSON.stringify({ onLeave, delegatedToId, delegatedToName }),
  });
}

export async function updateDistributorSettings(distributorId, settingsPayload, email = '') {
  const q = new URLSearchParams();
  if (distributorId) q.set('distributorId', distributorId);
  if (email) q.set('email', email);
  try {
    const res = await apiFetch(`/distributor/settings?${q.toString()}`, {
      method: 'PUT',
      body: JSON.stringify(settingsPayload),
    });
    await AsyncStorage.setItem(`${SETTINGS_CACHE_PREFIX}${distributorId}`, JSON.stringify(settingsPayload));
    return res;
  } catch (err) {
    await AsyncStorage.setItem(`${SETTINGS_CACHE_PREFIX}${distributorId}`, JSON.stringify(settingsPayload));
    throw err;
  }
}

// Orders, Tracking, Store Pickup OTP, Refunds & Replacements
export async function fetchDistributorOrders(distributorId, status = 'ALL') {
  const q = new URLSearchParams({ distributorId });
  if (status && status !== 'ALL') q.set('status', status);
  return apiFetch(`/distributor/orders?${q.toString()}`);
}

export async function updateDistributorOrderStatus(orderId, distributorId, status, extraData = {}) {
  return apiFetch(
    `/distributor/orders/${encodeURIComponent(orderId)}/status?distributorId=${encodeURIComponent(distributorId)}`,
    {
      method: 'PUT',
      body: JSON.stringify({ status, ...extraData }),
    }
  );
}

export async function updateDistributorPaymentStatus(orderId, distributorId, paymentStatus = 'PAID') {
  return apiFetch(
    `/distributor/orders/${encodeURIComponent(orderId)}/payment-status?distributorId=${encodeURIComponent(distributorId)}`,
    {
      method: 'PUT',
      body: JSON.stringify({ paymentStatus }),
    }
  );
}

export async function updateDistributorOrderTracking(orderId, distributorId, trackingPayload) {
  return apiFetch(
    `/distributor/orders/${encodeURIComponent(orderId)}/tracking?distributorId=${encodeURIComponent(distributorId)}`,
    {
      method: 'PUT',
      body: JSON.stringify(trackingPayload),
    }
  );
}

export async function updateDistributorPickupStatus(orderId, distributorId, pickupStatus) {
  return apiFetch(
    `/distributor/orders/${encodeURIComponent(orderId)}/pickup-status?distributorId=${encodeURIComponent(distributorId)}`,
    {
      method: 'PUT',
      body: JSON.stringify({ pickupStatus }),
    }
  );
}

export async function sendPickupOtp(orderId, distributorId) {
  return apiFetch(
    `/distributor/orders/${encodeURIComponent(orderId)}/send-pickup-otp?distributorId=${encodeURIComponent(distributorId)}`,
    { method: 'POST', body: JSON.stringify({}) }
  );
}

export async function verifyPickupOtp(orderId, otp, distributorId) {
  return apiFetch(
    `/distributor/orders/${encodeURIComponent(orderId)}/verify-pickup-otp?distributorId=${encodeURIComponent(distributorId)}`,
    {
      method: 'POST',
      body: JSON.stringify({ otp: String(otp || '').trim() }),
    }
  );
}

export async function processDistributorRefund(orderId, distributorId, payload = {}) {
  return apiFetch(
    `/distributor/orders/${encodeURIComponent(orderId)}/refund?distributorId=${encodeURIComponent(distributorId)}`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export async function processDistributorReplacement(orderId, distributorId, payload = {}) {
  return apiFetch(
    `/distributor/orders/${encodeURIComponent(orderId)}/replacement?distributorId=${encodeURIComponent(distributorId)}`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

// Inventory
export async function fetchDistributorInventory(distributorId) {
  try {
    return await apiFetch(`/distributor/inventory?distributorId=${encodeURIComponent(distributorId)}`);
  } catch (err) {
    if (String(err.message || '').toLowerCase().includes('standby')) {
      return [];
    }
    throw err;
  }
}

export async function updateDistributorStock(distributorId, productId, stockQuantity, lowStockThreshold = 10) {
  return apiFetch(
    `/distributor/inventory/${encodeURIComponent(productId)}?distributorId=${encodeURIComponent(distributorId)}`,
    {
      method: 'PUT',
      body: JSON.stringify({ stockQuantity: Number(stockQuantity), lowStockThreshold: Number(lowStockThreshold) }),
    }
  );
}

export async function updateAdminProduct(productId, productData) {
  return apiFetch(`/admin/products/${encodeURIComponent(productId)}`, {
    method: 'PUT',
    body: JSON.stringify(productData),
  });
}

export async function fetchAvailableProducts(distributorId) {
  return apiFetch(`/distributor/available-products?distributorId=${encodeURIComponent(distributorId)}`);
}

export async function addProductToInventory(distributorId, productId, stockQuantity = 25, lowStockThreshold = 10) {
  return apiFetch(
    `/distributor/inventory/${encodeURIComponent(productId)}?distributorId=${encodeURIComponent(distributorId)}`,
    {
      method: 'POST',
      body: JSON.stringify({ stockQuantity: Number(stockQuantity), lowStockThreshold: Number(lowStockThreshold) }),
    }
  );
}

export async function removeProductFromInventory(distributorId, productId) {
  return apiFetch(
    `/distributor/inventory/${encodeURIComponent(productId)}?distributorId=${encodeURIComponent(distributorId)}`,
    { method: 'DELETE' }
  );
}

// Territory Customers & Membership Accounts
export async function fetchDistributorCustomers(distributorId) {
  return apiFetch(`/distributor/customers?distributorId=${encodeURIComponent(distributorId)}`);
}

export async function fetchAllMembersFromBackend() {
  try {
    const data = await apiFetch('/admin/membership/members');
    const list = Array.isArray(data) ? data : Array.isArray(data?.members) ? data.members : [];
    return list.map((m) => {
      const startDateStr = m.startDate
        ? String(m.startDate).split('T')[0]
        : m.createdAt
          ? String(m.createdAt).split('T')[0]
          : '';
      let expiryDateStr = m.expiryDate ? String(m.expiryDate).split('T')[0] : '';
      if (!expiryDateStr && startDateStr) {
        try {
          const d = new Date(startDateStr);
          if (!isNaN(d.getTime())) {
            if (String(m.plan || '').toUpperCase().includes('MONTH')) d.setMonth(d.getMonth() + 1);
            else d.setFullYear(d.getFullYear() + 1);
            expiryDateStr = d.toISOString().split('T')[0];
          }
        } catch {}
      }
      return {
        ...m,
        id: m.id || m.memberId,
        memberCode: m.memberCode || m.id || m.memberId,
        name: m.customerName || m.fullName || m.name,
        email: m.customerEmail || m.email,
        phone: m.customerPhone || m.phone,
        pincode: m.pincode || m.pin || '',
        expiryDate: expiryDateStr,
      };
    });
  } catch (err) {
    console.warn('fetchAllMembersFromBackend error:', err.message);
    return [];
  }
}

// Customer Support Tickets
export async function fetchDistributorTickets(distributorId) {
  try {
    const list = await apiFetch(`/distributor/tickets?distributorId=${encodeURIComponent(distributorId)}`);
    if (Array.isArray(list)) return list;
  } catch {}
  try {
    const all = await apiFetch('/admin/support/tickets');
    if (Array.isArray(all)) {
      return all.filter((t) => t.assignedDistributorId === distributorId || !t.assignedDistributorId);
    }
  } catch {}
  return [];
}

export async function replyDistributorTicket(ticketId, payload) {
  return apiFetch(`/admin/support/tickets/${encodeURIComponent(ticketId)}/reply`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateDistributorTicketStatus(ticketId, status) {
  return apiFetch(`/admin/support/tickets/${encodeURIComponent(ticketId)}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  });
}

// Warehouse Stock Purchase
export async function fetchWarehouseCatalog() {
  return apiFetch('/distributor/warehouse-catalog');
}

export async function fetchWarehousePurchases(distributorId) {
  const q = distributorId ? `?distributorId=${encodeURIComponent(distributorId)}` : '';
  return apiFetch(`/distributor/warehouse-purchases${q}`);
}

export async function purchaseWarehouseStock(distributorId, items, paymentMethod = 'ONLINE_UPI', paymentReference = '') {
  return apiFetch('/distributor/warehouse-purchase', {
    method: 'POST',
    body: JSON.stringify({
      distributorId,
      items,
      paymentMethod,
      paymentReference,
    }),
  });
}

// Binary Referral Network Tree & Onboarding
export async function fetchReferralTree(distributorId) {
  return apiFetch(`/distributor/${encodeURIComponent(distributorId)}/referral-tree`);
}

export async function referOnboardDistributor(distributorId, payload) {
  return apiFetch(`/distributor/${encodeURIComponent(distributorId)}/refer-onboard`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// Distributor Notice & Announcements
export async function fetchDistributorNotices() {
  return apiFetch('/notices/published?audience=DISTRIBUTOR');
}
