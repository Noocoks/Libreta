#!/usr/bin/env python3
"""Inventario, integridad y auditoría local del registro documental de Libreta.

Combina fuentes de verdad existentes con metadatos editoriales mínimos.
Es de solo lectura: informa de incidencias, nunca modifica páginas ni estados.
"""
from __future__ import annotations

import argparse
import json
import sys
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

if __package__:
    from scripts.validate_project import compatibility_redirect_paths
else:
    from validate_project import compatibility_redirect_paths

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
PROVENANCE_TYPES = {"official-primary", "technical-documentation", "verified-secondary", "unconfirmed"}
ENTRY_KEYS = {
    "path", "status", "lastEditorialReview", "lastTechnicalVerification",
    "reason", "notes", "sources",
}


def load_json(root: Path, relative: str) -> Any:
    return json.loads((root / relative).read_text(encoding="utf-8"))


def iter_tree_nodes(nodes: list[dict]):
    for node in nodes:
        if not isinstance(node, dict):
            continue
        yield node
        children = node.get("children", [])
        if isinstance(children, list):
            yield from iter_tree_nodes(children)


def collect_sources(root: Path) -> tuple[dict[str, set[str]], dict[str, set[str]]]:
    """Devuelve rutas por área y archivos fuente que declaran cada ruta."""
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
    glossary_index = "subpags/diccionario/index.html"
    areas["diccionario"].add(glossary_index)
    sources[glossary_index].add(GLOSSARY_FILE)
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

    # Las páginas antiguas solo se excluyen del aviso de huérfanas si el
    # validador común confirma que conservan su destino de sustitución.
    areas["compatibilidad"].update(compatibility_redirect_paths(root))

    for page in (root / "subpags").rglob("*.html"):
        relative = page.relative_to(root).as_posix()
        if relative in areas["compatibilidad"]:
            continue
        if relative.startswith("subpags/software/"):
            areas["biblioteca"].add(relative)
        elif relative.startswith("subpags/modding/") or relative.startswith("subpags/android/so/"):
            areas["modding"].add(relative)
        elif relative.startswith("subpags/diccionario/"):
            areas["diccionario"].add(relative)
        elif relative.startswith("subpags/ciberseguridad/"):
            areas["indice"].add(relative)
        elif relative.startswith("subpags/android/") or relative.startswith("subpags/ia/"):
            areas["indice"].add(relative)
        elif not any(relative in known for known in areas.values()):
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
    if registry.get("version") != 2:
        errors.append("La versión del registro editorial debe ser 2.")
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
        for field in ("lastEditorialReview", "lastTechnicalVerification"):
            checked = parse_date(entry.get(field), f"{label}.{field}", errors)
            if checked and checked > date.today():
                errors.append(f"{label}.{field} no puede estar en el futuro.")
        reason = entry.get("reason")
        if isinstance(status, str) and status in {"closed", "retired"} and (not isinstance(reason, str) or not reason.strip()):
            errors.append(f"{label}.reason es obligatorio para los estados closed y retired.")
        if reason is not None and (not isinstance(reason, str) or len(reason) > 500):
            errors.append(f"{label}.reason debe ser texto de hasta 500 caracteres.")
        notes = entry.get("notes")
        if notes is not None and (not isinstance(notes, str) or len(notes) > 1000):
            errors.append(f"{label}.notes debe ser texto de hasta 1000 caracteres.")
        references = entry.get("sources", [])
        if not isinstance(references, list):
            errors.append(f"{label}.sources debe ser una lista.")
            continue
        for source_index, source in enumerate(references):
            source_label = f"{label}.sources[{source_index}]"
            if not isinstance(source, dict) or set(source) != {"url", "type"}:
                errors.append(f"{source_label} debe contener únicamente url y type.")
                continue
            url = source.get("url")
            parsed = urlparse(url) if isinstance(url, str) else None
            if not parsed or parsed.scheme != "https" or not parsed.netloc:
                errors.append(f"{source_label}.url debe ser una URL HTTPS válida.")
            if not isinstance(source.get("type"), str) or source.get("type") not in PROVENANCE_TYPES:
                errors.append(f"{source_label}.type debe ser uno de {sorted(PROVENANCE_TYPES)}.")
    return errors


