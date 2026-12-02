import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { CountryCurrency } from '../data/countries';
import { useHardwareBack } from '../hooks/useHardwareBack';
import { storageService } from '../services/storageService';

export type IdentityDocType = 'aadhaar' | 'pan' | 'passport';

export interface TransferDetails {
  fromCountry: CountryCurrency;
  toCountry: CountryCurrency;
  amount: number;
  convertedAmount: number;
  exchangeRate: number;
  recipientName: string;
}

interface TransferVerificationScreenProps {
  transferDetails: TransferDetails;
  onBack: () => void;
  onTransferComplete: () => void;
}

export const TransferVerificationScreen: React.FC<TransferVerificationScreenProps> = ({
  transferDetails,
  onBack,
  onTransferComplete,
}) => {
  // Handle Android physical/system back button
  useHardwareBack(onBack);

  // Step 1: Identity Selection & Upload state
  const [selectedDoc, setSelectedDoc] = useState<IdentityDocType | null>(null);
  const [uploadedDocName, setUploadedDocName] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Step 2: Mobile Number & Automated Customer Lookup state
  const [mobileNumber, setMobileNumber] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [customerInfo, setCustomerInfo] = useState<{
    name: string;
    bankName: string;
    accountNumber: string;
    complianceStatus: 'Active & Compliant' | 'Frozen' | 'Closed';
    kycVerified: boolean;
  } | null>(null);

  // Step 3: Final Transfer Progress State
  const [isProcessingTransfer, setIsProcessingTransfer] = useState(false);

  // 1-Minute Session Expiry Timer State (60 Seconds)
  const [sessionTimer, setSessionTimer] = useState<number>(60);
  const [isSessionExpired, setIsSessionExpired] = useState<boolean>(false);

  // 1-Minute Countdown Effect
  useEffect(() => {
    let timerInterval: NodeJS.Timeout | null = null;

    if (!isSessionExpired && !isProcessingTransfer) {
      timerInterval = setInterval(() => {
        setSessionTimer((prev) => {
          if (prev <= 1) {
            if (timerInterval) clearInterval(timerInterval);
            setIsSessionExpired(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (timerInterval) clearInterval(timerInterval);
    };
  }, [isSessionExpired, isProcessingTransfer]);

  // Format Timer Display mm:ss
  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Document Upload Handler
  const handleUploadDocument = (docType: IdentityDocType) => {
    if (isSessionExpired) return;
    setSelectedDoc(docType);
    setIsUploading(true);

    setTimeout(() => {
      setIsUploading(false);
      const docLabels: Record<IdentityDocType, string> = {
        aadhaar: 'Aadhaar_Card_Front_Back.pdf',
        pan: 'PAN_Card_Verification.jpg',
        passport: 'Passport_Government_ID.pdf',
      };
      setUploadedDocName(docLabels[docType]);
      Alert.alert('Document Uploaded', 'Identity document verified successfully! ✅');
    }, 1200);
  };

  // Mobile Lookup Handler
  const handleMobileLookup = (phone: string) => {
    if (isSessionExpired) return;
    setMobileNumber(phone);
    if (phone.length >= 8) {
      setIsLookingUp(true);
      setTimeout(() => {
        setIsLookingUp(false);
        setCustomerInfo({
          name: transferDetails.recipientName || 'John Alexander Doe',
          bankName:
            transferDetails.toCountry.currencyCode === 'INR'
              ? 'HDFC Bank Ltd'
              : transferDetails.toCountry.currencyCode === 'USD'
              ? 'JPMorgan Chase Bank'
              : transferDetails.toCountry.currencyCode === 'EUR'
              ? 'Deutsche Bank AG'
              : 'Barclays International',
          accountNumber: `•••• ${1000 + (globalThis.crypto.getRandomValues(new Uint32Array(1))[0] % 9000)}`,
          complianceStatus: 'Active & Compliant',
          kycVerified: true,
        });
      }, 1000);
    } else {
      setCustomerInfo(null);
    }
  };

  // Final Payment Processing Handler
  const handleAuthorizePayment = () => {
    if (isSessionExpired) {
      setIsSessionExpired(true);
      return;
    }

    if (!uploadedDocName) {
      Alert.alert('Verification Required', 'Please select and upload an identity document first.');
      return;
    }

    if (!mobileNumber.trim() || !customerInfo) {
      Alert.alert('Customer Lookup Required', 'Please enter a valid mobile number to lookup recipient account.');
      return;
    }

    if (customerInfo.complianceStatus !== 'Active & Compliant') {
      Alert.alert(
        'Account Non-Compliant',
        `Cannot transfer. Recipient account status is ${customerInfo.complianceStatus}.`
      );
      return;
    }

    setIsProcessingTransfer(true);

    setTimeout(() => {
      setIsProcessingTransfer(false);

      // Add to local storage
      storageService.addTransaction({
        recipient: `${customerInfo.name} (${customerInfo.bankName})`,
        amount: transferDetails.amount,
        currency: transferDetails.fromCountry.currencyCode,
        type: 'sent',
      });

      Alert.alert(
        'Payment Authorized! 🚀',
        `Successfully sent ${transferDetails.fromCountry.symbol}${transferDetails.amount.toFixed(
          2
        )} to ${customerInfo.name}.\nRecipient will receive ${transferDetails.toCountry.symbol}${transferDetails.convertedAmount.toFixed(
          2
        )} in 60 Seconds.`
      );

      onTransferComplete();
    }, 1500);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0B0F19" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backIconButton}
          activeOpacity={0.6}
          hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
          onPress={onBack}
        >
          <Text style={styles.backArrowIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>KYC & Payment Summary</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* ================= 1-MINUTE SESSION EXPIRY BANNER ================= */}
        <View
          style={[
            styles.sessionBanner,
            sessionTimer <= 15 ? styles.sessionBannerDanger : styles.sessionBannerWarning,
          ]}
        >
          <View style={styles.sessionBannerHeader}>
            <Text style={styles.sessionBannerIcon}>⏱️</Text>
            <Text style={styles.sessionBannerTitle}>
              Session Expires In: <Text style={styles.sessionTimerText}>{formatTimer(sessionTimer)}</Text>
            </Text>
          </View>
          <Text style={styles.sessionBannerSubtext}>
            Please finish KYC verification and authorize payment within 1 minute or your session will expire.
          </Text>
        </View>

        {/* ================= STEP 1: IDENTITY DOCUMENT SELECTION ================= */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionTitleRow}>
            <View style={styles.stepBadge}>
              <Text style={styles.stepBadgeText}>1</Text>
            </View>
            <Text style={styles.sectionTitle}>Select & Upload Identity Document</Text>
          </View>

          <Text style={styles.sectionSubtitle}>
            Government regulations require identity verification for cross-border transfers.
          </Text>

          {/* Doc Options */}
          <View style={styles.docOptionGroup}>
            {/* Aadhaar Card */}
            <TouchableOpacity
              style={[
                styles.docOption,
                selectedDoc === 'aadhaar' && styles.docOptionSelected,
              ]}
              activeOpacity={0.8}
              disabled={isSessionExpired}
              onPress={() => handleUploadDocument('aadhaar')}
            >
              <Text style={styles.docOptionIcon}>🆔</Text>
              <View style={styles.docOptionInfo}>
                <Text style={styles.docOptionTitle}>Aadhaar Card</Text>
                <Text style={styles.docOptionSub}>National Identity Card</Text>
              </View>
              {selectedDoc === 'aadhaar' && <Text style={styles.checkIcon}>✓</Text>}
            </TouchableOpacity>

            {/* PAN Card */}
            <TouchableOpacity
              style={[
                styles.docOption,
                selectedDoc === 'pan' && styles.docOptionSelected,
              ]}
              activeOpacity={0.8}
              disabled={isSessionExpired}
              onPress={() => handleUploadDocument('pan')}
            >
              <Text style={styles.docOptionIcon}>💳</Text>
              <View style={styles.docOptionInfo}>
                <Text style={styles.docOptionTitle}>PAN Card</Text>
                <Text style={styles.docOptionSub}>Tax Identification Document</Text>
              </View>
              {selectedDoc === 'pan' && <Text style={styles.checkIcon}>✓</Text>}
            </TouchableOpacity>

            {/* Passport / Govt ID */}
            <TouchableOpacity
              style={[
                styles.docOption,
                selectedDoc === 'passport' && styles.docOptionSelected,
              ]}
              activeOpacity={0.8}
              disabled={isSessionExpired}
              onPress={() => handleUploadDocument('passport')}
            >
              <Text style={styles.docOptionIcon}>🛂</Text>
              <View style={styles.docOptionInfo}>
                <Text style={styles.docOptionTitle}>Government ID / Passport</Text>
                <Text style={styles.docOptionSub}>International Travel Passport</Text>
              </View>
              {selectedDoc === 'passport' && <Text style={styles.checkIcon}>✓</Text>}
            </TouchableOpacity>
          </View>

          {/* Upload Progress / Status */}
          {isUploading && (
            <View style={styles.uploadingBox}>
              <ActivityIndicator color="#06B6D4" size="small" />
              <Text style={styles.uploadingText}>Verifying Document with Regulatory Database...</Text>
            </View>
          )}

          {uploadedDocName && !isUploading && (
            <View style={styles.uploadedSuccessBox}>
              <Text style={styles.uploadedSuccessIcon}>✅</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.uploadedSuccessTitle}>Identity Verified</Text>
                <Text style={styles.uploadedSuccessSub}>{uploadedDocName}</Text>
              </View>
              <Text style={styles.verifiedBadge}>Verified</Text>
            </View>
          )}
        </View>

        {/* ================= STEP 2: MOBILE NUMBER & CUSTOMER LOOKUP ================= */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionTitleRow}>
            <View style={styles.stepBadge}>
              <Text style={styles.stepBadgeText}>2</Text>
            </View>
            <Text style={styles.sectionTitle}>Recipient Mobile Number & Account Verification</Text>
          </View>

          <Text style={styles.sectionSubtitle}>
            Enter mobile number to automatically lookup customer compliance & bank account.
          </Text>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Recipient Mobile Number</Text>
            <TextInput
              style={styles.input}
              placeholder="+1 (555) 019-2834 or +91 9876543210"
              placeholderTextColor="#64748B"
              keyboardType="phone-pad"
              value={mobileNumber}
              editable={!isSessionExpired}
              onChangeText={handleMobileLookup}
            />
          </View>

          {/* Looking up Spinner */}
          {isLookingUp && (
            <View style={styles.lookupSpinnerBox}>
              <ActivityIndicator color="#06B6D4" size="small" />
              <Text style={styles.lookupSpinnerText}>Performing Automated Banking Lookup...</Text>
            </View>
          )}

          {/* Customer Account Details Result */}
          {customerInfo && !isLookingUp && (
            <View style={styles.customerCard}>
              <View style={styles.customerHeader}>
                <View style={styles.customerAvatar}>
                  <Text style={styles.avatarText}>{customerInfo.name.charAt(0)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.customerNameText}>{customerInfo.name}</Text>
                  <Text style={styles.customerMobileText}>{mobileNumber}</Text>
                </View>
              </View>

              <View style={styles.complianceDivider} />

              <View style={styles.complianceRow}>
                <Text style={styles.complianceLabel}>Linked Bank Account:</Text>
                <Text style={styles.complianceValue}>
                  {customerInfo.bankName} ({customerInfo.accountNumber})
                </Text>
              </View>

              <View style={styles.complianceRow}>
                <Text style={styles.complianceLabel}>Account Compliance Status:</Text>
                <View style={styles.statusActiveBadge}>
                  <Text style={styles.statusActiveText}>
                    🟢 {customerInfo.complianceStatus} (Not Closed / Not Frozen)
                  </Text>
                </View>
              </View>

              <View style={styles.complianceRow}>
                <Text style={styles.complianceLabel}>KYC & Anti-Money Laundering (AML):</Text>
                <Text style={styles.amlPassText}>Passed ✓</Text>
              </View>
            </View>
          )}
        </View>

        {/* ================= STEP 3: PAYMENT SUMMARY & TIME TO SEND ================= */}
        <View style={styles.sectionCardAccent}>
          <View style={styles.sectionTitleRow}>
            <View style={styles.stepBadgeCyan}>
              <Text style={styles.stepBadgeTextDark}>3</Text>
            </View>
            <Text style={styles.sectionTitleLight}>Complete Payment Summary</Text>
          </View>

          {/* Summary Breakdown Table */}
          <View style={styles.summaryTable}>
            {/* Beneficiary Details */}
            <Text style={styles.tableHeaderGroup}>BENEFICIARY DETAILS</Text>

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Beneficiary Name:</Text>
              <Text style={styles.summaryValueBold}>
                {customerInfo ? customerInfo.name : transferDetails.recipientName || 'John Doe'}
              </Text>
            </View>

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Beneficiary Bank:</Text>
              <Text style={styles.summaryValue}>
                {customerInfo ? customerInfo.bankName : 'Global Partner Bank'}
              </Text>
            </View>

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Account Status:</Text>
              <Text style={{ color: '#10B981', fontWeight: '700', fontSize: 13 }}>
                Active / Verified ✅
              </Text>
            </View>

            {/* Payment & Currency Details */}
            <Text style={[styles.tableHeaderGroup, { marginTop: 14 }]}>PAYMENT DETAILS</Text>

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>You Pay:</Text>
              <Text style={styles.summaryValueBold}>
                {transferDetails.fromCountry.symbol}{transferDetails.amount.toFixed(2)}{' '}
                {transferDetails.fromCountry.currencyCode}
              </Text>
            </View>

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Guaranteed Exchange Rate:</Text>
              <Text style={styles.summaryValue}>
                1 {transferDetails.fromCountry.currencyCode} = {transferDetails.exchangeRate}{' '}
                {transferDetails.toCountry.currencyCode}
              </Text>
            </View>

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Transfer Fee:</Text>
              <Text style={{ color: '#10B981', fontWeight: '700', fontSize: 13 }}>$0.00 (Free)</Text>
            </View>

            <View style={styles.summaryRowHighlight}>
              <Text style={styles.recipientGetsTitle}>Beneficiary Receives:</Text>
              <Text style={styles.recipientGetsAmount}>
                {transferDetails.toCountry.symbol}{transferDetails.convertedAmount.toFixed(2)}{' '}
                {transferDetails.toCountry.currencyCode}
              </Text>
            </View>

            {/* Time to Send Money */}
            <View style={styles.deliveryTimeCard}>
              <Text style={styles.deliveryTimeIcon}>⚡</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.deliveryTimeTitle}>Estimated Delivery Time</Text>
                <Text style={styles.deliveryTimeText}>
                  Instant (Takes only 60 Seconds via Nexus Fast-Rail across 140 countries)
                </Text>
              </View>
            </View>
          </View>

          {/* Authorize Payment Button */}
          <TouchableOpacity
            style={[
              styles.authorizeButton,
              (!uploadedDocName || !customerInfo || isSessionExpired) &&
                styles.authorizeButtonDisabled,
            ]}
            activeOpacity={0.85}
            disabled={!uploadedDocName || !customerInfo || isProcessingTransfer || isSessionExpired}
            onPress={handleAuthorizePayment}
          >
            {isProcessingTransfer ? (
              <ActivityIndicator color="#0B0F19" size="small" />
            ) : (
              <Text style={styles.authorizeButtonText}>Authorize & Send Payment</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* ================= 1-MINUTE EXPIRY POPUP MODAL ================= */}
      <Modal visible={isSessionExpired} animationType="fade" transparent>
        <View style={styles.expiryOverlay}>
          <View style={styles.expiryCard}>
            <View style={styles.expiryIconBadge}>
              <Text style={styles.expiryIcon}>⌛</Text>
            </View>
            <Text style={styles.expiryTitle}>Session Expired!</Text>
            <Text style={styles.expirySubtitle}>
              The 1-minute time limit to authorize this transaction has elapsed. Exchange rate locks and security sessions expire after 60 seconds.
            </Text>

            <TouchableOpacity style={styles.expiryBackBtn} activeOpacity={0.85} onPress={onBack}>
              <Text style={styles.expiryBackBtnText}>← Back to Send Money</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0F19',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
    zIndex: 100,
  },
  backIconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#06B6D4',
    zIndex: 101,
  },
  backArrowIcon: {
    color: '#06B6D4',
    fontSize: 24,
    fontWeight: '800',
    marginTop: -2,
  },
  headerTitle: {
    color: '#F8FAFC',
    fontSize: 17,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 16,
  },

  /* 1-Minute Session Expiry Banner */
  sessionBanner: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1.5,
  },
  sessionBannerWarning: {
    backgroundColor: 'rgba(234, 179, 8, 0.12)',
    borderColor: 'rgba(234, 179, 8, 0.4)',
  },
  sessionBannerDanger: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderColor: 'rgba(239, 68, 68, 0.5)',
  },
  sessionBannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  sessionBannerIcon: {
    fontSize: 18,
  },
  sessionBannerTitle: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
  },
  sessionTimerText: {
    color: '#EAB308',
    fontSize: 16,
    fontWeight: '900',
  },
  sessionBannerSubtext: {
    color: '#CBD5E1',
    fontSize: 12,
    lineHeight: 16,
  },

  /* Card Layouts */
  sectionCard: {
    backgroundColor: '#0F172A',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#334155',
  },
  sectionCardAccent: {
    backgroundColor: '#0F172A',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1.5,
    borderColor: '#06B6D4',
    shadowColor: '#06B6D4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 6,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
  },
  stepBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#06B6D4',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepBadgeCyan: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#06B6D4',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepBadgeText: {
    color: '#06B6D4',
    fontSize: 13,
    fontWeight: '800',
  },
  stepBadgeTextDark: {
    color: '#0B0F19',
    fontSize: 13,
    fontWeight: '800',
  },
  sectionTitle: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
  },
  sectionTitleLight: {
    color: '#F8FAFC',
    fontSize: 17,
    fontWeight: '700',
    flex: 1,
  },
  sectionSubtitle: {
    color: '#94A3B8',
    fontSize: 13,
    marginBottom: 16,
    lineHeight: 18,
  },

  /* Doc Options */
  docOptionGroup: {
    gap: 10,
  },
  docOption: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  docOptionSelected: {
    borderColor: '#06B6D4',
    backgroundColor: 'rgba(6, 182, 212, 0.1)',
  },
  docOptionIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  docOptionInfo: {
    flex: 1,
  },
  docOptionTitle: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '600',
  },
  docOptionSub: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
  checkIcon: {
    color: '#06B6D4',
    fontSize: 18,
    fontWeight: '800',
  },
  uploadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    backgroundColor: '#1E293B',
    padding: 12,
    borderRadius: 10,
  },
  uploadingText: {
    color: '#06B6D4',
    fontSize: 13,
  },
  uploadedSuccessBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    gap: 10,
  },
  uploadedSuccessIcon: {
    fontSize: 20,
  },
  uploadedSuccessTitle: {
    color: '#10B981',
    fontSize: 14,
    fontWeight: '700',
  },
  uploadedSuccessSub: {
    color: '#CBD5E1',
    fontSize: 12,
  },
  verifiedBadge: {
    color: '#10B981',
    fontWeight: '700',
    fontSize: 12,
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },

  /* Input & Customer Lookup */
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    height: 50,
    paddingHorizontal: 16,
    color: '#FFFFFF',
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#334155',
  },
  lookupSpinnerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  lookupSpinnerText: {
    color: '#06B6D4',
    fontSize: 13,
  },

  /* Customer Card */
  customerCard: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 14,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#334155',
    gap: 10,
  },
  customerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  customerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#06B6D4',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#0B0F19',
    fontSize: 18,
    fontWeight: '800',
  },
  customerNameText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  customerMobileText: {
    color: '#94A3B8',
    fontSize: 13,
  },
  complianceDivider: {
    height: 1,
    backgroundColor: '#334155',
  },
  complianceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  complianceLabel: {
    color: '#94A3B8',
    fontSize: 13,
  },
  complianceValue: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '600',
  },
  statusActiveBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusActiveText: {
    color: '#10B981',
    fontSize: 12,
    fontWeight: '700',
  },
  amlPassText: {
    color: '#10B981',
    fontWeight: '700',
    fontSize: 13,
  },

  /* Summary Table */
  summaryTable: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 14,
    marginTop: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  tableHeaderGroup: {
    color: '#06B6D4',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    color: '#94A3B8',
    fontSize: 13,
  },
  summaryValue: {
    color: '#CBD5E1',
    fontSize: 13,
  },
  summaryValueBold: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  summaryRowHighlight: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  recipientGetsTitle: {
    color: '#10B981',
    fontSize: 15,
    fontWeight: '800',
  },
  recipientGetsAmount: {
    color: '#10B981',
    fontSize: 20,
    fontWeight: '900',
  },
  deliveryTimeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(6, 182, 212, 0.1)',
    borderRadius: 12,
    padding: 12,
    marginTop: 8,
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(6, 182, 212, 0.3)',
  },
  deliveryTimeIcon: {
    fontSize: 22,
  },
  deliveryTimeTitle: {
    color: '#06B6D4',
    fontSize: 13,
    fontWeight: '700',
  },
  deliveryTimeText: {
    color: '#CBD5E1',
    fontSize: 12,
    marginTop: 2,
  },

  /* Authorize Button */
  authorizeButton: {
    backgroundColor: '#10B981',
    height: 54,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 18,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  authorizeButtonDisabled: {
    backgroundColor: '#334155',
    shadowOpacity: 0,
    elevation: 0,
  },
  authorizeButtonText: {
    color: '#0B0F19',
    fontSize: 17,
    fontWeight: '800',
  },

  /* Expiry Modal */
  expiryOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  expiryCard: {
    backgroundColor: '#0F172A',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#EF4444',
    width: '100%',
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  expiryIconBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
  },
  expiryIcon: {
    fontSize: 28,
  },
  expiryTitle: {
    color: '#F8FAFC',
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 8,
  },
  expirySubtitle: {
    color: '#94A3B8',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  expiryBackBtn: {
    backgroundColor: '#06B6D4',
    width: '100%',
    height: 52,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  expiryBackBtnText: {
    color: '#0B0F19',
    fontSize: 16,
    fontWeight: '800',
  },
});
