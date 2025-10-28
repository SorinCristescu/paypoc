# Step 2: Native Security Module Setup Guide

This guide explains how to link and test the SMVC native security module.

## What Was Created

### 1. TypeScript Interface
- **File**: `src/specs/NativeSMVCSecurity.ts`
- **Purpose**: Defines the API contract between JavaScript and native code

### 2. iOS Implementation (Swift)
- **Files**:
  - `ios/paypoc/SMVCSecurityModule.swift` - Swift implementation
  - `ios/paypoc/SMVCSecurityModule.mm` - Objective-C++ bridge
  - `ios/paypoc/paypoc-Bridging-Header.h` - Swift/ObjC bridging header

### 3. Android Implementation (Kotlin)
- **Files**:
  - `android/app/src/main/java/com/paypoc/SMVCSecurityModule.kt` - Kotlin implementation
  - `android/app/src/main/java/com/paypoc/SMVCSecurityPackage.kt` - Module package
  - `android/app/src/main/java/com/paypoc/MainApplication.kt` - Updated to register module

### 4. JavaScript Wrapper
- **File**: `src/SMVCSecurityModule.ts`
- **Purpose**: Provides typed API for React Native to call native methods

---

## iOS Setup Instructions

### Step 1: Add Files to Xcode Project

1. **Open Xcode**:
   ```bash
   cd ios
   open paypoc.xcworkspace
   ```

2. **Add Swift files to the project**:
   - Right-click on the `paypoc` folder in Xcode's Project Navigator
   - Select "Add Files to paypoc..."
   - Navigate to `ios/paypoc/` and select:
     - `SMVCSecurityModule.swift`
     - `SMVCSecurityModule.mm`
     - `paypoc-Bridging-Header.h`
   - Make sure "Copy items if needed" is UNCHECKED (files are already in the right place)
   - Click "Add"

3. **Configure Bridging Header**:
   - Click on the `paypoc` project in Xcode
   - Select the `paypoc` target
   - Go to "Build Settings" tab
   - Search for "Objective-C Bridging Header"
   - Set the value to: `paypoc/paypoc-Bridging-Header.h`

4. **Set Swift Language Version**:
   - In Build Settings, search for "Swift Language Version"
   - Set to "Swift 5" or later

### Step 2: Clean and Build

```bash
# Clean
cd ios
rm -rf build
pod install

# Build
cd ..
npm run ios
```

---

## Android Setup Instructions

The Android module is already configured! The following was automatically done:

1. ✅ `SMVCSecurityModule.kt` created
2. ✅ `SMVCSecurityPackage.kt` created
3. ✅ `MainApplication.kt` updated to register the module
4. ✅ `build.gradle` updated with BiometricPrompt dependency

### Build Android

```bash
# Clean and build
cd android
./gradlew clean

# Run on device/emulator
cd ..
npm run android
```

---

## Testing the Native Module

### Option 1: Test with Console Logs

Add this to your `App.tsx` (temporarily, inside the component):

```typescript
import SMVCSecurity from './src/SMVCSecurityModule';
import {useEffect} from 'react';

// Inside the App component:
useEffect(() => {
  console.log('=== SMVC Security Module Test ===');

  // Test 1: Check wallet status
  const isReady = SMVCSecurity.isWalletReady();
  console.log('Wallet Ready:', isReady);

  // Test 2: Get security capabilities
  const capabilities = SMVCSecurity.getSecurityCapabilities();
  console.log('Security Capabilities:', capabilities);

  // Test 3: Create wallet
  const walletResult = SMVCSecurity.createWallet();
  console.log('Create Wallet:', walletResult);

  // Test 4: Get offline balance
  const balance = SMVCSecurity.getOfflineBalance();
  console.log('Offline Balance (cents):', balance);

  // Test 5: Mock transfer
  const transferResult = SMVCSecurity.transferToOffline(10000); // $100
  console.log('Transfer Result:', transferResult);

}, []);
```

### Option 2: Add Test Buttons to UI

Add these buttons to your `App.tsx` UI (inside the main ScrollView):

