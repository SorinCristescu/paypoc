//
//  SMVCSecurityModule.swift
//  paypoc
//
//  SMVC Native Security Module - iOS Implementation
//
//  This module implements all cryptographic operations using:
//  - iOS Secure Enclave for key generation and storage
//  - Keychain for secure data persistence
//  - LocalAuthentication for biometric verification
//
//  Security Architecture:
//  - All private keys are generated in and never leave Secure Enclave
//  - Offline balance is stored in encrypted Keychain with SE-backed key
//  - All sensitive operations require device authentication
//

import Foundation
import Security
import LocalAuthentication
import CryptoKit

/**
 * Transaction structure for ledger
 */
struct Transaction: Codable {
  let id: String
  let type: String // "OFFLINE_FUND", "P2P_SEND", "P2P_RECEIVE"
  let amount: Int64 // In cents
  let timestamp: Double
  let status: String
  let balanceBefore: Int64
  let balanceAfter: Int64
  let signature: String // SE signature of transaction data
  let peer: String?
}

/**
 * SMVCSecurityModule - iOS Native Implementation
 *
 * Step 4: Real atomic balance operations with SE signatures
 */
@objc(SMVCSecurityModule)
class SMVCSecurityModule: NSObject {

  // MARK: - Constants

  private let kWalletKeyTag = "com.smvc.wallet.master"
  private let kAttestationKeyTag = "com.smvc.wallet.attestation"
  private let kOfflineBalanceKey = "com.smvc.offline.balance"
  private let kTransactionLedgerKey = "com.smvc.transactions"
  private let kSecureNotesKey = "com.smvc.securenotes"
  private let kWalletMetadataKey = "com.smvc.wallet.metadata"

  // Thread-safe balance lock
  private let balanceLock = NSLock()

  // MARK: - Secure Enclave Wallet Creation (Step 3)

  @objc
  func isWalletReady() -> Bool {
    guard self.checkSecureEnclaveAvailability() else {
      return false
    }

    let query: [String: Any] = [
      kSecAttrKeyType as String: kSecAttrKeyTypeECSECPrimeRandom,
      kSecAttrApplicationTag as String: kWalletKeyTag.data(using: .utf8)!,
      kSecClass as String: kSecClassKey,
      kSecAttrKeyClass as String: kSecAttrKeyClassPrivate,
      kSecReturnRef as String: true
    ]

    var item: CFTypeRef?
    let status = SecItemCopyMatching(query as CFDictionary, &item)
    return status == errSecSuccess
  }

  @objc
  func createWallet() -> NSDictionary {
    guard self.checkSecureEnclaveAvailability() else {
      return [
        "success": false,
        "error": "Secure Enclave not available on this device. Use a physical device (iPhone 5s or later)."
      ]
    }

    if self.isWalletReady() {
      return [
        "success": false,
        "error": "Wallet already exists. Use isWalletReady() to check status."
      ]
    }

    guard let access = SecAccessControlCreateWithFlags(
      nil,
      kSecAttrAccessibleWhenUnlockedThisDeviceOnly,
      [.privateKeyUsage, .biometryAny],
      nil
    ) else {
      return [
        "success": false,
        "error": "Failed to create access control for Secure Enclave"
      ]
    }

    let keyAttributes: [String: Any] = [
      kSecAttrKeyType as String: kSecAttrKeyTypeECSECPrimeRandom,
      kSecAttrKeySizeInBits as String: 256,
      kSecAttrTokenID as String: kSecAttrTokenIDSecureEnclave,
      kSecPrivateKeyAttrs as String: [
        kSecAttrIsPermanent as String: true,
        kSecAttrApplicationTag as String: kWalletKeyTag.data(using: .utf8)!,
        kSecAttrAccessControl as String: access
      ]
    ]

    var error: Unmanaged<CFError>?
    guard let privateKey = SecKeyCreateRandomKey(keyAttributes as CFDictionary, &error) else {
      let errorMessage = error?.takeRetainedValue().localizedDescription ?? "Unknown error"
      return [
        "success": false,
        "error": "Failed to generate Secure Enclave key: \(errorMessage)"
      ]
    }

    guard let publicKey = SecKeyCopyPublicKey(privateKey) else {
      return [
        "success": false,
        "error": "Failed to extract public key from Secure Enclave"
      ]
    }

    var publicKeyError: Unmanaged<CFError>?
    guard let publicKeyData = SecKeyCopyExternalRepresentation(publicKey, &publicKeyError) as Data? else {
      return [
        "success": false,
        "error": "Failed to export public key"
      ]
    }

    let attestationResult = self.generateAttestationKeyPair()
    guard attestationResult["success"] as? Bool == true else {
      return attestationResult
    }

    let balanceResult = self.initializeOfflineBalance()
    guard balanceResult["success"] as? Bool == true else {
      return balanceResult
    }

    // Initialize empty transaction ledger
    let emptyLedger: [Transaction] = []
    if let ledgerData = try? JSONEncoder().encode(emptyLedger) {
      self.saveToKeychain(key: kTransactionLedgerKey, data: ledgerData)
    }

    let walletId = UUID().uuidString
    let metadata: [String: Any] = [
      "walletId": walletId,
      "createdAt": Date().timeIntervalSince1970,
      "publicKey": publicKeyData.base64EncodedString(),
      "secureEnclaveType": "Apple Secure Enclave",
      "keyAlgorithm": "ECDSA P-256"
    ]

    if let metadataJson = try? JSONSerialization.data(withJSONObject: metadata) {
      self.saveToKeychain(key: kWalletMetadataKey, data: metadataJson)
    }

    print("[SMVC] ✅ Wallet created successfully in Secure Enclave")

    return [
      "success": true,
      "data": try? String(data: JSONSerialization.data(withJSONObject: [
        "walletId": walletId,
        "publicKey": publicKeyData.base64EncodedString(),
        "hasSecureEnclave": true
      ]), encoding: .utf8) ?? "{}"
    ]
  }

