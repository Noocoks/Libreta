# Criterios y mantenimiento de la Biblioteca de aplicaciones

La Biblioteca reúne software útil para distintos perfiles, actividades y necesidades. No es un catálogo limitado a Windows ni un directorio de herramientas especializadas de ciberseguridad.

Este documento define cómo clasificar, investigar, publicar y mantener una aplicación. La ficha editorial, el registro estructurado y los índices deben describir el mismo producto y no contradecirse.

## 1. Clasificación editorial

La categoría principal se decide por el contexto en el que una persona buscaría la aplicación, no solo por la tecnología que utiliza.

1. **Público objetivo:** quién suele necesitarla.
2. **Necesidad principal:** qué actividad o problema resuelve.
3. **Contexto de uso:** dónde la buscaría naturalmente una persona.
4. **Funciones secundarias:** se explican en la ficha sin desplazar su finalidad principal.

Ejemplos: Lossless Scaling pertenece a videojuegos por su contexto de uso; Blender, a creación visual y 3D; Portmaster se presenta como aplicación general de control de conexiones y firewall, no como herramienta de hacking ético o pentesting.

La ubicación física de una página no determina su categoría temática.

## 2. Plataformas y duplicados

- La Biblioteca es independiente del sistema operativo.
- Cada producto aparece una sola vez aunque sea multiplataforma.
- La compatibilidad se documenta por aplicación y se contrasta con fuentes oficiales.
- Distinguir aplicación nativa, versión web, cliente móvil, port comunitario y compatibilidad mediante capas de ejecución.
- No presentar compatibilidad indirecta como soporte oficial.
- Antes de crear una ficha, buscar el nombre, el desarrollador y posibles duplicados funcionales.
- Si dos productos se solapan, explicar su diferencia práctica o justificar por qué solo uno merece permanecer.

## 3. Criterios de admisión

La prioridad editorial es el software libre y las alternativas gratuitas que resuelvan necesidades reales:

1. **Software libre / código abierto:** prioridad cuando el proyecto, el alcance de la licencia y la fuente se han confirmado.
2. **Freeware:** válido si las funciones esenciales son gratuitas de forma permanente.
3. **Freemium:** válido si el nivel gratuito es útil por sí mismo y sus límites quedan claros.
4. **De pago o prueba temporal:** excluido por defecto, salvo una excepción justificada y documentada.

No equiparar «gratis» con «código abierto». Distinguir el programa principal, servicios en la nube, complementos, contenido de terceros y funciones de pago.

Para candidatas nuevas, aplicar la rúbrica y los umbrales registrados en `docs/application-candidate-register.json` y su validador. Una puntuación no sustituye la comprobación de fuentes ni autoriza a inventar datos.

## 4. Investigación y fuentes

Orden de preferencia:

1. Web oficial del desarrollador.
2. Documentación oficial, FAQ, requisitos y notas de versión.
3. Repositorio principal y archivos de licencia del código realmente distribuido.
4. Tienda oficial o canal de distribución mantenido por el desarrollador.
5. Fuentes secundarias fiables, solo como contexto o contraste.

Para cada afirmación importante, comprobar que la fuente respalda exactamente lo que se afirma. Una página de descarga no demuestra por sí sola la licencia, y un repositorio auxiliar no debe utilizarse como licencia del producto completo.

Registrar fuentes concretas, no solo la página principal cuando exista documentación específica. Si una fuente desaparece, cambia de destino o contradice otra, dejar constancia y no sustituirla silenciosamente por una referencia no equivalente.

## 5. Licencia y modelo económico

El esquema de auditoría v3 separa:

- `licenseStatus`: `verified` o `unverified`.
- `licenseType`: `open-source`, `proprietary`, `source-available` o `unknown`.
- `licenseSpdx`: identificador SPDX individual confirmado, cuando proceda.
- `licenseRepository`: repositorio principal utilizado como evidencia, cuando el proyecto dispone de uno.
- `licenseSource`: URL HTTPS oficial del texto o las condiciones de licencia cuando no existe un repositorio principal accesible.
- `pricingModel`: `free`, `freemium`, `paid`, `subscription`, `trial` o `unknown`.

