# Step 3: Hardware Wallet Setup - Implementation Complete

This document describes the **real cryptographic implementation** of hardware-backed wallet creation for the SMVC app.

---

## What Was Implemented

### iOS: Secure Enclave Integration ✅

**File**: `ios/paypoc/SMVCSecurityModule.swift`

#### Real Cryptographic Operations:

1. **Master Key Generation**
   - **Algorithm**: ECDSA P-256 (Elliptic Curve Digital Signature Algorithm)
   - **Location**: Generated **inside** Secure Enclave
   - **Security**: Keys **never leave** the Secure Enclave chip
   - **Access Control**: Requires biometric (Face ID/Touch ID) or device passcode
   - **Storage**: Private key stays in SE, only opaque reference in Keychain

2. **Attestation Key Pair**
   - **Purpose**: P2P device authentication (Step 6)
   - **Algorithm**: ECDSA P-256 in Secure Enclave
   - **Access**: No biometric required (for BLE discovery)
   - **Export**: Public key can be shared, private key stays in SE

3. **Offline Balance Initialization**
   - **Storage**: Encrypted Keychain
   - **Initial Value**: 0 cents (Int64)
   - **Protection**: Only accessible when device is unlocked

4. **Wallet Metadata**
   - Wallet ID (UUID)
   - Creation timestamp
   - Public key (Base64-encoded)
   - Security type: "Apple Secure Enclave"
   - Key algorithm: "ECDSA P-256"

#### Key Functions:

```swift
// Check if wallet exists
func isWalletReady() -> Bool

// Create new SE-backed wallet
func createWallet() -> NSDictionary

// Get device public key for P2P auth
func getDevicePublicKey() -> String

// Read offline balance
func getOfflineBalance() -> NSNumber
```

#### Security Properties:

