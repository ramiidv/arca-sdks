import { ArcaValidationError } from '@ramiidv/arca-common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CbteTipo,
  DocTipo,
  IvaTipo,
  MONTO_IDENTIFICACION_CONSUMIDOR_FINAL,
  Moneda,
  TRIBUTOS_TRANSPARENCIA_FISCAL,
  TributoTipo,
} from '../src/constants.js';
import {
  armarComprobante,
  calcularTotales,
  facturaResultDesdeConsulta,
  transparenciaFiscal,
} from '../src/facturacion.js';
import type { FECompConsultarResult } from '../src/types.js';
import { checkIdentificacionConsumidorFinal, validateInvoiceRequest } from '../src/validation.js';
import { arcaDePrueba, caeAprobado, mockArcaFetch, ultimoAutorizado, wsfeResponse } from './helpers.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('transparencia fiscal (RG 5614)', () => {
  it('IVA contenido y otros impuestos nacionales indirectos (tributos 1 y 4 por defecto)', () => {
    expect(TRIBUTOS_TRANSPARENCIA_FISCAL).toEqual([1, 4]);
    const r = transparenciaFiscal({
      iva: [{ importe: 210 }, { importe: 10.5 }],
      tributos: [
        { id: TributoTipo.IMPUESTOS_INTERNOS, importe: 50.1 },
        { id: TributoTipo.IMPUESTOS_NACIONALES, importe: 0.2 },
        { id: TributoTipo.PERCEP_IIBB, importe: 30 },
        { importe: 99 },
      ],
    });
    expect(r).toEqual({ ivaContenido: 220.5, otrosImpuestosNacionalesIndirectos: 50.3 });
  });

  it('los tributos que cuentan se pueden elegir', () => {
    const r = transparenciaFiscal(
      {
        tributos: [
          { id: 4, importe: 1 },
          { id: 99, importe: 2 },
        ],
      },
      { tributosTransparenciaFiscal: [TributoTipo.OTRO] },
    );
    expect(r).toEqual({ ivaContenido: 0, otrosImpuestosNacionalesIndirectos: 2 });
  });

  it('calcularTotales lo incluye en los importes, salvo en clase C', () => {
    const items = [{ total: 1210, iva: IvaTipo.IVA_21 }];
    const tributos = [{ id: TributoTipo.IMPUESTOS_INTERNOS, importe: 15 }];
    expect(calcularTotales(items, { tributos }).importes.transparenciaFiscal).toEqual({
      ivaContenido: 210,
      otrosImpuestosNacionalesIndirectos: 15,
    });
    expect(calcularTotales(items, { tributos, tributosTransparenciaFiscal: [] }).importes.transparenciaFiscal).toEqual({
      ivaContenido: 210,
      otrosImpuestosNacionalesIndirectos: 0,
    });
    expect(calcularTotales(items, { tipoC: true }).importes).not.toHaveProperty('transparenciaFiscal');
  });

  it('acepta importes e ids como string (comprobante consultado) y datos ausentes', () => {
    const r = transparenciaFiscal({
      iva: [{ importe: '210.5' as unknown as number }],
      tributos: [{ id: '4' as unknown as number, importe: '15.25' as unknown as number }],
    });
    expect(r).toEqual({ ivaContenido: 210.5, otrosImpuestosNacionalesIndirectos: 15.25 });
    expect(transparenciaFiscal({})).toEqual({ ivaContenido: 0, otrosImpuestosNacionalesIndirectos: 0 });
  });

  it('una lista de tributos inválida es un ArcaValidationError, también en las funciones sueltas', () => {
    for (const lista of [4, [1.5], ['4']] as unknown as number[][]) {
      expect(() => transparenciaFiscal({}, { tributosTransparenciaFiscal: lista })).toThrow(ArcaValidationError);
      expect(() =>
        calcularTotales([{ total: 121, iva: IvaTipo.IVA_21 }], { tributosTransparenciaFiscal: lista }),
      ).toThrow(ArcaValidationError);
    }
  });

  it('con descuento global, el IVA contenido es el IVA después del descuento', () => {
    const { importes } = calcularTotales([{ total: 1210, iva: IvaTipo.IVA_21 }], { descuentoGlobal: 121 });
    expect(importes.transparenciaFiscal?.ivaContenido).toBe(importes.iva);
  });

  it('un comprobante recuperado de ARCA también lo trae', () => {
    const consulta = {
      resultGet: {
        cbteTipo: 6,
        ptoVta: 1,
        cbteDesde: 5,
        cbteHasta: 5,
        concepto: 1,
        docTipo: 99,
        docNro: 0,
        impTotal: 1225,
        impNeto: 1000,
        impIva: 210,
        impOpEx: 0,
        impTotConc: 0,
        impTrib: 15,
        resultado: 'A',
        codAutorizacion: '76123456789012',
        iva: [{ id: 5, baseImp: 1000, importe: 210 }],
        tributos: [{ id: 4, baseImp: 1000, alic: 1.5, importe: 15 }],
      },
    } as unknown as FECompConsultarResult;
    expect(facturaResultDesdeConsulta(consulta).importes.transparenciaFiscal).toEqual({
      ivaContenido: 210,
      otrosImpuestosNacionalesIndirectos: 15,
    });
    const c = { resultGet: { ...consulta.resultGet, cbteTipo: 11 } } as FECompConsultarResult;
    expect(facturaResultDesdeConsulta(c).importes).not.toHaveProperty('transparenciaFiscal');
  });
});

