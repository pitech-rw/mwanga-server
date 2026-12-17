/** Stable API codes consumed by web `messages` catalogs (language-neutral). */

export const AuthCodes = {
  invalidResetToken: 'auth.invalidResetToken',
  passwordUpdated: 'auth.passwordUpdated',
  passwordResetEmailSent: 'auth.passwordResetEmailSent',
  profileNoFields: 'auth.profileNoFields',
  profileNoPassword: 'auth.profileNoPassword',
  profileCurrentPasswordRequired: 'auth.profileCurrentPasswordRequired',
  profileCurrentPasswordIncorrect: 'auth.profileCurrentPasswordIncorrect',
  profileDuplicateIdentity: 'auth.profileDuplicateIdentity',
  invalidCredentials: 'auth.invalidCredentials',
  roleNotProvisioned: 'auth.roleNotProvisioned',
} as const;

export const ErasureCodes = {
  alreadyErased: 'erasure.alreadyErased',
  requestNotFound: 'erasure.requestNotFound',
  requestNotConfirmable: 'erasure.requestNotConfirmable',
  staffRequiresApproval: 'erasure.staffRequiresApproval',
  confirmPasswordRequired: 'erasure.confirmPasswordRequired',
  confirmPasswordIncorrect: 'erasure.confirmPasswordIncorrect',
  openSwapInProgress: 'erasure.openSwapInProgress',
  walletBalanceRemaining: 'erasure.walletBalanceRemaining',
  forfeitureRequired: 'erasure.forfeitureRequired',
  cannotApproveOwnErasure: 'erasure.cannotApproveOwnErasure',
  adminFourEyesRequired: 'erasure.adminFourEyesRequired',
  activeRequestExists: 'erasure.activeRequestExists',
  cannotDeactivateSelf: 'erasure.cannotDeactivateSelf',
} as const;

export const UsersCodes = {
  riderRequiresOwner: 'users.riderRequiresOwner',
  ownerNotFound: 'users.ownerNotFound',
  cannotDeactivateSelf: 'users.cannotDeactivateSelf',
  duplicateIdentity: 'users.duplicateIdentity',
  userNotFound: 'users.userNotFound',
  swapperStationOnly: 'users.swapperStationOnly',
  stationNotFound: 'users.stationNotFound',
  inactiveAccount: 'users.inactiveAccount',
  reactivationRequiresPassword: 'users.reactivationRequiresPassword',
  inactiveCannotAssignOnCreate: 'users.inactiveCannotAssignOnCreate',
  inactiveMustReactivateFirst: 'users.inactiveMustReactivateFirst',
  mustBeRider: 'users.mustBeRider',
  riderAlreadyRegistered: 'users.riderAlreadyRegistered',
  adminAccountRequiresAdmin: 'users.adminAccountRequiresAdmin',
  cannotChangeOwnType: 'users.cannotChangeOwnType',
  customerAccountsOnly: 'users.customerAccountsOnly',
} as const;

export const OwnersCodes = {
  userNotFound: 'owners.userNotFound',
  portalUserMustBeOwner: 'owners.portalUserMustBeOwner',
  portalUserMustNotHaveOwnerId: 'owners.portalUserMustNotHaveOwnerId',
  duplicatePortalUser: 'owners.duplicatePortalUser',
  duplicateIdentity: 'owners.duplicateIdentity',
  riderNeedsAccount: 'owners.riderNeedsAccount',
  hasSales: 'owners.hasSales',
} as const;

export const WalletsCodes = {
  notEmptyOrHasHistory: 'wallets.notEmptyOrHasHistory',
  ownerNotFound: 'wallets.ownerNotFound',
  walletExists: 'wallets.walletExists',
} as const;

export const BikesCodes = {
  assignOwnerBeforeRider: 'bikes.assignOwnerBeforeRider',
  ownerNotFound: 'bikes.ownerNotFound',
  warehouseNoBatteryOnCreate: 'bikes.warehouseNoBatteryOnCreate',
  warehouseNoBattery: 'bikes.warehouseNoBattery',
  duplicateIdentity: 'bikes.duplicateIdentity',
  riderRequiresBattery: 'bikes.riderRequiresBattery',
  batteryViaSwapOnly: 'bikes.batteryViaSwapOnly',
} as const;

export const BatteriesCodes = {
  serialQueryRequired: 'batteries.serialQueryRequired',
  duplicateSerial: 'batteries.duplicateSerial',
  bikeAndStation: 'batteries.bikeAndStation',
  bikeHasDifferentBattery: 'batteries.bikeHasDifferentBattery',
  warehouseBikeInstall: 'batteries.warehouseBikeInstall',
  stationRequiresInventory: 'batteries.stationRequiresInventory',
  bikeViaSwapOnly: 'batteries.bikeViaSwapOnly',
  notAssignable: 'batteries.notAssignable',
  chargingRequiresStation: 'batteries.chargingRequiresStation',
  inUseRequiresBike: 'batteries.inUseRequiresBike',
} as const;

