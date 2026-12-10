# Changelog

## 0.9.1

### Patch Changes

- dbdad4f: WSCPE: `transporte.tarifa` admite hasta 9.999.999,99 (tipo `Tarifa` del manual v2.2.2). Antes el SDK rechazaba localmente una tarifa mayor a 99.999,99 que ARCA acepta.
- Updated dependencies [58d40a3]
- Updated dependencies [d883b4a]
  - @ramiidv/arca-common@0.11.0

## 0.9.0

### Minor Changes

- a9e1d15: - `consultarCPEFerroviaria` y `autorizarCPEFerroviaria` aceptan una `transporte.tarifa` con decimales (ej: `1500.50`). Antes, la consulta lanzaba `ArcaAgroResponseError` ("no es entero").
  - WSCPE: un rechazo de una operación sobre una CPE que ya existe (ediciones, anulación, desvíos, confirmaciones, contingencias, etc.) ya no sale con `uncertain: true` porque la respuesta traiga la cabecera: esa cabecera es la de la CPE sobre la que se operó. Las autorizaciones siguen marcando `uncertain` cuando la respuesta trae errores y la CPE.
  - `cgSolicitarAnulacion` y `cgConfirmarAnulacion` lanzan `ArcaAgroResponseError` con `uncertain: true` si la respuesta no trae `oReturn` o lo trae vacío, en lugar de dar la anulación por hecha. Verificá con `cgConsultarXCoe`. Una respuesta con datos pero sin `estadoCertificado` (opcional en el XSD) se sigue aceptando.
  - `liquidacionPorContratoConsultar`, `lsgConsultarXContrato` y `asociarLiquidacionAContrato` lanzan `ArcaAgroResponseError` si la respuesta no trae el elemento con el resultado, en lugar de devolver `[]` (o un resultado vacío) sin avisar. Un elemento vacío sigue siendo una lista sin resultados.
  - `ArcaAgroResponseError` acepta `{ cause }` como tercer parámetro (opcional). Cuando una emisión aceptada trae la respuesta incompleta, el error conserva en `cause` el error original.
  - Nuevo tipo `AgroServiceName` (`'WSCPE' | 'WSLPG'`), el de `ArcaAgroServiceError.service`.
  - Docs: el ejemplo de recuperación de una CPE incierta toma una fecha/hora sin zona horaria como hora de Argentina (`-03:00`) al comparar `fechaHoraPartida`. Antes, en un servidor con otra zona horaria, podía concluir que otra CPE había usado el número de orden.

### Patch Changes

- Updated dependencies [4197d0a]
  - @ramiidv/arca-common@0.10.2

## 0.8.3

### Patch Changes

- f1b23ca: Documentación: sin indicaciones sobre cómo manejar el repositorio (`.gitignore`) y con el comportamiento de ARCA descripto como tal, sin referencias a cómo se verificó. En sire, el criterio de los SOAP Faults se corrige: solo `XML invalido…` y `Request mal formado` se informan como rechazo; los faults de autenticación son `ArcaAuthError`.
- Updated dependencies [f1b23ca]
  - @ramiidv/arca-common@0.10.1

## 0.8.2

### Patch Changes

- e763bcb: Los source maps publicados incluyen el código fuente embebido (`inlineSources`), así que se pueden depurar sin `src/`. El build borra `dist/` antes de compilar, para que no se publiquen archivos de módulos eliminados.
- Updated dependencies [e763bcb]
- Updated dependencies [8424364]
  - @ramiidv/arca-common@0.10.0

## 0.8.1

### Patch Changes

