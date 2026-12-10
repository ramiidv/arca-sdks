/**
 * Schemas de C2005_schema.xsd con el DSL de `@ramiidv/arca-common/schema`.
 *
 * El XSD solo define tipos, orden y opcionalidad; los largos, rangos y tablas
 * son del manual para el desarrollador v1.0.5. Las fechas (`xs:dateTime`) se
 * serializan antes con `formatSireDateTime` (formato propio del manual, 5.1),
 * por eso acá son `str()`.
 *
 * @internal No se exporta desde `index.ts`.
 */
import {
  bool,
  cuit,
  dec,
  importe as importeNoNegativo,
  int,
  must,
  nonEmptyStr,
  opt,
  str,
} from '@ramiidv/arca-common/schema';
import type { Field, Schema } from '@ramiidv/arca-common/schema';

/** Máximo de un importe `13,2` (13 enteros + 2 decimales, manual 5.1). */
const IMPORTE_MAX = 9_999_999_999_999.99;

/**
 * Texto no vacío (ni solo espacios) de hasta `max` caracteres. Un opcional sin
 * valor no se envía (manual 5.1, punto 5): no hace falta mandarlo "con espacios".
 */
const texto = (max?: number): Field => nonEmptyStr({ max });
/**
 * Importe `xs:double` del manual: 13 enteros + 2 decimales. El manual no dice
 * que sea sin signo; el SDK exige ≥ 0 salvo en `importeComprobante`.
 */
const importe = (): Field => importeNoNegativo(IMPORTE_MAX);
/** `xs:dateTime` ya serializado por `formatSireDateTime`. */
const fechaHora = (): Field => str();

/** `tns:certificado` (`xs:sequence` de C2005_schema.xsd). */
export const CERTIFICADO = {
  version: int(),
  codigoTrazabilidad: opt(texto(36)),
  impuesto: int(),
  regimen: int(1, 999),
  fechaRetencion: fechaHora(),
  /** Tabla CONDICION (1 a 3). */
  condicion: opt(int(1, 3)),
  imposibilidadRetencion: bool(),
  motivoNoRetencion: opt(texto(30)),
  importeRetencion: importe(),
  importeBaseCalculo: importe(),
  regimenExclusion: bool(),
  /** 50 o 100 (se valida aparte). */
  porcentajeExclusion: opt(dec(2)),
  fechaPublicacion: opt(fechaHora()),
  /** Tabla TIPO_COMPROBANTE (se valida aparte). */
  tipoComprobante: int(),
  fechaComprobante: fechaHora(),
  /** Formato según el tipo de comprobante (se valida aparte). */
  numeroComprobante: opt(str()),
  /** Liquidaciones de granos (45, 46, 63): 12 dígitos (se valida aparte). */
  coe: opt(texto(12)),
  coeOriginal: opt(texto(12)),
  cae: opt(texto(14)),
  /** Puede ser negativo solo en los tipos con valor negativo o de ajustes negativos (se valida aparte). */
  importeComprobante: dec(2, -IMPORTE_MAX, IMPORTE_MAX),
  motivoEmisionNotaCredito: opt(texto(30)),
  cuitRetenido: cuit(),
  numeroCertificadoOriginal: opt(texto(25)),
  fechaRetencionCertificadoOriginal: opt(fechaHora()),
  importeCertificadoOriginal: opt(importe()),
  /** Tabla MOTIVO_DE_ANULACION. No se envía en `emitir` (manual 3.2.1). */
  motivoAnulacion: opt(int(1, 4)),
} as const satisfies Schema;

/** `tns:certificadoAnulacion`. */
export const CERTIFICADO_ANULACION = {
  version: int(),
  codigoTrazabilidad: opt(texto(36)),
  impuesto: int(),
  numeroCertificado: texto(25),
  /** Tabla MOTIVO_DE_ANULACION (1 a 4). */
  motivoAnulacion: int(1, 4),
} as const satisfies Schema;

/** `emitirResponse` / `anularResponse` (ambos `xs:string`). */
export const CERTIFICADO_RESULT = {
  certificadoNro: must(str()),
  codigoSeguridad: must(str()),
} as const satisfies Schema;

/** `periodo` de la consulta por comprobante: `AAAAMM` desde el año 2000 (patrón del XSD). */
const PERIODO_RE = /^20\d\d(0[1-9]|1[0-2])$/;

/** `consultarCertificadoPorNumero` (sin token, sign ni `cuitAgente`). */
export const CONSULTA_POR_NUMERO = {
  numeroCertificado: str({ pattern: /^\d{25}$/, patternMessage: 'debe tener 25 dígitos' }),
} as const satisfies Schema;

/** `consultarCertificadoPorComprobante` (sin token, sign ni `cuitAgente`). */
export const CONSULTA_POR_COMPROBANTE = {
  periodo: str({ pattern: PERIODO_RE, patternMessage: 'formato AAAAMM (ej: 202611)' }),
  tipoComprobante: int(1, 99),
  numeroComprobante: texto(),
} as const satisfies Schema;

/**
 * Certificado de las respuestas de consulta: los campos de `tns:certificado`
 * más los que agrega el manual (3.4.2): número, formulario, agente, estado y
 * fecha de la consulta. Todo opcional.
 */
export const CERTIFICADO_CONSULTADO = {
  numeroCertificado: opt(str()),
  formulario: opt(str()),
  version: opt(int()),
  cuitAgenteRetencion: opt(str()),
  codigoTrazabilidad: opt(str()),
  estado: opt(str()),
  fechaConsulta: opt(str()),
  impuesto: opt(int()),
  regimen: opt(int()),
  fechaRetencion: opt(str()),
  condicion: opt(int()),
  imposibilidadRetencion: opt(bool()),
  motivoNoRetencion: opt(str()),
  importeRetencion: opt(dec(2)),
  importeBaseCalculo: opt(dec(2)),
  regimenExclusion: opt(bool()),
  porcentajeExclusion: opt(dec(2)),
  fechaPublicacion: opt(str()),
  tipoComprobante: opt(int()),
  fechaComprobante: opt(str()),
  numeroComprobante: opt(str()),
  coe: opt(str()),
  coeOriginal: opt(str()),
  cae: opt(str()),
  importeComprobante: opt(dec(2)),
  motivoEmisionNotaCredito: opt(str()),
  cuitRetenido: opt(str()),
  numeroCertificadoOriginal: opt(str()),
  fechaRetencionCertificadoOriginal: opt(str()),
  importeCertificadoOriginal: opt(dec(2)),
  motivoAnulacion: opt(int()),
} as const satisfies Schema;
