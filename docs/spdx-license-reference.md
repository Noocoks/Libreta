# Referencia inicial de licencias SPDX

## Objetivo

Esta referencia reúne identificadores SPDX habituales para clasificar las licencias de las aplicaciones de la Biblioteca. Es una lista de partida, no una lista cerrada ni una clasificación por popularidad estadística. El validador admite actualmente el subconjunto enumerado en `SUPPORTED_SPDX_LICENSE_IDS`; si una aplicación utiliza otra licencia, se consulta la fuente oficial y se amplía esa lista tras comprobar el identificador en el catálogo SPDX.

Fuente normativa y catálogo completo: https://spdx.org/licenses/  
Versión consultada: SPDX License List 3.28.0 (20-02-2026).

## Licencias permisivas

| Nombre | Identificador SPDX | Uso orientativo |
| --- | --- | --- |
| MIT License | `MIT` | Permisiva, con aviso de copyright y licencia. |
| Microsoft Public License | `MS-PL` | Permisiva, con condiciones de distribución y uso de contribuciones. |
| Apache License 2.0 | `Apache-2.0` | Permisiva; incluye condiciones expresas sobre patentes. |
| BSD 2-Clause | `BSD-2-Clause` | Permisiva, con dos cláusulas. |
| BSD 3-Clause | `BSD-3-Clause` | Permisiva, con cláusula adicional de no promoción. |
| ISC License | `ISC` | Permisiva y breve. |
| BSD Zero Clause | `0BSD` | Permisiva, sin obligación de conservar un aviso de licencia. |
| zlib License | `Zlib` | Permisiva para bibliotecas y código. |
| Boost Software License 1.0 | `BSL-1.0` | Permisiva. |
| The Unlicense | `Unlicense` | Dedicación al dominio público con texto de licencia asociado. |

## Licencias copyleft

| Nombre | Identificador SPDX | Uso orientativo |
| --- | --- | --- |
| GNU GPL v2, solo esa versión | `GPL-2.0-only` | Copyleft fuerte. |
| GNU GPL v2 o posterior | `GPL-2.0-or-later` | Copyleft fuerte; permite optar por versiones posteriores. |
| GNU GPL v3, solo esa versión | `GPL-3.0-only` | Copyleft fuerte. |
| GNU GPL v3 o posterior | `GPL-3.0-or-later` | Copyleft fuerte; permite optar por versiones posteriores. |
| GNU LGPL v2.1, solo esa versión | `LGPL-2.1-only` | Copyleft débil para bibliotecas. |
| GNU LGPL v2.1 o posterior | `LGPL-2.1-or-later` | Copyleft débil para bibliotecas. |
| GNU LGPL v3, solo esa versión | `LGPL-3.0-only` | Copyleft débil para bibliotecas. |
| GNU LGPL v3 o posterior | `LGPL-3.0-or-later` | Copyleft débil para bibliotecas. |
| GNU AGPL v3, solo esa versión | `AGPL-3.0-only` | Copyleft con obligaciones específicas para uso en red. |
| GNU AGPL v3 o posterior | `AGPL-3.0-or-later` | Igual, permitiendo versiones posteriores. |
| Mozilla Public License 2.0 | `MPL-2.0` | Copyleft débil a nivel de archivo. |
| Eclipse Public License 2.0 | `EPL-2.0` | Copyleft débil. |
| Common Development and Distribution License 1.0 | `CDDL-1.0` | Copyleft débil. |
| European Union Public Licence 1.2 | `EUPL-1.2` | Copyleft. |

## Licencias de documentación y recursos

No deben confundirse con la licencia del código de la aplicación. Pueden ser relevantes para manuales, documentación, imágenes, modelos o contenidos distribuidos junto al programa.

| Nombre | Identificador SPDX | Uso orientativo |
| --- | --- | --- |
| Creative Commons Zero 1.0 Universal | `CC0-1.0` | Dedicación al dominio público para obras y recursos. |
| Creative Commons Attribution 4.0 International | `CC-BY-4.0` | Permite reutilización con atribución. |
| GNU Free Documentation License 1.3, solo esa versión | `GFDL-1.3-only` | Documentación bajo copyleft. |
| GNU Free Documentation License 1.3 o posterior | `GFDL-1.3-or-later` | Documentación bajo copyleft. |

