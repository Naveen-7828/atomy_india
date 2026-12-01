import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AtomyFooter from '../Navigation/AtomyFooter';

export default function SeminarsPage({
  currentUser,
  isMember,
  onNavigateHome,
  onNavigateBack,
}) {
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      {/* 1. Header Title & Breadcrumb matching website */}
      <View style={styles.headerRow}>
        <Text style={styles.pageTitle}>Seminars</Text>
        <View style={styles.breadcrumbBar}>
          <TouchableOpacity onPress={onNavigateHome} activeOpacity={0.7}>
            <Text style={styles.breadLink}>Home</Text>
          </TouchableOpacity>
          <Ionicons name="chevron-forward" size={13} color="#94A3B8" />
          <Text style={styles.breadActive}>Seminars</Text>
        </View>
      </View>

      {/* 2. Empty Content Container matching website */}
      <View style={styles.emptyCard}>
        <Ionicons name="calendar-outline" size={44} color="#94A3B8" style={{ marginBottom: 12 }} />
        <Text style={styles.emptyText}>No seminars currently scheduled.</Text>
      </View>

      {/* 3. Footer */}
      <AtomyFooter onNavigateHome={onNavigateHome} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  contentContainer: {
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  headerRow: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 18,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pageTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
  },
  breadcrumbBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  breadLink: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  breadActive: {
    fontSize: 13,
    fontWeight: '700',
    color: '#08267E',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginHorizontal: 16,
    marginVertical: 40,
    paddingVertical: 70,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 15,
    color: '#64748B',
    textAlign: 'center',
    fontWeight: '500',
  },
});
