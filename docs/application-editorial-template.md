# Plantilla editorial de fichas de aplicaciones

## Propósito

Mantener una estructura reconocible y comparable en las fichas de la Biblioteca sin convertirlas en formularios rígidos. La plantilla define el contenido que debe cubrirse; los títulos y apartados pueden adaptarse cuando mejoren la claridad. No se deben conservar secciones vacías.

## Estructura base

### 1. Identificación y resumen

- Nombre exacto del producto y desarrollador o entidad responsable.
- Descripción breve, concreta y neutral: qué hace y para quién resulta útil.
- Categoría principal y público objetivo.
- Sitio oficial y plataformas compatibles, cuando estén confirmados.

### 2. Qué es y cómo funciona

Explicar el propósito, el funcionamiento esencial y el problema que resuelve. Diferenciar las funciones propias de integraciones, complementos o servicios externos.

### 3. Funciones principales

Describir capacidades relevantes y límites de la modalidad gratuita incluida en la Biblioteca. No presentar funciones de pago, pruebas temporales o servicios externos como gratuitos.

### 4. Instalación y configuración

Indicar los canales de descarga confiables, los pasos esenciales y las opciones de configuración útiles. Distinguir instalador, portable, Store y gestores de paquetes; no afirmar que existe una versión portable si no está documentada.

### 5. Compatibilidad y requisitos

Registrar sistemas operativos, arquitecturas, versiones mínimas, dependencias y limitaciones conocidas. Añadir fecha o versión de referencia cuando estos datos puedan cambiar. Si un dato no está confirmado, expresarlo como desconocido en lugar de inferirlo.

### 6. Licencia y distribución

El registro de auditoría usa `licenseStatus` (`verified` o `unverified`) para distinguir una licencia investigada de otra pendiente. `unverified` no equivale a `unknown`: la primera significa que todavía no se ha comprobado; `unknown` significa que la revisión se ha realizado pero no permite clasificarla. Para una licencia verificada, identificar por separado:
- naturaleza de la licencia (`licenseType`: `open-source`, `proprietary`, `source-available` o `unknown`), repetida como `<meta name="application-license-type" content="…">`;
- identificador individual SPDX (`licenseSpdx`) y repositorio principal de referencia (`licenseRepository`), solo cuando estén confirmados; repetir el identificador como `<meta name="application-license-spdx" content="…">`;
- modelo económico (`pricingModel`: `free`, `freemium`, `paid`, `subscription`, `trial` o `unknown`), repetido como `<meta name="application-pricing-model" content="…">`;
- mantener la paridad entre el registro JSON y las metaetiquetas; no declarar `licenseType`, `licenseSpdx` ni `licenseRepository` si `licenseStatus` es `unverified`; si la investigación está completa pero la clasificación no es posible, usar `licenseType: unknown`;
- condiciones o límites de la modalidad gratuita;
- diferencias entre el programa, sus servicios y sus componentes de terceros.

No equiparar «gratuito» con «software libre». Para aplicaciones propietarias, indicar claramente que no se ha identificado una licencia de código abierto.

### 7. Seguridad, privacidad y limitaciones

Explicar permisos, privilegios, tratamiento de datos, conexiones, riesgos de instalación y limitaciones relevantes. Recomendar fuentes de descarga verificables. No atribuir auditorías, firmas o garantías de seguridad que no estén respaldadas por fuentes.

### 8. Fuentes y revisión

Priorizar web oficial, documentación, repositorio y notas de versión del proyecto. Separar fuentes primarias de fuentes secundarias. Registrar la fecha de verificación editorial y revisar los datos sensibles a cambios.

### 9. Alternativas (opcional)

Incluir alternativas reales cuando aporten una comparación útil. Explicar brevemente en qué se diferencian; no añadir nombres solo para completar la sección.

## Apartados opcionales

Según la aplicación, pueden añadirse rendimiento, integración, extensiones, automatización, accesibilidad, resolución de problemas, migración o casos de uso. Deben omitirse cuando no aporten información verificable.

## Reglas editoriales

- La ficha debe permitir decidir si la aplicación encaja en la necesidad del lector antes de instalarla.
- Usar lenguaje preciso, neutral y comprensible; explicar siglas en su primera aparición.
- Separar hechos confirmados, recomendaciones y observaciones.
- No copiar descripciones promocionales como si fueran análisis independiente.
- No inventar versiones, requisitos, licencias, precios, funciones ni compatibilidad.
- Si fuentes fiables discrepan, describir la discrepancia y la fecha de consulta.
- Enlazar a fuentes oficiales con `target="_blank"` y `rel="noopener noreferrer"` cuando corresponda.
- No insertar scripts, estilos inline, recursos remotos innecesarios ni excepciones a CSP.
- Mantener la estructura semántica: un `h1` principal, encabezados jerárquicos y listas para enumeraciones.
- Los apartados no aplicables se omiten; no se sustituyen por «N/A» ni por texto de relleno.

## Esqueleto HTML de referencia

```html
<main class="page application-page" data-cat="software">
  <header class="application-header">
    <p class="application-category">Categoría principal</p>
    <h1>Nombre de la aplicación</h1>
    <p class="library-lead">Resumen verificable de la aplicación.</p>
    <p class="application-audience"><strong>Público objetivo:</strong> perfil concreto.</p>
    <p class="application-audience"><strong>Plataformas:</strong> plataformas confirmadas.</p>
  </header>

  <section class="application-detail-section">
    <h2>Qué es y cómo funciona</h2>
    <p>Descripción y funcionamiento.</p>
  </section>

  <section class="application-detail-section">
    <h2>Funciones principales</h2>
    <ul><li>Función confirmada.</li></ul>
  </section>

  <section class="application-detail-section">
    <h2>Instalación y configuración</h2>
    <p>Canales oficiales y configuración esencial.</p>
  </section>

  <section class="application-detail-section">
    <h2>Compatibilidad y estado</h2>
    <p>Requisitos y fecha o versión de referencia.</p>
  </section>

  <section class="application-detail-section">
    <h2>Licencia y distribución</h2>
    <p>Licencia y modalidad gratuita documentadas por separado.</p>
  </section>

  <section class="application-detail-section">
    <h2>Seguridad, privacidad y limitaciones</h2>
    <p>Riesgos, permisos y límites conocidos.</p>
  </section>

  <section class="application-detail-section">
    <h2>Fuentes oficiales</h2>
    <ul><li><a href="https://example.org/" target="_blank" rel="noopener noreferrer">Documentación oficial</a></li></ul>
  </section>
</main>
```

El esqueleto es orientativo: se pueden añadir, reordenar o renombrar apartados si se conserva la cobertura informativa y la navegación sigue siendo clara.
