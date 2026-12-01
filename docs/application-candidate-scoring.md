# Registro y evaluación de candidatas — Biblioteca de aplicaciones

Este documento define cómo pasar de una idea a una ficha publicada. El registro estructurado está en `docs/application-candidate-register.json`; no se debe mantener una segunda lista de estados o puntuaciones en Markdown.

## Estados editoriales

| Estado | Significado |
| --- | --- |
| `pending-research` | Candidata identificada; todavía no se ha completado la revisión. |
| `researched` | Revisada con fuentes primarias; pendiente de decisión editorial. |
| `approved` | Aprobada para crear ficha, tarjeta, nodo, inventario y logo. |
| `rejected` | Descartada con motivo documentado. |
| `already-in-catalog` | Ya existe en la Biblioteca; se conserva como referencia para evitar duplicados. |

No marcar una aplicación como investigada por haber encontrado su web. La revisión debe cubrir licencia, coste, función gratuita, privacidad, mantenimiento, compatibilidad y solapamiento.

## Puntuación

Cada dimensión se puntúa de 0 a 5. Una puntuación alta siempre es favorable.

| Dimensión | Peso | Qué se evalúa |
| --- | ---: | --- |
| Utilidad | 25 % | Resuelve una necesidad real y concreta para el público objetivo. |
| Mantenimiento | 20 % | Actividad, versiones, soporte y seguridad; una utilidad estable puede justificarse sin cambios frecuentes. |
| Privacidad | 15 % | Minimización de datos, transparencia, permisos y telemetría. |
| Nivel gratuito | 25 % | La función principal es gratuita de forma permanente; se penalizan límites que obligan a pagar. |
| Diferenciación | 15 % | Aporta algo claro frente a fichas ya existentes; se penaliza el solapamiento superficial. |

La nota ponderada se calcula como suma de cada puntuación multiplicada por su peso. Para aprobar se exige una nota mínima de **3,5/5** y ninguna nota inferior a **3/5** en mantenimiento, privacidad o nivel gratuito. Una buena media no compensa una licencia dudosa, un instalador inseguro o una función básica bloqueada tras un pago: esos casos requieren rechazo o investigación adicional.

## Evidencias obligatorias para decidir

- Web del desarrollador y página de descarga oficial.
- Repositorio y licencia primaria cuando sea software libre.
- Modelo económico actual, funciones gratuitas y límites de pago.
- Compatibilidad y requisitos reales para Windows (y otras plataformas si procede).
- Fecha de revisión, notas y motivo de la decisión.
- Comprobación de duplicados exactos contra el inventario; los solapamientos funcionales se evalúan manualmente y se explican en las notas.

La URL oficial registrada es una pista de investigación, no una prueba automática de mantenimiento, licencia o seguridad. Los validadores locales comprueban estructura, duplicados exactos, inventario y coherencia de puntuaciones; no simulan una auditoría humana ni garantizan que una web siga activa. El registro también agrupa solapamientos funcionales conocidos mediante `overlapGroup`, documenta diferencias en `overlapNotes` y enlaza alternativas ya catalogadas mediante `relatedCatalogSlugs`. Esto no decide automáticamente que dos herramientas sean duplicadas: obliga a justificar por qué cada una merece una ficha.

## Orden de trabajo recomendado

1. Investigar primero las candidatas con mayor utilidad y diferenciación potencial.
2. Completar puntuaciones y evidencias; pasar a `researched`.
3. Aprobar solo las que superen los umbrales y el criterio de software libre/gratuito.
4. Crear fichas por lotes pequeños, con fuentes oficiales y activos legítimos.
5. Tras cada lote, validar catálogo, árbol, inventario, logos, enlaces y E2E.
