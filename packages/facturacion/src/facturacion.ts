import {
  ArcaRechazoError,
  ArcaResponseError,
  formatDate,
  formatDateTimeAR,
  formatServiceErrors,
  normalizeCuit,
  roundHalfEven,
} from '@ramiidv/arca-common';
import {
  IVA_RATES,
  Concepto,
  DocTipo,
  CondicionIva,
  Moneda,
  isTipoC,
  TRIBUTOS_TRANSPARENCIA_FISCAL,
  WSFE_CAEA_NUMERO_NO_CORRESPONDE,
  WSFE_NUMERO_NO_CORRESPONDE,
} from './constants.js';
import { ArcaWSFEError } from './errors.js';
import type { OperacionEmision } from './errors.js';
import { checkIdentificacionConsumidorFinal, fail, validateFacturarOpts, validateItems } from './validation.js';
import type {
  LineItem,
  FacturarOpts,
  Importes,
  FacturaResult,
  InvoiceDetail,
  AlicuotaIva,
  TransparenciaFiscal,
  FECAESolicitarResult,
  CaeaRegInfResult,
  FECompConsultarResult,
  ComprobanteArmado,
  IntentoComprobante,
  ComprobanteAsociado,
  MensajeArca,
  Tributo,
} from './types.js';

/**
 * Pasa un importe a centavos enteros, redondeando mitad al par sobre el valor
 * decimal escrito (1.005 → 100, 1.015 → 102).
 */
function toCents(n: number): number {
  return Math.round(roundHalfEven(n, 2) * 100);
}

/** `undefined` si el valor no vino (o vino vacío); si no, como string. */
export const optString = (v: unknown): string | undefined =>
  v === undefined || v === null || v === '' ? undefined : String(v);

function fromCents(c: number): number {
  return c / 100;
}

/**
 * Redondea un importe a 2 decimales (WSFEv1: Double (13+2) según el manual),
 * mitad al par: el criterio de redondeo del servicio es Round Half Even.
 */
export function redondear2(n: number): number {
  return roundHalfEven(n, 2);
}

/** Alícuota en puntos básicos (21% → 2100, 10,5% → 1050) para operar con enteros. */
function rateBasisPoints(ivaId: number): number {
  return Math.round(IVA_RATES[ivaId as keyof typeof IVA_RATES] * 100);
}

/**
 * Formatea una fecha y hora como `yyyymmddhhmmss` (hora de Argentina), el
 * formato de `CbteFchHsGen`. Acepta un `Date` o un string de 14 dígitos (se
 * valida que la fecha y la hora existan).
 *
 * @throws ArcaValidationError si el valor no es válido.
 */
export function formatFechaHora(value: Date | string, field = 'fechaHora'): string {
  if (typeof value === 'string') {
    const m = /^(\d{8})(\d{2})(\d{2})(\d{2})$/.exec(value);
    if (!m) fail(field, `${field} debe tener formato yyyymmddhhmmss`, value);
    try {
      formatDate(m[1]);
    } catch {
      fail(field, `${field}: la fecha no existe`, value);
    }
    if (Number(m[2]) > 23 || Number(m[3]) > 59 || Number(m[4]) > 59)
      fail(field, `${field}: la hora no es válida`, value);
    return value;
  }
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) fail(field, `${field} no es una fecha válida`, value);
  // "AAAA-MM-DDTHH:mm:ss-03:00" → "AAAAMMDDHHmmss"
  return formatDateTimeAR(value).replace(/\D/g, '').slice(0, 14);
}

type BucketKey = number | 'exento' | 'noGravado' | 'tipoC';

interface Bucket {
  key: BucketKey;
  /** Alícuota en puntos básicos (0 para exento, no gravado y tipo C) */
  rateBp: number;
  /** Base informada por items con `neto` (centavos) */
  netoCents: number;
  /** Precio final informado por items con `total` (centavos) */
  totalCents: number;
}

function itemAmountCents(item: LineItem): { neto: number; total: number } {
  return item.total !== undefined ? { neto: 0, total: toCents(item.total) } : { neto: toCents(item.neto), total: 0 };
}

