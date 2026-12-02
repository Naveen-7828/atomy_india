import React, { useState, useEffect } from 'react';

/**
 * Mobile-only interactive pagination dots matching the mobile app's horizontal slider indicators.
 */
export default function MobileSliderDots({ sliderRef, count = 0, itemStep = 174 }) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const el = sliderRef?.current;
    if (!el || count <= 1) return;

    const handleScroll = () => {
      const idx = Math.max(0, Math.min(count - 1, Math.round(el.scrollLeft / itemStep)));
      setActiveIndex(idx);
    };

    el.addEventListener('scroll', handleScroll, { passive: true });
    return () => el.removeEventListener('scroll', handleScroll);
  }, [sliderRef, count, itemStep]);

  if (count <= 1) return null;

  const scrollToIndex = (idx) => {
    const el = sliderRef?.current;
    setActiveIndex(idx);
    if (el) {
      el.scrollTo({ left: idx * itemStep, behavior: 'smooth' });
    }
  };

  return (
    <div className="mobile-slider-dots-row" aria-label="Slider pagination">
      {Array.from({ length: count }).map((_, idx) => (
        <button
          key={idx}
          type="button"
          className={`mobile-slider-dot ${idx === activeIndex ? 'active' : ''}`}
          onClick={() => scrollToIndex(idx)}
          aria-label={`Slide ${idx + 1}`}
        />
      ))}
    </div>
  );
}
