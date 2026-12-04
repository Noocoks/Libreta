#!/usr/bin/env python3
"""Inventario y auditoría local del registro editorial general de Libreta.

El script combina las páginas HTML existentes con los árboles y registros que
ya son fuente de verdad. No asigna estados ni modifica documentos.
"""
from __future__ import annotations

import argparse
import json
import sys
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
TREE_FILES = {
    "indice": "res/json/tree.json",
    "biblioteca": "res/json/library-tree.json",
    "modding": "res/json/modding-tree.json",
}
GLOSSARY_FILE = "res/json/glossary.json"
APPLICATION_AUDIT_FILE = "res/json/application-audit.json"
REGISTRY_FILE = "res/json/documentation-status.json"
EDITORIAL_STATES = {"draft", "active", "stable", "closed", "retired"}
ENTRY_KEYS = {"path", "status", "lastEditorialReview", "reason", "notes"}


def load_json(root: Path, relative: str) -> Any:
    path = root / relative
    return json.loads(path.read_text(encoding="utf-8"))


def iter_tree_nodes(nodes: list[dict]):
    for node in nodes:
        if not isinstance(node, dict):
            continue
        yield node
        children = node.get("children", [])
        if isinstance(children, list):
            yield from iter_tree_nodes(children)


def collect_sources(root: Path) -> tuple[dict[str, set[str]], dict[str, set[str]]]:
    """Devuelve rutas reales por área y fuentes que declaran cada ruta."""
    areas: dict[str, set[str]] = defaultdict(set)
    sources: dict[str, set[str]] = defaultdict(set)

    for area, relative in TREE_FILES.items():
        data = load_json(root, relative)
        start_page = data.get("startPage")
        if isinstance(start_page, str):
            areas[area].add(start_page)
            sources[start_page].add(relative)
        for node in iter_tree_nodes(data.get("sections", [])):
            path = node.get("path")
            if isinstance(path, str):
                areas[area].add(path)
                sources[path].add(relative)

    glossary = load_json(root, GLOSSARY_FILE)
    areas["diccionario"].add("subpags/diccionario/index.html")
    sources["subpags/diccionario/index.html"].add(GLOSSARY_FILE)
    for concept in glossary.get("concepts", []):
        if isinstance(concept, dict) and isinstance(concept.get("path"), str):
            path = concept["path"]
            areas["diccionario"].add(path)
            sources[path].add(GLOSSARY_FILE)

    application_audit = load_json(root, APPLICATION_AUDIT_FILE)
    for application in application_audit.get("applications", []):
        if isinstance(application, dict) and isinstance(application.get("path"), str):
            path = application["path"]
            areas["biblioteca"].add(path)
            sources[path].add(APPLICATION_AUDIT_FILE)

    # La existencia física es la referencia final: permite detectar páginas
    # aunque todavía no estén incorporadas a una fuente estructurada.
    for page in (root / "subpags").rglob("*.html"):
        relative = page.relative_to(root).as_posix()
        if relative.startswith("subpags/software/"):
            areas["biblioteca"].add(relative)
        elif relative.startswith("subpags/modding/") or relative.startswith("subpags/android/so/"):
            areas["modding"].add(relative)
        elif relative.startswith("subpags/diccionario/"):
            areas["diccionario"].add(relative)
        elif relative.startswith("subpags/ciberseguridad/"):
            areas["indice"].add(relative)
        elif relative.startswith("subpags/android/"):
            areas["indice"].add(relative)
        elif relative.startswith("subpags/ia/"):
            areas["indice"].add(relative)
        elif not any(relative in known_paths for known_paths in areas.values()):
            areas["sin-clasificar"].add(relative)

    return dict(areas), dict(sources)


def parse_date(value: Any, label: str, errors: list[str]) -> date | None:
    if value is None:
        return None
    if not isinstance(value, str):
        errors.append(f"{label} debe ser una fecha ISO YYYY-MM-DD.")
        return None
    try:
        return date.fromisoformat(value)
    except ValueError:
        errors.append(f"{label} no es una fecha ISO válida: {value!r}.")
        return None


