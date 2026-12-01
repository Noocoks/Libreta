#!/usr/bin/env python3
"""Comprueba la paridad del inventario alfabético y avisa de logos pendientes."""
from __future__ import annotations

import re
import sys
from pathlib import Path

# Funciona tanto al ejecutar el archivo directamente desde el workflow como al
# importarlo desde las pruebas unitarias del paquete raíz.
if __package__:
    from scripts.validate_catalog import CatalogParser
else:
    from validate_catalog import CatalogParser

ROOT = Path(__file__).resolve().parent.parent
CATALOG = "subpags/software/apps/index.html"
INVENTORY = "images/apps/INVENTORY.md"
ICON_MAP = re.compile(r'var icons\s*=\s*\{([^}]+)\}', re.S)
ICON_ENTRY = re.compile(r'"([a-z0-9-]+)"\s*:\s*"([a-z0-9-]+)"')
ICON_EXTENSIONS = re.compile(r'var iconExtensions\s*=\s*\{([^}]+)\}', re.S)
ICON_EXTENSION_ENTRY = re.compile(r'"([a-z0-9-]+)"\s*:\s*"(svg|png|ico|gif)"')
ROW = re.compile(r'^\|\s*(.*?)\s*\|\s*([a-z0-9]+(?:-[a-z0-9]+)*)\s*\|$', re.M)


def validate_inventory(root: Path = ROOT) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    notices: list[str] = []
    try:
        catalog = (root / CATALOG).read_text(encoding="utf-8")
        inventory = (root / INVENTORY).read_text(encoding="utf-8")
        library_js = (root / "res/js/application-library.js").read_text(encoding="utf-8")
    except OSError as error:
        return [f"No se pudo leer el catálogo/inventario: {error}"], []

    parser = CatalogParser()
    parser.feed(catalog)
    actual = {}
    for card in parser.cards:
        href = card.get("href", "")
        match = re.fullmatch(r"\./([a-z0-9-]+)\.html", href)
        if not match:
            errors.append(f"Enlace no válido para inventario: {href!r}")
            continue
        slug = match.group(1)
        if slug in actual:
            errors.append(f"Ficha duplicada en catálogo: {slug}")
        actual[slug] = card.get("title", "").strip()

    rows = ROW.findall(inventory)
    listed = {}
    for name, slug in rows:
        if slug in listed:
            errors.append(f"Identificador duplicado en inventario: {slug}")
        listed[slug] = name.strip()

    if len(actual) != len(listed) or set(actual) != set(listed):
        missing = sorted(set(actual) - set(listed))
        extra = sorted(set(listed) - set(actual))
        errors.append(
            f"Inventario desincronizado: catálogo={len(actual)}, inventario={len(listed)}; "
            f"faltan={', '.join(missing) or 'ninguna'}; sobran={', '.join(extra) or 'ninguna'}."
        )
    for slug in sorted(set(actual) & set(listed)):
        if actual[slug] != listed[slug]:
            errors.append(f"Nombre distinto para {slug}: catálogo={actual[slug]!r}, inventario={listed[slug]!r}.")

    ordered = [name.casefold() for name, _ in rows]
    if ordered != sorted(ordered):
        errors.append("El inventario debe mantenerse en orden alfabético por nombre de aplicación.")
    declared = re.search(r"Total registrado:\s*\*\*(\d+) aplicaciones\*\*", inventory)
    if not declared or int(declared.group(1)) != len(rows):
        errors.append("El total declarado en INVENTORY.md no coincide con sus filas.")

    mapping_match = ICON_MAP.search(library_js)
    ext_match = ICON_EXTENSIONS.search(library_js)
    mapping = dict(ICON_ENTRY.findall(mapping_match.group(1))) if mapping_match else {}
    extensions = dict(ICON_EXTENSION_ENTRY.findall(ext_match.group(1))) if ext_match else {}
    with_logo = 0
    missing_logos = []
    for slug in actual:
        icon = mapping.get(slug)
        if not icon:
            missing_logos.append(slug)
            continue
        ext = extensions.get(slug, "svg")
        if (root / "images/apps" / f"{icon}.{ext}").is_file():
            with_logo += 1
        else:
            missing_logos.append(slug)
    missing_count = len(missing_logos)
    if missing_count:
        notices.append(
            f"Faltan logos en {missing_count} de {len(actual)} aplicaciones "
            f"({with_logo} con logo local)."
        )
    else:
        notices.append(f"Todas las aplicaciones tienen logo local asignado ({with_logo}/{len(actual)}).")
    return errors, notices


def main() -> int:
    errors, notices = validate_inventory()
    for notice in notices:
        print("NOTICE: " + notice)
    if errors:
        for error in errors:
            print("ERROR: " + error, file=sys.stderr)
        return 1
    print("OK: inventario alfabético y catálogo coinciden exactamente.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
