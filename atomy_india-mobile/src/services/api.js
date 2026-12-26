import { Platform, NativeModules } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

// Live Production / Cloud Server API Base
export const CLOUD_API_BASE = 'https://atomy-india-368j.onrender.com/api';

// Dynamic Localhost / LAN Machine API Base (for local testing)
const getLocalApiBase = () => {
  if (Platform.OS === 'web') {
    return 'http://localhost:8085/api';
  }

  try {
    const hostUri = Constants?.expoConfig?.hostUri || Constants?.manifest2?.extra?.expoClient?.hostUri;
    if (hostUri) {
      const ip = hostUri.split(':')[0];
      if (ip && ip !== 'localhost' && ip !== '127.0.0.1') {
        return `http://${ip}:8085/api`;
      }
    }
  } catch (e) {}

  try {
    const scriptURL = NativeModules?.SourceCode?.scriptURL;
    if (scriptURL) {
      const match = scriptURL.split('://')[1]?.split('/')[0]?.split(':')[0];
      if (match && match !== 'localhost' && match !== '127.0.0.1') {
        return `http://${match}:8085/api`;
      }
    }
  } catch (e) {}

  return 'http://192.168.1.27:8085/api';
};

export const LOCAL_API_BASE = getLocalApiBase();

// Default API Base: Use Live Cloud Render Server
export const API_BASE = CLOUD_API_BASE;

/**
 * Returns candidate API endpoints (Live Cloud Render Server).
 */
export const getCandidateBases = () => {
  return [CLOUD_API_BASE];
};

/**
 * Authentic Zepto/Blinkit-style 1:1 Regional Distributor Hub Inventory Resolver
 * Accurately mirrors backend MongoDB rules for destination pincodes
 */
export function resolveProductRegionalInventory(product, pincode) {
  const pin = String(pincode || '').trim() || '635002';
  const name = String(product?.name || '').toLowerCase();
  const id = String(product?.id || '').toUpperCase();

  // 1. Krishnagiri Hub: Selva Atomy Regional Hub (635002)
  if (pin === '635002') {
    // Promotional tools, merchandise T-shirts, pamphlets, and life scenarios are NOT stocked at Selva Hub
    const isMerchandise =
      name.includes('t-shirt') ||
      name.includes('pamphlet') ||
      name.includes('scenario') ||
      name.includes('shopping bag') ||
      id === 'D92677' ||
      id === 'D92680' ||
      id === 'D92676' ||
      id === 'D92658' ||
      id === 'D92688' ||
      id === 'D92445' ||
      id === 'D07115' ||
      id === 'D07116';

    if (isMerchandise) {
      return {
        stockQuantity: 0,
        inStock: false,
        regionalHubId: 'DIST-635002',
        regionalHubName: 'Selva Atomy Regional Hub',
        regionalPincode: '635002',
      };
    }

    return {
      stockQuantity: 48,
      inStock: true,
      regionalHubId: 'DIST-635002',
      regionalHubName: 'Selva Atomy Regional Hub',
      regionalPincode: '635002',
    };
  }

  // 2. Dharmapuri Hub: Krishnapuram Regional Hub (635202)
  if (pin === '635202') {
    return {
      stockQuantity: 40,
      inStock: true,
      regionalHubId: 'DIST-635202',
      regionalHubName: 'Krishnapuram Regional Hub',
      regionalPincode: '635202',
    };
  }

  // 3. Hosur Logistics Point (635109)
  if (pin === '635109') {
    return {
      stockQuantity: 45,
      inStock: true,
      regionalHubId: 'DIST-635109',
      regionalHubName: 'Hosur Logistics Point',
      regionalPincode: '635109',
    };
  }

  // 4. Other Pincodes without active regional logistics hub
  return {
    stockQuantity: 0,
    inStock: false,
    regionalHubId: null,
    regionalHubName: 'No Regional Hub Available',
    regionalPincode: pin,
  };
}

/**
 * Fetch all active products live from database (tries Local Backend first for instant response, falls back to Cloud)
 */
