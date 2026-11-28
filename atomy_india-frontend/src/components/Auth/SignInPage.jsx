import React, { useState, useEffect } from 'react';
import { Check, X, User, Mail, Eye, EyeOff, KeyRound, ArrowLeft, RefreshCw, ShieldCheck } from 'lucide-react';
import { clearAdSuppressionForLogin } from '../../services/adPromotionService';
import { registerCustomer, loginCustomer, googleAuthCustomer, requestForgotPasswordOtp, resetCustomerPassword } from '../../services/api';
import { normalizeIndianMobile, isValidIndianMobile } from '../../utils/phoneUtils';
import brandLogo from '../../assets/logo.png';
import './SignInPage.css';

export default function SignInPage({
  initialMode = 'signin',
  onNavigateHome,
  onLoginSuccess
}) {
  const [isSignUp, setIsSignUp] = useState(initialMode === 'signup');
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [saveId, setSaveId] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Forgot Password state
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [forgotStep, setForgotStep] = useState(1); // 1: email, 2: OTP + new pass, 3: success
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [showForgotNewPassword, setShowForgotNewPassword] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [forgotSuccess, setForgotSuccess] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // Google OAuth Modal state
  const [isGoogleModalOpen, setIsGoogleModalOpen] = useState(false);
  const [customGoogleEmail, setCustomGoogleEmail] = useState('');
  const [isCustomGoogleInput, setIsCustomGoogleInput] = useState(false);

  useEffect(() => {
    setIsSignUp(initialMode === 'signup');
  }, [initialMode]);

  // Load saved ID if present
  useEffect(() => {
    const saved = localStorage.getItem('atomy_saved_id');
    if (saved && !isSignUp) {
      setUsername(saved);
      setSaveId(true);
    }
  }, [isSignUp]);

  const handlePhoneChange = (e) => {
    const cleanDigits = normalizeIndianMobile(e.target.value);
    setPhoneNumber(cleanDigits);
    if (errorMessage && isValidIndianMobile(cleanDigits)) {
      setErrorMessage('');
    }
  };

  // Countdown timer for OTP resend
  useEffect(() => {
    let timer = null;
    if (resendCooldown > 0) {
      timer = setInterval(() => {
        setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    if (!forgotEmail.trim()) {
      setForgotError('Please enter your registered email address.');
      return;
    }
    setForgotLoading(true);
    setForgotError('');
    setForgotSuccess('');
    try {
      const res = await requestForgotPasswordOtp(forgotEmail.trim());
      setForgotSuccess(res.message || 'Verification code sent to your email.');
      setForgotStep(2);
      setResendCooldown(60);
    } catch (err) {
      setForgotError(err.message || 'Failed to send verification code. Please check your email.');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    if (!forgotOtp.trim() || forgotOtp.trim().length !== 6) {
      setForgotError('Please enter the 6-digit verification code.');
      return;
    }
    if (!forgotNewPassword || forgotNewPassword.length < 6) {
      setForgotError('Password must be at least 6 characters long.');
      return;
    }
    if (forgotNewPassword !== forgotConfirmPassword) {
      setForgotError('Passwords do not match. Please re-enter.');
      return;
    }

    setForgotLoading(true);
    setForgotError('');
    try {
      const res = await resetCustomerPassword(forgotEmail.trim(), forgotOtp.trim(), forgotNewPassword);
      setForgotSuccess(res.message || 'Password reset successfully!');
      setForgotStep(3);
    } catch (err) {
      setForgotError(err.message || 'Invalid or expired verification code.');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (isSignUp) {
      if (!fullName.trim() || !email.trim() || !phoneNumber.trim() || !password) {
        setErrorMessage('Please fill in all required fields.');
        return;
      }
      if (!isValidIndianMobile(phoneNumber)) {
        if (phoneNumber.trim().length > 0 && !/^[6-9]/.test(phoneNumber.trim())) {
          setErrorMessage('Indian mobile number must start with 6, 7, 8, or 9.');
        } else {
          setErrorMessage('Please enter a valid 10-digit mobile number (+91 India).');
        }
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Passwords do not match. Please re-enter.');
        return;
      }
    } else {
      if (!username.trim() || !password) {
        setErrorMessage('Please enter your email or phone number and password.');
        return;
      }
    }

    setSubmitted(true);

    try {
      if (isSignUp) {
        const fullPhone = `+91${phoneNumber.trim()}`;
        const regRes = await registerCustomer({
          fullName: fullName.trim(),
          email: email.trim(),
          username: phoneNumber.trim(),
          phone: fullPhone,
          password: password,
          source: 'EMAIL_SIGNUP'
        });

        if (!regRes || !regRes.customer) {
          throw new Error(regRes?.message || 'Registration failed. Please try again.');
        }

        if (saveId) {
          localStorage.setItem('atomy_saved_id', email.trim());
        } else {
          localStorage.removeItem('atomy_saved_id');
        }

        clearAdSuppressionForLogin();

        const signupTime = regRes.customer.createdAt || new Date().toISOString();
        const userData = {
          id: regRes.customer.id,
          customerId: regRes.customer.customerId,
          name: regRes.customer.fullName || regRes.customer.name || fullName.trim(),
          email: regRes.customer.email || email.trim(),
          username: regRes.customer.username || phoneNumber.trim(),
          phone: regRes.customer.phone || fullPhone,
          address: regRes.customer.address || '',
          city: regRes.customer.city || '',
          state: regRes.customer.state || '',
          pincode: regRes.customer.pincode || '',
          gender: regRes.customer.gender || '',
          dob: regRes.customer.dob || '',
          isMember: Boolean(regRes.customer.isMember),
          role: 'customer',
          createdAt: signupTime
        };

        try {
          const userKey = (userData.email || userData.username || 'customer').toLowerCase().trim();
          localStorage.setItem(`atomy_user_signup_time_${userKey}`, signupTime);
        } catch {}

        setSubmitted(false);
        onLoginSuccess && onLoginSuccess(userData, true);
      } else {
        const loginRes = await loginCustomer({
          usernameOrEmail: username.trim(),
          password: password
        });

        if (!loginRes || !loginRes.customer) {
          throw new Error(loginRes?.message || 'Invalid username or password.');
        }

        if (saveId) {
          localStorage.setItem('atomy_saved_id', username.trim());
        } else {
          localStorage.removeItem('atomy_saved_id');
        }

        clearAdSuppressionForLogin();

        const userData = {
          id: loginRes.customer.id,
          customerId: loginRes.customer.customerId,
          name: loginRes.customer.fullName || loginRes.customer.name || username.trim(),
          email: loginRes.customer.email,
          username: loginRes.customer.username || username.trim(),
          phone: loginRes.customer.phone || '',
          gender: loginRes.customer.gender || '',
          dob: loginRes.customer.dob || '',
          address: loginRes.customer.address || '',
          city: loginRes.customer.city || '',
          state: loginRes.customer.state || '',
          pincode: loginRes.customer.pincode || '',
          isMember: Boolean(loginRes.customer.isMember),
          membership: loginRes.membership || loginRes.customer.membership || null,
          role: 'customer'
        };

        setSubmitted(false);
        onLoginSuccess && onLoginSuccess(userData, false);
      }
    } catch (err) {
      setSubmitted(false);
      const rawMsg = err.message || '';
      if (rawMsg.toLowerCase().includes('failed to fetch') || rawMsg.toLowerCase().includes('networkerror')) {
        setErrorMessage('Backend server is unreachable (Render service suspended or sleeping). Please resume the service in Render Dashboard or try again.');
      } else {
        setErrorMessage(rawMsg || 'Authentication failed. Please verify your credentials and try again.');
      }
    }
  };

  const handleGoogleAccountSelect = async (googleUser) => {
    setIsGoogleModalOpen(false);
    clearAdSuppressionForLogin();
    localStorage.setItem('atomy_saved_id', googleUser.name);

    try {
      const gRes = await googleAuthCustomer({
        email: googleUser.email,
        name: googleUser.name
      });

      if (!gRes || !gRes.customer) {
        throw new Error('Google authentication failed');
      }

      const userData = {
        id: gRes.customer.id,
        customerId: gRes.customer.customerId,
        name: gRes.customer.fullName || googleUser.name,
        email: gRes.customer.email || googleUser.email,
        username: gRes.customer.username || googleUser.email.split('@')[0],
        phone: gRes.customer.phone || '',
        gender: gRes.customer.gender || '',
        dob: gRes.customer.dob || '',
        address: gRes.customer.address || '',
        city: gRes.customer.city || '',
        state: gRes.customer.state || '',
        pincode: gRes.customer.pincode || '',
        isMember: Boolean(gRes.customer.isMember),
        membership: gRes.membership || gRes.customer.membership || null,
        role: 'customer'
      };

      onLoginSuccess && onLoginSuccess(userData, false);
    } catch (err) {
      setErrorMessage('Google sign-in error: ' + err.message);
    }
  };

  const handleCustomGoogleSubmit = (e) => {
    e.preventDefault();
    if (!customGoogleEmail.trim()) return;
    const derivedName = customGoogleEmail.split('@')[0].replace(/[._-]/g, ' ');
    const formattedName = derivedName.charAt(0).toUpperCase() + derivedName.slice(1);
    handleGoogleAccountSelect({
      name: formattedName,
      email: customGoogleEmail.trim()
    });
  };

  const isFormValid = isSignUp
    ? Boolean(
        fullName.trim() &&
        email.trim() &&
        isValidIndianMobile(phoneNumber) &&
        password &&
        confirmPassword &&
        password === confirmPassword
      )
    : Boolean(username.trim() && password);

  return (
    <div className="atomy-signin-wrapper">
      <div className="signin-inner-container">
        {/* Atomy Blue Brand Logo */}
        <div className="signin-logo-wrap">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigateHome && onNavigateHome();
            }}
            aria-label="Atomy Home"
            title="Return to Shopping Mall"
          >
            <img
              src={brandLogo}
              alt="Forge India Connect"
              className="signin-atomy-logo"
              style={{
                width: '100px',
                height: '100px',
                borderRadius: '50%',
                objectFit: 'cover',
                display: 'block',
                margin: '0 auto',
                boxShadow: '0 4px 16px rgba(0,0,0,0.18)'
              }}
            />
          </a>
        </div>

        {/* White Card Container */}
        <div className="signin-card">
          {/* Card Header Title - overrides cleanly based on state */}
          {!isForgotPassword ? (
            <div className="auth-card-header">
              <h2 className="signin-title">{isSignUp ? 'Sign Up' : 'Sign In'}</h2>
              <p className="signin-subtitle">
                {isSignUp
                  ? 'Create a customer account to shop Atomy products'
                  : 'Welcome back! Enter your email and password to sign in'}
              </p>
            </div>
          ) : (
            <div className="auth-card-header">
              <button
                type="button"
                onClick={() => {
                  setIsForgotPassword(false);
                  setForgotError('');
                  setForgotSuccess('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#08267e',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '13px',
                  fontWeight: '600',
                  padding: 0,
                  marginBottom: '10px'
                }}
              >
                <ArrowLeft size={16} /> Back to Sign In
              </button>
              <h2 className="signin-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <KeyRound size={24} color="#08267e" />
                {forgotStep === 3 ? 'Password Updated!' : 'Reset Password'}
              </h2>
              <p className="signin-subtitle">
                {forgotStep === 1
                  ? 'Enter your registered email address to receive a 6-digit verification code.'
                  : forgotStep === 2
                  ? `Enter the 6-digit code sent to ${forgotEmail} and your new password.`
                  : 'Your account password has been updated. You can now sign in.'}
              </p>
            </div>
          )}
          <div className="signin-divider-line"></div>

          {/* Forgot Password Flow */}
          {isForgotPassword ? (
            <div className="signin-content-center" style={{ maxWidth: '440px', margin: '0 auto' }}>
              {forgotError && (
                <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '10px 14px', borderRadius: '4px', fontSize: '13px', marginBottom: '14px' }}>
                  {forgotError}
                </div>
              )}
              {forgotSuccess && forgotStep !== 3 && (
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#15803d', padding: '10px 14px', borderRadius: '4px', fontSize: '13px', marginBottom: '14px' }}>
                  {forgotSuccess}
                </div>
              )}

              {/* Step 1: Request OTP */}
              {forgotStep === 1 && (
                <form onSubmit={handleRequestOtp} className="signin-form">
                  <div className="form-input-group">
                    <input
                      type="email"
                      placeholder="Enter registered email address"
                      className="signin-input"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      required
                      autoFocus
                    />
                  </div>
                  <button
                    type="submit"
                    className={`signin-submit-btn ${forgotEmail.trim() ? 'active' : ''}`}
                    disabled={forgotLoading}
                  >
                    {forgotLoading ? 'Sending Verification Code...' : 'Send Verification Code'}
                  </button>
                </form>
              )}

              {/* Step 2: Verify OTP and Enter New Password */}
              {forgotStep === 2 && (
                <form onSubmit={handleResetPasswordSubmit} className="signin-form">
                  <div className="form-input-group">
                    <input
                      type="text"
                      maxLength={6}
                      placeholder="6-Digit Verification Code (OTP)"
                      className="signin-input"
                      value={forgotOtp}
                      onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, ''))}
                      style={{ letterSpacing: '6px', fontSize: '18px', fontWeight: 'bold', textAlign: 'center' }}
                      required
                      autoFocus
                    />
                  </div>

                  <div className="form-input-group password-input-group">
                    <input
                      type={showForgotNewPassword ? "text" : "password"}
                      placeholder="New Password (min 6 characters)"
                      className="signin-input password-input"
                      value={forgotNewPassword}
                      onChange={(e) => setForgotNewPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="password-toggle-btn"
                      onClick={() => setShowForgotNewPassword(!showForgotNewPassword)}
                      tabIndex={-1}
                    >
                      {showForgotNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>

                  <div className="form-input-group password-input-group">
                    <input
                      type={showForgotNewPassword ? "text" : "password"}
                      placeholder="Confirm New Password"
                      className="signin-input password-input"
                      value={forgotConfirmPassword}
                      onChange={(e) => setForgotConfirmPassword(e.target.value)}
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className={`signin-submit-btn ${forgotOtp.length === 6 && forgotNewPassword.length >= 6 ? 'active' : ''}`}
                    disabled={forgotLoading}
                  >
                    {forgotLoading ? 'Resetting Password...' : 'Reset Password'}
                  </button>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px', fontSize: '13px', color: '#64748b' }}>
                    <button
                      type="button"
                      onClick={() => setForgotStep(1)}
                      style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', padding: 0 }}
                    >
                      Change email
                    </button>
                    <button
                      type="button"
                      onClick={handleRequestOtp}
                      disabled={resendCooldown > 0 || forgotLoading}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: resendCooldown > 0 ? '#94a3b8' : '#08267e',
                        fontWeight: '600',
                        cursor: resendCooldown > 0 ? 'default' : 'pointer',
                        padding: 0
                      }}
                    >
                      {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend Code'}
                    </button>
                  </div>
                </form>
              )}

              {/* Step 3: Success State */}
              {forgotStep === 3 && (
                <div style={{ textAlign: 'center', padding: '20px 0' }}>
                  <div style={{ width: '64px', height: '64px', background: '#dcfce7', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                    <ShieldCheck size={36} color="#16a34a" />
                  </div>
                  <h3 style={{ color: '#0f172a', margin: '0 0 8px', fontSize: '18px' }}>Password Reset Successful!</h3>
                  <p style={{ color: '#64748b', fontSize: '14px', lineHeight: 1.6, margin: '0 0 24px' }}>
                    Your password has been securely updated. A confirmation email has been dispatched via Brevo.
                  </p>
                  <button
                    type="button"
                    className="signin-submit-btn active"
                    onClick={() => {
                      setIsForgotPassword(false);
                      setIsSignUp(false);
                      setUsername(forgotEmail);
                      setPassword('');
                      setErrorMessage('');
                    }}
                  >
                    Sign In with New Password
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="signin-content-center">
            {errorMessage && (
              <div className="auth-error-banner" style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '10px 14px', borderRadius: '4px', fontSize: '13px', marginBottom: '14px' }}>
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleSubmit} className="signin-form">
              {isSignUp && (
                <div className="form-input-group">
                  <input
                    type="text"
                    placeholder="Full Name"
                    className="signin-input"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>
              )}

              {isSignUp && (
                <div className="form-input-group">
                  <input
                    type="email"
                    placeholder="Email Address"
                    className="signin-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              )}

              {isSignUp && (
                <div className="form-input-group phone-input-group">
                  <div className="phone-prefix-badge">
                    <span className="phone-flag">🇮🇳</span>
                    <span className="phone-code">+91</span>
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    placeholder="10-digit Mobile Number"
                    className="signin-input signin-phone-input"
                    value={phoneNumber}
                    onChange={handlePhoneChange}
                    maxLength={15}
                    required
                  />
                </div>
              )}

              {!isSignUp && (
                <div className="form-input-group">
                  <input
                    type="text"
                    placeholder="Email Address or Phone Number"
                    className="signin-input"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="username"
                    required
                  />
                </div>
              )}

              <div className="form-input-group password-input-group">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Password"
                  className="signin-input password-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  title={showPassword ? "Hide password" : "Show password"}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              {isSignUp && (
                <div className="form-input-group password-input-group">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Confirm Password"
                    className="signin-input password-input"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                    title={showConfirmPassword ? "Hide password" : "Show password"}
                    tabIndex={-1}
                  >
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              )}

              {isSignUp && confirmPassword && password && confirmPassword !== password && (
                <div style={{ color: '#ef4444', fontSize: '12.5px', marginTop: '-6px', marginBottom: '8px', paddingLeft: '4px', fontWeight: '500' }}>
                  Passwords do not match
                </div>
              )}

              <button
                type="submit"
                className={`signin-submit-btn ${isFormValid ? 'active' : ''}`}
                disabled={submitted}
              >
                {submitted
                  ? (isSignUp ? 'Creating Account...' : 'Signing in...')
                  : (isSignUp ? 'Sign Up (Create Account)' : 'Sign In')}
              </button>

              {!isSignUp && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px' }}>
                  <div
                    className="save-id-container"
                    style={{ margin: 0 }}
                    onClick={() => setSaveId(!saveId)}
                  >
                    <div className={`custom-round-checkbox ${saveId ? 'checked' : ''}`}>
                      {saveId && <Check size={12} strokeWidth={3} />}
                    </div>
                    <span className="save-id-label">Remember Email</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsForgotPassword(true);
                      setForgotEmail(username.includes('@') ? username.trim() : '');
                      setForgotStep(1);
                      setForgotError('');
                      setForgotSuccess('');
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#08267e',
                      fontSize: '13px',
                      fontWeight: '600',
                      cursor: 'pointer',
                      padding: 0
                    }}
                  >
                    Forgot Password?
                  </button>
                </div>
              )}
            </form>

            {/* Customer Switch Prompt - Overrides and toggles between Sign In and Sign Up */}
            <div className="customer-mode-prompt" style={{ textAlign: 'center', marginTop: '20px', fontSize: '13.5px', color: '#64748b' }}>
              {!isSignUp ? (
                <>
                  New customer?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setIsSignUp(true);
                      setErrorMessage('');
                    }}
                    style={{ background: 'none', border: 'none', color: '#08267e', fontWeight: '700', cursor: 'pointer', textDecoration: 'underline', padding: 0 }}
                  >
                    Sign Up here
                  </button>
                </>
              ) : (
                <>
                  Already registered?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setIsSignUp(false);
                      setErrorMessage('');
                    }}
                    style={{ background: 'none', border: 'none', color: '#08267e', fontWeight: '700', cursor: 'pointer', textDecoration: 'underline', padding: 0 }}
                  >
                    Sign In here
                  </button>
                </>
              )}
            </div>

            {/* Prominent Google Sign In Button - Placed DOWN below form as requested */}
            <div className="auth-separator-row" style={{ margin: '22px 0 16px' }}>
              <span className="auth-separator-line"></span>
              <span className="auth-separator-text">or continue with</span>
              <span className="auth-separator-line"></span>
            </div>

            <button
              type="button"
              className="google-signin-prominent-btn"
              onClick={() => setIsGoogleModalOpen(true)}
              aria-label={isSignUp ? "Sign up with Google" : "Continue with Google"}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.98 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                />
              </svg>
              <span>{isSignUp ? 'Sign up with Google' : 'Continue with Google'}</span>
            </button>

            {/* Bottom Customer Support Links */}
            {!isSignUp && (
              <div className="signin-footer-links" style={{ marginTop: '20px' }}>
                <a href="#find-id" className="sub-link">Find ID</a>
                <span className="link-divider">|</span>
                <button
                  type="button"
                  onClick={() => {
                    setIsForgotPassword(true);
                    setForgotEmail(username.includes('@') ? username.trim() : '');
                    setForgotStep(1);
                    setForgotError('');
                    setForgotSuccess('');
                  }}
                  className="sub-link"
                  style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', color: 'inherit', cursor: 'pointer' }}
                >
                  Forgot Password
                </button>
                <span className="link-divider">|</span>
                <a href="#customer-help" className="sub-link">Customer Help</a>
              </div>
            )}
          </div>
          )}
        </div>

        {/* Back to Mall Return Link */}
        <div className="signin-bottom-return">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigateHome && onNavigateHome();
            }}
          >
            ← Return to Atomy Shopping Mall
          </a>
        </div>
      </div>

      {/* Google Sign In Account Chooser Modal */}
      {isGoogleModalOpen && (
        <div className="google-oauth-overlay" onClick={() => setIsGoogleModalOpen(false)}>
          <div className="google-oauth-card animate-zoom-in" onClick={(e) => e.stopPropagation()}>
            <div className="google-oauth-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <svg width="24" height="24" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z" />
                  <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.98 0 12s.45 3.82 1.25 5.42l4.03-3.15z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z" />
                </svg>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '600', color: '#1f2937' }}>
                  Sign in with Google
                </h3>
              </div>
              <button
                type="button"
                className="google-close-btn"
                onClick={() => setIsGoogleModalOpen(false)}
                aria-label="Close Google sign in"
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ margin: '14px 0 16px', fontSize: '13.5px', color: '#4b5563', lineHeight: 1.5 }}>
              Choose a Google account to continue to <strong>Atomy India Shopping Mall</strong>:
            </p>

            <div className="google-accounts-list">
              <button
                type="button"
                className="google-account-item"
                onClick={() => handleGoogleAccountSelect({ name: 'Alex Verma', email: 'alex.verma@gmail.com' })}
              >
                <div className="google-avatar-circle" style={{ background: '#08267e' }}>
                  A
                </div>
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontWeight: '600', color: '#111827', fontSize: '14px' }}>Alex Verma</div>
                  <div style={{ color: '#6b7280', fontSize: '12.5px' }}>alex.verma@gmail.com</div>
                </div>
              </button>

              <button
                type="button"
                className="google-account-item"
                onClick={() => handleGoogleAccountSelect({ name: 'Naveen Kumar', email: 'naveen.atomy@gmail.com' })}
              >
                <div className="google-avatar-circle" style={{ background: '#7c3aed' }}>
                  N
                </div>
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontWeight: '600', color: '#111827', fontSize: '14px' }}>Naveen Kumar</div>
                  <div style={{ color: '#6b7280', fontSize: '12.5px' }}>naveen.atomy@gmail.com</div>
                </div>
              </button>

              {!isCustomGoogleInput ? (
                <button
                  type="button"
                  className="google-account-item custom-choice"
                  onClick={() => setIsCustomGoogleInput(true)}
                >
                  <div className="google-avatar-circle" style={{ background: '#64748b' }}>
                    <User size={16} />
                  </div>
                  <div style={{ textAlign: 'left', fontWeight: '500', color: '#374151', fontSize: '13.5px' }}>
                    Use another Google account...
                  </div>
                </button>
              ) : (
                <form onSubmit={handleCustomGoogleSubmit} style={{ marginTop: '10px' }}>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="email"
                      placeholder="Enter your Gmail address"
                      value={customGoogleEmail}
                      onChange={(e) => setCustomGoogleEmail(e.target.value)}
                      className="signin-input"
                      style={{ height: '40px', fontSize: '13px' }}
                      autoFocus
                      required
                    />
                    <button
                      type="submit"
                      style={{
                        background: '#08267e',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '4px',
                        padding: '0 16px',
                        fontWeight: '600',
                        fontSize: '13px',
                        cursor: 'pointer'
                      }}
                    >
                      Continue
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div style={{ marginTop: '20px', paddingTop: '12px', borderTop: '1px solid #f3f4f6', fontSize: '12px', color: '#9ca3af', textAlign: 'center' }}>
              To continue, Google will share your name and email with Atomy India.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
