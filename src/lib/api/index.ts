/**
 * API Client Index
 * Central export point for all API modules
 */

// Base client and configuration
export { unwrapBackendResponse, type BackendResponse } from './backend-response'
export {
  BaseApiClient,
  apiClient,
  createApiClient,
  type ApiError,
  type ApiResponse,
  type HttpMethod,
  type RequestOptions,
} from './client/base-client'
export {
  buildUrl,
  createConfig,
  getConfig,
  getUseFakeApi,
  setConfig,
  type ApiConfig,
} from './client/config'

// API Endpoint Modules
export * as auth from './endpoints/auth'

// Singleton instances for convenient import
export { authApi } from './endpoints/auth'

// Re-export types from all modules for convenience
export type {
  AuthModeRequest,
  AuthModeResponse,
  // Auth types
  LoginRequest,
  LoginResponse,
  LogoutResponse,
  OIDCCallbackParams,
  PasswordResetConfirmRequest,
  PasswordResetRequest,
  PasswordResetResponse,
  SSOCallbackResponse,
  WebAuthnAuthFinishRequest,
  WebAuthnAuthFinishResponse,
  WebAuthnAuthStartResponse,
  WebAuthnRegistrationFinishRequest,
  WebAuthnRegistrationFinishResponse,
  WebAuthnRegistrationStartResponse,
} from './endpoints/auth'