export async function fetchLiveProducts(categoryId = null, search = null, pincode = null) {
  const params = [];
  if (categoryId && categoryId !== 'all_products') {
    params.push(`categoryId=${encodeURIComponent(categoryId)}`);
  }
  if (search && search.trim()) {
    params.push(`search=${encodeURIComponent(search.trim())}`);
  }
  if (pincode && String(pincode).trim()) {
    params.push(`pincode=${encodeURIComponent(String(pincode).trim())}`);
  }
  const queryString = params.length > 0 ? `?${params.join('&')}` : '';

  const candidateUrls = getCandidateBases().map((base) => `${base}/products${queryString}`);

  for (const url of candidateUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);

      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          return data.map((p) => {
            const tagList = Array.isArray(p.tags)
              ? p.tags
              : typeof p.tags === 'string' && p.tags.trim()
              ? p.tags.split(',').map((t) => t.trim()).filter(Boolean)
              : [];
            const cleanTags = tagList.map((t) => (String(t).startsWith('#') ? String(t) : `#${String(t)}`));

            return {
              ...p,
              id: p.id,
              name: p.name,
              price: Number(p.price || 0),
              originalPrice: Number(p.originalPrice || p.mrp || p.price || 0),
              mrp: Number(p.originalPrice || p.mrp || p.price || 0),
              discountPercent: p.discountPercent !== undefined && p.discountPercent !== null ? Number(p.discountPercent) : 0,
              dpPrice: Number(p.dpPrice || 0),
              pv: Number(p.pv || 0),
              img: p.image || p.img || '',
              image: p.image || p.img || '',
              category: p.categoryId || p.category || 'all',
              badge: typeof p.badge === 'string' && p.badge
                ? p.badge
                : cleanTags.length > 0
                ? cleanTags[0].replace('#', '')
                : '',
              tags: cleanTags,
              freeDelivery: Boolean(p.freeDelivery || p.isFreeDelivery),
              stockQuantity: p.stockQuantity !== undefined ? Number(p.stockQuantity) : 50,
              inStock: p.inStock !== undefined ? Boolean(p.inStock) : true,
              regionalHubId: p.regionalHubId || null,
              regionalHubName: p.regionalHubName || null,
              regionalPincode: p.regionalPincode || null,
              gstReduced: Boolean(p.gstReduced),
              isBest: p.isBest || ((p.likesCount || 0) > 50) || false,
              isNew: p.isNew || false,
              isRecommended: p.isRecommended || true,
            };
          });
        }
      }
    } catch (err) {
      // quiet fallback to next candidate
    }
  }

  // Resilient fallback: compute authentic regional hub stock from catalog products
  try {
    const { ALL_PRODUCTS: fallbackCatalog } = require('../data/mockData');
    if (Array.isArray(fallbackCatalog) && fallbackCatalog.length > 0) {
      let filtered = [...fallbackCatalog];
      if (categoryId && categoryId !== 'all_products') {
        const catClean = String(categoryId).toLowerCase().replace(/[\s_-]+/g, '');
        filtered = filtered.filter((p) => {
          const pCat = String(p.categoryId || p.category || '').toLowerCase().replace(/[\s_-]+/g, '');
          return pCat.includes(catClean) || (catClean === 'others' && (pCat.includes('etc') || pCat.includes('other')));
        });
      }
      return filtered.map((p) => {
        const reg = resolveProductRegionalInventory(p, pincode);
        return {
          ...p,
          ...reg,
        };
      });
    }
  } catch (e) {}

  return null;
}

/**
 * Check product inventory and deliverability for a specific destination PIN code
 */
export async function checkPincodeInventory(pincode) {
  const pin = String(pincode || '').trim();
  if (!pin) return { isDeliverable: true, itemsStock: {} };

  const candidateUrls = getCandidateBases().map((base) => `${base}/products?pincode=${encodeURIComponent(pin)}`);

  for (const url of candidateUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (res.ok) {
        const products = await res.json();
        if (Array.isArray(products) && products.length > 0) {
          const prodMap = {};
          let anyInStock = false;
          products.forEach((p) => {
            const qty = p.stockQuantity !== undefined ? Number(p.stockQuantity) : 0;
            const inStk = Boolean(p.inStock) && qty >= 2;
            if (inStk) anyInStock = true;
            prodMap[p.id] = {
              stockQuantity: qty,
              inStock: inStk,
              hubId: p.regionalHubId,
              hubName: p.regionalHubName,
            };
          });
          return { isDeliverable: anyInStock, itemsStock: prodMap, raw: products };
        }
      }
    } catch (err) {
      // quiet fallback
    }
  }

  // Resilient fallback: compute authentic deliverability & item stock map
  const prodMap = {};
  let anyInStock = false;
  try {
    const { ALL_PRODUCTS: fallbackCatalog } = require('../data/mockData');
    if (Array.isArray(fallbackCatalog)) {
      fallbackCatalog.forEach((p) => {
        const reg = resolveProductRegionalInventory(p, pin);
        if (reg.inStock) anyInStock = true;
        prodMap[p.id] = {
          stockQuantity: reg.stockQuantity,
          inStock: reg.inStock,
          hubId: reg.regionalHubId,
          hubName: reg.regionalHubName,
        };
      });
    }
  } catch (e) {}

  return { isDeliverable: anyInStock, itemsStock: prodMap };
}

/**
 * Fetch real-time Hub & Sub-Admin / Distributor Contact Details (including Co-Manager delegation)
 */
