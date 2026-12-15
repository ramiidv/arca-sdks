import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ArcaRechazoError,
  ArcaResponseError,
  ArcaServiceError,
  ArcaSoapError,
  ArcaValidationError,
} from '@ramiidv/arca-common';
import { ArcaResultadoIncierto, ArcaWSFEError } from '../src/errors.js';
import { CbteTipo, IvaTipo } from '../src/constants.js';
import { formatFechaHora, requiereRecuperacion } from '../src/facturacion.js';
import { arcaDePrueba, colgado, mockArcaFetch, orden, ultimoAutorizado, wsfeErrores, wsfeResponse } from './helpers.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

const CAEA = '36123456789012';

const caeaGet = (method: string) =>
  wsfeResponse(
    method,
    `<ResultGet><CAEA>${CAEA}</CAEA><Periodo>202611</Periodo><Orden>1</Orden><FchVigDesde>20261101</FchVigDesde>` +
      '<FchVigHasta>20261115</FchVigHasta><FchTopeInf>20261123</FchTopeInf><FchProceso>20261025103000</FchProceso></ResultGet>' +
      '<Events><Evt><Code>1</Code><Msg>Recordá informar los comprobantes</Msg></Evt></Events>',
  );

const regInfAprobado = (nro: number) =>
  wsfeResponse(
    'FECAEARegInformativo',
    '<FeCabResp><Cuit>20123456786</Cuit><PtoVta>5</PtoVta><CbteTipo>6</CbteTipo><FchProceso>20261104120000</FchProceso>' +
      '<CantReg>1</CantReg><Resultado>A</Resultado><Reproceso>N</Reproceso></FeCabResp>' +
      '<FeDetResp><FECAEADetResponse><Concepto>1</Concepto><DocTipo>99</DocTipo><DocNro>0</DocNro>' +
      `<CbteDesde>${nro}</CbteDesde><CbteHasta>${nro}</CbteHasta><CbteFch>20261103</CbteFch><Resultado>A</Resultado>` +
      `<CAEA>${CAEA}</CAEA></FECAEADetResponse></FeDetResp>`,
  );

describe('CAEA: solicitar y consultar', () => {
  it('FECAEASolicitar: request Periodo/Orden y ResultGet parseado', async () => {
    const arca = await arcaDePrueba();
    const mock = mockArcaFetch({ FECAEASolicitar: caeaGet('FECAEASolicitar') });
    const res = await arca.solicitarCAEA('202611', 1);
    const { params } = mock.last('FECAEASolicitar');
    expect(orden(params)).toEqual(['Auth', 'Periodo', 'Orden']);
    expect(params.Periodo).toBe(202611);
    expect(res).toMatchObject({
      caea: CAEA,
      periodo: '202611',
      orden: 1,
      fchVigDesde: '20261101',
      fchVigHasta: '20261115',
      fchTopeInf: '20261123',
      eventos: [{ code: 1, msg: 'Recordá informar los comprobantes' }],
    });
  });

  it('FECAEAConsultar con Errors → ArcaWSFEError', async () => {
    const arca = await arcaDePrueba();
    mockArcaFetch({ FECAEAConsultar: wsfeErrores('FECAEAConsultar', [{ code: 602, msg: 'No existen datos' }]) });
    await expect(arca.consultarCAEA('202611', 2)).rejects.toBeInstanceOf(ArcaWSFEError);
  });

  it('respuesta sin ResultGet → error (no undefined)', async () => {
    const arca = await arcaDePrueba();
    mockArcaFetch({ FECAEAConsultar: wsfeResponse('FECAEAConsultar', '') });
    await expect(arca.consultarCAEA('202611', 1)).rejects.toBeInstanceOf(ArcaResponseError);
  });

  it('valida período y orden', async () => {
    const arca = await arcaDePrueba();
    const mock = mockArcaFetch({});
    await expect(arca.solicitarCAEA('2026-11', 1)).rejects.toBeInstanceOf(ArcaValidationError);
    await expect(arca.solicitarCAEA('202611', 3)).rejects.toBeInstanceOf(ArcaValidationError);
    expect(mock.fn).not.toHaveBeenCalled();
  });
});

