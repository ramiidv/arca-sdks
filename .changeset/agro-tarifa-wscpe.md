---
"@ramiidv/arca-agro": patch
---

WSCPE: `transporte.tarifa` admite hasta 9.999.999,99 (tipo `Tarifa` del manual v2.2.2). Antes el SDK rechazaba localmente una tarifa mayor a 99.999,99 que ARCA acepta.
