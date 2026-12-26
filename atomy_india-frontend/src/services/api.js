import { ALL_CATALOG_PRODUCTS } from '../data/mockData';

const isLocalhost = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const defaultBaseUrl = isLocalhost ? 'http://localhost:8085/api' : 'https://atomy-india-368j.onrender.com/api';
const rawBase = (import.meta.env.VITE_API_BASE_URL || defaultBaseUrl).trim().replace(/\/+$/, '');
const API_BASE = rawBase.endsWith('/api') ? rawBase : `${rawBase}/api`;

// Customer APIs
export async function fetchHubDetails(pincode) {
  const pin = (pincode || (typeof localStorage !== 'undefined' ? localStorage.getItem('atomy_customer_delivery_pincode') : '') || '635001').trim();
  try {
    const res = await fetch(`${API_BASE}/pincodes/hub-details?pincode=${encodeURIComponent(pin)}`);
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('API fetchHubDetails fallback:', err.message);
  }

  // Strict 1:1 distributor hub fallback
  let hubData = null;
  if (pin === '635002') {
    hubData = {
      found: true,
      distributorId: 'DIST-635002',
      hubName: 'Selva atomy hub',
      hubAddress: 'RK Tower, Rayakotta main road, bayanapalli, Krishnagiri - 635002',
      contactPerson: 'Selva Kumar (Hub Manager)',
      phone: '+91 95388 53454',
      email: 'selvakumarc029@gmail.com',
      pincode: '635002',
      city: 'Krishnagiri',
      state: 'Tamil Nadu',
      operatingHours: 'Mon – Sat: 9:30 AM – 7:30 PM',
      pickupInstructions: 'Present your Order ID or downloaded Invoice PDF at the counter to collect your order.',
      defaultCourierPartner: 'Blue Dart Express',
      doorstepDeliveryEnabled: true,
      hubPickupEnabled: true,
      dispatchSla: 'Within 24-48 Hours',
      deliveryDuration: '1 – 2 Days'
    };
  } else if (pin === '635202') {
    hubData = {
      found: true,
      distributorId: 'DIST-635202',
      hubName: 'krishnapuram atomy hub',
      hubAddress: 'No 55, MN traders, Krishnapuram, dharmapuri main road, Dharmapuri-635202',
      contactPerson: 'Munusamy (Hub Manager)',
      phone: '+91 88836 65452',
      email: 'naveen.mn7878@gmail.com',
      pincode: '635202',
      city: 'Dharmapuri',
      state: 'Tamil Nadu',
      operatingHours: 'Mon – Sat: 9:30 AM – 7:30 PM',
      pickupInstructions: 'Present your Order ID or downloaded Invoice PDF at the counter to collect your order.',
      defaultCourierPartner: 'DTDC Express India',
      doorstepDeliveryEnabled: true,
      hubPickupEnabled: true,
      dispatchSla: 'Within 24-48 Hours',
      deliveryDuration: '1 – 2 Days'
    };
  }

  if (hubData && typeof localStorage !== 'undefined') {
    try {
      const cached = localStorage.getItem(`atomy_hub_logistics_${hubData.distributorId}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed.defaultCourierPartner) hubData.defaultCourierPartner = parsed.defaultCourierPartner;
        if (parsed.doorstepDeliveryEnabled !== undefined) hubData.doorstepDeliveryEnabled = parsed.doorstepDeliveryEnabled;
        if (parsed.hubPickupEnabled !== undefined) hubData.hubPickupEnabled = parsed.hubPickupEnabled;
        if (parsed.dispatchSla) hubData.dispatchSla = parsed.dispatchSla;
        if (parsed.deliveryDuration) hubData.deliveryDuration = parsed.deliveryDuration;
      }
    } catch {}
    return hubData;
  }
  if (hubData) return hubData;
  return {
    found: false,
    distributorId: null,
    hubName: 'No Regional Hub Available',
    hubAddress: 'No regional hub currently serves this delivery PIN code.',
    contactPerson: 'Logistics Desk',
    phone: '+91 1800 123 4567',
    email: 'support.india@atomy.com',
    pincode: pin,
    city: 'Unavailable',
    state: 'India',
    isDeliverable: false
  };
}

export async function checkPincodeInventory(pincode) {
  const pin = String(pincode || '').trim();
  if (!pin) return { isDeliverable: true, itemsStock: {} };

  try {
    const res = await fetch(`${API_BASE}/products?pincode=${encodeURIComponent(pin)}`);
    if (res.ok) {
      const products = await res.json();
      if (Array.isArray(products) && products.length > 0) {
        const prodMap = {};
        let anyInStock = false;
        products.forEach(p => {
          const qty = p.stockQuantity !== undefined ? Number(p.stockQuantity) : 0;
          const inStk = Boolean(p.inStock) && qty >= 2;
          if (inStk) anyInStock = true;
          prodMap[p.id] = {
            stockQuantity: qty,
            inStock: inStk,
            hubId: p.regionalHubId,
            hubName: p.regionalHubName
          };
        });
        return { isDeliverable: anyInStock, itemsStock: prodMap, raw: products };
      }
    }
  } catch (err) {
    console.debug('checkPincodeInventory quiet note:', err?.message || err);
  }

  // Fallback if backend is offline / remote error:
  // Only known assigned distributor PINs (strictly 635002 for Selva) have inventory.
  // Other PINs without an assigned hub have 0 stock.
  const hasKnownHub = pin === '635002';
  const prodMap = {};
  if (Array.isArray(ALL_CATALOG_PRODUCTS)) {
    ALL_CATALOG_PRODUCTS.forEach(p => {
      prodMap[p.id] = {
        stockQuantity: hasKnownHub ? (p.stockQuantity !== undefined ? Number(p.stockQuantity) : 50) : 0,
        inStock: hasKnownHub ? (p.inStock !== false) : false
      };
    });
  }
  return { isDeliverable: hasKnownHub, itemsStock: prodMap };
}

export async function createCustomerOrder(orderData) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 18000);
  try {
    const res = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderData),
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(errorText || 'Failed to place order');
    }
    return await res.json();
  } catch (err) {
    clearTimeout(timeoutId);
    // If remote endpoint failed/timed out, try localhost backend if available
    if (!API_BASE.includes('localhost:8085')) {
      try {
        const localCtrl = new AbortController();
        const localTimeout = setTimeout(() => localCtrl.abort(), 3500);
        const localRes = await fetch('http://localhost:8085/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(orderData),
          signal: localCtrl.signal
        });
        clearTimeout(localTimeout);
        if (localRes.ok) {
          return await localRes.json();
        }
      } catch (localErr) {}
    }
    throw err;
  }
}

export async function syncUnsyncedOrdersToBackend() {
  // Orders must only be created when a customer places an order at checkout.
  // Never auto-resurrect stale demo orders from localStorage into the backend database.
  return;
}

export async function getCustomerOrderTracking(orderId) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${API_BASE}/tracking/${encodeURIComponent(orderId)}`, {
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    if (!res.ok) {
      if (res.status === 404) {
        throw new Error(`Tracking for order "${orderId}" was not found.`);
      }
      throw new Error('Failed to retrieve tracking details');
    }
    return await res.json();
  } catch (err) {
    clearTimeout(timeoutId);
    // If remote endpoint failed/timed out, try localhost backend if available
    if (!API_BASE.includes('localhost:8085')) {
      try {
        const localCtrl = new AbortController();
        const localTimeout = setTimeout(() => localCtrl.abort(), 3000);
        const localRes = await fetch(`http://localhost:8085/api/tracking/${encodeURIComponent(orderId)}`, {
          signal: localCtrl.signal
        });
        clearTimeout(localTimeout);
        if (localRes.ok) {
          return await localRes.json();
        }
      } catch (localErr) {}
    }
    throw err;
  }
}

export async function submitSupportTicket(ticketData) {
  const res = await fetch(`${API_BASE}/support/tickets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(ticketData)
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(errorText || 'Failed to submit ticket');
  }
  return res.json();
}

export async function getSupportTicket(ticketId) {
  const res = await fetch(`${API_BASE}/support/tickets/${encodeURIComponent(ticketId)}`);
  if (!res.ok) {
    if (res.status === 404) {
      throw new Error(`Ticket "${ticketId}" was not found.`);
    }
    throw new Error('Failed to retrieve support ticket');
  }
  return res.json();
}

export async function getCustomerTicketsByEmail(email) {
  const res = await fetch(`${API_BASE}/support/tickets?email=${encodeURIComponent(email)}`);
  if (!res.ok) throw new Error('Failed to retrieve customer tickets');
  return res.json();
}

export async function addCustomerTicketReply(ticketId, message) {
  const res = await fetch(`${API_BASE}/support/tickets/${encodeURIComponent(ticketId)}/reply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, sender: 'CUSTOMER' })
  });
  if (!res.ok) throw new Error('Failed to post reply');
  return res.json();
}

