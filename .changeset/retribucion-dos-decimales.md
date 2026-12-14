---
"@ramiidv/arca-empleados": patch
---

Una `retribucion` con más de 2 decimales es siempre un error, como dice la documentación. Antes, desde $5.000 se redondeaba al centavo sin avisar. Si calculás la retribución, redondeala a 2 decimales.