describe('CAEA: 703 (número ya informado) → requiereRecuperacion', () => {
  const rechazo703 = wsfeResponse(
    'FECAEARegInformativo',
    '<FeCabResp><Cuit>20123456786</Cuit><PtoVta>5</PtoVta><CbteTipo>6</CbteTipo><FchProceso>20261104120000</FchProceso>' +
      '<CantReg>1</CantReg><Resultado>R</Resultado><Reproceso>N</Reproceso></FeCabResp>' +
      '<FeDetResp><FECAEADetResponse><Concepto>1</Concepto><DocTipo>99</DocTipo><DocNro>0</DocNro>' +
      '<CbteDesde>10</CbteDesde><CbteHasta>10</CbteHasta><CbteFch>20261103</CbteFch><Resultado>R</Resultado>' +
      '<Observaciones><Obs><Code>703</Code><Msg>El numero de comprobante informado debe ser mayor en 1 al ultimo informado</Msg></Obs></Observaciones>' +
      '</FECAEADetResponse></FeDetResp>',
  );

  it('un rechazo de registrarFacturaCAEA lanza ArcaRechazoError (FECAEARegInformativo) y el 703 requiere recuperación', async () => {
    const arca = await arcaDePrueba();
    mockArcaFetch({ FECAEARegInformativo: rechazo703 });
    const err = await arca
      .registrarFacturaCAEA(CAEA, {
        ptoVta: 5,
        cbteTipo: CbteTipo.FACTURA_B,
        cbteNro: 10,
        fechaHoraGeneracion: '20261103143210',
        items: [{ total: 121, iva: IvaTipo.IVA_21 }],
      })
      .catch((e) => e);
    expect(err).toBeInstanceOf(ArcaRechazoError);
    expect(err).toBeInstanceOf(ArcaServiceError);
    expect(err.code).toBe('ARCA_RECHAZO');
    expect(err.operacion).toBe('FECAEARegInformativo');
    expect(err.errors).toEqual([]);
    expect(err.observaciones).toEqual([
      { code: 703, msg: 'El numero de comprobante informado debe ser mayor en 1 al ultimo informado' },
    ]);
    expect(err.message).toContain('6-5-10');
    expect(requiereRecuperacion(err)).toBe(true);
  });

  it('703 en un rechazo de otra operación (FECAESolicitar) no se interpreta', () => {
    const err = new ArcaRechazoError('x', { operacion: 'FECAESolicitar', observaciones: [{ code: 703, msg: 'x' }] });
    expect(requiereRecuperacion(err)).toBe(false);
  });

  it('703 como ArcaWSFEError requiere recuperación', () => {
    expect(requiereRecuperacion(new ArcaWSFEError([{ code: 703, msg: 'mayor en 1 al ultimo informado' }]))).toBe(true);
  });
});