// Admin APIs
export async function fetchAdminStats() {
  const res = await fetch(`${API_BASE}/admin/dashboard/stats`);
  if (!res.ok) throw new Error('Failed to fetch dashboard stats');
  return res.json();
}

export async function fetchAdminOrders(statusFilter) {
  const url = statusFilter ? `${API_BASE}/admin/orders?status=${statusFilter}` : `${API_BASE}/admin/orders`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch orders');
  return res.json();
}

export async function updateAdminOrderStatus(orderId, newStatus, extraData = {}) {
  const res = await fetch(`${API_BASE}/admin/orders/${encodeURIComponent(orderId)}/status?status=${newStatus}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: newStatus, ...extraData })
  });
  if (!res.ok) throw new Error('Failed to update order status');
  return res.json();
}

export async function updateAdminOrderTracking(orderId, trackingData) {
  const res = await fetch(`${API_BASE}/admin/orders/${encodeURIComponent(orderId)}/tracking`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(trackingData)
  });
  if (!res.ok) throw new Error('Failed to update tracking');
  return res.json();
}

export async function fetchAdminInventory(alertOnly = false) {
  const url = alertOnly ? `${API_BASE}/admin/inventory?alertOnly=true` : `${API_BASE}/admin/inventory`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch inventory');
  return res.json();
}

export async function updateAdminStock(productId, availableQuantity, lowStockThreshold) {
  const res = await fetch(`${API_BASE}/admin/inventory/${encodeURIComponent(productId)}/stock`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      quantity: availableQuantity,
      isAbsolute: true,
      lowStockThreshold: lowStockThreshold
    })
  });
  if (!res.ok) throw new Error('Failed to update inventory stock');
  return res.json();
}

export async function createAdminProduct(productData) {
  const res = await fetch(`${API_BASE}/admin/products`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(productData)
  });
  if (!res.ok) throw new Error('Failed to create product');
  return res.json();
}

export async function updateAdminProduct(productId, productData) {
  const res = await fetch(`${API_BASE}/admin/products/${encodeURIComponent(productId)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(productData)
  });
  if (!res.ok) throw new Error('Failed to update product');
  return res.json();
}

