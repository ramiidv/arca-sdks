import {
  ArcaAuthError,
  ArcaResponseError,
  ArcaServiceError,
  ArcaSoapError,
  buildXml,
  ensureArray,
  extractMethodResult,
  parseServerStatus,
  SoapServiceClient,
  soapCall,
} from '@ramiidv/arca-common';
import type { CallOptions, ServiceClientConfig } from '@ramiidv/arca-common';
import { decodeResponse } from '@ramiidv/arca-common/schema';
import type { Schema } from '@ramiidv/arca-common/schema';
import { SIRE_NAMESPACE } from './constants.js';
import { ArcaSireServiceError } from './errors.js';
import type { SireOperacion } from './errors.js';
import { CERTIFICADO, CERTIFICADO_ANULACION, CERTIFICADO_CONSULTADO, CERTIFICADO_RESULT } from './schemas.js';
import type {
  CertificadoAnulacionRequest,
  CertificadoConsultado,
  CertificadoRequest,
  CertificadoResult,
  ConsultaPorComprobanteRequest,
  SireHeaderInfo,
  SireServerStatus,
  WsAuth,
} from './types.js';

/**
 * Configuración del cliente SOAP de bajo nivel: `endpoint` (ver `ENDPOINTS.sire`)
 * y `transport` opcional (timeout, reintentos de `dummy` y de las consultas,
 * eventos, fetch, TLS legacy; `emitir`/`anular` nunca se reintentan). El namespace lo fija el
 * cliente (`SIRE_NAMESPACE`).
 */
export type SireClientConfig = ServiceClientConfig;

/**
 * Faults con `faultcode` `soapenv:Server` que son rechazos previos a procesar
 * el request: XML que no cumple
 * el schema (`XML invalido, no cumple el schema: ...`) y request mal formado.
 *
 * Anclados al inicio del mensaje: un Fault de sistema que mencione estos textos
 * en el medio no debe pasar por rechazo, porque un rechazo no es incierto y el
 * integrador podría reintentar una emisión que sí se registró.
 */
const REJECTION_FAULT_PATTERNS = [/^XML invalido\b/i, /^Request mal formado\b/i];

/**
 * Faults de token/sign faltante o inválido. El manual no publica la lista; los
 * que responde SIRE son `MISSING_AUTHENTICATION_TOKEN`, `CANT_PARSE_TOKEN`,
 * `CANT_VERIFY_SIGN` (cubiertos por el patrón `XXX_TOKEN`/`XXX_SIGN`),
 * `BAD_SERVICE` (ticket de otro servicio) y `CANT_VERIFY_DATA` (token y sign que
 * no se corresponden). Todos con `soapenv:Server` y `faultstring` igual al
 * código. Se lanzan como `ArcaAuthError` (el ticket cacheado no se borra: ver
 * `ArcaSire.emitirCertificado`).
 */
const AUTH_FAULT_PATTERN = /^[A-Z_]*(TOKEN|SIGN)[A-Z_]*$/;
const AUTH_FAULT_CODES: ReadonlySet<string> = new Set(['BAD_SERVICE', 'CANT_VERIFY_DATA']);

function isAuthFault(message: string): boolean {
  return AUTH_FAULT_PATTERN.test(message) || AUTH_FAULT_CODES.has(message);
}

/** El servidor de SIRE escapa dos veces las entidades del faultstring (`&amp;apos;`). */
function decodeEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/** Nombre local del faultcode (`soapenv:Client` → `Client`). */
function faultCodeName(faultCode: string | undefined): string | undefined {
  return faultCode?.trim().split(':').pop();
}

/** Copia los campos definidos de `source` en el orden del schema (`xs:sequence`). */
function pick(source: object, schema: Schema): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(schema)) {
    const value = (source as Record<string, unknown>)[key];
    if (value !== undefined && value !== null) out[key] = value;
  }
  return out;
}

/**
 * Cliente SOAP de bajo nivel del servicio SIRE certificado C2005.
 * No autentica ni valida: recibe el token/sign y los datos ya serializados.
 * Usar `ArcaSire` salvo que necesites controlar esos pasos.
 *
 * @example
 * ```ts
 * const client = new SireClient({ endpoint: ENDPOINTS.sire.testing, transport: { timeout: 30_000 } });
 * ```
 */
export class SireClient extends SoapServiceClient {
  constructor(config: SireClientConfig) {
    super({ endpoint: config.endpoint, namespace: SIRE_NAMESPACE, transport: config.transport });
  }