export const StationsCodes = {
  uniqueCodeFailed: 'stations.uniqueCodeFailed',
  duplicateCode: 'stations.duplicateCode',
  invalidUpdate: 'stations.invalidUpdate',
} as const;

export const WarehousesCodes = {
  uniqueCodeFailed: 'warehouses.uniqueCodeFailed',
  hasStock: 'warehouses.hasStock',
} as const;

export const SwapsCodes = {
  incomingSerialRequired: 'swaps.incomingSerialRequired',
  incomingSerialMismatch: 'swaps.incomingSerialMismatch',
  incomingSerialRequiredWhenMounted: 'swaps.incomingSerialRequiredWhenMounted',
  invalidInput: 'swaps.invalidInput',
  userNotOnBike: 'swaps.userNotOnBike',
  bikeNoFleetOwner: 'swaps.bikeNoFleetOwner',
  nfcTokenRequired: 'swaps.nfcTokenRequired',
  cardInactive: 'swaps.cardInactive',
  cardExpired: 'swaps.cardExpired',
  cardUnassigned: 'swaps.cardUnassigned',
  cardUserMismatch: 'swaps.cardUserMismatch',
  riderNoBike: 'swaps.riderNoBike',
  noBatteryAtStation: 'swaps.noBatteryAtStation',
  outgoingSerialRequired: 'swaps.outgoingSerialRequired',
  batteryNotAvailableAtStation: 'swaps.batteryNotAvailableAtStation',
  outgoingIncomingSame: 'swaps.outgoingIncomingSame',
  bikeNoMountedPack: 'swaps.bikeNoMountedPack',
  verificationPhotoRequired: 'swaps.verificationPhotoRequired',
  swapPhotoInvalidState: 'swaps.swapPhotoInvalidState',
  incomingSocTooHigh: 'swaps.incomingSocTooHigh',
  riderWalletMissing: 'swaps.riderWalletMissing',
  swapFullBatteryFeeUnset: 'swaps.swapFullBatteryFeeUnset',
  swapFeeQuoteInvalid: 'swaps.swapFeeQuoteInvalid',
  feeQuoteNotFinalized: 'swaps.feeQuoteNotFinalized',
  outgoingSocRequired: 'swaps.outgoingSocRequired',
  ownerWalletMissing: 'swaps.ownerWalletMissing',
  sameBatteryReturnIssue: 'swaps.sameBatteryReturnIssue',
  batteryOnAnotherBike: 'swaps.batteryOnAnotherBike',
  invalidSwapOrPaymentStatus: 'swaps.invalidSwapOrPaymentStatus',
  createFailed: 'swaps.createFailed',
  invalidSwapStatus: 'swaps.invalidSwapStatus',
  invalidPaymentStatus: 'swaps.invalidPaymentStatus',
  updateFailed: 'swaps.updateFailed',
  operatorRequired: 'swaps.operatorRequired',
  riderUserRequired: 'swaps.riderUserRequired',
  swapperRequired: 'swaps.swapperRequired',
  operatorInactive: 'swaps.operatorInactive',
  operatorNotAllowed: 'swaps.operatorNotAllowed',
  riderAccountRequired: 'swaps.riderAccountRequired',
  riderInactive: 'swaps.riderInactive',
  riderNoFleetOwnerShort: 'swaps.riderNoFleetOwnerShort',
  ownerUserNotLinked: 'swaps.ownerUserNotLinked',
  cannotOperateSwap: 'swaps.cannotOperateSwap',
  accountInactive: 'swaps.accountInactive',
  invalidTransition: 'swaps.invalidTransition',
  invalidAction: 'swaps.invalidAction',
  insufficientBalanceForSwap: 'swaps.insufficientBalanceForSwap',
  swapAlreadyInProgress: 'swaps.swapAlreadyInProgress',
  wrongStation: 'swaps.wrongStation',
  operatorMismatch: 'swaps.operatorMismatch',
  feeLocked: 'swaps.feeLocked',
  notRefundable: 'swaps.notRefundable',
  manualCreateInitiatedOnly: 'swaps.manualCreateInitiatedOnly',
} as const;

export const UploadsCodes = {
  photoRequired: 'uploads.photoRequired',
  photoTooLarge: 'uploads.photoTooLarge',
  photoInvalidType: 'uploads.photoInvalidType',
} as const;

export const CompanyAccountsCodes = {
  duplicateAccount: 'companyAccounts.duplicateAccount',
} as const;

