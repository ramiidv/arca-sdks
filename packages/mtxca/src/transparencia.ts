import { TRIBUTOS_TRANSPARENCIA_FISCAL } from './constants.js';
import { roundImporte } from './format.js';
import type { MtxcaOtroTributo, MtxcaSubtotalIVA } from './types.js';

/**
 * Importes que la RG 5614/2024 pide mostrar en el comprobante impreso a
 * consumidores finales, exentos y monotributistas (en la práctica, clase B).
 */
export interface TransparenciaFiscal {
  /** "IVA Contenido": suma de `subtotalesIVA`. */
  ivaContenido: number;
  /** "Otros Impuestos Nacionales Indirectos": suma de los `otrosTributos` elegidos. */
  otrosImpuestosNacionalesIndirectos: number;
}

/**
 * Importes del "Régimen de Transparencia Fiscal al Consumidor (Ley 27.743)"
 * para el comprobante impreso (RG 5614/2024). WSMTXCA no los recibe: son solo
 * para la representación gráfica.
 *
 * - "IVA Contenido": la suma de `subtotalesIVA`.
 * - "Otros Impuestos Nacionales Indirectos": la suma de los `otrosTributos`
 *   cuyo `codigo` está en `opts.tributos` (default `TRIBUTOS_TRANSPARENCIA_FISCAL`:
 *   impuestos nacionales e internos).
 *
 * Sirve con el comprobante enviado o con uno consultado.
 */
export function transparenciaFiscal(
  comprobante: {
    subtotalesIVA?: readonly (Pick<MtxcaSubtotalIVA, 'importe'> & Partial<MtxcaSubtotalIVA>)[];
    otrosTributos?: readonly (Pick<MtxcaOtroTributo, 'codigo' | 'importe'> & Partial<MtxcaOtroTributo>)[];
  },
  opts?: { tributos?: readonly number[] },
): TransparenciaFiscal {
  const codigos = new Set(opts?.tributos ?? TRIBUTOS_TRANSPARENCIA_FISCAL);
  let iva = 0;
  for (const s of comprobante.subtotalesIVA ?? []) iva += centavos(s.importe);
  let otros = 0;
  for (const t of comprobante.otrosTributos ?? []) {
    if (codigos.has(Number(t.codigo))) otros += centavos(t.importe);
  }
  return { ivaContenido: iva / 100, otrosImpuestosNacionalesIndirectos: otros / 100 };
}

/** Importe en centavos enteros, redondeado al centavo mitad al par. */
function centavos(importe: number): number {
  return Math.round(roundImporte(Number(importe)) * 100);
}
