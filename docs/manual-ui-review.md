# Revisión manual de interacción y presentación

Esta lista complementa las comprobaciones automatizadas de Libreta. Se centra en recorridos reproducibles con navegador y teclado, comportamiento de la interfaz, legibilidad y adaptación a distintos tamaños de pantalla.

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

## Presentación y responsive

- [ ] Probar 320, 390, 768, 1024 y 1366 px, además de orientación horizontal.
- [ ] Comprobar zoom del navegador al 200 % y ampliación de texto sin perder controles ni contenido.
- [ ] Verificar ausencia de desbordamiento horizontal global; los bloques de código pueden conservar desplazamiento propio.
- [ ] Revisar contraste, jerarquía tipográfica, espaciado, estados hover/focus/active y consistencia visual.
- [ ] Comprobar que las animaciones no dificultan la interacción y respetan la preferencia de movimiento reducido.
- [ ] Comparar la portada, el selector de facetas, los paneles plegables y las tarjetas en escritorio y móvil.
- [ ] Verificar que las superficies elevadas se distinguen del fondo sin depender de brillos o transparencias.
- [ ] Comprobar que los efectos hover son discretos, no desplazan el contenido de forma perceptible y no se aplican a dispositivos táctiles.
- [ ] Revisar que la jerarquía visual conduce primero al título, después al contexto y finalmente a las acciones.
- [ ] Confirmar que los detalles decorativos no compiten con la lectura ni ocultan contenido.

## Registro de incidencias

Para cada problema, anotar:

- Fecha y commit probado.
- Página y ruta.
- Navegador y versión.
- Tamaño de ventana y zoom.
- Pasos exactos para reproducirlo.
- Resultado esperado y resultado observado.
- Captura o traza cuando ayude a reproducirlo.

No marcar una comprobación como correcta si no se ha realizado. Diferenciar claramente entre pruebas automatizadas superadas y revisión manual ejecutada.
