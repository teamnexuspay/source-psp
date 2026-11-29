import React, { useState } from 'react';
import {
  Alert,
  Modal,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { storageService } from '../services/storageService';

interface SendMoneyModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const SendMoneyModal: React.FC<SendMoneyModalProps> = ({
  visible,
  onClose,
  onSuccess,
}) => {
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [selectedCurrency, setSelectedCurrency] = useState<'USD' | 'EUR' | 'GBP' | 'INR'>('USD');

  const handleSend = () => {
    if (!recipient.trim()) {
      Alert.alert('Missing Recipient', 'Please enter a recipient email or IBAN/Account number.');
      return;
    }

    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid transfer amount.');
      return;
    }

    const currentBalances = storageService.getSession().balances;
    const availableBalance = currentBalances[selectedCurrency] || 0;

    if (numericAmount > availableBalance) {
      Alert.alert(
        'Insufficient Balance',
        `You have ${selectedCurrency} ${availableBalance.toFixed(2)} available.`
      );
      return;
    }

    // Process transaction locally
    storageService.addTransaction({
      recipient: recipient.trim(),
      amount: numericAmount,
      currency: selectedCurrency,
      type: 'sent',
    });

    Alert.alert(
      'Payment Sent!',
      `Successfully transferred ${selectedCurrency} ${numericAmount.toFixed(2)} to ${recipient.trim()}.`
    );

    // Reset inputs and notify parent
    setRecipient('');
    setAmount('');
    onSuccess();
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <SafeAreaView style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Send Money</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.subtitle}>Instant Cross-Border Money Transfer</Text>

          {/* Form */}
          <View style={styles.form}>
            {/* Currency Selector */}
            <Text style={styles.label}>Select Currency</Text>
            <View style={styles.currencyRow}>
              {(['USD', 'EUR', 'GBP', 'INR'] as const).map((curr) => (
                <TouchableOpacity
                  key={curr}
                  style={[
                    styles.currencyChip,
                    selectedCurrency === curr && styles.currencyChipSelected,
                  ]}
                  onPress={() => setSelectedCurrency(curr)}
                >
                  <Text
                    style={[
                      styles.currencyChipText,
                      selectedCurrency === curr && styles.currencyChipTextSelected,
                    ]}
                  >
                    {curr}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Recipient */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Recipient (Email or IBAN)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. john@global.com or GB89..."
                placeholderTextColor="#64748B"
                value={recipient}
                onChangeText={setRecipient}
                autoCapitalize="none"
              />
            </View>

            {/* Amount */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Amount ({selectedCurrency})</Text>
              <TextInput
                style={styles.input}
                placeholder="0.00"
                placeholderTextColor="#64748B"
                keyboardType="decimal-pad"
                value={amount}
                onChangeText={setAmount}
              />
            </View>

            {/* Fee Disclosure */}
            <View style={styles.feeCard}>
              <View style={styles.feeRow}>
                <Text style={styles.feeLabel}>Transfer Fee:</Text>
                <Text style={styles.feeValue}>$0.00 (Zero Fee Promotion)</Text>
              </View>
              <View style={styles.feeRow}>
                <Text style={styles.feeLabel}>Estimated Delivery:</Text>
                <Text style={styles.feeValue}>Instant (Nexus Fast-Rail)</Text>
              </View>
            </View>

            {/* Confirm Button */}
            <TouchableOpacity
              style={styles.sendButton}
              activeOpacity={0.85}
              onPress={handleSend}
            >
              <Text style={styles.sendButtonText}>Send Payment Now</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#0F172A',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 32,
    borderWidth: 1,
    borderColor: '#334155',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  subtitle: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 4,
    marginBottom: 20,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnText: {
    color: '#94A3B8',
    fontSize: 16,
    fontWeight: '600',
  },
  form: {
    gap: 16,
  },
  label: {
    color: '#CBD5E1',
    fontSize: 14,
    fontWeight: '500',
  },
  currencyRow: {
    flexDirection: 'row',
    gap: 10,
  },
  currencyChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  currencyChipSelected: {
    backgroundColor: '#06B6D4',
    borderColor: '#06B6D4',
  },
  currencyChipText: {
    color: '#94A3B8',
    fontWeight: '600',
    fontSize: 14,
  },
  currencyChipTextSelected: {
    color: '#0B0F19',
    fontWeight: '700',
  },
  inputGroup: {
    gap: 6,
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
  feeCard: {
    backgroundColor: 'rgba(30, 41, 59, 0.6)',
    borderRadius: 12,
    padding: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(51, 65, 85, 0.6)',
  },
  feeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  feeLabel: {
    color: '#94A3B8',
    fontSize: 13,
  },
  feeValue: {
    color: '#10B981',
    fontSize: 13,
    fontWeight: '600',
  },
  sendButton: {
    backgroundColor: '#06B6D4',
    height: 52,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  sendButtonText: {
    color: '#0B0F19',
    fontSize: 16,
    fontWeight: '700',
  },
});