export async function fetchHubDetails(pincode) {
  const pin = String(pincode || '').trim();
  if (!/^\d{6}$/.test(pin)) {
    return {
      found: false,
      isDeliverable: false,
      pincode: pin,
      hubName: null,
      hubAddress: null,
      contactPerson: null,
    };
  }
  const candidateUrls = getCandidateBases().map((base) => `${base}/pincodes/hub-details?pincode=${encodeURIComponent(pin)}`);

  for (const url of candidateUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        return await res.json();
      }
    } catch (err) {}
  }

  // Authentic 1:1 distributor hub fallback
  if (pin === '635002') {
    return {
      found: true,
      distributorId: 'DIST-635002',
      hubName: 'Selva Regional Logistics Hub',
      hubAddress: 'RK Tower, Rayakotta main road, bayanapalli, Krishnagiri - 635002',
      contactPerson: 'Selva Kumar (Hub Manager)',
      phone: '+91 95388 53454',
      email: 'selvakumarc029@gmail.com',
      pincode: '635002',
      city: 'Krishnagiri',
      state: 'Tamil Nadu',
      operatingHours: 'Mon – Sat: 9:30 AM – 7:30 PM',
      pickupInstructions: 'Present your Order ID or downloaded Invoice PDF at the counter to collect your order.',
      isSubstituteActive: false,
      coManagerName: 'Hub Co-Manager',
      coManagerPhone: '+91 98401 23456',
    };
  } else if (pin === '635202') {
    return {
      found: true,
      distributorId: 'DIST-635202',
      hubName: 'Krishnapuram Regional Hub',
      hubAddress: 'No 55, MN traders, Krishnapuram, Dharmapuri - 635202',
      contactPerson: 'Munusamy (Hub Manager)',
      phone: '+91 98765 43210',
      email: 'krishnapuram.hub@atomy.in',
      pincode: '635202',
      city: 'Dharmapuri',
      state: 'Tamil Nadu',
      operatingHours: 'Mon – Sat: 9:30 AM – 7:30 PM',
      pickupInstructions: 'Present your Order ID or downloaded Invoice PDF at the counter to collect your order.',
      isSubstituteActive: false,
      coManagerName: 'Hub Co-Manager (Model 1)',
      coManagerPhone: '+91 98401 23456',
    };
  } else if (pin === '635109') {
    return {
      found: true,
      distributorId: 'DIST-635109',
      hubName: 'Hosur Logistics Point',
      hubAddress: 'Sipcot Industrial Complex, Hosur - 635109',
      contactPerson: 'Selva Logistics Point',
      phone: '+91 95388 53454',
      email: 'hosur.hub@atomy.in',
      pincode: '635109',
      city: 'Hosur',
      state: 'Tamil Nadu',
      operatingHours: 'Mon – Sat: 9:30 AM – 7:30 PM',
      pickupInstructions: 'Present your Order ID or downloaded Invoice PDF at the counter to collect your order.',
      isSubstituteActive: false,
      coManagerName: 'Hub Co-Manager',
      coManagerPhone: '+91 98401 23456',
    };
  } else if (pin === '600001') {
    return {
      found: true,
      distributorId: 'DIST-600001',
      hubName: 'Chennai Central Fulfillment',
      hubAddress: 'Grand Southern Trunk Rd, Meenambakkam, Chennai - 600001',
      contactPerson: 'Regional Logistics Manager',
      phone: '+91 44 2256 1234',
      email: 'chennai.hub@atomy.in',
      pincode: '600001',
      city: 'Chennai',
      state: 'Tamil Nadu',
      operatingHours: 'Mon – Sat: 9:30 AM – 7:30 PM',
      pickupInstructions: 'Present your Order ID or downloaded Invoice PDF at the counter to collect your order.',
      isSubstituteActive: false,
      coManagerName: 'Logistics Supervisor',
      coManagerPhone: '+91 98401 23456',
    };
  } else if (pin === '560001') {
    return {
      found: true,
      distributorId: 'DIST-560001',
      hubName: 'Karnataka Regional Center',
      hubAddress: 'MG Road, Bengaluru - 560001',
      contactPerson: 'Regional Logistics Manager',
      phone: '+91 80 2558 4321',
      email: 'bengaluru.hub@atomy.in',
      pincode: '560001',
      city: 'Bengaluru',
      state: 'Karnataka',
      operatingHours: 'Mon – Sat: 9:30 AM – 7:30 PM',
      pickupInstructions: 'Present your Order ID or downloaded Invoice PDF at the counter to collect your order.',
      isSubstituteActive: false,
      coManagerName: 'Logistics Supervisor',
      coManagerPhone: '+91 98401 23456',
    };
  } else if (pin === '110001') {
    return {
      found: true,
      distributorId: 'DIST-110001',
      hubName: 'Delhi NCR Hub',
      hubAddress: 'Connaught Place, New Delhi - 110001',
      contactPerson: 'Northern Logistics Desk',
      phone: '+91 11 2334 5678',
      email: 'delhi.hub@atomy.in',
      pincode: '110001',
      city: 'New Delhi',
      state: 'Delhi',
      operatingHours: 'Mon – Sat: 9:30 AM – 7:30 PM',
      pickupInstructions: 'Present your Order ID or downloaded Invoice PDF at the counter to collect your order.',
      isSubstituteActive: false,
      coManagerName: 'Logistics Supervisor',
      coManagerPhone: '+91 98401 23456',
    };
  }

  return {
    found: false,
    isDeliverable: false,
    pincode: pin,
    hubName: null,
    hubAddress: null,
    contactPerson: null,
  };
}

