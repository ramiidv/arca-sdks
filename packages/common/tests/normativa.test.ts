import { describe, expect, it } from 'vitest';
import {
  alcanzaMontoIdentificacion,
  errorMontoIdentificacion,
  errorTributosTransparencia,
  MONTO_IDENTIFICACION_CONSUMIDOR_FINAL,
  sumarTransparenciaFiscal,
  TRIBUTOS_TRANSPARENCIA_FISCAL,
} from '../src/index.js';

describe('normativa: tope de identificación del consumidor final', () => {
  it('el default es $10.000.000 y se alcanza con el valor exacto', () => {
    expect(MONTO_IDENTIFICACION_CONSUMIDOR_FINAL).toBe(10_000_000);
    expect(alcanzaMontoIdentificacion(10_000_000, 1, MONTO_IDENTIFICACION_CONSUMIDOR_FINAL)).toBe(true);
    expect(alcanzaMontoIdentificacion(9_999_999.99, 1, MONTO_IDENTIFICACION_CONSUMIDOR_FINAL)).toBe(false);
  });

  it('compara el producto exacto, sin redondearlo antes', () => {
    // 9999.99 × 1000.000999 = 9_999_999.98999…: no alcanza aunque redondeado dé 9_999_999.99.
    expect(alcanzaMontoIdentificacion(9999.99, 1000.000999, 10_000_000)).toBe(false);
    // 0.1 × 3 en coma flotante es 0.30000000000000004: en enteros es exacto.
    expect(alcanzaMontoIdentificacion(0.1, 3, 0.3)).toBe(true);
    expect(alcanzaMontoIdentificacion(10_000, 999.999999, 10_000_000)).toBe(false);
    expect(alcanzaMontoIdentificacion(10_000, 1000, 10_000_000)).toBe(true);
  });

  it('un tope infinito o importes no finitos nunca alcanzan', () => {
    expect(alcanzaMontoIdentificacion(1e12, 1, Number.POSITIVE_INFINITY)).toBe(false);
    expect(alcanzaMontoIdentificacion(Number.NaN, 1, 1)).toBe(false);
    expect(alcanzaMontoIdentificacion(1, Number.NaN, 1)).toBe(false);
  });

  it('valida la opción del tope', () => {
    expect(errorMontoIdentificacion(1)).toBeUndefined();
    expect(errorMontoIdentificacion(Number.POSITIVE_INFINITY)).toBeUndefined();
    for (const tope of [0, -1, Number.NaN, null, '10', undefined]) {
      expect(errorMontoIdentificacion(tope)?.field).toBe('montoIdentificacionConsumidorFinal');
    }
  });
});

describe('normativa: transparencia fiscal', () => {
  it('valida la lista de tributos', () => {
    expect(errorTributosTransparencia([1, 4])).toBeUndefined();
    expect(errorTributosTransparencia([])).toBeUndefined();
    for (const ids of [4, [1.5], ['1'], null]) {
      expect(errorTributosTransparencia(ids)?.field).toBe('tributosTransparenciaFiscal');
    }
  });

  it('suma IVA y los tributos elegidos en centavos, mitad al par', () => {
    expect(TRIBUTOS_TRANSPARENCIA_FISCAL).toEqual([1, 4]);
    const r = sumarTransparenciaFiscal(
      [0.1, 0.2, 1.005],
      [{ codigo: 1, importe: 10.015 }, { codigo: 2, importe: 99 }, { codigo: 4, importe: 0.1 }, { importe: 50 }],
    );
    expect(r).toEqual({ ivaContenido: 1.3, otrosImpuestosNacionalesIndirectos: 10.12 });
  });

  it('acepta otra lista de códigos, o una vacía', () => {
    const tributos = [
      { codigo: 1, importe: 5 },
      { codigo: 7, importe: 3 },
    ];
    expect(sumarTransparenciaFiscal([], tributos, [7]).otrosImpuestosNacionalesIndirectos).toBe(3);
    expect(sumarTransparenciaFiscal([], tributos, []).otrosImpuestosNacionalesIndirectos).toBe(0);
  });
});
