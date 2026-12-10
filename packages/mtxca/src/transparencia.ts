import { ArcaValidationError, errorTributosTransparencia, sumarTransparenciaFiscal } from '@ramiidv/arca-common';
import type { TransparenciaFiscal } from '@ramiidv/arca-common';
import type { MtxcaOtroTributo, MtxcaSubtotalIVA } from './types.js';

/**
 * Importes del "Régimen de Transparencia Fiscal al Consumidor (Ley 27.743)"
 * para el comprobante impreso (RG 5614/2024). WSMTXCA no los recibe: son solo
 * para la representación gráfica.
 *
 * - "IVA Contenido": la suma de `subtotalesIVA`.
 * - "Otros Impuestos Nacionales Indirectos": la suma de los `otrosTributos`
 *   cuyo `codigo` está en `opts.tributosTransparenciaFiscal` (default
 *   `TRIBUTOS_TRANSPARENCIA_FISCAL`: impuestos nacionales e internos). Con una
 *   lista vacía da 0.
 *
 * Sirve con el comprobante enviado o con uno consultado. Los importes se suman
 * en centavos, redondeados mitad al par.
 *
 * @throws ArcaValidationError si `tributosTransparenciaFiscal` no es una lista de enteros.
 */
export function transparenciaFiscal(
  comprobante: {
    subtotalesIVA?: readonly (Pick<MtxcaSubtotalIVA, 'importe'> & Partial<MtxcaSubtotalIVA>)[];
    otrosTributos?: readonly (Pick<MtxcaOtroTributo, 'codigo' | 'importe'> & Partial<MtxcaOtroTributo>)[];
  },
  opts?: { tributosTransparenciaFiscal?: readonly number[] },
): TransparenciaFiscal {
  const codigos = opts?.tributosTransparenciaFiscal;
  if (codigos !== undefined) {
    const invalido = errorTributosTransparencia(codigos);
    if (invalido) throw new ArcaValidationError(`${invalido.field}: ${invalido.message}`, [invalido], invalido.field);
  }
  return sumarTransparenciaFiscal(
    (comprobante.subtotalesIVA ?? []).map((s) => Number(s.importe)),
    (comprobante.otrosTributos ?? []).map((t) => ({ codigo: Number(t.codigo), importe: Number(t.importe) })),
    codigos,
  );
}