- 9021101: Correcciones a partir de pruebas contra homologación de ARCA.
  
  WSCPE:
  
  - **Corrección:** las consultas de listas (`consultarCPEPorDestino`, `consultarCPEPPendientesDeResolucion`, `consultarCPEDGPendienteActivacion`, `consultarCPEEmitidasDestinoDGPendientesActivacion` y las paramétricas, como `consultarPlantas` y `consultarPlantasDG`) devuelven `[]` cuando el único error que informa ARCA es el 800 ("No existen solicitudes para los parámetros indicados"), en lugar de lanzar `ArcaAgroServiceError`. Un 550 al lado no cambia el resultado; con otro error se lanza con todos. En las emisiones y en las consultas de una CPE el 800 sigue siendo un error.
  
  WSLPG:
  
  - `liquidacionAutorizar` y `validateLiquidacion` validan localmente reglas del manual §2.4.2.3: `esLiquidacionPropia` si liquida el comprador una compraventa (1609), `actuaCorredor` si no es liquidación propia (1617), `codGradoEnt` y/o `factorEnt` (1631), `valGradoEnt` solo con `codGradoEnt` (1634) y, con `certificados`, sin `pesoNetoSinCertificado` ni procedencia sin certificado (1644, 1646). Sin `certificados`, un `pesoNetoSinCertificado` sin `codLocalidadProcedenciaSinCertificado` ni `codProvProcedenciaSinCertificado` se rechaza (1646: no está en el manual, lo responde homologación).
  - El ejemplo de `liquidacionAutorizar` del README y de `examples/liquidacion-granos.ts` informa `esLiquidacionPropia`, `actuaCorredor`, el grado entregado y la procedencia sin certificado: el anterior lo rechazaba ARCA (1609, 1631, 1646).
- Updated dependencies [e1c8de0]
  - @ramiidv/arca-common@0.9.1

## 0.8.0

### Minor Changes

- ac253e5: **Cambios que rompen compatibilidad** (release de API uniforme entre los SDKs):
  
  - Requiere Node >= 22.12.
  - Endpoints: `CPE_ENDPOINTS` y `LPG_ENDPOINTS` → `ENDPOINTS.cpe` y `ENDPOINTS.lpg` (`ENDPOINTS = { cpe, lpg }`, cada uno `ServiceEndpoints` `{ testing, production }`, con las mismas claves que `endpoints` de la configuración). `CPE_NAMESPACE` y `LPG_NAMESPACE` no cambian.
  - Se quitan `agro.lpg.liquidacionAnular(coe)` y `agro.lpg.lsgAnular(coe, { pdf? })`, deprecados (el manual WSLPG los discontinuó en v1.21 y v1.22), y su tipo `AnulacionLiquidacionResultado`: usar `lpgAnularContraDocumento({ anulacionBase: { puntoEmision, nroOrden, coeAnular } })` y `lsgAnularContraDocumento(...)`, que anulan generando un contradocumento (consume un número de orden; devuelve `LiquidacionConsultaResultado`).
  - `ArcaAgroServiceError` ya no se lanza con `uncertain: true` por un `resultado: 'A'` con errores (era exclusivo de los métodos quitados).
  
  Rechazos: WSCPE y WSLPG no tienen `resultado: 'R'` (los quitados eran los únicos): ARCA rechaza una emisión informando `errores`, que sigue lanzando `ArcaAgroServiceError` (extiende `ArcaServiceError`, como el nuevo `ArcaRechazoError` de common). Este SDK no lanza `ArcaRechazoError`; lo que devuelve una emisión es siempre una operación aceptada.
  
  Nuevo: se reexportan `ArcaRechazoError`, `ArcaResponseError` (base de `ArcaAgroResponseError`) y el tipo `ServiceEndpoints` de `@ramiidv/arca-common`.

### Patch Changes

- Updated dependencies [2ce6ef5]
  - @ramiidv/arca-common@0.9.0

## 0.7.0

### Minor Changes

