import React, { useEffect, useState } from 'react';
import {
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
import { COUNTRY_CURRENCIES, CountryCurrency } from '../data/countries';
import { useHardwareBack } from '../hooks/useHardwareBack';
import { TransferDetails } from './TransferVerificationScreen';

interface SendMoneyScreenProps {
  initialValues?: TransferDetails | null;
  onBack: () => void;
  onProceedToVerification: (details: TransferDetails) => void;
}

export const SendMoneyScreen: React.FC<SendMoneyScreenProps> = ({
  initialValues,
  onBack,
  onProceedToVerification,
}) => {
  // Handle Android physical/system back button
  useHardwareBack(onBack);

  // Country & Currency Selection state (persisted from initialValues)
  const [fromCountry, setFromCountry] = useState<CountryCurrency>(
    initialValues?.fromCountry || COUNTRY_CURRENCIES[0]
  );
  const [toCountry, setToCountry] = useState<CountryCurrency>(
    initialValues?.toCountry || COUNTRY_CURRENCIES[3]
  );

  // Modal selector states
  const [isSelectingFrom, setIsSelectingFrom] = useState(false);
  const [isSelectingTo, setIsSelectingTo] = useState(false);

  // Input state (persisted from initialValues)
  const [amount, setAmount] = useState<string>(
    initialValues?.amount ? initialValues.amount.toString() : '100'
  );
  const [recipient, setRecipient] = useState<string>(
    initialValues?.recipientName || 'John Doe'
  );

  // Rate calculation state (quote hidden initially so screen matches first visit)
  const [showQuote, setShowQuote] = useState<boolean>(false);
  const [exchangeRate, setExchangeRate] = useState<number>(1);
  const [convertedAmount, setConvertedAmount] = useState<number>(0);

  // 60-Second Timer state
  const [timer, setTimer] = useState<number>(60);

  // Calculate rate with subtle market variation
  const calculateRate = (from: CountryCurrency, to: CountryCurrency) => {
    const rawRate = to.baseRateToUSD / from.baseRateToUSD;
    // Add micro market fluctuation (+- 0.1%)
    const fluctuation = 1 + (Math.random() * 0.002 - 0.001);
    return Number((rawRate * fluctuation).toFixed(4));
  };

  // Handle "Continue" button click
  const handleContinue = () => {
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid amount to transfer.');
      return;
    }

    if (fromCountry.id === toCountry.id) {
      Alert.alert('Invalid Selection', 'Source and destination countries cannot be the same.');
      return;
    }

    const rate = calculateRate(fromCountry, toCountry);
    setExchangeRate(rate);
    setConvertedAmount(Number((numAmount * rate).toFixed(2)));
    setShowQuote(true);
    setTimer(60); // Reset timer to 60 seconds
  };

  // 60-Second Timer Effect
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;

    if (showQuote) {
      interval = setInterval(() => {
        setTimer((prevTimer) => {
          if (prevTimer <= 1) {
            // Timer reached 0 -> Refresh rate & reset timer to 60s
            const numAmount = parseFloat(amount) || 0;
            const newRate = calculateRate(fromCountry, toCountry);
            setExchangeRate(newRate);
            setConvertedAmount(Number((numAmount * newRate).toFixed(2)));
            return 60;
          }
          return prevTimer - 1;
        });
      }, 1000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [showQuote, fromCountry, toCountry, amount]);

  // Handle Confirm Transfer Click -> Move to KYC & Payment Summary Verification Screen
  const handleConfirmTransfer = () => {
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid transfer amount.');
      return;
    }

    onProceedToVerification({
      fromCountry,
      toCountry,
      amount: numAmount,
      convertedAmount,
      exchangeRate,
      recipientName: recipient.trim() || 'John Doe',
    });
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
        <Text style={styles.headerTitle}>Send Money</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.pageSubtitle}>
          Select origin and destination country to get live cross-border rates across 140 countries in 60 seconds
        </Text>

        {/* --- SELECT BOX 1: FROM COUNTRY & CURRENCY --- */}
        <View style={styles.selectGroup}>
          <Text style={styles.selectLabel}>You Send From (Country & Currency)</Text>
          <TouchableOpacity
            style={styles.selectBox}
            activeOpacity={0.8}
            onPress={() => setIsSelectingFrom(true)}
          >
            <View style={styles.selectBoxLeft}>
              <Text style={styles.flagIcon}>{fromCountry.flag}</Text>
              <View>
                <Text style={styles.countryName}>{fromCountry.country}</Text>
                <Text style={styles.currencyCodeText}>
                  {fromCountry.currencyName} ({fromCountry.currencyCode} - {fromCountry.symbol})
                </Text>
              </View>
            </View>
            <Text style={styles.dropdownArrow}>▼</Text>
          </TouchableOpacity>
        </View>

        {/* Transfer Arrow Divider */}
        <View style={styles.arrowDivider}>
          <View style={styles.dividerLine} />
          <View style={styles.arrowBadge}>
            <Text style={styles.arrowBadgeText}>⬇️ Transfer To</Text>
          </View>
          <View style={styles.dividerLine} />
        </View>

        {/* --- SELECT BOX 2: TO COUNTRY & CURRENCY --- */}
        <View style={styles.selectGroup}>
          <Text style={styles.selectLabel}>Recipient Receives In (Country & Currency)</Text>
          <TouchableOpacity
            style={styles.selectBox}
            activeOpacity={0.8}
            onPress={() => setIsSelectingTo(true)}
          >
            <View style={styles.selectBoxLeft}>
              <Text style={styles.flagIcon}>{toCountry.flag}</Text>
              <View>
                <Text style={styles.countryName}>{toCountry.country}</Text>
                <Text style={styles.currencyCodeText}>
                  {toCountry.currencyName} ({toCountry.currencyCode} - {toCountry.symbol})
                </Text>
              </View>
            </View>
            <Text style={styles.dropdownArrow}>▼</Text>
          </TouchableOpacity>
        </View>

        {/* Recipient Details */}
        <View style={styles.inputGroup}>
          <Text style={styles.selectLabel}>Recipient Name / Account</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. John Doe / IBAN"
            placeholderTextColor="#64748B"
            value={recipient}
            onChangeText={setRecipient}
          />
        </View>

        {/* --- AMOUNT TEXT BOX --- */}
        <View style={styles.inputGroup}>
          <Text style={styles.selectLabel}>Enter Amount ({fromCountry.currencyCode})</Text>
          <View style={styles.amountInputRow}>
            <Text style={styles.amountSymbol}>{fromCountry.symbol}</Text>
            <TextInput
              style={styles.amountInput}
              placeholder="0.00"
              placeholderTextColor="#64748B"
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={(val) => {
                setAmount(val);
                setShowQuote(false); // Hide stale rate quote when amount changes
              }}
            />
            <Text style={styles.currencyPillBadge}>{fromCountry.currencyCode}</Text>
          </View>
        </View>

        {/* --- CONTINUE BUTTON --- */}
        <TouchableOpacity
          style={styles.continueButton}
          activeOpacity={0.85}
          onPress={handleContinue}
        >
          <Text style={styles.continueButtonText}>Continue</Text>
        </TouchableOpacity>

        {/* --- LIVE EXCHANGE RATE & 60s TIMER DISPLAY --- */}
        {showQuote && (
          <View style={styles.quoteCard}>
            <View style={styles.quoteHeader}>
              <Text style={styles.quoteHeaderTitle}>Live Exchange Quote</Text>

              {/* 60s Countdown Timer Badge */}
              <View style={styles.timerBadge}>
                <Text style={styles.timerIcon}>⏱️</Text>
                <Text style={styles.timerText}>
                  Refreshes in <Text style={styles.timerHighlight}>{timer}s</Text>
                </Text>
              </View>
            </View>

            {/* Rate Details */}
            <View style={styles.rateDetailBox}>
              <View style={styles.rateRow}>
                <Text style={styles.rateLabel}>Exchange Rate:</Text>
                <Text style={styles.rateValue}>
                  1 {fromCountry.currencyCode} = {exchangeRate} {toCountry.currencyCode}
                </Text>
              </View>

              <View style={styles.rateRow}>
                <Text style={styles.rateLabel}>You Send:</Text>
                <Text style={styles.rateValueBold}>
                  {fromCountry.symbol}{parseFloat(amount || '0').toFixed(2)} {fromCountry.currencyCode}
                </Text>
              </View>

              <View style={styles.rateRowAccent}>
                <Text style={styles.recipientGetsLabel}>Recipient Gets:</Text>
                <Text style={styles.recipientGetsValue}>
                  {toCountry.symbol}{convertedAmount.toFixed(2)} {toCountry.currencyCode}
                </Text>
              </View>
            </View>

            {/* Timer Bar Progress */}
            <View style={styles.progressBarBackground}>
              <View style={[styles.progressBarFill, { width: `${(timer / 60) * 100}%` }]} />
            </View>

            {/* Confirm Transfer Button -> Navigates to KYC & Verification */}
            <TouchableOpacity
              style={styles.confirmButton}
              activeOpacity={0.85}
              onPress={handleConfirmTransfer}
            >
              <Text style={styles.confirmButtonText}>Confirm & Transfer Now →</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* --- COUNTRY SELECTOR MODAL (FROM & TO) --- */}
      <CountryPickerModal
        visible={isSelectingFrom}
        title="Select From Country & Currency"
        onClose={() => setIsSelectingFrom(false)}
        onSelect={(country) => {
          setFromCountry(country);
          setIsSelectingFrom(false);
          setShowQuote(false);
        }}
      />

      <CountryPickerModal
        visible={isSelectingTo}
        title="Select To Country & Currency"
        onClose={() => setIsSelectingTo(false)}
        onSelect={(country) => {
          setToCountry(country);
          setIsSelectingTo(false);
          setShowQuote(false);
        }}
      />
    </SafeAreaView>
  );
};

