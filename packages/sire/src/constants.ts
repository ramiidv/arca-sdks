import type { ServiceEndpoints } from '@ramiidv/arca-common';

// Fuentes:
// - WSDL/XSD oficiales: https://ws-aplicativos-reca.afip.gob.ar/sire/ws/v1/c2005/2005?wsdl
//   y https://ws-aplicativos-reca.afip.gob.ar/sire/ws/v1/c2005/C2005_schema.xsd
// - "Certificado de retención electrónico - Manual para el desarrollador" v1.0.5
//   (25/11/2026): https://www.arca.gob.ar/sire/documentos/SOAP-SIRE-IVA-Manualparaeldesarrollador_V1_0_0.pdf

// ---------------------------------------------------------------------------
// Servicio
// ---------------------------------------------------------------------------

/** ID del servicio para pedir el Ticket de Acceso a WSAA (manual, 1.3 / 2.2). */
export const SIRE_SERVICE_ID = 'sire-ws';

/** Namespace del WSDL (`targetNamespace`, `elementFormDefault="unqualified"`). */
export const SIRE_NAMESPACE = 'http://www.afip.gob.ar/sire/c2005/';

/**
 * URLs del web service SIRE certificado C2005 por entorno (`soap:address` de
 * los WSDL). Las de WSAA están en `WSAA_ENDPOINTS` de `@ramiidv/arca-common`.
 */
export const ENDPOINTS = {
  sire: {
    testing: 'https://ws-aplicativos-reca.homo.afip.gob.ar/sire/ws/v1/c2005/2005',
    production: 'https://ws-aplicativos-reca.afip.gob.ar/sire/ws/v1/c2005/2005',
  },
} as const satisfies Record<string, ServiceEndpoints>;

/** Valor fijo de `version` en `emitir` y `anular` (manual, 3.2.2 y 3.3.2). */
export const SIRE_VERSION = 100;

/** Código de impuesto: valor fijo 216 (IVA) en `emitir` y `anular` (manual, 3.2.2 y 3.3.2). */
export const IMPUESTO_IVA = 216;

// ---------------------------------------------------------------------------
// Tablas del anexo del manual
// ---------------------------------------------------------------------------

