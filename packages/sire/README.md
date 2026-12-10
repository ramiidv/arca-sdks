# @ramiidv/arca-sire

SDK de TypeScript para el web service **SIRE** de ARCA (ex AFIP): emisión, anulación y consulta de **certificados de retención electrónicos de IVA** (formulario C2005, RG 4523/2019).

El servicio oficial tiene cinco operaciones y el SDK las cubre todas:

| Operación ARCA                       | Método del SDK            | Qué hace                                                                        |
| ------------------------------------ | ------------------------- | ------------------------------------------------------------------------------- |
| `emitir`                             | `emitirCertificado()`     | Emite un certificado C2005 y devuelve `certificadoNro` y `codigoSeguridad`.     |
| `anular`                             | `anularCertificado()`     | Anula un certificado emitido y devuelve los datos del certificado de anulación. |
| `consultarCertificadoPorNumero`      | `consultarCertificado()`  | Datos de un certificado emitido por el agente, por su número de 25 dígitos.     |
| `consultarCertificadoPorComprobante` | `consultarCertificados()` | Certificados emitidos por el agente para un comprobante en un período.          |
| `dummy`                              | `status()`                | Estado de los servidores y del ambiente (sin autenticación).                    |

SIRE no tiene operaciones para consultar tablas de parámetros. Los certificados se imprimen desde el [micrositio SIRE](https://www.arca.gob.ar/sire/) con clave fiscal.

Fuentes: [WSDL](https://ws-aplicativos-reca.afip.gob.ar/sire/ws/v1/c2005/2005?wsdl), [XSD](https://ws-aplicativos-reca.afip.gob.ar/sire/ws/v1/c2005/C2005_schema.xsd) y el [manual para el desarrollador v1.0.5 (25/11/2026)](https://www.arca.gob.ar/sire/documentos/SOAP-SIRE-IVA-Manualparaeldesarrollador_V1_0_0.pdf). El SDK usa los hosts `afip.gob.ar` del WSDL y del manual (ver [Entornos](#entornos)).

## Instalación

```bash
npm install @ramiidv/arca-sire
```

## Requisitos

- Node >= 22.12. Solo ESM; también funciona desde CommonJS porque Node ≥ 22.12 permite cargar módulos ESM con `require()`.
- Certificado digital X.509 y clave privada de ARCA asociados al web service **SIRE** (servicio WSAA `sire-ws`), para la CUIT del agente de retención. Cómo generarlo y asociar el servicio: [`@ramiidv/arca-common`, Primeros pasos](https://github.com/ramiidv/arca-sdks/tree/main/packages/common#primeros-pasos).
  - **Homologación**: [WSASS](https://wsass-homo.afip.gob.ar/wsass/portal/main.aspx)
  - **Producción**: [Administración de Certificados Digitales](https://www.afip.gob.ar/ws/documentacion/certificados.asp)
- Acceso con clave fiscal al [micrositio SIRE](https://www.arca.gob.ar/sire/) para consultar e imprimir los certificados.

## Inicio rápido

```typescript
import { readFileSync } from 'node:fs';
import { ArcaSire, Condicion, TipoComprobante } from '@ramiidv/arca-sire';

const sire = new ArcaSire({
  cert: readFileSync('./certs/certificado.crt', 'utf-8'),
  key: readFileSync('./certs/clave.key', 'utf-8'),
  cuit: '20123456786', // CUIT del agente de retención (cuitAgente)
  production: false, // homologación
});

const { certificadoNro, codigoSeguridad } = await sire.emitirCertificado({
  codigoTrazabilidad: 'OP-2026-000123', // opcional, tu identificador (hasta 36 caracteres)
  regimen: 831,
  condicion: Condicion.INSCRIPTO,
  fechaRetencion: '2026-10-30T11:16:00', // hora de Argentina
  imposibilidadRetencion: false,
  importeRetencion: 2100,
  importeBaseCalculo: 20000,
  regimenExclusion: false,
  tipoComprobante: TipoComprobante.FACTURA,
  fechaComprobante: '2026-10-30',
  numeroComprobante: '00003-00008497',
  importeComprobante: 24200,
  cuitRetenido: '30500010912',
});
```

## Configuración

`ArcaSireConfig` extiende `ArcaSdkConfig` de `@ramiidv/arca-common`:

| Opción                                                                                                                                                     | Descripción                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `cert`, `key`, `keyPassphrase`                                                                                                                             | Certificado y clave privada en PEM (y la contraseña de la clave, si está encriptada).        |
| `cuit`                                                                                                                                                     | CUIT del agente de retención (se valida el dígito verificador y se envía como `cuitAgente`). |
| `production`                                                                                                                                               | `true` para producción (default: homologación).                                              |
| `endpoints`                                                                                                                                                | `{ sire?, wsaa? }` para usar otras URLs (proxy).                                             |
| `wsaa`                                                                                                                                                     | `WsaaClient` compartido con otros SDKs (tiene que ser del mismo entorno que `production`).   |
| `signal`                                                                                                                                                   | `AbortSignal` global: cancela todas las llamadas de la instancia.                            |
| `timeout`, `retries`, `retryDelayMs`                                                                                                                       | Transporte. Los reintentos aplican a `status()` y a las consultas; `emitir`/`anular` nunca se reintentan. |
| `ticketStorage`, `tokenTTLMinutes`, `clockOffsetMs`, `autoClockSkew`, `loginErrorCooldownMs`, `permanentErrorCooldownMs`, `alreadyAuthenticatedCooldownMs` | WSAA (ver `@ramiidv/arca-common`). Usá `ticketStorage` en producción.                        |
| `fetch`, `legacyTls`, `maxResponseBytes`                                                                                                                   | `fetch` propio, TLS legacy y tamaño máximo de respuesta (50 MB).                             |
| `onEvent`                                                                                                                                                  | Eventos `auth:*` y `request:*`.                                                              |

## API

Todos los métodos aceptan `opts?: { signal?: AbortSignal }`.

### `emitirCertificado(params, opts?): Promise<CertificadoResult>`

`version` (100) e `impuesto` (216, IVA) se completan solos. Campos (`EmitirCertificadoParams`, en el orden del XSD):

| Campo                               | Tipo                  | Obligatorio                 | Notas (manual)                                                                                                                                           |
| ----------------------------------- | --------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `codigoTrazabilidad`                | string ≤ 36           | no                          | Texto libre.                                                                                                                                             |
| `regimen`                           | int ≤ 3 dígitos       | sí                          | Existente en la tabla REGIMEN del impuesto 216 (lo valida ARCA).                                                                                         |
| `fechaRetencion`                    | `FechaHora`           | sí                          | Desde el 01/12/2019.                                                                                                                                     |
| `condicion`                         | `Condicion`           | según el régimen            | 1 Inscripto, 2 No inscripto, 3 No categorizado. Obligatoria en los regímenes de `CONDICIONES_POR_REGIMEN`, que además dice cuáles admite cada uno.     |
| `imposibilidadRetencion`            | boolean               | sí                          | `true` = retención no efectuada.                                                                                                                         |
| `motivoNoRetencion`                 | string ≤ 30           | si `imposibilidadRetencion` |                                                                                                                                                          |
| `importeRetencion`                  | number                | sí                          | 13 enteros + 2 decimales.                                                                                                                                |
| `importeBaseCalculo`                | number                | sí                          |                                                                                                                                                          |
| `regimenExclusion`                  | boolean               | sí                          |                                                                                                                                                          |
| `porcentajeExclusion`               | 50 o 100              | si `regimenExclusion`       |                                                                                                                                                          |
| `fechaPublicacion`                  | `FechaHora`           | si `regimenExclusion`       | Publicación del certificado de exclusión.                                                                                                                |
| `tipoComprobante`                   | `TipoComprobante`     | sí                          | Tabla TIPO_COMPROBANTE.                                                                                                                                  |
| `fechaComprobante`                  | `FechaHora`           | sí                          | ≤ `fechaRetencion`; igual a `fechaRetencion` en las notas de crédito, los ajustes negativos y las liquidaciones de granos (ver abajo).                   |
| `numeroComprobante`                 | string                | salvo tipos 45, 46 y 63     | `99999-99999999` para 1-4, 17-20 y los tipos con CAE; hasta 16 caracteres (letras, dígitos, `-` `/` `.`) para 5, 9 y 11; hasta 12 para 6.               |
| `coe`                               | string                | solo tipos 45, 46 y 63      | COE de la liquidación de granos: 12 dígitos que empiezan con 3301 o 3302 (en el 63 también 331).                                                        |
| `coeOriginal`                       | string                | tipo 46; opcional en el 45  | COE de la liquidación que se ajusta, con el mismo formato.                                                                                               |
| `cae`                               | string                | tipos de `TIPOS_CON_CAE`    | 14 dígitos. Liquidaciones pecuarias, avícolas, de caña de azúcar y la liquidación única.                                                                 |
| `importeComprobante`                | number                | sí                          | Negativo solo en los tipos 19 y 20 y en los ajustes negativos (liquidaciones "con valor negativo").                                                     |
| `motivoEmisionNotaCredito`          | string ≤ 30           | solo tipo 3                 |                                                                                                                                                          |
| `cuitRetenido`                      | CUIT/CUIL/CDI         | sí                          | Se valida el dígito verificador y el prefijo (20, 23, 24, 27, 30, 33, 34, 50, 51, 55) y se envía como número.                                            |
| `numeroCertificadoOriginal`         | string ≤ 25           | ver abajo                   | Certificado original que se ajusta.                                                                                                                      |
| `fechaRetencionCertificadoOriginal` | `FechaHora`           | ver abajo                   |                                                                                                                                                          |
| `importeCertificadoOriginal`        | number                | ver abajo                   |                                                                                                                                                          |

Los tres datos del certificado original van juntos. Son obligatorios en los tipos de `TIPOS_CON_CERTIFICADO_ORIGINAL`: la nota de crédito (3), las liquidaciones con valor negativo (19 y 20), los ajustes negativos y las notas de crédito y débito de la liquidación única (65 y 66). En la liquidación primaria de granos (45) son opcionales. En los demás tipos no van. Si no corresponde, omitilos: el manual dice "completar con espacios", pero el SDK rechaza los textos con solo espacios.

`FechaHora` es `Date` o string (`YYYY-MM-DD`, `YYYYMMDD`, `YYYY-MM-DDThh:mm[:ss[.SSS]]` en hora de Argentina, o con zona `Z`/`±hh:mm`). Se envía siempre como `AAAA-MM-DDThh:mm:ss.SSS-03:00`.

Reglas de fechas del manual (3.2.2) que el SDK valida antes de llamar, comparando **fechas calendario de Argentina** (la hora no cuenta):

- `fechaRetencion` a partir del 2019-12-01.
- `fechaComprobante` ≤ `fechaRetencion`.
- `fechaComprobante` = `fechaRetencion` en los tipos 3, 19, 20, 28, 30, 32, 36, 38, 45, 46, 48, 50, 54, 58 y 65.

Importes: números finitos, redondeados a 2 decimales mitad al par (`2100` → `2100.00`, `1.005` → `1.00`), con hasta 13 enteros. `NaN` e `Infinity` se rechazan. El manual no dice si los importes llevan signo: el SDK exige ≥ 0 en todos salvo `importeComprobante` de los tipos 19 y 20 y de los ajustes negativos, que por definición tienen valor negativo.

`numeroComprobante` para los tipos 5, 6, 9 y 11 (`X(n)`): el manual dice "caracteres alfanuméricos", así que el SDK acepta letras y dígitos, más los separadores `-`, `/` y `.` (no espacios ni caracteres no ASCII); ARCA valida el resto.

`cuitRetenido`: el manual dice "CUIT/CUIL/CDI existente en ARCA". La CDI tiene el mismo formato de 11 dígitos con dígito verificador; ARCA no publica qué prefijos usa, así que el SDK acepta los mismos que `validateCuit` de common. Si existe o no lo valida ARCA.

Devuelve `{ certificadoNro, codigoSeguridad }` (strings). Con ambos datos se imprime el certificado desde el micrositio SIRE.

### `anularCertificado(params, opts?): Promise<CertificadoResult>`

```typescript
import { ArcaSire, MotivoAnulacion } from '@ramiidv/arca-sire';

declare const sire: ArcaSire;
declare const certificadoNro: string;

const anulacion = await sire.anularCertificado({
  numeroCertificado: certificadoNro,
  motivoAnulacion: MotivoAnulacion.CUIT_ERRONEA_SUJETO_RETENIDO,
  codigoTrazabilidad: 'ANUL-OP-2026-000123', // opcional
});
// anulacion.certificadoNro / codigoSeguridad: el certificado que anula al informado
```

### `consultarCertificado(numeroCertificado, opts?): Promise<CertificadoConsultado | null>`

Busca un certificado del agente por su número de 25 dígitos. Devuelve `null` si ARCA responde "No consta en nuestras bases el Certificado informado"; cualquier otro rechazo lanza `ArcaServiceError`. El número de certificado es único: si la respuesta trajera más de uno, se devuelve el primero.

```typescript
import { ArcaSire } from '@ramiidv/arca-sire';

declare const sire: ArcaSire;

const cert = await sire.consultarCertificado('2005000000000000000012345');
if (cert) console.log(cert.estado, cert.importeRetencion, cert.cuitRetenido);
```

### `consultarCertificados(params, opts?): Promise<CertificadoConsultado[]>`

Certificados que emitió el agente para un comprobante. `periodo` es el período fiscal `AAAAMM` (número o texto). Devuelve `[]` si no hay ninguno.

Antes de consultar, el SDK valida que `tipoComprobante` esté en la tabla TIPO_COMPROBANTE y que `numeroComprobante` tenga el mismo formato que al emitir (por ejemplo `99999-99999999` en una factura). Un número mal escrito daría "no consta" y podrías creer que el certificado no se emitió.

En las liquidaciones de granos (tipos 45, 46 y 63), que se emiten con `coe` y sin `numeroComprobante`, el manual no dice qué número va en esta consulta. Hasta que ARCA lo aclare, usá `consultarCertificado` con el número de certificado o el micrositio SIRE.

```typescript
import { ArcaSire, TipoComprobante } from '@ramiidv/arca-sire';

declare const sire: ArcaSire;

const certs = await sire.consultarCertificados({
  periodo: 202610,
  tipoComprobante: TipoComprobante.FACTURA,
  numeroComprobante: '00003-00008497',
});
```

`CertificadoConsultado` tiene los campos del certificado emitido (los de `EmitirCertificadoParams`) más `numeroCertificado`, `formulario`, `version`, `cuitAgenteRetencion`, `estado` y `fechaConsulta`. Todos son opcionales, porque el manual no dice cuáles vienen siempre. Las fechas quedan como texto, tal como las devuelve ARCA; los importes, como números; los CUIT, como texto.

Las consultas se reintentan ante errores de transporte, como `status()`. Un rechazo de ARCA lanza `ArcaServiceError`; un problema de token o firma, `ArcaAuthError`; un error de sistema de ARCA, `ArcaSoapError`, y una respuesta que no se puede leer, `ArcaResponseError` (una consulta no registra nada, así que nunca es incierta).

### `status(opts?): Promise<SireServerStatus>`

`{ appserver, dbserver, authserver }`, cada uno `"OK"` si funciona, más `headerInfo` con el `HeaderInfo` que SIRE devuelve en el header SOAP: `{ ambiente, fecha, vCore, v2005 }` (ej: `ambiente: "homologacion - 207"`). Sirve para comprobar que estás apuntando al entorno correcto.

### Tablas

Constantes tomadas del anexo del manual:

- `TipoComprobante`: 1 Factura, 2 Recibo, 3 Nota de crédito, 4 Nota de débito, 5 Otro comprobante, 6 Orden de pago, 9 Escritura pública, 11 Factura (16 dígitos), 17/18 Liquidación de servicios públicos clase A/B, 19/20 ídem con valor negativo. Desde el manual v1.0.5, también las liquidaciones pecuarias (27-32, 35-38), de granos (45, 46, 63), de caña de azúcar (47, 48), avícolas (49, 50, 53, 54, 57, 58) y la liquidación única (64-66), cada una con su ajuste negativo.
- `Condicion`: 1 Inscripto, 2 No inscripto, 3 No categorizado.
- `MotivoAnulacion`: 1 CUIT errónea del sujeto retenido, 2 Fecha de la retención errónea, 3 Régimen incorrecto, 4 Otros.
- `CONDICIONES_POR_REGIMEN`: tabla REGIMEN_CONDICION, con las condiciones que admite cada régimen. `REGIMENES_CON_CONDICION` es la lista de sus regímenes.
- `TIPOS_CON_CAE`, `TIPOS_CON_COE`, `TIPOS_CON_CERTIFICADO_ORIGINAL` y `TIPOS_CON_CERTIFICADO_ORIGINAL_OPCIONAL`: qué tipos de comprobante llevan cada dato.
- `SIRE_VERSION` (100), `IMPUESTO_IVA` (216), `SIRE_SERVICE_ID` (`sire-ws`), `SIRE_NAMESPACE`.

El manual no publica la tabla REGIMEN completa: los regímenes válidos los valida ARCA.

### Bajo nivel

`sire.client` (`SireClient`) expone `dummy()`, `emitir(auth, cuitAgente, certificado)`, `anular(auth, cuitAgente, certificadoAnulacion)`, `consultarPorNumero(auth, cuitAgente, numeroCertificado)` y `consultarPorComprobante(auth, cuitAgente, consulta)` con datos ya serializados (`buildCertificadoRequest`, `buildAnulacionRequest`, `buildConsultaPorNumero` y `buildConsultaPorComprobante` los arman y validan). `sire.wsaa` es el `WsaaClient`.

Para crearlo a mano se usa `{ endpoint, transport? }` (`ServiceClientConfig` de `@ramiidv/arca-common`, igual que en los demás SDKs); el namespace lo fija el cliente (`SIRE_NAMESPACE`). Las opciones de transporte van dentro de `transport`:

```typescript
import { ENDPOINTS, SireClient } from '@ramiidv/arca-sire';

const client = new SireClient({
  endpoint: ENDPOINTS.sire.testing,
  transport: { timeout: 30_000, retries: 1 }, // los reintentos solo aplican a dummy() y a las consultas
});
console.log(await client.dummy());
```

## Manejo de errores

| Error                                                | Cuándo                                                                                                                                                                                                                                                                 | ¿Se emitió/anuló? |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| `ArcaValidationError`                                | Datos inválidos detectados localmente (antes de autenticar). `details` tiene un ítem por campo.                                                                                                                                                                        | No                |
| `ArcaAuthError` / `ArcaTicketVigenteError`           | Falla de WSAA, o SIRE rechazó el token/sign (ej: `MISSING_AUTHENTICATION_TOKEN`, `BAD_SERVICE`; `message` agrega el `detail` del Fault si aporta algo). El SDK no borra el ticket cacheado (WSAA rechaza los pedidos repetidos durante un lapso de retención); si está dañado, `clearAuthCache()`.                                           | No                |
| `ArcaSireServiceError` (extiende `ArcaRechazoError`) | ARCA rechazó `emitir`/`anular` con un SOAP Fault de negocio (`soapenv:Client`, aunque no traiga `faultstring`), de schema o de request mal formado. `operacion` es `'emitir'` o `'anular'`, `message`/`errors[0].msg` tienen el texto de ARCA, `faultCode` el código del Fault y `cause` el `ArcaSoapError` original. Un `catch` de `ArcaRechazoError` (o `ArcaServiceError`) también lo cubre. | No                |
| `ArcaResponseError` con `uncertain: true`            | `emitir`/`anular` respondió sin `certificadoNro`/`codigoSeguridad` (o vacíos). En `status()`, una respuesta incompleta lanza `ArcaResponseError` sin `uncertain`.                                                                                                     | **No se sabe**    |
| `ArcaSoapError` con `uncertain: true`                | Timeout, error de red después de enviar, HTTP 5xx sin Fault, respuesta ilegible, o un Fault `soapenv:Server` de sistema (ej: "Error de conexión a la base de datos").                                                                                                  | **No se sabe**    |
| `ArcaSoapError` con `uncertain: false`               | El request no llegó a enviarse (DNS, conexión rechazada, abort antes de enviar).                                                                                                                                                                                       | No                |

Criterio para los SOAP Faults: el manual (sección 4) define `soapenv:Client` como error de negocio y `soapenv:Server` como error de sistema. El servidor también responde `soapenv:Server` para rechazos previos a procesar el request (`XML invalido, no cumple el schema: ...` y `Request mal formado`): esos se informan como rechazo, y los faults de autenticación como `ArcaAuthError`. Cualquier otro `soapenv:Server` en `emitir`/`anular` se deja como `ArcaSoapError` incierto. `status()` (`dummy`) no es una emisión: sus Faults quedan siempre como `ArcaSoapError`. El manual no publica la lista de Faults de autenticación: el SDK trata como tal un `faultstring` del estilo `XXX_TOKEN`/`XXX_SIGN` (ej: `MISSING_AUTHENTICATION_TOKEN`, `CANT_PARSE_TOKEN`, `CANT_VERIFY_SIGN`), más `BAD_SERVICE` (token/sign emitido para otro servicio) y `CANT_VERIFY_DATA` (token y sign que no se corresponden).

```typescript
import {
  ArcaAuthError,
  ArcaResponseError,
  ArcaSire,
  ArcaSireServiceError,
  ArcaSoapError,
  ArcaValidationError,
} from '@ramiidv/arca-sire';
import type { EmitirCertificadoParams } from '@ramiidv/arca-sire';

declare const sire: ArcaSire;
declare const datos: EmitirCertificadoParams;

try {
  await sire.emitirCertificado(datos);
} catch (err) {
  if (err instanceof ArcaValidationError) {
    console.error(err.details); // [{ field, message, value }]
  } else if (err instanceof ArcaSireServiceError) {
    console.error(`ARCA rechazó ${err.operacion}:`, err.message); // seguro: no se emitió
  } else if (err instanceof ArcaAuthError) {
    console.error('Autenticación:', err.message); // no se emitió
  } else if ((err instanceof ArcaSoapError || err instanceof ArcaResponseError) && err.uncertain) {
    // Ver "Resultado incierto"
  }
}
```

### Resultado incierto (emitir/anular)

`emitir` y `anular` no son idempotentes, así que el SDK **nunca los reintenta**. Si el error tiene `uncertain: true`, el certificado pudo haberse emitido (o anulado) aunque no recibiste la respuesta.

El manual define `codigoTrazabilidad` solo como "texto libre": **no documenta que ARCA deduplique por ese campo**, así que reenviar el mismo request puede generar un certificado duplicado. Para recuperar el resultado:

1. Mandá siempre un `codigoTrazabilidad` propio (ej: el ID de la orden de pago) y guardalo junto con la operación como "pendiente" antes de llamar.
2. Ante un error incierto, no reenvíes automáticamente.
   - **Emisión:** buscá con `consultarCertificados({ periodo, tipoComprobante, numeroComprobante })` los certificados de ese comprobante y compará retenido, régimen, fecha y `codigoTrazabilidad`.
   - **Anulación:** ya tenés el número del certificado. Consultalo con `consultarCertificado(numero)` y revisá su `estado` para ver si quedó anulado.

   También se puede verificar en el micrositio SIRE con clave fiscal.
3. Si existe, registrá su número; si no, recién entonces volvé a emitir. Si quedó un duplicado, anulalo con `anularCertificado`.

```typescript
import { ArcaSire } from '@ramiidv/arca-sire';
import type { EmitirCertificadoParams } from '@ramiidv/arca-sire';

declare const sire: ArcaSire;
declare const datos: EmitirCertificadoParams & { numeroComprobante: string };

const certs = await sire.consultarCertificados({
  periodo: 202610, // período fiscal de la retención
  tipoComprobante: datos.tipoComprobante,
  numeroComprobante: datos.numeroComprobante,
});
const yaEmitido = certs.find((c) => c.codigoTrazabilidad === datos.codigoTrazabilidad);
```

## Regímenes obligatorios desde el 01/04/2027 (RG 5921/2026)

La RG 5921/2026 (BO 03/11/2026) obliga a informar por SIRE, desde el **01/04/2027**, 18 regímenes de retención y 3 de percepción de IVA que hasta ahora iban por SICORE. Entre ellos están las retenciones de las RG 2854 (operaciones que generan crédito fiscal), 4310 (SISA, granos), 3873 (hacienda bovina), 4199 (porcina), 2393 (caña de azúcar) y 5762 (facturas clase "A" con leyenda de retención), y las percepciones de las RG 2459, 3873 y 4199. Desde el 01/12/2026 un agente puede pasarse antes; la opción alcanza a todos sus regímenes y no tiene vuelta atrás.

Lo que cambia para quien usa este SDK:

- Los certificados de esos regímenes de retención se emiten con `emitirCertificado`. Los tipos de comprobante de las liquidaciones de granos, pecuarias, avícolas y de caña de azúcar ya están en `TipoComprobante`.
- Los códigos de régimen los valida ARCA. La condición de cada régimen está en `CONDICIONES_POR_REGIMEN`.
- Este web service (formulario C2005) es de **certificados de retención**. El manual no describe cómo se informan las percepciones; para eso consultá el micrositio SIRE.

## Eventos

```typescript
import { ArcaSire } from '@ramiidv/arca-sire';

const sire = new ArcaSire({
  cert: '...',
  key: '...',
  cuit: '20123456786',
  onEvent: (e) => console.log(e.type, 'method' in e ? e.method : e.service),
});
```

`onEvent` recibe `auth:login`, `auth:cache-hit`, `auth:clock-skew`, `auth:storage-error`, `request:start`, `request:end`, `request:retry` y `request:error` (ver `ArcaEvent` en `@ramiidv/arca-common`). También se puede suscribir con `sire.on(tipo, handler)`.

## Entornos

| Entorno      | SIRE C2005 (`ENDPOINTS.sire`)                                        |
| ------------ | -------------------------------------------------------------------- |
| Homologación | `https://ws-aplicativos-reca.homo.afip.gob.ar/sire/ws/v1/c2005/2005` |
| Producción   | `https://ws-aplicativos-reca.afip.gob.ar/sire/ws/v1/c2005/2005`      |

El manual v1.0.5 publica los mismos hosts `afip.gob.ar`. Los equivalentes `ws-aplicativos-reca.homo.arca.gob.ar` y `ws-aplicativos-reca.arca.gob.ar` sirven el mismo WSDL (cada uno con su propio `soap:address`). El host `ws-aplicativos-reca.arca.gob.ar` presenta un certificado TLS emitido para `*.afip.gob.ar`, así que una conexión que valida el certificado falla.

`ENDPOINTS` tiene solo `{ sire: { testing, production } }` (como el `ENDPOINTS` de los demás SDKs); las URLs de WSAA están en `WSAA_ENDPOINTS` de `@ramiidv/arca-common`. Se elige con `production` y se puede sobrescribir con `endpoints.sire` (y WSAA con `endpoints.wsaa`) (ej: `endpoints: { sire: 'https://ws-aplicativos-reca.homo.arca.gob.ar/sire/ws/v1/c2005/2005' }`). `status().headerInfo.ambiente` indica en qué ambiente respondió el servicio (ej: `"homologacion - 207"`).

## Ejemplos

En [`examples/`](https://github.com/ramiidv/arca-sdks/tree/main/packages/sire/examples): emitir un certificado, anularlo, consultarlo y manejo de errores.

## Licencia

MIT
