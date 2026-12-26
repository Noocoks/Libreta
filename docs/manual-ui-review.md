# Revisión manual de interacción y presentación

Esta lista complementa las comprobaciones automatizadas de Libreta. No se debe marcar una revisión como realizada sin haberla ejecutado en navegador.

## Navegación y controles
- [ ] Recorrer portada, wiki, Biblioteca, Diccionario y Modding con teclado.
- [ ] Comprobar foco visible, orden de tabulación, menús, facetas y paneles.
- [ ] Verificar estados hover, focus, active, disabled, carga, error y vacío.
- [ ] Probar búsquedas, filtros, historial, enlaces internos y volver atrás.
- [ ] Comprobar copia de código, numeración, bloques largos e impresión/PDF.

## Identidad visual
- [ ] Confirmar que la paleta decorativa se limita a negro, carbón, grises, blanco y rojo carmesí.
- [ ] Verificar la portada editorial 3D: perspectiva, capas, volumen, sombras y reflejos sin ocultar contenido.
- [ ] Comprobar que las cuatro tarjetas de la portada permanecen dentro del viewport a 320, 360, 375, 380, 390 y 600 px, especialmente en Firefox.
- [ ] Comprobar que el glitch es selectivo, legible y no produce parpadeos ni interferencias persistentes.
- [ ] Revisar que las páginas interiores conservan la identidad glitch/industrial con intensidad reducida.
- [ ] Confirmar que tarjetas, paneles, menús, bloques técnicos y controles comparten superficies y jerarquía.
- [ ] Verificar que la profundidad visual no depende únicamente de transparencias o brillos.
- [ ] Comprobar contraste, lectura prolongada, selección de texto y enlaces distinguibles sin depender solo del color.

## Responsive, movimiento y rendimiento
- [ ] Probar 320, 390, 768, 1024 y 1366 px, además de orientación horizontal.
- [ ] Probar zoom al 200 % y ampliación de texto.
- [ ] Confirmar ausencia de desbordamiento horizontal global; el código puede conservar scroll propio.
- [ ] Comprobar dispositivos táctiles y que los efectos hover no sean necesarios para descubrir acciones.
- [ ] Verificar `prefers-reduced-motion` y ausencia de animaciones esenciales para comprender la interfaz.
- [ ] Revisar fluidez, uso de filtros/backdrop-filter, sombras y transformaciones en equipos modestos.
- [ ] Comprobar que el 3D y glitch no degradan la navegación ni el rendimiento.

## Registro de incidencias
Para cada problema, anotar fecha y commit, página/ruta, navegador/versión, viewport/zoom, pasos de reproducción, resultado esperado/observado y captura o traza cuando ayude.

Las pruebas automatizadas y la revisión manual deben informarse por separado.
