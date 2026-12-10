---
"@ramiidv/arca-sire": minor
---

Manual para el desarrollador v1.0.5 (25/11/2026):

- Nuevos métodos `consultarCertificado(numeroCertificado)` (devuelve `null` si no consta) y `consultarCertificados({ periodo, tipoComprobante, numeroComprobante })` (devuelve `[]` si no hay), para las operaciones `consultarCertificadoPorNumero` y `consultarCertificadoPorComprobante`. Sirven para resolver una emisión con resultado incierto sin entrar al micrositio. Se reintentan ante errores de transporte, como `status()`. En el cliente de bajo nivel: `consultarPorNumero` y `consultarPorComprobante`; los requests se arman con `buildConsultaPorNumero` y `buildConsultaPorComprobante` (tipo `ConsultaPorComprobanteRequest`). Antes de consultar se valida que `tipoComprobante` esté en la tabla TIPO_COMPROBANTE y que `numeroComprobante` tenga el formato que exige ese tipo al emitir, para que un número mal escrito no dé "no consta". Una respuesta que no se puede leer da `ArcaResponseError` (no incierto).
- `TipoComprobante` suma las liquidaciones pecuarias, de granos, de caña de azúcar, avícolas y la liquidación única, con sus ajustes negativos (27-32, 35-38, 45-50, 53, 54, 57, 58, 63-66).
- `Condicion.NO_CATEGORIZADO` (3) y `CONDICIONES_POR_REGIMEN` con la tabla REGIMEN_CONDICION completa (31 regímenes). La condición es obligatoria en esos regímenes y tiene que ser una de las que admite cada uno. `REGIMENES_CON_CONDICION` pasa de `[831]` a la lista de la tabla.
- Reglas nuevas por tipo de comprobante: `coe` (y `coeOriginal` en el ajuste negativo) en las liquidaciones de granos, que van sin `numeroComprobante`; `cae` obligatorio en los tipos de `TIPOS_CON_CAE`; certificado original obligatorio en los ajustes negativos y en las notas de la liquidación única (`TIPOS_CON_CERTIFICADO_ORIGINAL`). Un `coe`, `coeOriginal` o `cae` en un tipo que no lo lleva ahora da `ArcaValidationError`.
- Los importes admiten hasta 13 enteros (antes 11). `importeComprobante` puede ser negativo también en los ajustes negativos.
- README: sección sobre la RG 5921/2026, que hace obligatorios en SIRE 18 regímenes de retención y 3 de percepción de IVA desde el 01/04/2027.
