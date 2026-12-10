import { ArcaSdkBase } from '@ramiidv/arca-common';
import type { CallOptions } from '@ramiidv/arca-common';
import { ENDPOINTS, SIRE_SERVICE_ID } from './constants.js';
import { SireClient } from './sire-client.js';
import {
  buildAnulacionRequest,
  buildCertificadoRequest,
  buildConsultaPorComprobante,
  buildConsultaPorNumero,
} from './validation.js';
import type {
  AnularCertificadoParams,
  ArcaSireConfig,
  CertificadoConsultado,
  CertificadoResult,
  ConsultarCertificadosParams,
  EmitirCertificadoParams,
  SireServerStatus,
  WsAuth,
} from './types.js';

/**
 * SDK del web service SIRE de ARCA para emitir, anular y consultar certificados
 * de retención electrónicos de IVA (formulario C2005, RG 4523/2019).
 *
 * Autentica con WSAA (servicio `sire-ws`), valida los datos localmente y
 * serializa el request según el XSD oficial.
 *
 * @example
 * ```ts
 * const sire = new ArcaSire({ cert, key, cuit: '20123456786', production: false });
 * const { certificadoNro, codigoSeguridad } = await sire.emitirCertificado({
 *   regimen: 831,
 *   condicion: Condicion.INSCRIPTO,
 *   fechaRetencion: '2026-10-30T11:16:00',
 *   imposibilidadRetencion: false,
 *   importeRetencion: 2100,
 *   importeBaseCalculo: 20000,
 *   regimenExclusion: false,
 *   tipoComprobante: TipoComprobante.FACTURA,
 *   fechaComprobante: '2026-10-30',
 *   numeroComprobante: '00003-00008497',
 *   importeComprobante: 24200,
 *   cuitRetenido: '30500010912',
 * });
 * ```
 */
export class ArcaSire extends ArcaSdkBase<'sire'> {
  /** Cliente SOAP de bajo nivel. */
  public readonly client: SireClient;

  /** CUIT del agente como número (`cuitAgente` es `xs:long` en el WSDL). */
  private readonly cuitAgente: number;

  /** @throws ArcaValidationError si la CUIT es inválida. */
  constructor(config: ArcaSireConfig) {
    super(config, { sire: SIRE_SERVICE_ID });
    this.cuitAgente = Number(this.cuit);
    this.client = new SireClient({
      endpoint: this.endpoint(ENDPOINTS.sire, config.endpoints?.sire),
      transport: this.transport,
    });
  }

  /**
   * Emite un certificado de retención C2005 (`emitir`).
   *
   * Los datos se validan antes de autenticar (`ArcaValidationError`). Un
   * rechazo de ARCA lanza `ArcaSireServiceError` (un `ArcaRechazoError` con
   * `operacion: 'emitir'`; no se emitió nada): lo devuelto siempre es un
   * certificado emitido. Un `ArcaSoapError` o `ArcaResponseError` con
   * `uncertain: true` significa que el certificado pudo haberse emitido: no
   * reintentes a ciegas (ver README, "Resultado incierto").
   * Si SIRE rechaza el token/sign lanza `ArcaAuthError`. El ticket cacheado no
   * se borra: WSAA rechaza un pedido nuevo durante el lapso de retención y el
   * rechazo puede no deberse al ticket (CUIT no representada, request mal
   * armado). Si el ticket está dañado, usá `clearAuthCache()`.
   */
  async emitirCertificado(params: EmitirCertificadoParams, opts?: CallOptions): Promise<CertificadoResult> {
    const certificado = buildCertificadoRequest(params);
    const auth = await this.auth(opts);
    return this.client.emitir(auth, this.cuitAgente, certificado, this.callOptions(opts));
  }

  /**
   * Anula un certificado C2005 ya emitido (`anular`). Devuelve el número y el
   * código de seguridad del certificado de anulación. Mismo manejo de errores
   * que `emitirCertificado` (el rechazo tiene `operacion: 'anular'`).
   */
  async anularCertificado(params: AnularCertificadoParams, opts?: CallOptions): Promise<CertificadoResult> {
    const certificadoAnulacion = buildAnulacionRequest(params);
    const auth = await this.auth(opts);
    return this.client.anular(auth, this.cuitAgente, certificadoAnulacion, this.callOptions(opts));
  }

  /**
   * Consulta un certificado por su número de 25 dígitos (el `certificadoNro`
   * que devolvió `emitirCertificado`). Devuelve `null` si ARCA responde que no
   * consta (el número es único: si la respuesta trajera más de uno, se devuelve
   * el primero). Es una consulta: se puede reintentar.
   *
   * @throws ArcaValidationError si el número no tiene 25 dígitos.
   * @throws ArcaServiceError si ARCA rechaza la consulta (ej: CUIT sin acceso).
   * @throws ArcaAuthError si falla la autenticación (WSAA o token/sign rechazado).
   * @throws ArcaSoapError si hay un error de transporte o de sistema de ARCA.
   * @throws ArcaResponseError si la respuesta no tiene la forma esperada.
   */
  async consultarCertificado(numeroCertificado: string, opts?: CallOptions): Promise<CertificadoConsultado | null> {
    const numero = buildConsultaPorNumero(numeroCertificado);
    const auth = await this.auth(opts);
    return this.client.consultarPorNumero(auth, this.cuitAgente, numero, this.callOptions(opts));
  }

  /**
   * Certificados emitidos por el agente para un comprobante en un período
   * fiscal (`AAAAMM`). `[]` si no hay ninguno. Sirve para saber si una emisión
   * con resultado incierto quedó registrada (ver README, "Resultado incierto").
   *
   * @throws ArcaValidationError si los datos son inválidos.
   * @throws ArcaServiceError si ARCA rechaza la consulta.
   * @throws ArcaAuthError si falla la autenticación (WSAA o token/sign rechazado).
   * @throws ArcaSoapError si hay un error de transporte o de sistema de ARCA.
   * @throws ArcaResponseError si la respuesta no tiene la forma esperada.
   */
  async consultarCertificados(
    params: ConsultarCertificadosParams,
    opts?: CallOptions,
  ): Promise<CertificadoConsultado[]> {
    const consulta = buildConsultaPorComprobante(params);
    const auth = await this.auth(opts);
    return this.client.consultarPorComprobante(auth, this.cuitAgente, consulta, this.callOptions(opts));
  }

  /**
   * Estado de los servidores de SIRE (`dummy`, sin autenticación). Incluye el
   * `headerInfo` de la respuesta (ej: `ambiente: "homologacion - 207"`), útil para
   * verificar que se está apuntando al entorno correcto.
   */
  async status(opts?: CallOptions): Promise<SireServerStatus> {
    return this.client.dummy(this.callOptions(opts));
  }

  private async auth(opts?: CallOptions): Promise<WsAuth> {
    const ticket = await this.ticket('sire', opts);
    return { token: ticket.token, sign: ticket.sign };
  }
}
