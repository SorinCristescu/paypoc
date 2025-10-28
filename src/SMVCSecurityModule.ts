/**
 * SMVCSecurityModule - JavaScript Wrapper
 *
 * This module provides a typed interface to the native security module.
 * It handles the bridge communication between JavaScript and native code.
 *
 * Usage Example:
 * ```typescript
 * import SMVCSecurity from './src/SMVCSecurityModule';
 *
 * // Check wallet status
 * const isReady = SMVCSecurity.isWalletReady();
 *
 * // Create wallet
 * const result = SMVCSecurity.createWallet();
 * if (result.success) {
 *   console.log('Wallet created:', result.data);
 * }
 *
 * // Transfer to offline
 * const transfer = SMVCSecurity.transferToOffline(10000); // 100.00 USD in cents
 * ```
 */

import {NativeModules, Platform} from 'react-native';

/**
 * Operation result interface
 */
export interface OperationResult {
  success: boolean;
  error?: string;
  data?: string;
}

/**
 * Transaction interface
 */
export interface Transaction {
  id: string;
  type: 'OFFLINE_FUND' | 'P2P_SEND' | 'P2P_RECEIVE';
  amount: number;
  timestamp: number;
  status: string;
  peer?: string;
  signature?: string;
}

/**
 * Security capabilities interface
 */
export interface SecurityCapabilities {
  hasSecureEnclave: boolean;
  hasTEE?: boolean;
  hasStrongBox?: boolean;
  hasBiometrics?: boolean;
  secureEnclaveType: string;
}

/**
 * Native module interface (for type safety)
 */
interface SMVCSecurityNativeModule {
  // Wallet initialization
  isWalletReady(): boolean;
  createWallet(): OperationResult;
  getDevicePublicKey(): string;

  // Offline balance
  getOfflineBalance(): number;
  transferToOffline(amountCents: number): OperationResult;

  // P2P transfer
  startP2PSend(amountCents: number): void;
  startP2PReceive(): void;
  cancelP2PTransfer(): void;

  // Secure notes
  encryptSecureNote(noteText: string): OperationResult;
  decryptSecureNote(noteId: string): OperationResult;
  listSecureNotes(): string;

  // Transaction history
  getTransactionHistory(): string;
  getTransaction(transactionId: string): string | null;

  // Security
  isDeviceCompromised(): boolean;
  getSecurityCapabilities(): string;
}

const LINKING_ERROR =
  `The package 'SMVCSecurity' doesn't seem to be linked. Make sure:\n\n` +
  Platform.select({ios: "- Run 'pod install' in the ios directory\n", default: ''}) +
  '- Rebuild the app after installing the package\n' +
  '- You are running on a physical device (not simulator for SE features)\n';

// Get the native module
const SMVCSecurityNative: SMVCSecurityNativeModule = NativeModules.SMVCSecurity
  ? NativeModules.SMVCSecurity
  : new Proxy(
      {},
      {
        get() {
          throw new Error(LINKING_ERROR);
        },
      },
    );

/**
 * SMVCSecurity - Public API
 *
 * This is the main interface that the React Native app will use.
 * All methods are synchronous where possible for better performance.
 */
class SMVCSecurity {
  // ============================================================================
  // Wallet Initialization (Step 3)
  // ============================================================================

  /**
   * Check if the hardware wallet is ready
   * @returns true if wallet is initialized and accessible
   */
  isWalletReady(): boolean {
    try {
      return SMVCSecurityNative.isWalletReady();
    } catch (error) {
      console.error('[SMVC] isWalletReady error:', error);
      return false;
    }
  }

  /**
   * Create a new hardware-backed wallet
   * @returns Operation result with wallet handle
   */
  createWallet(): OperationResult {
    try {
      return SMVCSecurityNative.createWallet();
    } catch (error) {
      return {
        success: false,
        error: `Failed to create wallet: ${error}`,
      };
    }
  }

  /**
   * Get the device's public key for P2P authentication
   * @returns Base64-encoded public key
   */
  getDevicePublicKey(): string {
    try {
      return SMVCSecurityNative.getDevicePublicKey();
    } catch (error) {
      console.error('[SMVC] getDevicePublicKey error:', error);
      return '';
    }
  }

  // ============================================================================
  // Offline Balance Management (Step 4)
  // ============================================================================

  /**
   * Get the current offline balance in cents
   * @returns Balance in cents (e.g., 10000 = $100.00)
   */
  getOfflineBalance(): number {
    try {
      return SMVCSecurityNative.getOfflineBalance();
    } catch (error) {
      console.error('[SMVC] getOfflineBalance error:', error);
      return 0;
    }
  }

