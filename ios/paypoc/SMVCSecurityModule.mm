//
//  SMVCSecurityModule.mm
//  paypoc
//
//  TurboModule Bridge for SMVCSecurityModule
//  This file connects the Swift implementation to React Native's TurboModule system
//

#import <React/RCTBridgeModule.h>
#import <React/RCTUtils.h>

/**
 * Register the native module with React Native
 */
@interface RCT_EXTERN_MODULE(SMVCSecurityModule, NSObject)

// MARK: - Wallet Initialization (Step 3)

RCT_EXTERN_METHOD(isWalletReady)
RCT_EXTERN_METHOD(createWallet)
RCT_EXTERN_METHOD(getDevicePublicKey)

// MARK: - Offline Balance (Step 4)

RCT_EXTERN_METHOD(getOfflineBalance)
RCT_EXTERN_METHOD(transferToOffline:(nonnull NSNumber *)amountCents)

// MARK: - P2P Transfer (Steps 5-7)

RCT_EXTERN_METHOD(startP2PSend:(nonnull NSNumber *)amountCents)
RCT_EXTERN_METHOD(startP2PReceive)
RCT_EXTERN_METHOD(cancelP2PTransfer)

// MARK: - Secure Notes (Step 8)

RCT_EXTERN_METHOD(encryptSecureNote:(NSString *)noteText)
RCT_EXTERN_METHOD(decryptSecureNote:(NSString *)noteId)
RCT_EXTERN_METHOD(listSecureNotes)

// MARK: - Transaction History (Step 5)

RCT_EXTERN_METHOD(getTransactionHistory)
RCT_EXTERN_METHOD(getTransaction:(NSString *)transactionId)

// MARK: - Security Hardening (Step 9)

RCT_EXTERN_METHOD(isDeviceCompromised)
RCT_EXTERN_METHOD(getSecurityCapabilities)

@end