- 4d9a80b: Revisión contra el manual de WSCPE v2.2.1 y el de WSLPG v1.25, con las operaciones que faltaban.
  
  WSCPE:
  
  - **Ediciones:** ARCA anula los CUIT opcionales que no se informan en `editarCPEAutomotor`, `editarCPEFerroviaria` y `editarCPEConfirmada*`. Nueva opción `{ preservarIntervinientes: true }` (`EditarCPEOptions`): valida los datos, consulta la CPE (si la consulta falla, la edición no se envía) y completa con el valor vigente los CUIT no informados; `null` los quita.
  - **Derivados granarios (DG):** el circuito completo (automotor DG, ferroviaria DG, emitida en destino DG, ductos DG, pendientes de emisión, `consultarDerivadosGranarios`, `consultarPlantasDG`) y los validadores `validateAutorizarCPEAutomotorDG`, `validateAutorizarCPEFerroviariaDG` y `validateAutorizarCPEEmisionDestinoDG`. `TIPO_CPE` agrega 284 a 287. `autorizarCPEDuctosDG` no se expone: el manual la discontinuó. Los métodos comunes (`informarContingencia`, `anularCPE`, etc.) también sirven para automotor DG, ferroviaria DG y ductos (manual §2.9).
  - Nuevas validaciones locales: hasta 3 dominios (2144), código de turno (2244), cosecha de 4 dígitos (2073), formato del RENSPA (2153), motivos de anulación y rechazo 1 a 3 (2220, 2225), motivo de contingencia según el tipo de CPE, también en DG (§4.2), conceptos de cierre y de desactivación A a C, rango de `consultarCPEPorDestino` de hasta 3 días (2152) y, en DG, tipo de domicilio 1 o 3 (2223, 2224), de 1 a 10 precintos (2212) y las reglas de la carga.
  
  WSLPG:
  
  - **Nuevas operaciones:** `lpgAnularContraDocumento` (la anulación vigente), `liquidacionAjustarContrato`, `asociarLiquidacionAContrato`, `lpgAutorizarAnticipo`, `lpgCancelarAnticipo`, `cgInformarCalidad` y la liquidación secundaria (`lsgAutorizar`, `lsgConsultarXCoe`, `lsgConsultarXNroOrden`, `lsgConsultarUltimoNroOrden`, `lsgConsultarXContrato`, `lsgAjustarXCoe`, `lsgAjustarXContrato`, `lsgAsociarAContrato`, `lsgAnularContraDocumento`, `lsgAnular`), con los validadores `validateAjusteContrato`, `validateAutorizarAnticipo`, `validateCgInformarCalidad`, `validateLsgAutorizar`, `validateLsgAjustarXCoe` y `validateLsgAjustarXContrato`.
  - `liquidacionAnular` y `lsgAnular` quedan `@deprecated`: el manual los discontinuó en favor de la anulación por contradocumento. La receta de recuperación del README explica que el contradocumento consume un número de orden y queda en estado `PA`.
  - **Corrección:** las consultas de listas (`cgBuscarCtg`, `cgBuscarCertConSaldoDisponible`, `liquidacionPorContratoConsultar`, `lsgConsultarXContrato` y las paramétricas) devuelven `[]` cuando el único error que informa WSLPG es el 600 (sin registros, manual §1.7; un 1021 al lado no cambia el resultado), en lugar de lanzar.
  - En `asociarLiquidacionAContrato`, `lsgAsociarAContrato` y `cgInformarCalidad` un error de ARCA no es `uncertain`: operan sobre un comprobante existente y el COE de la respuesta es el que se informó.
  - Nuevas validaciones locales: códigos de grado (G1-G3, FG, F1-F3), tipo de certificado de depósito `332`, `cgAutorizar` con el bloque que corresponde a su `tipoCertificado`, calidad de `cgInformarCalidad` (3014, 3015, 3017, 3018) y ajustes con crédito y/o débito (3010).
  
  Los decimales se redondean mitad al par (Round Half Even, manual WSLPG §4.2) por el cambio de `dec()` en common.

### Patch Changes

- 1cccecc: Documentación: los métodos de WSCPE comunes a automotor y ferroviaria (`confirmarArriboCPE`, `descargadoDestinoCPE`, `rechazoCPE`, `anularCPE`, `informarContingencia`, `cerrarContingenciaCPE`) se listan aparte; opcionales `cuitSolicitante` y `tipoCartaPorte` en las consultas; firmas de las paramétricas con parámetro; `WSAA_SERVICES`; glosario (CTG, COE, TA/TRA, paramétricas, sucursal, planta, cosecha/campaña) y aclaración de que los códigos del inicio rápido son de ejemplo.
- Updated dependencies [1cccecc]
- Updated dependencies [bd57c86]
  - @ramiidv/arca-common@0.8.0