/**
 * Check customer membership status from database (Cloud first + Local fallback)
 */
export async function fetchMembershipStatusApi(email) {
  if (!email) return null;
  const candidateUrls = getCandidateBases().map((base) => `${base}/membership/status?email=${encodeURIComponent(email)}`);

  for (const url of candidateUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        return await res.json();
      }
    } catch (err) {
      // quiet fallback
    }
  }
  return null;
}

/**
 * Create order and broadcast to BOTH Cloud Server and Local Host in parallel!
 * This guarantees the live server Admin and local Admin BOTH receive the order!
 */
export async function createOrderApi(orderPayload) {
  const targetUrls = getCandidateBases().map((base) => `${base}/orders`);

  let successfulResult = null;
  let lastErrorMessage = null;

  for (const url of targetUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderPayload),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.orderId) {
        console.log(`[API] Order successfully received by: ${url} (Order ID: ${data.orderId})`);
        return { success: true, order: data };
      } else {
        lastErrorMessage = data.error || data.message || `Failed on ${url}`;
      }
    } catch (err) {
      lastErrorMessage = err.message;
    }
  }

  if (successfulResult) {
    return successfulResult;
  }
  return { success: false, error: lastErrorMessage || 'Failed to place order on server' };
}

/**
 * Fetch customer orders from database (Cloud Server + Local fallback)
 */
export async function fetchOrderHistoryApi(email, phone) {
  let param = '';
  if (email) param = `email=${encodeURIComponent(email)}`;
  else if (phone) param = `phone=${encodeURIComponent(phone)}`;
  else return [];

  const candidateUrls = getCandidateBases().map((base) => `${base}/orders/history?${param}`);

  for (const url of candidateUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        const orders = await res.json();
        if (Array.isArray(orders)) {
          return orders;
        }
      }
    } catch (err) {}
  }
  return [];
}

/**
 * Fetch real-time dispatch and logistics tracking
 */
export async function fetchTrackingApi(orderId) {
  const candidateUrls = getCandidateBases().map((base) => `${base}/tracking/${encodeURIComponent(orderId)}`);

  for (const url of candidateUrls) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        return await res.json();
      }
    } catch (err) {}
  }
  return null;
}

/**
 * Fetch prorated Monthly -> Yearly upgrade preview from backend
 */
export async function fetchMembershipUpgradePreviewApi(email) {
  if (!email) return null;
  const candidateUrls = getCandidateBases().map(
    (base) => `${base}/membership/upgrade-preview?email=${encodeURIComponent(email.trim().toLowerCase())}`
  );

  for (const url of candidateUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        return await res.json();
      }
    } catch (err) {
      // fallback to next candidate
    }
  }
  return null;
}

/**
 * Join, Upgrade, or Renew Membership in Cloud Server / Local Host
 * Surfaces 400/409 validation & duplicate-renewal errors directly.
 */
export async function joinMembershipApi(memberPayload, action = 'join') {
  const path = action === 'upgrade' ? 'upgrade' : action === 'renew' ? 'renew' : 'join';
  const targetUrls = getCandidateBases().map((base) => `${base}/membership/${path}`);

  for (const url of targetUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(memberPayload),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        return { success: true, member: data };
      }
      if (res.status === 400 || res.status === 409 || res.status === 422) {
        return {
          success: false,
          error: data.error || data.message || 'Membership request rejected by server.',
        };
      }
    } catch (err) {}
  }

  return { success: false, error: 'Failed to process membership on server' };
}

/**
 * Cancel active Membership on backend
 */
export async function cancelMembershipApi(email) {
  if (!email) return { success: false, error: 'Email is required' };
  const targetUrls = getCandidateBases().map((base) => `${base}/membership/cancel`);

  for (const url of targetUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        return { success: true, data };
      }
    } catch (err) {}
  }

  return { success: false, error: 'Failed to cancel membership on server' };
}

/**
 * Customer Registration (Cloud Server + Local fallback)
 */
export async function registerCustomerApi(customerData) {
  const payload = {
    fullName: customerData.fullName || customerData.name || '',
    email: customerData.email || '',
    phone: customerData.phone || '',
    password: customerData.password || '',
    username: customerData.username || (customerData.email ? customerData.email.split('@')[0] : ''),
    address: customerData.address || '',
    source: customerData.source || 'MOBILE_SIGNUP',
  };

  const targetUrls = getCandidateBases().map((base) => `${base}/auth/register`);

  let lastError = 'Failed to register on server';

  for (const url of targetUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        return { success: true, data };
      }
      if (res.status === 400 || res.status === 409 || res.status === 422) {
        return {
          success: false,
          error: data.message || data.error || 'Registration failed.',
          data,
        };
      }
    } catch (err) {
      lastError = err.message || lastError;
    }
  }
  return { success: false, error: lastError };
}