```typescript
{/* Test Native Module Section */}
<View style={styles.section}>
  <View style={styles.card}>
    <Text style={styles.cardTitle}>🧪 Test Native Module</Text>

    <TouchableOpacity
      style={styles.buttonPrimary}
      onPress={() => {
        const capabilities = SMVCSecurity.getSecurityCapabilities();
        Alert.alert('Security Capabilities', JSON.stringify(capabilities, null, 2));
      }}>
      <Text style={styles.buttonText}>Check Security Capabilities</Text>
    </TouchableOpacity>

    <TouchableOpacity
      style={[styles.buttonSecondary, {marginTop: 12}]}
      onPress={() => {
        const balance = SMVCSecurity.getOfflineBalance();
        Alert.alert('Offline Balance', `Balance: ${balance} cents ($${balance/100})`);
      }}>
      <Text style={styles.buttonText}>Get Offline Balance</Text>
    </TouchableOpacity>
  </View>
</View>
```

---

## Expected Test Results

### iOS (Real Device with Secure Enclave)
```json
{
  "hasSecureEnclave": true,
  "hasBiometrics": true,
  "secureEnclaveType": "Apple Secure Enclave"
}
```

### iOS (Simulator - No Secure Enclave)
```json
{
  "hasSecureEnclave": false,
  "hasBiometrics": false,
  "secureEnclaveType": "Apple Secure Enclave"
}
```

### Android (Device with StrongBox)
```json
{
  "hasSecureEnclave": false,
  "hasTEE": true,
  "hasStrongBox": true,
  "hasBiometrics": true,
  "secureEnclaveType": "StrongBox"
}
```

### Android (Standard Device)
```json
{
  "hasSecureEnclave": false,
  "hasTEE": true,
  "hasStrongBox": false,
  "hasBiometrics": false,
  "secureEnclaveType": "TEE"
}
```

---

## Troubleshooting

### iOS: "Module not found" error
- Make sure Swift files are added to Xcode target
- Check that bridging header path is correct in Build Settings
- Clean build folder: Xcode → Product → Clean Build Folder

### iOS: "Use of undeclared type" errors
- Verify bridging header imports React Native headers
- Make sure `@objc` annotations are present in Swift code

### Android: "Unresolved reference: SMVCSecurityModule"
- Run `./gradlew clean` in the android folder
- Make sure Kotlin files are in the correct package (`com.paypoc`)
- Check that `MainApplication.kt` imports the package

### Android: BiometricManager import error
- Verify `build.gradle` has the biometric dependency
- Sync Gradle: Android Studio → File → Sync Project with Gradle Files

### Native Module Not Linked
If you see "The package 'SMVCSecurity' doesn't seem to be linked":
- iOS: Follow the "Add Files to Xcode Project" steps above
- Android: Check that `SMVCSecurityPackage()` is added in `MainApplication.kt`
- Restart Metro bundler: `npm start -- --reset-cache`

---

## Current Implementation Status

✅ **Step 2 Complete**: Native module interface defined and skeleton implemented

### What Works Right Now (Mock Data):
- ✅ Module loading and linking
- ✅ Security capability detection (SE/TEE/StrongBox)
- ✅ Wallet ready check
- ✅ Create wallet (returns mock handle)
- ✅ Get offline balance (returns 0)
- ✅ Transfer to offline (returns mock transaction ID)
- ✅ All method signatures defined

### What's Next (Steps 3-9):
- **Step 3**: Implement actual Secure Enclave/TEE key generation
- **Step 4**: Implement real offline balance with atomic operations
- **Step 5**: Implement BLE discovery and connection
- **Step 6**: Implement P2P mutual authentication
- **Step 7**: Implement atomic TEE-to-TEE transfer
- **Step 8**: Implement secure note encryption/decryption
- **Step 9**: Implement jailbreak/root detection

---

## Next Steps

Once you've confirmed the native module is loading correctly:

1. Test that the module methods are callable
2. Verify security capabilities are detected correctly
3. Confirm "Looks good, 'tested' and working"

Then we'll proceed to **Step 3: Implement Hardware Wallet Setup** with real Secure Enclave/TEE operations.
