---
"@ramiidv/arca-fecred": patch
---

Una emisión (`aceptarFECred`, `rechazarFECred`, etc.) que trae errores junto con un `resultado` que no es `R` lanza `ArcaResponseError` con `uncertain: true`, porque la operación pudo haberse registrado: consultá el estado antes de reintentar. Antes lanzaba `ArcaServiceError`, que indica que no se procesó; ahora ese error está en `cause`.