/**
 * Calcula los importes de una factura a partir de line items.
 *
 * - Items con `iva` → gravados (ImpNeto + ImpIVA), agrupados por alícuota en el array Iva
 * - Items con `exento: true` → exentos (ImpOpEx)
 * - Items sin `iva` ni `exento` → no gravados (ImpTotConc)
 * - Para comprobantes tipo C (monotributista): no discrimina IVA, todo va a ImpNeto
 *
 * Cada item lleva `neto` (sin IVA) o `total` (IVA incluido). Con `total`, la
 * base se despeja como `total / (1 + alícuota)` redondeada, y el IVA es la
 * diferencia, así que base + IVA = total exacto.
 *
 * `descuentoGlobal` (monto final, IVA incluido) se prorratea entre alícuotas,
 * exento y no gravado en proporción a su total; el resto de redondeo del
 * prorrateo se asigna al grupo de mayor base. No afecta tributos.
 *
 * Todo se calcula en centavos enteros: la suma de BaseImp + Importe de todas
 * las alícuotas + exento + no gravado + tributos es exactamente ImpTotal.
 *
 * Salvo en tipo C, `importes.transparenciaFiscal` trae los importes de la RG
 * 5614 (ver `transparenciaFiscal`); para eso los tributos necesitan su `id`.
 *
 * @param items - Line items
 * @param opts - Opciones: tributos, si es tipo C, descuento global y los
 *   tributos que cuentan como "Otros Impuestos Nacionales Indirectos"
 * @returns Importes calculados e array de alícuotas IVA
 * @throws ArcaValidationError si un item es inválido o el descuento supera el total
 */
export function calcularTotales(
  items: LineItem[],
  opts?: {
    tributos?: { id?: number; importe: number }[];
    tipoC?: boolean;
    descuentoGlobal?: number;
    tributosTransparencia?: readonly number[];
  },
): { importes: Importes; iva: AlicuotaIva[] } {
  validateItems(items, opts?.descuentoGlobal);
  const tipoC = opts?.tipoC ?? false;
  const buckets = new Map<BucketKey, Bucket>();

  const bucketFor = (key: BucketKey, rateBp: number): Bucket => {
    let b = buckets.get(key);
    if (!b) {
      b = { key, rateBp, netoCents: 0, totalCents: 0 };
      buckets.set(key, b);
    }
    return b;
  };

  for (const item of items) {
    const { neto, total } = itemAmountCents(item);
    let bucket: Bucket;
    if (tipoC) {
      bucket = bucketFor('tipoC', 0);
    } else if (item.exento) {
      bucket = bucketFor('exento', 0);
    } else if (item.iva !== undefined) {
      bucket = bucketFor(item.iva, rateBasisPoints(item.iva));
    } else {
      bucket = bucketFor('noGravado', 0);
    }
    bucket.netoCents += neto;
    bucket.totalCents += total;
  }

  const list = [...buckets.values()];

  // Precio final de cada grupo antes del descuento.
  const finals = list.map((b) => {
    const ivaSobreNeto = dividirMitadPar(BigInt(b.netoCents) * BigInt(b.rateBp), 10_000);
    return b.netoCents + ivaSobreNeto + b.totalCents;
  });
  // Base de cada grupo antes del descuento (para elegir el grupo que absorbe el resto).
  const basesPrevias = list.map((b) => b.netoCents + baseDesdeTotal(b.totalCents, b.rateBp));

  const descuentoCents = toCents(opts?.descuentoGlobal ?? 0);
  const totalItemsCents = finals.reduce((a, b) => a + b, 0);
  if (descuentoCents > totalItemsCents) {
    fail(
      'descuentoGlobal',
      `descuentoGlobal (${fromCents(descuentoCents)}) no puede superar el total de los items (${fromCents(totalItemsCents)})`,
      opts?.descuentoGlobal,
    );
  }
  const shares = prorratear(descuentoCents, finals, basesPrevias);

  let impNeto = 0;
  let impIVA = 0;
  let impOpEx = 0;
  let impTotConc = 0;
  const ivaArray: AlicuotaIva[] = [];

  list.forEach((b, i) => {
    let base: number;
    let iva: number;
    if (descuentoCents > 0) {
      const final = finals[i] - shares[i];
      base = baseDesdeTotal(final, b.rateBp);
      iva = final - base;
    } else {
      base = basesPrevias[i];
      iva = finals[i] - base;
    }

    if (b.key === 'tipoC') {
      impNeto += base;
    } else if (b.key === 'exento') {
      impOpEx += base;
    } else if (b.key === 'noGravado') {
      impTotConc += base;
    } else {
      impNeto += base;
      impIVA += iva;
      ivaArray.push({ id: b.key, baseImp: fromCents(base), importe: fromCents(iva) });
    }
  });

  const idsTransparencia = new Set(opts?.tributosTransparencia ?? TRIBUTOS_TRANSPARENCIA_FISCAL);
  let impTrib = 0;
  let otrosIndirectos = 0;
  for (const t of opts?.tributos ?? []) {
    const cents = toCents(t.importe);
    impTrib += cents;
    if (t.id !== undefined && idsTransparencia.has(t.id)) otrosIndirectos += cents;
  }

  const impTotal = impNeto + impIVA + impOpEx + impTotConc + impTrib;

  const importes: Importes = {
    total: fromCents(impTotal),
    neto: fromCents(impNeto),
    iva: fromCents(impIVA),
    exento: fromCents(impOpEx),
    noGravado: fromCents(impTotConc),
    tributos: fromCents(impTrib),
  };
  if (descuentoCents > 0) importes.descuento = fromCents(descuentoCents);
  if (!tipoC) {
    importes.transparenciaFiscal = {
      ivaContenido: fromCents(impIVA),
      otrosImpuestosNacionalesIndirectos: fromCents(otrosIndirectos),
    };
  }

  return { importes, iva: ivaArray };
}

