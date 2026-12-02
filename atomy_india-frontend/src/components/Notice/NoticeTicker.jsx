import React, { useState, useEffect, useCallback } from 'react';
import { ChevronRight } from 'lucide-react';
import { NOTICE_ITEMS } from '../../data/mockData';
import { fetchPublishedNotices, getNoticesStreamUrl } from '../../services/api';
import './NoticeTicker.css';

export default function NoticeTicker() {
  const [tickerItems, setTickerItems] = useState(NOTICE_ITEMS);
  const [currentNoticeIndex, setCurrentNoticeIndex] = useState(0);

  const loadTicker = useCallback(async () => {
    const published = await fetchPublishedNotices();
    const sorted = [...published].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (a.showInTicker !== b.showInTicker) return a.showInTicker ? -1 : 1;
      return 0;
    });
    const activeTicker = sorted.map(
      (n) => `[${n.category === 'WARNING' ? 'Warning' : 'Notice'}] ${n.title}`
    );
    if (activeTicker.length > 0) {
      setTickerItems(activeTicker);
      setCurrentNoticeIndex((prev) => (prev >= activeTicker.length ? 0 : prev));
    } else {
      setTickerItems(NOTICE_ITEMS);
      setCurrentNoticeIndex(0);
    }
  }, []);

  useEffect(() => {
    loadTicker();

    let eventSource = null;
    try {
      eventSource = new EventSource(getNoticesStreamUrl());
      eventSource.addEventListener('notices-updated', () => {
        loadTicker();
      });
    } catch {
      // Fallback polling covers environments without EventSource
    }

    const onFocus = () => loadTicker();
    window.addEventListener('focus', onFocus);
    const poll = setInterval(loadTicker, 20000);

    return () => {
      clearInterval(poll);
      window.removeEventListener('focus', onFocus);
      if (eventSource) eventSource.close();
    };
  }, [loadTicker]);

  useEffect(() => {
    if (tickerItems.length <= 1) return undefined;
    const timer = setInterval(() => {
      setCurrentNoticeIndex((prev) => (prev + 1) % tickerItems.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [tickerItems.length]);

  const noticeText = tickerItems[currentNoticeIndex % Math.max(1, tickerItems.length)] || NOTICE_ITEMS[0];

  return (
    <div className="notice-ticker-section">
      <div className="container notice-container">
        <a
          href="#notice-board"
          className="notice-link"
          onClick={(e) => {
            e.preventDefault();
            window.dispatchEvent(new CustomEvent('atomy:open-notice'));
          }}
        >
          <span className="notice-title">{noticeText}</span>
          <span className="notice-arrow-btn">
            <ChevronRight size={18} />
          </span>
        </a>
      </div>
    </div>
  );
}
