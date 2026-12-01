export {
  buildWrapAad,
  createOrGetPasskeyPrfKey,
  derivePinWrappingKey,
  generateDeviceWrappingKey,
  isWebAuthnPrfSupported,
  type RememberProtectionMode,
  type SecretPayload,
  unwrapSecretPayload,
  type WrapAadMetadata,
  type WrappedSecret,
  wrapSecretPayload,
} from './wrapping'
