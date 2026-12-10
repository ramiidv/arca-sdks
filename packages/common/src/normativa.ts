import type { ValidationErrorDetail } from './errors.js';
import { roundHalfEven } from './rounding.js';

/**
 * Total en pesos desde el que un comprobante a consumidor final tiene que
 * identificar al receptor (RG 1415, texto según la RG 5700/2025): $10.000.000.
 */
export const MONTO_IDENTIFICACION_CONSUMIDOR_FINAL = 10_000_000;

/**
 * Códigos de tributo que suman en "Otros Impuestos Nacionales Indirectos"
 * (RG 5614/2024): 1 (impuestos nacionales) y 4 (impuestos internos).
 */
export const TRIBUTOS_TRANSPARENCIA_FISCAL: readonly number[] = [1, 4];

/**
 * Importes del "Régimen de Transparencia Fiscal al Consumidor (Ley 27.743)"
 * que la RG 5614/2024 pide mostrar en el comprobante impreso.
 */
export interface TransparenciaFiscal {
  /** "IVA Contenido": suma del IVA del comprobante. */
  ivaContenido: number;
  /** "Otros Impuestos Nacionales Indirectos": suma de los tributos elegidos. */
  otrosImpuestosNacionalesIndirectos: number;
}

/**
 * Error de la opción `montoIdentificacionConsumidorFinal` si no es un número
 * mayor que 0 (`Infinity` es válido y desactiva el control); `undefined` si es válida.
 */
export function errorMontoIdentificacion(tope: unknown): ValidationErrorDetail | undefined {
  if (typeof tope === 'number' && tope > 0) return undefined;
  return { field: 'montoIdentificacionConsumidorFinal', message: 'debe ser un número > 0', value: tope };
}

/**
 * Error de la opción `tributosTransparenciaFiscal` si no es una lista de
 * enteros; `undefined` si es válida. Una lista vacía es válida: "otros" da 0.
 */
export function errorTributosTransparencia(ids: unknown): ValidationErrorDetail | undefined {
  if (Array.isArray(ids) && ids.every((id) => Number.isSafeInteger(id))) return undefined;
  return {
    field: 'tributosTransparenciaFiscal',
    message: 'debe ser una lista de códigos de tributo enteros',
    value: ids,
  };
}

/**
 * `true` si `total * cotizacion` (el total en pesos) es mayor o igual que
 * `tope`. Compara en enteros (total al centavo, cotización a 6 decimales), sin
 * errores de punto flotante ni redondeos que adelanten el tope. Un `tope`
 * infinito nunca se alcanza.
 */
export function alcanzaMontoIdentificacion(total: number, cotizacion: number, tope: number): boolean {
  if (!Number.isFinite(tope) || !Number.isFinite(total) || !Number.isFinite(cotizacion)) return false;
  const totalCents = BigInt(Math.round(roundHalfEven(total, 2) * 100));
  const cotizMicros = BigInt(Math.round(roundHalfEven(cotizacion, 6) * 1_000_000));
  const topeCents = BigInt(Math.round(roundHalfEven(tope, 2) * 100));
  return totalCents * cotizMicros >= topeCents * 1_000_000n;
}

/**
 * Suma, en centavos y mitad al par, el IVA y los tributos de
 * "Otros Impuestos Nacionales Indirectos" (los de `codigos`, default
 * `TRIBUTOS_TRANSPARENCIA_FISCAL`). Los tributos sin código no se cuentan.
 */
export function sumarTransparenciaFiscal(
  ivas: readonly number[],
  tributos: readonly { codigo?: number; importe: number }[],
  codigos: readonly number[] = TRIBUTOS_TRANSPARENCIA_FISCAL,
): TransparenciaFiscal {
  const elegidos = new Set(codigos);
  const cents = (n: number) => Math.round(roundHalfEven(n, 2) * 100);
  let iva = 0;
  for (const importe of ivas) iva += cents(importe);
  let otros = 0;
  for (const t of tributos) if (t.codigo !== undefined && elegidos.has(t.codigo)) otros += cents(t.importe);
  return { ivaContenido: iva / 100, otrosImpuestosNacionalesIndirectos: otros / 100 };
}