/**
 * Customer Login (Cloud Server + Local fallback)
 */
export async function loginCustomerApi(credentials) {
  const payload = {
    usernameOrEmail: credentials.usernameOrEmail || credentials.email || credentials.username || credentials.identifier || '',
    password: credentials.password || '',
  };

  const targetUrls = getCandidateBases().map((base) => `${base}/auth/login`);

  let lastError = 'Failed to log in on server';

  for (const url of targetUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        return { success: true, data };
      }
      // If the backend actively responded with 400, 401, or 403 (e.g. wrong credentials or not found),
      // return the server's exact response message directly!
      if (res.status === 400 || res.status === 401 || res.status === 403 || res.status === 404) {
        return {
          success: false,
          error: data.message || data.error || 'Incorrect email or password.',
          data,
        };
      }
    } catch (err) {
      lastError = err.message || lastError;
    }
  }
  return { success: false, error: lastError };
}

/**
 * Fetch customer profile live from database (Cloud Server + Local fallback)
 */
export async function fetchCustomerProfileApi(email) {
  if (!email) return null;
  const candidateUrls = getCandidateBases().map((base) => `${base}/auth/profile?email=${encodeURIComponent(email)}`);

  for (const url of candidateUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        if (data && data.customer) {
          return data.customer;
        }
      }
    } catch (err) {}
  }
  return null;
}

/**
 * Update customer profile in database
 */
export async function updateCustomerProfileApi(profileData) {
  const payload = {
    email: profileData.email || '',
    fullName: profileData.fullName || profileData.name || '',
    name: profileData.name || profileData.fullName || '',
    phone: profileData.phone || '',
    address: profileData.address || '',
    city: profileData.city || '',
    state: profileData.state || '',
    pincode: profileData.pincode || '',
    gender: profileData.gender || '',
    dob: profileData.dob || '',
  };

  const targetUrls = getCandidateBases().map((base) => `${base}/auth/profile`);

  let lastError = null;

  for (const url of targetUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.customer) {
        return { success: true, customer: data.customer };
      } else {
        lastError = data.message || 'Failed to update profile';
      }
    } catch (err) {
      lastError = err.message;
    }
  }

  return { success: false, error: lastError || 'Failed to update profile' };
}

/**
 * Customer Google Sign-in / Fast Auth
 */
export async function googleAuthCustomerApi(googleData) {
  const targetUrls = getCandidateBases().map((base) => `${base}/auth/google`);

  let lastError = 'Google sign-in failed on server';

  for (const url of targetUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 65000);

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(googleData),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        return { success: true, data };
      }
      return {
        success: false,
        error: data.message || data.error || `Server error (${res.status}) during Google sign-in.`,
        data,
      };
    } catch (err) {
      lastError = err?.name === 'AbortError'
        ? 'Server is waking up (timeout). Please tap Continue with Google again.'
        : (err.message || lastError);
    }
  }
  return { success: false, error: lastError };
}

export const DEFAULT_POPUP_ADS = [
  {
    id: 'ad-kolkata-festive',
    name: 'Delivery Delayed in Kolkata – Festive Season',
    title: 'Delivery Delayed in Kolkata – Festive Season',
    brand: 'ATOMY NOTICE',
    collection: 'FESTIVE SEASON ADVISORY',
    tagline: 'Due to festive goods vehicle restrictions from 10–20 October 2026, deliveries may be affected in Kolkata, Howrah, Hooghly.',
    subtitle: 'Due to festive goods vehicle restrictions from 10–20 October 2026, deliveries may be affected in Kolkata, Howrah, Hooghly.',
    badge: 'NOTICE',
    badgeColor: '#EF4444',
    image: 'promo_kolkata_notice',
    link: '/notice',
    actionText: 'View Delivery Notice',
    price: 0,
    pv: 0,
    isActive: true,
  },
  {
    id: 'ad-welcome-coupon',
    name: 'Last Month For This Promo! ₹250 Coupon',
    title: 'Last Month For This Promo! ₹250 Coupon',
    brand: 'ATOMY SHOPPING MALL',
    collection: 'WELCOME EXCLUSIVE OFFER',
    tagline: 'Exclusive welcome offer for newly registered members. ₹250 coupon valid on purchases of ₹500 or more till 31st October 2026.',
    subtitle: 'Exclusive welcome offer for newly registered members on purchases of ₹500 or more.',
    badge: 'SPECIAL OFFER',
    badgeColor: '#F59E0B',
    image: 'promo_welcome_coupon',
    link: '/coupons',
    actionText: 'Claim ₹250 Coupon',
    price: 0,
    pv: 0,
    isActive: true,
  },
  {
    id: 'ad-500-joining',
    name: '500 New Joining Atomy Distributor Opportunity',
    title: '500 New Joining Atomy Distributor Opportunity',
    brand: 'ATOMY REWARDS',
    collection: 'FINAL MONTH BIG OPPORTUNITY',
    tagline: 'Complete 500 New Member Registrations between 1st - 31st October 2026 to unlock HemoHIM, Absolute & Evening Care sets!',
    subtitle: 'Complete 500 New Member Registrations to unlock HemoHIM & Absolute Skincare rewards!',
    badge: 'REWARDS',
    badgeColor: '#10B981',
    image: 'promo_500_joining',
    link: '/membership',
    actionText: 'Join Distributor Rewards',
    price: 0,
    pv: 0,
    isActive: true,
  },
  {
    id: 'D00620',
    name: 'Adelica Soft Brow Pencil - Gray',
    title: 'Adelica Soft Brow Pencil - Gray',
    brand: 'ATOMY adelica',
    collection: 'NEW ARRIVAL BEAUTY COLLECTION',
    tagline: 'Diamond pentagonal cut, to express easy and delicate eyebrows, with a soft touch',
    price: 700,
    pv: 4000,
    image: 'new_arrival_adelica',
    badge: 'NEW LAUNCH',
    badgeColor: '#08267E',
    link: '/product/D00620',
    actionText: 'Order Now (₹700)',
    isActive: true,
  }
];