export async function deleteAdminProduct(productId) {
  const res = await fetch(`${API_BASE}/admin/products/${encodeURIComponent(productId)}`, {
    method: 'DELETE'
  });
  if (!res.ok) throw new Error('Failed to remove product');
  return true;
}

export async function fetchAdminTickets(statusFilter) {
  const url = statusFilter ? `${API_BASE}/admin/support/tickets?status=${statusFilter}` : `${API_BASE}/admin/support/tickets`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch support tickets');
  return res.json();
}

export async function replyAdminTicket(ticketId, message) {
  const res = await fetch(`${API_BASE}/admin/support/tickets/${encodeURIComponent(ticketId)}/reply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, sender: 'ADMIN' })
  });
  if (!res.ok) throw new Error('Failed to send admin reply');
  return res.json();
}

export async function updateAdminTicketStatus(ticketId, status) {
  const res = await fetch(`${API_BASE}/admin/support/tickets/${encodeURIComponent(ticketId)}/status?status=${status}`, {
    method: 'PUT'
  });
  if (!res.ok) throw new Error('Failed to update ticket status');
  return res.json();
}

export async function clearAllAdminTickets() {
  const res = await fetch(`${API_BASE}/admin/support/tickets`, {
    method: 'DELETE'
  });
  if (!res.ok) throw new Error('Failed to clear tickets');
  return res.json();
}

export async function fetchAdminProducts() {
  const [prodRes, invRes] = await Promise.all([
    fetch(`${API_BASE}/products`),
    fetch(`${API_BASE}/admin/inventory`).catch(() => null)
  ]);
  if (!prodRes.ok) throw new Error('Failed to fetch products');
  const products = await prodRes.json();
  const inventory = invRes && invRes.ok ? await invRes.json() : [];

  const invMap = new Map();
  if (Array.isArray(inventory)) {
    inventory.forEach(inv => {
      if (inv.productId) invMap.set(inv.productId, inv);
    });
  }

  return products.map(p => {
    const inv = invMap.get(p.id);
    return {
      ...p,
      stockQuantity: inv ? inv.stockQuantity : (p.stockQuantity ?? 150),
      lowStockThreshold: inv ? inv.lowStockThreshold : (p.lowStockThreshold ?? 15),
      status: inv ? inv.status : (p.status || 'IN_STOCK')
    };
  });
}

// ==========================================
// CUSTOMER AUTH & REGISTRATION API (MYSQL)
// ==========================================

export async function registerCustomer(customerData) {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(customerData)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || 'Registration failed');
  }
  return data;
}

export async function loginCustomer(credentials) {
  try {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials)
    });
    if (res.status === 503) {
      throw new Error('Backend server is suspended on Render (503 Service Unavailable).');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || 'Sign in failed');
    }
    return data;
  } catch (err) {
    if (err.message && err.message.toLowerCase().includes('failed to fetch')) {
      throw new Error('Backend server is suspended or sleeping on Render. Please resume it on Render dashboard.');
    }
    throw err;
  }
}

export async function googleAuthCustomer(googleData) {
  const res = await fetch(`${API_BASE}/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(googleData)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || 'Google authentication failed');
  }
  return data;
}

