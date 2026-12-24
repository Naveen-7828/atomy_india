import React, { useEffect, useRef, useState } from 'react';
import './FloatingToolbar.css';

// Exact menu toggle icon matching user's Image (3 horizontal bars with top-right chevron arrow)
export function MenuToggleIcon({ isOpen = false, size = 24 }) {
  return (
    <svg
      width={size}
      height={Math.round(size * 0.85)}
      viewBox="0 0 22 18"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ display: 'block' }}
    >
      {/* Top Bar left section */}
      <line
        x1="2.5"
        y1="3.5"
        x2="10"
        y2="3.5"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      {/* Chevron arrow on top right */}
      {isOpen ? (
        <path
          d="M13.5 5.5L16.5 2.5L19.5 5.5"
          stroke="#08267e"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M13.5 2.5L16.5 5.5L19.5 2.5"
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {/* Middle full bar */}
      <line
        x1="2.5"
        y1="9.5"
        x2="19.5"
        y2="9.5"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      {/* Bottom full bar */}
      <line
        x1="2.5"
        y1="15.5"
        x2="19.5"
        y2="15.5"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function FloatingToolbar() {
  const [pointUp, setPointUp] = useState(false);
  const lastYRef = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || window.pageYOffset || 0;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

      if (y <= 120) {
        setPointUp(false);
      } else if (maxScroll > 0 && y >= maxScroll - 120) {
        setPointUp(true);
      } else if (Math.abs(y - lastYRef.current) > 8) {
        // Flip arrow to match scroll direction (scrolling down -> down arrow, scrolling up -> up arrow)
        setPointUp(y < lastYRef.current);
      }
      lastYRef.current = y;
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleClick = () => {
    if (pointUp) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    }
  };

  return (
    <aside
      className="floatingBx clean-divider-style fixed-corner-arrows"
      aria-label="Scroll Navigation"
    >
      <h3 className="ir">Scroll Navigation</h3>

      <div className="floating-item-row">
        <button
          type="button"
          onClick={handleClick}
          className="floating-btn"
          aria-label={pointUp ? 'Scroll to Top' : 'Scroll to Bottom'}
          title={pointUp ? 'Scroll to Top' : 'Scroll to Bottom'}
        >
          <svg
            className="arrow-icon"
            width="16"
            height="16"
            viewBox="0 0 14 14"
            fill="none"
            style={{
              transform: pointUp ? 'rotate(0deg)' : 'rotate(180deg)',
              transition: 'transform 0.2s ease',
            }}
          >
            <path
              d="M2.5 9L7 4.5L11.5 9"
              stroke="#222"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
    </aside>
  );
}