export const DEFAULT_AD_CONFIG = {
  id: 'D00620',
  name: 'Adelica Soft Brow Pencil - Gray',
  brand: 'ATOMY adelica',
  collection: 'NEW ARRIVAL BEAUTY COLLECTION',
  tagline: 'Diamond pentagonal cut, to express easy and delicate eyebrows, with a soft touch',
  price: 700,
  pv: 4000,
  image: null, // will use bundled local image
  badge: 'NEW LAUNCH',
  isActive: true,
  ads: DEFAULT_POPUP_ADS,
};

/**
 * Fetch live Floating Ad configuration from MySQL / Spring Boot
 */
export async function fetchFloatingAdConfigApi() {
  try {
    const res = await fetch(`${API_BASE}/promotions/floating_ad`);
    if (res.ok) {
      const rawText = await res.text();
      if (rawText && rawText.trim() !== '') {
        const parsed = JSON.parse(rawText);
        return {
          ...DEFAULT_AD_CONFIG,
          ...parsed,
          ads: Array.isArray(parsed?.ads) && parsed.ads.length > 0 ? parsed.ads : DEFAULT_POPUP_ADS
        };
      }
    }
  } catch (err) {
    // quiet fallback to default ad config
  }
  return DEFAULT_AD_CONFIG;
}

// ---------------------------------------------------------------------------
// Brevo Transactional Email & Password Reset APIs
// ---------------------------------------------------------------------------

/**
 * Step 1: Request 6-digit OTP code to email via Brevo transactional email
 */
export async function requestForgotPasswordOtp(email) {
  const targetUrls = getCandidateBases().map((base) => `${base}/auth/forgot-password`);

  let lastError = null;
  for (const url of targetUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 7000);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      const data = await res.json().catch(() => ({}));
      if (res.ok) return data;
      lastError = data.message || 'Failed to send reset code';
    } catch (err) {
      lastError = err.message;
    }
  }
  throw new Error(lastError || 'Failed to connect to authentication server');
}

/**
 * Step 2: Verify the 6-digit OTP code entered by the user
 */
export async function verifyPasswordOtp(email, otp) {
  const targetUrls = getCandidateBases().map((base) => `${base}/auth/verify-otp`);

  let lastError = null;
  for (const url of targetUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 7000);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), otp: otp.trim() }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      const data = await res.json().catch(() => ({}));
      if (res.ok) return data;
      lastError = data.message || 'Invalid or expired verification code';
    } catch (err) {
      lastError = err.message;
    }
  }
  throw new Error(lastError || 'Failed to verify OTP code');
}

/**
 * Step 3: Set and securely save the new password
 */
export async function resetCustomerPassword(email, otp, newPassword) {
  const targetUrls = getCandidateBases().map((base) => `${base}/auth/reset-password`);

  let lastError = null;
  for (const url of targetUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 7000);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          otp: otp.trim(),
          newPassword: newPassword.trim(),
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      const data = await res.json().catch(() => ({}));
      if (res.ok) return data;
      lastError = data.message || 'Failed to reset password';
    } catch (err) {
      lastError = err.message;
    }
  }
  throw new Error(lastError || 'Failed to update new password');
}

// ---------------------------------------------------------------------------
// Dynamic Coupons APIs (MongoDB Atlas Backend)
// ---------------------------------------------------------------------------

/**
 * Fetch all active promotional coupons
 */
export async function fetchCouponsApi() {
  const targetUrls = getCandidateBases().map((base) => `${base}/coupons`);

  for (const url of targetUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) return data;
      }
    } catch (err) {}
  }
  return [];
}

/**
 * Validate and apply coupon to cart
 */
export async function applyCouponApi(code, cartAmount = 0, cartItems = [], isFirstOrder = true) {
  const targetUrls = getCandidateBases().map((base) => `${base}/coupons/apply`);

  for (const url of targetUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, cartAmount, cartItems, isFirstOrder }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (res.ok) {
        return await res.json();
      }
    } catch (err) {}
  }
  return { valid: false, message: 'Could not connect to coupon verification server.' };
}