- ✅ Private keys generated in SE, never exported
- ✅ Biometric authentication required for master key
- ✅ Keys bound to device (can't be copied to another iPhone)
- ✅ Balance stored in secure Keychain
- ✅ Automatically protected by iOS Keychain encryption

---

### Android: TEE/StrongBox Integration ✅

**File**: `android/app/src/main/java/com/paypoc/SMVCSecurityModule.kt`

#### Real Cryptographic Operations:

1. **Master Key Generation**
   - **Algorithm**: RSA-2048
   - **Location**: Android KeyStore (hardware-backed)
   - **Security**: Private key stored in TEE/StrongBox
   - **StrongBox**: Uses dedicated HSM chip when available (Pixel 3+, Samsung S9+)
   - **Fallback**: Uses TEE if StrongBox unavailable
   - **Access Control**: Requires biometric or PIN (5-minute validity)

2. **Attestation Key Pair**
   - **Purpose**: P2P device authentication (Step 6)
   - **Algorithm**: RSA-2048 in KeyStore
   - **Access**: No authentication required (for BLE discovery)
   - **Export**: Public key can be shared

3. **Encrypted Storage**
   - **Library**: `androidx.security:security-crypto` (Jetpack Security)
   - **Implementation**: EncryptedSharedPreferences
   - **Encryption**: AES256-GCM
   - **Key Wrapping**: MasterKey backed by Android KeyStore

4. **Wallet Metadata**
   - Wallet ID (UUID)
   - Creation timestamp
   - Public key (Base64-encoded)
   - Security type: "StrongBox" or "TEE"
   - Key algorithm: "RSA-2048"

#### Key Functions:

```kotlin
// Check if wallet exists
fun isWalletReady(): Boolean

// Create new TEE/StrongBox-backed wallet
fun createWallet(): WritableMap

// Get device public key for P2P auth
fun getDevicePublicKey(): String

// Read offline balance
fun getOfflineBalance(): Int
```

#### Security Properties:

- ✅ Private keys generated in TEE/StrongBox, never exported
- ✅ User authentication required for master key (biometric/PIN)
- ✅ Keys bound to device hardware
- ✅ Balance stored in EncryptedSharedPreferences
- ✅ Automatic key rotation on app reinstall

---

## Security Architecture

### Zero-Trust Model Enforcement

```
┌─────────────────────────────────────────┐
│   React Native JavaScript Layer         │
│   (UNTRUSTED)                           │
│                                         │
│   - Opaque key references only          │
│   - Encrypted data only                 │
│   - No raw keys or seeds                │
└─────────────────────────────────────────┘
               ▼
      Native Module Bridge
               ▼
┌─────────────────────────────────────────┐
│   Native Security Layer (Swift/Kotlin)  │
│   (TRUSTED)                             │
│                                         │
│   iOS                   Android         │
│   ├─ Secure Enclave    ├─ StrongBox    │
│   ├─ ECDSA P-256       ├─ RSA-2048     │
│   └─ Keychain          └─ KeyStore     │
└─────────────────────────────────────────┘
               ▼
┌─────────────────────────────────────────┐
│   Hardware Security Module              │
│   (TEE / Secure Enclave / StrongBox)    │
│                                         │
│   - Private keys never leave HW         │
│   - Cryptographic operations in HW      │
│   - Tamper-resistant                    │
└─────────────────────────────────────────┘
```

---

## Testing Step 3

### Prerequisites

- **iOS**: Physical device with Secure Enclave (iPhone 5s or later)
  - Simulator will fail (no SE available)
- **Android**: Physical device with Android 6.0+ (Marshmallow)
  - StrongBox requires Android 9.0+ with compatible hardware

### Test Plan

#### 1. Check Security Capabilities

Add this test to your `App.tsx`:

```typescript
import {useEffect} from 'react';
import SMVCSecurity from './src/SMVCSecurityModule';

useEffect(() => {
  console.log('=== Step 3: Testing Wallet Creation ===');

  // Test 1: Check device capabilities
  const caps = SMVCSecurity.getSecurityCapabilities();
  console.log('Security Capabilities:', caps);

  // Expected iOS (real device):
  // {hasSecureEnclave: true, hasBiometrics: true, secureEnclaveType: "Apple Secure Enclave"}

  // Expected Android (StrongBox device):
  // {hasTEE: true, hasStrongBox: true, hasBiometrics: true, secureEnclaveType: "StrongBox"}
}, []);
```

#### 2. Create Wallet

```typescript
const handleCreateWallet = () => {
  console.log('Creating wallet...');

  const result = SMVCSecurity.createWallet();
  console.log('Wallet Creation Result:', result);

  if (result.success) {
    const data = JSON.parse(result.data || '{}');
    console.log('✅ Wallet ID:', data.walletId);
    console.log('✅ Public Key:', data.publicKey);

    Alert.alert('Wallet Created', `Wallet ID: ${data.walletId.substring(0, 8)}...`);
  } else {
    console.error('❌ Wallet creation failed:', result.error);
    Alert.alert('Error', result.error || 'Unknown error');
  }
};
```

#### 3. Verify Wallet Exists

```typescript
const handleCheckWallet = () => {
  const isReady = SMVCSecurity.isWalletReady();
  console.log('Wallet Ready:', isReady);

  Alert.alert('Wallet Status', isReady ? '✅ Wallet Exists' : '❌ No Wallet Found');
};
```

#### 4. Get Device Public Key

```typescript
const handleGetPublicKey = () => {
  const publicKey = SMVCSecurity.getDevicePublicKey();
  console.log('Device Public Key:', publicKey);

  if (publicKey) {
    Alert.alert('Public Key', publicKey.substring(0, 50) + '...');
  } else {
    Alert.alert('Error', 'No public key found. Create wallet first.');
  }
};
```

### Expected Results

#### iOS (Physical Device):

1. **Security Capabilities**:
   ```json
   {
     "hasSecureEnclave": true,
     "hasBiometrics": true,
     "secureEnclaveType": "Apple Secure Enclave",
     "keyAlgorithm": "ECDSA P-256"
   }
   ```

2. **Wallet Creation**:
   - You may see biometric prompt (Face ID/Touch ID)
   - Success response with wallet ID and public key
   - Console log: `[SMVC] ✅ Wallet created successfully in Secure Enclave`

3. **isWalletReady**: Returns `true` after creation

4. **getDevicePublicKey**: Returns Base64-encoded P-256 public key (91 characters)

#### Android (StrongBox Device, e.g., Pixel 6):

1. **Security Capabilities**:
   ```json
   {
     "hasSecureEnclave": false,
     "hasTEE": true,
     "hasStrongBox": true,
     "hasBiometrics": true,
     "secureEnclaveType": "StrongBox",
     "keyAlgorithm": "RSA-2048"
   }
   ```

2. **Wallet Creation**:
   - Success response with wallet ID and public key
   - Logcat: `D/SMVC: ✅ Wallet created successfully with StrongBox`

3. **isWalletReady**: Returns `true` after creation

4. **getDevicePublicKey**: Returns Base64-encoded RSA-2048 public key (~392 characters)

---

## Building and Running

### iOS

```bash
# Clean build
cd ios
rm -rf build Pods Podfile.lock
pod install

# Run on device (NOT simulator)
cd ..
npm run ios -- --device "Your iPhone Name"
```

**Important**: Must use physical device. Simulator will return:
```
error: "Secure Enclave not available on this device. Use a physical device (iPhone 5s or later)."
```

### Android

```bash
# Sync Gradle
cd android
./gradlew clean

# Run on device
cd ..
npm run android
```

---

## Troubleshooting

### iOS

**Error: "Secure Enclave not available"**
- ✅ **Solution**: Use a physical iPhone 5s or later. Simulator doesn't have SE.

**Error: "Failed to generate Secure Enclave key"**
- ✅ Check device has passcode or biometric set up
- ✅ Ensure app has LocalAuthentication permissions
- ✅ Try restarting the device

**Biometric Prompt Doesn't Appear**
- This is expected on first wallet creation
- Biometric is required when *using* the master key (Steps 4-7)

### Android

**Error: "TEE/StrongBox not available"**
- ✅ Device must run Android 6.0+ (Marshmallow)
- ✅ Most modern devices have TEE
- ✅ StrongBox requires Android 9.0+ with compatible hardware

**Error: "Failed to generate master key pair"**
- ✅ Check Logcat for details: `adb logcat | grep SMVC`
- ✅ Try removing `requireAuth` flag temporarily for testing
- ✅ Ensure device has lock screen enabled

**EncryptedSharedPreferences Error**
- ✅ Verify `androidx.security:security-crypto` dependency in `build.gradle`
- ✅ Run `./gradlew clean` and rebuild

---

## What's Next: Step 4

Step 3 created the hardware wallet. **Step 4** will implement:

1. **Atomic Balance Operations**
   - Increment offline balance in TEE-protected storage
   - Sign balance updates with SE/TEE keys
   - Prevent double-spending

2. **Transaction Logging**
   - Append-only ledger in secure storage
   - Each transaction signed by SE/TEE
   - Immutable audit trail

3. **Balance Verification**
   - Cryptographic proof of balance
   - Verify signatures on all transactions
   - Detect tampering

---

## Confirmation Checklist

Before proceeding to Step 4, confirm:

- [ ] iOS: Wallet creation works on physical device
- [ ] iOS: `isWalletReady()` returns `true` after creation
- [ ] iOS: Public key can be retrieved
- [ ] Android: Wallet creation works (TEE or StrongBox)
- [ ] Android: `isWalletReady()` returns `true` after creation
- [ ] Android: Public key can be retrieved
- [ ] Understand that keys **never leave** hardware
- [ ] Understand JavaScript only has **opaque references**

**Ready to proceed?** Reply with: "Step 3 tested and confirmed" or "Looks good, proceed to Step 4"
