const isLocalhost = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const defaultBaseUrl = isLocalhost ? 'http://localhost:8085/api' : 'https://atomy-india-368j.onrender.com/api';
const rawBase = (import.meta.env.VITE_API_BASE_URL || defaultBaseUrl).trim().replace(/\/+$/, '');
const API_BASE = rawBase.endsWith('/api') ? rawBase : `${rawBase}/api`;

// Customer APIs
export async function createCustomerOrder(orderData) {
  const res = await fetch(`${API_BASE}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(orderData)
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(errorText || 'Failed to place order');
  }
  return res.json();
}

export async function getCustomerOrderTracking(orderId) {
  const res = await fetch(`${API_BASE}/tracking/${encodeURIComponent(orderId)}`);
  if (!res.ok) {
    if (res.status === 404) {
      throw new Error(`Tracking for order "${orderId}" was not found.`);
    }
    throw new Error('Failed to retrieve tracking details');
  }
  return res.json();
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

export async function sendDelayApologyEmail(orderId) {
  const res = await fetch(`${API_BASE}/admin/orders/${encodeURIComponent(orderId)}/send-delay-email`, {
    method: 'POST'
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(errorText || 'Failed to send delay apology email');
  }
  return res.json();
}

export async function triggerAllDelayedEmails() {
  const res = await fetch(`${API_BASE}/admin/orders/trigger-delayed-emails`, {
    method: 'POST'
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(errorText || 'Failed to trigger delayed emails');
  }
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

export const isDemoTicket = (t) => {
  if (!t) return false;
  const id = String(t.ticketId || t.id || '').trim();
  const subj = String(t.subject || '').trim().toLowerCase();
  const isDemoId = id.startsWith('TCK-20261010-7490') ||
         id.startsWith('TCK-20261009-550') ||
         id.startsWith('TICK-20261009-550') ||
         id.startsWith('TCK-514999') ||
         id.startsWith('TICK-514999') ||
         id.startsWith('TCK-20261030-3778') ||
         id.startsWith('TCK-20261007-8894') ||
         id.startsWith('TCK-20261006-4412') ||
         id.startsWith('TCK-20261005-1109') ||
         id.startsWith('TCK-20261004-9821') ||
         id.toUpperCase().includes('DEMO');
  const isDemoSubj = subj.includes('demo ticket') || subj.includes('sample inquiry') || subj.includes('test demo');
  return Boolean(isDemoId || isDemoSubj);
};

export async function fetchAdminTickets(statusFilter) {
  const url = statusFilter ? `${API_BASE}/admin/support/tickets?status=${statusFilter}` : `${API_BASE}/admin/support/tickets`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch support tickets');
  const data = await res.json();
  return Array.isArray(data) ? data.filter(t => !isDemoTicket(t)) : [];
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
    const rawPrice = Number(p.price) || 0;
    const rawMrp = Number(p.originalPrice) || 0;
    const safePrice = rawPrice > 0 ? rawPrice : (rawMrp > 0 ? rawMrp : 0);
    const safeMrp = rawMrp > 0 ? rawMrp : safePrice;
    return {
      ...p,
      price: safePrice,
      originalPrice: safeMrp,
      stockQuantity: inv ? inv.stockQuantity : (p.stockQuantity ?? 150),
      lowStockThreshold: inv ? inv.lowStockThreshold : (p.lowStockThreshold ?? 15),
      status: inv ? inv.status : (p.status || 'IN_STOCK')
    };
  });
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

export async function sendAdminPickupOtp(orderId) {
  const res = await fetch(`${API_BASE}/admin/orders/${encodeURIComponent(orderId)}/send-pickup-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || 'Failed to send pickup verification OTP');
  }
  return data;
}

export async function verifyAdminPickupOtp(orderId, otp) {
  const res = await fetch(`${API_BASE}/admin/orders/${encodeURIComponent(orderId)}/verify-pickup-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ otp })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || 'Failed to verify pickup OTP');
  }
  return data;
}

// =========================================================================
// CUSTOMER NOTICE BOARD APIs (SUPER ADMIN)
// =========================================================================
export function getNoticesStreamUrl() {
  return `${API_BASE}/notices/stream`;
}

export async function fetchAdminNotices() {
  const res = await fetch(`${API_BASE}/notices`);
  if (!res.ok) throw new Error('Failed to fetch notices');
  return res.json();
}

export async function fetchDistributorNotices() {
  const res = await fetch(`${API_BASE}/notices/published?audience=DISTRIBUTOR`);
  if (!res.ok) throw new Error('Failed to fetch distributor notices');
  return res.json();
}

export async function createAdminNotice(noticeData) {
  const res = await fetch(`${API_BASE}/notices`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(noticeData)
  });
  if (!res.ok) throw new Error('Failed to create notice');
  return res.json();
}

export async function updateAdminNotice(id, noticeData) {
  const res = await fetch(`${API_BASE}/notices/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(noticeData)
  });
  if (!res.ok) throw new Error('Failed to update notice');
  return res.json();
}

export async function toggleAdminNoticePin(id) {
  const res = await fetch(`${API_BASE}/notices/${encodeURIComponent(id)}/pin`, {
    method: 'PATCH'
  });
  if (!res.ok) throw new Error('Failed to toggle notice pin');
  return res.json();
}

export async function toggleAdminNoticeStatus(id) {
  const res = await fetch(`${API_BASE}/notices/${encodeURIComponent(id)}/status`, {
    method: 'PATCH'
  });
  if (!res.ok) throw new Error('Failed to toggle notice status');
  return res.json();
}

export async function deleteAdminNotice(id) {
  const res = await fetch(`${API_BASE}/notices/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
  if (!res.ok) throw new Error('Failed to delete notice');
  return res.json();
}

export async function fetchDistributorStockInterests(distributorId) {
  if (!distributorId) return { requests: [], byProductCounts: {} };
  const res = await fetch(`${API_BASE}/stock-interests/distributor/${encodeURIComponent(distributorId)}`);
  if (!res.ok) return { requests: [], byProductCounts: {} };
  return res.json();
}