## 0.6.0

### Minor Changes

- e33abdd: Auditoría contra el Manual WSCPE v2.0.3 y el Manual WSLPG.
  
  **Cambio de comportamiento: errores admitidos (WSCPE 550, WSLPG 1021).** "Error al generar el archivo pdf" no cancela la operación (estado Aceptada, manual WSCPE §2.4 y §2.6). Antes se lanzaba `ArcaAgroServiceError` y una CPE o liquidación ya autorizada parecía rechazada (reintentarla podía duplicarla). Ahora el método devuelve el resultado, sin `pdf`, con el error en el nuevo campo `advertencias: ServiceErrorDetail[]` (presente solo si hubo). Si viene junto con otro error, se sigue lanzando con todos.
  
  Errores e incertidumbre:
  
  - `ArcaAgroServiceError` tiene `uncertain`: es `true` en una emisión cuya respuesta trae errores **y también** el resultado (`cabecera.nroCTG`/`cabecera.estado` en WSCPE; `autorizacion.coe`, `ajusteUnificado.coe` o `resultado: 'A'` en WSLPG). Consultá antes de reintentar.
  - Un `<error>` sin código (o con código vacío) ahora cuenta como error; solo se ignora el código explícito `0`.
  - `liquidacionAnular` lanza `ArcaAgroServiceError` si ARCA responde `resultado: 'R'` (rechazada).
  - `resultado` de `liquidacionAnular` y `estadoCertificado` de `cgSolicitarAnulacion`/`cgConfirmarAnulacion` son opcionales (`minOccurs=0` en el XSD): si no vienen, la anulación ya no termina en un `ArcaAgroResponseError` incierto. Los tipos pasan a `resultado?: 'A' | 'R' | string` y `estadoCertificado?: string`.
  - En las emisiones, un campo secundario de la respuesta con forma inválida se omite en lugar de volver incierta una operación aceptada; solo la falta del identificador (`nroCTG`, `coe`) es incierta.
  - Nuevo `cpeFaultException(error)`: lee el `Exception` (`businessErrorId`, `uuid`, ...) del SOAP Fault de WSCPE desde `ArcaSoapError.faultDetail`.
  
  Nuevas operaciones:
  
  - WSLPG, para recuperar emisiones inciertas: `cgConsultarXNroOrden`, `cgConsultarXCoe`, `ajusteXNroOrdenConsultar`, `ajusteXCoeConsultar`. También `ajustePorContratoConsultar`, `liquidacionPorContratoConsultar`, `cgBuscarCtg` y `cgBuscarCertConSaldoDisponible`.
  - WSCPE: `consultarRenspa`, `consultarDomiciliosPorCUIT`, `consultarTiposEmbalaje` y `consultarUnidadesMedida`.
  - Validadores: `validateCgAutorizar`, `validateEditarCPEAutomotor`, `validateEditarCPEFerroviaria`, `validateEditarCPEConfirmada`, `validateConfirmacionDefinitivaCPEAutomotor` y `validateConfirmacionDefinitivaCPEFerroviaria`.
  - Se reexportan `FileTicketStorage`, `MemoryTicketStorage` y `WsaaClient`.
  
  Otros:
  
  - `cgAutorizar`: `cabecera.cuitCorredor` acepta `0` (sin corredor, `LpgCuit0Type`); una CUIT distinta de 0 se sigue validando.
  - README y llms.txt reescritos: recetas de recuperación corregidas (certificación con `cgConsultarXNroOrden`; ajuste con `liquidacionUltimoNroOrdenConsultar` + `ajusteXNroOrdenConsultar`, que comparten el contador; en WSCPE, comparar los datos de la CPE consultada antes de darla por propia), lista de operaciones no implementadas y nota sobre el formato `dateTime`. Los ejemplos hacen el arribo y la confirmación con la instancia del destino.