`unverified` significa que la investigación de licencia está pendiente; no significa que el producto sea propietario ni que su licencia sea desconocida. `unknown` se reserva para una revisión completada que no permite una clasificación concluyente.

Reglas:

- No asignar un SPDX a partir de una etiqueta comercial o de una descripción promocional.
- Si hay componentes con licencias distintas, documentar el alcance y no resumir el conjunto con una licencia única engañosa.
- No inferir la licencia de un producto a partir de un repositorio de plugins, documentación, instalador o código auxiliar.
- Mantener la paridad entre `application-audit.json` y las metaetiquetas HTML exigidas por el validador.
- Separar licencia, coste, suscripción, telemetría y condiciones del servicio.
- Si la ficha contiene una afirmación provisional mientras el registro sigue sin verificar, expresarlo claramente y no presentarlo como verificación estructurada completada.

### Uso de los datos en el catálogo

`res/json/application-audit.json` es la fuente estructurada de verdad para licencia, modelo económico, estado de revisión e identificador SPDX. El catálogo no debe mantener una segunda clasificación manual de estos datos.

- Los filtros de tipo de licencia, revisión y modelo económico consumen los campos del registro central.
- Las tarjetas muestran una síntesis de esos mismos campos y el SPDX cuando existe.
- La ficha individual conserva su explicación editorial y sus fuentes oficiales; el resumen de la tarjeta no sustituye ese contenido.
- En la wiki, `facets.js` obtiene los metadatos desde el documento principal y los entrega al catálogo embebido mediante el protocolo `postMessage`. Se mantiene el origen opaco del iframe y no se añade `allow-same-origin`.
- Si no se puede recuperar el registro o una ficha, la interfaz no debe presentar el dato como verificado. La ausencia de información nunca se interpreta como una licencia propietaria.

Los estilos de la Biblioteca deben conservar el sistema visual existente y probarse en los breakpoints E2E de 320, 390, 768, 1024 y 1366 píxeles. En grids y controles se priorizan `min-width: 0`, columnas `minmax(0, 1fr)` y ajuste de texto para evitar desbordamientos. Una optimización CSS no puede eliminar contenido, estados ni reglas responsive existentes.

## 6. Contenido mínimo de una ficha

Una ficha debe ayudar a decidir si instalar y utilizar la aplicación. Como mínimo, cubrir cuando sea aplicable:

- Identidad, desarrollador, propósito y público objetivo.
- Funciones principales y funcionamiento esencial.
- Límites reales del nivel gratuito.
- Plataformas y requisitos conocidos.
- Canales de descarga confiables.
- Licencia y modelo económico sin confundirlos.
- Privacidad, permisos, conexiones y limitaciones relevantes.
- Fuentes oficiales y fecha de revisión.

Añadir comparativas, alternativas, configuración, rendimiento, integración, automatización o resolución de problemas cuando aporten valor verificable. Omitir apartados vacíos.

La [plantilla editorial](application-editorial-template.md) es una guía flexible, no un formulario que haya que rellenar mecánicamente.

## 7. Ciclo de mantenimiento

Esta guía aplica los criterios comunes de [Mantenimiento documental](documentation-maintenance.md), incluidos los estados editoriales `active`, `stable`, `closed` y `retired`. Los controles específicos de licencias y aplicaciones descritos aquí se mantienen como complemento.

### Frecuencia

- Ejecutar la auditoría automática mensual.
- Revisar como máximo cada seis meses las fichas cuya información pueda cambiar; adelantar la revisión si hay avisos relevantes.
- Revisar de inmediato cuando se detecten una vulnerabilidad importante, un cambio de licencia, una retirada, un cambio sustancial de precio o una incompatibilidad.
- Priorizar primero errores de seguridad, enlaces rotos, proyectos archivados y afirmaciones de licencia o precio potencialmente incorrectas.

