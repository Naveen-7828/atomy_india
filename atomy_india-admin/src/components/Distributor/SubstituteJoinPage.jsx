import React, { useState, useEffect } from 'react';
import { CheckCircle2, Eye, EyeOff, ShieldCheck, Building2, MapPin } from 'lucide-react';
import { inviteHubSubstitute, fetchHubTeam } from '../../services/distributorService';
import { normalizeIndianMobile, isValidIndianMobile } from '../../utils/phoneUtils';
import brandLogo from '../../assets/logo.png';
import '../Header/Header.css';

export default function SubstituteJoinPage({ hubId, hubName, pin, hubAddress: initialHubAddress = '' }) {
  const [hubInfo, setHubInfo] = useState({
    businessName: hubName || `Hub ${hubId}`,
    primaryPincode: pin || '',
    hubAddress: initialHubAddress || '',
    city: '',
    state: '',
    ownerName: '',
  });
  const [form, setForm] = useState({
    contactPerson: '',
    email: '',
    phone: '',
    address: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(null);

  useEffect(() => {
    let active = true;
    fetchHubTeam(hubId)
      .then((team) => {
        if (!active || !team?.primaryManager) return;
        const pm = team.primaryManager;
        setHubInfo((prev) => ({
          businessName: pm.businessName || prev.businessName,
          primaryPincode: pm.primaryPincode || prev.primaryPincode,
          hubAddress: pm.hubAddress || prev.hubAddress,
          city: pm.city || '',
          state: pm.state || '',
          ownerName: pm.contactPerson || '',
        }));
      })
      .catch(() => {});
    return () => { active = false; };
  }, [hubId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const contactPerson = form.contactPerson.trim();
    const email = form.email.trim();
    const phone = normalizeIndianMobile(form.phone);
    const address = form.address.trim();
    const password = form.password.trim();
    const confirmPassword = form.confirmPassword.trim();

    if (!contactPerson || !email || !phone || !address || !password || !confirmPassword) {
      setError('Please fill in all required fields including your address and confirm password.');
      return;
    }
    if (!isValidIndianMobile(phone)) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await inviteHubSubstitute(hubId, {
        contactPerson,
        email,
        phone,
        address,
        password,
      });
      setSubmitted(res?.substitute || { contactPerson, email, phone });
    } catch (err) {
      setError(err.message || 'Failed to submit substitute request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', padding: '24px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: '100%', maxWidth: 480, background: '#fff', borderRadius: 20, border: '1px solid #e2e8f0', boxShadow: '0 14px 36px rgba(15,23,42,0.08)', overflow: 'hidden' }}>
        <div style={{ background: 'linear-gradient(135deg, #08267e 0%, #1d4ed8 100%)', padding: '22px 24px', color: '#fff', display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 46, height: 46, borderRadius: '50%', background: '#fff', padding: 4, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <img src={brandLogo} alt="Forge India Connect" style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: '50%' }} />
          </div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 800 }}>Co-Manager / Substitute Request</div>
            <div style={{ fontSize: 12, opacity: 0.88 }}>Forge India Connect • Shared Hub Access</div>
          </div>
        </div>

        <div style={{ padding: 24 }}>
          <div style={{ padding: '14px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 12, marginBottom: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11.5, fontWeight: 800, color: '#1d4ed8', textTransform: 'uppercase', letterSpacing: 0.4 }}>
              <Building2 size={15} />
              <span>Joining Hub Details</span>
            </div>
            <div style={{ fontSize: 13.5, fontWeight: 800, color: '#0f172a' }}>
              {hubInfo.businessName} <span style={{ fontSize: 12, fontWeight: 600, color: '#475569' }}>({hubId})</span>
            </div>
            {hubInfo.ownerName && (
              <div style={{ fontSize: 12, color: '#334155' }}>
                Primary Owner: <strong>{hubInfo.ownerName}</strong>
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: 12, color: '#1e3a8a', lineHeight: 1.4 }}>
              <MapPin size={14} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                {hubInfo.hubAddress ? `${hubInfo.hubAddress}` : 'Regional Hub Territory'}
                {(hubInfo.city || hubInfo.state) ? ` • ${[hubInfo.city, hubInfo.state].filter(Boolean).join(', ')}` : ''}
                {hubInfo.primaryPincode ? ` (PIN: ${hubInfo.primaryPincode})` : ''}
              </span>
            </div>
          </div>

          {submitted ? (
            <div style={{ textAlign: 'center', padding: '12px 4px' }}>
              <CheckCircle2 size={46} color="#16a34a" style={{ marginBottom: 12 }} />
              <h2 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 800, color: '#0f172a' }}>
                Request Submitted for Approval!
              </h2>
              <p style={{ margin: '0 0 16px', fontSize: 13, color: '#475569', lineHeight: 1.5 }}>
                Thank you, <strong>{submitted.contactPerson}</strong>. Your Co-Manager / Substitute request for <strong>{hubInfo.businessName}</strong> has been sent to the Super Admin. Once approved, you will receive your login confirmation via email at <strong>{submitted.email}</strong>.
              </p>
              <a
                href={window.location.origin}
                style={{ display: 'inline-block', padding: '10px 18px', borderRadius: 10, background: '#08267e', color: '#fff', textDecoration: 'none', fontSize: 13, fontWeight: 700 }}
              >
                Go to Partner Login
              </a>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {error && (
                <div style={{ padding: '10px 12px', borderRadius: 10, background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', fontSize: 12.5, fontWeight: 600 }}>
                  {error}
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 5 }}>Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="Enter your full name"
                  value={form.contactPerson}
                  onChange={(e) => setForm((p) => ({ ...p, contactPerson: e.target.value }))}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 13.5 }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 5 }}>Email Address *</label>
                <input
                  type="email"
                  required
                  placeholder="Enter your email address"
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 13.5 }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 5 }}>10-Digit Mobile Number *</label>
                <input
                  type="tel"
                  required
                  placeholder="e.g. 9876543210"
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 13.5 }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 5 }}>Your Residential / Contact Address *</label>
                <textarea
                  required
                  rows={2}
                  placeholder="Door No, Street, Area, City, PIN Code"
                  value={form.address}
                  onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 13.5, resize: 'vertical' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 5 }}>Create Login Password *</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="Minimum 6 characters"
                    value={form.password}
                    onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                    style={{ width: '100%', boxSizing: 'border-box', padding: '10px 38px 10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 13.5 }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b' }}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 5 }}>Confirm Password *</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    placeholder="Re-enter your password"
                    value={form.confirmPassword}
                    onChange={(e) => setForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                    style={{ width: '100%', boxSizing: 'border-box', padding: '10px 38px 10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 13.5 }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((p) => !p)}
                    style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b' }}
                  >
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: '#64748b', marginTop: 2 }}>
                <ShieldCheck size={14} color="#08267e" />
                <span>Super Admin approval is required before dashboard access is unlocked.</span>
              </div>

              <button
                type="submit"
                disabled={submitting}
                style={{ marginTop: 6, padding: '12px 16px', borderRadius: 12, border: 'none', background: '#08267e', color: '#fff', fontSize: 14, fontWeight: 800, cursor: 'pointer' }}
              >
                {submitting ? 'Submitting Request...' : 'Submit & Request Super Admin Access'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
