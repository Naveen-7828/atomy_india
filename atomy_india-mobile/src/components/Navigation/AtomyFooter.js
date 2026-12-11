import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Linking,
  Platform,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const ficLogo = require('../../../assets/logo.png');

export default function AtomyFooter() {
  const handleOpenPhone = () => {
    Linking.openURL('tel:+916369406416').catch(() => {});
  };

  const handleOpenSocial = (platform) => {
    const urls = {
      facebook: 'https://www.facebook.com/people/Forge-India-Connect/61583095918027/',
      instagram: 'https://www.instagram.com/forgeindia_connect',
      linkedin: 'https://www.linkedin.com/company/forge-india-connect-pvt-ltd/home/',
    };
    if (urls[platform]) {
      Linking.openURL(urls[platform]).catch(() => {});
    }
  };

  return (
    <View style={styles.footerWrapper}>
      {/* MAIN CORPORATE & HEAD OFFICE FOOTER */}
      <View style={styles.mainContainer}>
        {/* Head Office & Social Row */}
        <View style={styles.supportBlock}>
          <View style={styles.supportHeaderRow}>
            <Text style={styles.csPhone}>Bangalore Head Office</Text>

            <View style={styles.socialIconsRow}>
              <TouchableOpacity
                style={[styles.socialCircle, { backgroundColor: '#1877F2' }]}
                onPress={() => handleOpenSocial('facebook')}
                activeOpacity={0.8}
                accessibilityLabel="Facebook"
              >
                <Ionicons name="logo-facebook" size={15} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.socialCircle, { backgroundColor: '#0A66C2' }]}
                onPress={() => handleOpenSocial('linkedin')}
                activeOpacity={0.8}
                accessibilityLabel="LinkedIn"
              >
                <Ionicons name="logo-linkedin" size={15} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.socialCircle, { backgroundColor: '#E4405F' }]}
                onPress={() => handleOpenSocial('instagram')}
                activeOpacity={0.8}
                accessibilityLabel="Instagram"
              >
                <Ionicons name="logo-instagram" size={15} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.supportDetailsBox}>
            <Text style={styles.supportDetailText}>
              Excel Coworks, Marilingappa Layout, Nagarbhavi, Papareddypalya, Bangalore.
            </Text>
            <Text style={styles.supportClosedText}>
              Monday – Saturday, 09:30 AM – 06:30 PM IST
            </Text>
          </View>
        </View>

        {/* Corporate & CEO Block */}
        <View style={styles.corporateBlock}>
          <Text style={styles.grievanceText}>
            For Queries and Assistance, please contact Mr. Sandeep{'\n'}
            Email ID - info@forgeindiaconnect.com{'\n'}
            Telephone No.: +91 63694 06416
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 }}>
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                backgroundColor: '#08267E',
                padding: 4,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Image
                source={ficLogo}
                style={{ width: '100%', height: '100%', resizeMode: 'contain', borderRadius: 16 }}
              />
            </View>
            <Text style={[styles.companyName, { marginTop: 0 }]}>Forge India Connect Pvt. Ltd.</Text>
          </View>
          <Text style={styles.addressText}>
            Head Office (Bangalore) : Excel Coworks, Marilingappa Layout, Nagarbhavi, Papareddypalya, Bangalore.
          </Text>
          <Text style={styles.addressText}>CEO : Mr. Sandeep</Text>
          <Text style={styles.copyrightText}>
            © 2023-2026 FORGE INDIA CONNECT PVT. LTD. ALL RIGHTS RESERVED
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footerWrapper: {
    backgroundColor: '#E5E7EB',
    borderTopWidth: 1,
    borderTopColor: '#CBD5E1',
    marginTop: 24,
  },
  /* 1. Agreements Header Bar */
  agreementsBar: {
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
  },
  agreementsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 4,
  },
  agreementLinkText: {
    fontSize: 12,
    color: '#374151',
    lineHeight: 18,
    fontWeight: '400',
  },
  agreementDivider: {
    fontSize: 11,
    color: '#9CA3AF',
    marginHorizontal: 3,
  },

  /* 2. Main Content Container */
  mainContainer: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 28,
    gap: 20,
  },

  /* Support Block */
  supportBlock: {
    gap: 12,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  supportHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  csPhoneRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
  },
  csTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1F2937',
  },
  csPhone: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
  },
  socialIconsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  socialCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  supportDetailsBox: {
    gap: 3,
  },
  supportDetailText: {
    fontSize: 12,
    color: '#4B5563',
    lineHeight: 17,
  },
  supportClosedText: {
    fontSize: 11.5,
    color: '#6B7280',
    lineHeight: 16,
  },
  supportEmailText: {
    fontSize: 12,
    color: '#4B5563',
    marginTop: 2,
  },
  boldUnderlineText: {
    color: '#1F2937',
    fontWeight: '500',
  },
  inquiryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
    paddingVertical: 6,
    paddingHorizontal: 14,
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  inquiryBtnText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#374151',
  },

  /* Corporate Block */
  corporateBlock: {
    gap: 10,
  },
  grievanceText: {
    fontSize: 11.5,
    color: '#4B5563',
    lineHeight: 18,
  },
  companyName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
    marginTop: 2,
  },
  addressText: {
    fontSize: 11,
    color: '#4B5563',
    lineHeight: 17,
  },
  copyrightText: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 6,
  },
});
