# Qué tiene que llevar el comprobante impreso

Esta guía lista los datos y las leyendas que tiene que mostrar el ticket o el PDF de un comprobante electrónico en Argentina: primero los requisitos nacionales de ARCA y después los de cada una de las 24 jurisdicciones. Sirve para quien usa `@ramiidv/arca-facturacion` o `@ramiidv/arca-mtxca`, y para asistentes de IA que programan con estos SDKs. El SDK no imprime: autoriza el comprobante en ARCA y devuelve los datos. El ticket o el PDF lo arma tu sistema.

Relevamiento: diciembre de 2026. Las normas cambian: revisá la fuente antes de salir a producción.

Cuando un dato viene de un texto oficial (boletín oficial, digesto o sitio del organismo), va con su norma y el link. Cuando solo hay fuentes secundarias, va con la norma y la frase "Confirmá la redacción vigente con el organismo."

## Requisitos nacionales (ARCA)

### Datos del comprobante (RG 1415, Anexo II)

La RG 4291/2018 (art. 14) pide que el comprobante electrónico tenga el CAE, el código de tipo de comprobante y "todos los demás datos previstos en el Apartado A del Anexo II de la Resolución General N° 1.415". Para las clases A, B, C y E eso incluye:

- Emisor: nombre o razón social (y nombre de fantasía si lo hay), domicilio comercial, CUIT, número de inscripción en Ingresos Brutos o la condición de "no contribuyente", condición frente al IVA (por ejemplo "IVA RESPONSABLE INSCRIPTO" o "RESPONSABLE MONOTRIBUTO") y fecha de inicio de actividades precedida de "INICIO DE ACTIVIDADES".
- Comprobante: letra (A, B, C o E) en el centro de la parte superior con "Código N° ..." debajo, punto de venta, número, fecha de emisión y número de remito si lo hay.
- Receptor: según su condición (ver más abajo la del consumidor final y la condición frente al IVA).
- Operación: condición de venta (contado, cuenta corriente, etc.) y detalle con cantidad, descripción, precio unitario e importe.
- IVA: la clase A lo discrimina (alícuota e importe) junto con los otros tributos y las percepciones. La clase C nunca discrimina IVA. La clase B muestra el IVA contenido (ver transparencia fiscal).

La RG 4291 (art. 15) da por cumplidos los requisitos de tamaño y ubicación del art. 19 de la RG 1415 para los comprobantes electrónicos. Si hacés una representación gráfica, tenés que seguir los modelos de cada tipo de comprobante, con el CAE o CAEA al pie en lugar del logo "CF". Se admiten los formatos Tique y Tique-Factura de la RG 3561 (rollo de papel).