/** Tabla TIPO_COMPROBANTE (manual, 5.3). */
export enum TipoComprobante {
  /** Formato `99999-99999999` */
  FACTURA = 1,
  /** Formato `99999-99999999` */
  RECIBO = 2,
  /** Formato `99999-99999999` */
  NOTA_CREDITO = 3,
  /** Formato `99999-99999999` */
  NOTA_DEBITO = 4,
  /** Hasta 16 caracteres alfanuméricos */
  OTRO_COMPROBANTE = 5,
  /** Hasta 12 caracteres alfanuméricos */
  ORDEN_DE_PAGO = 6,
  /** Hasta 16 caracteres alfanuméricos */
  ESCRITURA_PUBLICA = 9,
  /** Factura de 16 dígitos: hasta 16 caracteres alfanuméricos */
  FACTURA_16_DIGITOS = 11,
  /** Liquidación de servicios públicos clase A. Formato `99999-99999999` */
  LIQUIDACION_SERVICIOS_PUBLICOS_A = 17,
  /** Liquidación de servicios públicos clase B. Formato `99999-99999999` */
  LIQUIDACION_SERVICIOS_PUBLICOS_B = 18,
  /** Liquidación de servicios públicos clase A con valor negativo. Formato `99999-99999999` */
  LIQUIDACION_SERVICIOS_PUBLICOS_A_NEGATIVA = 19,
  /** Liquidación de servicios públicos clase B con valor negativo. Formato `99999-99999999` */
  LIQUIDACION_SERVICIOS_PUBLICOS_B_NEGATIVA = 20,
  /** Cuenta de venta y líquido producto A, sector pecuario. Formato `99999-99999999`; lleva CAE. */
  CVLP_A_PECUARIO = 27,
  /** Cuenta de venta y líquido producto A, sector pecuario (ajustes negativos). */
  CVLP_A_PECUARIO_AJUSTE_NEGATIVO = 28,
  /** Cuenta de venta y líquido producto B, sector pecuario. */
  CVLP_B_PECUARIO = 29,
  /** Cuenta de venta y líquido producto B, sector pecuario (ajustes negativos). */
  CVLP_B_PECUARIO_AJUSTE_NEGATIVO = 30,
  /** Liquidación de compra A, sector pecuario. */
  LIQUIDACION_COMPRA_A_PECUARIO = 31,
  /** Liquidación de compra A, sector pecuario (ajustes negativos). */
  LIQUIDACION_COMPRA_A_PECUARIO_AJUSTE_NEGATIVO = 32,
  /** Liquidación de compra directa A, sector pecuario. */
  LIQUIDACION_COMPRA_DIRECTA_A_PECUARIO = 35,
  /** Liquidación de compra directa A, sector pecuario (ajustes negativos). */
  LIQUIDACION_COMPRA_DIRECTA_A_PECUARIO_AJUSTE_NEGATIVO = 36,
  /** Liquidación de compra directa B, sector pecuario. */
  LIQUIDACION_COMPRA_DIRECTA_B_PECUARIO = 37,
  /** Liquidación de compra directa B, sector pecuario (ajustes negativos). */
  LIQUIDACION_COMPRA_DIRECTA_B_PECUARIO_AJUSTE_NEGATIVO = 38,
  /** Liquidación primaria de granos: sin `numeroComprobante`, con `coe` (`3301…` o `3302…`, 12 dígitos). */
  LIQUIDACION_PRIMARIA_GRANOS = 45,
  /** Liquidación primaria de granos (ajustes negativos): con `coe` y `coeOriginal`. */
  LIQUIDACION_PRIMARIA_GRANOS_AJUSTE_NEGATIVO = 46,
  /** Liquidación para compra de caña de azúcar A. */
  LIQUIDACION_CANA_AZUCAR_A = 47,
  /** Liquidación para compra de caña de azúcar A (ajustes negativos). */
  LIQUIDACION_CANA_AZUCAR_A_AJUSTE_NEGATIVO = 48,
  /** Cuenta de venta y líquido producto B, sector avícola. */
  CVLP_B_AVICOLA = 49,
  /** Cuenta de venta y líquido producto B, sector avícola (ajustes negativos). */
  CVLP_B_AVICOLA_AJUSTE_NEGATIVO = 50,
  /** Liquidación de compra directa B, sector avícola. */
  LIQUIDACION_COMPRA_DIRECTA_B_AVICOLA = 53,
  /** Liquidación de compra directa B, sector avícola (ajustes negativos). */
  LIQUIDACION_COMPRA_DIRECTA_B_AVICOLA_AJUSTE_NEGATIVO = 54,
  /** Liquidación de contratación de crianza de pollos parrilleros B, sector avícola. */
  LIQUIDACION_CRIANZA_POLLOS_B = 57,
  /** Liquidación de contratación de crianza de pollos parrilleros B (ajustes negativos). */
  LIQUIDACION_CRIANZA_POLLOS_B_AJUSTE_NEGATIVO = 58,
  /** Liquidación secundaria de granos: sin `numeroComprobante`, con `coe` (`331…`, 12 dígitos). */
  LIQUIDACION_SECUNDARIA_GRANOS = 63,
  /** Liquidación única comercial impositiva. */
  LIQUIDACION_UNICA_COMERCIAL_IMPOSITIVA = 64,
  /** Nota de crédito de la liquidación única comercial impositiva. */
  NOTA_CREDITO_LIQUIDACION_UNICA = 65,
  /** Nota de débito de la liquidación única comercial impositiva. */
  NOTA_DEBITO_LIQUIDACION_UNICA = 66,
}

/** Tabla CONDICION (manual, 5.4). */
export enum Condicion {
  INSCRIPTO = 1,
  NO_INSCRIPTO = 2,
  NO_CATEGORIZADO = 3,
}

/** Tabla MOTIVO_DE_ANULACION (manual, 5.6). */
export enum MotivoAnulacion {
  CUIT_ERRONEA_SUJETO_RETENIDO = 1,
  FECHA_RETENCION_ERRONEA = 2,
  REGIMEN_INCORRECTO = 3,
  OTROS = 4,
}

