// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------
export {
  ArcaError,
  ArcaAuthError,
  ArcaSoapError,
  ArcaServiceError,
  ArcaRechazoError,
  ArcaValidationError,
  ArcaTicketVigenteError,
  ArcaResponseError,
} from './errors.js';
export type {
  ValidationErrorDetail,
  ArcaAuthErrorOptions,
  ArcaSoapErrorOptions,
  ServiceErrorDetail,
} from './errors.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export type {
  AccessTicket,
  TicketStorage,
  TicketStorageGetOptions,
  LegacyTlsMode,
  ArcaBaseConfig,
  SoapCallOptions,
  SoapOperationKind,
  CallOptions,
  ServerStatus,
  ArcaEvent,
} from './types.js';

// ---------------------------------------------------------------------------
// WSAA
// ---------------------------------------------------------------------------
export { WsaaClient } from './wsaa.js';
export type { WsaaClientConfig } from './wsaa.js';
export { MemoryTicketStorage, FileTicketStorage, normalizeAccessTicket } from './ticket-storage.js';
export { anySignal } from './signals.js';
export { certificateInfo } from './certificate.js';
export type { CertificateInfo } from './certificate.js';

// ---------------------------------------------------------------------------
// SOAP client
// ---------------------------------------------------------------------------
export {
  parseXml,
  buildXml,
  ensureArray,
  getNestedValue,
  soapCall,
  arcaSoapCall,
  extractMethodResult,
  safeEmit,
  checkServiceErrors,
  extractServiceErrors,
  formatServiceErrors,
} from './soap-client.js';
export type {
  ArcaSoapCallOptions,
  ExtractMethodResultOptions,
  ParseXmlOptions,
} from './soap-client.js';

// ---------------------------------------------------------------------------
// Validators
// ---------------------------------------------------------------------------
export {
  // CUIT/CUIL
  validateCuit,
  normalizeCuit,
  formatCuit,
  isValidCuit,
  // CBU
  validateCBU,
  isValidCBU,
  // Fechas
  formatDate,
  parseArcaDate,
  validateFecha,
  validateFechaRango,
  diasEntre,
  // Helpers
  collectErrors,
  collectErrorsWithPrefix,
} from './validators.js';

// ---------------------------------------------------------------------------
// Fechas, redondeo y QR
// ---------------------------------------------------------------------------
export { AR_TIMEZONE, formatDateTimeAR } from './dates.js';
export type { FormatDateTimeAROptions } from './dates.js';
export { roundHalfUp, roundHalfEven } from './rounding.js';
export {
  MONTO_IDENTIFICACION_CONSUMIDOR_FINAL,
  TRIBUTOS_TRANSPARENCIA_FISCAL,
  alcanzaMontoIdentificacion,
  errorMontoIdentificacion,
  errorTributosTransparencia,
  sumarTransparenciaFiscal,
} from './normativa.js';
export type { TransparenciaFiscal } from './normativa.js';
export { generarUrlQR, QR_URL } from './qr.js';
export type { QRInput, QROptions } from './qr.js';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
export {
  WSAA_ENDPOINTS,
  WSAA_NAMESPACE,
  DocTipo,
  Provincia,
  CondicionIva,
} from './constants.js';
export type { ServiceEndpoints } from './constants.js';

// ---------------------------------------------------------------------------
// Base de los SDKs
// ---------------------------------------------------------------------------
export {
  ArcaSdkBase,
  SoapServiceClient,
  createWsaaClient,
  transportOptions,
  parseServerStatus,
  serverStatusOk,
  statusOf,
} from './service.js';
export type {
  ArcaSdkConfig,
  EnvEndpoints,
  ServiceTransport,
  ServiceCallOptions,
  ServiceStatus,
  SoapServiceClientConfig,
  ServiceClientConfig,
} from './service.js';