/* --- COUNTRY PICKER MODAL COMPONENT --- */
interface CountryPickerModalProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  onSelect: (country: CountryCurrency) => void;
}

const CountryPickerModal: React.FC<CountryPickerModalProps> = ({
  visible,
  title,
  onClose,
  onSelect,
}) => {
  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose} style={styles.modalCloseBtn}>
              <Text style={styles.modalCloseBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalList}>
            {COUNTRY_CURRENCIES.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.countryOption}
                activeOpacity={0.7}
                onPress={() => onSelect(item)}
              >
                <Text style={styles.modalFlag}>{item.flag}</Text>
                <View style={styles.modalCountryInfo}>
                  <Text style={styles.modalCountryName}>{item.country}</Text>
                  <Text style={styles.modalCurrencySub}>
                    {item.currencyName} ({item.currencyCode} - {item.symbol})
                  </Text>
                </View>
                <Text style={styles.modalSelectArrow}>→</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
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
    fontSize: 18,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  pageSubtitle: {
    color: '#94A3B8',
    fontSize: 14,
    marginBottom: 20,
    lineHeight: 20,
  },

  /* Select Box Styling */
  selectGroup: {
    marginBottom: 14,
  },
  selectLabel: {
    color: '#CBD5E1',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  selectBox: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#334155',
  },
  selectBoxLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  flagIcon: {
    fontSize: 28,
  },
  countryName: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '700',
  },
  currencyCodeText: {
    color: '#94A3B8',
    fontSize: 13,
    marginTop: 2,
  },
  dropdownArrow: {
    color: '#06B6D4',
    fontSize: 12,
  },

  /* Arrow Divider */
  arrowDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 6,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#334155',
  },
  arrowBadge: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    marginHorizontal: 8,
  },
  arrowBadgeText: {
    color: '#06B6D4',
    fontSize: 12,
    fontWeight: '600',
  },

  /* Inputs */
  inputGroup: {
    marginBottom: 16,
  },
  input: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    height: 52,
    paddingHorizontal: 16,
    color: '#FFFFFF',
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#334155',
  },
  amountInputRow: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: '#06B6D4',
  },
  amountSymbol: {
    color: '#06B6D4',
    fontSize: 22,
    fontWeight: '700',
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  currencyPillBadge: {
    backgroundColor: '#0F172A',
    color: '#06B6D4',
    fontSize: 13,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },

  /* Buttons */
  continueButton: {
    backgroundColor: '#06B6D4',
    height: 54,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    shadowColor: '#06B6D4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  continueButtonText: {
    color: '#0B0F19',
    fontSize: 17,
    fontWeight: '700',
  },

  /* Quote Card & Live 60s Timer */
  quoteCard: {
    backgroundColor: '#0F172A',
    borderRadius: 18,
    padding: 18,
    marginTop: 20,
    borderWidth: 1.5,
    borderColor: '#06B6D4',
    shadowColor: '#06B6D4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 6,
  },
  quoteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  quoteHeaderTitle: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '700',
  },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(234, 179, 8, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(234, 179, 8, 0.4)',
    gap: 4,
  },
  timerIcon: {
    fontSize: 12,
  },
  timerText: {
    color: '#EAB308',
    fontSize: 12,
    fontWeight: '600',
  },
  timerHighlight: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  rateDetailBox: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  rateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  rateLabel: {
    color: '#94A3B8',
    fontSize: 13,
  },
  rateValue: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '600',
  },
  rateValueBold: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  rateRowAccent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  recipientGetsLabel: {
    color: '#10B981',
    fontSize: 14,
    fontWeight: '700',
  },
  recipientGetsValue: {
    color: '#10B981',
    fontSize: 18,
    fontWeight: '800',
  },
  progressBarBackground: {
    height: 4,
    backgroundColor: '#334155',
    borderRadius: 2,
    marginTop: 14,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#EAB308',
  },
  confirmButton: {
    backgroundColor: '#10B981',
    height: 52,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  confirmButtonText: {
    color: '#0B0F19',
    fontSize: 16,
    fontWeight: '800',
  },

  /* Modal Styles */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#0F172A',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 24,
    borderWidth: 1,
    borderColor: '#334155',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '700',
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseBtnText: {
    color: '#94A3B8',
    fontSize: 16,
  },
  modalList: {
    marginTop: 8,
  },
  countryOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
    borderRadius: 10,
  },
  modalFlag: {
    fontSize: 28,
    marginRight: 14,
  },
  modalCountryInfo: {
    flex: 1,
  },
  modalCountryName: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  modalCurrencySub: {
    color: '#94A3B8',
    fontSize: 13,
    marginTop: 2,
  },
  modalSelectArrow: {
    color: '#06B6D4',
    fontSize: 18,
    fontWeight: '700',
  },
});