export const ViolationsCodes = {
  entityNotFound: 'violations.entityNotFound',
  stationNotFound: 'violations.stationNotFound',
  duplicateTrackId: 'violations.duplicateTrackId',
} as const;

export const InventoryCodes = {
  warehouseBikeNoBattery: 'inventory.warehouseBikeNoBattery',
  warehouseNotFound: 'inventory.warehouseNotFound',
  warehouseInactive: 'inventory.warehouseInactive',
  duplicateBike: 'inventory.duplicateBike',
  duplicateBattery: 'inventory.duplicateBattery',
  notBike: 'inventory.notBike',
  ownerNotFound: 'inventory.ownerNotFound',
  notBattery: 'inventory.notBattery',
  batteryNotInStock: 'inventory.batteryNotInStock',
  stationNotFound: 'inventory.stationNotFound',
  bikeReturnRequiresStation: 'inventory.bikeReturnRequiresStation',
  transferSameWarehouse: 'inventory.transferSameWarehouse',
  transferItemNotInWarehouse: 'inventory.transferItemNotInWarehouse',
  bikeIssueRequiresSale: 'inventory.bikeIssueRequiresSale',
  bikeHeldBySale: 'inventory.bikeHeldBySale',
  bikeHasSales: 'inventory.bikeHasSales',
} as const;

export const SalesCodes = {
  ownerNotFound: 'sales.ownerNotFound',
  ownerInactive: 'sales.ownerInactive',
  bikeNotInStock: 'sales.bikeNotInStock',
  bikeAlreadyHeld: 'sales.bikeAlreadyHeld',
  totalNotPositive: 'sales.totalNotPositive',
  amountPrecision: 'sales.amountPrecision',
  instalmentTermsRequired: 'sales.instalmentTermsRequired',
  instalmentTermsNotAllowed: 'sales.instalmentTermsNotAllowed',
  depositOutOfRange: 'sales.depositOutOfRange',
  instalmentsDoNotCoverBalance: 'sales.instalmentsDoNotCoverBalance',
  invalidStatusTransition: 'sales.invalidStatusTransition',
  termsLockedAfterPayment: 'sales.termsLockedAfterPayment',
  paymentExceedsBalance: 'sales.paymentExceedsBalance',
  nothingOwed: 'sales.nothingOwed',
  ownerWalletMissing: 'sales.ownerWalletMissing',
  handoverPaymentShort: 'sales.handoverPaymentShort',
  idempotencyKeyReused: 'sales.idempotencyKeyReused',
  notEditable: 'sales.notEditable',
  closed: 'sales.closed',
  bikeNotFound: 'sales.bikeNotFound',
} as const;

export const IncidentsCodes = {
  alreadyClosed: 'incidents.alreadyClosed',
  batteryNotFound: 'incidents.batteryNotFound',
  batteryWrongStation: 'incidents.batteryWrongStation',
  batteryAlreadyFaulty: 'incidents.batteryAlreadyFaulty',
  openIncidentExists: 'incidents.openIncidentExists',
  swapNotFound: 'incidents.swapNotFound',
  swapWrongStation: 'incidents.swapWrongStation',
  trackIdFailed: 'incidents.trackIdFailed',
  batteryMissing: 'incidents.batteryMissing',
  invalidAction: 'incidents.invalidAction',
  cannotPostMessage: 'incidents.cannotPostMessage',
  batteryLeftStation: 'incidents.batteryLeftStation',
  batteryMountedOnBike: 'incidents.batteryMountedOnBike',
} as const;

