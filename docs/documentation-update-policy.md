# Política de actualización de documentación

## Regla obligatoria

Todo cambio funcional, técnico, estructural o editorial de Libreta debe actualizar los archivos `.md` que describan esa parte del proyecto. La documentación se actualiza en la misma rama y PR que el cambio, no en una tarea futura.

La única excepción es `AGENTS.md`: no se modifica sin consentimiento explícito del propietario para ese cambio concreto.

## Flujo para cada cambio

1. **Localizar:** buscar los documentos que expliquen el componente, página, dato, procedimiento o prueba que se va a tocar.
2. **Contrastar:** comprobar que su contenido coincide con el estado real antes del cambio.
3. **Implementar:** realizar el cambio de producto y actualizar los documentos afectados en el mismo trabajo.
4. **Revisar:** buscar referencias, cifras, rutas, ejemplos, capturas descritas y enlaces que hayan quedado obsoletos.
5. **Validar:** ejecutar los validadores y pruebas documentales/técnicas que correspondan.
6. **Cerrar:** incluir en el resumen de la PR qué documentación se actualizó o justificar por qué no había ningún Markdown afectado.

No se deben modificar todos los Markdown por sistema: solo los que describen o dependen del cambio. Pero la búsqueda de documentos afectados sí es obligatoria.

## Qué documentación revisar

| Tipo de cambio | Documentación que se debe revisar |
|---|---|
| Funcionalidad, interfaz o navegación | README si describe esa función; guía del área; documentación técnica y manual de revisión UI si cambia su comportamiento. |
| Arquitectura, módulos o rutas | README, documentación de arquitectura y guías que expliquen el flujo afectado. |
| Biblioteca de aplicaciones | Guía de la Biblioteca, plantilla editorial, registro de candidatas y documentación de mantenimiento; actualizar también datos e inventarios fuente cuando proceda. |
| Ciberseguridad, Android, IA o Modding | Página o guía del área afectada y referencias cruzadas que dependan de ella. No crear documentación paralela si ya existe una página adecuada. |
| Diccionario | Guía editorial del Diccionario y documentación de los conceptos/artículos afectados. |
| Esquemas, JSON, índices o registros | Documento que define el esquema, sus fuentes de verdad, validadores y procedimiento de mantenimiento. |
| Pruebas, CI o seguridad | README, guía de pruebas/seguridad y documentación de workflows cuando describan el comportamiento modificado. |
| Licencias, fuentes o criterios editoriales | Guías de licencias, selección y criterios editoriales correspondientes. |
| Roadmap o decisiones de proyecto | Roadmap o registro donde se haga seguimiento de esa decisión; retirar objetivos ya completados o descartados. |

## Documentos de referencia actuales

Esta lista orienta la búsqueda; no sustituye la revisión de otros Markdown del repositorio.

- `README.md`: descripción general, arquitectura, desarrollo, calidad y estado del proyecto.
- `docs/documentation-maintenance.md`: ciclo de vida y revisión editorial.
- `docs/documentation-registry.md`: estructura y funcionamiento del registro documental.
- `docs/GUIA_BIBLIOTECA_APLICACIONES.md`: procedimientos de la Biblioteca.
- `docs/application-editorial-template.md`: estructura de las fichas de aplicaciones.
- `docs/application-candidate-scoring.md` y registros de candidatas: selección y seguimiento de aplicaciones.
- `docs/dictionary-editorial-guide.md`: criterios del Diccionario.
- `docs/manual-ui-review.md`: revisión manual de interfaz.
- `docs/spdx-license-reference.md`: referencia de licencias.
- `docs/roadmap/`: planificación y seguimiento, cuando el cambio afecte a una iniciativa registrada.

## Criterios de calidad documental

- Describe el comportamiento que existe, no el que se pretendía implementar.
- Mantén cifras, rutas, nombres, comandos, versiones y capturas al día.
- Distingue entre implementado, pendiente, propuesto y descartado.
- No marques una revisión como realizada si solo se ejecutó una auditoría automática.
- No dupliques la misma información en varios documentos: mantén una fuente principal y enlázala desde los demás.
- Si un documento queda obsoleto, corrígelo o retíralo siguiendo las reglas de autorización y conservando el contexto que siga siendo útil.
- Usa lenguaje directo y evita secciones vacías o texto de relleno.

## Excepción de AGENTS.md

`AGENTS.md` contiene las instrucciones de trabajo del propietario. Solo el propietario puede modificarlo, o puede autorizar explícitamente una modificación concreta. Esta política no concede permiso para editarlo.