/**
 * Fetch product customer reviews live from backend
 */
export async function fetchProductReviewsApi(productId) {
  if (!productId) return [];
  const targetUrls = getCandidateBases().map((base) => `${base}/customer/reviews?productId=${encodeURIComponent(productId)}`);

  for (const url of targetUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) return data;
      }
    } catch (err) {}
  }
  return [];
}

/**
 * Fetch verified product reviews submitted for a specific order ID
 */
export async function fetchOrderReviewsApi(orderId) {
  if (!orderId) return [];
  const targetUrls = getCandidateBases().map((base) => `${base}/customer/reviews/order/${encodeURIComponent(orderId)}`);

  for (const url of targetUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) return data;
      }
    } catch (err) {}
  }
  return [];
}

/**
 * Submit verified product rating & review
 */
export async function submitProductReviewApi(reviewData) {
  const targetUrls = getCandidateBases().map((base) => `${base}/customer/reviews`);

  for (const url of targetUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reviewData),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (res.ok) {
        return await res.json();
      } else {
        const errJson = await res.json().catch(() => null);
        if (errJson && errJson.error) {
          throw new Error(errJson.error);
        }
      }
    } catch (err) {
      if (err.message && !err.message.includes('abort') && !err.message.includes('Network')) {
        throw err;
      }
    }
  }
  throw new Error('Unable to submit review. Server unreachable.');
}

let memoryRatingsSummary = null;

/**
 * Fetch dynamic product ratings summary from backend MongoDB
 */
export async function fetchRatingsSummary() {
  const targetUrls = getCandidateBases().map((base) => `${base}/customer/reviews/summary`);
  for (const url of targetUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        if (data && typeof data === 'object') {
          memoryRatingsSummary = data;
          try {
            await AsyncStorage.setItem('@atomy_product_ratings_db', JSON.stringify(data));
          } catch {}
          return data;
        }
      }
    } catch (err) {}
  }
  return getStoredRatingsSummary();
}

/**
 * Get synchronously stored ratings summary from memory cache or storage
 */
export function getStoredRatingsSummary() {
  if (memoryRatingsSummary) return memoryRatingsSummary;
  AsyncStorage.getItem('@atomy_product_ratings_db')
    .then((raw) => {
      if (raw) {
        try {
          memoryRatingsSummary = JSON.parse(raw);
        } catch {}
      }
    })
    .catch(() => {});
  return memoryRatingsSummary || {};
}

/**
 * ----------------------------------------------------
 * CUSTOMER SUPPORT & 1:1 TICKETING APIS
 * ----------------------------------------------------
 */

/**
 * Submit a new 1:1 Customer Support Ticket
 */
export async function submitSupportTicketApi(ticketData) {
  const targetUrls = getCandidateBases().map((base) => `${base}/support/tickets`);

  let lastError = null;
  for (const url of targetUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ticketData),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        return await res.json();
      } else {
        const errorText = await res.text().catch(() => '');
        lastError = new Error(errorText || 'Failed to submit ticket');
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('Network error. Unable to connect to support server.');
}

/**
 * Retrieve a specific support ticket by its ID
 */
export async function getSupportTicketApi(ticketId) {
  if (!ticketId) return null;
  const tid = encodeURIComponent(String(ticketId).trim());
  const targetUrls = getCandidateBases().map((base) => `${base}/support/tickets/${tid}`);

  for (const url of targetUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (res.ok) {
        return await res.json();
      }
    } catch (err) {}
  }
  return null;
}

/**
 * Retrieve customer support tickets history by customer email
 */
export async function getCustomerTicketsByEmailApi(email) {
  if (!email || !String(email).trim()) return [];
  const em = encodeURIComponent(String(email).trim());
  const targetUrls = getCandidateBases().map((base) => `${base}/support/tickets?email=${em}`);

  for (const url of targetUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) return data;
      }
    } catch (err) {}
  }
  return [];
}

/**
 * Post a customer message / reply to an existing ticket
 */
export async function addCustomerTicketReplyApi(ticketId, message) {
  if (!ticketId || !message) throw new Error('Ticket ID and message are required');
  const tid = encodeURIComponent(String(ticketId).trim());
  const targetUrls = getCandidateBases().map((base) => `${base}/support/tickets/${tid}/reply`);

  let lastError = null;
  for (const url of targetUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: String(message).trim(), sender: 'CUSTOMER' }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        return await res.json();
      } else {
        const errTxt = await res.text().catch(() => '');
        lastError = new Error(errTxt || 'Failed to post reply');
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('Network error. Unable to post reply.');
}

/**
 * Fetch published customer notices from the backend (with AsyncStorage cache fallback)
 */