/**
 * Tipos de comprobante "con valor negativo" o "de ajustes negativos" (tabla
 * TIPO_COMPROBANTE): admiten `importeComprobante` < 0. Uso interno.
 */
export const TIPOS_CON_VALOR_NEGATIVO: readonly number[] = [
  TipoComprobante.LIQUIDACION_SERVICIOS_PUBLICOS_A_NEGATIVA,
  TipoComprobante.LIQUIDACION_SERVICIOS_PUBLICOS_B_NEGATIVA,
  TipoComprobante.CVLP_A_PECUARIO_AJUSTE_NEGATIVO,
  TipoComprobante.CVLP_B_PECUARIO_AJUSTE_NEGATIVO,
  TipoComprobante.LIQUIDACION_COMPRA_A_PECUARIO_AJUSTE_NEGATIVO,
  TipoComprobante.LIQUIDACION_COMPRA_DIRECTA_A_PECUARIO_AJUSTE_NEGATIVO,
  TipoComprobante.LIQUIDACION_COMPRA_DIRECTA_B_PECUARIO_AJUSTE_NEGATIVO,
  TipoComprobante.LIQUIDACION_PRIMARIA_GRANOS_AJUSTE_NEGATIVO,
  TipoComprobante.LIQUIDACION_CANA_AZUCAR_A_AJUSTE_NEGATIVO,
  TipoComprobante.CVLP_B_AVICOLA_AJUSTE_NEGATIVO,
  TipoComprobante.LIQUIDACION_COMPRA_DIRECTA_B_AVICOLA_AJUSTE_NEGATIVO,
  TipoComprobante.LIQUIDACION_CRIANZA_POLLOS_B_AJUSTE_NEGATIVO,
];

/**
 * Tipos en los que `fechaComprobante` debe ser igual a `fechaRetencion`
 * (manual, 3.2.2); en el resto, menor o igual. Uso interno.
 */
export const TIPOS_FECHA_IGUAL_RETENCION: readonly number[] = [
  TipoComprobante.NOTA_CREDITO,
  ...TIPOS_CON_VALOR_NEGATIVO,
  TipoComprobante.LIQUIDACION_PRIMARIA_GRANOS,
  TipoComprobante.NOTA_CREDITO_LIQUIDACION_UNICA,
];

/**
 * Tabla REGIMEN_CONDICION (manual, 5.5): regímenes para los que `condicion` es
 * obligatoria, con las condiciones que admite cada uno. El manual no publica la
 * tabla REGIMEN completa (los regímenes válidos para el impuesto 216 los valida ARCA).
 */
const INSCRIPTO_O_NO_CATEGORIZADO: readonly Condicion[] = [Condicion.INSCRIPTO, Condicion.NO_CATEGORIZADO];
const CUALQUIER_CONDICION: readonly Condicion[] = [
  Condicion.INSCRIPTO,
  Condicion.NO_INSCRIPTO,
  Condicion.NO_CATEGORIZADO,
];
const NO_INSCRIPTO_O_NO_CATEGORIZADO: readonly Condicion[] = [Condicion.NO_INSCRIPTO, Condicion.NO_CATEGORIZADO];

const condiciones = (regimenes: readonly number[], admitidas: readonly Condicion[]) =>
  regimenes.map((r) => [r, admitidas] as const);

export const CONDICIONES_POR_REGIMEN: Readonly<Record<number, readonly Condicion[]>> = Object.fromEntries([
  ...condiciones(
    [
      208, 209, 210, 211, 212, 214, 215, 216, 217, 218, 219, 225, 252, 253, 257, 258, 260, 261, 280, 703, 704, 705, 706,
      707, 708,
    ],
    INSCRIPTO_O_NO_CATEGORIZADO,
  ),
  ...condiciones([686, 687, 688, 831], CUALQUIER_CONDICION),
  ...condiciones([867, 883], NO_INSCRIPTO_O_NO_CATEGORIZADO),
]);

