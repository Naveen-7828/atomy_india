const isLocalhost = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const defaultBaseUrl = isLocalhost ? 'http://localhost:8085/api' : 'https://atomy-india-368j.onrender.com/api';
const rawBase = (import.meta.env.VITE_API_BASE_URL || defaultBaseUrl).trim().replace(/\/+$/, '');
const API_BASE = rawBase.endsWith('/api') ? rawBase : `${rawBase}/api`;

export async function lookupPincodeArea(pin) {
  const cleanPin = String(pin || '').trim();
  if (cleanPin.length !== 6) return null;

  // 1. Backend MongoDB + Server-side India Post lookup (most accurate, no browser SSL issues)
  try {
    const res = await fetch(`${API_BASE}/pincodes/lookup?pincode=${encodeURIComponent(cleanPin)}`);
    if (res.ok) {
      const data = await res.json();
      if (data && data.valid) {
        const office = data.officeName && !String(data.officeName).startsWith('Local Area (') ? data.officeName : '';
        const district = data.district && data.district !== 'General Delivery Zone' ? data.district : '';
        const stateName = data.state && data.state !== 'India' ? data.state : '';
        const text = [office, district, stateName].filter(Boolean).join(' • ');
        if (text) {
          return { text, district, state: stateName };
        }
      }
    }
  } catch {}

  // 2. Direct India Post fallback
  try {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`https://api.postalpincode.in/pincode/${cleanPin}`, { signal: controller.signal });
    clearTimeout(tid);
    const arr = await res.json();
    const first = Array.isArray(arr) ? arr[0] : null;
    const offices = first?.Status === 'Success' && Array.isArray(first.PostOffice) ? first.PostOffice : [];
    if (offices.length > 0) {
      const names = offices.slice(0, 3).map((po) => po.Name).filter(Boolean).join(', ');
      const district = offices[0]?.District || '';
      const stateName = offices[0]?.State || '';
      return {
        text: [names, district, stateName].filter(Boolean).join(' • '),
        district,
        state: stateName,
      };
    }
  } catch {}

  // 3. Zippopotam / Nominatim fallbacks
  try {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`https://api.zippopotam.us/in/${cleanPin}`, { signal: controller.signal });
    clearTimeout(tid);
    if (res.ok) {
      const zData = await res.json();
      const places = Array.isArray(zData?.places) ? zData.places : [];
      if (places.length > 0) {
        const names = places.slice(0, 3).map((p) => p['place name']).filter(Boolean).join(', ');
        const stateName = places[0]?.state || '';
        const text = [names, stateName].filter(Boolean).join(' • ');
        if (text) return { text, district: places[0]?.['place name'] || '', state: stateName };
      }
    }
  } catch {}

  try {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?postalcode=${encodeURIComponent(cleanPin)}&country=India&format=json&addressdetails=1&limit=1`,
      { signal: controller.signal }
    );
    clearTimeout(tid);
    if (res.ok) {
      const arr = await res.json();
      const first = Array.isArray(arr) ? arr[0] : null;
      const addr = first?.address || {};
      const area = addr.suburb || addr.village || addr.town || addr.city || addr.county || '';
      const district = addr.state_district || addr.city || addr.county || '';
      const stateName = addr.state || '';
      const text = [area, district, stateName].filter(Boolean).join(' • ');
      if (text) return { text, district, state: stateName };
    }
  } catch {}

  return null;
}

export async function loginAdminOrDistributor(username, password) {
  try {
    const res = await fetch(`${API_BASE}/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || err.message || 'Invalid administrative credentials. Access denied.');
    }
    return await res.json();
  } catch (err) {
    if (err.message && (err.message.includes('Failed to fetch') || err.message.includes('NetworkError'))) {
      throw new Error('Unable to connect to authentication server. Please ensure backend is running.');
    }
    throw err;
  }
}

export async function requestAdminForgotPasswordOtp(identifier) {
  const res = await fetch(`${API_BASE}/admin/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: identifier, distributorId: identifier, username: identifier })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.error || 'Failed to dispatch verification code.');
  }
  return data;
}

export async function verifyAdminOtp(email, otp) {
  const res = await fetch(`${API_BASE}/admin/auth/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.error || 'Invalid or expired verification code.');
  }
  return data;
}

