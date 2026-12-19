# Ampliación de la Biblioteca — PR #125

## Alcance aprobado

Esta PR agrupa la ampliación aprobada el 19 de diciembre de 2026. La implementación se realizará por tandas en esta misma rama y no modifica `master` directamente.

- **Biblioteca general:** las 71 propuestas nuevas del informe, más las 45 candidatas que ya estaban registradas como `pending-research`.
- **Ciberseguridad:** 13 herramientas tratadas exclusivamente en `subpags/ciberseguridad/`; no se incorporan al catálogo general ni a su inventario.
- **Ya catalogadas:** IrfanView, Sculta, SumatraPDF y Vivaldi no se duplican. Notepad++ tampoco se vuelve a crear.
- **Extensiones:** Ink/Stitch y Krita AI Diffusion se documentan como extensiones de sus aplicaciones anfitrionas, no como aplicaciones autónomas.
- **Alternativas solapadas:** se documentan individualmente cuando el usuario ha aprobado el conjunto, pero sus fichas deben explicar el caso de uso diferencial y enlazar alternativas.

## Orden de implementación

1. **Infraestructura y homelab:** DNS, proxy inverso, contenedores, paneles, monitorización y virtualización.
2. **Servicios autoalojados:** multimedia, fotografías, documentos, nube privada, contraseñas y feeds.
3. **Desarrollo y datos:** clientes API, bases de datos, terminales y utilidades de desarrollo.
4. **Diseño, fotografía y tipografía.**
5. **Productividad, documentación y colaboración.**
6. **Vídeo, audio y producción multimedia.**
7. **Hardware, diagnóstico y utilidades restantes.**
8. **Ciberseguridad:** herramientas separadas por análisis de redes, detección, auditoría, transformación de datos y forense.

## Requisitos por aplicación

- Ficha individual basada en la plantilla editorial de Libreta.
- Finalidad, público, plataformas y forma de instalación documentados con fuentes oficiales.
- Licencia y modelo económico diferenciados; no inferir SPDX ni gratuidad.
- Fuentes oficiales enlazadas y fecha de revisión.
- Categoría y árbol de navegación coherentes.
- Registro de auditoría e inventario sincronizados.
- Logo local únicamente cuando se pueda verificar que es el recurso oficial/original o un recurso publicado por el propio proyecto. No se crearán sustitutos tipográficos para cubrir huecos.
- Pruebas de catálogo, inventario, licencias, recursos, navegación y E2E sin reducir cobertura.

## Criterios de calidad

- No duplicar aplicaciones existentes.
- No presentar servicios de servidor como aplicaciones de escritorio.
- No mezclar herramientas de Ciberseguridad con la Biblioteca general.
- Las herramientas que sean extensiones se documentarán como tales.
- Las alternativas funcionalmente solapadas deben explicar sus diferencias.
- Las licencias mixtas o con componentes de terceros se describen con sus excepciones; el SPDX principal no sustituye los avisos por componente.
- No fusionar esta PR sin aprobación expresa del usuario.

## Seguimiento

Este documento define el alcance y el orden de trabajo. Las fichas y los cambios de catálogo se añadirán a esta rama en commits pequeños, ejecutando las validaciones correspondientes después de cada tanda.