/**
 * Importes del "Régimen de Transparencia Fiscal al Consumidor (Ley 27.743)"
 * que la RG 5614/2024 pide mostrar en el comprobante impreso a consumidores
 * finales, exentos y monotributistas (en la práctica, clase B):
 *
 * - "IVA Contenido": la suma del IVA de `iva`.
 * - "Otros Impuestos Nacionales Indirectos": la suma de los `tributos` cuyo
 *   `id` está en `opts.tributos` (default `TRIBUTOS_TRANSPARENCIA_FISCAL`:
 *   impuestos nacionales e internos). Un tributo sin `id` no se cuenta.
 *
 * Sirve con los datos de un comprobante armado o consultado (`request`,
 * `resultGet`). No aplica a la clase C: el monotributista no discrimina IVA.
 */
export function transparenciaFiscal(
  comprobante: {
    iva?: readonly (Pick<AlicuotaIva, 'importe'> & Partial<AlicuotaIva>)[];
    tributos?: readonly (Pick<Tributo, 'importe'> & Partial<Tributo>)[];
  },
  opts?: { tributos?: readonly number[] },
): TransparenciaFiscal {
  const ids = new Set(opts?.tributos ?? TRIBUTOS_TRANSPARENCIA_FISCAL);
  let ivaCents = 0;
  for (const a of comprobante.iva ?? []) ivaCents += toCents(Number(a.importe));
  let otrosCents = 0;
  for (const t of comprobante.tributos ?? []) {
    if (t.id !== undefined && ids.has(Number(t.id))) otrosCents += toCents(Number(t.importe));
  }
  return { ivaContenido: fromCents(ivaCents), otrosImpuestosNacionalesIndirectos: fromCents(otrosCents) };
}

/** Despeja la base de un precio final: total / (1 + alícuota), redondeada al centavo (mitad al par). */
function baseDesdeTotal(totalCents: number, rateBp: number): number {
  if (rateBp === 0) return totalCents;
  return dividirMitadPar(BigInt(totalCents) * 10_000n, 10_000 + rateBp);
}