  /**
   * Transfer funds to offline balance
   * @param amountCents Amount in cents to transfer
   * @returns Operation result with transaction ID
   */
  transferToOffline(amountCents: number): OperationResult {
    try {
      return SMVCSecurityNative.transferToOffline(amountCents);
    } catch (error) {
      return {
        success: false,
        error: `Transfer failed: ${error}`,
      };
    }
  }

  // ============================================================================
  // P2P Transfer (Steps 5-7)
  // ============================================================================

  /**
   * Start P2P send (as sender)
   * @param amountCents Amount to send in cents
   */
  startP2PSend(amountCents: number): void {
    try {
      SMVCSecurityNative.startP2PSend(amountCents);
    } catch (error) {
      console.error('[SMVC] startP2PSend error:', error);
    }
  }

  /**
   * Start P2P receive (as receiver)
   */
  startP2PReceive(): void {
    try {
      SMVCSecurityNative.startP2PReceive();
    } catch (error) {
      console.error('[SMVC] startP2PReceive error:', error);
    }
  }

  /**
   * Cancel ongoing P2P transfer
   */
  cancelP2PTransfer(): void {
    try {
      SMVCSecurityNative.cancelP2PTransfer();
    } catch (error) {
      console.error('[SMVC] cancelP2PTransfer error:', error);
    }
  }

  // ============================================================================
  // Secure Notes (Step 8)
  // ============================================================================

  /**
   * Encrypt and store a secure note
   * @param noteText Plain text to encrypt
   * @returns Operation result with note ID
   */
  encryptSecureNote(noteText: string): OperationResult {
    try {
      return SMVCSecurityNative.encryptSecureNote(noteText);
    } catch (error) {
      return {
        success: false,
        error: `Encryption failed: ${error}`,
      };
    }
  }

  /**
   * Decrypt and retrieve a secure note
   * @param noteId Note identifier
   * @returns Operation result with decrypted text
   */
  decryptSecureNote(noteId: string): OperationResult {
    try {
      return SMVCSecurityNative.decryptSecureNote(noteId);
    } catch (error) {
      return {
        success: false,
        error: `Decryption failed: ${error}`,
      };
    }
  }

  /**
   * List all secure note IDs
   * @returns Array of note metadata
   */
  listSecureNotes(): Array<{id: string; timestamp: number}> {
    try {
      const json = SMVCSecurityNative.listSecureNotes();
      return JSON.parse(json);
    } catch (error) {
      console.error('[SMVC] listSecureNotes error:', error);
      return [];
    }
  }

  // ============================================================================
  // Transaction History (Step 5)
  // ============================================================================

  /**
   * Get all transactions from the secure ledger
   * @returns Array of transactions
   */
  getTransactionHistory(): Transaction[] {
    try {
      const json = SMVCSecurityNative.getTransactionHistory();
      return JSON.parse(json);
    } catch (error) {
      console.error('[SMVC] getTransactionHistory error:', error);
      return [];
    }
  }

  /**
   * Get a specific transaction by ID
   * @param transactionId Transaction identifier
   * @returns Transaction or null if not found
   */
  getTransaction(transactionId: string): Transaction | null {
    try {
      const json = SMVCSecurityNative.getTransaction(transactionId);
      return json ? JSON.parse(json) : null;
    } catch (error) {
      console.error('[SMVC] getTransaction error:', error);
      return null;
    }
  }

  // ============================================================================
  // Security Hardening (Step 9)
  // ============================================================================

  /**
   * Check if device is jailbroken/rooted
   * @returns true if device security is compromised
   */
  isDeviceCompromised(): boolean {
    try {
      return SMVCSecurityNative.isDeviceCompromised();
    } catch (error) {
      console.error('[SMVC] isDeviceCompromised error:', error);
      return false;
    }
  }

  /**
   * Get device security capabilities
   * @returns Security capabilities object
   */
  getSecurityCapabilities(): SecurityCapabilities {
    try {
      const json = SMVCSecurityNative.getSecurityCapabilities();
      return JSON.parse(json);
    } catch (error) {
      console.error('[SMVC] getSecurityCapabilities error:', error);
      return {
        hasSecureEnclave: false,
        hasTEE: false,
        hasStrongBox: false,
        hasBiometrics: false,
        secureEnclaveType: 'Unknown',
      };
    }
  }

  // ============================================================================
  // Utility Methods
  // ============================================================================

  /**
   * Convert dollars to cents (avoids floating point precision issues)
   * @param dollars Amount in dollars
   * @returns Amount in cents
   */
  dollarsToCents(dollars: number): number {
    return Math.round(dollars * 100);
  }

  /**
   * Convert cents to dollars
   * @param cents Amount in cents
   * @returns Amount in dollars
   */
  centsToDollars(cents: number): number {
    return cents / 100;
  }
}

// Export singleton instance
export default new SMVCSecurity();