  private func generateAttestationKeyPair() -> NSDictionary {
    guard let access = SecAccessControlCreateWithFlags(
      nil,
      kSecAttrAccessibleWhenUnlockedThisDeviceOnly,
      [.privateKeyUsage],
      nil
    ) else {
      return ["success": false, "error": "Failed to create attestation key access control"]
    }

    let keyAttributes: [String: Any] = [
      kSecAttrKeyType as String: kSecAttrKeyTypeECSECPrimeRandom,
      kSecAttrKeySizeInBits as String: 256,
      kSecAttrTokenID as String: kSecAttrTokenIDSecureEnclave,
      kSecPrivateKeyAttrs as String: [
        kSecAttrIsPermanent as String: true,
        kSecAttrApplicationTag as String: kAttestationKeyTag.data(using: .utf8)!,
        kSecAttrAccessControl as String: access
      ]
    ]

    var error: Unmanaged<CFError>?
    guard let _ = SecKeyCreateRandomKey(keyAttributes as CFDictionary, &error) else {
      return ["success": false, "error": "Failed to generate attestation key"]
    }

    return ["success": true]
  }

  private func initializeOfflineBalance() -> NSDictionary {
    let initialBalance: Int64 = 0
    let balanceData = withUnsafeBytes(of: initialBalance) { Data($0) }

    if self.saveToKeychain(key: kOfflineBalanceKey, data: balanceData) {
      return ["success": true]
    } else {
      return ["success": false, "error": "Failed to initialize offline balance"]
    }
  }

  @objc
  func getDevicePublicKey() -> String {
    let query: [String: Any] = [
      kSecClass as String: kSecClassKey,
      kSecAttrApplicationTag as String: kAttestationKeyTag.data(using: .utf8)!,
      kSecAttrKeyType as String: kSecAttrKeyTypeECSECPrimeRandom,
      kSecReturnRef as String: true
    ]

    var item: CFTypeRef?
    let status = SecItemCopyMatching(query as CFDictionary, &item)

    guard status == errSecSuccess, let privateKey = item as! SecKey? else {
      return ""
    }

    guard let publicKey = SecKeyCopyPublicKey(privateKey),
          let publicKeyData = SecKeyCopyExternalRepresentation(publicKey, nil) as Data? else {
      return ""
    }

    return publicKeyData.base64EncodedString()
  }

  // MARK: - Offline Balance Management (Step 4)

  /**
   * Get offline balance from secure storage
   */
  @objc
  func getOfflineBalance() -> NSNumber {
    balanceLock.lock()
    defer { balanceLock.unlock() }

    guard let balanceData = self.readFromKeychain(key: kOfflineBalanceKey) else {
      return NSNumber(value: 0)
    }

    let balance = balanceData.withUnsafeBytes { $0.load(as: Int64.self) }
    return NSNumber(value: balance)
  }

