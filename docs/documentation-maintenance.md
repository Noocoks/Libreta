# Mantenimiento documental de Libreta

Esta política define el criterio editorial común que se aplicará progresivamente a todos los espacios de Libreta: Ciberseguridad, Android, Inteligencia artificial, Diccionario, Biblioteca de aplicaciones y Modding. Las guías específicas pueden añadir controles, pero no deben contradecirla.

**Estado actual:** Diccionario, Biblioteca y Modding están integrados en el registro documental general. La Biblioteca aporta 18 páginas de navegación clasificadas como `active`; sus 107 fichas mantienen `application-audit.json` como fuente de verdad para estado técnico, fuentes, licencias y fechas `lastVerified`. Las fichas siguen `unclassified` en estado editorial hasta una revisión humana. El Diccionario tiene sus 8 artículos desarrollados con estado `stable` y fuentes técnicas registradas, y su portada como índice activo. Modding incorpora 19 páginas: 5 índices de navegación y 14 fichas de sistemas/proyectos, todas inicialmente `active`. Las fichas conservan sus fuentes oficiales ya enlazadas, pero no reciben fechas de verificación ni estados `stable` hasta contrastar sus afirmaciones con documentación vigente. No se duplican fuentes ni fechas, ni se inventan revisiones editoriales. El Índice es la siguiente área pendiente.

El objetivo es mantener la información fiable sin convertir cada explicación estable en una tarea perpetua. **Una ficha puede quedar cerrada editorialmente y seguir bajo vigilancia técnica cuando esa cobertura exista.**

## 1. Ciclo de vida editorial

| Estado | Uso | Revisión ordinaria |
|---|---|---|
| `draft` | Investigación incompleta o contenido aún no publicable | Antes de publicar |
| `active` | Contenido en evolución o dependiente de cambios frecuentes | Orientativamente, cada 6 meses |
| `stable` | Contenido correcto y estable, aunque depende de fuentes o compatibilidad externas | Orientativamente, cada 12 meses |
| `closed` | Explicación completa cuyo alcance y comportamiento están suficientemente definidos | Sin revisión editorial periódica |
| `retired` | Sistema, herramienta o procedimiento que ya no debe recomendarse | Sin revisión ordinaria; conservar contexto histórico si aporta valor |

Los plazos son pautas editoriales, no una frecuencia aplicada automáticamente a todas las páginas. Deben ajustarse al riesgo y velocidad de cambio. El estado describe la **situación editorial de la explicación**, no la disponibilidad del producto ni su licencia.

### Qué significa cerrar una explicación

`closed` significa que el alcance está delimitado, las afirmaciones esenciales se han contrastado con fuentes adecuadas, no quedan apartados importantes pendientes y se han indicado requisitos, límites y riesgos. Las operaciones que dependan de pruebas manuales aún no realizadas no pueden declararse verificadas. La fecha y el motivo del cierre deben quedar registrados.

No se debe cerrar una ficha solo porque sea antigua, porque el software esté archivado o porque no se espere trabajar en ella.

## 2. Cuándo reabrir contenido cerrado

Reabrir para revisión cuando una fuente oficial desaparezca o contradiga información relevante, se publique una corrección o vulnerabilidad, cambie una interfaz/protocolo/procedimiento, una versión invalide instrucciones, se detecte un error importante o el alcance deje de ser correcto.

Un fallo temporal de red, un bloqueo anti-bot o un resultado HTTP aislado no bastan para reabrir automáticamente una ficha.

## 3. Procedencia y verificación

La procedencia debe permitir distinguir fuentes oficiales o primarias, documentación técnica, fuentes secundarias contrastadas e información todavía no confirmada. La categoría de una fuente no sustituye la revisión de las afirmaciones concretas.

Se mantienen separadas estas fechas:

- `lastEditorialReview`: revisión humana de la explicación.
- `lastVerified`: verificación técnica de aplicaciones en `application-audit.json`.
- `lastTechnicalVerification`: verificación técnica de otros contenidos cuando se incorpore expresamente.

No se actualiza ninguna fecha por ejecutar una auditoría. Una fecha solo refleja una revisión realmente completada y su alcance debe quedar claro.

## 4. Controles automáticos e incidencias

El registro general combina árboles, glosario, auditoría de aplicaciones y páginas HTML. En su base actual detecta referencias a páginas inexistentes, páginas HTML no indexadas, falta de procedencia en documentos clasificados y metadatos editoriales inválidos. Las páginas no indexadas se presentan como informativas, ya que algunas pueden ser independientes legítimamente.

La auditoría específica de aplicaciones conserva la comprobación de rutas, antigüedad de `lastVerified`, fuentes, repositorios archivados y posibles cambios de licencia. Los validadores existentes siguen siendo responsables de enlaces internos, estructura de árboles, glosario y recursos del proyecto; el registro no duplica esas comprobaciones.

Los hallazgos se agrupan en una cola de incidencias con prioridad informativa, advertencia o error. Una incidencia automática es una señal para revisar, no una decisión editorial. La automatización no debe editar fichas, cambiar licencias, cerrar documentos ni retirar contenido.

## 5. Revisión humana y retirada

Al revisar una ficha, comprobar fuentes y afirmaciones, contenido, compatibilidad, riesgos, requisitos y limitaciones; decidir el estado; registrar la fecha solo al terminar; justificar cierres/retiradas; actualizar índices y referencias afectados; y ejecutar los validadores correspondientes.

Retirar no equivale a borrar. Antes de eliminar o mover una página, comprobar referencias, explicar por qué dejó de recomendarse, conservar contexto histórico útil y mantener una redirección cuando corresponda.

## 6. Registro general

La especificación técnica se encuentra en `docs/documentation-registry.md`. El registro es de solo lectura y solo almacena metadatos editoriales que no están disponibles en otras fuentes. Las páginas sin clasificar aparecen como `unclassified`; no se inventan estados, fechas ni fuentes.

## 7. Principio de mantenimiento

**Revisar cuando exista una razón, no por rutina vacía.** El contenido cambiante recibe atención, el contenido estable no genera trabajo artificial y el contenido cerrado conserva su valor sin quedar abandonado ante cambios reales.