### Patch Changes

- Updated dependencies [b152f08]
  - @ramiidv/arca-common@0.7.0

## 0.5.0

### Minor Changes

- d535462: Cambio incompatible: se quita `serverStatus()` (deprecado). Usar `status()`, que devuelve lo mismo.

### Patch Changes

- Updated dependencies [87f58c1]
  - @ramiidv/arca-common@0.6.0

## 0.4.0

### Minor Changes

- 8c02c30: API uniforme entre los SDKs (los nombres anteriores siguen funcionando,
  marcados `@deprecated`, hasta la próxima major):
  
  - arca-facturacion: la clase principal es `ArcaFacturacion` (`Arca` queda como
    alias). Nuevo `status()` → `{ wsfe, wsfex }` con `ServiceStatus` y el
    `ServerStatus` de arca-common (`appserver`/`dbserver`/`authserver`);
    `serverStatus()`/`serverStatusExpo()` y su `ServerStatus` en mayúsculas
    quedan deprecados.
  - arca-agro: `status()` (antes `serverStatus()`).
  - arca-fecred: el cliente de bajo nivel es `client` (antes `fecred`).
  - arca-common: `ServiceStatus` y `statusOf()` para el estado de varios servicios.
- bed68e8: Paquetes solo ESM y Node >= 20.19. `arca-common`, `arca-facturacion` y
  `arca-padron` dejan de publicar un build CommonJS: desde CommonJS se cargan con
  `require()` (require(esm), Node >= 20.19 / 22.12). Todos los paquetes pasan a
  requerir Node >= 20.19.0 (Node 18 y 20 sin soporte). El código vive ahora en el
  monorepo `arca-sdks`.
- f8bd053: Las clases principales extienden `ArcaSdkBase` de arca-common, así que todos
  los SDKs tienen la misma base: `wsaa`, `cuit`, `production`, `on()`/`off()`,
  `clearAuthCache()`, `config.wsaa` (WsaaClient compartido) y `config.signal`
  (signal global). arca-mtxca acepta `endpoints: { mtxca, wsaa }` (`endpoint` y
  `wsaaEndpoint` quedan deprecados). Los `dummy`/`status` validan la respuesta con
  `parseServerStatus`: si falta un campo lanzan `ArcaSoapError`.

### Patch Changes

- 20ecf7d: DSL de schemas, segunda versión:
  
  - Corrección: `dec()` redondea sobre el valor decimal escrito (`8.575` →
    `8.58`; antes daba `8.57` por la representación binaria). Afecta los importes
    que los SDKs envían redondeados.
  - `must()` rechaza también el valor vacío; los elementos `xsi:nil` cuentan
    como ausentes (en una lista, como lista vacía); `must()` en listas exige el
    elemento; un objeto opcional vacío se omite y uno obligatorio valida sus hijos.
  - Al decodificar se validan enteros (`int()`) y valores permitidos
    (`str({ values })`).
  - Nuevos: `siNo()` (S/N ↔ boolean), `double()`, `xml(nombre, campo)` (nombre
    distinto en el XML), `custom(encode, decode)`, `roundHalfUp()` y
    `decodeResponse(..., { emptyLists: 'omit' })`.
- b86db00: Nuevo subpath `@ramiidv/arca-common/schema`: el DSL para describir los tipos
  del XSD de un servicio y, con la misma descripción, validar y serializar
  requests en el orden del XSD (`encodeRequest`) y decodificar respuestas con
  tipos (`decodeResponse`). Nuevo error `ArcaResponseError` (respuesta con forma
  inválida, con `uncertain`).
  
  arca-agro usa el DSL de common (`ArcaAgroResponseError` extiende
  `ArcaResponseError`) y parsea las respuestas sin conversión numérica: los
  `xs:string` con contenido numérico (ej: `"0012"`, `"10.50"`) ya no pierden ceros
  ni decimales.
