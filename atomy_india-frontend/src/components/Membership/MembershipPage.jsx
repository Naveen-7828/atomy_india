import React, { useState, useMemo, useEffect } from 'react';
import {
  Crown,
  ShieldCheck,
  CheckCircle2,
  BadgePercent,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Clock,
  Check,
  HelpCircle,
  Truck,
  Award,
  ChevronRight,
  Star
} from 'lucide-react';
import {
  getMembershipSettings,
  getMembersRegistry,
  enrollMembership,
  isUserMember,
  cancelMembership,
  fetchUpgradePreview
} from '../../services/membershipService';
import { getMembershipExpiryInfo } from './MembershipExpiryBanner';
import './MembershipPage.css';

export default function MembershipPage({
  currentUser,
  membershipData,
  isMember,
  membershipExpiryInfo,
  onNavigateHome,
  onNavigateBack,
  onNavigateSignIn,
  onMembershipActivated,
  onNavigatePaymentPage
}) {
  const [selectedPlan, setSelectedPlan] = useState('ANNUAL');
  const [activeFaq, setActiveFaq] = useState(null);

  const settings = getMembershipSettings();
  const hasActiveMembership = isUserMember(currentUser) || isMember;

  const memberObj = useMemo(() => {
    if (membershipData && (membershipData.startDate || membershipData.expiryDate)) {
      return membershipData;
    }
    if (currentUser?.membership && (currentUser.membership.startDate || currentUser.membership.expiryDate)) {
      return currentUser.membership;
    }
    try {
      const saved = localStorage.getItem('atomy_current_membership_data');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && (parsed.startDate || parsed.expiryDate)) return parsed;
      }
    } catch {}
    try {
      const reg = getMembersRegistry();
      const email = (currentUser?.email || '').toLowerCase().trim();
      if (email && Array.isArray(reg)) {
        const found = reg.find(m => (m.customerEmail || m.email || '').toLowerCase().trim() === email);
        if (found) return found;
      }
    } catch {}
    return currentUser?.membership || membershipData || null;
  }, [membershipData, currentUser]);

  const expiry = membershipExpiryInfo || getMembershipExpiryInfo(memberObj);
  const isExpiringSoon = expiry?.status === 'EXPIRING_SOON';
  const isExpired = expiry?.status === 'EXPIRED';
  const activePlanType = useMemo(() => {
    const rawPlan = String(memberObj?.plan || currentUser?.membership?.plan || '').toUpperCase();
    const remDays = expiry?.remainingDays || 0;
    const hist = Array.isArray(memberObj?.purchaseHistory) ? memberObj.purchaseHistory : [];
    const hasAnnualHist = hist.some(h => String(h.plan || '').toUpperCase() === 'ANNUAL');
    if (rawPlan === 'MONTHLY' && remDays > 45 && hasAnnualHist) {
      return 'ANNUAL';
    }
    return rawPlan;
  }, [memberObj, currentUser?.membership?.plan, expiry?.remainingDays]);
  const isCurrentlyActive = hasActiveMembership && !isExpired;
  const canUpgradeToYearly = isCurrentlyActive && activePlanType === 'MONTHLY' && (expiry?.remainingDays || 0) > 0;
  const [upgradePreview, setUpgradePreview] = useState(null);

  useEffect(() => {
    let active = true;
    if (canUpgradeToYearly && currentUser?.email) {
      fetchUpgradePreview(currentUser.email, memberObj).then((data) => {
        if (active && data) setUpgradePreview(data);
      });
    } else {
      setUpgradePreview(null);
    }
    return () => { active = false; };
  }, [canUpgradeToYearly, currentUser?.email, memberObj]);

  const enrolledRaw = memberObj?.startDate || memberObj?.joinedAt || memberObj?.enrolledAt || memberObj?.createdAt || null;
  let enrolledDateStr = '';
  if (enrolledRaw) {
    try {
      const d = new Date(enrolledRaw);
      if (!isNaN(d.getTime())) {
        enrolledDateStr = d.toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric'
        });
      }
    } catch {}
  }

  const handleSubscribe = (plan = selectedPlan) => {
    if (onNavigatePaymentPage) {
      onNavigatePaymentPage(plan);
      return;
    }

    if (!currentUser && onNavigateSignIn) {
      onNavigateSignIn('signin');
      return;
    }
  };

  const handlePaymentSuccess = (member) => {
    if (onMembershipActivated) {
      onMembershipActivated(member);
    }
  };

  const faqs = [
    {
      q: 'What is the Distributor Price (DP)?',
      a: 'Distributor Price (DP) is the exclusive wholesale rate offered only to registered Atomy Distributor Members. It offers an average 18% to 20% discount below the Maximum Retail Price (MRP) across our entire catalog.'
    },
    {
      q: 'What is PV (Point Value)?',
      a: 'Point Value (PV) is the numerical value assigned to each Atomy product. When an active Distributor Member purchases products at DP price, PV points accumulate directly to their member ID.'
    },
    {
      q: 'Do I get instant access to DP prices after subscribing?',
      a: 'Yes! As soon as your membership is activated, all product prices across the store automatically switch to wholesale Distributor Price (DP), and PV points become visible on all cards.'
    },
    {
      q: 'Can I cancel or switch my plan?',
      a: 'Yes, you can renew or manage your membership anytime from your Profile under the Distributor Membership tab without any cancellation penalties or hidden fees.'
    }
  ];

  return (
    <div className="membership-fullpage-wrapper">
      {/* Top Breadcrumb Bar */}
      <div className="membership-top-bar">
        <div className="container membership-top-bar-container">
          <button
            type="button"
            className="membership-back-btn"
            onClick={() => {
              if (onNavigateHome) onNavigateHome();
              else if (onNavigateBack) onNavigateBack();
              else window.location.href = '/';
            }}
          >
            <ArrowLeft size={16} />
            <span>Back to Shopping Mall</span>
          </button>
          <div className="membership-breadcrumb">
            <span onClick={onNavigateHome} style={{ cursor: 'pointer' }}>Home</span>
            <ChevronRight size={13} />
            <span className="current-crumb">Distributor Membership</span>
          </div>
        </div>
      </div>

      <div className="container membership-page-content">
        {/* Hero Section */}
        <div className="membership-hero-card">
          <div className="membership-gold-badge">
            <Crown size={15} />
            <span>OFFICIAL ATOMY DISTRIBUTOR MEMBERSHIP</span>
          </div>

          <h1 className="membership-hero-title">
            Join Membership to get the Distributor Price (DP) & Earn PV
          </h1>
          <p className="membership-hero-subtitle">
            Unlock wholesale member pricing across all premium Korean skincare, health supplements,
            and personal care essentials with Point Value (PV) benefits.
          </p>

          {(hasActiveMembership || isExpired) && (
            <div className={`membership-status-active-box ${isExpiringSoon ? 'status-box-warning' : ''} ${isExpired ? 'status-box-expired' : ''}`}>
              <div className="active-badge-icon">
                {isExpired ? (
                  <Clock size={26} color="#ef4444" />
                ) : isExpiringSoon ? (
                  <Clock size={26} color="#f59e0b" />
                ) : (
                  <ShieldCheck size={26} color="#34d399" />
                )}
              </div>
              <div className="active-badge-details">
                <h3 className={isExpired ? 'title-expired' : isExpiringSoon ? 'title-warning' : ''}>
                  {isExpired
                    ? `Membership Plan Expired (${expiry?.expiryDateStr || ''})`
                    : isExpiringSoon
                    ? `Plan Expires in ${expiry?.remainingDays || 2} Day${expiry?.remainingDays === 1 ? '' : 's'} (${expiry?.expiryDateStr || ''})`
                    : 'Active Distributor Member'}
                </h3>
                <p>
                  {isExpired
                    ? `Welcome back, ${currentUser?.name || 'Member'}. Reactivate your distributor plan now to restore wholesale DP pricing.`
                    : isExpiringSoon
                    ? `Welcome, ${currentUser?.name || 'Member'}! Wholesale Distributor Pricing (DP) is active. Renew today to maintain uninterrupted wholesale pricing and PV benefits.`
                    : <>Welcome, <strong>{currentUser?.name || 'Member'}</strong>! Wholesale Distributor Pricing (DP) is active on your account.</>}
                </p>

                {/* Metadata Chips */}
                <div className="membership-meta-chips">
                  <div className="meta-chip">
                    <span className="chip-label">Plan:</span>
                    <span className="chip-val">
                      {activePlanType === 'MONTHLY' ? `Monthly (₹${settings.monthlyFee})` : `Annual (₹${settings.annualFee})`}
                    </span>
                  </div>
                  <div className={`meta-chip ${isExpiringSoon ? 'chip-warning' : ''} ${isExpired ? 'chip-expired' : ''}`}>
                    <span className="chip-label">Status:</span>
                    <span className="chip-val">
                      {isExpired
                        ? '● Expired'
                        : isExpiringSoon
                        ? `⚠️ ${expiry?.remainingDays || 2}d Left`
                        : '● Active'}
                    </span>
                  </div>
                  {enrolledDateStr && (
                    <div className="meta-chip">
                      <span className="chip-label">Enrolled:</span>
                      <span className="chip-val">{enrolledDateStr}</span>
                    </div>
                  )}
                  {expiry?.expiryDateStr && (
                    <div className="meta-chip">
                      <span className="chip-label">Expires:</span>
                      <span className="chip-val">{expiry.expiryDateStr}</span>
                    </div>
                  )}
                  {isCurrentlyActive && typeof expiry?.remainingDays === 'number' && (
                    <div className="meta-chip">
                      <span className="chip-label">Remaining:</span>
                      <span className="chip-val">{expiry.remainingDays} Day{expiry.remainingDays === 1 ? '' : 's'}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="active-status-actions">
                {canUpgradeToYearly && (
                  <button
                    type="button"
                    className="btn-renew-membership"
                    onClick={() => handleSubscribe('ANNUAL')}
                  >
                    Upgrade to Yearly (₹ {Number(upgradePreview?.finalPayableAmount ?? settings.annualFee).toLocaleString('en-IN')})
                  </button>
                )}
                {(isExpiringSoon || isExpired) && (
                  <button
                    type="button"
                    className="btn-renew-membership"
                    onClick={() => handleSubscribe(activePlanType === 'ANNUAL' ? 'ANNUAL' : 'MONTHLY')}
                  >
                    {isExpired
                      ? 'Reactivate Plan Now'
                      : `Renew ${activePlanType === 'ANNUAL' ? 'Annual' : 'Monthly'} Plan`}
                  </button>
                )}
                <button
                  type="button"
                  className="btn-continue-mall"
                  onClick={onNavigateHome}
                >
                  Start Shopping at DP Price
                </button>
                {hasActiveMembership && !isExpired && (
                  <button
                    type="button"
                    className="btn-cancel-membership"
                    onClick={() => {
                      if (window.confirm('Are you sure you want to cancel your distributor membership?')) {
                        cancelMembership(currentUser);
                        if (onMembershipActivated) {
                          onMembershipActivated(null);
                        }
                      }
                    }}
                  >
                    Cancel Membership
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Plan Selection Section */}
        <div className="membership-pricing-section">
          <div className="pricing-header-wrap">
            <h2 className="section-title-center">Choose Your Membership Plan</h2>
            <p className="section-sub-center">Simple, transparent pricing with no hidden charges</p>
          </div>

          <div className="membership-plans-container">
            {/* Monthly Plan */}
            <div
              className={`plan-box ${selectedPlan === 'MONTHLY' ? 'active' : ''}`}
              onClick={() => setSelectedPlan('MONTHLY')}
            >
              <div className="plan-header">
                <div className="plan-radio-row">
                  <div className={`radio-circle ${selectedPlan === 'MONTHLY' ? 'checked' : ''}`}>
                    {selectedPlan === 'MONTHLY' && <div className="radio-inner" />}
                  </div>
                  <span className="plan-name">Monthly Plan</span>
                </div>
                <div className="plan-cost">
                  <span className="currency">₹</span>
                  <span className="amount">{settings.monthlyFee}</span>
                  <span className="cadence">/ month</span>
                </div>
              </div>

              <ul className="plan-feature-list">
                <li><Check size={16} color="#08267e" /> Instant access to Wholesale DP Price</li>
                <li><Check size={16} color="#08267e" /> Personal PV point value credit</li>
                <li><Check size={16} color="#08267e" /> 30 days active distributor status</li>
                <li><Check size={16} color="#08267e" /> Cancel or renew anytime</li>
              </ul>

              <button
                type="button"
                className={`plan-select-btn ${selectedPlan === 'MONTHLY' ? 'btn-active' : ''}`}
                disabled={isCurrentlyActive && !isExpiringSoon}
                style={isCurrentlyActive && !isExpiringSoon ? { opacity: 0.65, cursor: 'not-allowed' } : undefined}
                onClick={(e) => {
                  e.stopPropagation();
                  if (isCurrentlyActive && !isExpiringSoon) return;
                  setSelectedPlan('MONTHLY');
                  handleSubscribe('MONTHLY');
                }}
              >
                {isCurrentlyActive
                  ? activePlanType === 'MONTHLY'
                    ? (isExpiringSoon ? 'Renew Monthly Plan' : 'Current Active Plan')
                    : 'Included in Annual Plan'
                  : 'Continue with Monthly Plan'}
              </button>
            </div>

            {/* Annual Plan (Best Value) */}
            <div
              className={`plan-box featured ${selectedPlan === 'ANNUAL' ? 'active' : ''}`}
              onClick={() => setSelectedPlan('ANNUAL')}
            >
              <div className="featured-pill">BEST VALUE • SAVE 30%</div>

              <div className="plan-header">
                <div className="plan-radio-row">
                  <div className={`radio-circle ${selectedPlan === 'ANNUAL' ? 'checked' : ''}`}>
                    {selectedPlan === 'ANNUAL' && <div className="radio-inner" />}
                  </div>
                  <span className="plan-name">Annual Plan</span>
                </div>
                <div className="plan-cost">
                  <span className="currency">₹</span>
                  <span className="amount">{settings.annualFee}</span>
                  <span className="cadence">/ year</span>
                </div>
              </div>

              <ul className="plan-feature-list">
                <li><Check size={16} color="#059669" /> <strong>Full 365 Days</strong> of Wholesale DP Price</li>
                <li><Check size={16} color="#059669" /> Maximum PV accumulation on all orders</li>
                <li><Check size={16} color="#059669" /> Save ₹1,089 compared to monthly billing</li>
                <li><Check size={16} color="#059669" /> Priority distributor customer care</li>
                <li><Check size={16} color="#059669" /> Early access to new product releases</li>
              </ul>

              <button
                type="button"
                className={`plan-select-btn featured-btn ${selectedPlan === 'ANNUAL' ? 'btn-active' : ''}`}
                disabled={isCurrentlyActive && activePlanType === 'ANNUAL' && !isExpiringSoon}
                style={isCurrentlyActive && activePlanType === 'ANNUAL' && !isExpiringSoon ? { opacity: 0.65, cursor: 'not-allowed' } : undefined}
                onClick={(e) => {
                  e.stopPropagation();
                  if (isCurrentlyActive && activePlanType === 'ANNUAL' && !isExpiringSoon) return;
                  setSelectedPlan('ANNUAL');
                  handleSubscribe('ANNUAL');
                }}
              >
                {canUpgradeToYearly
                  ? `Upgrade to Annual (Pay ₹${Number(upgradePreview?.finalPayableAmount ?? settings.annualFee).toLocaleString('en-IN')})`
                  : isCurrentlyActive && activePlanType === 'ANNUAL'
                    ? (isExpiringSoon ? 'Renew Annual Plan' : 'Current Active Plan')
                    : 'Continue with Annual Plan (Recommended)'}
              </button>
            </div>
          </div>

          {/* Action CTA */}
          <div className="membership-cta-block">
            {hasActiveMembership ? (
              <div className="already-active-prompt">
                <ShieldCheck size={20} color="#059669" />
                <span>Your Atomy Distributor Membership is currently active. You enjoy wholesale DP pricing on all orders!</span>
              </div>
            ) : (
              <button
                type="button"
                id="btn-membership-continue-checkout"
                className="main-subscribe-btn"
                onClick={() => handleSubscribe(selectedPlan)}
              >
                <span>Continue to Payment & Checkout (₹ {selectedPlan === 'ANNUAL' ? settings.annualFee : settings.monthlyFee})</span>
                <ArrowRight size={18} />
              </button>
            )}
            <p className="security-guarantee-note">
              🔒 100% Secure Checkout • Instant Activation • Cancel Anytime
            </p>
          </div>
        </div>

        {/* Benefits Grid / Privileges Section */}
        <div className="membership-benefits-section">
          <h2 className="section-title-center">Distributor Member Privileges</h2>
          <p className="section-sub-center">Everything you receive as an official Atomy Distributor</p>

          <div className="membership-benefits-grid">
            <div className="benefit-card">
              <div className="benefit-icon-box blue">
                <BadgePercent size={24} />
              </div>
              <h3>Wholesale DP Pricing</h3>
              <p>Save ~18% to 20% on every order. Purchase all authentic Atomy products at direct wholesale distributor rates rather than retail MRP.</p>
            </div>

            <div className="benefit-card">
              <div className="benefit-icon-box cyan">
                <Sparkles size={24} />
              </div>
              <h3>Personal PV Points</h3>
              <p>Every purchase accumulates Point Value (PV) credited straight to your profile, unlocking distributor compensation advantages.</p>
            </div>

            <div className="benefit-card">
              <div className="benefit-icon-box green">
                <Truck size={24} />
              </div>
              <h3>Priority Fast Dispatch</h3>
              <p>Enjoy expedited order packaging and free standard delivery on qualifying Atomy orders directly from our verified warehouse.</p>
            </div>

            <div className="benefit-card">
              <div className="benefit-icon-box purple">
                <Award size={24} />
              </div>
              <h3>Absolute Quality Guarantee</h3>
              <p>100% genuine Korean wellness and personal care formulations backed by Kolmar BNH and Atomy Global standards.</p>
            </div>
          </div>
        </div>

        {/* Real Example Price Comparison */}
        <div className="price-comparison-section">
          <h2 className="section-title-center">See How Much You Save with DP</h2>
          <p className="section-sub-center">Comparison of retail MRP vs wholesale Distributor Price</p>

          <div className="comparison-table-wrapper">
            <table className="comparison-table">
              <thead>
                <tr>
                  <th>Product Name</th>
                  <th>Retail MRP</th>
                  <th>Member DP Price</th>
                  <th>You Save</th>
                  <th>PV Points</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Atomy Toothpaste (200g x 5)</strong></td>
                  <td className="strike">₹ 1,795.00</td>
                  <td className="dp-col">₹ 1,522.50</td>
                  <td className="save-col"><span className="save-pill">₹ 272.50 (15%)</span></td>
                  <td className="pv-col">4,300 PV</td>
                </tr>
                <tr>
                  <td><strong>Atomy Absolute Skincare 6 Set</strong></td>
                  <td className="strike">₹ 20,000.00</td>
                  <td className="dp-col">₹ 17,228.00</td>
                  <td className="save-col"><span className="save-pill">₹ 2,772.00 (14%)</span></td>
                  <td className="pv-col">128,000 PV</td>
                </tr>
                <tr>
                  <td><strong>Atomy Hair & Body Herbal Shampoo</strong></td>
                  <td className="strike">₹ 1,050.00</td>
                  <td className="dp-col">₹ 892.50</td>
                  <td className="save-col"><span className="save-pill">₹ 157.50 (15%)</span></td>
                  <td className="pv-col">6,000 PV</td>
                </tr>
                <tr>
                  <td><strong>Atomy HemoHIM (1 Set)</strong></td>
                  <td className="strike">₹ 13,000.00</td>
                  <td className="dp-col">₹ 9,450.00</td>
                  <td className="save-col"><span className="save-pill">₹ 3,550.00 (27%)</span></td>
                  <td className="pv-col">80,000 PV</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* FAQ Section */}
        <div className="membership-faq-section">
          <h2 className="section-title-center">Frequently Asked Questions</h2>
          <div className="faq-list">
            {faqs.map((faq, idx) => {
              const isOpen = activeFaq === idx;
              return (
                <div
                  key={idx}
                  className={`faq-item ${isOpen ? 'open' : ''}`}
                  onClick={() => setActiveFaq(isOpen ? null : idx)}
                >
                  <div className="faq-question">
                    <span>{faq.q}</span>
                    <span className="faq-toggle-icon">{isOpen ? '−' : '+'}</span>
                  </div>
                  {isOpen && <p className="faq-answer">{faq.a}</p>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