def build_report(root: Path = ROOT) -> dict[str, Any]:
    areas, source_files = collect_sources(root)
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
    application_audit = load_json(root, APPLICATION_AUDIT_FILE)
    app_records = {
        item["path"]: item for item in application_audit.get("applications", [])
        if isinstance(item, dict) and isinstance(item.get("path"), str)
    }

    documents = []
    issues: list[dict[str, str]] = []
    declared_paths = set().union(*(paths for area, paths in areas.items() if area != "sin-clasificar")) if areas else set()
    for missing in sorted(declared_paths - available_paths):
        issues.append({
            "severity": "error", "code": "missing-page", "path": missing,
            "message": "Una fuente estructurada referencia una página HTML inexistente.",
        })
    for orphan in sorted(available_paths - declared_paths):
        issues.append({
            "severity": "info", "code": "unindexed-page", "path": orphan,
            "message": "Página HTML sin referencia en los árboles o inventarios conocidos; confirmar si debe indexarse o es independiente.",
        })

    for path in sorted(available_paths):
        area_names = sorted(area for area, paths in areas.items() if path in paths)
        metadata = entries.get(path, {})
        app = app_records.get(path, {})
        editorial_sources = metadata.get("sources", [])
        app_sources = app.get("sources", [])
        references = editorial_sources if editorial_sources else [
            {"url": url, "type": "not-classified"}
            for url in app_sources if isinstance(url, str)
        ]
        # Las páginas de navegación del Índice, Diccionario, Biblioteca y Modding
        # derivan su estructura de fuentes JSON; no requieren procedencia técnica propia.
        is_index_navigation = (
            "res/json/tree.json" in source_files.get(path, set())
            and path in {
                "subpags/inicio.html",
                "subpags/ciberseguridad/index.html",
                "subpags/ciberseguridad/adfb/index.html",
                "subpags/ciberseguridad/efrp/index.html",
                "subpags/ciberseguridad/osint/index.html",
                "subpags/ciberseguridad/phishing/index.html",
                "subpags/android/index.html",
                "subpags/ia/index.html",
                "subpags/ia/proyecto_local/index.html",
                "subpags/ia/proyecto_local/dualvers/index.html",
            }
        )
        is_glossary_index = path == "subpags/diccionario/index.html"
        is_library_navigation = (
            "res/json/library-tree.json" in source_files.get(path, set())
            and (
                path in {"subpags/software/index.html", "subpags/software/apps/index.html"}
                or (path.startswith("subpags/software/categories/") and path.endswith("/index.html"))
            )
        )
        is_modding_navigation = (
            "res/json/modding-tree.json" in source_files.get(path, set())
            and path in {
                "subpags/modding/index.html",
                "subpags/modding/windows/index.html",
                "subpags/modding/linux/index.html",
                "subpags/modding/android/index.html",
                "subpags/android/so/index.html",
            }
        )
        if (metadata.get("status", "unclassified") != "unclassified"
                and not references and not app_sources
                and not is_index_navigation and not is_glossary_index
                and not is_library_navigation and not is_modding_navigation):
            issues.append({
                "severity": "warning", "code": "missing-provenance", "path": path,
                "message": "Documento clasificado sin fuentes registradas en el sistema; revisar trazabilidad.",
            })
        documents.append({
            "path": path,
            "areas": area_names or ["sin-clasificar"],
            "status": metadata.get("status", "unclassified"),
            "lastEditorialReview": metadata.get("lastEditorialReview"),
            "lastTechnicalVerification": app.get("lastVerified") or metadata.get("lastTechnicalVerification"),
            "verificationSource": "application-audit" if app else ("editorial-registry" if metadata.get("lastTechnicalVerification") else None),
            "technicalAuditStatus": app.get("status"),
            "reason": metadata.get("reason"),
            "notes": metadata.get("notes"),
            "sources": references,
        })

    counts_by_status = Counter(item["status"] for item in documents)
    counts_by_area: dict[str, Counter] = defaultdict(Counter)
    for item in documents:
        for area in item["areas"]:
            counts_by_area[area][item["status"]] += 1
    severity_counts = Counter(issue["severity"] for issue in issues)
    return {
        "version": 2,
        "generatedFrom": sorted(set(TREE_FILES.values()) | {GLOSSARY_FILE, APPLICATION_AUDIT_FILE, REGISTRY_FILE}),
        "totalDocuments": len(documents),
        "classifiedDocuments": sum(count for status, count in counts_by_status.items() if status != "unclassified"),
        "unclassifiedDocuments": counts_by_status.get("unclassified", 0),
        "countsByStatus": dict(sorted(counts_by_status.items())),
        "countsByArea": {area: dict(sorted(counts.items())) for area, counts in sorted(counts_by_area.items())},
        "integrity": {
            "missingPages": sum(issue["code"] == "missing-page" for issue in issues),
            "unindexedPages": sum(issue["code"] == "unindexed-page" for issue in issues),
            "missingProvenance": sum(issue["code"] == "missing-provenance" for issue in issues),
        },
        "issueSummary": dict(sorted(severity_counts.items())),
        "issues": issues,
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
        print("Integridad: " + ", ".join(f"{key}={value}" for key, value in report["integrity"].items()))
        print("Incidencias: " + ", ".join(f"{key}={value}" for key, value in report["issueSummary"].items()))
        for issue in report["issues"]:
            print(f"{issue['severity'].upper()} [{issue['code']}] {issue['path']}: {issue['message']}")
        for error in report["errors"]:
            print(f"ERROR: {error}", file=sys.stderr)
    return 1 if report["errors"] or report["integrity"]["missingPages"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