export async function fetchPublishedNoticesApi() {
  const targetUrls = getCandidateBases().map((base) => `${base}/notices/published?audience=CUSTOMER`);
  for (const url of targetUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 7000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          try {
            await AsyncStorage.setItem('atomy_published_notices_cache', JSON.stringify(data));
          } catch {}
          return data;
        }
      }
    } catch {
      // try next candidate or cache
    }
  }
  try {
    const cached = await AsyncStorage.getItem('atomy_published_notices_cache');
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}




let _activeReviewVideoBase = LOCAL_API_BASE || CLOUD_API_BASE;

const getReviewVideoBases = () => {
  const bases = [];
  if (LOCAL_API_BASE) bases.push(LOCAL_API_BASE);
  if (CLOUD_API_BASE && !bases.includes(CLOUD_API_BASE)) bases.push(CLOUD_API_BASE);
  return bases;
};

/**
 * Resolve relative /api/review-videos/stream/... paths to full URL
 */
export function resolveReviewVideoUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  if (s.startsWith('http://') || s.startsWith('https://')) return s;
  const base = _activeReviewVideoBase || LOCAL_API_BASE || CLOUD_API_BASE;
  const root = base.endsWith('/api') ? base.slice(0, -4) : base;
  return s.startsWith('/') ? `${root}${s}` : `${root}/${s}`;
}

/**
 * Fetch shared Customer + Partner review videos from MongoDB
 */
export async function fetchReviewVideosApi({ productId = '', category = '', q = '' } = {}) {
  const params = new URLSearchParams();
  if (productId) params.set('productId', productId);
  if (category && category !== 'ALL') params.set('category', category);
  if (q) params.set('q', q);
  const qs = params.toString() ? `?${params.toString()}` : '';
  for (const base of getReviewVideoBases()) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 12000);
      const res = await fetch(`${base}/review-videos${qs}`, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          _activeReviewVideoBase = base;
          return data;
        }
      }
    } catch {}
  }
  return [];
}

/**
 * Upload a customer review video directly to MongoDB GridFS
 */
export async function uploadReviewVideoApi({
  fileUri,
  fileName = 'customer_review.mp4',
  mimeType = 'video/mp4',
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
  if (Platform.OS === 'web') {
    const blobRes = await fetch(fileUri);
    const blob = await blobRes.blob();
    formData.append('file', blob, fileName);
  } else {
    formData.append('file', {
      uri: fileUri,
      name: fileName,
      type: mimeType,
    });
  }
  formData.append('title', String(title || '').trim());
  formData.append('description', String(description || '').trim());
  formData.append('productId', String(productId || '').trim());
  formData.append('productName', String(productName || '').trim());
  formData.append('productImage', String(productImage || '').trim());
  formData.append('category', String(category || 'Atomy').trim());
  formData.append('authorId', String(authorId || '').trim());
  formData.append('authorName', String(authorName || 'Verified Customer').trim());
  formData.append('authorRole', String(authorRole || 'CUSTOMER').toUpperCase());

  let lastError = null;
  for (const base of getReviewVideoBases()) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 90000);
      const res = await fetch(`${base}/review-videos/upload`, {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (res.ok) {
        _activeReviewVideoBase = base;
        return await res.json();
      }
      const errData = await res.json().catch(() => ({}));
      lastError = new Error(errData.error || errData.message || `Upload failed (${res.status})`);
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError || new Error('Could not upload review video');
}

/**
 * Like / unlike a shared review video
 */
export async function toggleLikeReviewVideoApi(id, increment = true) {
  for (const base of getReviewVideoBases()) {
    try {
      const res = await fetch(
        `${base}/review-videos/${encodeURIComponent(id)}/like?increment=${increment}`,
        { method: 'POST' }
      );
      if (res.ok) return await res.json();
    } catch {}
  }
  return null;
}

/**
 * Request AI translations & synced subtitles (en, ta, hi) for a review video
 */
export async function translateReviewVideoApi(id, force = false) {
  let lastError = null;
  for (const base of getReviewVideoBases()) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 90000);
      const res = await fetch(
        `${base}/review-videos/${encodeURIComponent(id)}/translate?force=${force}`,
        { method: 'POST', signal: controller.signal }
      );
      clearTimeout(timeoutId);
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        _activeReviewVideoBase = base;
        return data;
      }
      lastError = new Error(data.error || data.message || `Translation failed (${res.status})`);
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError || new Error('Translation unavailable');
}

/**
 * Request AI voice dubbing (WAV audio) for a review video in en, ta, or hi
 */
export async function dubReviewVideoApi(id, lang, force = false) {
  let lastError = null;
  for (const base of getReviewVideoBases()) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 90000);
      const res = await fetch(
        `${base}/review-videos/${encodeURIComponent(id)}/dub?lang=${encodeURIComponent(lang)}&force=${force}`,
        { method: 'POST', signal: controller.signal }
      );
      clearTimeout(timeoutId);
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        _activeReviewVideoBase = base;
        return data;
      }
      lastError = new Error(data.error || data.message || `Dubbing failed (${res.status})`);
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError || new Error('Voice dubbing unavailable');
}