## Reglas para registrar una licencia

1. Consultar primero la web oficial, el repositorio oficial, el archivo LICENSE/COPYING o la documentación legal del desarrollador.
2. Registrar el identificador exacto, incluida la versión y la distinción `-only` / `-or-later` cuando corresponda. No sustituirlos por abreviaturas antiguas o ambiguas como `GPL-3.0`, `GPL-2.0+` o `LGPL-3.0+`.
3. El campo `licenseSpdx` admite actualmente un único identificador, no expresiones compuestas. Si el proyecto ofrece varias licencias, no introducir `OR`, `AND` o `WITH` en ese campo: dejarlo pendiente y explicar la situación en la ficha hasta implementar y probar soporte de expresiones SPDX.
4. Si el programa combina componentes con licencias distintas, describirlo en la ficha. No reducir automáticamente todas las dependencias a una única licencia del producto.
5. Separar siempre la licencia del código del modelo de distribución: software libre, freeware, freemium, comercial o propietario no son identificadores SPDX.
6. Si la licencia es propietaria, freeware o un contrato personalizado, no inventar un identificador SPDX ni asignar MIT/GPL por el hecho de que la aplicación sea gratuita. Documentar el modelo y las condiciones en la ficha; dejar `licenseSpdx` sin valor si no existe un identificador aplicable.
7. Si la evidencia es insuficiente o contradictoria, dejar la referencia pendiente de revisión humana. No inferirla a partir de una etiqueta comercial, del instalador, de una licencia de dependencias ni de la respuesta automática de GitHub.
8. Para una licencia no incluida en el catálogo, buscarla en https://spdx.org/licenses/ y comprobar si tiene identificador oficial. Si no existe, mantener la referencia manual y documentar el nombre y la URL de la licencia; no crear un identificador local como si fuera oficial.

## Expresiones y excepciones

SPDX permite expresiones compuestas. Por ejemplo, `MIT OR Apache-2.0` indica alternativas, mientras que `MIT AND Apache-2.0` indica que ambas licencias aplican. Las excepciones se expresan con `WITH`, por ejemplo `GPL-2.0-only WITH Classpath-exception-2.0`. **Libreta todavía no acepta estas expresiones en `licenseSpdx`**: el campo almacena un identificador individual del subconjunto habitual validado. No introducir expresiones hasta que el validador y sus pruebas incorporen formalmente la gramática SPDX.

## Relación con el inventario de Libreta

- `licenseSpdx` es una referencia de licencia de código, no un campo para escribir «gratuito», «open source» o «propietario».
- `licenseRepository` identifica el repositorio principal cuya metadata puede contrastarse automáticamente; debe estar incluido también en `sources`.
- La licencia detectada por GitHub es solo una señal auxiliar. La auditoría compara únicamente cuando la API devuelve un identificador individual reconocido por la lista admitida; valores como `NOASSERTION`, `Other` y etiquetas heredadas como `GPL-2.0` se ignoran para evitar falsos positivos. Cualquier discrepancia se revisa manualmente.
- La ausencia de `licenseSpdx` significa que todavía no existe una línea base confirmada; no significa que la aplicación carezca de licencia.
- La auditoría documental mantiene esos casos en revisión manual y solo compara el identificador cuando existe una referencia confirmada y un `licenseRepository` explícito que identifica el repositorio principal del producto. No compara repositorios auxiliares, plugins, mods ni dependencias.
- La ficha de cada aplicación debe explicar también el modelo de distribución y las condiciones de la versión gratuita, si las hay.

## Fuentes

- [SPDX License List](https://spdx.org/licenses/) — catálogo oficial de identificadores, textos y excepciones.
- [SPDX: Handling License Info](https://spdx.dev/learn/handling-license-info/) — expresiones, operadores y forma de declarar licencias.
- [Open Source Initiative: Licenses](https://opensource.org/licenses) — referencia complementaria de licencias aprobadas por OSI.

La lista se ampliará cuando la revisión de aplicaciones encuentre licencias adicionales. La fuente primaria del proyecto prevalece siempre para determinar qué licencia utiliza una aplicación concreta.