  /**
   * Estado de los servidores de SIRE (no requiere autenticación), con el
   * `HeaderInfo` de la respuesta (ambiente y versiones) si vino. No es una
   * emisión: un SOAP Fault se propaga como `ArcaSoapError` (nunca como
   * `ArcaSireServiceError`) y una respuesta incompleta lanza `ArcaResponseError`.
   */
  async dummy(opts?: CallOptions): Promise<SireServerStatus> {
    // soapCall directo (no `this.call`) para leer el header de la respuesta.
    const parsed = await soapCall(this.endpoint, buildXml({ 'ser:dummy': { '@_xmlns:ser': this.namespace } }), {
      ...this.transport,
      kind: 'consulta',
      soapAction: '',
      methodName: 'dummy',
      signal: opts?.signal,
      parseNumbers: false,
    });
    const status: SireServerStatus = parseServerStatus(extractMethodResult(parsed, 'dummy', { kind: 'consulta' }));
    const headerInfo = parseHeaderInfo(parsed);
    if (headerInfo) status.headerInfo = headerInfo;
    return status;
  }

  /**
   * Emite un certificado C2005 (`emitir`). Operación no idempotente: nunca se
   * reintenta y un error de transporte tiene `uncertain: true`. Un rechazo de
   * ARCA se lanza como `ArcaSireServiceError` (`operacion: 'emitir'`); una
   * respuesta inválida, como `ArcaResponseError` con `uncertain: true`.
   */
  async emitir(
    auth: WsAuth,
    cuitAgente: number,
    certificado: CertificadoRequest,
    opts?: CallOptions,
  ): Promise<CertificadoResult> {
    const result = await this.call(
      'emitir',
      { token: auth.token, sign: auth.sign, cuitAgente, certificado: pick(certificado, CERTIFICADO) },
      opts,
    );
    return this.parseCertificado(result, 'emitir');
  }

  /**
   * Anula un certificado C2005 ya emitido (`anular`). Devuelve el número y el
   * código de seguridad del certificado que anula al informado. No se reintenta.
   * Mismos errores que `emitir` (`operacion: 'anular'`).
   */
  async anular(
    auth: WsAuth,
    cuitAgente: number,
    certificadoAnulacion: CertificadoAnulacionRequest,
    opts?: CallOptions,
  ): Promise<CertificadoResult> {
    const result = await this.call(
      'anular',
      {
        token: auth.token,
        sign: auth.sign,
        cuitAgente,
        certificadoAnulacion: pick(certificadoAnulacion, CERTIFICADO_ANULACION),
      },
      opts,
    );
    return this.parseCertificado(result, 'anular');
  }

  /**
   * Consulta un certificado por su número de 25 dígitos
   * (`consultarCertificadoPorNumero`, manual 3.4). Devuelve `null` si ARCA
   * responde que el certificado no consta. El número de certificado es único:
   * si la respuesta trajera más de uno, se devuelve el primero. Es una consulta:
   * los errores de transporte se reintentan según `transport`.
   *
   * @throws ArcaAuthError si el token/sign es inválido o de otro servicio.
   * @throws ArcaServiceError si ARCA rechaza la consulta (error de negocio).
   * @throws ArcaSoapError si hay un error de transporte o de sistema de ARCA.
   * @throws ArcaResponseError si la respuesta no tiene la forma esperada.
   */
  async consultarPorNumero(
    auth: WsAuth,
    cuitAgente: number,
    numeroCertificado: string,
    opts?: CallOptions,
  ): Promise<CertificadoConsultado | null> {
    const lista = await this.consulta(
      'consultarCertificadoPorNumero',
      { token: auth.token, sign: auth.sign, cuitAgente, numeroCertificado },
      opts,
    );
    return lista[0] ?? null;
  }

  /**
   * Certificados emitidos por un comprobante en un período
   * (`consultarCertificadoPorComprobante`, manual 3.5). `[]` si no hay ninguno.
   * `periodo` es `AAAAMM`.
   *
   * @throws ArcaAuthError si el token/sign es inválido o de otro servicio.
   * @throws ArcaServiceError si ARCA rechaza la consulta (error de negocio).
   * @throws ArcaSoapError si hay un error de transporte o de sistema de ARCA.
   * @throws ArcaResponseError si la respuesta no tiene la forma esperada.
   */
  async consultarPorComprobante(
    auth: WsAuth,
    cuitAgente: number,
    params: ConsultaPorComprobanteRequest,
    opts?: CallOptions,
  ): Promise<CertificadoConsultado[]> {
    return this.consulta(
      'consultarCertificadoPorComprobante',
      {
        token: auth.token,
        sign: auth.sign,
        cuitAgente,
        periodo: params.periodo,
        tipoComprobante: params.tipoComprobante,
        numeroComprobante: params.numeroComprobante,
      },
      opts,
    );
  }

