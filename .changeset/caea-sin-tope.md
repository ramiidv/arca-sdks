---
"@ramiidv/arca-facturacion": patch
---

`registrarFacturaCAEA` y `registrarCAEA` ya no rechazan un comprobante a consumidor final sin identificar por alcanzar `montoIdentificacionConsumidorFinal`. El comprobante ya se emitió y hay que poder informarlo. Con CAE el control sigue igual.