describe('CAEA: informar comprobantes (FECAEARegInformativo)', () => {
  const opts = {
    ptoVta: 5,
    cbteTipo: CbteTipo.FACTURA_B,
    cbteNro: 10,
    items: [{ total: 121, iva: IvaTipo.IVA_21 }],
  };

  // El comprobante de contingencia ya se emitió: hay que poder informarlo.
  it.each([undefined, 1000])('no controla el tope de identificación del consumidor final (tope: %s)', async (tope) => {
    const arca = await arcaDePrueba({ montoIdentificacionConsumidorFinal: tope });
    const mock = mockArcaFetch({ FECAEARegInformativo: regInfAprobado(10) });
    const grande = { ...opts, fecha: '20261103', items: [{ total: 12_100_000, iva: IvaTipo.IVA_21 }] };
    const res = await arca.registrarFacturaCAEA(CAEA, { ...grande, fechaHoraGeneracion: '20261103143210' });
    expect(res.cae).toBe(CAEA);

    const sinTope = await arcaDePrueba({ montoIdentificacionConsumidorFinal: Number.POSITIVE_INFINITY });
    const { request: detail } = sinTope.armarComprobante(grande);
    const { ptoVta, cbteTipo } = opts;
    await expect(
      arca.registrarCAEA({ ptoVta, cbteTipo, invoices: [{ ...detail, caea: CAEA, cbteFchHsGen: '20261103143210' }] }),
    ).resolves.toBeDefined();
    expect(mock.count('FECAEARegInformativo')).toBe(2);

    // Con CAE se sigue controlando.
    await expect(arca.facturar(grande)).rejects.toBeInstanceOf(ArcaValidationError);
    expect(() => arca.armarComprobante(grande)).toThrow(ArcaValidationError);
  });

  it('envía CAEA y CbteFchHsGen al final del detalle; CbteFch = fecha de generación', async () => {
    const arca = await arcaDePrueba();
    const mock = mockArcaFetch({ FECAEARegInformativo: regInfAprobado(10) });
    const res = await arca.registrarFacturaCAEA(CAEA, {
      ...opts,
      fechaHoraGeneracion: new Date('2026-11-03T14:32:10-03:00'),
    });
    const det = mock.last('FECAEARegInformativo').params.FeCAEARegInfReq.FeDetReq.FECAEADetRequest;
    const keys = orden(det);
    expect(keys.slice(-2)).toEqual(['CAEA', 'CbteFchHsGen']);
    expect(det.CAEA).toBe(CAEA);
    expect(det.CbteFchHsGen).toBe('20261103143210');
    expect(det.CbteFch).toBe('20261103');
    expect(res).toMatchObject({ cae: CAEA, tipoCodAut: 'A', cbteNro: 10 });
    expect(res).not.toHaveProperty('aprobada');
  });

  it('aprobado sin CAEA en la respuesta → cae = el CAEA informado', async () => {
    const arca = await arcaDePrueba();
    const sinCaea = wsfeResponse(
      'FECAEARegInformativo',
      '<FeCabResp><Cuit>20123456786</Cuit><PtoVta>5</PtoVta><CbteTipo>6</CbteTipo><FchProceso>20261104120000</FchProceso>' +
        '<CantReg>1</CantReg><Resultado>A</Resultado><Reproceso>N</Reproceso></FeCabResp>' +
        '<FeDetResp><FECAEADetResponse><Concepto>1</Concepto><DocTipo>99</DocTipo><DocNro>0</DocNro>' +
        '<CbteDesde>10</CbteDesde><CbteHasta>10</CbteHasta><CbteFch>20261103</CbteFch><Resultado>A</Resultado>' +
        '</FECAEADetResponse></FeDetResp>',
    );
    mockArcaFetch({ FECAEARegInformativo: sinCaea });
    const res = await arca.registrarFacturaCAEA(CAEA, { ...opts, fechaHoraGeneracion: '20261103143210' });
    expect(res.cae).toBe(CAEA);
  });

  it('Resultado inesperado → ArcaResultadoIncierto (FECAEARegInformativo), no rechazo', async () => {
    const arca = await arcaDePrueba();
    const raro = wsfeResponse(
      'FECAEARegInformativo',
      '<FeCabResp><Cuit>20123456786</Cuit><PtoVta>5</PtoVta><CbteTipo>6</CbteTipo><FchProceso>20261104120000</FchProceso>' +
        '<CantReg>1</CantReg><Resultado>X</Resultado><Reproceso>N</Reproceso></FeCabResp>' +
        '<FeDetResp><FECAEADetResponse><Concepto>1</Concepto><DocTipo>99</DocTipo><DocNro>0</DocNro>' +
        '<CbteDesde>10</CbteDesde><CbteHasta>10</CbteHasta><CbteFch>20261103</CbteFch><Resultado>X</Resultado>' +
        '</FECAEADetResponse></FeDetResp>',
    );
    mockArcaFetch({ FECAEARegInformativo: raro });
    const err = await arca
      .registrarFacturaCAEA(CAEA, { ...opts, fechaHoraGeneracion: '20261103143210' })
      .catch((e) => e);
    expect(err).toBeInstanceOf(ArcaResultadoIncierto);
    expect(err.operacion).toBe('FECAEARegInformativo');
    expect(err.intento).toMatchObject({ ptoVta: 5, cbteNro: 10 });
    expect(err.cause).toBeInstanceOf(ArcaResponseError);
  });

  it('sin fechaHoraGeneracion → error de validación sin llamar a ARCA', async () => {
    const arca = await arcaDePrueba();
    const mock = mockArcaFetch({});
    const err = await arca.registrarFacturaCAEA(CAEA, opts as never).catch((e) => e);
    expect(err).toBeInstanceOf(ArcaValidationError);
    expect(err.field).toBe('fechaHoraGeneracion');
    expect(mock.fn).not.toHaveBeenCalled();
  });

  it.each(['', '3612345678901', '361234567890123', '3612345678901X'])(
    'CAEA "%s" sin 14 dígitos → error de validación antes de consultar el último número',
    async (caea) => {
      const arca = await arcaDePrueba();
      const mock = mockArcaFetch({});
      const { cbteNro: _, ...sinNro } = opts;
      const err = await arca
        .registrarFacturaCAEA(caea, { ...sinNro, fechaHoraGeneracion: '20261103143210' })
        .catch((e) => e);
      expect(err).toBeInstanceOf(ArcaValidationError);
      expect(err.field).toBe('caea');
      expect(mock.fn).not.toHaveBeenCalled();
    },
  );

  it('registrarCAEA raw exige CbteFchHsGen con formato yyyymmddhhmmss', async () => {
    const arca = await arcaDePrueba();
    const mock = mockArcaFetch({});
    const inv = {
      concepto: 1,
      docTipo: 99,
      docNro: 0,
      cbteDesde: 1,
      cbteHasta: 1,
      cbteFch: '20261103',
      impTotal: 121,
      impTotConc: 0,
      impNeto: 100,
      impOpEx: 0,
      impTrib: 0,
      impIva: 21,
      monId: 'PES',
      monCotiz: 1,
      condicionIvaReceptorId: 5,
      iva: [{ id: 5, baseImp: 100, importe: 21 }],
      caea: CAEA,
    };
    await expect(arca.registrarCAEA({ ptoVta: 5, cbteTipo: 6, invoices: [inv as never] })).rejects.toBeInstanceOf(
      ArcaValidationError,
    );
    await expect(
      arca.registrarCAEA({ ptoVta: 5, cbteTipo: 6, invoices: [{ ...inv, cbteFchHsGen: '20261103256000' }] }),
    ).rejects.toBeInstanceOf(ArcaValidationError);
    expect(mock.fn).not.toHaveBeenCalled();
  });

  it('timeout → ArcaResultadoIncierto con una sola llamada', async () => {
    const arca = await arcaDePrueba({ timeout: 20 });
    const mock = mockArcaFetch({ FECAEARegInformativo: colgado(60) });
    const err = await arca
      .registrarFacturaCAEA(CAEA, { ...opts, fechaHoraGeneracion: '20261103143210' })
      .catch((e) => e);
    expect(err).toBeInstanceOf(ArcaResultadoIncierto);
    expect(err.operacion).toBe('FECAEARegInformativo');
    expect(err.intento).toMatchObject({ ptoVta: 5, cbteNro: 10, fecha: '20261103' });
    expect(mock.count('FECAEARegInformativo')).toBe(1);
  });

  it('sin cbteNro usa último + 1', async () => {
    const arca = await arcaDePrueba();
    const mock = mockArcaFetch({
      FECompUltimoAutorizado: ultimoAutorizado(5, 6, 9),
      FECAEARegInformativo: regInfAprobado(10),
    });
    const { cbteNro: _, ...sinNro } = opts;
    await arca.registrarFacturaCAEA(CAEA, { ...sinNro, fechaHoraGeneracion: '20261103143210' });
    expect(mock.last('FECAEARegInformativo').params.FeCAEARegInfReq.FeDetReq.FECAEADetRequest.CbteDesde).toBe(10);
  });
});