/**
 * `n / denominador` (enteros, denominador > 0) redondeado al entero,
 * mitad al par (Round Half Even, el criterio del manual de WSFEv1): 5 / 10 → 0,
 * 15 / 10 → 2. Opera con enteros (BigInt), sin errores de punto flotante.
 * Simétrico para negativos.
 */
function dividirMitadPar(n: bigint, denominador: number): number {
  const d = BigInt(denominador);
  const negativo = n < 0n;
  const abs = negativo ? -n : n;
  let q = abs / d;
  const resto2 = (abs % d) * 2n;
  if (resto2 > d || (resto2 === d && q % 2n === 1n)) q += 1n;
  const r = Number(negativo ? -q : q);
  return r === 0 ? 0 : r;
}

/**
 * Reparte `monto` centavos (<= suma de `pesos`) en proporción a `pesos`. Los
 * centavos que sobran del redondeo se asignan de a uno, empezando por el
 * índice de mayor `base` y sin que ninguna parte supere su peso (ningún grupo
 * queda negativo). Usa BigInt para no perder precisión con montos grandes.
 */
function prorratear(monto: number, pesos: number[], bases: number[]): number[] {
  const shares = pesos.map(() => 0);
  const totalPesos = pesos.reduce((a, b) => a + b, 0);
  if (monto === 0 || totalPesos <= 0) return shares;

  pesos.forEach((p, i) => {
    shares[i] = Number((BigInt(monto) * BigInt(p)) / BigInt(totalPesos));
  });

  let resto = monto - shares.reduce((a, b) => a + b, 0);
  const porBase = bases.map((_, i) => i).sort((a, b) => bases[b] - bases[a]);
  while (resto > 0) {
    for (const i of porBase) {
      if (resto === 0) break;
      if (shares[i] < pesos[i]) {
        shares[i]++;
        resto--;
      }
    }
  }
  return shares;
}

/** Importes y alícuotas de IVA de un `FacturarOpts` (valida items y descuento). */
export function totalesDe(
  opts: FacturarOpts,
  tributosTransparencia?: readonly number[],
): { importes: Importes; iva: AlicuotaIva[] } {
  return calcularTotales(opts.items, {
    tributos: opts.tributos,
    tipoC: isTipoC(opts.cbteTipo),
    descuentoGlobal: opts.descuentoGlobal,
    tributosTransparencia,
  });
}

/**
 * Valida `opts`, calcula los importes y aplica el tope de identificación del
 * consumidor final. Paso común de `armarComprobante` y `Arca`. Uso interno.
 */
export function validarYTotalizar(
  opts: FacturarOpts,
  ctx?: OpcionesComprobante & { cuitEmisor?: number },
): { importes: Importes; iva: AlicuotaIva[] } {
  validateFacturarOpts(opts, { cuitEmisor: ctx?.cuitEmisor, ahora: ctx?.ahora });
  const totales = totalesDe(opts, ctx?.tributosTransparenciaFiscal);
  checkIdentificacionConsumidorFinal(opts, totales.importes.total, ctx?.montoIdentificacionConsumidorFinal);
  return totales;
}

/** Opciones de `armarComprobante` que en `Arca` vienen de la config. */
export interface OpcionesComprobante {
  /** Hora actual (reloj de ARCA). Default: ahora. */
  ahora?: Date;
  /** Ver `ArcaConfig.montoIdentificacionConsumidorFinal`. */
  montoIdentificacionConsumidorFinal?: number;
  /** Ver `ArcaConfig.tributosTransparenciaFiscal`. */
  tributosTransparenciaFiscal?: readonly number[];
}

/**
 * Construye un InvoiceDetail a partir de FacturarOpts y un número de comprobante.
 * No valida: usar `armarComprobante` para validar y armar.
 *
 * @param ahora - Fecha a usar si `opts.fecha` no viene (default: ahora). Permite
 *   aplicar el desfase de reloj.
 * @param totales - Importes ya calculados con `totalesDe(opts)` (si no, se calculan).
 */
