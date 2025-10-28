/**
 * Secure Mobile Cryptographic Vault (SMVC)
 * Step 1: UI Scaffolding with Mock Data
 *
 * Architecture: Zero-trust security model
 * - All cryptographic operations will be handled in native layer (Swift/Kotlin)
 * - JS layer only handles opaque key references and UI state
 * - TEE/Secure Enclave protection for all sensitive data
 */

import React, {useState, useEffect} from 'react';
import SMVCSecurity from './src/SMVCSecurityModule';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StatusBar,
  Alert,
  StyleSheet,
  Platform,
} from 'react-native';

interface Transaction {
  id: string;
  type: 'OFFLINE_FUND' | 'P2P_SEND' | 'P2P_RECEIVE';
  amount: number;
  timestamp: string;
  status: string;
  peer?: string;
}

export default function App(): React.JSX.Element {
  // UI State Management
  const [onlineBalance, setOnlineBalance] = useState(10000.0); // Mock online balance
  const [offlineBalance, setOfflineBalance] = useState(0.0); // Real TEE-protected balance
  const [transferAmount, setTransferAmount] = useState('');
  const [secureNoteText, setSecureNoteText] = useState('');
  const [walletReady, setWalletReady] = useState(false);
  const [transactionHistory, setTransactionHistory] = useState<Transaction[]>(
    [],
  );

  // Load real data from native module on mount
  useEffect(() => {
    console.log('=== SMVC App Initializing ===');

    // Check if wallet exists
    const ready = SMVCSecurity.isWalletReady();
    console.log('Wallet Ready:', ready);
    setWalletReady(ready);

    // Create wallet if needed
    if (!ready) {
      console.log('Creating wallet...');
      const result = SMVCSecurity.createWallet();
      console.log('Create Wallet Result:', result);

      if (result.success) {
        const data = JSON.parse(result.data || '{}');
        console.log('✅ Wallet created:', data.walletId);
        setWalletReady(true);
      } else {
        console.error('❌ Failed to create wallet:', result.error);
        Alert.alert('Wallet Error', result.error || 'Failed to create wallet');
      }
    }

    // Load offline balance from TEE
    loadOfflineBalance();

    // Load transaction history from native ledger
    loadTransactionHistory();
  }, []);

  // Load offline balance from native module
  const loadOfflineBalance = () => {
    const balanceCents = SMVCSecurity.getOfflineBalance();
    const balanceDollars = SMVCSecurity.centsToDollars(balanceCents);
    console.log(
      'Offline Balance:',
      balanceCents,
      'cents ($' + balanceDollars + ')',
    );
    setOfflineBalance(balanceDollars);
  };

  // Load transaction history from native ledger
  const loadTransactionHistory = () => {
    const history = SMVCSecurity.getTransactionHistory();
    console.log('Transaction History:', history.length, 'transactions');

    // Convert to UI format (timestamps from seconds to ISO strings)
    const uiHistory = history.map((tx: any) => ({
      ...tx,
      amount: SMVCSecurity.centsToDollars(tx.amount),
      timestamp: new Date(tx.timestamp * 1000).toISOString(),
    }));

    setTransactionHistory(uiHistory);
  };

  // Real transfer handler using native module (Step 4)
  const handleTransferToOffline = () => {
    const amount = parseFloat(transferAmount);
    if (isNaN(amount) || amount <= 0) {
      Alert.alert(
        'Invalid Amount',
        'Please enter a valid amount greater than 0.',
      );
      return;
    }
    if (amount > onlineBalance) {
      Alert.alert('Insufficient Funds', 'Your online balance is too low.');
      return;
    }

    // Convert to cents and call native module
    const amountCents = SMVCSecurity.dollarsToCents(amount);
    console.log('Transferring', amountCents, 'cents to offline...');

    const result = SMVCSecurity.transferToOffline(amountCents);
    console.log('Transfer Result:', result);

    if (result.success) {
      // Update UI state
      setOnlineBalance(onlineBalance - amount);
      setTransferAmount('');

      // Reload from native module
      loadOfflineBalance();
      loadTransactionHistory();

      Alert.alert(
        'Transfer Successful',
        `Transferred $${amount.toFixed(
          2,
        )} to offline wallet.\n\nTransaction signed by ${
          Platform.OS === 'ios' ? 'Secure Enclave' : 'TEE/StrongBox'
        }.`,
      );
    } else {
      Alert.alert('Transfer Failed', result.error || 'Unknown error');
    }
  };

  const handleSendPayment = () => {
    Alert.alert(
      'P2P Send',
      'Will initiate BLE discovery and TEE-to-TEE transfer (Step 6-7).',
    );
  };

  const handleReceivePayment = () => {
    Alert.alert(
      'P2P Receive',
      'Will start BLE advertising and wait for sender (Step 6-7).',
    );
  };

  const handleSaveSecureNote = () => {
    if (!secureNoteText.trim()) {
      Alert.alert('Empty Note', 'Please enter some text to encrypt.');
      return;
    }
    Alert.alert(
      'Secure Note',
      `Will encrypt and store: "${secureNoteText}" via native module (Step 8).`,
    );
    setSecureNoteText('');
  };

  const formatDate = (isoString: string): string => {
    return new Date(isoString).toLocaleString();
  };

  const getTransactionIcon = (type: Transaction['type']): string => {
    switch (type) {
      case 'OFFLINE_FUND':
        return '💰';
      case 'P2P_SEND':
        return '📤';
      case 'P2P_RECEIVE':
        return '📥';
      default:
        return '•';
    }
  };

  const getTransactionLabel = (type: Transaction['type']): string => {
    switch (type) {
      case 'OFFLINE_FUND':
        return 'Offline Funding';
      case 'P2P_SEND':
        return 'P2P Send';
      case 'P2P_RECEIVE':
        return 'P2P Receive';
      default:
        return 'Transaction';
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Offline Payment Transfer</Text>
          <Text style={styles.headerSubtitle}>
            Secure Mobile Cryptographic Vault
          </Text>
          <Text style={styles.headerSubtitle}>SMVC v1.0 • TEE-Protected</Text>

          {/* Wallet Status Indicator */}
          <View style={styles.statusContainer}>
            <View
              style={[
                styles.statusDot,
                walletReady ? styles.statusDotGreen : styles.statusDotRed,
              ]}
            />
            <Text
              style={[
                styles.statusText,
                walletReady ? styles.statusTextGreen : styles.statusTextRed,
              ]}>
              {walletReady
                ? 'Wallet Ready (SE/TEE Active)'
                : 'Wallet Not Initialized'}
            </Text>
          </View>
        </View>

        {/* Balance Display (F-02, F-03) */}
        <View style={styles.section}>
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>BALANCES</Text>

            {/* Online Balance */}
            <View style={styles.balanceItem}>
              <Text style={styles.balanceLabel}>Online Balance</Text>
              <Text style={styles.balanceAmountOnline}>
                ${onlineBalance.toFixed(2)}
              </Text>
              <Text style={styles.balanceDescription}>
                Cloud-synced • Available for funding
              </Text>
            </View>

            {/* Offline Balance */}
            <View style={styles.balanceItemOffline}>
              <Text style={styles.balanceLabel}>
                Offline Balance (TEE-Protected)
              </Text>
              <Text style={styles.balanceAmountOffline}>
                ${offlineBalance.toFixed(2)}
              </Text>
              <Text style={styles.balanceDescription}>
                Hardware-isolated • P2P-ready
              </Text>
            </View>
          </View>
        </View>

        {/* Fund Offline Wallet Section (F-03) */}
        <View style={styles.section}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>💰 Fund Offline Wallet</Text>
            <Text style={styles.cardDescription}>
              Transfer funds from your online balance to the hardware-protected
              offline vault.
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Enter amount (e.g., 100.00)"
              placeholderTextColor="#64748b"
              keyboardType="decimal-pad"
              value={transferAmount}
              onChangeText={setTransferAmount}
            />

            <TouchableOpacity
              style={styles.buttonPrimary}
              onPress={handleTransferToOffline}
              activeOpacity={0.8}>
              <Text style={styles.buttonText}>Transfer to Offline Wallet</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Offline P2P Transfer Section (F-04) */}
        <View style={styles.section}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>🔗 Offline P2P Transfer</Text>
            <Text style={styles.cardDescription}>
              Send or receive value via BLE with TEE-to-TEE atomic
              authentication.
            </Text>

            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[styles.buttonSecondary, styles.buttonHalf]}
                onPress={handleSendPayment}
                activeOpacity={0.8}>
                <Text style={styles.buttonText}>📤 Send Payment</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.buttonSuccess, styles.buttonHalf]}
                onPress={handleReceivePayment}
                activeOpacity={0.8}>
                <Text style={styles.buttonText}>📥 Receive Payment</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Secure Note Section (Story 5) */}
        <View style={styles.section}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>🔐 Secure Note (TEE-Encrypted)</Text>
            <Text style={styles.cardDescription}>
              Store sensitive data encrypted by the hardware security module.
            </Text>

            <TextInput
              style={styles.textArea}
              placeholder="Enter your secure note..."
              placeholderTextColor="#64748b"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              value={secureNoteText}
              onChangeText={setSecureNoteText}
            />

            <TouchableOpacity
              style={styles.buttonPurple}
              onPress={handleSaveSecureNote}
              activeOpacity={0.8}>
              <Text style={styles.buttonText}>Save Secure Note</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Transaction History (F-05) */}
        <View style={styles.section}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>📜 Offline Transaction History</Text>
            <Text style={styles.cardDescription}>
              All transactions are logged locally in the TEE-protected ledger.
            </Text>

            {transactionHistory.length === 0 ? (
              <Text style={styles.emptyState}>No transactions yet</Text>
            ) : (
              transactionHistory.map(tx => (
                <View key={tx.id} style={styles.transactionCard}>
                  <View style={styles.transactionHeader}>
                    <View style={styles.transactionInfo}>
                      <Text style={styles.transactionType}>
                        {getTransactionIcon(tx.type)}{' '}
                        {getTransactionLabel(tx.type)}
                      </Text>
                      {tx.peer && (
                        <Text style={styles.transactionPeer}>
                          Peer: {tx.peer}
                        </Text>
                      )}
                    </View>
                    <Text
                      style={[
                        styles.transactionAmount,
                        tx.type === 'P2P_RECEIVE'
                          ? styles.transactionAmountPositive
                          : styles.transactionAmountNegative,
                      ]}>
                      {tx.type === 'P2P_RECEIVE' ? '+' : '-'}$
                      {tx.amount.toFixed(2)}
                    </Text>
                  </View>

                  <View style={styles.transactionFooter}>
                    <Text style={styles.transactionDate}>
                      {formatDate(tx.timestamp)}
                    </Text>
                    <View style={styles.statusBadge}>
                      <Text style={styles.statusBadgeText}>{tx.status}</Text>
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 32,
  },
  header: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 24,
    paddingVertical: 32,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 8,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  statusDotGreen: {
    backgroundColor: '#22c55e',
  },
  statusDotRed: {
    backgroundColor: '#ef4444',
  },
  statusText: {
    fontSize: 14,
    fontWeight: '500',
  },
  statusTextGreen: {
    color: '#4ade80',
  },
  statusTextRed: {
    color: '#f87171',
  },
  section: {
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: '#334155',
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94a3b8',
    letterSpacing: 1.2,
    marginBottom: 16,
  },
  balanceItem: {
    marginBottom: 16,
  },
  balanceItemOffline: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  balanceLabel: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 4,
  },
  balanceAmountOnline: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#3b82f6',
  },
  balanceAmountOffline: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#10b981',
  },
  balanceDescription: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 4,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 12,
  },
  cardDescription: {
    fontSize: 14,
    color: '#94a3b8',
    marginBottom: 16,
  },
  input: {
    backgroundColor: '#0f172a',
    color: '#ffffff',
    fontSize: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#475569',
    marginBottom: 16,
  },
  textArea: {
    backgroundColor: '#0f172a',
    color: '#ffffff',
    fontSize: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#475569',
    marginBottom: 16,
    minHeight: 100,
  },
  buttonPrimary: {
    backgroundColor: '#2563eb',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonSecondary: {
    backgroundColor: '#4f46e5',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonSuccess: {
    backgroundColor: '#059669',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonPurple: {
    backgroundColor: '#7c3aed',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  buttonHalf: {
    flex: 1,
  },
  emptyState: {
    color: '#64748b',
    textAlign: 'center',
    paddingVertical: 32,
  },
  transactionCard: {
    backgroundColor: '#0f172a',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  transactionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  transactionInfo: {
    flex: 1,
  },
  transactionType: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
  transactionPeer: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 4,
  },
  transactionAmount: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  transactionAmountPositive: {
    color: '#10b981',
  },
  transactionAmountNegative: {
    color: '#3b82f6',
  },
  transactionFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  transactionDate: {
    fontSize: 12,
    color: '#64748b',
  },
  statusBadge: {
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#4ade80',
  },
});
