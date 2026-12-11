import React from 'react';
import brandLogo from '../../assets/logo.png';
import './Footer.css';

export default function Footer() {
  return (
    <footer className="footer-wrapper">
      {/* Main Corporate & Contact Footer */}
      <div className="footer-container footer-main-container">
        <div className="footer-columns-grid">
          {/* Left Column: Corporate Info */}
          <div className="footer-left-col">
            <div className="footer-contact-block">
              <div>For Queries and Assistance, please contact Mr. Sandeep</div>
              <div>
                Email ID -{' '}
                <a href="mailto:info@forgeindiaconnect.com" style={{ color: '#111827', fontWeight: 600, textDecoration: 'none' }}>
                  info@forgeindiaconnect.com
                </a>
              </div>
              <div>
                Telephone No.:{' '}
                <a href="tel:+916369406416" style={{ color: '#111827', fontWeight: 600, textDecoration: 'none' }}>
                  +91 63694 06416
                </a>
              </div>
            </div>

            <div
              className="footer-company-name"
              style={{ display: 'flex', alignItems: 'center', gap: '10px' }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '44px',
                  height: '44px',
                  borderRadius: '10px',
                  backgroundColor: '#08267e',
                  padding: '4px',
                  flexShrink: 0,
                  boxShadow: '0 2px 6px rgba(8, 38, 126, 0.22)',
                }}
              >
                <img
                  src={brandLogo}
                  alt="Forge India Connect"
                  style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: '50%' }}
                />
              </span>
              <span>Forge India Connect Pvt. Ltd.</span>
            </div>

            <div className="footer-address-block">
              <div>
                Head Office (Bangalore) : Excel Coworks, Marilingappa Layout, Nagarbhavi, Papareddypalya, Bangalore.
              </div>
              <div>CEO : Mr. Sandeep</div>
            </div>

            <div className="footer-copyright">
              © 2023-2026 FORGE INDIA CONNECT PVT. LTD. ALL RIGHTS RESERVED
            </div>
          </div>

          {/* Right Column: Head Office & Social Links */}
          <div className="footer-right-col">
            <div className="cs-top-row">
              <div className="cs-phone-cluster">
                <span className="cs-phone-number">Bangalore Head Office</span>
              </div>

              <div className="footer-social-row">
                <a
                  href="https://www.facebook.com/people/Forge-India-Connect/61583095918027/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="social-icon-btn fb"
                  aria-label="Forge India Connect on Facebook"
                  title="Facebook"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                  </svg>
                </a>
                <a
                  href="https://www.linkedin.com/company/forge-india-connect-pvt-ltd/home/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="social-icon-btn li"
                  aria-label="Forge India Connect on LinkedIn"
                  title="LinkedIn"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                  </svg>
                </a>
                <a
                  href="https://www.instagram.com/forgeindia_connect"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="social-icon-btn ig"
                  aria-label="Forge India Connect on Instagram"
                  title="Instagram"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                  </svg>
                </a>
              </div>
            </div>

            <div className="cs-details">
              <div>Excel Coworks, Marilingappa Layout, Nagarbhavi, Papareddypalya, Bangalore.</div>
              <div className="cs-holidays">Monday – Saturday, 09:30 AM – 06:30 PM IST</div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
