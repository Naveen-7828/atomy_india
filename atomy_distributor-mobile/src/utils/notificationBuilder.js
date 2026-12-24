import { COLORS } from '../constants/theme';

const formatAmt = (val) =>
  `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function buildDistributorNotifications({
  orders = [],
  inventory = [],
  tickets = [],
  readIds = [],
  deletedIds = [],
}) {
  const readSet = new Set(readIds || []);
  const deletedSet = new Set(deletedIds || []);
  const list = [];

  (orders || []).forEach((o) => {
    const rawSt = String(o.orderStatus || 'PLACED').toUpperCase();
    const pickupSt = String(o.pickupStatus || '').toUpperCase();
    const isPickup = String(o.fulfillmentType || '').toUpperCase() === 'STORE_PICKUP';
    const customer = o.customerName || o.customerEmail || 'Customer';
    const amt = formatAmt(o.totalAmount ?? o.amount);
    const itemsCount = Array.isArray(o.items) ? o.items.length : (o.itemCount || 1);
    const st = pickupSt === 'COLLECTED' ? 'COLLECTED' : rawSt;
    const id = `ord-${o.orderId}-${st}`;

    if (deletedSet.has(id)) return;

    let badge = 'ORDER';
    let badgeBg = '#EEF2FF';
    let badgeColor = '#08267E';
    let icon = isPickup ? 'storefront-outline' : 'cube-outline';
    let title = `Order Update (#${o.orderId})`;
    let message = `${customer} • ${amt}`;

    if (st === 'PLACED' || st === 'PENDING') {
      badge = 'NEW ORDER';
      badgeBg = '#DBEAFE';
      badgeColor = '#1D4ED8';
      icon = isPickup ? 'storefront-outline' : 'sparkles-outline';
      title = isPickup ? `New Hub Pickup Order (#${o.orderId})` : `New Order Received (#${o.orderId})`;
      message = `${customer} placed a new order worth ${amt} (${itemsCount} item${itemsCount === 1 ? '' : 's'}). Ready to process.`;
    } else if (st === 'PROCESSING' || st === 'PACKED' || st === 'CONFIRMED') {
      badge = 'PROCESSING';
      badgeBg = '#FEF3C7';
      badgeColor = '#B45309';
      icon = 'cube-outline';
      title = `Order Being Packed (#${o.orderId})`;
      message = `${customer} • Preparing ${itemsCount} item${itemsCount === 1 ? '' : 's'} (${amt}) for ${isPickup ? 'hub pickup' : 'courier dispatch'}.`;
    } else if (st === 'SHIPPED' || st === 'IN_TRANSIT' || st === 'DISPATCHED') {
      badge = 'IN TRANSIT';
      badgeBg = '#E0E7FF';
      badgeColor = '#4338CA';
      icon = 'send-outline';
      title = `Order Dispatched (#${o.orderId})`;
      message = `${customer} • Handed to courier and currently in transit (${amt}).`;
    } else if (st === 'OUT_FOR_DELIVERY') {
      badge = 'OUT FOR DELIVERY';
      badgeBg = '#FCE7F3';
      badgeColor = '#BE185D';
      icon = 'bicycle-outline';
      title = `Out for Delivery (#${o.orderId})`;
      message = `${customer} • Courier is out for delivery today (${amt}).`;
    } else if (st === 'DELIVERED' || st === 'COLLECTED') {
      badge = st === 'COLLECTED' ? 'COLLECTED' : 'DELIVERED';
      badgeBg = '#DCFCE7';
      badgeColor = '#15803D';
      icon = 'checkmark-circle-outline';
      title = st === 'COLLECTED' ? `Hub Pickup Collected (#${o.orderId})` : `Order Delivered (#${o.orderId})`;
      message = `${customer} • Order ${st === 'COLLECTED' ? 'collected at hub' : 'delivered successfully'} (${amt}).`;
    } else if (st.includes('CANCEL')) {
      badge = 'CANCELLED';
      badgeBg = '#FFE4E6';
      badgeColor = '#BE123C';
      icon = 'close-circle-outline';
      title = `Order Cancelled (#${o.orderId})`;
      message = `${customer} • Order (${amt}) was cancelled.`;
    }

    list.push({
      id,
      category: 'ORDERS',
      badge,
      badgeBg,
      badgeColor,
      icon,
      color: badgeColor,
      bg: badgeBg,
      title,
      sub: message,
      target: 'orders',
      orderId: o.orderId,
      read: readSet.has(id),
      ts: new Date(o.updatedAt || o.createdAt || 0).getTime() || 0,
    });

    // Check 48h SLA delay on pending orders
    if (st === 'PLACED' || st === 'PROCESSING' || st === 'PACKED') {
      const createdMs = new Date(o.createdAt || Date.now()).getTime();
      if (Date.now() > createdMs + 2 * 24 * 60 * 60 * 1000) {
        const delayId = `delay-${o.orderId}`;
        if (!deletedSet.has(delayId)) {
          list.push({
            id: delayId,
            category: 'ORDERS',
            badge: 'SLA DELAY',
            badgeBg: '#FEE2E2',
            badgeColor: '#B91C1C',
            icon: 'time-outline',
            color: '#B91C1C',
            bg: '#FEE2E2',
            title: `48h SLA Delay Alert (#${o.orderId})`,
            sub: `${customer} • Pending dispatch beyond the 48-hour hub delivery SLA.`,
            target: 'orders',
            orderId: o.orderId,
            read: readSet.has(delayId),
            ts: createdMs + 2 * 24 * 60 * 60 * 1000,
          });
        }
      }
    }
  });

  (inventory || []).forEach((item) => {
    const qty = Number(item.stockQuantity ?? 0);
    const thr = Number(item.lowStockThreshold ?? 10);
    if (qty <= thr) {
      const id = `inv-${item.productId}-${qty}`;
      if (deletedSet.has(id)) return;
      list.push({
        id,
        category: 'INVENTORY',
        badge: 'STOCK ALERT',
        badgeBg: COLORS.amberBg,
        badgeColor: '#C2410C',
        icon: 'warning-outline',
        color: '#C2410C',
        bg: COLORS.amberBg,
        title: `Low Stock: ${item.productName || item.productId}`,
        sub: `Only ${qty} unit${qty === 1 ? '' : 's'} remaining (threshold: ${thr}). Restock recommended.`,
        target: 'inventory',
        read: readSet.has(id),
        ts: Date.now() - 1000,
      });
    }
  });

  (tickets || []).forEach((t) => {
    const s = String(t.status || '').toUpperCase();
    if (s !== 'RESOLVED' && s !== 'CLOSED') {
      const id = `tkt-${t.ticketId || t.id}`;
      if (deletedSet.has(id)) return;
      list.push({
        id,
        category: 'SUPPORT',
        badge: 'SUPPORT TICKET',
        badgeBg: COLORS.roseBg,
        badgeColor: COLORS.rose,
        icon: 'headset-outline',
        color: COLORS.rose,
        bg: COLORS.roseBg,
        title: `Open Ticket: ${t.subject || t.ticketId}`,
        sub: `${t.customerName || t.customerEmail || 'Customer'} • Waiting for hub response.`,
        target: 'support',
        read: readSet.has(id),
        ts: new Date(t.updatedAt || t.createdAt || 0).getTime() || 0,
      });
    }
  });

  return list.sort((a, b) => (b.ts || 0) - (a.ts || 0));
}