/** Regímenes de la tabla REGIMEN_CONDICION (manual, 5.5): `condicion` es obligatoria. Ver `CONDICIONES_POR_REGIMEN`. */
export const REGIMENES_CON_CONDICION: readonly number[] = Object.keys(CONDICIONES_POR_REGIMEN).map(Number);

/**
 * Tipos de comprobante que exigen los datos del certificado original
 * (`numeroCertificadoOriginal`, `fechaRetencionCertificadoOriginal`,
 * `importeCertificadoOriginal`) (manual, 3.2.1). El tipo 45 los lleva solo
 * cuando es de ajuste: en ese tipo son opcionales (ver
 * `TIPOS_CON_CERTIFICADO_ORIGINAL_OPCIONAL`).
 */
export const TIPOS_CON_CERTIFICADO_ORIGINAL: readonly number[] = [
  TipoComprobante.NOTA_CREDITO,
  ...TIPOS_CON_VALOR_NEGATIVO,
  TipoComprobante.NOTA_CREDITO_LIQUIDACION_UNICA,
  TipoComprobante.NOTA_DEBITO_LIQUIDACION_UNICA,
];

/** Tipos en los que los datos del certificado original son opcionales: la liquidación primaria de granos de ajuste (45). */
export const TIPOS_CON_CERTIFICADO_ORIGINAL_OPCIONAL: readonly number[] = [TipoComprobante.LIQUIDACION_PRIMARIA_GRANOS];

/** Tipos de comprobante que exigen `cae` (manual, 3.2.1). En el resto no corresponde. */
export const TIPOS_CON_CAE: readonly number[] = [
  TipoComprobante.CVLP_A_PECUARIO,
  TipoComprobante.CVLP_A_PECUARIO_AJUSTE_NEGATIVO,
  TipoComprobante.CVLP_B_PECUARIO,
  TipoComprobante.CVLP_B_PECUARIO_AJUSTE_NEGATIVO,
  TipoComprobante.LIQUIDACION_COMPRA_A_PECUARIO,
  TipoComprobante.LIQUIDACION_COMPRA_A_PECUARIO_AJUSTE_NEGATIVO,
  TipoComprobante.LIQUIDACION_COMPRA_DIRECTA_A_PECUARIO,
  TipoComprobante.LIQUIDACION_COMPRA_DIRECTA_A_PECUARIO_AJUSTE_NEGATIVO,
  TipoComprobante.LIQUIDACION_COMPRA_DIRECTA_B_PECUARIO,
  TipoComprobante.LIQUIDACION_COMPRA_DIRECTA_B_PECUARIO_AJUSTE_NEGATIVO,
  TipoComprobante.LIQUIDACION_CANA_AZUCAR_A,
  TipoComprobante.LIQUIDACION_CANA_AZUCAR_A_AJUSTE_NEGATIVO,
  TipoComprobante.CVLP_B_AVICOLA,
  TipoComprobante.CVLP_B_AVICOLA_AJUSTE_NEGATIVO,
  TipoComprobante.LIQUIDACION_COMPRA_DIRECTA_B_AVICOLA,
  TipoComprobante.LIQUIDACION_COMPRA_DIRECTA_B_AVICOLA_AJUSTE_NEGATIVO,
  TipoComprobante.LIQUIDACION_CRIANZA_POLLOS_B,
  TipoComprobante.LIQUIDACION_CRIANZA_POLLOS_B_AJUSTE_NEGATIVO,
  TipoComprobante.LIQUIDACION_UNICA_COMERCIAL_IMPOSITIVA,
  TipoComprobante.NOTA_CREDITO_LIQUIDACION_UNICA,
  TipoComprobante.NOTA_DEBITO_LIQUIDACION_UNICA,
];

/**
 * Tipos de comprobante que se identifican con `coe` en lugar de
 * `numeroComprobante` (manual, 3.2.1): liquidaciones de granos.
 */
export const TIPOS_CON_COE: readonly number[] = [
  TipoComprobante.LIQUIDACION_PRIMARIA_GRANOS,
  TipoComprobante.LIQUIDACION_PRIMARIA_GRANOS_AJUSTE_NEGATIVO,
  TipoComprobante.LIQUIDACION_SECUNDARIA_GRANOS,
];