describe('CAEA sin movimiento', () => {
  it('FECAEASinMovimientoInformar: orden PtoVta, CAEA (WSDL) y emisión sin reintento', async () => {
    const arca = await arcaDePrueba();
    const mock = mockArcaFetch({
      FECAEASinMovimientoInformar: wsfeResponse(
        'FECAEASinMovimientoInformar',
        `<CAEA>${CAEA}</CAEA><FchProceso>20261116</FchProceso><PtoVta>5</PtoVta><Resultado>A</Resultado>`,
      ),
    });
    const res = await arca.sinMovimientoCAEA(CAEA, 5);
    expect(orden(mock.last('FECAEASinMovimientoInformar').params)).toEqual(['Auth', 'PtoVta', 'CAEA']);
    expect(res).toMatchObject({ caea: CAEA, resultado: 'A', ptoVta: 5 });
  });

  it('FECAEASinMovimientoInformar: 503 → una sola llamada, uncertain', async () => {
    const arca = await arcaDePrueba();
    const mock = mockArcaFetch({ FECAEASinMovimientoInformar: new Response('', { status: 503 }) });
    const err = await arca.sinMovimientoCAEA(CAEA, 5).catch((e) => e);
    expect(err).toBeInstanceOf(ArcaSoapError);
    expect(err.uncertain).toBe(true);
    expect(mock.count('FECAEASinMovimientoInformar')).toBe(1);
  });

  it.each([500, 501, 502])(
    'FECAEASinMovimientoInformar: error interno %i → uncertain (no es un rechazo)',
    async (code) => {
      const arca = await arcaDePrueba();
      const mock = mockArcaFetch({
        FECAEASinMovimientoInformar: wsfeErrores('FECAEASinMovimientoInformar', [{ code, msg: 'Error interno' }]),
      });
      const err = await arca.sinMovimientoCAEA(CAEA, 5).catch((e) => e);
      expect(err).toBeInstanceOf(ArcaSoapError);
      expect(err).not.toBeInstanceOf(ArcaWSFEError);
      expect(err.uncertain).toBe(true);
      expect(err.cause).toBeInstanceOf(ArcaWSFEError);
      expect(mock.count('FECAEASinMovimientoInformar')).toBe(1);
    },
  );

  it('FECAEASinMovimientoInformar: Resultado R → ArcaRechazoError', async () => {
    const arca = await arcaDePrueba();
    mockArcaFetch({
      FECAEASinMovimientoInformar: wsfeResponse(
        'FECAEASinMovimientoInformar',
        `<CAEA>${CAEA}</CAEA><FchProceso>20261116</FchProceso><PtoVta>5</PtoVta><Resultado>R</Resultado>`,
      ),
    });
    const err = await arca.sinMovimientoCAEA(CAEA, 5).catch((e) => e);
    expect(err).toBeInstanceOf(ArcaRechazoError);
    expect(err.operacion).toBe('FECAEASinMovimientoInformar');
  });

  it('FECAEASinMovimientoInformar: Resultado R con Events → observaciones y mensaje', async () => {
    const arca = await arcaDePrueba();
    mockArcaFetch({
      FECAEASinMovimientoInformar: wsfeResponse(
        'FECAEASinMovimientoInformar',
        `<CAEA>${CAEA}</CAEA><PtoVta>5</PtoVta><Resultado>R</Resultado>` +
          '<Events><Evt><Code>1500</Code><Msg>El punto de venta tiene comprobantes informados</Msg></Evt></Events>',
      ),
    });
    const err = await arca.sinMovimientoCAEA(CAEA, 5).catch((e) => e);
    expect(err).toBeInstanceOf(ArcaRechazoError);
    expect(err.observaciones).toEqual([{ code: 1500, msg: 'El punto de venta tiene comprobantes informados' }]);
    expect(err.message).toContain('[1500] El punto de venta tiene comprobantes informados');
  });

  it('FECAEASinMovimientoInformar con respuesta ilegible → ArcaResponseError uncertain con la causa', async () => {
    const arca = await arcaDePrueba();
    mockArcaFetch({
      FECAEASinMovimientoInformar: wsfeResponse(
        'FECAEASinMovimientoInformar',
        `<CAEA>${CAEA}</CAEA><PtoVta>cinco</PtoVta><Resultado>A</Resultado>`,
      ),
    });
    const err = await arca.sinMovimientoCAEA(CAEA, 5).catch((e) => e);
    expect(err).toBeInstanceOf(ArcaResponseError);
    expect(err.uncertain).toBe(true);
    expect(err.cause).toBeInstanceOf(ArcaResponseError);
    expect(err.cause.message).toMatch(/ptoVta no es numérico/);
  });

  it('FECAEASinMovimientoInformar: rechazo de negocio → ArcaWSFEError', async () => {
    const arca = await arcaDePrueba();
    mockArcaFetch({
      FECAEASinMovimientoInformar: wsfeErrores('FECAEASinMovimientoInformar', [
        { code: 1300, msg: 'CAEA inexistente' },
      ]),
    });
    await expect(arca.sinMovimientoCAEA(CAEA, 5)).rejects.toBeInstanceOf(ArcaWSFEError);
  });

  it('FECAEASinMovimientoInformar sin Resultado → ArcaResponseError uncertain', async () => {
    const arca = await arcaDePrueba();
    mockArcaFetch({ FECAEASinMovimientoInformar: wsfeResponse('FECAEASinMovimientoInformar', '') });
    const err = await arca.sinMovimientoCAEA(CAEA, 5).catch((e) => e);
    expect(err).toBeInstanceOf(ArcaResponseError);
    expect(err.uncertain).toBe(true);
  });

  it('FECAEASinMovimientoConsultar: orden CAEA, PtoVta y 1 o N resultados', async () => {
    const arca = await arcaDePrueba();
    const item = (pto: number) =>
      `<FECAEASinMov><CAEA>${CAEA}</CAEA><FchProceso>20261116</FchProceso><PtoVta>${pto}</PtoVta></FECAEASinMov>`;
    const mock = mockArcaFetch({
      FECAEASinMovimientoConsultar: [
        wsfeResponse('FECAEASinMovimientoConsultar', `<ResultGet>${item(5)}</ResultGet>`),
        wsfeResponse('FECAEASinMovimientoConsultar', `<ResultGet>${item(5)}${item(6)}</ResultGet>`),
      ],
    });
    expect(await arca.consultarSinMovimientoCAEA(CAEA, 5)).toEqual([{ caea: CAEA, fchProceso: '20261116', ptoVta: 5 }]);
    expect(orden(mock.last('FECAEASinMovimientoConsultar').params)).toEqual(['Auth', 'CAEA', 'PtoVta']);
    expect((await arca.consultarSinMovimientoCAEA(CAEA, 5)).map((i) => i.ptoVta)).toEqual([5, 6]);
  });

  it('FECAEASinMovimientoConsultar sin informes (10102 o 602) → []', async () => {
    const arca = await arcaDePrueba();
    const mock = mockArcaFetch({
      FECAEASinMovimientoConsultar: [
        wsfeErrores('FECAEASinMovimientoConsultar', [
          {
            code: 10102,
            msg: 'El CAEA informado no se encuentra registrado en las bases de la Administracion como sin movimientos.',
          },
        ]),
        wsfeErrores('FECAEASinMovimientoConsultar', [{ code: 602, msg: 'Sin Resultados' }]),
        wsfeResponse('FECAEASinMovimientoConsultar', ''),
      ],
    });
    expect(await arca.consultarSinMovimientoCAEA(CAEA, 5)).toEqual([]);
    expect(await arca.consultarSinMovimientoCAEA(CAEA, 5)).toEqual([]);
    expect(await arca.consultarSinMovimientoCAEA(CAEA, 5)).toEqual([]);
    expect(mock.count('FECAEASinMovimientoConsultar')).toBe(3);
  });

  it('FECAEASinMovimientoConsultar con otro error lanza ArcaWSFEError', async () => {
    const arca = await arcaDePrueba();
    mockArcaFetch({
      FECAEASinMovimientoConsultar: wsfeErrores('FECAEASinMovimientoConsultar', [
        { code: 10100, msg: 'No ingreso el CAEA o el formato es invalido.' },
      ]),
    });
    const err = await arca.consultarSinMovimientoCAEA(CAEA, 5).catch((e) => e);
    expect(err).toBeInstanceOf(ArcaWSFEError);
    expect(err.tieneCodigo(10100)).toBe(true);
  });
});

describe('formatFechaHora', () => {
  it('Date en hora de Argentina y validación del string', () => {
    expect(formatFechaHora(new Date('2026-11-03T17:32:10Z'))).toBe('20261103143210');
    expect(formatFechaHora('20261103000000')).toBe('20261103000000');
    expect(() => formatFechaHora('20261131120000')).toThrow(ArcaValidationError);
    expect(() => formatFechaHora('2026110312')).toThrow(ArcaValidationError);
  });
});
