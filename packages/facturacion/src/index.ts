export { ArcaFacturacion } from './arca.js';

// Funciones puras (sin red)
export {
  armarComprobante,
  calcularTotales,
  intentoDesdeComprobante,
  coincideConIntento,
  facturaResultDesdeConsulta,
  transparenciaFiscal,
  requiereRecuperacion,
  formatFechaHora,
} from './facturacion.js';
export type { OpcionesComprobante } from './facturacion.js';
export { checkIdentificacionConsumidorFinal } from './validation.js';
export { generarUrlQR, urlQRDesdeFactura } from './qr.js';
export type { DatosQR } from './qr.js';
export { resolverCbteTipo } from './cbte-tipo.js';
export type { ClaseComprobante } from './cbte-tipo.js';

// Errors
export {
  ArcaError,
  ArcaAuthError,
  ArcaTicketVigenteError,
  ArcaWSFEError,
  ArcaSoapError,
  ArcaServiceError,
  ArcaRechazoError,
  ArcaValidationError,
  ArcaResultadoIncierto,
  ArcaResultadoInciertoExpo,
  ArcaConflictoExpo,
} from './errors.js';
export { ArcaResponseError } from '@ramiidv/arca-common';
export type { OperacionEmision } from './errors.js';
export type { ServiceErrorDetail } from '@ramiidv/arca-common';

// Persistencia de tickets (desde arca-common)
export { MemoryTicketStorage, FileTicketStorage } from '@ramiidv/arca-common';

// Types
export type {
  ArcaConfig,
  ArcaEvent,
  AccessTicket,
  TicketStorage,
  CallOptions,
  LegacyTlsMode,
  WsfeAuth,
  AlicuotaIva,
  Tributo,
  ComprobanteAsociado,
  Opcional,
  Comprador,
  PeriodoAsociado,
  InvoiceDetail,
  InvoiceRequest,
  FeCabResp,
  FECAEDetResponse,
  FECAESolicitarResult,
  FECompUltimoAutorizadoResult,
  FECompConsultarResult,
  ParamItem,
  CondicionIvaItem,
  MonedaItem,
  PtoVentaItem,
  CotizacionResult,
  ActividadItem,
  PaisItem,
  MensajeArca,
  QRInput,
  QROptions,
  // Simplified API
  LineItem,
  LineItemNeto,
  LineItemTotal,
  FacturarOpts,
  NotaCreditoOpts,
  NotaDebitoOpts,
  ComprobanteRef,
  FacturaResult,
  Importes,
  TransparenciaFiscal,
  IntentoComprobante,
  ResultadoRecuperacion,
  ComprobanteArmado,
  FacturarCAEAOpts,
  // WSFEX
  WsfexInvoice,
  WsfexItem,
  WsfexPermiso,
  WsfexCmpAsoc,
  WsfexAuthResult,
  WsfexLastCmpResult,
  WsfexLastIdResult,
  WsfexGetCmpResult,
  WsfexParamItem,
  WsfexEvents,
  WsfexCotizacion,
  WsfexPtoVenta,
  FacturarExpoOpts,
  ExpoLineItem,
  FacturaExpoResult,
  IntentoExpo,
  // CAEA
  CaeaSolicitarResult,
  CaeaRegInfRequest,
  CaeaRegInfResult,
  CaeaSinMovResult,
  CaeaSinMovItem,
} from './types.js';

// Constants / Enums
export {
  ENDPOINTS,
  WSFE_NAMESPACE,
  WSFEX_NAMESPACE,
  WSAA_SERVICES,
  WSFE_ERRORES_INTERNOS,
  WSFEX_ERRORES_INTERNOS,
  WSFE_NUMERO_NO_CORRESPONDE,
  WSFE_CAEA_NUMERO_NO_CORRESPONDE,
  WSFE_ERRORES_AUTH,
  WSFEX_ERRORES_AUTH,
  QR_URL,
  TipoExpo,
  CbteTipo,
  Concepto,
  DocTipo,
  CondicionIva,
  IvaTipo,
  IVA_RATES,
  Moneda,
  TributoTipo,
  TRIBUTOS_TRANSPARENCIA_FISCAL,
  MONTO_IDENTIFICACION_CONSUMIDOR_FINAL,
  NOTA_CREDITO_MAP,
  NOTA_DEBITO_MAP,
  CBTES_ASOCIABLES,
} from './constants.js';

// Low-level clients (for advanced usage)
export type { ServiceClientConfig, ServiceEndpoints, ServiceTransport } from '@ramiidv/arca-common';
export { WsaaClient } from './wsaa.js';
export { WsfeClient } from './wsfe.js';
export { WsfexClient } from './wsfex.js';
