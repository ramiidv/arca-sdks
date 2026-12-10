import type { ArcaSdkConfig, ServerStatus } from '@ramiidv/arca-common';
import type { Condicion, MotivoAnulacion, TipoComprobante } from './constants.js';

// ---------------------------------------------------------------------------
// Configuración
// ---------------------------------------------------------------------------

/** Configuración de `ArcaSire`. `cuit` es el CUIT del agente de retención (`cuitAgente`). */
export interface ArcaSireConfig extends ArcaSdkConfig {
  /** Endpoints propios (ej: proxy). Si se omiten se usan los de `ENDPOINTS` según `production`. */
  endpoints?: {
    /** URL del servicio SIRE C2005. */
    sire?: string;
    /** URL de WSAA. */
    wsaa?: string;
  };
}

/** `HeaderInfo` que SIRE devuelve en el header SOAP (manual, 3.1.2): datos del ambiente. */
export interface SireHeaderInfo {
  /** Descripción del ambiente (ej: `"homologacion - 207"`). Sirve para detectar un entorno equivocado. */
  ambiente?: string;
  /** Fecha y hora de la respuesta (`AAAA-MM-DDThh:mm:ss.SSS-03:00`). */
  fecha?: string;
  /** Versión interna de la aplicación. */
  vCore?: string;
  /** Versión del formulario 2005. */
  v2005?: string;
}

/** Respuesta de `status()`: estado de los servidores más el `HeaderInfo`, si vino. */
export interface SireServerStatus extends ServerStatus {
  headerInfo?: SireHeaderInfo;
}

/** Credenciales del Ticket de Acceso de WSAA. */
export interface WsAuth {
  token: string;
  sign: string;
}

/**
 * Fecha y hora (`xs:dateTime`). Acepta:
 * - `Date`: se envía en hora de Argentina (`-03:00`).
 * - `"YYYY-MM-DD"` o `"YYYYMMDD"`: se envía como las 00:00 de Argentina.
 * - `"YYYY-MM-DDThh:mm[:ss[.SSS]]"` (hora de Argentina) o con zona (`Z`, `±hh:mm`).
 *
 * Siempre se serializa como `AAAA-MM-DDThh:mm:ss.SSS-03:00` (manual, 5.1).
 */
export type FechaHora = Date | string;

// ---------------------------------------------------------------------------
// emitir
// ---------------------------------------------------------------------------

/**
 * Datos del certificado C2005 a emitir (`certificado` del XSD, manual 3.2.1).
 * `version` (100) e `impuesto` (216) se completan automáticamente.
 * `motivoAnulacion` no se envía en `emitir` (manual 3.2.1).
 */
