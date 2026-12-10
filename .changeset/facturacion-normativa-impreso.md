---
"@ramiidv/arca-facturacion": minor
---

Normativa del comprobante impreso:

- `importes.transparenciaFiscal` (`{ ivaContenido, otrosImpuestosNacionalesIndirectos }`) en `facturar`, las notas, `armarComprobante`, `calcularTotales` y los comprobantes recuperados, salvo en clase C. Son los importes que la RG 5614/2024 pide mostrar en el comprobante a consumidor final. "Otros" suma los tributos 1 y 4 (`TRIBUTOS_TRANSPARENCIA_FISCAL`); se cambian con la opción `tributosTransparenciaFiscal` del constructor. También está la función `transparenciaFiscal({ iva, tributos }, { tributosTransparenciaFiscal? })`; `calcularTotales` acepta la misma opción. Una lista vacía deja "otros" en 0.
- Con `docTipo` 99 (consumidor final sin identificar) y un total en pesos de $10.000.000 o más, `facturar`, las notas, `registrarFacturaCAEA` y `armarComprobante` lanzan `ArcaValidationError` (`field: 'docTipo'`) antes de enviar (RG 5700/2025). La API raw (`crearFactura`, `crearFacturaAuto`, `registrarCAEA`) también lo controla (`field: 'invoices[i].docTipo'`). El tope se cambia con `montoIdentificacionConsumidorFinal` (`Infinity` lo desactiva). En moneda extranjera se convierte con `cotizacion` (comparación exacta, sin redondear antes); sin cotización (`canMisMonExt: 'S'`) no se controla localmente y lo rechaza ARCA con el error 10015. Si emitías comprobantes así, identificá al receptor o ajustá la opción.
- Guía nueva `docs/comprobante-impreso.md` (incluida en el paquete): qué tiene que llevar el ticket o PDF a nivel nacional y en cada provincia, con las leyendas de defensa del consumidor y de Ingresos Brutos.
