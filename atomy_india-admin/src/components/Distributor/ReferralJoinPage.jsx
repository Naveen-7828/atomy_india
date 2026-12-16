import React, { useState, useEffect } from 'react';
import { CheckCircle2, MapPin, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import { submitReferralApplication, lookupPincodeArea } from '../../services/distributorService';
import { normalizeIndianMobile, isValidIndianMobile } from '../../utils/phoneUtils';
import brandLogo from '../../assets/logo.png';
import IndiaMap from '../Header/IndiaMap';
import '../Header/Header.css';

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
  const [pinAreaInfo, setPinAreaInfo] = useState({ loading: false, text: '', error: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedApp, setSubmittedApp] = useState(null);

  useEffect(() => {
    const pin = String(form.primaryPincode || '').trim();
    if (pin.length !== 6) {
      setPinAreaInfo({ loading: false, text: '', error: '' });
      return undefined;
    }
    let active = true;
    setPinAreaInfo({ loading: true, text: '', error: '' });
    lookupPincodeArea(pin)
      .then((info) => {
        if (!active) return;
        if (!info || !info.text) {
          setPinAreaInfo({ loading: false, text: '', error: `No area found for PIN ${pin}` });
          return;
        }
        setPinAreaInfo({ loading: false, text: info.text, error: '' });
        setForm((prev) => ({
          ...prev,
          city: info.district || prev.city,
          state: info.state || prev.state,
        }));
      })
      .catch(() => {
        if (active) setPinAreaInfo({ loading: false, text: '', error: 'Unable to detect PIN area right now' });
      });
    return () => { active = false; };
  }, [form.primaryPincode]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const cleanPhone = normalizeIndianMobile(form.phone);
    if (!isValidIndianMobile(cleanPhone)) {
      setError('Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await submitReferralApplication({
        sponsorDistributorId: sponsorId,
        treePosition: position || 'LEFT',
        ...form,
        phone: cleanPhone,
      });
      setSubmittedApp(res.application || { email: form.email, businessName: form.businessName });
    } catch (err) {
      setError(err.message || 'Failed to submit application');
    } finally {
      setSubmitting(false);
    }
  };

  const topBrandHeader = (
    <header
      style={{
        width: '100%',
        background: 'linear-gradient(135deg, #002C6C 0%, #08267e 100%)',
        padding: '12px 28px',
        display: 'flex',
        alignItems: 'center',
        gap: '14px',
        boxSizing: 'border-box',
        boxShadow: '0 4px 14px rgba(0, 44, 108, 0.18)',
      }}
    >
      <div className="brand-logo-top-row">
        <div className="brand-logo-circle">
          <img
            src={brandLogo}
            alt="Forge India Connect"
            className="brand-logo-img"
          />
        </div>
      </div>
      <div className="team-phoenix-col fic-brand-col">
        <div className="team-phoenix-title fic-brand-title">
          <span className="fic-forge-text">FORGE</span>
          <span className="fic-india-text">
            <IndiaMap className="fic-india-map-svg" />
            NDIA
          </span>
        </div>
        <div className="team-phoenix-sub fic-brand-sub">
          <span className="fic-connect-text">CONNECT</span>
        </div>
      </div>
    </header>
  );

  if (submittedApp) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
        {topBrandHeader}
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
          <div style={{ maxWidth: '560px', width: '100%', background: '#ffffff', borderRadius: '18px', padding: '32px', textAlign: 'center', boxShadow: '0 16px 40px rgba(15,23,42,0.08)', border: '1px solid #e2e8f0' }}>
            <CheckCircle2 size={54} color="#16a34a" style={{ marginBottom: '12px' }} />
            <h2 style={{ margin: '0 0 8px', color: '#0f172a', fontSize: '22px' }}>Application Submitted to Central!</h2>
            <p style={{ color: '#475569', fontSize: '14px', lineHeight: 1.6 }}>
              Your partner registration for <strong>{submittedApp.businessName}</strong> has been sent to the Superadmin Central Verification Team.
            </p>
            <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '12px', padding: '14px', marginTop: '16px', color: '#1e3a8a', fontSize: '13.5px', lineHeight: 1.55 }}>
              Please wait for Central verification. Once verification is done, you will receive a <strong>success message</strong> at <strong>{submittedApp.email}</strong> with your <strong>Distributor Dashboard link</strong> and <strong>login credentials</strong>.
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
      {topBrandHeader}
      <div style={{ flex: 1, width: '100%', display: 'flex', flexDirection: 'column', padding: '24px 28px', boxSizing: 'border-box' }}>
        <div style={{ flex: 1, maxWidth: '1040px', width: '100%', margin: '0 auto', background: '#ffffff', borderRadius: '18px', padding: '28px 32px', boxShadow: '0 12px 36px rgba(8, 38, 126, 0.08)', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxSizing: 'border-box' }}>
          <div>
            <div style={{ paddingBottom: '14px', marginBottom: '16px', borderBottom: '1px solid #e2e8f0' }}>
              <h2 style={{ margin: 0, fontSize: '22px', color: '#0f172a' }}>Distributor Registration</h2>
              <p style={{ margin: '4px 0 0', fontSize: '13.5px', color: '#475569' }}>
                Invited by <strong>{sponsorName || sponsorId}</strong> • <strong>{position || 'LEFT'} Branch</strong>
              </p>
            </div>

            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '10px', padding: '12px 16px', fontSize: '13px', color: '#92400e', marginBottom: '18px' }}>
              <strong>Mandatory Basic Investment: ₹25,000</strong> • Initial 7.5% Commission • Submitted to Central Team for verification.
            </div>

            {error && (
              <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', padding: '10px 12px', borderRadius: '10px', fontSize: '13px', marginBottom: '14px' }}>
                {error}
              </div>
            )}

            <form id="referral-join-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '5px' }}>Hub / Business Name *</label>
                  <input required placeholder="e.g. Salem Hub" value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} style={{ width: '100%', padding: '11px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '5px' }}>Full Name *</label>
                  <input required placeholder="Your Name" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} style={{ width: '100%', padding: '11px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '5px' }}>Email Address *</label>
                  <input type="email" required placeholder="you@email.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} style={{ width: '100%', padding: '11px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '5px' }}>Phone Number *</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    placeholder="10-digit mobile (starts with 6-9)"
                    value={form.phone}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '');
                      const filtered = digits.length > 0 && /^[0-5]/.test(digits) ? digits.replace(/^[0-5]+/, '') : digits;
                      setForm({ ...form, phone: filtered.slice(0, 10) });
                    }}
                    style={{ width: '100%', padding: '11px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '5px' }}>6-Digit PIN Code *</label>
                  <input required maxLength={6} placeholder="e.g. 636001" value={form.primaryPincode} onChange={(e) => setForm({ ...form, primaryPincode: e.target.value.replace(/\D/g, '').slice(0, 6) })} style={{ width: '100%', padding: '11px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                  {pinAreaInfo.loading && (
                    <span style={{ display: 'inline-block', marginTop: '4px', fontSize: '11.5px', color: '#08267e', fontWeight: 600 }}>Detecting PIN area...</span>
                  )}
                  {!pinAreaInfo.loading && pinAreaInfo.text && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '4px', fontSize: '11.5px', color: '#15803d', fontWeight: 600 }}>
                      <MapPin size={11} /> {pinAreaInfo.text}
                    </span>
                  )}
                  {!pinAreaInfo.loading && pinAreaInfo.error && (
                    <span style={{ display: 'inline-block', marginTop: '4px', fontSize: '11.5px', color: '#dc2626', fontWeight: 600 }}>{pinAreaInfo.error}</span>
                  )}
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '5px' }}>Portal Password *</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="Set your password"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      style={{ width: '100%', padding: '11px 40px 11px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      style={{
                        position: 'absolute',
                        right: '10px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'transparent',
                        border: 'none',
                        padding: '4px',
                        cursor: 'pointer',
                        color: '#64748b',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '5px' }}>City</label>
                  <input placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} style={{ width: '100%', padding: '11px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '5px' }}>State</label>
                  <input placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} style={{ width: '100%', padding: '11px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '5px' }}>Hub Address</label>
                <input placeholder="Enter address" value={form.hubAddress} onChange={(e) => setForm({ ...form, hubAddress: e.target.value })} style={{ width: '100%', padding: '11px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
              </div>

              <button
                type="submit"
                disabled={submitting}
                style={{ marginTop: '8px', padding: '13px 20px', borderRadius: '10px', border: 'none', background: '#08267e', color: '#ffffff', fontWeight: 800, fontSize: '14.5px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
              >
                <ShieldCheck size={17} />
                <span>{submitting ? 'Submitting to Central...' : 'Submit for Central Verification'}</span>
              </button>

              <p style={{ margin: '2px 0 0', textAlign: 'center', fontSize: '12.5px', color: '#475569', lineHeight: 1.5 }}>
                Wait for verification — once it is done, you will receive a success message with your <strong>Distributor Dashboard link</strong> and <strong>login credentials</strong>.
              </p>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