- Updated dependencies [8c02c30]
- Updated dependencies [f8bd053]
- Updated dependencies [242fb5f]
- Updated dependencies [fd438bc]
- Updated dependencies [bed68e8]
- Updated dependencies [20ecf7d]
- Updated dependencies [b86db00]
  - @ramiidv/arca-common@0.5.0

## 0.3.0 (2026-11-01)

Reescritura de los clientes contra los WSDL/XSD oficiales. La versión anterior no funcionaba contra ARCA en ningún servicio (endpoints, namespaces, elementos y campos incorrectos).

### Breaking

- **Se elimina WSCTG** (cliente `CtgClient`, `agro.ctg`, tipos, constantes `CTG_*`, `validateCTG`, servicio en `serverStatus`): el CTG fue derogado el 1/11/2021 (RG 5017/2021, reemplazado por la Carta de Porte Electrónica) y sus endpoints responden 404.
- WSCPE: los requests ahora siguen el XSD (`cabecera`, `origen`, `datosCarga`, `destino`, `destinatario`, `transporte`, ...). Se renombran/reemplazan métodos: `confirmadoArriboCPE` → `confirmarArriboCPE`, `editarCPE` → `editarCPEAutomotor`, `consultarCPE` → `consultarCPEAutomotor`, `consultarConstanciaCPEPDF` eliminado (el PDF viene en `pdf` de las respuestas). `consultarUltNroOrden`/`siguienteNroOrden` reciben `(sucursal, tipoCPE)`.
- WSLPG: `liquidacionAutorizar` recibe `{ liquidacion, deducciones?, retenciones?, percepciones? }` según `LpgLiquidacionBaseType`; `liquidacionConsultar` se reemplaza por `liquidacionXCoeConsultar` y `liquidacionXNroOrdenConsultar`; `liquidacionAnular(coe)`; `liquidacionAjustarUnificado({ ajusteBase, ajusteCredito?, ajusteDebito? })`; `certificacionAutorizar`/`certificacionAnular` → `cgAutorizar`, `cgSolicitarAnulacion`, `cgConfirmarAnulacion`; `consultarParametros(nombre)` → un método por paramétrica (`tipoGranoConsultar`, `puertoConsultar`, ...).
- Respuestas tipadas según el XSD: `nroCTG` y `coe` son `string`; los `xs:string` (ej: `codigo` de paramétricas) son `string`. Se eliminan `AgroAuth`, `AgroError`, `raw` y las index signatures `[key: string]: unknown`.
- Los errores de negocio se lanzan como `ArcaAgroServiceError` (extiende `ArcaServiceError`) en lugar de devolverse en `errores`.
- `ArcaAgroConfig` extiende `ArcaBaseConfig`: `requestTimeoutMs` → `timeout`; `cuit` acepta `number | string` y se valida el dígito verificador.
- `CpeClient`/`LpgClient` solo se obtienen desde `ArcaAgro` (se exportan como tipos); sus métodos reciben `opts?: { signal }` en lugar de `auth`.
- `serverStatus()` devuelve `{ cpe, lpg }` con `{ ok: true, status } | { ok: false, error }`; `clearAuthCache()` es async.
- `validateCPE`/`validateCTG` → `validateAutorizarCPEAutomotor`, `validateAutorizarCPEFerroviaria`, `validateLiquidacion`, `validateAjusteUnificado`.
- Requiere `@ramiidv/arca-common` ^0.4.0.

### Features

