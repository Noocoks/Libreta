<div align="center">

# LIBRETA

### // PERSONAL TECHNICAL KNOWLEDGE BASE

**Investigar. Aprender. Experimentar. Documentar.**

Una base de conocimiento técnica, modular y en evolución continua. Libreta reúne documentación práctica, recursos de aprendizaje, herramientas, procedimientos y laboratorios en un único espacio, con especial atención a la ciberseguridad, el desarrollo y la tecnología.

<p>
  <a href="https://noocoks.github.io/Libreta/">
    <img src="https://img.shields.io/badge/ABRIR-LIBRETA-0D1117?style=for-the-badge&labelColor=790018" alt="Abrir Libreta"/>
  </a>
  <a href="https://noocoks.github.io/Libreta/wiki.html">
    <img src="https://img.shields.io/badge/EXPLORAR-WIKI-0D1117?style=for-the-badge&labelColor=790018" alt="Explorar la wiki"/>
  </a>
  <a href="https://github.com/Noocoks/Libreta">
    <img src="https://img.shields.io/badge/VER-REPOSITORIO-0D1117?style=for-the-badge&labelColor=790018" alt="Ver repositorio"/>
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/STATUS-ACTIVE-0D1117?style=flat-square&labelColor=790018" alt="Estado activo"/>
  <img src="https://img.shields.io/badge/STACK-HTML%20·%20CSS%20·%20JS-0D1117?style=flat-square&labelColor=790018" alt="Stack tecnológico"/>
  <img src="https://img.shields.io/badge/APPLICATIONS-231-0D1117?style=flat-square&labelColor=790018" alt="231 aplicaciones"/>
  <img src="https://img.shields.io/badge/CATEGORIES-28-0D1117?style=flat-square&labelColor=790018" alt="28 categorías"/>
  <img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FNoocoks%2FLibreta%2Fmaster%2Fres%2Fjson%2Fproject-stats.json&query=%24.total_files&label=COUNTED%20FILES&style=flat-square&labelColor=790018&color=0D1117" alt="Archivos contabilizados"/>
  <img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FNoocoks%2FLibreta%2Fmaster%2Fres%2Fjson%2Fproject-stats.json&query=%24.total_lines&label=NONEMPTY%20CONTENT%20LINES&style=flat-square&labelColor=790018&color=0D1117" alt="Líneas no vacías"/>
</p>

<p>
  <a href="https://github.com/Noocoks/Libreta/actions/workflows/quality-checks.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/Noocoks/Libreta/quality-checks.yml?branch=master&style=flat-square&label=QUALITY&labelColor=790018&color=0D1117" alt="Quality checks"/>
  </a>
  <a href="https://github.com/Noocoks/Libreta/actions/workflows/e2e-tests.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/Noocoks/Libreta/e2e-tests.yml?branch=master&style=flat-square&label=E2E&labelColor=790018&color=0D1117" alt="End-to-end tests"/>
  </a>
  <a href="https://github.com/Noocoks/Libreta/actions/workflows/codeql.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/Noocoks/Libreta/codeql.yml?branch=master&style=flat-square&label=CODEQL&labelColor=790018&color=0D1117" alt="CodeQL"/>
  </a>
</p>

</div>

---

## Normas para agentes de IA

Antes de trabajar, cualquier agente debe leer [AGENTS.md](AGENTS.md) y las instrucciones de los directorios afectados. La actualización de los Markdown relacionados con cada cambio es obligatoria; consulta la [política de actualización documental](docs/documentation-update-policy.md). AGENTS.md solo puede modificarse con consentimiento explícito del propietario.

---

## 00 / ÍNDICE

