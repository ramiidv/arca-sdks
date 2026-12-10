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
import { checkIdentificacionConsumidorFinal } from '../src/validation.js';
import { arcaDePrueba, caeAprobado, mockArcaFetch } from './helpers.js';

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
      { tributos: [TributoTipo.OTRO] },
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
    expect(calcularTotales(items, { tributos, tributosTransparencia: [] }).importes.transparenciaFiscal).toEqual({
      ivaContenido: 210,
      otrosImpuestosNacionalesIndirectos: 0,
    });
    expect(calcularTotales(items, { tipoC: true }).importes).not.toHaveProperty('transparenciaFiscal');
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
});
