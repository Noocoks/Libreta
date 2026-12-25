# Mantenimiento documental de Libreta

Esta política define el criterio editorial común que se aplicará progresivamente a todos los espacios de Libreta: Ciberseguridad, Android, Inteligencia artificial, Diccionario, Biblioteca de aplicaciones y Modding. Las guías específicas pueden añadir controles, pero no deben contradecirla.

**Estado actual:** las cuatro áreas están integradas en el registro documental general. El Índice incorpora 44 páginas: la portada general y 43 páginas de Ciberseguridad, Android e IA. Diez páginas de portada/índice quedan en `active` como navegación derivada de `tree.json`; las otras 34 fichas registran la procedencia oficial o técnica ya enlazada en sus páginas y permanecen `active` hasta contrastar individualmente su contenido. No se asignan fechas de verificación ni estados `stable`/`closed` sin revisión real. La Biblioteca aporta 30 páginas de navegación (portada, catálogo y 28 categorías); sus 230 fichas mantienen `application-audit.json` como fuente de verdad y siguen `unclassified` editorialmente. El Diccionario conserva sus 8 artículos `stable` con fuentes técnicas y su portada activa. Modding incorpora 19 páginas: 5 índices y 14 fichas, todas `active` a la espera de contraste individual. No se duplican fuentes ni fechas, ni se inventan revisiones editoriales.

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

## 7. Actualización de documentación técnica

La actualización de los Markdown que describen cada cambio es obligatoria y debe realizarse en la misma rama o PR. Antes de modificar el proyecto, localiza las guías, procedimientos y referencias afectados; después sincronízalos con el comportamiento real y revisa enlaces, cifras y ejemplos. No actualices documentos ajenos al cambio ni inventes revisiones. El flujo y la relación de documentos se detallan en [Política de actualización de documentación](documentation-update-policy.md).

\n## 8. Principio de mantenimiento

**Revisar cuando exista una razón, no por rutina vacía.** El contenido cambiante recibe atención, el contenido estable no genera trabajo artificial y el contenido cerrado conserva su valor sin quedar abandonado ante cambios reales.
