#!/usr/bin/env python3
"""Genera una cola de revisión documental sin modificar ni eliminar fichas."""
from __future__ import annotations

import argparse
import calendar
import json
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
AUDIT_FILE = ROOT / "res/json/application-audit.json"
REVIEW_MONTHS = 6


def subtract_months(value: date, months: int) -> date:
    month_index = value.year * 12 + value.month - 1 - months
    year, month_zero = divmod(month_index, 12)
    month = month_zero + 1
    return date(year, month, min(value.day, calendar.monthrange(year, month)[1]))


def audit_documentation(data: object, root: Path = ROOT, as_of: date | None = None) -> list[dict]:
    """Devuelve incidencias de revisión; nunca cambia el catálogo ni sus páginas."""
    today = as_of or date.today()
    cutoff = subtract_months(today, REVIEW_MONTHS)
    records = data.get("applications", []) if isinstance(data, dict) else []
    findings: list[dict] = []
    if not isinstance(records, list):
        return [{"severity": "error", "kind": "invalid-records", "message": "applications no es una lista."}]

    for record in records:
        if not isinstance(record, dict):
            findings.append({"severity": "error", "kind": "invalid-record", "message": "Registro de aplicación no válido."})
            continue
        name = str(record.get("name") or record.get("id") or "Aplicación desconocida")
        path = record.get("path")
        if not isinstance(path, str) or not path.startswith("subpags/software/apps/") or ".." in Path(path).parts:
            findings.append({"severity": "error", "kind": "invalid-path", "name": name, "message": "Ruta documental no válida."})
        elif not (root / path).is_file():
            findings.append({"severity": "error", "kind": "missing-page", "name": name, "message": f"No existe {path}."})

        verified = record.get("lastVerified")
        parsed: date | None = None
        if verified is not None:
            try:
                parsed = date.fromisoformat(verified)
                if parsed.isoformat() != verified:
                    raise ValueError("fecha no canónica")
            except (TypeError, ValueError):
                findings.append({"severity": "error", "kind": "invalid-review-date", "name": name, "message": "lastVerified no es una fecha ISO válida."})
        if record.get("status") == "pending" or parsed is None:
            findings.append({"severity": "review", "kind": "human-review-required", "name": name, "message": "La ficha necesita una revisión humana inicial."})
        elif parsed <= cutoff:
            findings.append({"severity": "review", "kind": "review-overdue", "name": name, "message": f"Última revisión: {parsed.isoformat()}; superar el umbral de seis meses requiere revisión."})

        sources = record.get("sources")
        if not isinstance(sources, list) or not sources:
            findings.append({"severity": "review", "kind": "sources-missing", "name": name, "message": "No hay fuentes oficiales registradas; comprobarlas manualmente."})
        else:
            for source in sources:
                try:
                    parsed_url = urlsplit(source) if isinstance(source, str) else None
                except ValueError:
                    parsed_url = None
                if not parsed_url or parsed_url.scheme != "https" or not parsed_url.netloc:
                    findings.append({"severity": "error", "kind": "invalid-source", "name": name, "message": f"Fuente no válida: {source!r}."})

        findings.append({
            "severity": "manual",
            "kind": "license-and-project-status",
            "name": name,
            "message": "Confirmar manualmente licencia, versión, actividad del proyecto y que las fuentes siguen siendo oficiales.",
        })
    return findings


def render_report(findings: list[dict], as_of: date) -> str:
    automatic = [item for item in findings if item["severity"] in {"error", "review"}]
    manual = [item for item in findings if item["severity"] == "manual"]
    lines = [
        "# Auditoría de mantenimiento documental",
        "",
        f"Fecha de generación: {as_of.isoformat()}",
        "",
        "Este informe es de solo lectura. No elimina, modifica ni archiva fichas.",
        "",
        f"- Incidencias automáticas: **{len(automatic)}**",
        f"- Revisiones humanas pendientes: **{len(manual)}**",
        "",
        "## Incidencias automáticas",
        "",
    ]
    if automatic:
        for item in automatic:
            lines.append(f"- **{item['severity'].upper()} · {item['name'] if 'name' in item else item['kind']}** — {item['message']}")
    else:
        lines.append("No se han detectado incidencias automáticas.")
    lines.extend(["", "## Revisión humana", ""])
    if manual:
        seen: set[str] = set()
        for item in manual:
            if item["name"] not in seen:
                seen.add(item["name"])
                lines.append(f"- **{item['name']}** — confirmar licencia, versión, actividad del proyecto y fuentes oficiales.")
    else:
        lines.append("No hay fichas que requieran revisión humana.")
    lines.extend([
        "",
        "> La accesibilidad de una URL no demuestra que siga siendo oficial ni que su contenido esté actualizado. Los cambios de licencia y el estado archivado requieren contraste con la fuente primaria antes de actualizar la ficha.",
        "",
    ])
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--as-of", help="Fecha ISO fija para pruebas o auditorías reproducibles.")
    parser.add_argument("--output", type=Path, help="Guarda el informe Markdown en esta ruta.")
    args = parser.parse_args()
    try:
        today = date.fromisoformat(args.as_of) if args.as_of else date.today()
        data = json.loads(AUDIT_FILE.read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, json.JSONDecodeError, ValueError) as error:
        print(f"No se pudo ejecutar la auditoría documental: {error}")
        return 1
    findings = audit_documentation(data, ROOT, today)
    report = render_report(findings, today)
    if args.output:
        destination = args.output if args.output.is_absolute() else ROOT / args.output
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_text(report, encoding="utf-8")
        print(f"Informe generado: {destination.relative_to(ROOT) if destination.is_relative_to(ROOT) else destination}")
    else:
        print(report)
    errors = sum(item["severity"] == "error" for item in findings)
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
