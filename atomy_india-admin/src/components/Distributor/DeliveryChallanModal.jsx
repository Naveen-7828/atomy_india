import React from 'react';
import { X, Printer, FileText, ShieldCheck } from 'lucide-react';

function formatInr(val) {
  return Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDate(raw) {
  if (!raw) return new Date().toLocaleString('en-IN');
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function DeliveryChallanModal({ order, distributor, onClose }) {
  if (!order) return null;

  const poId = order.purchaseOrderId || order.id || 'HPO-000';
  const challanNo = order.challanNumber || `DC-${poId}`;
  const receiptNo = order.depositReceiptNumber || `SDR-${order.paymentReference || poId}`;
  const items = Array.isArray(order.items) ? order.items : [];
  const totalUnits = items.reduce((s, it) => s + Number(it.quantity || 0), 0);
  const totalAmount = Number(order.totalAmount || items.reduce((s, it) => s + Number(it.lineTotal || 0), 0));

  const hubName = order.hubName || distributor?.businessName || distributor?.hubName || 'Regional Hub';
  const distName = order.distributorName || distributor?.contactPerson || distributor?.ownerName || 'Hub Distributor';
  const hubId = order.distributorId || distributor?.distributorId || distributor?.id || '—';
  const pincode = order.pincode || order.primaryPincode || distributor?.primaryPincode || '—';
  const address =
    order.address ||
    [distributor?.address, distributor?.city, distributor?.state, pincode !== '—' ? pincode : '']
      .filter(Boolean)
      .join(', ') ||
    'Registered Hub Address';
  const phone = order.phone || distributor?.phone || distributor?.mobile || '—';

  const handlePrint = () => {
    const printEl = document.getElementById('dc-printable-sheet');
    if (!printEl) {
      window.print();
      return;
    }
    const win = window.open('', '_blank', 'width=900,height=750');
    if (!win) {
      window.print();
      return;
    }
    win.document.write(`
      <html>
        <head>
          <title>${challanNo} - Delivery Challan & Stock Deposit Receipt</title>
          <style>
            body { font-family: Arial, sans-serif; color: #0f172a; padding: 28px; margin: 0; }
            .dc-banner { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #08267e; padding-bottom: 14px; margin-bottom: 16px; }
            .dc-banner h1 { margin: 0; font-size: 18px; color: #08267e; }
            .dc-banner p { margin: 4px 0 0; font-size: 12px; color: #475569; }
            .dc-tag { background: #eef2ff; color: #08267e; border: 1px solid #c7d2fe; padding: 4px 10px; border-radius: 6px; font-size: 11px; font-weight: 700; }
            .dc-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 16px; }
            .dc-box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; font-size: 12px; line-height: 1.55; }
            .dc-box h4 { margin: 0 0 6px; font-size: 12px; text-transform: uppercase; color: #08267e; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 12px; }
            th { background: #f8fafc; text-align: left; padding: 9px 10px; border: 1px solid #cbd5e1; color: #334155; }
            td { padding: 8px 10px; border: 1px solid #e2e8f0; }
            .dc-receipt { background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 12px 14px; font-size: 12px; }
            .dc-receipt h4 { margin: 0 0 6px; color: #065f46; font-size: 13px; }
            .dc-foot { margin-top: 16px; font-size: 11px; color: #64748b; border-top: 1px dashed #cbd5e1; padding-top: 10px; }
          </style>
        </head>
        <body>${printEl.innerHTML}</body>
      </html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => {
      win.print();
      win.close();
    }, 250);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.55)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '18px',
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#ffffff',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '820px',
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.25)',
          padding: '22px 24px',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            marginBottom: '16px',
            paddingBottom: '12px',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#08267e', fontWeight: 800 }}>
            <FileText size={18} />
            <span>Delivery Challan &amp; Stock Deposit Receipt</span>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={handlePrint}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                borderRadius: '8px',
                border: 'none',
                background: '#08267e',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '12.5px',
                cursor: 'pointer',
              }}
            >
              <Printer size={14} />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                borderRadius: '8px',
                padding: '7px 9px',
                cursor: 'pointer',
                display: 'inline-flex',
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div id="dc-printable-sheet">
          <div
            className="dc-banner"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              borderBottom: '2px solid #08267e',
              paddingBottom: '14px',
              marginBottom: '16px',
              gap: '12px',
            }}
          >
            <div>
              <h1 style={{ margin: 0, fontSize: '18px', color: '#08267e', fontWeight: 800 }}>
                DELIVERY CHALLAN (GST RULE 55)
              </h1>
              <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#475569' }}>
                Consignment Stock Movement — Not a Tax Sale Invoice (No B2B GST Charged)
              </p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span
                className="dc-tag"
                style={{
                  display: 'inline-block',
                  background: '#eef2ff',
                  color: '#08267e',
                  border: '1px solid #c7d2fe',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  fontSize: '11.5px',
                  fontWeight: 800,
                }}
              >
                {challanNo}
              </span>
              <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '5px' }}>
                Date: {formatDate(order.purchasedAt)}
              </div>
            </div>
          </div>

          <div
            className="dc-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '14px',
              marginBottom: '16px',
            }}
          >
            <div
              className="dc-box"
              style={{
                border: '1px solid #cbd5e1',
                borderRadius: '10px',
                padding: '12px 14px',
                fontSize: '12.5px',
                lineHeight: 1.55,
              }}
            >
              <h4 style={{ margin: '0 0 6px', fontSize: '11.5px', color: '#08267e', textTransform: 'uppercase' }}>
                Consignor (Stock Owner)
              </h4>
              <div><strong>Forge India Connect — Atomy India Central Warehouse</strong></div>
              <div>Bengaluru Head Office &amp; Central Warehouse, Karnataka</div>
              <div>Movement Type: Hub Consignment Stock Transfer</div>
            </div>

            <div
              className="dc-box"
              style={{
                border: '1px solid #cbd5e1',
                borderRadius: '10px',
                padding: '12px 14px',
                fontSize: '12.5px',
                lineHeight: 1.55,
              }}
            >
              <h4 style={{ margin: '0 0 6px', fontSize: '11.5px', color: '#08267e', textTransform: 'uppercase' }}>
                Consignee (Hub Custodian)
              </h4>
              <div><strong>{hubName}</strong> ({hubId})</div>
              <div>Distributor: {distName} • Phone: {phone}</div>
              <div>Address: {address} (PIN: {pincode})</div>
            </div>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '16px', fontSize: '12.5px' }}>
            <thead>
              <tr style={{ background: '#f8fafc' }}>
                <th style={{ textAlign: 'left', padding: '9px 10px', border: '1px solid #cbd5e1' }}>#</th>
                <th style={{ textAlign: 'left', padding: '9px 10px', border: '1px solid #cbd5e1' }}>Product</th>
                <th style={{ textAlign: 'center', padding: '9px 10px', border: '1px solid #cbd5e1' }}>Qty</th>
                <th style={{ textAlign: 'right', padding: '9px 10px', border: '1px solid #cbd5e1' }}>
                  Unit Security Deposit (DP)
                </th>
                <th style={{ textAlign: 'right', padding: '9px 10px', border: '1px solid #cbd5e1' }}>
                  Total Deposit
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((it, idx) => (
                <tr key={idx}>
                  <td style={{ padding: '8px 10px', border: '1px solid #e2e8f0' }}>{idx + 1}</td>
                  <td style={{ padding: '8px 10px', border: '1px solid #e2e8f0' }}>
                    <strong>{it.productName || it.name}</strong>
                    {it.productId && <div style={{ fontSize: '11px', color: '#64748b' }}>ID: {it.productId}</div>}
                  </td>
                  <td style={{ padding: '8px 10px', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: 700 }}>
                    {it.quantity}
                  </td>
                  <td style={{ padding: '8px 10px', border: '1px solid #e2e8f0', textAlign: 'right' }}>
                    ₹{formatInr(it.unitDpPrice || (it.lineTotal && it.quantity ? it.lineTotal / it.quantity : 0))}
                  </td>
                  <td style={{ padding: '8px 10px', border: '1px solid #e2e8f0', textAlign: 'right', fontWeight: 700 }}>
                    ₹{formatInr(it.lineTotal)}
                  </td>
                </tr>
              ))}
              <tr style={{ background: '#f8fafc', fontWeight: 800 }}>
                <td colSpan={2} style={{ padding: '9px 10px', border: '1px solid #cbd5e1' }}>
                  Total Consignment Stock
                </td>
                <td style={{ padding: '9px 10px', border: '1px solid #cbd5e1', textAlign: 'center' }}>
                  {totalUnits} units
                </td>
                <td style={{ padding: '9px 10px', border: '1px solid #cbd5e1', textAlign: 'right' }}>
                  GST: ₹0.00 (Challan)
                </td>
                <td style={{ padding: '9px 10px', border: '1px solid #cbd5e1', textAlign: 'right', color: '#08267e' }}>
                  ₹{formatInr(totalAmount)}
                </td>
              </tr>
            </tbody>
          </table>

          <div
            className="dc-receipt"
            style={{
              background: '#ecfdf5',
              border: '1px solid #a7f3d0',
              borderRadius: '10px',
              padding: '14px 16px',
              fontSize: '12.5px',
              lineHeight: 1.55,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', color: '#065f46', fontWeight: 800, marginBottom: '6px' }}>
              <ShieldCheck size={16} />
              <span>REFUNDABLE STOCK SECURITY DEPOSIT RECEIPT ({receiptNo})</span>
            </div>
            <div>
              Received <strong>₹{formatInr(totalAmount)}</strong> via{' '}
              <strong>{String(order.paymentMethod || 'ONLINE_UPI').replace(/_/g, ' ')}</strong> (Ref:{' '}
              <strong>{order.paymentReference || '—'}</strong>) as a <strong>refundable stock security deposit</strong>{' '}
              against Order <strong>{poId}</strong>.
            </div>
            <div style={{ marginTop: '4px', color: '#047857', fontSize: '12px' }}>
              Note: Ownership of stock remains with the Central Platform until sold to an end customer. The platform issues
              the single GST Sales Invoice to the customer and refunds this deposit + distributor commission + delivery fee in Payouts.
            </div>
          </div>

          <div
            className="dc-foot"
            style={{
              marginTop: '14px',
              fontSize: '11px',
              color: '#64748b',
              borderTop: '1px dashed #cbd5e1',
              paddingTop: '10px',
            }}
          >
            Computer-generated Delivery Challan &amp; Stock Security Deposit Receipt • Forge India Connect (Atomy India Operations Console)
          </div>
        </div>
      </div>
    </div>
  );
}
