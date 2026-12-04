# Registro editorial documental

## Objetivo

Disponer de un inventario único y consultable de las páginas de Libreta y de su estado editorial, sin duplicar los datos que ya mantienen los árboles, el Diccionario o la auditoría de aplicaciones.

El registro editorial no sustituye las fuentes de verdad existentes. Añade únicamente decisiones editoriales que hoy no están representadas de forma estructurada.

## Fuentes de verdad

| Área | Fuente principal | Datos que aporta |
|---|---|---|
| Índice (Ciberseguridad, Android e IA) | `res/json/tree.json` | Rutas, jerarquía y etiquetas de navegación |
| Biblioteca | `res/json/library-tree.json` | Rutas, jerarquía y categorías |
| Biblioteca (verificación técnica) | `res/json/application-audit.json` | Ruta de ficha, `lastVerified`, fuentes, repositorio y licencia |
| Diccionario | `res/json/glossary.json` | Identificador del concepto, término, nivel y ruta del artículo |
| Modding | `res/json/modding-tree.json` | Rutas, jerarquía y etiquetas |

El inventario también recorre las páginas HTML reales bajo `subpags/`. Así puede mostrar el contenido existente aunque todavía no tenga metadatos editoriales. Las fuentes estructuradas siguen siendo responsables de la navegación y de los datos propios de cada área.

## Separación de estados

No se reutiliza el campo técnico `status` de la auditoría de aplicaciones. Tampoco se cambia el significado de `lastVerified`.

- `lastVerified`: cuándo se verificaron hechos técnicos de una aplicación.
- `lastEditorialReview`: cuándo se revisó editorialmente la explicación.
- `status`: estado del ciclo editorial (`draft`, `active`, `stable`, `closed` o `retired`).

Una página sin entrada en el registro se presenta como `unclassified`; no se le asigna un estado por inferencia. Las fechas no se generan automáticamente ni se actualizan por ejecutar el auditor.

## Registro mínimo

`res/json/documentation-status.json` contiene solo excepciones y metadatos editoriales:

- `path`: ruta relativa única de una página existente.
- `status`: estado editorial.
- `lastEditorialReview`: fecha ISO opcional, registrada tras una revisión humana real.
- `reason`: motivo obligatorio para `closed` y `retired`.
- `notes`: contexto editorial opcional.

No se copian títulos, categorías, etiquetas, enlaces ni fuentes. Esos datos se obtienen de sus registros actuales.

## Inventario y auditoría

`scripts/audit_documentation_registry.py` combina las fuentes anteriores y el registro editorial para producir un informe por página, con totales por área y estado. Su ejecución es de solo lectura y admite salida JSON mediante `--json`.

La validación detecta rutas inexistentes, entradas duplicadas, estados no permitidos, fechas inválidas y cierres o retiradas sin justificación. Que una página esté sin clasificar es un dato visible del inventario, no un error que impida publicar: la clasificación se realizará progresivamente y nunca se inventará para satisfacer una métrica.

## Evolución por fases

1. **Fundación:** inventario general, esquema editorial mínimo y validación local.
2. **Diccionario:** clasificar conceptos y artículos usando `glossary.json`, sin duplicar sus definiciones.
3. **Biblioteca:** integrar el estado editorial con la auditoría técnica existente, conservando ambas dimensiones.
4. **Modding:** clasificar sistemas, herramientas y guías a partir de `modding-tree.json`.
5. **Índice:** clasificar contenido de Ciberseguridad, Android e IA desde `tree.json`.

La interfaz de consulta y los avisos de mantenimiento se abordarán cuando los datos estén integrados y sean fiables. No se marcará contenido como cerrado sin revisión de su contenido y sus fuentes.