describe('identificación del consumidor final (RG 5700/2025)', () => {
  const B = { ptoVta: 1, cbteTipo: CbteTipo.FACTURA_B, cbteNro: 1, fecha: '20261030' };

  it('docTipo 99 con total de $10.000.000 o más se rechaza localmente', () => {
    expect(MONTO_IDENTIFICACION_CONSUMIDOR_FINAL).toBe(10_000_000);
    expect(() => armarComprobante({ ...B, items: [{ total: 9_999_999.99, iva: IvaTipo.IVA_21 }] })).not.toThrow();
    const err = (() => {
      try {
        armarComprobante({ ...B, items: [{ total: 10_000_000, iva: IvaTipo.IVA_21 }] });
      } catch (e) {
        return e;
      }
    })() as ArcaValidationError;
    expect(err).toBeInstanceOf(ArcaValidationError);
    expect(err.field).toBe('docTipo');
    expect(err.message).toContain('RG 5700/2025');
  });

  it('con el receptor identificado no hay tope', () => {
    expect(() =>
      armarComprobante({
        ...B,
        docTipo: DocTipo.DNI,
        docNro: 30123456,
        condicionIva: 5,
        items: [{ total: 20_000_000, iva: IvaTipo.IVA_21 }],
      }),
    ).not.toThrow();
  });

  it('en moneda extranjera usa la cotización; sin cotización no se controla', () => {
    const dolares = { docTipo: DocTipo.CONSUMIDOR_FINAL, moneda: Moneda.DOLARES };
    expect(() => checkIdentificacionConsumidorFinal({ ...dolares, cotizacion: 1000 }, 10_000)).toThrow(
      ArcaValidationError,
    );
    expect(() => checkIdentificacionConsumidorFinal({ ...dolares, cotizacion: 1000 }, 9_999.99)).not.toThrow();
    expect(() => checkIdentificacionConsumidorFinal(dolares, 50_000_000)).not.toThrow();
  });

  it('el tope se configura (o se desactiva con Infinity) en armarComprobante y en el constructor', async () => {
    const items = [{ total: 500, iva: IvaTipo.IVA_21 }];
    expect(() => armarComprobante({ ...B, items }, { montoIdentificacionConsumidorFinal: 500 })).toThrow(
      ArcaValidationError,
    );
    expect(() =>
      armarComprobante(
        { ...B, items: [{ total: 50_000_000, iva: IvaTipo.IVA_21 }] },
        { montoIdentificacionConsumidorFinal: Number.POSITIVE_INFINITY },
      ),
    ).not.toThrow();

    const arca = await arcaDePrueba({ montoIdentificacionConsumidorFinal: 500 });
    const mock = mockArcaFetch({ FECAESolicitar: caeAprobado({ ptoVta: 1, cbteTipo: 6, cbteNro: 1 }) });
    await expect(arca.facturar({ ...B, items })).rejects.toBeInstanceOf(ArcaValidationError);
    expect(mock.fn).not.toHaveBeenCalled();
    expect(() => arca.armarComprobante({ ...B, items })).toThrow(ArcaValidationError);
  });

  it('un tope que no es un número > 0 es un error de validación', () => {
    for (const tope of [0, -1, Number.NaN]) {
      expect(() => checkIdentificacionConsumidorFinal({}, 1, tope)).toThrow(ArcaValidationError);
      expect(() =>
        armarComprobante(
          { ...B, items: [{ total: 1, iva: IvaTipo.IVA_21 }] },
          { montoIdentificacionConsumidorFinal: tope },
        ),
      ).toThrow(ArcaValidationError);
    }
  });

  it('valida las opciones del constructor', async () => {
    await expect(arcaDePrueba({ montoIdentificacionConsumidorFinal: 0 })).rejects.toBeInstanceOf(ArcaValidationError);
    await expect(arcaDePrueba({ tributosTransparenciaFiscal: ['4'] as unknown as number[] })).rejects.toBeInstanceOf(
      ArcaValidationError,
    );
  });

  it('tributosTransparenciaFiscal del constructor llega a los importes', async () => {
    const arca = await arcaDePrueba({ tributosTransparenciaFiscal: [TributoTipo.OTRO] });
    const { importes } = arca.armarComprobante({
      ...B,
      items: [{ total: 1210, iva: IvaTipo.IVA_21 }],
      tributos: [{ id: TributoTipo.OTRO, desc: 'Otro', baseImp: 1000, alic: 1, importe: 10 }],
    });
    expect(importes.transparenciaFiscal).toEqual({ ivaContenido: 210, otrosImpuestosNacionalesIndirectos: 10 });
  });

  it('rechaza antes de pedir el último número (sin cbteNro no consulta FECompUltimoAutorizado)', async () => {
    const arca = await arcaDePrueba();
    const mock = mockArcaFetch({ FECompUltimoAutorizado: ultimoAutorizado(1, 6, 0) });
    const { cbteNro: _, ...sinNumero } = B;
    const err = await arca
      .facturar({ ...sinNumero, items: [{ total: 10_000_000, iva: IvaTipo.IVA_21 }] })
      .catch((e) => e);
    expect(err).toBeInstanceOf(ArcaValidationError);
    expect(err.field).toBe('docTipo');
    expect(mock.count('FECompUltimoAutorizado')).toBe(0);
    expect(mock.fn).not.toHaveBeenCalled();
  });

  it('rige en notaCredito, notaDebito y registrarFacturaCAEA', async () => {
    const arca = await arcaDePrueba();
    const mock = mockArcaFetch({});
    const items = [{ total: 10_000_000, iva: IvaTipo.IVA_21 }];
    const original = { tipo: CbteTipo.FACTURA_B, ptoVta: 1, nro: 1 };
    const rechazos = [
      arca.notaCredito({ ptoVta: 1, cbteNro: 2, fecha: '20261030', comprobanteOriginal: original, items }),
      arca.notaDebito({ ptoVta: 1, cbteNro: 2, fecha: '20261030', comprobanteOriginal: original, items }),
      arca.registrarFacturaCAEA('31234567890123', {
        ptoVta: 5,
        cbteTipo: CbteTipo.FACTURA_B,
        cbteNro: 10,
        fecha: '20261030',
        fechaHoraGeneracion: '20261030143210',
        items,
      }),
    ];
    for (const r of rechazos) {
      const err = await r.catch((e) => e);
      expect(err).toBeInstanceOf(ArcaValidationError);
      expect(err.field).toBe('docTipo');
    }
    expect(mock.fn).not.toHaveBeenCalled();
  });

  it('en clase C también rige', () => {
    expect(() => armarComprobante({ ...B, cbteTipo: CbteTipo.FACTURA_C, items: [{ total: 10_000_000 }] })).toThrow(
      /RG 5700/,
    );
  });

  it('en moneda extranjera por armarComprobante: con cotización se controla, con canMisMonExt "S" sin cotización no', () => {
    const usd = { ...B, moneda: Moneda.DOLARES };
    expect(() =>
      armarComprobante({ ...usd, cotizacion: 1000, items: [{ total: 10_000, iva: IvaTipo.IVA_21 }] }),
    ).toThrow(/RG 5700/);
    expect(() =>
      armarComprobante({ ...usd, canMisMonExt: 'S', items: [{ total: 50_000, iva: IvaTipo.IVA_21 }] }),
    ).not.toThrow();
  });

  it('la comparación es exacta: 9999,99 × 1000,000999 no llega a $10.000.000', () => {
    const dolares = { docTipo: DocTipo.CONSUMIDOR_FINAL, moneda: Moneda.DOLARES };
    expect(() => checkIdentificacionConsumidorFinal({ ...dolares, cotizacion: 1000.000999 }, 9999.99)).not.toThrow();
  });

  it('acepta Infinity y rechaza listas de tributos que no son de enteros en el constructor', async () => {
    await expect(arcaDePrueba({ montoIdentificacionConsumidorFinal: Number.POSITIVE_INFINITY })).resolves.toBeDefined();
    for (const lista of [4, [1.5]] as unknown as number[][]) {
      await expect(arcaDePrueba({ tributosTransparenciaFiscal: lista })).rejects.toBeInstanceOf(ArcaValidationError);
    }
  });

  it('facturar devuelve importes.transparenciaFiscal', async () => {
    const arca = await arcaDePrueba();
    mockArcaFetch({ FECAESolicitar: caeAprobado({ ptoVta: 1, cbteTipo: 6, cbteNro: 1, docTipo: 99, docNro: 0 }) });
    const res = await arca.facturar({ ...B, items: [{ total: 1210, iva: IvaTipo.IVA_21 }] });
    expect(res.importes.transparenciaFiscal).toEqual({ ivaContenido: 210, otrosImpuestosNacionalesIndirectos: 0 });
  });

  it('recuperarComprobante usa tributosTransparenciaFiscal de la config', async () => {
    const arca = await arcaDePrueba({ tributosTransparenciaFiscal: [TributoTipo.OTRO] });
    mockArcaFetch({
      FECompUltimoAutorizado: ultimoAutorizado(1, 6, 1),
      FECompConsultar: wsfeResponse(
        'FECompConsultar',
        '<ResultGet><Concepto>1</Concepto><DocTipo>99</DocTipo><DocNro>0</DocNro>' +
          '<CbteDesde>1</CbteDesde><CbteHasta>1</CbteHasta><CbteFch>20261030</CbteFch>' +
          '<ImpTotal>1220</ImpTotal><ImpTotConc>0</ImpTotConc><ImpNeto>1000</ImpNeto><ImpOpEx>0</ImpOpEx>' +
          '<ImpTrib>10</ImpTrib><ImpIVA>210</ImpIVA><MonId>PES</MonId><MonCotiz>1</MonCotiz>' +
          '<Tributos><Tributo><Id>99</Id><Desc>Otro</Desc><BaseImp>1000</BaseImp><Alic>1</Alic><Importe>10</Importe></Tributo></Tributos>' +
          '<Iva><AlicIva><Id>5</Id><BaseImp>1000</BaseImp><Importe>210</Importe></AlicIva></Iva>' +
          '<Resultado>A</Resultado><CodAutorizacion>76123456789012</CodAutorizacion><EmisionTipo>CAE</EmisionTipo>' +
          '<FchVto>20261109</FchVto><FchProceso>20261030120000</FchProceso><PtoVta>1</PtoVta><CbteTipo>6</CbteTipo>' +
          '</ResultGet>',
      ),
    });
    const res = await arca.recuperarComprobante({
      ptoVta: 1,
      cbteTipo: CbteTipo.FACTURA_B,
      cbteNro: 1,
      importeTotal: 1220,
      docTipo: DocTipo.CONSUMIDOR_FINAL,
      docNro: 0,
      fecha: '20261030',
    });
    expect(res.estado).toBe('autorizado');
    if (res.estado !== 'autorizado') return;
    expect(res.resultado.importes.transparenciaFiscal).toEqual({
      ivaContenido: 210,
      otrosImpuestosNacionalesIndirectos: 10,
    });
  });
});

