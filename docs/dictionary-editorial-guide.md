# Guía editorial del Diccionario técnico

## Objetivo

Las fichas desarrolladas deben explicar un concepto con precisión y utilidad práctica, no alcanzar una longitud artificial. La estructura es común en criterios de calidad, pero flexible en apartados: cada artículo incluye únicamente las secciones que aportan información real.

## Estructura recomendada

1. **Identificación y definición** — qué es, para qué sirve y en qué contexto aparece.
2. **Funcionamiento interno** — cómo opera, qué pasos sigue y qué problema resuelve.
3. **Componentes y arquitectura** — piezas, capas, protocolos o mecanismos implicados.
4. **Ejemplo práctico** — comandos, código, configuración o un escenario reproducible cuando proceda.
5. **Seguridad y riesgos** — límites, superficies de ataque, errores frecuentes y mitigaciones.
6. **Relaciones técnicas** — prerrequisitos, mecanismos complementarios y conceptos relacionados.
7. **Referencias** — documentación primaria, especificaciones y fuentes oficiales.

No es obligatorio incluir los siete apartados. La definición sí es imprescindible; el resto se selecciona según el concepto. Evitar secciones vacías, relleno y repetir la misma explicación con otras palabras.

## Criterios de calidad

- Explicar primero el concepto y después introducir siglas o terminología especializada.
- Diferenciar hechos, recomendaciones y ejemplos.
- Usar ejemplos verificables y señalar el sistema, versión o contexto cuando afecte al resultado.
- No presentar una configuración concreta como universal.
- En temas de seguridad, explicar tanto el riesgo como su mitigación y sus límites.
- Preferir diagramas solo cuando aclaren relaciones, flujo o arquitectura; no usarlos como decoración.
- Mantener enlaces a documentación primaria. Si una referencia queda obsoleta, sustituirla tras comprobar la fuente.
- Indicar fecha o versión de referencia cuando la información sea sensible a cambios.
- Mantener los artículos independientes de los resultados de búsqueda de otras facetas: las relaciones son navegación contextual, no una mezcla de ámbitos.

## Relaciones entre conceptos

El glosario conserva `related` como lista de identificadores navegables. Cuando la relación pueda definirse con precisión, `relationTypes` permite clasificarla:

- `prerequisites`: conceptos que conviene conocer antes de comprender o aplicar el actual.
- `complementary`: mecanismos que suelen trabajar junto al concepto, pero resuelven aspectos distintos.
- `related`: relación útil que no encaja en las dos categorías anteriores.

No inferir dependencias por mera proximidad temática. Cada identificador clasificado debe existir también en `related`, y no debe repetirse entre grupos.

## Revisión

Las fichas deben revisarse cuando cambien estándares, versiones, interfaces o recomendaciones de seguridad. La auditoría automática puede detectar antigüedad, rutas y metadatos incompletos; la validez técnica y editorial sigue requiriendo revisión humana.