### Flujo de revisión

1. Consultar el informe de `Documentation maintenance audit`.
2. Clasificar cada aviso: confirmado, falso positivo, temporal o pendiente de investigación.
3. Abrir la ficha y contrastar versión, funciones, compatibilidad, requisitos, precio y fuentes.
4. Revisar por separado licencia y modelo económico.
5. Actualizar `lastVerified` solo después de completar la revisión humana; no hacerlo por el mero hecho de ejecutar el script.
6. Actualizar ficha, registro JSON, metadatos, índice, inventario o icono cuando corresponda.
7. Ejecutar los validadores pertinentes y las pruebas de navegación.
8. Registrar en la PR qué se comprobó, con qué fuentes y qué queda pendiente.

### Interpretación de resultados automáticos

La auditoría es de solo lectura y genera una cola de trabajo. Un estado HTTP no demuestra que el contenido sea correcto; puede haber bloqueos anti-bot, redirecciones o fallos temporales. Del mismo modo, un repositorio archivado no obliga automáticamente a retirar la aplicación: requiere valorar mantenimiento, seguridad, alternativas y contexto.

La auditoría específica de aplicaciones es la fuente de verdad para `status` técnico, `lastVerified`, fuentes, licencia y modelo económico. El registro documental general no duplica esos datos: los presenta como información técnica derivada y mantiene independiente el estado editorial. Una aplicación con auditoría técnica `verified` no pasa automáticamente a estado editorial `stable`; esa clasificación requiere revisión humana.

No borrar ni reclasificar automáticamente fichas por un aviso del auditor. La decisión editorial debe quedar revisable en una PR.

## 8. Alta, actualización y retirada

Antes de publicar una aplicación:

- Confirmar que el producto existe y que el proyecto o desarrollador es identificable.
- Investigar su utilidad, mantenimiento, privacidad, funciones gratuitas y licencia.
- Comprobar duplicados y categoría.
- Añadir ficha, tarjeta, árbol, inventario, auditoría y recurso visual conforme a los validadores.
- Incorporar fuentes y fecha de revisión.
- Ejecutar Quality checks y pruebas E2E afectadas.

Una aplicación obsoleta no se elimina por inercia: documentar el motivo, valorar enlaces entrantes y alternativas, y mantener redirección si se retira una ruta pública que ya pueda estar enlazada.

## 9. Estructura del proyecto

- `subpags/software/index.html`: portada del espacio.
- `subpags/software/apps/index.html`: catálogo.
- `subpags/software/apps/<slug>.html`: fichas individuales.
- `res/css/application-library.css`: estilos.
- `res/js/application-library.js`: búsqueda y filtros.
- `res/json/application-audit.json`: registro editorial y de licencias.
- `docs/application-candidate-register.json`: cola de candidatas.
- `scripts/audit_documentation.py`: auditoría periódica de mantenimiento.
- `docs/application-editorial-template.md`: plantilla de referencia.

La estructura real del repositorio y los validadores son la referencia definitiva si cambia alguna ruta.

## 10. Categorías actuales

1. Personalización y escritorio
2. Administración y mantenimiento del sistema
3. Archivos, compresión y gestión documental
4. Redes, transferencia y acceso remoto
5. Navegación, privacidad y credenciales
6. Audio, música y producción sonora
7. Captura, streaming y comunicación audiovisual
8. Diseño, ilustración y creación visual
9. Vídeo, edición y posproducción
10. Descargas y medios de instalación
11. Hardware, diagnóstico y periféricos
12. Videojuegos y experiencia gaming
13. Productividad, organización y oficina
14. Inteligencia artificial y automatización
15. Desarrollo y herramientas para programadores
16. Documentos y PDF

Las categorías pueden evolucionar si el contenido real lo justifica. Evitar crear categorías con muy pocas fichas cuando una agrupación existente siga siendo clara.