export async function resetAdminPassword(email, otp, newPassword) {
  const res = await fetch(`${API_BASE}/admin/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp, newPassword })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.error || 'Failed to reset password.');
  }
  return data;
}

export async function fetchDistributorProfile(distributorId) {
  const res = await fetch(`${API_BASE}/distributor/profile?distributorId=${encodeURIComponent(distributorId)}`);
  if (!res.ok) throw new Error('Failed to fetch distributor profile');
  return res.json();
}

export async function fetchDistributorStats(distributorId) {
  const res = await fetch(`${API_BASE}/distributor/stats?distributorId=${encodeURIComponent(distributorId)}`);
  if (!res.ok) throw new Error('Failed to fetch distributor statistics');
  return res.json();
}

export async function fetchDistributorOrders(distributorId, status = 'ALL') {
  const url = `${API_BASE}/distributor/orders?distributorId=${encodeURIComponent(distributorId)}&status=${encodeURIComponent(status)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch territory orders');
  return res.json();
}

export async function updateDistributorPaymentStatus(orderId, distributorId, paymentStatus = 'PAID') {
  const url = `${API_BASE}/distributor/orders/${encodeURIComponent(orderId)}/payment-status?distributorId=${encodeURIComponent(distributorId)}`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ paymentStatus })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to update payment status');
  }
  return data;
}

export async function updateDistributorOrderStatus(orderId, distributorId, status, extraData = {}) {
  const url = `${API_BASE}/distributor/orders/${encodeURIComponent(orderId)}/status?distributorId=${encodeURIComponent(distributorId)}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 7000);

  const payload = {
    status,
    cancelReason: extraData.cancelReason || extraData.reason || undefined,
    cancelNotes: extraData.cancelNotes || undefined,
    ...extraData
  };

  try {
    const res = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    clearTimeout(timeoutId);
    console.warn('Sub-admin status endpoint fallback triggered:', err.message);
  }

  // Graceful fallback to admin orders status endpoint
  const fallbackUrl = `${API_BASE}/admin/orders/${encodeURIComponent(orderId)}/status`;
  const fbController = new AbortController();
  const fbTimeoutId = setTimeout(() => fbController.abort(), 5000);

  try {
    const fallbackRes = await fetch(fallbackUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: fbController.signal
    });
    clearTimeout(fbTimeoutId);
    if (fallbackRes.ok) {
      return await fallbackRes.json();
    }
  } catch (err) {
    clearTimeout(fbTimeoutId);
    console.warn('Fallback status endpoint error (optimistic update kept):', err.message);
  }
  return { success: true, status, ...payload };
}

export async function updateDistributorOrderTracking(orderId, distributorId, trackingPayload) {
  const url = `${API_BASE}/distributor/orders/${encodeURIComponent(orderId)}/tracking?distributorId=${encodeURIComponent(distributorId)}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 7000);

  try {
    const res = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(trackingPayload),
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    if (res.ok) {
      return await res.json();
    }
    const err = await res.json().catch(() => ({}));
    console.warn('Tracking server note:', err.error || res.statusText);
  } catch (err) {
    clearTimeout(timeoutId);
    console.warn('Tracking update notice (local optimistic update retained):', err.message);
  }
  return { success: true, tracking: trackingPayload };
}

export async function updateDistributorPickupStatus(orderId, distributorId, pickupStatus) {
  const url = `${API_BASE}/distributor/orders/${encodeURIComponent(orderId)}/pickup-status?distributorId=${encodeURIComponent(distributorId)}`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pickupStatus })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update pickup status');
  }
  return res.json();
}

