import React, { useState, useEffect } from 'react';
import { CheckCircle2, MapPin, ShieldCheck, Building2 } from 'lucide-react';
import { submitReferralApplication } from '../../services/distributorService';

export default function ReferralJoinPage({ sponsorId, sponsorName, position }) {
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
  const [pinArea, setPinArea] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedApp, setSubmittedApp] = useState(null);

  useEffect(() => {
    const pin = String(form.primaryPincode || '').trim();
    if (pin.length !== 6) {
      setPinArea('');
      return;
    }
    let active = true;
    fetch(`https://api.postalpincode.in/pincode/${pin}`)
      .then((r) => r.json())
      .then((arr) => {
        if (!active) return;
        const po = Array.isArray(arr) && arr[0]?.PostOffice?.[0];
        if (po) {
          setPinArea(`${po.Name}, ${po.District}, ${po.State}`);
          setForm((prev) => ({
            ...prev,
            city: prev.city || po.District || '',
            state: prev.state || po.State || '',
          }));
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [form.primaryPincode]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await submitReferralApplication({
        sponsorDistributorId: sponsorId,
        treePosition: position || 'LEFT',
        ...form,
      });
      setSubmittedApp(res.application || { email: form.email, businessName: form.businessName });
    } catch (err) {
      setError(err.message || 'Failed to submit application');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedApp) {
    return (
      <div style={{ minHeight: '100vh', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
        <div style={{ maxWidth: '520px', width: '100%', background: '#ffffff', borderRadius: '18px', padding: '32px', textAlign: 'center', boxShadow: '0 16px 40px rgba(15,23,42,0.1)' }}>
          <CheckCircle2 size={54} color="#16a34a" style={{ marginBottom: '12px' }} />
          <h2 style={{ margin: '0 0 8px', color: '#0f172a', fontSize: '22px' }}>Application Submitted to Central!</h2>
          <p style={{ color: '#475569', fontSize: '14px', lineHeight: 1.6 }}>
            Your partner registration for <strong>{submittedApp.businessName}</strong> has been sent to the Superadmin Central Verification Team.
          </p>
          <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '12px', padding: '14px', marginTop: '16px', color: '#1e3a8a', fontSize: '13px' }}>
            Once verified and approved, you will receive your <strong>Distributor Dashboard link</strong> and <strong>login credentials</strong> at <strong>{submittedApp.email}</strong>.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
      <div style={{ maxWidth: '640px', width: '100%', background: '#ffffff', borderRadius: '20px', padding: '28px', boxShadow: '0 20px 50px rgba(8, 38, 126, 0.12)', border: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
          <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: '#08267e', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff' }}>
            <Building2 size={22} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '20px', color: '#0f172a' }}>Atomy India Distributor Registration</h2>
            <p style={{ margin: '2px 0 0', fontSize: '13px', color: '#475569' }}>
              Invited by <strong>{sponsorName || sponsorId}</strong> • <strong>{position || 'LEFT'} Branch</strong>
            </p>
          </div>
        </div>

        <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '10px', padding: '10px 14px', fontSize: '12.5px', color: '#92400e', marginBottom: '16px' }}>
          <strong>Mandatory Basic Investment: ₹25,000</strong> • Initial 7.5% Commission • Submitted to Central Team for verification.
        </div>

        {error && (
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', padding: '10px 12px', borderRadius: '10px', fontSize: '13px', marginBottom: '14px' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Hub / Business Name *</label>
              <input required placeholder="e.g. Salem Atomy Hub" value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Full Name *</label>
              <input required placeholder="Your Name" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Email Address *</label>
              <input type="email" required placeholder="you@email.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Phone Number *</label>
              <input required placeholder="10-digit mobile" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>6-Digit PIN Code *</label>
              <input required maxLength={6} placeholder="e.g. 636001" value={form.primaryPincode} onChange={(e) => setForm({ ...form, primaryPincode: e.target.value.replace(/\D/g, '').slice(0, 6) })} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
              {pinArea && <span style={{ fontSize: '11.5px', color: '#15803d', fontWeight: 600 }}><MapPin size={11} /> {pinArea}</span>}
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Portal Password *</label>
              <input type="password" required placeholder="Set your password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>City</label>
              <input placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>State</label>
              <input placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Hub Address</label>
            <input placeholder="Enter address" value={form.hubAddress} onChange={(e) => setForm({ ...form, hubAddress: e.target.value })} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
          </div>

          <button
            type="submit"
            disabled={submitting}
            style={{ marginTop: '6px', padding: '12px 18px', borderRadius: '10px', border: 'none', background: '#08267e', color: '#ffffff', fontWeight: 800, fontSize: '14px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
          >
            <ShieldCheck size={17} />
            <span>{submitting ? 'Submitting to Central...' : 'Submit for Central Verification'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
