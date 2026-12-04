# Mantenimiento documental de Libreta

Esta política define el criterio editorial común que se aplicará progresivamente a todos los espacios de Libreta: Ciberseguridad, Android, Inteligencia artificial, Diccionario, Biblioteca de aplicaciones y Modding. Las guías específicas pueden añadir controles, pero no deben contradecirla.

**Estado actual:** la auditoría automática existente está implementada para la Biblioteca de aplicaciones mediante `scripts/audit_documentation.py` y `res/json/application-audit.json`. El resto de espacios todavía no dispone de un registro general de estados ni de cobertura automática equivalente. Este documento define el criterio; no afirma que la integración técnica ya esté terminada.

Su objetivo es mantener la información fiable sin convertir cada explicación estable en una tarea de revisión perpetua. **Una ficha puede quedar cerrada editorialmente y seguir bajo vigilancia técnica cuando esa cobertura exista.**

## 1. Ciclo de vida editorial

Cuando se incorpore una página al registro editorial general, podrá encuadrarse en uno de estos estados. Hasta que exista ese registro, estos estados son criterios de clasificación humana y no metadatos ya disponibles en todas las páginas:

| Estado | Uso | Revisión ordinaria |
|---|---|---|
| `draft` | Investigación incompleta o contenido aún no publicable | Antes de publicar |
| `active` | Contenido en evolución o dependiente de cambios frecuentes | Orientativamente, cada 6 meses |
| `stable` | Contenido correcto y estable, aunque depende de fuentes o compatibilidad externas | Orientativamente, cada 12 meses |
| `closed` | Explicación completa cuyo alcance y comportamiento están suficientemente definidos | Sin revisión editorial periódica |
| `retired` | Sistema, herramienta o procedimiento que ya no debe recomendarse | Sin revisión ordinaria; conservar contexto histórico si aporta valor |

Los plazos son una pauta editorial propuesta, no una frecuencia aplicada por el auditor actual. Deben ajustarse según el riesgo y la velocidad de cambio de cada contenido. El estado describe la **situación editorial de la explicación**, no la disponibilidad del producto ni su licencia. Una aplicación puede seguir activa y tener una explicación cerrada sobre una función concreta; también puede estar archivada y necesitar una nota histórica.

### Qué significa cerrar una explicación

`closed` no significa que el documento sea inmutable ni que el proyecto externo vaya a permanecer igual. Significa que:

- El alcance está delimitado y explicado.
- La información esencial se ha contrastado con fuentes primarias disponibles.
- No quedan apartados importantes pendientes ni afirmaciones especulativas.
- Los requisitos, límites, riesgos y contexto temporal están indicados cuando proceda.
- Las instrucciones se han validado hasta donde sea posible y se han indicado las pruebas pendientes; no se puede declarar verificada una operación que dependa de pruebas futuras aún no realizadas por el usuario.
- La ficha no depende de precios, versiones, compatibilidad o servicios que cambien continuamente; o esos elementos están separados y se mantienen por otro mecanismo.
- La fecha y el motivo del cierre quedan registrados.

No se debe cerrar una ficha solo porque sea antigua, porque el software esté archivado o porque no se espere trabajar en ella.

## 2. Cuándo reabrir contenido cerrado

Un documento `closed` vuelve a revisión si se detecta alguno de estos cambios:

- La fuente oficial desaparece, cambia de destino o contradice una afirmación relevante.
- Se publica una corrección, vulnerabilidad o aviso de seguridad que afecte al contenido.
- Cambia una interfaz, requisito, protocolo, comportamiento o procedimiento descrito.
- Una versión nueva invalida instrucciones o compatibilidad.
- Se identifica un error, omisión importante o riesgo que no estaba documentado.
- Cambia el alcance del sistema o aparece una alternativa que haga engañosa la explicación.

Un fallo temporal de red, un bloqueo anti-bot o un resultado HTTP aislado no bastan para reabrir automáticamente una ficha. Deben confirmarse.

## 3. Qué se comprueba automáticamente

La auditoría automática debe limitarse a hechos que pueda comprobar de forma reproducible. **En su estado actual, el script existente se aplica únicamente a los registros de aplicaciones** y comprueba:

- Existencia de los documentos asociados y validez de sus rutas.
- Antigüedad de la fecha `lastVerified` y registros que superan el umbral de revisión configurado.
- Presencia y disponibilidad de las fuentes registradas, con las limitaciones propias de las comprobaciones HTTP.
- Estado archivado de repositorios cuando existe una referencia inequívoca.
- Posibles cambios de licencia cuando hay metadatos comparables de una fuente identificada.

Esta lista describe el alcance actual del auditor de aplicaciones; no implica que exista ya una auditoría general de todas las páginas ni que el script valide los estados editoriales definidos en esta política.

**Controles que podrán incorporarse al ampliar el sistema:** coherencia entre índices, árboles, inventarios y documentos; validación estructural de metadatos editoriales; y comprobaciones específicas de las rutas y formatos de cada sección. Antes de presentarlos como controles activos, deberán implementarse y probarse en su fuente de verdad correspondiente.

Los resultados se separan en:

1. **Error verificable:** estructura inválida, ruta ausente o metadato imposible.
2. **Aviso automático:** señal que requiere contraste, como enlace inaccesible, repositorio archivado o posible cambio de licencia.
3. **Revisión humana:** decisión editorial, vigencia conceptual, precisión, utilidad, cierre o retirada.

La automatización no debe editar fichas, cambiar licencias, cerrar documentos ni retirar contenido por su cuenta.

## 4. Revisión humana y registro

Al revisar una ficha:

1. Consultar el informe de mantenimiento.
2. Comprobar las fuentes primarias y el alcance exacto de cada afirmación.
3. Revisar contenido, compatibilidad, riesgos, requisitos y limitaciones pertinentes.
4. Decidir si permanece `active`, pasa a `stable`, puede cerrarse como `closed` o debe marcarse `retired`.
5. Registrar la fecha solo después de terminar la revisión.
6. Si se cierra o retira, dejar el motivo y el alcance de la decisión.
7. Actualizar los índices y referencias afectados y ejecutar los validadores correspondientes.

No actualizar una fecha de revisión por el mero hecho de ejecutar una auditoría automática.

## 5. Retirada y conservación

Retirar no equivale a borrar. Antes de eliminar o mover una página:

- Comprobar enlaces internos, referencias externas conocidas y rutas públicas.
- Explicar por qué dejó de recomendarse.
- Conservar una nota histórica cuando ayude a entender compatibilidad, evolución o decisiones anteriores.
- Mantener una redirección cuando se retire una URL pública que pueda seguir utilizándose.
- No presentar una alternativa como sustitución equivalente si no cubre las mismas funciones.

## 6. Registro editorial general\n\nLa primera base técnica del registro general se encuentra en `res/json/documentation-status.json`. El inventario se genera mediante `scripts/audit_documentation_registry.py`, que combina las páginas HTML existentes con los árboles de navegación, el glosario y la auditoría de aplicaciones. Las páginas todavía no clasificadas aparecen como `unclassified`; no se les asigna un estado automáticamente. El registro solo almacena metadatos editoriales y no duplica títulos, categorías, fuentes ni fechas de verificación técnica. La especificación completa está en `docs/documentation-registry.md`.\n\nEl inventario y su validador son de solo lectura. Una entrada editorial debe apuntar a una página existente; los estados `closed` y `retired` requieren una justificación. La fecha `lastEditorialReview` solo se registra tras una revisión humana terminada.\n\n## 7. Relación con auditorías específicas

La auditoría existente de la Biblioteca de aplicaciones conserva sus controles especializados de licencia, precio, repositorio y fuentes. Este documento aporta el ciclo editorial común y no sustituye esos controles.

Los demás espacios deberán adoptar estos estados y criterios cuando se diseñe e integre su registro general. Esa integración requerirá identificar sus fuentes de verdad, rutas, tipos de contenido y validaciones específicas; no basta con añadirles una fecha genérica. No se deben inventar fechas de revisión ni declarar cerradas páginas que todavía no se han contrastado. La cobertura se ampliará por áreas, manteniendo separadas las incidencias automáticas de las decisiones humanas.

## 8. Principio de mantenimiento

**Revisar cuando exista una razón, no por rutina vacía.** El objetivo es que el contenido cambiante reciba atención, el contenido estable no genere trabajo artificial y el contenido cerrado conserve su valor sin quedar abandonado ante cambios reales.