export function buildInvoiceDetail(
  opts: FacturarOpts,
  cbteNum: number,
  ahora: Date = new Date(),
  totales: { importes: Importes; iva: AlicuotaIva[] } = totalesDe(opts),
): { detail: InvoiceDetail; importes: Importes } {
  const esServicio = opts.servicio !== undefined;
  const concepto = opts.concepto ?? (esServicio ? Concepto.SERVICIOS : Concepto.PRODUCTOS);
  const { importes, iva: ivaArray } = totales;

  const fecha = formatDate(opts.fecha ?? ahora);
  const moneda = opts.moneda ?? Moneda.PESOS;
  // MonCotiz: 1 para pesos; en moneda extranjera puede omitirse si CanMisMonExt = "S" (validación 10038).
  const cotizacion = opts.cotizacion ?? (moneda === Moneda.PESOS ? 1 : undefined);

  const detail: InvoiceDetail = {
    concepto: concepto,
    docTipo: opts.docTipo ?? DocTipo.CONSUMIDOR_FINAL,
    docNro: opts.docNro ?? 0,
    cbteDesde: cbteNum,
    cbteHasta: cbteNum,
    cbteFch: fecha,
    impTotal: importes.total,
    impTotConc: importes.noGravado,
    impNeto: importes.neto,
    impOpEx: importes.exento,
    impTrib: importes.tributos,
    impIva: importes.iva,
    monId: moneda,
  };
  if (cotizacion !== undefined) detail.monCotiz = cotizacion;

  // CondicionIVAReceptorId: obligatorio según RG 5616 (validación 10246). Solo se
  // completa por defecto para consumidor final sin identificar.
  const docTipo = opts.docTipo ?? DocTipo.CONSUMIDOR_FINAL;
  if (opts.condicionIva != null) {
    detail.condicionIvaReceptorId = opts.condicionIva;
  } else if (docTipo === DocTipo.CONSUMIDOR_FINAL) {
    detail.condicionIvaReceptorId = CondicionIva.CONSUMIDOR_FINAL;
  }

  // CanMisMonExt: requerido para moneda extranjera
  if (opts.canMisMonExt) {
    detail.canMisMonExt = opts.canMisMonExt;
  }

  if (ivaArray.length > 0) {
    detail.iva = ivaArray;
  }

  if (opts.servicio) {
    detail.fchServDesde = formatDate(opts.servicio.desde);
    detail.fchServHasta = formatDate(opts.servicio.hasta);
  }
  // FchVtoPago: servicios (concepto 2/3) y FCE (validaciones 10049 y 10163).
  const vtoPago = opts.vtoPago ?? opts.servicio?.vtoPago;
  if (vtoPago !== undefined) detail.fchVtoPago = formatDate(vtoPago);

  if (opts.tributos && opts.tributos.length > 0) {
    detail.tributos = opts.tributos.map(
      (t): Tributo => ({ ...t, baseImp: redondear2(t.baseImp), importe: redondear2(t.importe) }),
    );
  }

  if (opts.cbtesAsoc && opts.cbtesAsoc.length > 0) {
    detail.cbtesAsoc = opts.cbtesAsoc.map(
      (c): ComprobanteAsociado => ({
        tipo: c.tipo,
        ptoVta: c.ptoVta,
        nro: c.nro,
        ...(c.cuit !== undefined && { cuit: normalizeCuit(c.cuit) }),
        ...(c.fecha !== undefined && { cbteFch: formatDate(c.fecha) }),
      }),
    );
  }

  if (opts.opcionales && opts.opcionales.length > 0) {
    detail.opcionales = opts.opcionales;
  }

  if (opts.periodoAsoc) {
    detail.periodoAsoc = { fchDesde: formatDate(opts.periodoAsoc.desde), fchHasta: formatDate(opts.periodoAsoc.hasta) };
  }

  if (opts.compradores && opts.compradores.length > 0) {
    detail.compradores = opts.compradores.map((c) => ({ ...c, porcentaje: redondear2(c.porcentaje) }));
  }

  if (opts.actividades && opts.actividades.length > 0) {
    detail.actividades = opts.actividades.map((id) => ({ id }));
  }

  return { detail, importes };
}