- WSCPE, circuito automotor completo: `autorizarCPEAutomotor` (tipos 74 y 274), `consultarCPEAutomotor`, `editarCPEAutomotor`, `editarCPEConfirmadaAutomotor`, `confirmarArriboCPE`, `confirmacionDefinitivaCPEAutomotor`, `descargadoDestinoCPE`, `rechazoCPE`, `anularCPE`, `nuevoDestinoDestinatarioCPEAutomotor`, `regresoOrigenCPEAutomotor`, `desvioCPEAutomotor`, `informarContingencia`, `cerrarContingenciaCPE`.
- WSCPE, circuito ferroviario: `autorizarCPEFerroviaria`, `consultarCPEFerroviaria`, `editarCPEFerroviaria`, `editarCPEConfirmadaFerroviaria`, `confirmacionDefinitivaCPEFerroviaria`, `nuevoDestinoDestinatarioCPEFerroviaria`, `regresoOrigenCPEFerroviaria`, `desvioCPEFerroviaria`, `consultaCPEFerroviariaPorNroOperativo`.
- WSCPE, consultas y paramétricas: `consultarCPEPorDestino`, `consultarCPEPPendientesDeResolucion`, `consultarProvincias`, `consultarLocalidadesPorProvincia`, `consultarTiposGrano`, `consultarPlantas`, `consultarLocalidadesProductor`, `consultarCategoriasSemillas`, `consultarVariedadesSemillas`.
- WSLPG: `liquidacionUltimoNroOrdenConsultar`, `cgConsultarUltimoNroOrden` y paramétricas (`provinciasConsultar`, `localidadXProvinciaConsultar`, `tipoOperacionXActividadConsultar`, `puertoConsultar`, `tipoActividadConsultar`, `tipoActividadRepresentadoConsultar`, `tipoCertificadoDepositoConsultar`, `tipoRetencionConsultar`, `tipoDeduccionConsultar`, `tipoGranoConsultar`, `codigoGradoReferenciaConsultar`, `codigoGradoEntregadoXTipoGranoConsultar`, `campaniasConsultar`).
- Validación local completa contra el XSD (obligatorios, campos desconocidos, rangos, largos, CUIT con dígito verificador, números finitos, redondeo según `fractionDigits`, fechas) reportando todos los errores juntos.
- Constantes `TIPO_CPE` y `ESTADOS_CPE`. Endpoints configurables (`endpoints: { cpe, lpg, wsaa }`).
- Configuración de WSAA: `ticketStorage`, `clockOffsetMs`, `autoClockSkew`, `loginErrorCooldownMs`, `fetch`, `legacyTls`.
- Todos los métodos aceptan `{ signal }`.

### Fixes

- WSCPE: endpoints de homologación (`cpea-ws-qaext.afip.gob.ar`) y producción (`cpea-ws.afip.gob.ar`), elementos `<Op>Req`/`<Op>Resp`, SOAPAction y auth `{ token, sign, cuitRepresentada }`.
- WSLPG: namespace `http://serviciosjava.afip.gob.ar/wslpg/` (era `https`), elementos del WSDL (`liquidacionReq`, `liqConsXCoeReq`, ...) y auth `{ token, sign, cuit }`.
- Los errores de negocio (`errores.error[]`, `erroresFormato.error[]`) ya no se pierden: siempre se lanzan.
- Las consultas sin resultados devuelven `[]` (antes devolvían `[respuestaCompleta]`).
- `consultarUltNroOrden` lanza si ARCA no devuelve `nroOrden` (antes devolvía 0 y `siguienteNroOrden` daba 1, un número ya usado).
- Las emisiones (autorizar, anular, rechazar, confirmar, editar, contingencias, desvíos, liquidar, ajustar, certificar) nunca se reintentan y conservan `uncertain`.
- `serverStatus()` usa `Promise.allSettled`; `clearAuthCache()` espera el borrado de los tickets.
- Validación: `NaN` ya no pasa como número positivo; el CUIT se valida con dígito verificador.
- Los ejemplos usaban `codTipoCartaPorte: 1` (inválido); ahora usan el tipo 74.

## 0.2.0 (2026-06-03)

### Chore
- Build standalone para CI y workflow de release en GitHub Actions.
- `homepage` apunta a arca-sdk.dev.

## 0.1.0 (2026-03-31)

### Features
- Initial release
- WSCPE (Carta de Porte Electronica) - Electronic bill of lading for grain transport
- WSCTG (Codigo de Trazabilidad de Granos) - Grain traceability codes
- WSLPG (Liquidacion Primaria de Granos) - Primary grain settlement/liquidation
- Auto-handles WSAA authentication for all 3 services
- Retry with exponential backoff on transient errors
- Event system for logging/debugging
