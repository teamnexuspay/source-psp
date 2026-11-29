import React, { useState } from 'react';
import {
  FlatList,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { NexusPayLogo } from '../components/NexusPayLogo';
import { useHardwareBack } from '../hooks/useHardwareBack';
import { storageService, Transaction, UserSession } from '../services/storageService';

interface HomeScreenProps {
  session: UserSession;
  onNavigateToSendMoney: () => void;
  onSignOut: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  session,
  onNavigateToSendMoney,
  onSignOut,
}) => {
  // Handle Android physical/system back button to sign out / return to Welcome
  useHardwareBack(onSignOut);

  const [currentSession, setCurrentSession] = useState<UserSession>(session);

  // Balance privacy visibility state (hidden by default)
  const [isBalanceVisible, setIsBalanceVisible] = useState<boolean>(false);

  const refreshData = () => {
    setCurrentSession(storageService.getSession());
  };

  const handleMyBalancePress = () => {
    // Toggle visibility and refresh session data
    setIsBalanceVisible((prev) => !prev);
    refreshData();
  };

  const renderTransactionItem = ({ item }: { item: Transaction }) => {
    const isSent = item.type === 'sent';
    const isReceived = item.type === 'received';

    return (
      <View style={styles.txCard}>
        <View style={styles.txIconContainer}>
          <Text style={styles.txIconText}>
            {isSent ? '↗' : isReceived ? '↙' : '🔄'}
          </Text>
        </View>
        <View style={styles.txInfo}>
          <Text style={styles.txRecipient}>{item.recipient}</Text>
          <Text style={styles.txDate}>{item.date}</Text>
        </View>
        <View style={styles.txAmountContainer}>
          <Text
            style={[
              styles.txAmount,
              isSent ? styles.txAmountNegative : styles.txAmountPositive,
            ]}
          >
            {isSent ? '-' : isReceived ? '+' : ''}
            {item.currency} {item.amount.toFixed(2)}
          </Text>
          <Text style={styles.txStatus}>{item.status}</Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0B0F19" />

      {/* Header Bar with Touch-Optimized Back Arrow */}
      <View style={styles.header}>
        <View style={styles.userProfileRow}>
          <TouchableOpacity
            style={styles.backIconButton}
            activeOpacity={0.6}
            hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
            onPress={onSignOut}
          >
            <Text style={styles.backArrowIcon}>←</Text>
          </TouchableOpacity>
          <NexusPayLogo size={36} />
          <View style={styles.userTextContainer}>
            <Text style={styles.greetingText}>Welcome back,</Text>
            <Text style={styles.userName}>{currentSession.name || currentSession.email}</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.signOutBtn} onPress={onSignOut}>
          <Text style={styles.signOutBtnText}>Sign Out</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={currentSession.transactions}
        keyExtractor={(item) => item.id}
        renderItem={renderTransactionItem}
        contentContainerStyle={styles.scrollContent}
        ListHeaderComponent={
          <>
            {/* Primary Balance Card */}
            <View style={styles.balanceCard}>
              <View style={styles.balanceTopRow}>
                <Text style={styles.balanceLabel}>Main USD Balance</Text>
                <View style={styles.balanceRightActions}>
                  {/* Eye Toggle Icon Button */}
                  <TouchableOpacity
                    style={styles.eyeToggleBtn}
                    activeOpacity={0.7}
                    hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                    onPress={() => setIsBalanceVisible((prev) => !prev)}
                  >
                    <Text style={styles.eyeToggleIcon}>
                      {isBalanceVisible ? '👁️' : '🙈'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity onPress={handleMyBalancePress}>
                    <Text style={styles.checkBalanceBadge}>My Balance 🔄</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Main Balance Display - Masked with *** when hidden */}
              <Text style={styles.balanceAmount}>
                {isBalanceVisible
                  ? `$${(currentSession.balances.USD || 0).toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                    })}`
                  : '$ ••••••'}
              </Text>
              <Text style={styles.balanceSubtext}>
                Multi-currency Borderless Wallet Active
              </Text>

              {/* Currency Pills - Masked when hidden */}
              <View style={styles.currencyPillRow}>
                <View style={styles.currencyPill}>
                  <Text style={styles.currencyPillText}>
                    EUR:{' '}
                    {isBalanceVisible
                      ? `€${(currentSession.balances.EUR || 0).toFixed(0)}`
                      : '€ ••••'}
                  </Text>
                </View>
                <View style={styles.currencyPill}>
                  <Text style={styles.currencyPillText}>
                    GBP:{' '}
                    {isBalanceVisible
                      ? `£${(currentSession.balances.GBP || 0).toFixed(0)}`
                      : '£ ••••'}
                  </Text>
                </View>
                <View style={styles.currencyPill}>
                  <Text style={styles.currencyPillText}>
                    INR:{' '}
                    {isBalanceVisible
                      ? `₹${(currentSession.balances.INR || 0).toFixed(0)}`
                      : '₹ ••••'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Quick Actions */}
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.actionButtonPrimary}
                activeOpacity={0.85}
                onPress={onNavigateToSendMoney}
              >
                <Text style={styles.actionIcon}>💸</Text>
                <Text style={styles.actionTextPrimary}>Send Money</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionButtonSecondary}
                activeOpacity={0.85}
                onPress={handleMyBalancePress}
              >
                <Text style={styles.actionIcon}>
                  {isBalanceVisible ? '👁️' : '🙈'}
                </Text>
                <Text style={styles.actionTextSecondary}>My Balance</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionButtonSecondary}
                activeOpacity={0.85}
                onPress={refreshData}
              >
                <Text style={styles.actionIcon}>🔂</Text>
                <Text style={styles.actionTextSecondary}>Convert</Text>
              </TouchableOpacity>
            </View>

            {/* Section Header */}
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Recent Cross-Border Transactions</Text>
              <TouchableOpacity onPress={refreshData}>
                <Text style={styles.refreshText}>Refresh</Text>
              </TouchableOpacity>
            </View>
          </>
        }
      />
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
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
    zIndex: 100,
  },
  userProfileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backIconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#06B6D4',
    zIndex: 101,
  },
  backArrowIcon: {
    color: '#06B6D4',
    fontSize: 22,
    fontWeight: '800',
    marginTop: -2,
  },
  userTextContainer: {
    justifyContent: 'center',
  },
  greetingText: {
    color: '#94A3B8',
    fontSize: 12,
  },
  userName: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '700',
  },
  signOutBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
  },
  signOutBtnText: {
    color: '#EF4444',
    fontSize: 12,
    fontWeight: '600',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },

  /* Balance Card */
  balanceCard: {
    backgroundColor: '#0F172A',
    borderRadius: 20,
    padding: 22,
    borderWidth: 1.5,
    borderColor: '#06B6D4',
    shadowColor: '#06B6D4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 6,
    marginBottom: 20,
  },
  balanceTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  balanceRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  eyeToggleBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: '#1E293B',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  eyeToggleIcon: {
    fontSize: 15,
  },
  balanceLabel: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  checkBalanceBadge: {
    color: '#06B6D4',
    fontSize: 12,
    fontWeight: '700',
    backgroundColor: 'rgba(6, 182, 212, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  balanceAmount: {
    color: '#FFFFFF',
    fontSize: 36,
    fontWeight: '800',
    marginTop: 6,
    letterSpacing: 1,
  },
  balanceSubtext: {
    color: '#06B6D4',
    fontSize: 12,
    marginTop: 4,
    fontWeight: '500',
  },
  currencyPillRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
  },
  currencyPill: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  currencyPillText: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '600',
  },

  /* Actions */
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 24,
  },
  actionButtonPrimary: {
    flex: 1.2,
    backgroundColor: '#06B6D4',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  actionTextPrimary: {
    color: '#0B0F19',
    fontSize: 15,
    fontWeight: '700',
  },
  actionButtonSecondary: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
    borderWidth: 1,
    borderColor: '#334155',
  },
  actionTextSecondary: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '600',
  },
  actionIcon: {
    fontSize: 16,
  },

  /* Section Header */
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    color: '#F8FAFC',
    fontSize: 17,
    fontWeight: '700',
  },
  refreshText: {
    color: '#06B6D4',
    fontSize: 13,
    fontWeight: '600',
  },

  /* Transaction Items */
  txCard: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  txIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  txIconText: {
    color: '#06B6D4',
    fontSize: 18,
  },
  txInfo: {
    flex: 1,
  },
  txRecipient: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '600',
  },
  txDate: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 2,
  },
  txAmountContainer: {
    alignItems: 'flex-end',
  },
  txAmount: {
    fontSize: 15,
    fontWeight: '700',
  },
  txAmountPositive: {
    color: '#10B981',
  },
  txAmountNegative: {
    color: '#F43F5E',
  },
  txStatus: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 2,
  },
});
