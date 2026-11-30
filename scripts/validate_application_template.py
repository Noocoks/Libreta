#!/usr/bin/env python3
"""Comprueba que la plantilla editorial de aplicaciones conserva sus criterios mínimos."""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEMPLATE = Path("docs/application-editorial-template.md")
REQUIRED_HEADINGS = (
    "## Estructura base",
    "### 1. Identificación y resumen",
    "### 2. Qué es y cómo funciona",
    "### 3. Funciones principales",
    "### 4. Instalación y configuración",
    "### 5. Compatibilidad y requisitos",
    "### 6. Licencia y distribución",
    "### 7. Seguridad, privacidad y limitaciones",
    "### 8. Fuentes y revisión",
    "### 9. Alternativas (opcional)",
    "## Apartados opcionales",
    "## Reglas editoriales",
    "## Esqueleto HTML de referencia",
)


def validate_template(root: Path = ROOT) -> list[str]:
    path = root / TEMPLATE
    try:
        content = path.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError) as error:
        return [f"No se pudo leer la plantilla editorial de aplicaciones: {error}"]
    missing = [heading for heading in REQUIRED_HEADINGS if heading not in content]
    if "no se deben conservar secciones vacías" not in content.lower():
        missing.append("criterio para omitir secciones vacías")
    if 'rel="noopener noreferrer"' not in content:
        missing.append("protección de enlaces externos")
    return [f"Plantilla editorial incompleta: falta {item}." for item in missing]


def main() -> int:
    errors = validate_template()
    if errors:
        for error in errors:
            print(f"[ERROR] {error}")
        return 1
    print("[OK] Plantilla editorial de aplicaciones completa.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