export async function sendPickupOtp(orderId, distributorId) {
  const params = distributorId ? `?distributorId=${encodeURIComponent(distributorId)}` : '';
  const url = `${API_BASE}/distributor/orders/${encodeURIComponent(orderId)}/send-pickup-otp${params}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || 'Failed to send pickup verification OTP');
  }
  return data;
}

export async function verifyPickupOtp(orderId, otp, distributorId) {
  const params = distributorId ? `?distributorId=${encodeURIComponent(distributorId)}` : '';
  const url = `${API_BASE}/distributor/orders/${encodeURIComponent(orderId)}/verify-pickup-otp${params}`;
  const res = await fetch(url, {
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

export async function fetchDistributorCustomers(distributorId) {
  const res = await fetch(`${API_BASE}/distributor/customers?distributorId=${encodeURIComponent(distributorId)}`);
  if (!res.ok) throw new Error('Failed to fetch territory customers');
  return res.json();
}

// Super Admin Pincode Management APIs
export async function fetchPincodes(search = '', state = '', status = '', page = 0, size = 50) {
  const params = new URLSearchParams();
  if (search) params.append('search', search);
  if (state) params.append('state', state);
  if (status) params.append('status', status);
  params.append('page', page);
  params.append('size', size);
  const res = await fetch(`${API_BASE}/admin/pincodes?${params.toString()}`);
  if (!res.ok) throw new Error('Failed to fetch pincodes');
  return res.json();
}

export async function fetchPincodeStats() {
  const res = await fetch(`${API_BASE}/admin/pincodes/stats`);
  if (!res.ok) throw new Error('Failed to fetch territory stats');
  return res.json();
}

export async function fetchDistributorList() {
  const res = await fetch(`${API_BASE}/admin/pincodes/distributors`);
  if (!res.ok) throw new Error('Failed to fetch distributor list');
  return res.json();
}

export async function createDistributor(distributorData) {
  const res = await fetch(`${API_BASE}/admin/pincodes/distributors`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(distributorData)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to register distributor');
  }
  return res.json();
}

export async function assignPincode(pincode, distributorId) {
  const res = await fetch(`${API_BASE}/admin/pincodes/assign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pincode, distributorId })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to assign pincode');
  }
  return res.json();
}

export async function unassignPincode(pincode) {
  const res = await fetch(`${API_BASE}/admin/pincodes/unassign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pincode })
  });
  if (!res.ok) throw new Error('Failed to unassign pincode');
  return res.json();
}

export async function resendDistributorInvite(distributorId, password) {
  const res = await fetch(`${API_BASE}/admin/pincodes/distributors/${encodeURIComponent(distributorId)}/resend-invite`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to dispatch distributor invitation email');
  }
  return res.json();
}

export async function deleteDistributor(distributorId) {
  const res = await fetch(`${API_BASE}/admin/pincodes/distributors/${encodeURIComponent(distributorId)}`, {
    method: 'DELETE'
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to delete distributor');
  }
  return res.json();
}

export async function clearAllDistributors() {
  const res = await fetch(`${API_BASE}/admin/pincodes/distributors`, {
    method: 'DELETE'
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to clear all distributors');
  }
  return res.json();
}

// Regional Hub Stock & Inventory Management
export async function fetchDistributorInventory(distributorId) {
  const res = await fetch(`${API_BASE}/distributor/inventory?distributorId=${encodeURIComponent(distributorId)}`);
  if (!res.ok) throw new Error('Failed to fetch distributor regional inventory');
  return res.json();
}

export async function updateDistributorStock(distributorId, productId, stockQuantity, lowStockThreshold = 10) {
  const res = await fetch(`${API_BASE}/distributor/inventory/${encodeURIComponent(productId)}?distributorId=${encodeURIComponent(distributorId)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ stockQuantity, lowStockThreshold })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update regional stock');
  }
  return res.json();
}

export async function fetchAvailableProducts(distributorId) {
  const res = await fetch(`${API_BASE}/distributor/available-products?distributorId=${encodeURIComponent(distributorId)}`);
  if (!res.ok) throw new Error('Failed to fetch unstocked master catalog products');
  return res.json();
}