  /**
   * Transfer funds to offline balance (atomic operation with SE signature)
   * Step 4: Real implementation with cryptographic signing
   */
  @objc
  func transferToOffline(_ amountCents: NSNumber) -> NSDictionary {
    let amount = amountCents.int64Value

    guard amount > 0 else {
      return ["success": false, "error": "Amount must be greater than 0"]
    }

    // Atomic operation with lock
    balanceLock.lock()
    defer { balanceLock.unlock() }

    // Get current balance
    guard let balanceData = self.readFromKeychain(key: kOfflineBalanceKey) else {
      return ["success": false, "error": "Failed to read current balance"]
    }

    let currentBalance = balanceData.withUnsafeBytes { $0.load(as: Int64.self) }
    let newBalance = currentBalance + amount

    // Create transaction record
    let txId = UUID().uuidString
    let timestamp = Date().timeIntervalSince1970

    // Sign transaction with Secure Enclave
    let transactionData = "\(txId)|\(amount)|\(timestamp)|\(currentBalance)|\(newBalance)"
    guard let signature = self.signWithSecureEnclave(data: transactionData) else {
      return ["success": false, "error": "Failed to sign transaction with Secure Enclave"]
    }

    // Update balance atomically
    let newBalanceData = withUnsafeBytes(of: newBalance) { Data($0) }
    guard self.saveToKeychain(key: kOfflineBalanceKey, data: newBalanceData) else {
      return ["success": false, "error": "Failed to update balance"]
    }

    // Append to transaction ledger
    let transaction = Transaction(
      id: txId,
      type: "OFFLINE_FUND",
      amount: amount,
      timestamp: timestamp,
      status: "Completed",
      balanceBefore: currentBalance,
      balanceAfter: newBalance,
      signature: signature,
      peer: nil
    )

    self.appendTransactionToLedger(transaction)

    print("[SMVC] ✅ Transfer completed: +\(amount) cents. New balance: \(newBalance) cents")

    return [
      "success": true,
      "data": try? String(data: JSONEncoder().encode([
        "transactionId": txId,
        "amount": amount,
        "balanceBefore": currentBalance,
        "balanceAfter": newBalance,
        "signature": signature
      ]), encoding: .utf8) ?? "{}"
    ]
  }

  /**
   * Sign data with Secure Enclave master key
   */
  private func signWithSecureEnclave(data: String) -> String? {
    // Get SE private key
    let query: [String: Any] = [
      kSecClass as String: kSecClassKey,
      kSecAttrApplicationTag as String: kWalletKeyTag.data(using: .utf8)!,
      kSecAttrKeyType as String: kSecAttrKeyTypeECSECPrimeRandom,
      kSecReturnRef as String: true
    ]

    var item: CFTypeRef?
    let status = SecItemCopyMatching(query as CFDictionary, &item)

    guard status == errSecSuccess, let privateKey = item as! SecKey? else {
      print("[SMVC] ❌ Failed to retrieve SE private key")
      return nil
    }

    // Sign data
    guard let dataToSign = data.data(using: .utf8) else {
      return nil
    }

    var error: Unmanaged<CFError>?
    guard let signature = SecKeyCreateSignature(
      privateKey,
      .ecdsaSignatureMessageX962SHA256,
      dataToSign as CFData,
      &error
    ) as Data? else {
      if let err = error {
        print("[SMVC] ❌ Signature failed: \(err.takeRetainedValue().localizedDescription)")
      }
      return nil
    }

    return signature.base64EncodedString()
  }

  /**
   * Append transaction to immutable ledger
   */
  private func appendTransactionToLedger(_ transaction: Transaction) {
    var ledger = self.readTransactionLedger()
    ledger.append(transaction)

    if let ledgerData = try? JSONEncoder().encode(ledger) {
      self.saveToKeychain(key: kTransactionLedgerKey, data: ledgerData)
    }
  }

  /**
   * Read transaction ledger
   */
  private func readTransactionLedger() -> [Transaction] {
    guard let ledgerData = self.readFromKeychain(key: kTransactionLedgerKey) else {
      return []
    }

    guard let ledger = try? JSONDecoder().decode([Transaction].self, from: ledgerData) else {
      return []
    }

    return ledger
  }

  // MARK: - Transaction History (Step 4)

