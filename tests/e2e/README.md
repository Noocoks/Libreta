# Pruebas E2E de Libreta

Libreta utiliza Playwright para comprobar el comportamiento de la web en Chromium, Firefox y WebKit. La suite combina pruebas funcionales, navegación, seguridad, accesibilidad básica y breakpoints responsive. Las pruebas son herramientas de desarrollo: no se cargan en la web publicada ni forman parte de sus recursos de ejecución.

## Requisitos

- Node.js 22 o compatible.
- Python 3.
- npm.

## Instalación

Desde la raíz del repositorio:

```bash
npm ci
npx playwright install chromium firefox webkit
```

En Linux, para instalar también las dependencias del sistema:

```bash
npx playwright install --with-deps chromium firefox webkit
```

## Ejecutar las pruebas

Ejecutar la suite completa en los tres motores:

```bash
npm run test:e2e
```

Ejecutar un motor concreto:

```bash
npm run test:e2e:chromium
npm run test:e2e:firefox
npm run test:e2e:webkit
```

Ejecutar los breakpoints responsive compartidos por Chromium y Firefox:

```bash
npm run test:e2e:responsive
```

WebKit ejecuta su variante específica `responsive.webkit.spec.js` dentro de la suite WebKit. En CI, WebKit se divide en dos shards para repartir la carga; no son proyectos de navegador distintos.

Abrir el navegador mientras se ejecutan las pruebas:

```bash
npm run test:e2e:headed
```

Consultar el informe HTML de la última ejecución:

```bash
npm run test:e2e:report
```

## Matriz de ejecución

| Proyecto Playwright | Motor | Cobertura |
| --- | --- | --- |
| `Chromium` | Blink | Suite funcional y responsive |
| `Firefox` | Gecko | Suite funcional y responsive |
| `WebKit` | WebKit | Suite funcional y responsive; en CI se reparte en dos shards |

Los breakpoints se prueban mediante cambios explícitos de viewport dentro de los casos correspondientes. No se duplica toda la suite en proyectos móviles independientes. Estas pruebas no representan navegadores instalados en Android o iOS ni una emulación completa de esos sistemas operativos.

## Estructura

- `playwright.config.js`: configuración, proyectos de navegador, servidor local y diagnósticos.
- `tests/e2e/server.js`: servidor local que reproduce el prefijo `/Libreta/` utilizado por GitHub Pages.
- `tests/e2e/helpers/tree.js`: comprobación compartida del árbol y de sus secciones esenciales; evita depender de un número fijo o de la posición de las categorías.
- `tests/e2e/specs/navigation.spec.js` y `navigation.webkit.spec.js`: portada, árbol, navegación por iframe y breadcrumbs.
- `tests/e2e/specs/search.spec.js`: búsqueda, normalización de acentos, limpieza y sincronización de etiquetas.
- `tests/e2e/specs/tree.spec.js`: expansión de ramas, Biblioteca de aplicaciones y Modding.
- `tests/e2e/specs/responsive.spec.js` y `responsive.webkit.spec.js`: viewport estrecho, móvil, tablet, escritorio, orientación horizontal, ampliación de texto y portada.
- `tests/e2e/specs/motion.spec.js`: composición y estados visuales, movimiento reducido y carga del motor común en Ciberseguridad, Diccionario, Modding, Biblioteca y Android.
- El resto de los archivos `*.spec.js` cubre catálogo, facetas, preferencias de lectura, historial, índice dinámico, bloques de código, exportación PDF, carga y seguridad.

## Integración continua

GitHub Actions ejecuta Chromium, Firefox y WebKit en las pull requests dirigidas a `master`, los pushes configurados y las ejecuciones manuales. WebKit usa la imagen oficial `mcr.microsoft.com/playwright:v1.66.1-noble`, alineada con la versión de `@playwright/test`. Si una prueba falla, Playwright conserva capturas, trazas e informes como artefactos durante siete días.

Las pruebas deben comprobar comportamientos visibles y estables. Para las secciones del árbol se usan identificadores semánticos (`data-cat`) y un helper compartido, no posiciones ni cantidades fijas. Al añadir una sección, actualiza el contrato compartido y añade una prueba funcional específica de la nueva navegación.

Una prueba no debe eliminarse, relajarse ni cambiar sus esperas para ocultar un fallo: primero hay que identificar si la causa está en el producto, en el entorno de ejecución o en una expectativa obsoleta.