Fuentes: [RG 4291](https://www.argentina.gob.ar/normativa/nacional/resoluci%C3%B3n-4291-2018-313088/texto), [Anexo II de la RG 1415](https://biblioteca.afip.gob.ar/pdfp/rg_afip_1415_2002_a2_v2.htm). Esa copia del Anexo II no tiene todas las modificaciones: confirmá el texto ordenado vigente en la biblioteca de ARCA.

### CAE y vencimiento (RG 4291)

El CAE va al pie del comprobante (RG 4291, art. 15). En contingencia, el CAEA ocupa su lugar: desde la RG 5782 el CAEA es solo para contingencias, por quincena y en puntos de venta propios ([ARCA, contingencias](https://www.afip.gob.ar/fe/emision-autorizacion/contingencias.asp)).

La RG 4291 nombra el CAE pero no dice en forma literal que haya que imprimir su vencimiento. El PDF de Comprobantes en línea lo muestra como "Fecha de Vto. de CAE" y WSFEv1 lo devuelve con cada autorización. Imprimilo.

### Código QR (RG 4892/2020)

El QR es obligatorio en todos los comprobantes electrónicos desde la RG 4892 (BO 24/12/2020). No puede tapar los datos obligatorios. ARCA no fija tamaño ni posición: el pie del PDF aparece en la especificación como ejemplo, no como regla.

El QR codifica `https://www.arca.gob.ar/fe/qr/?p=` seguido de un JSON en Base64 con los datos del comprobante. El campo `tipoCodAut` es "E" para CAE y "A" para CAEA.

El SDK arma la URL. Tu sistema dibuja el QR a partir de ella:

- En facturacion: `generarUrlQR` o `urlQRDesdeFactura` (a partir del resultado de la emisión).
- En mtxca: `urlQR`.

Fuentes: [RG 4892 en el Boletín Oficial](https://www.boletinoficial.gob.ar/detalleAviso/primera/239173/20201224), [especificación del QR](https://www.afip.gob.ar/fe/qr/documentos/QRespecificaciones.pdf).

### Régimen de Transparencia Fiscal al Consumidor (Ley 27.743)

La RG 5614/2024 (BO 13/12/2024) reemplazó el inciso g) del Apartado B del Anexo II de la RG 1415. En el espacio inferior izquierdo del comprobante va:

- el título "Régimen de Transparencia Fiscal al Consumidor (Ley 27.743)";
- debajo, "IVA Contenido" con su importe;
- debajo, "Otros Impuestos Nacionales Indirectos" con su importe.

El art. 5 obliga a incluirlo en las representaciones gráficas de comprobantes electrónicos. Si seguís los modelos de la RG 3561, va bajo "Otras leyendas". La omisión del título aparece permitida en forma expresa solo para impresoras fiscales sin firmware actualizado (art. 4). No hay requisito nacional de tamaño de letra.

A quién aplica: a operaciones con consumidores finales, exentos o no alcanzados. El art. 98 de la Ley 27.743 suma a los monotributistas como compradores. En la práctica es la clase B. En la clase A no aplica porque el IVA ya va discriminado. En la clase C el emisor no discrimina IVA (RG 1415) y no hay una aclaración oficial expresa sobre transparencia fiscal en esa clase.

Vigencia (art. 6): obligatorio desde el 01/01/2025 para empresas grandes y desde el 01/04/2025 para el resto.

La norma nacional no pide mostrar Ingresos Brutos ni tasas municipales. Eso lo agregan las provincias que adhirieron (ver la tabla).

El SDK calcula los importes. WSFEv1 y WSMTXCA no los reciben: son solo para el impreso.

- En facturacion vienen en `importes.transparenciaFiscal` del resultado (no vienen en la clase C). También está la función `transparenciaFiscal()`, que sirve con un comprobante armado o consultado.
- En mtxca, con la función `transparenciaFiscal(comprobante)`.
- "IVA Contenido" es la suma del IVA del comprobante. "Otros Impuestos Nacionales Indirectos" suma por defecto los tributos 1 (impuestos nacionales) y 4 (impuestos internos). Lo cambiás con `tributosTransparenciaFiscal` en el constructor de facturacion o con la opción `tributos` de la función.

Fuentes: [RG 5614](https://www.argentina.gob.ar/normativa/nacional/resoluci%C3%B3n-5614-2024-407183/texto), [RG 5614 en el Boletín Oficial](https://www.boletinoficial.gob.ar/detalleAviso/primera/318151/20241213).

### Condición frente al IVA del receptor (RG 5616/2024)

La RG 5616 (BO 18/12/2024) exige informar la condición frente al IVA del receptor en cada comprobante. Desde la versión 4.8 del manual de WSFEv1 (01/12/2026) el campo `CondicionIVAReceptorId` es obligatorio y ARCA rechaza el comprobante si falta. En el impreso, el Anexo II pide la leyenda de la condición del receptor (por ejemplo "IVA RESPONSABLE INSCRIPTO", "IVA EXENTO" o la de monotributo).

En operaciones en moneda extranjera la RG 5616 pide además indicar si se cancela en la misma moneda y, en ese caso, la cotización vendedor del BNA del día hábil anterior.

Fuentes: [RG 5616 en el Boletín Oficial](https://www.boletinoficial.gob.ar/detalleAviso/primera/318374/20241218), [manual de WSFEv1](https://www.afip.gob.ar/fe/ayuda/documentos/wsfev1-RG-4291.pdf).

### Clase A con leyenda (RG 5762/2025)

La RG 5762 (BO 25/09/2025) eliminó la clase M desde el 01/12/2025. Quedan dos variantes de la clase A, cada una con su leyenda "junto a la letra 'A'", en la cabecera o parte superior del impreso:

- "OPERACIÓN SUJETA A RETENCIÓN" (art. 10). Son los tipos 51 a 54 de WSFEv1. Nunca imprimas "M".
- "PAGO EN CBU INFORMADA" (art. 21). No tiene código propio: usa los tipos A comunes, así que tu sistema tiene que saber por configuración que el emisor está en esa modalidad.

Fuente: [RG 5762 en el Boletín Oficial](https://www.boletinoficial.gob.ar/detalleAviso/primera/331947/20250925).

Clase A emitida a un monotributista: la RG 5003/2021 (art. 20) pide una leyenda del tipo "El crédito fiscal discriminado en el presente comprobante, sólo podrá ser computado a efectos del Régimen de Sostenimiento e Inclusión Fiscal para Pequeños Contribuyentes de la Ley Nº 27.618". Confirmá la redacción vigente con el organismo ([RG 5003 en el Boletín Oficial](https://www.boletinoficial.gob.ar/detalleAviso/primera/245186/20210602)).

### Consumidor final (RG 5700/2025 y RG 5866/2026)

- El comprobante lleva la leyenda "A CONSUMIDOR FINAL".
- Desde $10.000.000 hay que identificar al consumidor final con nombre, domicilio y CUIT, CUIL, CDI o DNI. El monto es único para todos los medios de pago (RG 5700, BO 27/05/2025, vigente desde el 29/05/2025).
- Si el cliente pide el comprobante para deducir en Ganancias, hay que consignar su CUIT. Lo incorporó la RG 5824/2026, que la RG 5866/2026 (BO 29/06/2026, vigente desde el 01/07/2026) derogó e integró a su texto.
- Debajo del tope, ARCA admite completar nombre y domicilio con "NR" o con ceros cuando el sistema los exige. Confirmá la redacción vigente con el organismo.

El SDK rechaza localmente, con `ArcaValidationError`, un comprobante con `docTipo` 99 (consumidor final sin identificar) cuyo total en pesos sea igual o mayor al tope. El tope se configura con `montoIdentificacionConsumidorFinal`; `Infinity` desactiva el control.

Fuentes: [RG 5700 en el Boletín Oficial](https://www.boletinoficial.gob.ar/detalleAviso/primera/326006/20250527), [RG 5824](https://www.argentina.gob.ar/normativa/nacional/norma-423160/texto), [RG 5866 en el Boletín Oficial](https://www.boletinoficial.gob.ar/detalleAviso/primera/343656/20260629).

### Factura de Crédito Electrónica MiPyME (RG 4919/2021)

La FCE tiene que informar siempre la fecha de vencimiento del pago, que no se puede modificar, y la CBU que el emisor registró en ARCA. El emisor elige además entre transferir al Agente de Depósito Colectivo o usar el Sistema de Circulación Abierta. ARCA no publica una lista propia de datos para el impreso de la FCE: mostrar estos datos es lo prudente. Confirmá la redacción vigente con el organismo.

El monto mínimo de la FCE es $5.549.862 desde el 14/04/2026.

Fuentes: [RG 4919](https://www.argentina.gob.ar/normativa/nacional/norma-346550/texto), [preguntas frecuentes del emisor de FCE](https://servicioscf.afip.gob.ar/facturadecreditoelectronica/preguntasFrecuentes/emisor-factura.asp), [comprobantes FCE](https://servicioscf.afip.gob.ar/facturadecreditoelectronica/conceptos/comprobantes.asp), [portal FCE](https://servicioscf.afip.gob.ar/facturadecreditoelectronica/default.asp).

## Tabla resumen por jurisdicción

Tres tipos de requisito provincial:

- **Defensa del consumidor**: leyes que piden imprimir un teléfono, un canal de reclamos o una leyenda en los comprobantes a consumidores finales. Las controla la autoridad de defensa del consumidor de cada provincia.
- **Leyenda de Ingresos Brutos**: regímenes de transparencia fiscal de las provincias que adhirieron al Título VII de la Ley 27.743. WSFEv1 no tiene un campo para esto: va solo en el impreso.
- **Percepciones de IIBB**: solo si el emisor es agente de percepción. En WSFEv1 la percepción va como tributo 7 (`TributoTipo.PERCEP_IIBB`) con base imponible, alícuota e importe. En mtxca va en `otrosTributos`.

"A confirmar" marca datos que solo tienen fuente secundaria.

| Jurisdicción | Defensa del consumidor | Leyenda de Ingresos Brutos | Percepciones / otros |
|---|---|---|---|
| Buenos Aires | Sí, Línea 148, desde 21/11/2026 | No encontrada | Datos del art. 238 DN B 1/2004 |
| Catamarca | No encontrada | No encontrada | No encontradas |
| Chaco | Sí, 0800-444-3346 (a confirmar) | No encontrada | Leyenda por falta de alta (a confirmar) |
| Chubut | No encontrada | Solo grandes supermercados (a confirmar) | No encontradas |
| Ciudad Autónoma de Buenos Aires | Sí, 147 y leyenda de cambios | Sí, alícuota, desde 01/01/2027 | No encontradas |
| Córdoba | No encontrada | No vigente | No encontradas |
| Corrientes | No encontrada | No encontrada | No encontradas |
| Entre Ríos | No encontrada | Sí, alícuota e importe, desde 01/01/2027 | No encontradas |
| Formosa | No encontrada | No encontrada | No encontradas |
| Jujuy | Sí, 0800 777 2843 (a confirmar) | No encontrada | No encontradas |
| La Pampa | Sí, 0800-333-7148 y leyenda de cambios | No encontrada | No encontradas |
| La Rioja | No encontrada | No encontrada | No encontradas |
| Mendoza | Sí, WhatsApp y web, vigente | Sí, alícuota en clase B, desde 01/01/2027 | No encontradas |
| Misiones | No encontrada | No encontrada | No encontradas |
| Neuquén | Leyenda de cambios (a confirmar) | No encontrada | No encontradas |
| Río Negro | Sí, sitio web, desde 13/10/2018 | No encontrada | No encontradas |
| Salta | Informar cambios citando la Ley 8.374 | No encontrada | No encontradas |
| San Juan | Sí, teléfonos (a confirmar) | No encontrada | No encontradas |
| San Luis | No encontrada | No encontrada | No encontradas |
| Santa Cruz | No encontrada | No encontrada | No encontradas |
| Santa Fe | No encontrada | Adhirió, sin reglamentar | No encontradas |
| Santiago del Estero | No encontrada | No encontrada | No encontradas |
| Tierra del Fuego | No encontrada | No encontrada | No encontradas |
| Tucumán | Sí, teléfono de Comercio Interior (a confirmar) | No encontrada | No encontradas |

Puede haber además ordenanzas municipales que pidan leyendas propias. No están relevadas en esta guía.

## Requisitos por jurisdicción

### Buenos Aires

**Defensa del consumidor.** La Ley 13.987 (BO 07/05/2009) pide que en las facturas y tickets a consumidores finales emitidos en la provincia conste "en forma legible y destacada" el teléfono gratuito de orientación al consumidor, con el texto "Orientación al Consumidor Provincia de Buenos Aires" seguido del número. La Res. 386-MPCEITGP-2026 del Ministerio de Producción, Ciencia e Innovación Tecnológica (16/10/2026, BO n.º 30347 del 22/10/2026) fija que ese número es la **Línea 148**. Es obligatoria a los 30 días corridos de la publicación: desde el **21/11/2026**. La leyenda queda:

> "Orientación al Consumidor Provincia de Buenos Aires 148"

El 0800-222-9042 anterior no está operativo y ya no cumple. Sanciones: Ley 13.133.

Fuentes: [Ley 13.987](https://normas.gba.gob.ar/ar-b/ley/2009/13987/2878), [Boletín Oficial de la Provincia de Buenos Aires](https://www.boletinoficial.gba.gob.ar) (edición del 22/10/2026), [anuncio del gobierno provincial](https://www.gba.gob.ar/produccion/noticias/la_provincia_lanza_la_l%C3%ADnea_148_para_orientar_las_y_los_consumidores).

**Leyenda de Ingresos Brutos.** No encontramos una adhesión al Título VII de la Ley 27.743 ni un régimen propio. La Ley Impositiva 2026 (Ley 15.558) no tiene disposiciones de transparencia en tickets.

**Percepciones de IIBB.** ARBA no fija un diseño de ticket ni una leyenda literal. Si el emisor es agente de percepción, el art. 238 de la Disposición Normativa "B" 1/2004 pide que la factura muestre:

- el número de inscripción del agente;
- la fecha y el monto de la operación;
- la identificación del cliente con su número de inscripción en Ingresos Brutos y, cuando no coincida, su CUIT;
- el importe percibido, por separado.

La factura entregada así vale como constancia de la percepción. Otras reglas del mismo texto:

- Art. 341: las operaciones con consumidores finales están excluidas de la percepción.
- Art. 338 bis: no actúa como agente del régimen general quien factura todo a consumidores finales.
- Art. 343: se percibe si la base es igual o mayor a $3.500 (texto según RN 18/2023).
- Art. 340: si el comprador declara que el bien es de uso, no se percibe y el vendedor tiene que consignarlo en la factura.
- RN 7/2026: para el régimen general, es agente quien tuvo ingresos del año anterior superiores a $7.800.000.000.

Fuentes: [DN B 1/2004, texto vigente publicado por ARBA](https://web.arba.gov.ar/sites/default/files/2024-01/DN%20B%201-2004%20vigente.pdf), [relaciones normativas en normas.gba.gob.ar](https://normas.gba.gob.ar/ar-b/disposicion/2004/1/204103), [RN 7/2026](https://www.arba.gov.ar/Intranet/Legislacion/Normas/Resoluciones/2026/Res007-26.pdf). ARBA aclara que solo vale el texto publicado en el Boletín Oficial.

### Catamarca

No encontramos leyendas obligatorias propias al relevamiento. Hubo una iniciativa política para mostrar impuestos en los tickets (07/2026), sin norma sancionada.

### Chaco

**Defensa del consumidor.** La Ley 6.558 pide imprimir en forma "legible y destacada" el teléfono gratuito de la Dirección de Comercio Interior, con el texto "Dirección de Comercio Interior — Teléfono 0800-444-3346". Permite un sello hasta que se impriman talonarios nuevos. El 0800-444-3346 figura como teléfono de defensa del consumidor de Chaco en [argentina.gob.ar](https://www.argentina.gob.ar/node/134626). Confirmá la redacción vigente con el organismo.

**Leyenda de Ingresos Brutos.** No encontrada.

**Percepciones de IIBB.** La RG ATP 22/2025 fija una percepción del 1% en ventas a inscriptos de otra jurisdicción o de Convenio Multilateral sin alta en Chaco, hechas en un local de la provincia. El art. 5 pide discriminarla por separado en la factura con la leyenda "Percepción por falta de alta en Chaco". No aplica a tickets a consumidores finales. Rige cuando el SIRCIP esté operativo y lo refrende una resolución general de la ATP (art. 13). Confirmá la redacción vigente con el organismo.

### Chubut

**Defensa del consumidor.** No encontrada.

**Leyenda de Ingresos Brutos.** Chubut adhirió a la transparencia fiscal por la Ley XXIV N° 112. La Res. ARECH 468/2026 (13/05/2026) alcanza solo a supermercados, hipermercados y minimercados de alimentos en Convenio Multilateral con base imponible chubutense 2025 de al menos $4.000.000.000. La leyenda sería "Valor aproximado del ISIB Chubut $…", calculada al 3,5% sobre el precio neto, con fines solo informativos. El plazo original era el 31/08/2026 y la Res. 962/2026 lo habría suspendido hasta el 31/12/2026. Confirmá la redacción vigente con el organismo.

**Percepciones de IIBB.** No encontramos reglas de impresión propias.

### Ciudad Autónoma de Buenos Aires

**Defensa del consumidor.** La Ley 2.696, art. 2 (texto consolidado por la Ley 6.764), pide que en las facturas y tickets a consumidores finales emitidos en la Ciudad conste "en forma legible y destacada" el número gratuito **147** junto a la leyenda:

> "Teléfono Gratuito CABA, Área de Defensa y Protección al Consumidor"

Rige desde la Ley 3.896 (BO 31/10/2011), con 180 días de adecuación. No fija tamaño ni posición. Fuente: [Ley 2.696 en Juristeca](https://juristeca.jusbaires.gob.ar/compilacion-normativa-juristeca/ley-2696/).

**Leyenda de cambios.** La Ley 3.281, art. 8 (agregado por la Ley 4.323 de 2012), pide incorporar en los comprobantes de compra:

> "Los cambios se efectúan en los mismos días y horarios en los que el comercio atienda al público para ventas. Al momento de efectuarse el cambio o la devolución de productos no perecederos, en caso de existir un saldo a favor del consumidor, el establecimiento está obligado a entregar un comprobante que refleje dicho saldo o su equivalente en dinero en efectivo, a elección del comercio."

Se puede imprimir o agregar con un sello. El texto dice "comprobantes de compra" y no excluye rubros. Fuente: [Ley 3.281 en Juristeca](https://juristeca.jusbaires.gob.ar/compilacion-normativa-juristeca/ley-3281/).

**Leyenda de Ingresos Brutos.** Res. 169/AGIP/26 (BOCBA n.º 7357 del 30/04/2026), modificada por las Res. 284/AGIP/26 y 312/AGIP/26:

- Alcance: contribuyentes de Ingresos Brutos, salvo el Régimen Simplificado. Solo facturas o documentos equivalentes a consumidores finales.
- Se informa la alícuota, no el importe. Si hay varias alícuotas, se consigna la menor.
- Leyenda general: "ALÍCUOTA ISIB CABA XX,XX%".
- Convenio Multilateral: se agrega "APLICABLE SOBRE INGRESOS BRUTOS ATRIBUIDOS A CABA".
- Operaciones con beneficios de promoción económica: se agrega "OPERACIÓN ALCANZADA POR REGÍMENES DE PROMOCIÓN ECONÓMICA CABA".
- Operaciones exentas: "OPERACIÓN EXENTA ISIB CABA".
- Vigencia: la Res. 339/AGIP/26 prorrogó hasta el **01/01/2027** el plazo para adecuar los sistemas. Sus considerandos mencionan que las jurisdicciones buscan armonizar el alcance y la modalidad, así que el formato podría cambiar.

Fuentes: [Res. 169/AGIP/26](https://documentosboletinoficial.buenosaires.gob.ar/publico/ck_PE-RES-MHFGC-AGIP-169-26-7357.pdf), [Res. 284/AGIP/26](https://documentosboletinoficial.buenosaires.gob.ar/publico/ck_PE-RES-MHFGC-AGIP-284-26-7417.pdf), [Res. 312/AGIP/26](https://documentosboletinoficial.buenosaires.gob.ar/publico/ck_PE-RES-MHFGC-AGIP-312-26-7431.pdf), [Res. 339/AGIP/26](https://boletinoficial.buenosaires.gob.ar/normativaba/norma/875535).

**Percepciones de IIBB.** No encontramos reglas de impresión propias.

### Córdoba

No encontramos leyendas obligatorias propias al relevamiento. La Res. SIP 16/2025 encargó a Rentas dictar normas para informar Ingresos Brutos en la factura a consumidor final, pero no hay una norma vigente.

### Corrientes

No encontramos leyendas obligatorias propias al relevamiento.

### Entre Ríos

**Defensa del consumidor.** No encontrada.

**Leyenda de Ingresos Brutos.** La Ley 11.232 adhiere a la transparencia fiscal y el Decreto 1121/2026 encarga el régimen a ATER. La Res. ATER 128/26 (BO de Entre Ríos n.º 28.327 del 05/05/2026) dispone:

- Alcance: inscriptos en Ingresos Brutos (Régimen Directo o Convenio Multilateral) o en el Impuesto al Ejercicio de las Profesiones Liberales. El Régimen Simplificado queda excluido.
- Datos: la alícuota de la operación según la Ley Impositiva y el monto total del impuesto estimado del comprobante. Se pueden usar alícuotas e importes estimados o aproximados (art. 6).
- Ubicación (art. 3): después de la descripción de la operación y del IVA, en el espacio inferior izquierdo, debajo de "IVA Contenido" (y de "Otros Impuestos Nacionales Indirectos", si los hay), en forma vertical u horizontal.
- Rótulo del dato: "Impuestos Provinciales o Ingresos Brutos o Profesiones Liberales". Se permiten abreviaturas por espacio, sin afectar la comprensión.
- El art. 1 habla de "los comprobantes emitidos", sin limitarlo a consumidores finales.
- No hay regla para comprobantes con varias alícuotas.
- Vigencia: la Res. ATER 347/26 (BO n.º 28.423 del 23/09/2026) prorrogó hasta el **01/01/2027** el plazo para adecuar los sistemas.

Fuentes: [BO de Entre Ríos del 05/05/2026](https://www.entrerios.gov.ar/boletin/calendario/Boletin/2026/Mayo/05-05-26.pdf), [BO del 30/06/2026 (Res. 203/26)](https://www.entrerios.gov.ar/boletin/calendario/Boletin/2026/Junio/30-06-26.pdf), [BO del 23/09/2026](https://www.entrerios.gov.ar/boletin/calendario/Boletin/2026/Septiembre/23-09-26.pdf).

**Percepciones de IIBB.** No encontramos reglas de impresión propias.

### Formosa

No encontramos leyendas obligatorias propias al relevamiento.

### Jujuy

**Defensa del consumidor.** La Ley 5.945 (BO 02/09/2016, vigente a los 180 días) pide imprimir en forma legible y destacada:

> "Defensa del Consumidor Jujuy: 0800 777 2843"

o el número que lo reemplace. La impresión tiene que ser de un color que contraste con el fondo y de un tamaño no menor a 2,5 mm. Si el comprobante no la trae impresa, se admite un sello en el anverso. Confirmá la redacción vigente con el organismo.

**Leyenda de Ingresos Brutos y percepciones.** No encontradas.

### La Pampa

**Defensa del consumidor.** La Ley 2.450 (BO 21/11/2008, vigente desde el 01/01/2009) pide el número gratuito de la Oficina de Defensa del Consumidor, legible y destacado, con el texto:

> "Defensa del Consumidor La Pampa 0800-333-7148"

o el que lo reemplace. Se puede usar un sello. Fuente: [Ley 2.450 en el digesto del Tribunal de Cuentas](https://digesto.tcuentaslp.gob.ar/digesto%20tribunal/Leyes/Ley%202450.html).

**Leyenda de cambios.** La Ley 2.811 (BO 19/12/2014), art. 9, pide la inscripción "EL CONSUMIDOR TIENE DERECHO A REALIZAR CAMBIOS DE PRODUCTOS O RECLAMOS SIN RESTRICCIONES DE DÍAS U HORARIOS ESPECIALES", con referencia al número de la ley, "impreso en las facturas o en los comprobantes de la transacción". También va en cajas, vidriera y sitio web. Fuente: [Ley 2.811](https://asesorialetradadegobierno.lapampa.gob.ar/images/stories/Archivos/AsesoriaLetrada/Leyes/2014/Ley_No_2811_230115.pdf).

**Leyenda de Ingresos Brutos y percepciones.** No encontradas.

### La Rioja

No encontramos leyendas obligatorias propias al relevamiento.

### Mendoza

**Defensa del consumidor.** La Ley 9.677 (BO n.º 32487 del 02/12/2025) modificó la Ley 7.538: las facturas y tickets a consumidor final emitidos en Mendoza tienen que llevar impreso, en forma legible y destacada, el teléfono gratuito o el canal digital de denuncias de la Dirección de Defensa del Consumidor, con el texto que esa Dirección indique. La Res. DDC 13/2026 (BO n.º 32524 del 27/01/2026) fija la leyenda:

> "Dirección de Defensa del Consumidor: 2617542335 (WhatsApp) - Página web https://informacionoficial.mendoza.gob.ar/gobiernoinfraestructura/defensaconsumidor"

- Tiene que estar en el mismo sentido de lectura que el resto del comprobante.
- La falta de legibilidad se multa igual que la falta de leyenda.
- Rige desde el día siguiente a la publicación. El plazo de 180 días corridos para adecuar los sistemas venció alrededor del 26/07/2026: al relevamiento ya es exigible.
- Derogó la Res. DDC 27/2014, que tenía el 0800-222-6678. Los comprobantes con ese número ya no cumplen.

Fuentes: [BO de Mendoza del 27/01/2026 (Res. DDC 13/2026)](https://boe.mendoza.gov.ar/default/public/publico/verpdf/32524), [BO de Mendoza del 02/12/2025 (Ley 9.677)](https://boe.mendoza.gov.ar/default/public/publico/verpdf/32487).

**Leyenda de Ingresos Brutos.** La Ley 9655 (BO n.º 32437 del 18/09/2025) adhiere a la transparencia fiscal. La RG ATM 27/2026 (BO n.º 32613 del 11/06/2026) dispone:

- Alcance: contribuyentes locales del régimen general y de Convenio Multilateral, en comprobantes clase "B" (facturas, tickets y similares) a consumidores finales. Quedan excluidos los del Régimen Simplificado.
- Se informa la alícuota. Si hay varias actividades, se consigna la menor.
- Leyenda general: "Alícuota IBMza XX,XX% - Ley N° 9655" (el separador es un guion simple).
- Operaciones con beneficio fiscal: se agrega "Tasa Cero - Ley N° 9655".
- Operaciones exentas: "Operación exenta IBMza - Ley N° 9655".
- No hay una leyenda distinta para Convenio Multilateral.
- Vigencia: la RG ATM 39/2026 (BO n.º 32667 del 01/09/2026) la postergó al **01/01/2027**.

Fuentes: [RG ATM 27/2026](https://boe.mendoza.gov.ar/publico/pdf_pedido/6ec5352b5caa9f8e95a3280325844549dce65fb767), [BO de Mendoza del 01/09/2026 (RG ATM 39/2026)](https://boe.mendoza.gov.ar/default/public/publico/verpdf/32667).

**Percepciones de IIBB.** No encontramos reglas de impresión propias.

### Misiones

No encontramos leyendas obligatorias propias al relevamiento. Según la RG 04/2026, no se percibe Ingresos Brutos en operaciones con consumidores finales ni por importes menores a $14.000. Confirmá la redacción vigente con el organismo.

### Neuquén

**Defensa del consumidor.** No encontramos una norma que pida un teléfono en el ticket. La Ley 3.154 (cambios de productos no consumibles), reglamentada por el Decreto 2681/2019 y modificada por la Ley 3.501, pide imprimir en facturas o tickets "El consumidor no está sujeto a restricciones de días y horarios para cambiar un producto" y el número de la ley. Confirmá la redacción vigente con el organismo.

**Leyenda de Ingresos Brutos.** No encontrada.

**Percepciones de IIBB.** No encontramos reglas de impresión propias. La Res. 96/DPR/2019 excluye de la categoría de agente por monto de ingresos a quienes operan solo con consumidores finales, aunque la DPR puede designarlos en forma expresa ([Res. 96/DPR/2019](https://dprneuquen.gob.ar/resolucion-96-2019-agentes-de-percepcion-isib)).

### Río Negro

**Defensa del consumidor.** La Ley 5.306 (BO n.º 5704 del 13/09/2018, vigente desde el 13/10/2018) pide que en las facturas y tickets a consumidores finales emitidos en la provincia conste en forma legible y destacada:

> "Oficina Provincial de Defensa del Consumidor Sitio Web: www.defensadelconsumidor.rionegro.gov.ar"

No lleva teléfono. Fuente: [Ley 5.306 en la Legislatura de Río Negro](https://web.legisrn.gov.ar/legislativa/legislacion/documento?id=9943).

**Leyenda de Ingresos Brutos y percepciones.** No encontradas.

### Salta

**Defensa del consumidor.** La Ley 8.374 (BO 22/05/2023) permite cambiar o devolver productos no consumibles en cualquier día y horario de atención. El art. 2 obliga a informarlo "a través de medios fehacientes" citando el número de la ley. No fija una leyenda en el ticket. Fuente: [Ley 8.374 en el Boletín Oficial de Salta](https://boletinoficialsalta.gob.ar/instrumento.php?cXdlcnR5dGFibGE9THw4Mzc0cXdlcnR5PQ==).

**Leyenda de Ingresos Brutos.** No encontrada. La adhesión a la transparencia fiscal está en trámite legislativo. La Ciudad de Salta incorporó el régimen para tasas municipales en su Carta Orgánica, sin texto ni vigencia conocidos. Confirmá la redacción vigente con el organismo.

**Percepciones de IIBB.** No encontramos reglas de impresión propias.

### San Juan

**Defensa del consumidor.** La Ley 7.984 (sancionada el 14/05/2009, obligatoria desde el 01/01/2010) pide el texto:

> "Defensa al Consumidor San Juan Tel. 4276689 / 4274196"

"o los que lo reemplacen en el futuro". Esos números serían viejos y no encontramos una norma que actualice el texto. Confirmá la redacción vigente con el organismo.

**Leyenda de Ingresos Brutos y percepciones.** No encontradas.

### San Luis

No encontramos leyendas obligatorias propias al relevamiento.

### Santa Cruz

No encontramos leyendas obligatorias propias al relevamiento.

### Santa Fe

**Defensa del consumidor.** No encontrada.

**Leyenda de Ingresos Brutos.** El gobierno provincial anunció la adhesión a la transparencia fiscal el 04/04/2026: la API fijará los mecanismos de cálculo, con implementación gradual ([anuncio oficial](https://www.santafe.gov.ar/noticias/noticia/285621/)). No encontramos la reglamentación de la API ni una fecha de aplicación. Al relevamiento no hay leyenda obligatoria.

**Percepciones de IIBB.** No encontramos reglas de impresión propias.

### Santiago del Estero

No encontramos leyendas obligatorias propias al relevamiento.

### Tierra del Fuego

No encontramos leyendas obligatorias propias al relevamiento.

### Tucumán

**Defensa del consumidor.** La Ley 8.853 (BO 19/04/2016, vigente a los 90 días), art. 2, pide que en las facturas y tickets a consumidores finales emitidos en la provincia conste "en forma legible y destacada el número de teléfono de la DIRECCION DE COMERCIO INTERIOR DE LA PROVINCIA". La ley no fija el texto ni el número. Confirmá la redacción vigente con el organismo.

**Leyenda de Ingresos Brutos.** No encontrada. La Ley 9.789 adhiere a la Ley 27.743 solo por el Título II, no por el de transparencia fiscal.

**Percepciones de IIBB.** No encontramos reglas de impresión propias.

## Recomendación de implementación

- **Leyendas configurables.** No las fijes en el código. Guardalas por jurisdicción del local o del punto de venta, con el texto, la fecha desde y la fecha hasta. En 2025 y 2026 cambiaron los textos de Buenos Aires y Mendoza, y CABA, Mendoza y Entre Ríos corrieron sus plazos de Ingresos Brutos.
- **Jurisdicción del local.** Elegí las leyendas por el domicilio del local donde se hace la venta, no por el domicilio fiscal del emisor. Las leyes de defensa del consumidor hablan de comprobantes "emitidos" en la provincia.
- **Ticket y PDF.** Las normas hablan de "facturas y tickets a consumidores finales" y no excluyen el comprobante electrónico ni su PDF. Usá las mismas leyendas en los dos.
- **Ingresos Brutos.** Cada provincia pide algo distinto: solo la alícuota (CABA y Mendoza), alícuota e importe estimado (Entre Ríos) o un importe aproximado con alícuota fija (Chubut). Prevé el modo, la regla de la menor alícuota y las variantes para exento, tasa cero o Convenio Multilateral. Apagalo para emisores del Régimen Simplificado.
- **Revisión.** Revisá esta lista cada seis meses y antes de cada vencimiento anunciado. El próximo es el 01/01/2027.