/**
 * Valida y arma un comprobante listo para enviar, sin tocar la red.
 *
 * Devuelve también el `intento`: persistilo antes de enviar, y si el proceso se
 * cae o el resultado es incierto, pasalo a `recuperarComprobante`.
 *
 * @example
 * ```ts
 * const { request, importes, intento } = armarComprobante({
 *   ptoVta: 1, cbteTipo: CbteTipo.FACTURA_B, cbteNro: 151,
 *   items: [{ total: 1210, iva: IvaTipo.IVA_21 }],
 * });
 * ```
 */
export function armarComprobante(
  opts: FacturarOpts & { cbteNro: number },
  ctx?: OpcionesComprobante,
): ComprobanteArmado {
  const totales = validarYTotalizar(opts, ctx);
  const { detail, importes } = buildInvoiceDetail(opts, opts.cbteNro, ctx?.ahora, totales);
  return {
    request: detail,
    importes,
    intento: intentoDesdeComprobante(opts.ptoVta, opts.cbteTipo, detail),
  };
}

/** Arma el `IntentoComprobante` de un detalle ya armado (ej: uno persistido). */
export function intentoDesdeComprobante(ptoVta: number, cbteTipo: number, detail: InvoiceDetail): IntentoComprobante {
  return {
    ptoVta,
    cbteTipo,
    cbteNro: detail.cbteDesde,
    importeTotal: detail.impTotal,
    docTipo: detail.docTipo,
    docNro: Number(detail.docNro),
    fecha: detail.cbteFch,
  };
}

/**
 * Compara un comprobante consultado en ARCA con un intento de emisión.
 * Coincide si son iguales DocTipo, DocNro, CbteFch e ImpTotal (con tolerancia
 * de 0,01) y el comprobante está aprobado.
 */
export function coincideConIntento(consulta: FECompConsultarResult, intento: IntentoComprobante): boolean {
  const r = consulta.resultGet;
  return !!r && (r.resultado === undefined || r.resultado === 'A') && coincidenDatos(consulta, intento);
}

/** Como `coincideConIntento`, sin mirar el resultado (lo usa `recuperarComprobante`). */
export function coincidenDatos(consulta: FECompConsultarResult, intento: IntentoComprobante): boolean {
  const r = consulta.resultGet;
  if (!r) return false;
  return (
    Math.abs(Number(r.impTotal) - intento.importeTotal) <= 0.01 + 1e-9 &&
    Number(r.docTipo) === Number(intento.docTipo) &&
    Number(r.docNro) === Number(intento.docNro) &&
    String(r.cbteFch) === String(intento.fecha)
  );
}

/** `events` de una respuesta decodificada de WSFEv1 (el `msg` faltante queda como `""`). */
export function eventosWsfe(result: { events?: MensajeArca[] } | undefined): MensajeArca[] {
  return mensajes(result?.events);
}

function mensajes(list?: MensajeArca[]): MensajeArca[] {
  return (list ?? []).map((m) => ({ code: m.code, msg: m.msg ?? '' }));
}

/**
 * `ArcaRechazoError` para un comprobante de WSFEv1 con `Resultado` "R". En
 * WSFEv1 los motivos del rechazo de un comprobante vienen como observaciones
 * (`Obs`); los `Errors` del request llegan antes como `ArcaWSFEError`.
 */
function rechazoWsfe(
  operacion: OperacionEmision | 'FECompConsultar',
  cbte: { cbteTipo: number; ptoVta: number; cbteNro: number },
  observaciones: MensajeArca[] = [],
): ArcaRechazoError {
  const obs = mensajes(observaciones);
  const motivos = obs.length > 0 ? `: ${formatServiceErrors(obs)}` : '';
  return new ArcaRechazoError(
    `${operacion}: ARCA rechazó el comprobante ${cbte.cbteTipo}-${cbte.ptoVta}-${cbte.cbteNro}${motivos}`,
    { operacion, observaciones: obs },
  );
}

