---
"@ramiidv/arca-mtxca": minor
---

- `transparenciaFiscal(comprobante, { tributos? })` calcula "IVA Contenido" y "Otros Impuestos Nacionales Indirectos" (RG 5614/2024) a partir de `subtotalesIVA` y `otrosTributos`, para el comprobante impreso. Por defecto "otros" suma los códigos de tributo 1 y 4 (`TRIBUTOS_TRANSPARENCIA_FISCAL`).
- Un comprobante a consumidor final sin identificar (sin `codigoTipoDocumento` o con 99) con un total en pesos de $10.000.000 o más da `ArcaValidationError` antes de enviar (RG 5700/2025), en `autorizar`, `informarComprobanteCAEA`, `validateComprobanteCAE` y `validateComprobanteCAEA`. El tope se cambia con `montoIdentificacionConsumidorFinal` en la configuración o en `ContextoReglas` (`Infinity` lo desactiva).