export interface EmitirCertificadoParams {
  /** Texto libre de hasta 36 caracteres para identificar el certificado en el sistema del agente. */
  codigoTrazabilidad?: string;
  /** Código de régimen (hasta 3 dígitos), existente en la tabla REGIMEN para el impuesto 216. */
  regimen: number;
  /** Fecha de la retención: a partir del 01/12/2019 (fecha calendario de Argentina; se valida). */
  fechaRetencion: FechaHora;
  /**
   * Condición del sujeto retenido (tabla CONDICION). Obligatoria para los regímenes de
   * `CONDICIONES_POR_REGIMEN`, con una de las condiciones que admite el régimen.
   */
  condicion?: Condicion | number;
  /** `false`: retención efectuada. `true`: retención no efectuada. */
  imposibilidadRetencion: boolean;
  /** Motivo (hasta 30 caracteres). Obligatorio si `imposibilidadRetencion` es `true`. */
  motivoNoRetencion?: string;
  /** Importe de la retención (13 enteros, 2 decimales). */
  importeRetencion: number;
  /** Importe sobre el cual se calcula la retención (13 enteros, 2 decimales). */
  importeBaseCalculo: number;
  /** `true` si el régimen está excluido (certificado de exclusión). */
  regimenExclusion: boolean;
  /** Porcentaje de exclusión: 50 o 100. Obligatorio si `regimenExclusion` es `true`. */
  porcentajeExclusion?: number;
  /** Fecha de publicación del certificado de exclusión. Obligatoria si `regimenExclusion` es `true`. */
  fechaPublicacion?: FechaHora;
  /** Tipo de comprobante (tabla TIPO_COMPROBANTE). */
  tipoComprobante: TipoComprobante | number;
  /**
   * Fecha del comprobante: menor o igual a `fechaRetencion`; en los tipos 3, 19, 20, 28,
   * 30, 32, 36, 38, 45, 46, 48, 50, 54, 58 y 65 debe ser igual a `fechaRetencion`.
   * Se valida comparando fechas calendario de Argentina (la hora no se tiene en cuenta).
   */
  fechaComprobante: FechaHora;
  /**
   * Número del comprobante, con el formato del tipo (ej: `"00003-00008497"`).
   * Obligatorio en todos los tipos salvo las liquidaciones de granos (45, 46 y 63), que
   * van con `coe` y no llevan número. Para los tipos 5, 6, 9 y 11 (`X(n)`, "caracteres
   * alfanuméricos") se admiten letras, dígitos y los separadores `-` `/` `.`.
   */
  numeroComprobante?: string;
  /**
   * COE de la liquidación de granos: obligatorio en los tipos 45, 46 y 63 y no
   * corresponde en el resto. 12 dígitos que empiezan con 3301 o 3302 (en el 63,
   * también 331).
   */
  coe?: string;
  /**
   * COE original (12 dígitos que empiezan con 3301 o 3302): obligatorio en el tipo 46,
   * opcional en el 45 (de ajuste) y no corresponde en el resto.
   */
  coeOriginal?: string;
  /** CAE (14 dígitos): obligatorio en los tipos de `TIPOS_CON_CAE` y no corresponde en el resto. */
  cae?: string;
  /**
   * Importe del comprobante (13 enteros, 2 decimales). Puede ser negativo solo en los
   * tipos "con valor negativo" (19, 20) o "de ajustes negativos" (28, 30, 32, 36, 38, 46,
   * 48, 50, 54, 58); en el resto debe ser ≥ 0.
   */
  importeComprobante: number;
  /** Motivo de la nota de crédito (hasta 30 caracteres). Obligatorio solo para `tipoComprobante` 3. */
  motivoEmisionNotaCredito?: string;
  /**
   * CUIT/CUIL/CDI del sujeto retenido (manual: "existente en ARCA"). Se valida el
   * dígito verificador y el prefijo con `validateCuit` de common (20, 23, 24, 27, 30,
   * 33, 34, 50, 51, 55). Los prefijos que ARCA asigna a las CDI no están publicados.
   */
  cuitRetenido: string | number;
  /**
   * Número del certificado que origina la nota de crédito o el ajuste (hasta 25).
   * Obligatorio en los tipos de `TIPOS_CON_CERTIFICADO_ORIGINAL`; opcional en el 45 (si
   * es de ajuste, van los tres datos del certificado original); no corresponde en el resto.
   */
  numeroCertificadoOriginal?: string;
  /** Fecha de retención del certificado original. Igual que `numeroCertificadoOriginal`. */
  fechaRetencionCertificadoOriginal?: FechaHora;
  /** Importe del certificado original. Igual que `numeroCertificadoOriginal`. */
  importeCertificadoOriginal?: number;
}

/**
 * Hijos de `certificado` tal como se envían (ya validados y serializados),
 * en el orden del XSD. Los opcionales ausentes no se envían.
 */
export interface CertificadoRequest {
  version: number;
  codigoTrazabilidad?: string;
  impuesto: number;
  regimen: number;
  /** `AAAA-MM-DDThh:mm:ss.SSS-03:00` */
  fechaRetencion: string;
  condicion?: number;
  imposibilidadRetencion: boolean;
  motivoNoRetencion?: string;
  /** Importe con 2 decimales (ej: `"2100.00"`). */
  importeRetencion: string;
  importeBaseCalculo: string;
  regimenExclusion: boolean;
  porcentajeExclusion?: string;
  fechaPublicacion?: string;
  tipoComprobante: number;
  fechaComprobante: string;
  numeroComprobante?: string;
  coe?: string;
  coeOriginal?: string;
  cae?: string;
  importeComprobante: string;
  motivoEmisionNotaCredito?: string;
  cuitRetenido: number;
  numeroCertificadoOriginal?: string;
  fechaRetencionCertificadoOriginal?: string;
  importeCertificadoOriginal?: string;
  motivoAnulacion?: number;
}

