#!/usr/bin/env python3
"""Comprueba que las métricas visibles del README coinciden con sus fuentes JSON."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APPLICATIONS = ROOT / "res/json/application-audit.json"
GLOSSARY = ROOT / "res/json/glossary.json"
README = ROOT / "README.md"

APP_BADGE = re.compile(r'APPLICATIONS-(\d+)-0D1117[^"]*alt="(\d+) aplicaciones"')
APP_SUMMARY = re.compile(r"\*\*(\d+) aplicaciones ·")
GLOSSARY_SUMMARY = re.compile(
    r"\|\s*\*\*Diccionario\*\*\s*\|\s*(\d+) conceptos técnicos registrados; "
    r"(\d+) cuentan con artículos desarrollados"
)


def validate(root: Path = ROOT) -> list[str]:
    errors: list[str] = []
    try:
        applications = json.loads((root / APPLICATIONS.relative_to(ROOT)).read_text(encoding="utf-8"))["applications"]
        concepts = json.loads((root / GLOSSARY.relative_to(ROOT)).read_text(encoding="utf-8"))["concepts"]
        readme = (root / README.relative_to(ROOT)).read_text(encoding="utf-8")
    except (OSError, KeyError, TypeError, json.JSONDecodeError) as error:
        return [f"No se pudieron leer las fuentes de métricas: {error}"]

    application_count = len(applications)
    concept_count = len(concepts)
    article_count = sum(bool(item.get("path")) for item in concepts if isinstance(item, dict))

    badge = APP_BADGE.search(readme)
    if not badge:
        errors.append("README.md debe incluir el badge APPLICATIONS y su texto alternativo con el total.")
    elif tuple(map(int, badge.groups())) != (application_count, application_count):
        errors.append(
            f"Badge de aplicaciones desactualizado: fuente={application_count}, "
            f"badge={badge.group(1)}, texto alternativo={badge.group(2)}."
        )

    summary = APP_SUMMARY.search(readme)
    if not summary:
        errors.append("README.md debe mostrar el total de aplicaciones en el resumen de la Biblioteca.")
    elif int(summary.group(1)) != application_count:
        errors.append(
            f"Resumen de Biblioteca desactualizado: fuente={application_count}, "
            f"README={summary.group(1)}."
        )

    glossary = GLOSSARY_SUMMARY.search(readme)
    if not glossary:
        errors.append("README.md debe mostrar el total de conceptos y artículos desarrollados del Diccionario.")
    elif tuple(map(int, glossary.groups())) != (concept_count, article_count):
        errors.append(
            f"Resumen del Diccionario desactualizado: fuente={concept_count} conceptos y "
            f"{article_count} artículos; README={glossary.group(1)} y {glossary.group(2)}."
        )
    return errors


def main() -> int:
    errors = validate()
    if errors:
        for error in errors:
            print("ERROR: " + error, file=sys.stderr)
        return 1
    print("OK: las métricas del README coinciden con los inventarios de aplicaciones y Diccionario.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