export async function fetchAdminCustomers() {
  const res = await fetch(`${API_BASE}/admin/customers`);
  if (!res.ok) throw new Error('Failed to fetch customers list');
  return res.json();
}

export async function fetchAdminProfile() {
  const res = await fetch(`${API_BASE}/admin/profile`);
  if (!res.ok) throw new Error('Failed to fetch admin profile');
  return res.json();
}

export async function updateAdminProfile(profileData) {
  const res = await fetch(`${API_BASE}/admin/profile`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profileData)
  });
  if (!res.ok) throw new Error('Failed to update admin profile in database');
  return res.json();
}

export async function getCustomerProfile(email) {
  if (!email) return null;
  try {
    const res = await fetch(`${API_BASE}/customer/profile?email=${encodeURIComponent(email.trim().toLowerCase())}`);
    if (res.ok) {
      const data = await res.json();
      const customer = data.customer || data;
      if (data.membership && customer) {
        customer.membership = data.membership;
      }
      return customer;
    }
  } catch (err) {
    console.debug('Error fetching customer profile:', err);
  }
  return null;
}

export async function updateCustomerProfile(profileData) {
  try {
    const res = await fetch(`${API_BASE}/customer/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profileData)
    });
    if (!res.ok) throw new Error('Failed to update customer profile in database');
    return await res.json();
  } catch (err) {
    console.debug('Error updating customer profile:', err);
    return null;
  }
}

// Password Reset APIs via Brevo
export async function requestForgotPasswordOtp(email) {
  const res = await fetch(`${API_BASE}/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || 'Failed to send password reset code.');
  }
  return data;
}

export async function verifyPasswordOtp(email, otp) {
  const res = await fetch(`${API_BASE}/auth/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || 'Invalid or expired verification code.');
  }
  return data;
}

export async function resetCustomerPassword(email, otp, newPassword) {
  const res = await fetch(`${API_BASE}/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp, newPassword })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || 'Failed to reset password.');
  }
  return data;
}

/**
 * Fetch dynamic ratings summary directly from MongoDB
 */
let memoryRatingsSummary = null;

export async function fetchRatingsSummary() {
  try {
    const res = await fetch(`${API_BASE}/customer/reviews/summary`);
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data === 'object') {
        memoryRatingsSummary = data;
        try {
          localStorage.setItem('atomy_product_ratings_db', JSON.stringify(data));
        } catch {}
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('atomy:ratings-summary-updated', { detail: data }));
        }
        return data;
      }
    }
  } catch (err) {
    console.warn('API fetchRatingsSummary note:', err.message);
  }
  return getStoredRatingsSummary();
}

export function getStoredRatingsSummary() {
  if (memoryRatingsSummary) return memoryRatingsSummary;
  try {
    const cached = typeof localStorage !== 'undefined' ? localStorage.getItem('atomy_product_ratings_db') : null;
    if (cached) {
      memoryRatingsSummary = JSON.parse(cached);
      return memoryRatingsSummary;
    }
  } catch {}
  return {};
}