export const LedgerCodes = {
  lineSingleAccount: 'ledger.lineSingleAccount',
  exactlyTwoLines: 'ledger.exactlyTwoLines',
  minTwoLines: 'ledger.minTwoLines',
  amountPrecision: 'ledger.amountPrecision',
  accountCodeMissing: 'ledger.accountCodeMissing',
  floatTargetMustBeAgent: 'ledger.floatTargetMustBeAgent',
  agentInactive: 'ledger.agentInactive',
  topUpTargetInactive: 'ledger.topUpTargetInactive',
  refundExceedsCapture: 'ledger.refundExceedsCapture',
  positiveAmount: 'ledger.positiveAmount',
  debitCreditMatch: 'ledger.debitCreditMatch',
  oneDebitOneCredit: 'ledger.oneDebitOneCredit',
  insufficientCompanyBalance: 'ledger.insufficientCompanyBalance',
  insufficientWalletBalance: 'ledger.insufficientWalletBalance',
  floatTopUpAccounts: 'ledger.floatTopUpAccounts',
  floatTopUpReferenceRequired: 'ledger.floatTopUpReferenceRequired',
  floatTopUpPhoneRequired: 'ledger.floatTopUpPhoneRequired',
  companyFloatCreditReferenceRequired: 'ledger.companyFloatCreditReferenceRequired',
  companyFloatSourceAccountMissing: 'ledger.companyFloatSourceAccountMissing',
  currencyMismatchCompanyRevenue: 'ledger.currencyMismatchCompanyRevenue',
  agentTopUpInvalid: 'ledger.agentTopUpInvalid',
  agentTopUpWalletPair: 'ledger.agentTopUpWalletPair',
  revenueAccountMissing: 'ledger.revenueAccountMissing',
  agentTopUpReferenceRequired: 'ledger.agentTopUpReferenceRequired',
  swapFeeAccounts: 'ledger.swapFeeAccounts',
  currencyMismatchWalletCompany: 'ledger.currencyMismatchWalletCompany',
  topUpPositive: 'ledger.topUpPositive',
  sourceNotAgentFloat: 'ledger.sourceNotAgentFloat',
  agentFloatWrongUser: 'ledger.agentFloatWrongUser',
  topUpTargetRiderOrOwner: 'ledger.topUpTargetRiderOrOwner',
  agentTargetCurrencyMismatch: 'ledger.agentTargetCurrencyMismatch',
  transferInvalid: 'ledger.transferInvalid',
  swapFeePositive: 'ledger.swapFeePositive',
  currencyMismatchWalletRevenue: 'ledger.currencyMismatchWalletRevenue',
  salePaymentAccounts: 'ledger.salePaymentAccounts',
  salePaymentReferenceRequired: 'ledger.salePaymentReferenceRequired',
  salePaymentCurrencyMismatch: 'ledger.salePaymentCurrencyMismatch',
  agentCommissionAccounts: 'ledger.agentCommissionAccounts',
} as const;

export const ReceiptCodes = {
  amountPositive: 'receipts.amountPositive',
  amountBelowMin: 'receipts.amountBelowMin',
  amountAboveMax: 'receipts.amountAboveMax',
  amountStepInvalid: 'receipts.amountStepInvalid',
  discountInvalid: 'receipts.discountInvalid',
  walletCreditZero: 'receipts.walletCreditZero',
  riderWalletRequired: 'receipts.riderWalletRequired',
  invalidLocale: 'receipts.invalidLocale',
  receiptNotFound: 'receipts.receiptNotFound',
  receiptAccessDenied: 'receipts.receiptAccessDenied',
  commissionConfigInvalid: 'receipts.commissionConfigInvalid',
} as const;

export const AgentsCodes = {
  floatNotEmpty: 'agents.floatNotEmpty',
  duplicateAgent: 'agents.duplicateAgent',
  duplicatePortalUser: 'agents.duplicatePortalUser',
  searchTooShort: 'agents.searchTooShort',
  multipleNameMatches: 'agents.multipleNameMatches',
  multipleNameMatchesNarrow: 'agents.multipleNameMatchesNarrow',
  floatWalletMissing: 'agents.floatWalletMissing',
  userNotFound: 'agents.userNotFound',
  linkedMustBeAgent: 'agents.linkedMustBeAgent',
  portalNoOwnerId: 'agents.portalNoOwnerId',
  profileExists: 'agents.profileExists',
} as const;

export const CardsCodes = {
  duplicateCard: 'cards.duplicateCard',
  cardNotLinked: 'cards.cardNotLinked',
  expiryInPast: 'cards.expiryInPast',
} as const;

export const RolesCodes = {
  duplicateRole: 'roles.duplicateRole',
  unknownPermission: 'roles.unknownPermission',
} as const;

export const ValidationCodes = {
  failed: 'validation.failed',
} as const;

export const FleetCodes = {
  userNotFound: 'fleet.userNotFound',
  assignedMustBeRiderOrOwner: 'fleet.assignedMustBeRiderOrOwner',
  riderWrongOwner: 'fleet.riderWrongOwner',
  ownerAccountMismatch: 'fleet.ownerAccountMismatch',
  ridersRequireOwnerId: 'fleet.ridersRequireOwnerId',
  ownerPortalNoOwnerId: 'fleet.ownerPortalNoOwnerId',
  agentNoOwnerId: 'fleet.agentNoOwnerId',
  onlyRidersOwnerId: 'fleet.onlyRidersOwnerId',
  riderNoFleetOwner: 'fleet.riderNoFleetOwner',
  ownerWalletMissing: 'fleet.ownerWalletMissing',
} as const;

export const LookupCodes = {
  notFound: 'lookup.notFound',
} as const;

export const PaginationCodes = {
  invalidCursor: 'pagination.invalidCursor',
} as const;

export const CommonCodes = {
  unknown: 'unknown',
} as const;