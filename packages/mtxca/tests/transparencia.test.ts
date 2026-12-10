import { testCert } from '@ramiidv/arca-common/testing';
import { describe, expect, it } from 'vitest';
import { ArcaMtxca, ArcaValidationError, TRIBUTOS_TRANSPARENCIA_FISCAL, transparenciaFiscal } from '../src/index.js';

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
    expect(transparenciaFiscal({ otrosTributos: [{ codigo: 99, importe: 2 }] }, { tributos: [99] })).toEqual({
      ivaContenido: 0,
      otrosImpuestosNacionalesIndirectos: 2,
    });
    expect(transparenciaFiscal({})).toEqual({ ivaContenido: 0, otrosImpuestosNacionalesIndirectos: 0 });
  });
});

describe('ArcaMtxca: montoIdentificacionConsumidorFinal', () => {
  it('valida la opción del constructor', () => {
    const base = { ...testCert(), cuit: '20123456786' };
    expect(() => new ArcaMtxca({ ...base, montoIdentificacionConsumidorFinal: 0 })).toThrow(ArcaValidationError);
    expect(
      () => new ArcaMtxca({ ...base, montoIdentificacionConsumidorFinal: Number.POSITIVE_INFINITY }),
    ).not.toThrow();
  });
});
