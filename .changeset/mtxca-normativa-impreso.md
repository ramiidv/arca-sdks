---
"@ramiidv/arca-mtxca": minor
---

- `transparenciaFiscal(comprobante, { tributosTransparenciaFiscal? })` calcula "IVA Contenido" y "Otros Impuestos Nacionales Indirectos" (RG 5614/2024) a partir de `subtotalesIVA` y `otrosTributos`, para el comprobante impreso. Por defecto "otros" suma los códigos de tributo 1 y 4 (`TRIBUTOS_TRANSPARENCIA_FISCAL`).
- `autorizar` (y `validateComprobanteCAE`) rechazan con `ArcaValidationError`, antes de enviar, un comprobante a consumidor final sin identificar (sin `codigoTipoDocumento` o con 99) con un total en pesos de $10.000.000 o más (RG 1415, texto según la RG 5700/2025). El tope se cambia con `montoIdentificacionConsumidorFinal` en la configuración o en `ContextoReglas` (`Infinity` lo desactiva). No se aplica con `validarImportes: false`, ni en `autorizarAjusteIVA`, ni al informar un comprobante CAEA (ya fue emitido). Si autorizabas comprobantes así, identificá al receptor o ajustá la opción.