// =========================================================================
// CUSTOMER NOTICE BOARD APIs
// =========================================================================
export function getNoticesStreamUrl() {
  return `${API_BASE}/notices/stream`;
}

export async function fetchPublishedNotices() {
  try {
    const res = await fetch(`${API_BASE}/notices/published`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        try {
          localStorage.setItem('atomy_published_notices_cache', JSON.stringify(data));
        } catch {}
        return data;
      }
    }
  } catch (err) {
    console.warn('API fetchPublishedNotices fallback:', err.message);
  }
  try {
    const cached = typeof localStorage !== 'undefined' ? localStorage.getItem('atomy_published_notices_cache') : null;
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

// =========================================================================
// OUT-OF-STOCK CUSTOMER INTEREST & RESTOCK NOTIFICATION APIs
// =========================================================================
export async function registerStockInterest({ productId, productName, customerEmail, customerName, pincode }) {
  const res = await fetch(`${API_BASE}/stock-interests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productId, productName, customerEmail, customerName, pincode }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || 'Could not record stock interest');
  }
  return data;
}

export async function fetchCustomerStockInterests(email) {
  if (!email) return [];
  try {
    const res = await fetch(`${API_BASE}/stock-interests/customer?email=${encodeURIComponent(email.trim())}`);
    if (res.ok) {
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    }
  } catch {}
  return [];
}





// =========================================================================
// SHARED CUSTOMER + PARTNER REVIEW VIDEOS APIs
// =========================================================================
export function resolveReviewVideoUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  if (s.startsWith('http://') || s.startsWith('https://')) return s;
  const root = API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : API_BASE;
  return s.startsWith('/') ? `${root}${s}` : `${root}/${s}`;
}

export async function fetchReviewVideos({ productId = '', category = '', q = '' } = {}) {
  const params = new URLSearchParams();
  if (productId) params.set('productId', productId);
  if (category && category !== 'ALL') params.set('category', category);
  if (q) params.set('q', q);
  const qs = params.toString() ? `?${params.toString()}` : '';
  const urls = [`${API_BASE}/review-videos${qs}`];
  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) return data;
      }
    } catch {}
  }
  return [];
}

export async function uploadReviewVideo({
  file,
  title,
  description = '',
  productId = '',
  productName = '',
  productImage = '',
  category = 'Health Care',
  authorId = '',
  authorName = 'Verified Customer',
  authorRole = 'CUSTOMER',
}) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('title', String(title || '').trim());
  formData.append('description', String(description || '').trim());
  formData.append('productId', String(productId || '').trim());
  formData.append('productName', String(productName || '').trim());
  formData.append('productImage', String(productImage || '').trim());
  formData.append('category', String(category || 'Atomy').trim());
  formData.append('authorId', String(authorId || '').trim());
  formData.append('authorName', String(authorName || 'Verified Customer').trim());
  formData.append('authorRole', String(authorRole || 'CUSTOMER').toUpperCase());

  const urls = [`${API_BASE}/review-videos/upload`];
  let lastError = null;
  for (const url of urls) {
    try {
      const res = await fetch(url, { method: 'POST', body: formData });
      if (res.ok) return await res.json();
      const errData = await res.json().catch(() => ({}));
      lastError = new Error(errData.error || errData.message || `Upload failed (${res.status})`);
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError || new Error('Could not upload review video');
}

export async function toggleLikeReviewVideo(id, increment = true) {
  const urls = [
    `${API_BASE}/review-videos/${encodeURIComponent(id)}/like?increment=${increment}`,
  ];
  for (const url of urls) {
    try {
      const res = await fetch(url, { method: 'POST' });
      if (res.ok) return await res.json();
    } catch {}
  }
  return null;
}

export async function translateReviewVideo(id, force = false) {
  const res = await fetch(
    `${API_BASE}/review-videos/${encodeURIComponent(id)}/translate?force=${force}`,
    { method: 'POST' }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || `Translation failed (${res.status})`);
  }
  return data;
}

export async function dubReviewVideo(id, lang, force = false) {
  const res = await fetch(
    `${API_BASE}/review-videos/${encodeURIComponent(id)}/dub?lang=${encodeURIComponent(lang)}&force=${force}`,
    { method: 'POST' }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || `Voice dubbing failed (${res.status})`);
  }
  return data;
}