  /**
   * Llamada SOAP de una consulta (se reintenta como cualquier consulta). Un
   * Fault "No consta…" es una búsqueda sin resultados (`[]`); el resto de los
   * errores de negocio (`soapenv:Client`) se lanza como `ArcaServiceError`, los
   * de token/sign como `ArcaAuthError`, y los de sistema como `ArcaSoapError`.
   * Una respuesta que no decodifica da `ArcaResponseError` (no incierto: una
   * consulta no registra nada).
   */
  private async consulta(
    method: string,
    params: Record<string, unknown>,
    opts?: CallOptions,
  ): Promise<CertificadoConsultado[]> {
    let result: Record<string, unknown>;
    try {
      result = await this.soapCall(method, params, { kind: 'consulta', signal: opts?.signal, parseNumbers: false });
    } catch (err) {
      const fault = consultaFault(err, method);
      if (fault === SIN_RESULTADOS) return [];
      throw fault ?? err;
    }
    return certificadosDe(result).map((nodo) =>
      decodeResponse<CertificadoConsultado>(nodo, CERTIFICADO_CONSULTADO, `${method}Response.certificado`, {
        error: (message) => new ArcaResponseError(`SIRE ${method}: ${message}`),
      }),
    );
  }

  private parseCertificado(result: Record<string, unknown>, method: SireOperacion): CertificadoResult {
    // En una emisión/anulación la operación pudo haberse realizado igual.
    // `must(str())`: un campo ausente o vacío también lanza.
    return decodeResponse<CertificadoResult>(result, CERTIFICADO_RESULT, `${method}Response`, {
      error: (message) => new ArcaResponseError(`SIRE ${method}: ${message}`, true),
    });
  }

  /**
   * Llamada SOAP de una emisión (`emitir`/`anular`: nunca se reintenta). Los
   * SOAP Faults que son rechazos (ver `toRejection`) se convierten en
   * `ArcaSireServiceError` (o `ArcaAuthError` si es de token/sign); el resto se
   * propaga como `ArcaSoapError`.
   */
  private async call(
    method: SireOperacion,
    params: Record<string, unknown>,
    opts?: CallOptions,
  ): Promise<Record<string, unknown>> {
    try {
      // Texto sin convertir: `certificadoNro`/`codigoSeguridad` son `xs:string`.
      return await this.soapCall(method, params, { kind: 'emision', signal: opts?.signal, parseNumbers: false });
    } catch (err) {
      throw toRejection(err, method) ?? err;
    }
  }
}

/** Texto de un nodo parseado (`#text` o el valor), o `undefined`. */
function text(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'object') return text((value as Record<string, unknown>)['#text']);
  const s = String(value).trim();
  return s === '' ? undefined : s;
}