/**
 * Parsea la respuesta de FECAESolicitar (o FECAEARegInformativo) de **un**
 * comprobante a un `FacturaResult` (siempre aprobado).
 *
 * @param enviado - Operación (define `tipoCodAut`: "A" en FECAEARegInformativo),
 *   y moneda y cotización enviadas (no vienen en la respuesta, para el QR).
 *   `caea`: el CAEA informado, por si la respuesta no lo repite.
 * @throws ArcaRechazoError si ARCA rechazó el comprobante (`Resultado` "R").
 * @throws ArcaResponseError (`uncertain: true`) si la respuesta no tiene el
 *   comprobante, trae otro `Resultado` o lo aprueba sin CAE.
 */
export function parseFacturaResult(
  result: FECAESolicitarResult | CaeaRegInfResult,
  importes: Importes,
  enviado: {
    operacion: OperacionEmision;
    moneda?: string;
    cotizacion?: number;
    caea?: string;
  },
): FacturaResult {
  const op = enviado.operacion;
  const det = result.feDetResp[0];
  if (!det) throw new ArcaResponseError(`Respuesta de ${op} sin FECAEDetResponse`, true);
  const cbte = {
    cbteTipo: Number(result.feCabResp.cbteTipo),
    ptoVta: Number(result.feCabResp.ptoVta),
    cbteNro: Number(det.cbteDesde),
  };
  if (det.resultado === 'R') throw rechazoWsfe(op, cbte, det.observaciones);
  if (det.resultado !== 'A') throw new ArcaResponseError(`${op}: Resultado inesperado "${det.resultado}"`, true);
  // En FECAEARegInformativo el código es el CAEA y no hay vencimiento por comprobante.
  const cae = optString(det.cae ?? det.caea) ?? optString(enviado.caea);
  if (cae === undefined) throw new ArcaResponseError(`${op} aprobó el comprobante sin informar el CAE`, true);

  return {
    cae,
    caeVencimiento: optString(det.caeFchVto),
    ...cbte,
    importes,
    observaciones: mensajes(det.observaciones),
    eventos: eventosWsfe(result),
    fecha: optString(det.cbteFch),
    docTipo: det.docTipo === undefined ? undefined : Number(det.docTipo),
    docNro: det.docNro === undefined ? undefined : Number(det.docNro),
    moneda: enviado.moneda,
    cotizacion: enviado.cotizacion,
    tipoCodAut: op === 'FECAEARegInformativo' ? 'A' : 'E',
    raw: result,
  };
}

/**
 * Arma un FacturaResult a partir de un comprobante consultado con FECompConsultar
 * (lo usa `recuperarComprobante`).
 *
 * @throws ArcaRechazoError (`operacion: "FECompConsultar"`) si ARCA informa el
 *   comprobante como rechazado (`Resultado` "R").
 * @throws ArcaResponseError si trae otro `Resultado` o no tiene código de autorización.
 */
export function facturaResultDesdeConsulta(
  consulta: FECompConsultarResult,
  opts?: Pick<OpcionesComprobante, 'tributosTransparenciaFiscal'>,
): FacturaResult {
  const r = consulta.resultGet;
  const cbte = { cbteTipo: Number(r.cbteTipo), ptoVta: Number(r.ptoVta), cbteNro: Number(r.cbteDesde) };
  if (r.resultado === 'R') throw rechazoWsfe('FECompConsultar', cbte, r.observaciones);
  if (r.resultado !== undefined && r.resultado !== 'A') {
    throw new ArcaResponseError(`FECompConsultar: Resultado inesperado "${r.resultado}"`);
  }
  const cae = optString(r.codAutorizacion);
  if (cae === undefined) {
    throw new ArcaResponseError(
      `FECompConsultar: el comprobante ${cbte.cbteTipo}-${cbte.ptoVta}-${cbte.cbteNro} no tiene CodAutorizacion`,
    );
  }
  const importes: Importes = {
    total: Number(r.impTotal),
    neto: Number(r.impNeto),
    iva: Number(r.impIva),
    exento: Number(r.impOpEx),
    noGravado: Number(r.impTotConc),
    tributos: Number(r.impTrib),
  };
  if (!isTipoC(cbte.cbteTipo)) {
    importes.transparenciaFiscal = transparenciaFiscal(r, { tributos: opts?.tributosTransparenciaFiscal });
  }
  return {
    cae,
    caeVencimiento: optString(r.fchVto),
    ...cbte,
    importes,
    observaciones: mensajes(r.observaciones),
    eventos: eventosWsfe(consulta),
    fecha: optString(r.cbteFch),
    docTipo: Number(r.docTipo),
    docNro: Number(r.docNro),
    moneda: optString(r.monId),
    cotizacion: r.monCotiz === undefined || r.monCotiz === null ? undefined : Number(r.monCotiz),
    tipoCodAut: r.emisionTipo === 'CAEA' ? 'A' : 'E',
    raw: consulta,
  };
}

