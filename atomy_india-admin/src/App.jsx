import React, { useState, useEffect } from 'react';
import AdminDashboard from './components/Admin/AdminDashboard';
import AdminLoginPage from './components/Admin/AdminLoginPage';
import DistributorDashboard from './components/Distributor/DistributorDashboard';
import ReferralJoinPage from './components/Distributor/ReferralJoinPage';
import SubstituteJoinPage from './components/Distributor/SubstituteJoinPage';
import './App.css';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    try {
      const savedRaw = localStorage.getItem('atomy_admin_session') || sessionStorage.getItem('atomy_admin_session');
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        const MAX_SESSION_AGE = 24 * 60 * 60 * 1000; // 24 hours
        if (parsed?.authenticated && parsed?.adminUser && parsed?.loginTimestamp) {
          if (Date.now() - parsed.loginTimestamp < MAX_SESSION_AGE) {
            return true;
          }
        }
      }
      return false;
    } catch {
      return false;
    }
  });

  const [currentAdmin, setCurrentAdmin] = useState(() => {
    try {
      const savedRaw = localStorage.getItem('atomy_admin_session') || sessionStorage.getItem('atomy_admin_session');
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        const MAX_SESSION_AGE = 24 * 60 * 60 * 1000;
        if (parsed?.authenticated && parsed?.adminUser && parsed?.loginTimestamp) {
          if (Date.now() - parsed.loginTimestamp < MAX_SESSION_AGE) {
            return parsed.adminUser;
          }
        }
      }
      return null;
    } catch {
      return null;
    }
  });

  const handleLoginSuccess = (adminUserData) => {
    setCurrentAdmin(adminUserData);
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem('atomy_admin_session');
      sessionStorage.removeItem('atomy_admin_session');
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith('atomy_dist_notice_dismissed_')) {
          localStorage.removeItem(k);
        }
      });
    } catch (e) {
      console.error('Failed to clear admin session', e);
    }
    setIsAuthenticated(false);
    setCurrentAdmin(null);
  };

  const handleBackToStore = () => {
    const storeUrl = import.meta.env.VITE_STORE_URL || 'https://atomy-india-eta.vercel.app';
    window.location.href = storeUrl;
  };

  const referralJoinParams = (() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('referJoin') === '1' && sp.get('sponsorId')) {
        return {
          sponsorId: sp.get('sponsorId'),
          sponsorName: sp.get('sponsorName') || sp.get('sponsorId'),
          position: (sp.get('position') || 'LEFT').toUpperCase(),
        };
      }
    } catch {}
    return null;
  })();

  if (referralJoinParams) {
    return (
      <div className="admin-app-root">
        <ReferralJoinPage
          sponsorId={referralJoinParams.sponsorId}
          sponsorName={referralJoinParams.sponsorName}
          position={referralJoinParams.position}
        />
      </div>
    );
  }

  const substituteJoinParams = (() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('subInvite') === '1' && sp.get('hubId')) {
        return {
          hubId: sp.get('hubId'),
          hubName: sp.get('hubName') || sp.get('hubId'),
          pin: sp.get('pin') || '',
          hubAddress: sp.get('hubAddress') || '',
        };
      }
    } catch {}
    return null;
  })();

  if (substituteJoinParams) {
    return (
      <div className="admin-app-root">
        <SubstituteJoinPage
          hubId={substituteJoinParams.hubId}
          hubName={substituteJoinParams.hubName}
          pin={substituteJoinParams.pin}
          hubAddress={substituteJoinParams.hubAddress}
        />
      </div>
    );
  }

  return (
    <div className="admin-app-root">
      {!isAuthenticated ? (
        <AdminLoginPage 
          onLoginSuccess={handleLoginSuccess}
          onBackToStore={handleBackToStore}
        />
      ) : currentAdmin?.role === 'DISTRIBUTOR_ADMIN' ? (
        <DistributorDashboard
          distributorUser={currentAdmin}
          onLogout={handleLogout}
          onBackToStore={handleBackToStore}
        />
      ) : currentAdmin?.role === 'SUPER_ADMIN' ? (
        <AdminDashboard 
          adminProfileProp={currentAdmin}
          onLogout={handleLogout}
          onBackToStore={handleBackToStore}
        />
      ) : (
        <AdminLoginPage 
          onLoginSuccess={handleLoginSuccess}
          onBackToStore={handleBackToStore}
        />
      )}
    </div>
  );
}