export async function addProductToInventory(distributorId, productId, stockQuantity = 25, lowStockThreshold = 10) {
  const res = await fetch(`${API_BASE}/distributor/inventory/${encodeURIComponent(productId)}?distributorId=${encodeURIComponent(distributorId)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ stockQuantity, lowStockThreshold })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to add product to regional inventory');
  }
  return res.json();
}

export async function removeProductFromInventory(distributorId, productId) {
  const res = await fetch(`${API_BASE}/distributor/inventory/${encodeURIComponent(productId)}?distributorId=${encodeURIComponent(distributorId)}`, {
    method: 'DELETE'
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to remove product from regional inventory');
  }
  return res.json();
}

export async function processDistributorRefund(orderId, distributorId, payload = {}) {
  const url = `${API_BASE}/distributor/orders/${encodeURIComponent(orderId)}/refund?distributorId=${encodeURIComponent(distributorId)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to process return and refund');
  }
  return res.json();
}

export async function processDistributorReplacement(orderId, distributorId, payload = {}) {
  const url = `${API_BASE}/distributor/orders/${encodeURIComponent(orderId)}/replacement?distributorId=${encodeURIComponent(distributorId)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to issue replacement');
  }
  return res.json();
}

export async function fetchHubTeam(distributorId) {
  const res = await fetch(`${API_BASE}/distributor/team?distributorId=${encodeURIComponent(distributorId)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to fetch hub team and co-managers');
  }
  return res.json();
}

export async function inviteHubSubstitute(distributorId, payload) {
  const res = await fetch(`${API_BASE}/distributor/invite-substitute?distributorId=${encodeURIComponent(distributorId)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to submit substitute invitation');
  }
  return data;
}

export async function updateDistributorApprovalStatus(distributorId, status) {
  const res = await fetch(`${API_BASE}/admin/pincodes/distributors/${encodeURIComponent(distributorId)}/status`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to update distributor approval status');
  }
  return data;
}

export async function updateHubLeaveStatus(distributorId, { onLeave, delegatedToId, delegatedToName }) {
  const res = await fetch(`${API_BASE}/distributor/leave-status?distributorId=${encodeURIComponent(distributorId)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ onLeave, delegatedToId, delegatedToName })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update hub operational / leave status');
  }
  return res.json();
}

export async function fetchDistributorTickets(distributorId) {
  try {
    const res = await fetch(`${API_BASE}/distributor/tickets?distributorId=${encodeURIComponent(distributorId)}`);
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('Direct distributor tickets fetch failed, trying fallback:', err);
  }
  try {
    const fallback = await fetch(`${API_BASE}/admin/support/tickets`);
    if (fallback.ok) {
      const data = await fallback.json();
      if (Array.isArray(data)) {
        return data.filter(t => t.assignedDistributorId === distributorId || !t.assignedDistributorId);
      }
    }
  } catch {}
  return [];
}