// ---------------------------------------------------------------------------
// anular
// ---------------------------------------------------------------------------

/** Datos del certificado a anular (`certificadoAnulacion`, manual 3.3.1). */
export interface AnularCertificadoParams {
  /** Número del certificado a anular (hasta 25 caracteres), el `certificadoNro` devuelto por `emitir`. */
  numeroCertificado: string;
  /** Motivo de la anulación (tabla MOTIVO_DE_ANULACION). */
  motivoAnulacion: MotivoAnulacion | number;
  /** Texto libre de hasta 36 caracteres. */
  codigoTrazabilidad?: string;
}

/** Hijos de `certificadoAnulacion` tal como se envían, en el orden del XSD. */
export interface CertificadoAnulacionRequest {
  version: number;
  codigoTrazabilidad?: string;
  impuesto: number;
  numeroCertificado: string;
  motivoAnulacion: number;
}

// ---------------------------------------------------------------------------
// Respuestas
// ---------------------------------------------------------------------------

/**
 * Respuesta de `emitir` y `anular` (`emitirResponse` / `anularResponse`).
 * En `anular` son los datos del certificado que anula al informado.
 */
export interface CertificadoResult {
  /** Número del certificado SIRE. */
  certificadoNro: string;
  /** Código que se pide junto con el número en el micrositio SIRE para imprimir el certificado. */
  codigoSeguridad: string;
}

// ---------------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------------

/** Datos para buscar los certificados de un comprobante (`consultarCertificadoPorComprobante`, manual 3.5). */
export interface ConsultarCertificadosParams {
  /** Período fiscal `AAAAMM` (ej: `202611`). */
  periodo: number | string;
  /** Tipo del comprobante respaldatorio (tabla TIPO_COMPROBANTE). */
  tipoComprobante: TipoComprobante | number;
  /** Número del comprobante, tal como se informó al emitir (ej: `"00003-00008497"`). */
  numeroComprobante: string;
}

/** Datos de `consultarCertificadoPorComprobante` ya validados (ver `buildConsultaPorComprobante`). */
export interface ConsultaPorComprobanteRequest {
  /** Período `AAAAMM`. */
  periodo: string;
  tipoComprobante: number;
  numeroComprobante: string;
}

/**
 * Certificado devuelto por las consultas (manual 3.4.2 y 3.5.2). Todos los
 * campos son opcionales: ARCA devuelve los que tiene cargados.
 */
export interface CertificadoConsultado {
  /** Número del certificado (25 dígitos). */
  numeroCertificado?: string;
  /** Formulario (`"2005"`). */
  formulario?: string;
  version?: number;
  /** CUIT del agente de retención. */
  cuitAgenteRetencion?: string;
  codigoTrazabilidad?: string;
  /** Estado del certificado (ej: `"EMITIDO"`). */
  estado?: string;
  /** Fecha y hora de la consulta. */
  fechaConsulta?: string;
  impuesto?: number;
  regimen?: number;
  fechaRetencion?: string;
  condicion?: number;
  imposibilidadRetencion?: boolean;
  motivoNoRetencion?: string;
  importeRetencion?: number;
  importeBaseCalculo?: number;
  regimenExclusion?: boolean;
  porcentajeExclusion?: number;
  fechaPublicacion?: string;
  tipoComprobante?: number;
  fechaComprobante?: string;
  numeroComprobante?: string;
  coe?: string;
  coeOriginal?: string;
  cae?: string;
  importeComprobante?: number;
  motivoEmisionNotaCredito?: string;
  /** CUIT/CUIL/CDI del sujeto retenido. */
  cuitRetenido?: string;
  numeroCertificadoOriginal?: string;
  fechaRetencionCertificadoOriginal?: string;
  importeCertificadoOriginal?: number;
  motivoAnulacion?: number;
}