/** `Envelope.Header.HeaderInfo` de una respuesta de `soapCall` (sin prefijos). */
function parseHeaderInfo(parsed: Record<string, unknown>): SireHeaderInfo | undefined {
  const envelope = parsed.Envelope as Record<string, unknown> | undefined;
  const header = envelope?.Header as Record<string, unknown> | undefined;
  const info = header?.HeaderInfo;
  if (info === null || typeof info !== 'object') return undefined;
  const out: SireHeaderInfo = {};
  for (const key of ['ambiente', 'fecha', 'vCore', 'v2005'] as const) {
    const value = text((info as Record<string, unknown>)[key]);
    if (value !== undefined) out[key] = value;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Texto del Fault: `faultstring` o, si vino vacío, `detail`. */
function faultMessage(err: ArcaSoapError): string {
  const message = err.faultString === undefined ? '' : decodeEntities(err.faultString).trim();
  if (message !== '' && message !== 'SOAP Fault desconocido') return message;
  const detail = text(err.faultDetail);
  return detail === undefined ? message || 'SOAP Fault sin descripción' : decodeEntities(detail);
}

/** `ArcaAuthError` de un Fault de token/sign, con el `detail` que explica el código. */
function authError(err: ArcaSoapError, method: string, message: string): ArcaAuthError {
  // El `detail` explica el código (ej: BAD_SERVICE → "El service (wsfecred) no es igual ...").
  const detail = text(err.faultDetail);
  const extra = detail === undefined ? '' : decodeEntities(detail);
  const full = extra === '' || extra === message ? message : `${message} (${extra})`;
  return new ArcaAuthError(`SIRE ${method}: ${full}`, { cause: err, faultCode: err.faultCode?.trim() });
}

/**
 * El certificado buscado no existe (manual 4.4: "No consta en nuestras bases el
 * Certificado informado"). Se ancla al texto completo: otros rechazos también
 * dicen "no consta" (ej: una CUIT que no es agente) y no son "sin resultados".
 */
const SIN_RESULTADOS_RE = /no consta en nuestras bases el certificado/i;
const SIN_RESULTADOS = Symbol('sin resultados');

/**
 * Clasifica un SOAP Fault de una consulta (manual 4.4): `SIN_RESULTADOS` si el
 * certificado no consta, `ArcaAuthError` si es de token/sign, `ArcaServiceError`
 * si es otro rechazo y `undefined` para el resto (se propaga el `ArcaSoapError`).
 */
function consultaFault(
  err: unknown,
  method: string,
): ArcaServiceError | ArcaAuthError | typeof SIN_RESULTADOS | undefined {
  const fault = clasificarFault(err, method);
  if (fault === undefined || fault instanceof ArcaAuthError) return fault;
  if (SIN_RESULTADOS_RE.test(fault.message)) return SIN_RESULTADOS;
  return new ArcaServiceError(`SIRE ${method}: ${fault.message}`, [{ code: 0, msg: fault.message }], {
    cause: fault.err,
  });
}

/**
 * Nodos `certificado` de una respuesta de consulta. El XSD los declara como
 * `certificados` (uno por certificado); el manual los muestra como
 * `<certificado>` (por número) o `<certificados><certificado>` (por
 * comprobante). Se aceptan las tres formas; los nodos vacíos se descartan.
 */
function certificadosDe(result: Record<string, unknown>): Record<string, unknown>[] {
  const nodos = [result.certificado, result.certificados].flatMap(lista);
  return nodos
    .flatMap((n) => {
      const campos = camposDe(n);
      return campos.length === 1 && campos[0] === 'certificado' ? lista(n.certificado) : [n];
    })
    .filter((n) => camposDe(n).length > 0);
}

/** Elementos hijos de un nodo parseado, sin los atributos (`@_xsi:nil`, `@_xsi:type`, etc.). */
function camposDe(nodo: Record<string, unknown>): string[] {
  return Object.keys(nodo).filter((k) => !k.startsWith('@_'));
}

/** Valor de un elemento repetible como lista de objetos (los vacíos o de texto se descartan). */
function lista(value: unknown): Record<string, unknown>[] {
  return ensureArray(value).filter(
    (v): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v),
  );
}

/**
 * Clasifica un SOAP Fault de SIRE. Según el manual (4.1), `soapenv:Client` es
 * un error de negocio provocado por los datos enviados y `soapenv:Server` un
 * error de sistema. En la práctica el servidor también usa `soapenv:Server`
 * para rechazos previos al procesamiento (`REJECTION_FAULT_PATTERNS`).
 *
 * - Token/sign faltante, inválido o de otro servicio → `ArcaAuthError`.
 * - Rechazo (cualquier `soapenv:Client`, aunque no traiga `faultstring`) →
 *   `{ message, err }`: determinístico, no se registró nada.
 * - Otro `soapenv:Server` o un error que no es Fault → `undefined`: se propaga
 *   el `ArcaSoapError`, que en `emitir`/`anular` tiene `uncertain: true` (un
 *   error interno pudo ocurrir después de registrar el certificado).
 */
function clasificarFault(
  err: unknown,
  method: string,
): ArcaAuthError | { message: string; err: ArcaSoapError } | undefined {
  if (!(err instanceof ArcaSoapError)) return undefined;
  if (err.faultCode === undefined && err.faultString === undefined) return undefined; // no es un Fault
  const message = faultMessage(err);
  if (isAuthFault(message)) return authError(err, method, message);
  const isClient = faultCodeName(err.faultCode) === 'Client';
  if (!isClient && !REJECTION_FAULT_PATTERNS.some((re) => re.test(message))) return undefined;
  return { message, err };
}

/**
 * Rechazo de `emitir`/`anular` como `ArcaSireServiceError` (ver
 * `clasificarFault`). Las consultas usan `consultaFault`; los Faults de `dummy`
 * quedan como `ArcaSoapError`.
 */
function toRejection(err: unknown, method: SireOperacion): ArcaSireServiceError | ArcaAuthError | undefined {
  const fault = clasificarFault(err, method);
  if (fault === undefined || fault instanceof ArcaAuthError) return fault;
  return new ArcaSireServiceError(
    `SIRE ${method}: ${fault.message}`,
    { operacion: method, errors: [{ code: 0, msg: fault.message }] },
    { cause: fault.err, faultCode: fault.err.faultCode?.trim() },
  );
}