def validate_registry(registry: Any, available_paths: set[str]) -> list[str]:
    errors: list[str] = []
    if not isinstance(registry, dict) or set(registry) != {"version", "documents"}:
        return ["documentation-status.json debe contener únicamente version y documents."]
    if registry.get("version") != 1:
        errors.append("La versión del registro editorial debe ser 1.")
    documents = registry.get("documents")
    if not isinstance(documents, list):
        return errors + ["documents debe ser una lista."]
    seen: set[str] = set()
    for index, entry in enumerate(documents):
        label = f"documents[{index}]"
        if not isinstance(entry, dict):
            errors.append(f"{label} debe ser un objeto.")
            continue
        unknown = set(entry) - ENTRY_KEYS
        if unknown:
            errors.append(f"{label} contiene campos no permitidos: {sorted(unknown)}.")
        path = entry.get("path")
        if not isinstance(path, str) or not path.startswith("subpags/") or path not in available_paths:
            errors.append(f"{label}.path no apunta a una página HTML existente: {path!r}.")
        elif path in seen:
            errors.append(f"El registro repite la ruta {path}.")
        else:
            seen.add(path)

        status = entry.get("status")
        if not isinstance(status, str) or status not in EDITORIAL_STATES:
            errors.append(f"{label}.status debe ser uno de {sorted(EDITORIAL_STATES)}.")
        review_date = parse_date(entry.get("lastEditorialReview"), f"{label}.lastEditorialReview", errors)
        if review_date and review_date > date.today():
            errors.append(f"{label}.lastEditorialReview no puede estar en el futuro.")
        reason = entry.get("reason")
        if isinstance(status, str) and status in {"closed", "retired"} and (not isinstance(reason, str) or not reason.strip()):
            errors.append(f"{label}.reason es obligatorio para los estados closed y retired.")
        if reason is not None and (not isinstance(reason, str) or len(reason) > 500):
            errors.append(f"{label}.reason debe ser texto de hasta 500 caracteres.")
        notes = entry.get("notes")
        if notes is not None and (not isinstance(notes, str) or len(notes) > 1000):
            errors.append(f"{label}.notes debe ser texto de hasta 1000 caracteres.")
    return errors


def build_report(root: Path = ROOT) -> dict[str, Any]:
    areas, sources = collect_sources(root)
    available_paths = {
        page.relative_to(root).as_posix()
        for page in (root / "subpags").rglob("*.html")
    }
    registry = load_json(root, REGISTRY_FILE)
    errors = validate_registry(registry, available_paths)
    entries = {
        entry["path"]: entry
        for entry in registry.get("documents", [])
        if isinstance(entry, dict) and isinstance(entry.get("path"), str)
    }

    documents = []
    for path in sorted(available_paths):
        area_names = sorted(area for area, paths in areas.items() if path in paths)
        metadata = entries.get(path, {})
        documents.append({
            "path": path,
            "areas": area_names or ["sin-clasificar"],
            "status": metadata.get("status", "unclassified"),
            "lastEditorialReview": metadata.get("lastEditorialReview"),
            "reason": metadata.get("reason"),
            "notes": metadata.get("notes"),
            "sources": sorted(sources.get(path, set())),
        })

    counts_by_status = Counter(item["status"] for item in documents)
    counts_by_area: dict[str, Counter] = defaultdict(Counter)
    for item in documents:
        for area in item["areas"]:
            counts_by_area[area][item["status"]] += 1

    return {
        "version": 1,
        "generatedFrom": sorted(set(TREE_FILES.values()) | {
            GLOSSARY_FILE, APPLICATION_AUDIT_FILE, REGISTRY_FILE
        }),
        "totalDocuments": len(documents),
        "classifiedDocuments": sum(count for status, count in counts_by_status.items() if status != "unclassified"),
        "unclassifiedDocuments": counts_by_status.get("unclassified", 0),
        "countsByStatus": dict(sorted(counts_by_status.items())),
        "countsByArea": {
            area: dict(sorted(counts.items()))
            for area, counts in sorted(counts_by_area.items())
        },
        "documents": documents,
        "errors": errors,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--json", action="store_true", help="Imprime el informe completo en JSON.")
    args = parser.parse_args()
    try:
        report = build_report()
    except (OSError, UnicodeDecodeError, json.JSONDecodeError, AttributeError, TypeError) as error:
        print(f"ERROR: no se pudo generar el inventario documental: {error}", file=sys.stderr)
        return 1

    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print(
            "Inventario documental: "
            f"{report['totalDocuments']} páginas · "
            f"{report['classifiedDocuments']} clasificadas · "
            f"{report['unclassifiedDocuments']} sin estado editorial."
        )
        for area, counts in report["countsByArea"].items():
            print(f"  {area}: " + ", ".join(f"{status}={count}" for status, count in counts.items()))
        for error in report["errors"]:
            print(f"ERROR: {error}", file=sys.stderr)
    return 1 if report["errors"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
