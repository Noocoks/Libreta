# Registro documental general

## Objetivo y principios

El registro permite conocer qué documentación existe, su estado editorial, cuándo se revisó, qué fuentes respaldan la información y qué incidencias requieren atención. Se apoya en las fuentes de verdad actuales de Libreta y evita duplicar títulos, categorías, rutas o datos técnicos.

El sistema es de solo lectura. Detecta, agrupa y prioriza señales; nunca edita páginas, inventa fechas, cambia licencias, cierra documentos ni elimina contenido. Los avisos automáticos son indicios que deben confirmarse antes de tomar decisiones editoriales.

## Fuentes de verdad

| Área | Fuente principal | Datos que aporta |
|---|---|---|
| Índice (Ciberseguridad, Android e IA) | `res/json/tree.json` | Rutas, jerarquía y etiquetas |
| Biblioteca | `res/json/library-tree.json` | Rutas, jerarquía y categorías |
| Biblioteca (verificación técnica) | `res/json/application-audit.json` | Fuentes, `lastVerified`, repositorio y licencia |
| Diccionario | `res/json/glossary.json` | Identificador, término, nivel y ruta del artículo |
| Modding | `res/json/modding-tree.json` | Rutas, jerarquía y etiquetas |
| Contenido físico | HTML bajo `subpags/` | Existencia real de las páginas |

## Dimensiones independientes

- **Estado editorial:** `draft`, `active`, `stable`, `closed` o `retired`.
- **Revisión editorial:** `lastEditorialReview`, registrada solo tras una revisión humana terminada.
- **Verificación técnica:** en aplicaciones se reutiliza `lastVerified` de la auditoría existente; para otras páginas puede registrarse `lastTechnicalVerification`. No se confunden ambas fechas.
- **Procedencia:** las fuentes añadidas al registro indican URL y tipo: `official-primary`, `technical-documentation`, `verified-secondary` o `unconfirmed`. Esta clasificación expresa la naturaleza y grado de contraste de la fuente, no garantiza por sí sola que cada afirmación esté demostrada.
- **Incidencias:** hallazgos agrupados por código, gravedad y página; no son decisiones editoriales.

Las fuentes de las aplicaciones se obtienen de `application-audit.json`, sin copiarlas al registro general. La Biblioteca está integrada: sus 18 páginas de navegación (portada, catálogo y 16 categorías) se clasifican como `active`; las 107 fichas individuales conservan `application-audit.json` como fuente de verdad para estado técnico, `lastVerified`, fuentes, licencia y modelo económico. El informe expone el estado de esa auditoría por separado mediante `technicalAuditStatus`. Las fichas permanecen `unclassified` en la dimensión editorial hasta una revisión humana; `verified` en la auditoría técnica no equivale a `stable` editorial. No se duplican fuentes ni fechas en el registro general.

El Índice está integrado: sus 44 páginas proceden de `tree.json` (portada general y 43 páginas de Ciberseguridad, Android e IA). Diez portadas/índices se clasifican como `active` y no requieren fuentes técnicas independientes porque su función es organizar la navegación; las 34 fichas restantes registran las referencias oficiales y técnicas ya enlazadas en sus páginas. Todas permanecen `active`, sin fechas de verificación técnica ni estados `stable`/`closed` hasta un contraste individual de sus afirmaciones.

En el Diccionario, las fuentes técnicas de los artículos desarrollados se incorporan al registro general; la portada es una página de navegación derivada de `glossary.json` y no requiere fuentes técnicas independientes. Modding está integrado: sus 19 páginas proceden de `modding-tree.json`; 5 índices de navegación están clasificados como `active` sin exigir fuentes propias, y 14 fichas de sistemas/proyectos están clasificadas como `active` con las referencias oficiales que ya mantienen sus páginas. No se asignan fechas de verificación técnica ni estados `stable` hasta contrastar cada explicación con la documentación vigente. Las dos páginas Android bajo `subpags/android/so/` se atribuyen a Modding porque están incluidas en su árbol.

## Esquema editorial mínimo

`res/json/documentation-status.json` almacena solo metadatos que no existen en otras fuentes:

- `path`: ruta relativa única a una página existente.
- `status`: estado editorial.
- `lastEditorialReview`: fecha ISO opcional, tras revisión humana.
- `lastTechnicalVerification`: fecha ISO opcional para contenido fuera de la auditoría específica de aplicaciones.
- `reason`: motivo obligatorio para `closed` y `retired`.
- `notes`: contexto editorial opcional.
- `sources`: referencias opcionales con `url` HTTPS y tipo de procedencia.

No se duplican nombres, categorías, enlaces de navegación, fuentes ya registradas ni fechas técnicas de aplicaciones.

## Inventario, integridad e incidencias

`scripts/audit_documentation_registry.py` combina las fuentes anteriores y produce un informe por página, totales por área/estado, trazabilidad disponible e incidencias agregadas. Admite salida JSON mediante `--json`.

Controles implementados en esta base:

- Rutas declaradas por árboles e inventarios que no tienen página HTML.
- Páginas HTML que no aparecen en árboles o inventarios conocidos (informativas: pueden ser páginas independientes legítimas).
- Documentos clasificados sin fuentes registradas en el sistema.
- Metadatos editoriales inválidos, fechas futuras, rutas duplicadas o inexistentes, fuentes sin HTTPS o tipos de procedencia no permitidos.
- Separación visible entre fecha de revisión editorial y fecha de verificación técnica.

La validación de enlaces internos y referencias locales sigue correspondiendo a los validadores existentes del proyecto; el registro no duplica esa lógica. Los fallos de enlaces externos, cambios de licencia y repositorios archivados continúan bajo el auditor específico de aplicaciones hasta integrar controles equivalentes en otras áreas.

El informe incluye una cola de incidencias con gravedad:

- **error:** incoherencia estructural confirmable, como una ruta declarada sin archivo.
- **warning:** falta de trazabilidad o dato que requiere contraste.
- **info:** páginas no indexadas que deben clasificarse como independientes o incorporarse a su árbol.

Los hallazgos se agregan en un único informe para evitar una notificación por cada página. Las páginas sin estado editorial siguen siendo `unclassified`; no se fuerzan clasificaciones para mejorar métricas.

## Evolución por fases

1. **Fundación:** inventario, metadatos editoriales, procedencia, verificación diferenciada e integridad básica.
2. **Diccionario:** integrado. Los 113 conceptos siguen teniendo `glossary.json` como fuente de verdad; sus 8 artículos desarrollados cuentan con estado editorial y procedencia técnica en el registro. La portada permanece `active` por su naturaleza de índice. No se asigna una fecha de revisión editorial sin revisión humana.
3. **Biblioteca:** integrada. Las 18 páginas de navegación tienen estado editorial `active`; las 107 fichas reutilizan la auditoría técnica existente y siguen sin clasificación editorial hasta revisión humana.
4. **Modding:** integrado. Sus 19 páginas están clasificadas como `active`; 14 fichas conservan fuentes oficiales y quedan pendientes de contraste técnico individual antes de pasar a `stable` o `closed`.
5. **Índice:** integrado. Sus 44 páginas están clasificadas; las 34 fichas conservan fuentes oficiales/técnicas y quedan pendientes de contraste individual antes de pasar a `stable` o `closed`.
6. **Consulta:** siguiente mejora opcional, cuando el inventario completo haya sido revisado y se decida si un panel/resumen aporta valor real.

La cadencia de revisión depende del riesgo y de la velocidad de cambio. `closed` elimina la revisión editorial periódica, pero no impide reabrir el documento ante una corrección, vulnerabilidad, cambio técnico o fuente contradictoria.
