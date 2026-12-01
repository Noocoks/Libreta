# Ampliación de la Biblioteca — segunda búsqueda y deduplicación

> Criterio económico: priorizar software libre/open source; aceptar freeware o freemium únicamente si la función principal es utilizable gratis de forma permanente y sus límites quedan claros. Excluir pruebas temporales y opciones de pago por defecto.

Esta segunda pasada cruza candidatas con el inventario maestro de 106 fichas existente en la base de esta PR. La PR #57 propone incorporar Portmaster como la aplicación 107; no se cuenta como candidata nueva de esta ampliación y su ficha debe conservarse en Redes, transferencia y acceso remoto si se integra antes.

## Corrección del inventario: LibreOffice

**LibreOffice ya está incluida** en la Biblioteca con el identificador `libreoffice`. No debe crearse una segunda ficha. Se propone revisar y, si falta, ampliar su contenido para cubrir Writer, Calc, Impress, Draw, Base y Math, además de compatibilidad de formatos, instalación y limitaciones frente a Microsoft Office.

## Candidatas nuevas con fuente oficial localizada

| Aplicación | Categoría sugerida | Utilidad concreta | Fuente oficial | Estado |
| --- | --- | --- | --- | --- |
| Thunderbird | Productividad, organización y oficina | Centraliza correo, calendarios y contactos de varias cuentas en un cliente de escritorio gratuito. | https://www.thunderbird.net/ | Candidata prioritaria |
| PDFsam Basic | Documentos y PDF | Une, divide, mezcla, rota y extrae páginas de PDF localmente; la edición Basic es gratuita y de código abierto. | https://pdfsam.org/es/pdfsam-basic/ | Candidata prioritaria |
| WinMerge | Productividad / herramientas de comparación | Compara archivos y carpetas y permite revisar diferencias visualmente; especialmente útil para documentos, proyectos y código. | https://winmerge.org/ | Candidata prioritaria |
| Auto Dark Mode | Personalización y escritorio | Programa el cambio entre tema claro y oscuro de Windows y puede sincronizar otros elementos visuales. | https://github.com/AutoDarkMode/Windows-Auto-Night-Mode | Candidata prioritaria |
| balenaEtcher | Administración del sistema y medios extraíbles | Graba imágenes de sistemas operativos en USB y tarjetas SD con un flujo sencillo y verificación de escritura. | https://etcher.balena.io/ | Candidata prioritaria |

## Alternativas o ampliaciones, no nuevas fichas automáticas

| Aplicación | Situación en Libreta | Decisión |
| --- | --- | --- |
| CopyQ | Ya aparece en la primera lista de candidatas de esta PR; Ditto sí está incluido en el inventario actual. | Mantener una sola entrada en la cola. Considerarla alternativa avanzada a Ditto si la ficha explica diferencias reales: pestañas, edición, etiquetas, filtros, comandos y scripting. |
| Flow Launcher | Ya existe en el inventario. | No duplicar; revisar si su ficha explica plugins, búsqueda de archivos y lanzador de teclado. |
| QuickLook | Ya existe en el inventario. | No duplicar; mantenerlo como vista previa rápida con barra espaciadora. |
| Ditto | Ya existe en el inventario. | No duplicar; comparar con CopyQ si se decide incorporar este último. |
| LibreOffice | Ya existe en el inventario. | Revisar/ampliar ficha existente, no crear otra. |

## Candidatas que no deben incorporarse sin más comprobaciones

- **Citrus:** proyecto con preview público y funciones amplias de conversión local; antes de una ficha hay que revisar firma del instalador, madurez, licencia, mantenimiento y estado de versión. No equipararlo todavía a herramientas consolidadas.
- **Stretchly:** investigar estado de mantenimiento, distribución y compatibilidad actual antes de recomendarlo como recordatorio de descansos.
- **f.lux y LightBulb:** alternativas para temperatura de color; revisar solapamiento con opciones de Windows y con Auto Dark Mode, que resuelve el cambio de tema, no exactamente la temperatura de color.

## Fuentes consultadas y alcance de la verificación

- Thunderbird presenta oficialmente cliente de correo, calendario y contactos para Windows, Linux y macOS: https://www.thunderbird.net/en-US/desktop/
- PDFsam Basic documenta seis operaciones PDF y procesamiento local; sus ediciones Visual y Enhanced tienen condiciones de pago distintas, por lo que la ficha debe ceñirse a Basic: https://pdfsam.org/es/pdfsam-basic/
- WinMerge mantiene descargas oficiales y documentación de comparación/mezcla de archivos y carpetas: https://winmerge.org/downloads/?lang=es
- Auto Dark Mode documenta programación de temas claro/oscuro y compatibilidad con Windows 10/11, con requisito de Windows 10 22H2 o posterior: https://github.com/AutoDarkMode/Windows-Auto-Night-Mode
- balenaEtcher ofrece descarga para Windows y declara que es gratuito y de código abierto: https://etcher.balena.io/

## Siguiente control antes de crear fichas

Volver a consultar el inventario maestro y el árbol en la rama de trabajo, confirmar que las candidatas no han entrado por otra PR, verificar versión y licencia actuales, comprobar el perfil de usuario y decidir la categoría final. No modificar contadores manualmente: deben derivarse del catálogo real y pasar los validadores existentes.

> **Seguimiento editorial:** el registro estructurado y la fuente única de estados/puntuaciones está en [`application-candidate-register.json`](application-candidate-register.json). La rúbrica, pesos, umbrales y requisitos de evidencia están definidos en [`application-candidate-scoring.md`](application-candidate-scoring.md). Este documento conserva la descripción funcional y las fuentes iniciales; no dupliques aquí los estados ni las puntuaciones.
