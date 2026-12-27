# Revisión manual de interacción y presentación

Esta lista complementa las comprobaciones automatizadas de Libreta. No se debe marcar una revisión como realizada sin haberla ejecutado en navegador.

Las comprobaciones automatizadas de estructura, roles, nombres, estados y atributos siguen formando parte de Quality checks y E2E.

## Navegación por teclado

- [ ] Recorrer portada, wiki, Biblioteca, Diccionario y Modding usando Tab y Mayús+Tab.
- [ ] Confirmar que todos los controles interactivos pueden alcanzarse y activarse con teclado.
- [ ] Comprobar que el foco visible no queda oculto por menús, paneles, diálogos o cabeceras fijas.
- [ ] Abrir y cerrar menús, facetas y paneles; comprobar que el foco no se pierde ni salta a una zona inesperada.
- [ ] Verificar que Escape cierra los elementos que anuncian ese comportamiento.
- [ ] Confirmar que el orden de tabulación sigue el orden visual y lógico.
- [ ] Comprobar que los enlaces y botones se distinguen claramente y no dependen solo del color.

## Búsqueda y estados de interfaz

- [ ] Probar búsquedas con acentos, mayúsculas, siglas, varios términos y consultas sin resultados.
- [ ] Cambiar de faceta y comprobar que el estado se conserva o reinicia según el comportamiento previsto.
- [ ] Probar filtros combinados, limpieza de filtros y resultados vacíos.
- [ ] Comprobar estados de carga y recuperación cuando no se puede cargar un recurso.
- [ ] Verificar que enlaces internos, migas de pan, historial y volver atrás mantienen un destino coherente.

## Biblioteca y fichas

- [ ] Abrir el índice general y varias categorías.
- [ ] Comprobar que cada tarjeta conduce a la ficha correcta.
- [ ] Verificar que filtros, recuentos y categorías coinciden con el contenido visible.
- [ ] Revisar fuentes externas, enlaces de descarga y enlaces a repositorios.
- [ ] Confirmar que las fichas no presentan como verificados datos que siguen pendientes en el registro.

## Código, impresión y controles

- [ ] Copiar bloques de código y comprobar el resultado del botón.
- [ ] Mostrar y ocultar numeración sin desalinear el código.
- [ ] Comprobar bloques largos, líneas extensas y desplazamiento horizontal local.
- [ ] Abrir la vista de impresión/PDF y comprobar que aparece el documento completo.
- [ ] Cancelar la impresión y verificar que el estado original de la página se restaura.

## Identidad visual

- [ ] Confirmar que la paleta decorativa se limita a negro, carbón, grises, blanco y rojo carmesí.
- [ ] Verificar la portada editorial 3D: perspectiva, capas, volumen, sombras y reflejos sin ocultar contenido.
- [ ] Comprobar que el título de la portada no se corta y que las cuatro tarjetas permanecen dentro del viewport a 320, 360, 375, 380, 390, 600, 768, 1024 y 1366 px, especialmente en Firefox.
- [ ] Comprobar que el glitch es selectivo, legible y no produce parpadeos ni interferencias persistentes.
- [ ] Revisar que las páginas interiores conservan la identidad glitch/industrial con intensidad reducida.
- [ ] Confirmar que tarjetas, paneles, menús, bloques técnicos y controles comparten superficies y jerarquía.
- [ ] Verificar que la profundidad visual no depende únicamente de transparencias o brillos.
- [ ] Comprobar contraste, lectura prolongada, selección de texto y enlaces distinguibles sin depender solo del color.

## Hover y respuesta al cursor

- [ ] En escritorio, recorrer portada, árboles, Biblioteca, fichas, Diccionario y paneles con el ratón.
- [ ] Confirmar que el elemento bajo el cursor cambia de tonalidad hacia el carmesí, refuerza bordes y/o iluminación sin perder contraste.
- [ ] Comprobar que tarjetas, controles, enlaces y resúmenes tienen estados hover coherentes y transiciones suaves.
- [ ] Verificar que los enlaces del pie del árbol también muestran un estado hover visible.
- [ ] Confirmar que el hover no es necesario para descubrir acciones en pantallas táctiles y que el foco de teclado conserva un tratamiento equivalente.

## Responsive, movimiento y rendimiento

- [ ] Probar 320, 390, 768, 1024 y 1366 px, además de orientación horizontal.
- [ ] Comprobar zoom del navegador al 200 % y ampliación de texto sin perder controles ni contenido.
- [ ] Verificar ausencia de desbordamiento horizontal global; los bloques de código pueden conservar desplazamiento propio.
- [ ] Comprobar dispositivos táctiles y que los efectos hover no sean necesarios para descubrir acciones.
- [ ] Verificar `prefers-reduced-motion` y ausencia de animaciones esenciales para comprender la interfaz.
- [ ] Revisar fluidez, uso de filtros/backdrop-filter, sombras y transformaciones en equipos modestos.
- [ ] Comprobar que el 3D y glitch no degradan la navegación ni el rendimiento.

## Registro de incidencias

Para cada problema, anotar fecha y commit, página/ruta, navegador/versión, viewport/zoom, pasos de reproducción, resultado esperado/observado y captura o traza cuando ayude.

No marcar una comprobación como correcta si no se ha realizado. Diferenciar claramente entre pruebas automatizadas superadas y revisión manual ejecutada.

## Motor visual compartido

- [ ] Confirmar que `visual-engine.js` se inicializa en la portada, la ventana principal de la wiki, las páginas del iframe y el panel de inicio independiente.
- [ ] Mover el puntero sobre superficies estáticas y nodos creados dinámicamente; comprobar que el realce se delega sin listeners individuales.
- [ ] Verificar que la iluminación ambiental sigue el puntero sin tapar texto, enlaces, controles ni selección de contenido.
- [ ] Comprobar que hover, pressed y focus no alteran las acciones funcionales ni la navegación.
- [ ] Verificar que el motor no se activa con puntero grueso/táctil y que queda inactivo con `prefers-reduced-motion`.
- [ ] Revisar que no se acumulan estados al cambiar de documento en el iframe ni al navegar atrás/adelante.
- [ ] Confirmar que la CSP sigue bloqueando scripts y estilos inline y que el sandbox del iframe no se ha ampliado.