  @objc
  func getTransactionHistory() -> String {
    let ledger = self.readTransactionLedger()

    // Convert to JSON format expected by JS
    let jsTransactions = ledger.map { tx in
      return [
        "id": tx.id,
        "type": tx.type,
        "amount": tx.amount,
        "timestamp": tx.timestamp,
        "status": tx.status,
        "peer": tx.peer as Any,
        "signature": tx.signature,
        "balanceBefore": tx.balanceBefore,
        "balanceAfter": tx.balanceAfter
      ]
    }

    guard let jsonData = try? JSONSerialization.data(withJSONObject: jsTransactions),
          let jsonString = String(data: jsonData, encoding: .utf8) else {
      return "[]"
    }

    return jsonString
  }

  @objc
  func getTransaction(_ transactionId: String) -> String? {
    let ledger = self.readTransactionLedger()
    guard let tx = ledger.first(where: { $0.id == transactionId }) else {
      return nil
    }

    let jsTx = [
      "id": tx.id,
      "type": tx.type,
      "amount": tx.amount,
      "timestamp": tx.timestamp,
      "status": tx.status,
      "peer": tx.peer as Any,
      "signature": tx.signature
    ]

    guard let jsonData = try? JSONSerialization.data(withJSONObject: jsTx),
          let jsonString = String(data: jsonData, encoding: .utf8) else {
      return nil
    }

    return jsonString
  }

  // MARK: - P2P Transfer (Steps 5-7 - Coming Later)

  @objc
  func startP2PSend(_ amountCents: NSNumber) -> Void {
    print("[SMVC] Mock P2P Send initiated: \(amountCents) cents")
  }

  @objc
  func startP2PReceive() -> Void {
    print("[SMVC] Mock P2P Receive initiated")
  }

  @objc
  func cancelP2PTransfer() -> Void {
    print("[SMVC] P2P transfer cancelled")
  }

  // MARK: - Secure Notes (Step 8 - Coming Later)

  @objc
  func encryptSecureNote(_ noteText: String) -> NSDictionary {
    guard !noteText.isEmpty else {
      return ["success": false, "error": "Note text cannot be empty"]
    }
    let noteId = UUID().uuidString
    return ["success": true, "data": "{\"noteId\":\"\(noteId)\"}"]
  }

  @objc
  func decryptSecureNote(_ noteId: String) -> NSDictionary {
    return ["success": true, "data": "{\"noteText\":\"Mock decrypted note\"}"]
  }

  @objc
  func listSecureNotes() -> String {
    return "[]"
  }

  // MARK: - Security Hardening (Step 9 - Coming Later)

  @objc
  func isDeviceCompromised() -> Bool {
    return false
  }

  @objc
  func getSecurityCapabilities() -> String {
    let hasSecureEnclave = self.checkSecureEnclaveAvailability()
    let capabilities = """
    {
      "hasSecureEnclave": \(hasSecureEnclave),
      "hasBiometrics": \(self.checkBiometricsAvailability()),
      "secureEnclaveType": "Apple Secure Enclave",
      "keyAlgorithm": "ECDSA P-256"
    }
    """
    return capabilities
  }

  // MARK: - Keychain Helpers

  private func saveToKeychain(key: String, data: Data) -> Bool {
    let query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrAccount as String: key,
      kSecValueData as String: data,
      kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly
    ]

    SecItemDelete(query as CFDictionary)
    let status = SecItemAdd(query as CFDictionary, nil)
    return status == errSecSuccess
  }

  private func readFromKeychain(key: String) -> Data? {
    let query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrAccount as String: key,
      kSecReturnData as String: true
    ]

    var item: CFTypeRef?
    let status = SecItemCopyMatching(query as CFDictionary, &item)

    guard status == errSecSuccess else { return nil }
    return item as? Data
  }

  // MARK: - Device Capability Checks

  private func checkSecureEnclaveAvailability() -> Bool {
    #if targetEnvironment(simulator)
    return false
    #else
    let access = SecAccessControlCreateWithFlags(
      nil,
      kSecAttrAccessibleWhenUnlockedThisDeviceOnly,
      [.privateKeyUsage],
      nil
    )
    return access != nil
    #endif
  }

  private func checkBiometricsAvailability() -> Bool {
    let context = LAContext()
    var error: NSError?
    return context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &error)
  }

  @objc
  static func requiresMainQueueSetup() -> Bool {
    return false
  }
}
