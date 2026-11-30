# Lista de comprobación manual de accesibilidad

Esta revisión complementa las pruebas Playwright. Las pruebas automatizadas comprueban estructura, atributos ARIA, foco y comportamiento; no sustituyen a una sesión con tecnología de asistencia real.

## Navegación por teclado

- [ ] Recorrer la portada y la wiki usando únicamente Tab, Mayús+Tab, Intro, Espacio y Escape.
- [ ] Confirmar que el foco visible no queda oculto por paneles, menús o diálogos.
- [ ] Abrir y cerrar el selector de facetas y verificar que el foco vuelve al control que lo abrió.
- [ ] Recorrer el árbol, expandir y contraer ramas y activar enlaces sin usar el ratón.
- [ ] Usar el buscador y sus controles de limpieza; comprobar que el estado de resultados se anuncia.
- [ ] Acceder a filtros, tarjetas y fichas de la Biblioteca; comprobar el orden de tabulación.
- [ ] Activar controles de bloques de código y exportación sin perder el foco.

## Lectores de pantalla

Realizar al menos una pasada con NVDA en Windows usando Firefox o Chrome. Cuando sea posible, complementar con VoiceOver en Safari.

- [ ] Confirmar que se anuncian los encabezados y su jerarquía.
- [ ] Identificar correctamente los landmarks principales y las regiones de navegación.
- [ ] Comprobar el nombre, estado expandido/contraído y función de los controles del árbol.
- [ ] Comprobar el nombre y estado del selector de facetas y de su diálogo.
- [ ] Confirmar que el buscador anuncia su ámbito y que los cambios de resultados se comunican mediante regiones vivas.
- [ ] Comprobar etiquetas de campos y filtros, además del resultado de filtros.
- [ ] Verificar que las relaciones del Diccionario tienen nombres comprensibles y no dependen solo del color.
- [ ] Comprobar que los bloques de código se leen como contenido preformateado y que sus botones comunican el resultado de copiar.
- [ ] Confirmar que los mensajes de carga, error y confirmación de impresión se anuncian sin interrumpir innecesariamente.

## Ampliación y presentación

- [ ] Probar zoom del navegador al 200 % en una ventana de escritorio y confirmar ausencia de desplazamiento horizontal para el contenido normal.
- [ ] Probar ampliación de texto al 200 % sin perder controles ni información.
- [ ] Comprobar 320, 390, 768, 1024 y 1366 px, además de orientación horizontal.
- [ ] Verificar contraste, foco visible, enlaces y estados sin depender únicamente del color.

## Registro de revisión

Anotar fecha, navegador, lector de pantalla y versión, incidencias reproducibles y resultado. Una casilla solo se marca después de comprobarla manualmente; no inferir compatibilidad con lectores de pantalla a partir de atributos ARIA.