export async function updateDistributorSettings(distributorId, settingsPayload, email = '') {
  try {
    const queryParams = new URLSearchParams();
    if (distributorId) queryParams.set('distributorId', distributorId);
    if (email) queryParams.set('email', email);
    const res = await fetch(`${API_BASE}/distributor/settings?${queryParams.toString()}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settingsPayload)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to update distributor settings');
    }
    const data = await res.json();
    // Cache locally as well
    try {
      const key = `atomy_hub_logistics_${distributorId}`;
      localStorage.setItem(key, JSON.stringify(settingsPayload));
    } catch {}
    return data;
  } catch (err) {
    console.warn('Backend settings update failed, falling back to local storage cache:', err.message);
    try {
      const key = `atomy_hub_logistics_${distributorId}`;
      localStorage.setItem(key, JSON.stringify(settingsPayload));
    } catch {}
    return { success: true, localOnly: true, ...settingsPayload };
  }
}

export async function fetchWarehouseCatalog() {
  const res = await fetch(`${API_BASE}/distributor/warehouse-catalog`);
  if (!res.ok) throw new Error('Failed to load central warehouse catalog');
  return res.json();
}

export async function fetchWarehousePurchases(distributorId) {
  const url = distributorId
    ? `${API_BASE}/distributor/warehouse-purchases?distributorId=${encodeURIComponent(distributorId)}`
    : `${API_BASE}/distributor/warehouse-purchases`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to load warehouse purchase history');
  return res.json();
}

export async function fetchCentralHubLocation() {
  const res = await fetch(`${API_BASE}/distributor/central-hub-location`);
  if (!res.ok) throw new Error('Failed to load central hub location');
  return res.json();
}

export async function updateCentralHubLocation(payload) {
  const res = await fetch(`${API_BASE}/distributor/central-hub-location`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update central hub location');
  }
  return res.json();
}

export async function updateWarehousePurchasePickup(purchaseOrderId, payload) {
  const res = await fetch(`${API_BASE}/distributor/warehouse-purchases/${encodeURIComponent(purchaseOrderId)}/pickup`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update pickup details');
  }
  return res.json();
}

export async function purchaseWarehouseStock(distributorId, items, paymentMethod = 'ONLINE_UPI', paymentReference = '') {
  const res = await fetch(`${API_BASE}/distributor/warehouse-purchase`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      distributorId,
      items,
      paymentMethod,
      paymentReference
    })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to complete warehouse purchase');
  }
  return res.json();
}

export function resolveReviewMediaUrl(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const origin = API_BASE.replace(/\/api$/, '');
  return `${origin}${url.startsWith('/') ? '' : '/'}${url}`;
}

export async function fetchReviewVideos() {
  const res = await fetch(`${API_BASE}/review-videos`);
  if (!res.ok) return [];
  const data = await res.json().catch(() => []);
  return Array.isArray(data) ? data : [];
}

export async function uploadReviewVideo(formData) {
  const res = await fetch(`${API_BASE}/review-videos/upload`, {
    method: 'POST',
    body: formData,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to upload review video');
  return data;
}

export async function toggleLikeReviewVideo(id, increment = true) {
  const res = await fetch(`${API_BASE}/review-videos/${encodeURIComponent(id)}/like?increment=${increment}`, {
    method: 'POST',
  });
  if (!res.ok) return null;
  return res.json();
}

export async function translateReviewVideo(id) {
  const controller = new AbortController();
  const tid = setTimeout(() => controller.abort(), 90000);
  try {
    const res = await fetch(`${API_BASE}/review-videos/${encodeURIComponent(id)}/translate`, {
      method: 'POST',
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Translation failed');
    return data;
  } finally {
    clearTimeout(tid);
  }
}

export async function dubReviewVideo(id, lang) {
  const controller = new AbortController();
  const tid = setTimeout(() => controller.abort(), 90000);
  try {
    const res = await fetch(`${API_BASE}/review-videos/${encodeURIComponent(id)}/dub?lang=${encodeURIComponent(lang)}`, {
      method: 'POST',
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Dubbing failed');
    return data;
  } finally {
    clearTimeout(tid);
  }
}

export async function fetchCustomerReviewsSummary() {
  const res = await fetch(`${API_BASE}/customer/reviews/summary`);
  if (!res.ok) return {};
  return res.json().catch(() => ({}));
}

export async function fetchProductReviews(productId) {
  const res = await fetch(`${API_BASE}/customer/reviews?productId=${encodeURIComponent(productId)}`);
  if (!res.ok) return [];
  const data = await res.json().catch(() => []);
  return Array.isArray(data) ? data : [];
}

export async function fetchReferralTree(distributorId) {
  const res = await fetch(`${API_BASE}/distributor/${encodeURIComponent(distributorId)}/referral-tree`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to load binary referral tree');
  }
  return res.json();
}

export async function referOnboardDistributor(distributorId, payload) {
  const res = await fetch(`${API_BASE}/distributor/${encodeURIComponent(distributorId)}/refer-onboard`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to onboard referred distributor');
  }
  return res.json();
}

export async function submitReferralApplication(payload) {
  const res = await fetch(`${API_BASE}/distributor/referral-applications`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to submit referral application');
  }
  return res.json();
}

export async function fetchReferralApplications(status = 'ALL') {
  const res = await fetch(`${API_BASE}/distributor/referral-applications?status=${encodeURIComponent(status)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to load referral applications');
  }
  return res.json();
}

export async function verifyReferralApplication(applicationId, payload) {
  const res = await fetch(`${API_BASE}/distributor/referral-applications/${encodeURIComponent(applicationId)}/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to verify application');
  }
  return res.json();
}
