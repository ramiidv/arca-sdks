import { testCert } from '@ramiidv/arca-common/testing';
import { describe, expect, it, vi } from 'vitest';
import { ArcaMtxca, ArcaValidationError, TRIBUTOS_TRANSPARENCIA_FISCAL, transparenciaFiscal } from '../src/index.js';
import type { ArcaMtxcaConfig } from '../src/types.js';
import { facturaB, mockFetch, soapResponse } from './helpers.js';

describe('transparenciaFiscal (RG 5614)', () => {
  it('suma el IVA y los tributos 1 y 4 por defecto', () => {
    expect(TRIBUTOS_TRANSPARENCIA_FISCAL).toEqual([1, 4]);
    expect(
      transparenciaFiscal({
        subtotalesIVA: [
          { codigo: 5, importe: 21.1 },
          { codigo: 4, importe: 0.2 },
        ],
        otrosTributos: [
          { codigo: 4, importe: 3.3 },
          { codigo: 1, importe: 1 },
          { codigo: 7, importe: 50 },
        ],
      }),
    ).toEqual({ ivaContenido: 21.3, otrosImpuestosNacionalesIndirectos: 4.3 });
  });

  it('los tributos que cuentan se pueden elegir; sin datos da cero', () => {
    expect(
      transparenciaFiscal({ otrosTributos: [{ codigo: 99, importe: 2 }] }, { tributosTransparenciaFiscal: [99] }),
    ).toEqual({
      ivaContenido: 0,
      otrosImpuestosNacionalesIndirectos: 2,
    });
    expect(transparenciaFiscal({})).toEqual({ ivaContenido: 0, otrosImpuestosNacionalesIndirectos: 0 });
    expect(
      transparenciaFiscal({ otrosTributos: [{ codigo: 1, importe: 2 }] }, { tributosTransparenciaFiscal: [] }),
    ).toEqual({ ivaContenido: 0, otrosImpuestosNacionalesIndirectos: 0 });
  });

  it('suma en centavos, mitad al par', () => {
    expect(
      transparenciaFiscal({
        subtotalesIVA: [
          { codigo: 5, importe: 0.1 },
          { codigo: 4, importe: 0.2 },
          { codigo: 6, importe: 1.005 },
        ],
      }).ivaContenido,
    ).toBe(1.3);
  });

  it('una lista de tributos inválida es un error de validación', () => {
    for (const ids of [4, [1.5], ['1']]) {
      expect(() => transparenciaFiscal({}, { tributosTransparenciaFiscal: ids as unknown as number[] })).toThrow(
        ArcaValidationError,
      );
    }
  });
});

function mtxca(fetchImpl: typeof fetch, extra: Partial<ArcaMtxcaConfig> = {}): ArcaMtxca {
  const m = new ArcaMtxca({ ...testCert(), cuit: '20123456786', fetch: fetchImpl, retryDelayMs: 1, ...extra });
  vi.spyOn(m.wsaa, 'getAccessTicket').mockResolvedValue({
    token: 'T',
    sign: 'S',
    expirationTime: '2099-01-01T00:00:00Z',
  });
  return m;
}

/** Factura B a consumidor final sin identificar (total 221.01). */
function sinDoc() {
  const { codigoTipoDocumento: _t, numeroDocumento: _n, ...c } = facturaB();
  return { ...c, numeroComprobante: 1, fechaEmision: '2026-11-01' };
}

const informado = soapResponse('informarComprobanteCAEAResponse', '<resultado>A</resultado>');

describe('ArcaMtxca: montoIdentificacionConsumidorFinal', () => {
  it('autorizar rechaza con el tope de la config antes de hacer requests', async () => {
    const m = mockFetch();
    const err = await mtxca(m.fetch, { montoIdentificacionConsumidorFinal: 100 })
      .autorizar(sinDoc())
      .catch((e) => e);
    expect(err).toBeInstanceOf(ArcaValidationError);
    expect((err as ArcaValidationError).details.map((d) => d.field)).toEqual(['codigoTipoDocumento']);
    expect(m.fn).not.toHaveBeenCalled();
  });

  it('autorizar sin número también rechaza antes de consultar el último comprobante', async () => {
    const m = mockFetch();
    const { numeroComprobante: _n, ...sinNumero } = sinDoc();
    await expect(
      mtxca(m.fetch, { montoIdentificacionConsumidorFinal: 100 }).autorizar(sinNumero),
    ).rejects.toBeInstanceOf(ArcaValidationError);
    expect(m.fn).not.toHaveBeenCalled();
  });

  it('validarImportes: false omite la regla', async () => {
    const m = mockFetch(soapResponse('autorizarComprobanteResponse', '<resultado>A</resultado>'));
    await mtxca(m.fetch, { montoIdentificacionConsumidorFinal: 100 })
      .autorizar(sinDoc(), { validarImportes: false })
      .catch(() => undefined);
    expect(m.fn).toHaveBeenCalledTimes(1);
  });

  it('informarComprobanteCAEA no la aplica: el comprobante ya fue emitido', async () => {
    const m = mockFetch(informado);
    await mtxca(m.fetch, { montoIdentificacionConsumidorFinal: 100 })
      .informarComprobanteCAEA({ ...sinDoc(), caea: '36434058476543', fechaHoraGen: '2026-11-01T10:30:00' })
      .catch((e) => {
        if (e instanceof ArcaValidationError) throw e;
      });
    expect(m.fn).toHaveBeenCalledTimes(1);
  });

  it('valida la opción del constructor', () => {
    const base = { ...testCert(), cuit: '20123456786' };
    expect(() => new ArcaMtxca({ ...base, montoIdentificacionConsumidorFinal: 0 })).toThrow(ArcaValidationError);
    expect(
      () => new ArcaMtxca({ ...base, montoIdentificacionConsumidorFinal: Number.POSITIVE_INFINITY }),
    ).not.toThrow();
  });
});
