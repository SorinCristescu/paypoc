/**
 * SMVCSecurityModule - Native Module Specification
 *
 * This is the API contract between JavaScript and the native security layer.
 * All cryptographic operations, TEE/SE interactions, and sensitive logic
 * are implemented in native code (Swift/Kotlin).
 *
 * Security Model:
 * - JavaScript layer NEVER has access to raw keys or seeds
 * - All key operations return opaque handles (strings)
 * - All sensitive data is encrypted before crossing the bridge
 * - Balance counters are maintained in TEE-protected storage
 *
 * @format
 */

import type {TurboModule} from 'react-native';
import {TurboModuleRegistry} from 'react-native';

/**
 * Result type for operations that can fail
 */
export interface OperationResult {
  success: boolean;
  error?: string;
  data?: string; // JSON-encoded data for complex return types
}

/**
 * Transaction record structure
 */
export interface NativeTransaction {
  id: string;
  type: 'OFFLINE_FUND' | 'P2P_SEND' | 'P2P_RECEIVE';
  amount: number;
  timestamp: number; // Unix timestamp
  status: string;
  peer?: string;
  signature?: string; // TEE-signed transaction proof
}

/**
 * SMVCSecurity Native Module Interface
 *
 * All methods are synchronous where possible for better performance.
 * Async operations (BLE, network) will use callbacks/promises.
 */
export interface Spec extends TurboModule {
  // ============================================================================
  // STEP 3: Wallet Initialization (F-01, Story 1)
  // ============================================================================

  /**
   * Check if the hardware wallet is initialized and ready.
   *
   * @returns true if wallet exists and is accessible via SE/TEE
   */
  isWalletReady(): boolean;

  /**
   * Create a new hardware-backed wallet.
   *
   * This generates:
   * - A master seed in Secure Enclave (iOS) or TEE KeyStore (Android)
   * - An offline balance counter (initialized to 0)
   * - A device attestation key pair
   *
   * The seed NEVER leaves the secure hardware.
   *
   * @returns OperationResult with wallet handle (opaque reference)
   */
  createWallet(): OperationResult;

  /**
   * Get the device attestation public key (for P2P authentication).
   *
   * @returns Base64-encoded public key (safe to share)
   */
  getDevicePublicKey(): string;

  // ============================================================================
  // STEP 4: Offline Balance Management (F-03, Story 2)
  // ============================================================================

  /**
   * Get the current offline balance.
   *
   * This value is stored in TEE-protected memory and can only be
   * modified through atomic operations.
   *
   * @returns Balance in cents (to avoid floating point precision issues)
   */
  getOfflineBalance(): number;

  /**
   * Transfer funds from online balance to offline balance.
   *
   * This is a one-way operation that:
   * 1. Decrements the online balance (app-level state)
   * 2. Atomically increments the TEE-protected offline counter
   * 3. Logs the transaction in the secure ledger
   *
   * @param amountCents - Amount to transfer in cents
   * @returns OperationResult with transaction ID
   */
  transferToOffline(amountCents: number): OperationResult;

  // ============================================================================
  // STEP 5-7: P2P Transfer (F-04, Stories 3-4)
  // ============================================================================

  /**
   * Initiate a P2P payment as sender.
   *
   * This will:
   * 1. Start BLE advertising with device public key
   * 2. Wait for receiver to connect
   * 3. Perform mutual TEE-based authentication
   * 4. Execute atomic transfer (decrement sender, increment receiver)
   *
   * @param amountCents - Amount to send in cents
   * @param callback - Called with progress updates and final result
   */
  startP2PSend(amountCents: number): void;

  /**
   * Initiate P2P payment as receiver.
   *
   * This will:
   * 1. Start BLE scanning for nearby senders
   * 2. Connect to selected sender
   * 3. Perform mutual TEE-based authentication
   * 4. Execute atomic transfer
   *
   * @param callback - Called with discovered devices and final result
   */
  startP2PReceive(): void;

  /**
   * Cancel an ongoing P2P transfer.
   */
  cancelP2PTransfer(): void;

  // ============================================================================
  // STEP 8: Secure Data Storage (Story 5)
  // ============================================================================

  /**
   * Encrypt and store a secure note in TEE-protected storage.
   *
   * The note is encrypted using a key derived from the SE/TEE master seed.
   *
   * @param noteText - Plain text note
   * @returns OperationResult with note ID
   */
  encryptSecureNote(noteText: string): OperationResult;

  /**
   * Decrypt and retrieve a secure note.
   *
   * @param noteId - Note identifier
   * @returns OperationResult with decrypted note text in data field
   */
  decryptSecureNote(noteId: string): OperationResult;

  /**
   * List all secure note IDs (metadata only, not decrypted content).
   *
   * @returns JSON array of note IDs with timestamps
   */
  listSecureNotes(): string;

  // ============================================================================
  // STEP 5: Transaction History (F-05)
  // ============================================================================

  /**
   * Get all transactions from the TEE-protected ledger.
   *
   * @returns JSON-encoded array of NativeTransaction objects
   */
  getTransactionHistory(): string;

  /**
   * Get a specific transaction by ID.
   *
   * @param transactionId - Transaction identifier
   * @returns JSON-encoded NativeTransaction or null
   */
  getTransaction(transactionId: string): string | null;

  // ============================================================================
  // STEP 9: Security Hardening (NFR)
  // ============================================================================

  /**
   * Check if the device is jailbroken/rooted.
   *
   * @returns true if device integrity is compromised
   */
  isDeviceCompromised(): boolean;

  /**
   * Check if the device supports hardware-backed keystore (SE/TEE).
   *
   * @returns Object with capability flags
   */
  getSecurityCapabilities(): string; // JSON: {hasSecureEnclave: bool, hasTEE: bool, hasStrongBox: bool}
}

/**
 * Export the TurboModule
 */
export default TurboModuleRegistry.getEnforcing<Spec>('SMVCSecurity');
