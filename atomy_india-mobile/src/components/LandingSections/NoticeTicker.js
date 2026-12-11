import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  AppState,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';
import { NOTICE_ITEMS } from '../../data/mockData';
import { fetchPublishedNoticesApi } from '../../services/api';

export default function NoticeTicker({ onNoticePress }) {
  const [tickerItems, setTickerItems] = useState(NOTICE_ITEMS || []);
  const [currentIndex, setCurrentIndex] = useState(0);

  const loadTicker = useCallback(async () => {
    const published = await fetchPublishedNoticesApi();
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
      setCurrentIndex((prev) => (prev >= activeTicker.length ? 0 : prev));
    } else if (NOTICE_ITEMS && NOTICE_ITEMS.length > 0) {
      setTickerItems(NOTICE_ITEMS);
      setCurrentIndex(0);
    }
  }, []);

  useEffect(() => {
    loadTicker();
    const poll = setInterval(loadTicker, 20000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') loadTicker();
    });
    return () => {
      clearInterval(poll);
      sub?.remove?.();
    };
  }, [loadTicker]);

  useEffect(() => {
    if (!tickerItems || tickerItems.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % tickerItems.length);
    }, 4500);

    return () => clearInterval(interval);
  }, [tickerItems]);

  const currentNotice = (tickerItems && tickerItems[currentIndex % Math.max(1, tickerItems.length)]) || 'Welcome to Atomy India';

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.tickerCard}
        activeOpacity={0.8}
        onPress={() => onNoticePress && onNoticePress(currentNotice)}
      >
        <View style={styles.badge}>
          <Text style={styles.badgeText}>NOTICE</Text>
        </View>

        <Text style={styles.noticeText} numberOfLines={1}>
          {currentNotice}
        </Text>

        <Ionicons name="chevron-forward" size={16} color={COLORS.primary} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1.5,
    borderTopColor: '#64748B',
    borderBottomWidth: 1.5,
    borderBottomColor: '#64748B',
  },
  tickerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 9,
    gap: 8,
  },
  badge: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 4,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  noticeText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
});