describe('identificación del consumidor final en la API raw', () => {
  const inv = {
    concepto: 1,
    docTipo: 99,
    docNro: 0,
    cbteDesde: 1,
    cbteHasta: 1,
    cbteFch: '20261030',
    impTotal: 12_100_000,
    impTotConc: 0,
    impNeto: 10_000_000,
    impOpEx: 0,
    impTrib: 0,
    impIva: 2_100_000,
    monId: 'PES',
    monCotiz: 1,
    condicionIvaReceptorId: 5,
    iva: [{ id: 5, baseImp: 10_000_000, importe: 2_100_000 }],
  };

  it('validateInvoiceRequest rechaza el comprobante con el campo del invoice', () => {
    const err = (() => {
      try {
        validateInvoiceRequest({ ptoVta: 1, cbteTipo: 6, invoices: [inv] });
      } catch (e) {
        return e;
      }
    })() as ArcaValidationError;
    expect(err).toBeInstanceOf(ArcaValidationError);
    expect(err.field).toBe('invoices[0].docTipo');
    expect(() =>
      validateInvoiceRequest(
        { ptoVta: 1, cbteTipo: 6, invoices: [inv] },
        { montoIdentificacionConsumidorFinal: Number.POSITIVE_INFINITY },
      ),
    ).not.toThrow();
    expect(() =>
      validateInvoiceRequest({ ptoVta: 1, cbteTipo: 6, invoices: [{ ...inv, docTipo: 96, docNro: 30123456 }] }),
    ).not.toThrow();
  });

  it('crearFactura y registrarCAEA no llegan a ARCA; el tope de la config se respeta', async () => {
    const arca = await arcaDePrueba();
    const mock = mockArcaFetch({});
    for (const r of [
      arca.crearFactura({ ptoVta: 1, cbteTipo: 6, invoices: [inv] }),
      arca.registrarCAEA({
        ptoVta: 5,
        cbteTipo: 6,
        invoices: [{ ...inv, caea: '31234567890123', cbteFchHsGen: '20261030143210' }],
      }),
    ]) {
      const err = await r.catch((e) => e);
      expect(err).toBeInstanceOf(ArcaValidationError);
      expect(err.field).toBe('invoices[0].docTipo');
    }
    expect(mock.fn).not.toHaveBeenCalled();

    const sinTope = await arcaDePrueba({ montoIdentificacionConsumidorFinal: Number.POSITIVE_INFINITY });
    mockArcaFetch({ FECAESolicitar: caeAprobado({ ptoVta: 1, cbteTipo: 6, cbteNro: 1 }) });
    await expect(sinTope.crearFactura({ ptoVta: 1, cbteTipo: 6, invoices: [inv] })).resolves.toBeDefined();
  });
});