/**
 * `true` si un mensaje 10016 se refiere solo a la fecha (`CbteFch` fuera de
 * rango) y no al número. El manual usa el mismo código para ambos rechazos;
 * un mensaje que menciona el número (o es ambiguo, como "El numero o fecha
 * del comprobante no se corresponde con el proximo a autorizar") se trata
 * como posible número ya usado.
 */
function esRechazoPorFecha(msg: string): boolean {
  const m = msg
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  const mencionaNumero = /\bnumero\b|\bnro\b|cbtedesde|proximo a autorizar/.test(m);
  const mencionaFecha = /\bfecha\b|cbtefch/.test(m);
  return mencionaFecha && !mencionaNumero;
}

function es10016PorNumero(e: { code: number | string; msg: string }): boolean {
  return Number(e.code) === WSFE_NUMERO_NO_CORRESPONDE && !esRechazoPorFecha(String(e.msg ?? ''));
}

/** 703 de FECAEARegInformativo: el número no es el último informado + 1. */
function es703(e: { code: number | string }): boolean {
  return Number(e.code) === WSFE_CAEA_NUMERO_NO_CORRESPONDE;
}

/**
 * `true` si el error de una emisión indica que el número ya fue usado: ARCA
 * rechazó este envío, pero un intento anterior con el mismo número pudo
 * haberse autorizado. Resolverlo con `recuperarComprobante` antes de marcar el
 * comprobante como rechazado.
 *
 * - `ArcaRechazoError` de FECAESolicitar (`facturar`, `notaCredito`,
 *   `notaDebito`): validación 10016 por número en las observaciones. El 10016
 *   por fecha (`CbteFch` fuera de rango o anterior al último emitido) devuelve
 *   `false`: no hay nada que recuperar, hay que corregir la fecha. Si el
 *   mensaje es ambiguo (menciona número y fecha) devuelve `true`, porque
 *   `recuperarComprobante` es solo una consulta.
 * - `ArcaRechazoError` de FECAEARegInformativo (`registrarFacturaCAEA`):
 *   además, la validación 703 ("debe ser mayor en 1 al último informado").
 * - `ArcaWSFEError`: los mismos códigos en `errors`.
 *
 * Cualquier otro valor (incluido un rechazo de WSFEX o de `recuperarComprobante`)
 * devuelve `false`.
 *
 * @example
 * ```ts
 * try {
 *   await arca.facturar(opts);
 * } catch (e) {
 *   if (requiereRecuperacion(e)) await arca.recuperarComprobante(intento);
 * }
 * ```
 */
export function requiereRecuperacion(error: unknown): boolean {
  if (error instanceof ArcaWSFEError) {
    // Los códigos 7xx son exclusivos de las validaciones de CAEA.
    return error.errors.some((e) => es10016PorNumero(e) || es703(e));
  }
  if (error instanceof ArcaRechazoError) {
    if (error.operacion !== 'FECAESolicitar' && error.operacion !== 'FECAEARegInformativo') return false;
    const caea = error.operacion === 'FECAEARegInformativo';
    return [...error.errors, ...error.observaciones].some((o) => es10016PorNumero(o) || (caea && es703(o)));
  }
  return false;
}