- [01 — Qué es Libreta](#01--qué-es-libreta)
- [02 — Explorar el contenido](#02--explorar-el-contenido)
- [03 — Biblioteca de aplicaciones](#03--biblioteca-de-aplicaciones)
- [04 — Arquitectura](#04--arquitectura)
- [05 — Calidad, pruebas y seguridad](#05--calidad-pruebas-y-seguridad)
- [06 — Automatización y métricas](#06--automatización-y-métricas)
- [07 — Desarrollo local](#07--desarrollo-local)
- [08 — Criterios editoriales](#08--criterios-editoriales)
- [09 — Estado y siguientes pasos](#09--estado-y-siguientes-pasos)

## 01 / QUÉ ES LIBRETA

Libreta es una **wiki técnica estática**, diseñada para documentar conocimiento de forma organizada y poder ampliarlo sin depender de un CMS, una base de datos o servicios externos en tiempo de ejecución.

El proyecto combina dos objetivos:

1. **Base de conocimiento:** conservar apuntes, guías, procedimientos y referencias técnicas que puedan consultarse y actualizarse.
2. **Biblioteca práctica:** reunir aplicaciones útiles con fichas individuales, fuentes oficiales, compatibilidad, límites y criterios de licencia claros.

No es un manual cerrado ni un catálogo comercial. El contenido evoluciona con el aprendizaje, las pruebas y la investigación. Se priorizan la utilidad real, la claridad, la trazabilidad de las fuentes y el mantenimiento a largo plazo.

### Principios del proyecto

- **Estático y ligero:** HTML, CSS, JavaScript y datos JSON.
- **Modular:** contenido, navegación, estilos, lógica, validadores y automatizaciones separados por responsabilidad.
- **Consultable:** buscador, árboles de navegación, filtros, relaciones y enlaces contextuales.
- **Verificable:** fuentes primarias, fechas de revisión y validaciones automáticas.
- **Seguro por diseño:** políticas restrictivas, validación de recursos y mínimo privilegio en CI.
- **Responsive:** interfaz adaptable a escritorio, tablet y móvil.
- **Sin dependencias innecesarias:** no se introduce una plataforma compleja cuando una solución estática resuelve el problema.

### Regla de oro: FRP

**Fácil, Rápido y Práctico.** La regla que guía las decisiones de diseño y desarrollo de Libreta.

FRP no significa hacer las cosas deprisa, de cualquier manera o con calidad mediocre. Significa conseguir resultados excelentes sin añadir complejidad innecesaria:

- **Fácil:** soluciones claras para quien desarrolla y sencillas de entender para quien utiliza Libreta, aunque no tenga conocimientos técnicos.
- **Rápido:** procesos directos, herramientas adecuadas y automatización útil; evitar pasos y trabajo que no aportan valor.
- **Práctico:** centrarse en necesidades reales, elegir la solución más simple que cumpla bien el objetivo y mantenerla fácil de evolucionar.

La meta es que Libreta sea espectacular por lo que ofrece y por cómo funciona, no por lo complicada que sea su implementación. **Si dos soluciones consiguen el mismo resultado, preferimos la más sencilla de desarrollar, mantener y utilizar.**

## 02 / EXPLORAR EL CONTENIDO

La información se organiza en árboles y espacios especializados para que cada área pueda crecer sin mezclar contenidos que cumplen funciones distintas.

| Espacio | Qué contiene |
|---|---|
| **Ciberseguridad** | Reconocimiento, redes, OSINT, auditoría, análisis y prácticas de seguridad. |
| **Android** | ADB, Fastboot, herramientas, sistemas, personalización y procedimientos. |
| **Inteligencia artificial** | Modelos, APIs, asistentes, integración y automatización. |
| **Diccionario** | 113 conceptos técnicos registrados; 8 cuentan con artículos desarrollados y fuentes técnicas. |
| **Biblioteca de aplicaciones** | Catálogo general de software organizado por sectores y casos de uso. |
| **Modding** | Recursos, herramientas y documentación específica de modificación y personalización. |

### Navegación y consulta

- Árboles de navegación independientes para los distintos espacios.
- Búsqueda integrada con normalización de acentos y caracteres especiales.
- Filtros y facetas para acotar el ámbito de búsqueda.
- Migas de pan, historial, enlaces internos y contenido relacionado.
- Diccionario con conceptos, alias y referencias a artículos.
- Paneles y secciones plegables para reducir ruido visual.
- Interfaz adaptable a distintos tamaños de pantalla.
- Controles de bloques de código para copiar contenido y mostrar u ocultar numeración de líneas.

El árbol principal, el de la Biblioteca y el de Modding se mantienen como datos JSON independientes. Así, la navegación no depende de una lista rígida escrita dentro de cada página.

## 03 / BIBLIOTECA DE APLICACIONES

**231 aplicaciones · 28 categorías · 119 candidatas registradas**

La Biblioteca es uno de los espacios que más ha crecido recientemente. No pretende limitarse a herramientas de ciberseguridad: reúne software general de escritorio, con especial atención a Windows, para productividad, desarrollo, creatividad, mantenimiento, personalización, comunicación, juegos y otros usos cotidianos.

**[Abrir la Biblioteca de aplicaciones](https://noocoks.github.io/Libreta/subpags/software/apps/index.html)**

### Qué ofrece

- Índice general compacto y organizado por categorías.
- Tarjetas enlazadas a fichas técnicas individuales.
- Identidad visual e iconografía propia para las aplicaciones.
- Inventario maestro alfabético y comprobación de paridad con el catálogo.
- Clasificación por sector, público objetivo y utilidad real.
- Información sobre funciones, instalación, compatibilidad, privacidad y limitaciones.
- Separación entre aplicaciones generales y herramientas de ciberseguridad.

Una aplicación no tiene que ser enorme para merecer una ficha: también se consideran pequeñas utilidades que mejoran la productividad, la accesibilidad, la comodidad o la experiencia de uso.

### Criterio de selección

La prioridad editorial es el software libre y las alternativas gratuitas que resuelvan necesidades reales:

1. **Software libre / código abierto:** prioridad cuando el proyecto y su licencia están confirmados.
2. **Freeware:** válido si las funciones esenciales son gratuitas de forma permanente.
3. **Freemium:** se incluye cuando la modalidad gratuita resulta útil por sí misma y sus límites quedan explicados.
4. **De pago o prueba temporal:** se excluye por defecto, salvo que exista una razón excepcional y documentada.

No se equipara «gratis» con «código abierto». También se distinguen el programa principal, sus servicios en la nube, complementos y funciones de pago.

### Registro de candidatas

Las nuevas incorporaciones pasan por un registro de investigación antes de convertirse en fichas. Actualmente contiene **119 entradas**: 115 aplicaciones implementadas y 4 candidatas ya catalogadas.

La evaluación pondera:

| Criterio | Peso |
|---|---:|
| Utilidad | 25 % |
| Mantenimiento | 20 % |
| Privacidad | 15 % |
| Calidad de la modalidad gratuita | 25 % |
| Diferenciación frente al catálogo | 15 % |

La aprobación exige una puntuación mínima de **3,5/5** y un mínimo de **3/5** en mantenimiento, privacidad y nivel gratuito. También se revisan duplicados, solapamientos funcionales y alternativas ya documentadas.

Estados editoriales: pending-research, researched, approved, rejected y already-in-catalog.

### Licencias: datos separados y transparentes

El esquema de auditoría de licencias está en su **versión 3**. Separa conceptos que no deben confundirse:

- **licenseStatus:** si la licencia se ha investigado y verificado.
- **licenseType:** naturaleza de la licencia (código abierto, propietaria, código disponible o desconocida).
- **licenseSpdx:** identificador SPDX cuando se ha confirmado.
- **licenseRepository:** repositorio principal utilizado como referencia.
- **pricingModel:** modelo económico (gratuito, freemium, de pago, suscripción, prueba o desconocido).

**Estado registrado a 25 de diciembre de 2026:** las 231 aplicaciones del inventario tienen sus metadatos de licencia verificados; no quedan registros de licencia pendientes. La clasificación distingue software de código abierto y propietario, así como modalidades gratuitas y freemium. La verificación de licencia es independiente de la revisión editorial de cada ficha: el registro identifica qué se ha comprobado y enlaza las fuentes que respaldan la clasificación.

### Plantilla y validación

Las fichas siguen una plantilla editorial común, adaptable cuando un apartado no aporta valor. El validador comprueba la coherencia entre el catálogo, las fichas, el árbol, el inventario, el mapa de iconos, los metadatos y los recursos SVG.

Portmaster, por ejemplo, se trata como una aplicación general de control de conexiones y firewall, no como una herramienta de hacking ético o pentesting.

## 04 / ARQUITECTURA

Libreta mantiene una arquitectura estática y modular. La separación de responsabilidades permite añadir contenido y herramientas de mantenimiento sin convertir la portada o la wiki en archivos monolíticos.

~~~text
.
├── .github/
│   └── workflows/       # CI, E2E, CodeQL y automatizaciones
├── docs/                # Criterios editoriales, auditorías y documentación
├── images/
│   └── apps/            # Iconos e inventario de aplicaciones
├── res/
│   ├── css/             # Estilos modulares
│   ├── js/              # Navegación, búsqueda e interacción
│   └── json/            # Árboles, catálogo y datos estructurados
├── scripts/             # Validadores y tareas de mantenimiento
├── subpags/             # Contenido documental y fichas
├── tests/
│   ├── e2e/             # Servidor local y pruebas Playwright
│   └── unit/            # Pruebas unitarias
├── Template/            # Plantillas de contenido
├── index.html           # Landing de entrada
├── wiki.html            # Interfaz principal de la wiki
├── playwright.config.js
├── package.json
└── README.md
~~~

### Capa visual

El CSS se mantiene dividido por responsabilidades y se carga desde un punto de entrada común. La identidad visual combina una portada editorial con profundidad 3D y glitch carmesí selectivo, y páginas interiores más contenidas para lectura prolongada. Las hojas base y de componentes conservan estructura y comportamiento; `home.css` define la composición de portada, `motion.css` centraliza las animaciones y `theme.css` aplica el acabado visual común. `res/js/visual-engine.js` coordina los estados de puntero y foco mediante delegación de eventos. El shell de la wiki y la portada lo cargan directamente; los documentos interiores reutilizan `page.js` como punto común, que carga el motor visual una sola vez en cada documento, también dentro del iframe. Así no es necesario añadir una etiqueta de script a cada ficha o página. La capa CSS representa esos estados sin listeners por elemento y también cubre nodos generados dinámicamente. Los efectos hover se reservan a dispositivos con puntero compatible y no son necesarios para descubrir acciones en pantallas táctiles. Las transformaciones 3D y sus animaciones se coordinan para no sobrescriberse. La paleta decorativa se limita a negro, carbón, grises, blanco y rojo carmesí, con prioridad para legibilidad y contraste.

### Datos y navegación

Los archivos JSON mantienen los árboles, el glosario, la auditoría de aplicaciones y las estadísticas. Los scripts de interfaz consumen esos datos para generar navegación, filtros, relaciones y vistas sin duplicar manualmente la misma información en varios lugares. El proxy de metadatos de la Biblioteca consulta las fichas en lotes concurrentes acotados para evitar una larga cadena de solicitudes secuenciales o una descarga masiva sin límite.

### Seguridad de recursos

- La validación de SVG limita el tamaño y rechaza elementos activos, eventos inline y referencias externas no permitidas.
- Se revisan referencias CSS y funciones url() en los SVG.
- Las fichas se mantienen como documentos estáticos y los enlaces externos se tratan de forma explícita.
- Los metadatos de licencia se validan antes de aceptarse en el catálogo.
- Los validadores detectan incoherencias entre índices, árboles, inventarios y ficheros reales.

## 05 / CALIDAD, PRUEBAS Y SEGURIDAD

La automatización ha pasado a ser una parte central del mantenimiento. Los cambios no dependen únicamente de una revisión visual: se ejecutan comprobaciones de estructura, datos, sintaxis, seguridad y comportamiento.

### Quality checks

El workflow quality-checks.yml valida, entre otras cosas:

- Auditoría de dependencias npm.
- Sintaxis de todos los archivos JSON.
- Rutas del árbol, enlaces locales y sintaxis Python.
- Conceptos, alias y referencias del Diccionario.
- Registro y puntuación de candidatas de la Biblioteca.
- Plantilla editorial de fichas.
- Orden y paridad del inventario de aplicaciones.
- Catálogo, árbol, metadatos de licencia e iconografía SVG.
- Recursos CSS y fragmentos HTML.
- Sintaxis JavaScript.
- Pruebas unitarias de Python.
- Workflows de GitHub Actions mediante Actionlint.
- Revisión de seguridad de workflows mediante zizmor.

### Pruebas E2E

Playwright ejecuta la batería completa en tres motores. La cobertura responsive no se consigue repitiendo toda la suite con un viewport móvil fijo: las pruebas específicas ajustan explícitamente sus dimensiones y se ejecutan en cada motor.

| Motor | Cobertura |
|---|---|
| Chromium | Suite completa + breakpoints responsive |
| Firefox | Suite completa + breakpoints responsive |
| WebKit | Suite completa + breakpoints responsive |

La batería comprueba interacciones de la interfaz, navegación, búsqueda, comportamiento responsive y componentes documentales. Los recorridos estructurales extensos emulan movimiento reducido cuando el desplazamiento animado no forma parte de lo que se está validando; las pruebas específicas de movimiento mantienen sus propias comprobaciones. Los diagnósticos de Playwright se conservan como artefactos cuando el workflow se ejecuta.

Los tres motores se ejecutan en jobs paralelos, con entornos ajustados a cada navegador. Chromium y Firefox usan runners Ubuntu e instalan únicamente su navegador mediante `npx playwright install chromium` y `npx playwright install firefox`. WebKit se ejecuta en la imagen oficial `mcr.microsoft.com/playwright:v1.66.1-noble`, que ya incluye WebKit y sus bibliotecas nativas; así se evita descargar dependencias del sistema mediante apt-get. La batería completa se ejecuta una vez por motor. Los breakpoints responsive se prueban como casos explícitos dentro de esa misma batería, sin duplicar toda la suite en un segundo viewport.

Las pruebas de navegador se complementan con una fase previa de regresión: sintaxis JavaScript y pruebas unitarias. La portada comprueba que el titular y las cuatro tarjetas 3D caben en 320, 360, 375, 380, 390, 600, 768, 1024 y 1366 px; el selector de facetas también verifica que no se desborde en anchos móviles estrechos.

#### Principios de diseño de las pruebas

- **Fuentes de verdad:** árboles JSON, inventario y auditoría documental son la referencia. Las pruebas comparan la interfaz con esos datos, en lugar de copiar nombres, cantidades o etiquetas que puedan cambiar.
- **Invariantes y relaciones:** se comprueban jerarquías, rutas, identificadores únicos, correspondencia entre catálogo e inventario, metadatos completos, coherencia entre fuentes y recursos cargados.
- **Selectores estables:** se priorizan identificadores semánticos y atributos como `data-path`, `data-facet` y `data-concept-id`. El texto visible se obtiene de la fuente de datos cuando forma parte de la comprobación.
- **Esperas observables:** se espera a que se cumplan estados reales de la interfaz. No se usan pausas fijas ni clics forzados para ocultar carreras, elementos bloqueados o problemas de interacción.
- **Pruebas exactas con criterio:** se reservan para contratos que no deben variar, seguridad, accesibilidad, rutas críticas y algunos recorridos representativos. Un cambio editorial no debe romper pruebas que verifican estructura o comportamiento.
- **Cobertura completa donde corresponde:** los validadores inspeccionan todas las fichas y sus metadatos; E2E comprueba los recorridos y comportamientos del usuario sin abrir innecesariamente cada página en un navegador.

Una prueba debe fallar ante una relación rota, un dato obligatorio ausente, una ruta inválida o una interacción defectuosa; no por cambiar una etiqueta que procede correctamente de su fuente.

### Seguridad automatizada

- **CodeQL:** análisis estático del código.
- **npm audit:** revisión de vulnerabilidades de dependencias.
- **Actionlint:** validación de workflows.
- **zizmor:** auditoría de seguridad de GitHub Actions.
- **Validadores propios:** comprobaciones de estructura, rutas, recursos, licencias, inventarios y datos.

Los workflows parten de permisos globales vacíos y conceden a cada job únicamente los permisos que necesita. Las acciones de terceros se fijan a referencias inmutables en los workflows principales.

### Interacción, teclado y revisión manual

Las comprobaciones automatizadas cubren estructura, nombres y estados de controles, foco y comportamiento responsive. La lista de revisión manual se centra en recorridos reales con teclado, visibilidad del foco, orden de navegación, zoom, lectura visual y estados de la interfaz.

## 06 / AUTOMATIZACIÓN Y MÉTRICAS

### Estadísticas del proyecto

El proyecto genera estadísticas de forma automática mediante GitHub Actions. El script recorre los formatos incluidos, cuenta líneas no vacías y actualiza res/json/project-stats.json cuando detecta cambios.

El JSON es la fuente de verdad para el número de archivos, las líneas contabilizadas y el desglose por lenguaje. El README muestra esos dos totales mediante badges dinámicos para evitar mantener cifras duplicadas que se quedarían obsoletas al crecer el repositorio.

El recuento incluye comentarios y excluye líneas vacías. Abarca los formatos textuales admitidos por el generador (HTML, CSS, JavaScript, JSON, Python, TXT y Markdown), por lo que mide el volumen de contenido contabilizado —código, datos y documentación—, no solo código fuente ni calidad.

- [Workflow de estadísticas](https://github.com/Noocoks/Libreta/actions/workflows/project-stats.yml)
- [Datos generados y desglose por lenguaje](https://github.com/Noocoks/Libreta/blob/master/res/json/project-stats.json)

### Auditoría documental

El ciclo editorial común a todos los espacios está definido en [Mantenimiento documental](docs/documentation-maintenance.md): permite mantener contenido activo, estable, cerrado o retirado sin revisiones rutinarias innecesarias. Existe una automatización mensual que genera una cola de revisión y un resumen en GitHub Actions. El análisis detecta, entre otros puntos, fichas sin fecha válida, revisiones con más de seis meses, rutas ausentes, fuentes no válidas, repositorios archivados y licencias pendientes. El proceso es de solo lectura: no modifica ni elimina fichas. Los avisos requieren evaluación humana y no equivalen por sí solos a un fallo confirmado. Consulta [el procedimiento de mantenimiento](docs/GUIA_BIBLIOTECA_APLICACIONES.md#ciclo-de-mantenimiento) y el [auditor documental](scripts/audit_documentation.py).

## 07 / DESARROLLO LOCAL

### Requisitos

- Git.
- Node.js compatible con Playwright (Node 22 o superior recomendado).
- Python 3 para ejecutar las pruebas unitarias.
- Navegadores de Playwright para ejecutar E2E en local.

### Preparar el proyecto

~~~bash
git clone https://github.com/Noocoks/Libreta.git
cd Libreta
npm ci
~~~

### Ejecutar pruebas

~~~bash
# Pruebas unitarias
python -m unittest discover -s tests/unit -v

# Todos los proyectos E2E
npx playwright install
npm run test:e2e

# Breakpoints responsive compartidos por Chromium y Firefox
npm run test:e2e:responsive

# Variante responsive específica de WebKit
npx playwright test tests/e2e/specs/responsive.webkit.spec.js --project=WebKit

# Un motor concreto
npm run test:e2e:firefox
npm run test:e2e:chromium
npm run test:e2e:webkit

# Ver el informe HTML
npm run test:e2e:report
~~~

El servidor de pruebas se inicia automáticamente mediante Playwright. Utiliza tests/e2e/server.js, reproduce el prefijo /Libreta/ de GitHub Pages y aplica únicamente en memoria la excepción CSP necesaria para probar los documentos embebidos. No modifica las políticas ni los archivos publicados.

### Validaciones individuales

Los scripts de scripts/ permiten ejecutar por separado los validadores de proyecto, glosario, candidatas, plantilla, inventario, catálogo y recursos. El workflow de calidad los ejecuta como conjunto para evitar que una modificación deje índices o datos desincronizados.

## 08 / CRITERIOS EDITORIALES

Para mantener una base útil y fiable:

- Priorizar documentación oficial, repositorios y notas de versión.
- Añadir fecha de revisión cuando la información pueda cambiar.
- Diferenciar hechos confirmados, recomendaciones y observaciones.
- No inventar compatibilidad, licencias, precios, funciones o requisitos.
- No confundir la revisión editorial de una ficha con la verificación de su licencia.
- Evitar fichas duplicadas y justificar los solapamientos funcionales.
- No mantener apartados vacíos solo por seguir una plantilla.
- Separar las herramientas de ciberseguridad del catálogo general cuando su finalidad sea distinta.
- Documentar prácticas de seguridad para entornos propios o expresamente autorizados.
- Mantener los validadores alineados con la estructura real del proyecto.

## 09 / ESTADO Y SIGUIENTES PASOS

Libreta ha evolucionado desde una wiki de apuntes hacia un sistema documental más amplio: navegación por espacios, Diccionario, Biblioteca de aplicaciones, fichas individuales, inventarios, criterios de selección, auditorías de licencia y una cadena de validación automatizada.

Las prioridades de mantenimiento son:

1. Investigar y aprobar candidatas antes de crear nuevas fichas.
2. Mantener la verificación de licencias al día y revisar cualquier cambio mediante fuentes primarias.
3. Mantener los validadores alineados con los esquemas y la arquitectura reales.
4. Revisar periódicamente enlaces, compatibilidad, precios, funciones y estado de los proyectos.
5. Medir rendimiento y experiencia con datos reproducibles antes de optimizar.
6. Reducir tiempos de CI sin eliminar cobertura ni ocultar fallos.

---

<div align="center">

### LEARN · BUILD · TEST · DOCUMENT

<sub>Una base de conocimiento viva. Un proyecto en constante evolución.</sub>

</div>
