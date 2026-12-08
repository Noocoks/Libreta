#!/usr/bin/env python3
"""Genera una cola de revisión documental sin modificar ni eliminar fichas."""
from __future__ import annotations

import argparse
import calendar
import json
import os
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import date
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

if __package__:
    from scripts.validate_catalog import is_supported_spdx_license_id
else:
    from validate_catalog import is_supported_spdx_license_id

ROOT = Path(__file__).resolve().parent.parent
AUDIT_FILE = ROOT / "res/json/application-audit.json"
REVIEW_MONTHS = 6


def repository_license_mismatch(expected: object, observed: object) -> bool:
    """Compara solo IDs individuales conocidos; ignora NOASSERTION y etiquetas heredadas."""
    return bool(
        is_supported_spdx_license_id(expected)
        and is_supported_spdx_license_id(observed)
        and expected != observed
    )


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

        if record.get("licenseStatus") == "unverified":
            findings.append({
                "severity": "manual",
                "kind": "license-unverified",
                "name": name,
                "message": "La licencia todavía no se ha investigado; no inferir si es libre o propietaria.",
            })

        if (record.get("licenseStatus") != "unverified"
                and record.get("licenseType") != "proprietary"
                and (not isinstance(record.get("licenseSpdx"), str) or not record.get("licenseSpdx").strip())):
            findings.append({
                "severity": "manual",
                "kind": "license-baseline-missing",
                "name": name,
                "message": "No hay una licencia SPDX de referencia registrada; confirmar la licencia en la fuente primaria antes de habilitar la comparación automática.",
            })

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

    return findings


def github_repository_url(source: str) -> str | None:
    try:
        parsed = urlsplit(source)
    except ValueError:
        return None
    if parsed.hostname != "github.com":
        return None
    parts = [part for part in parsed.path.split("/") if part]
    if len(parts) < 2 or parts[0].lower() in {"topics", "collections", "marketplace", "sponsors", "orgs", "users"}:
        return None
    return "https://api.github.com/repos/" + parts[0] + "/" + parts[1]


def check_http_source(url: str, timeout: int = 8) -> dict:
    headers = {"User-Agent": "Libreta-Documentation-Audit/1.0"}
    try:
        request = Request(url, headers=headers, method="HEAD")
        with urlopen(request, timeout=timeout) as response:
            return {"url": url, "status": response.status, "final_url": response.geturl()}
    except HTTPError as error:
        if error.code not in {405, 501}:
            return {"url": url, "status": error.code, "error": str(error)}
    except (URLError, TimeoutError, ValueError) as error:
        return {"url": url, "status": None, "error": str(error)}
    try:
        headers["Range"] = "bytes=0-0"
        request = Request(url, headers=headers, method="GET")
        with urlopen(request, timeout=timeout) as response:
            return {"url": url, "status": response.status, "final_url": response.geturl()}
    except (HTTPError, URLError, TimeoutError, ValueError) as error:
        return {"url": url, "status": getattr(error, "code", None), "error": str(error)}


def check_github_repository(api_url: str, token: str | None = None, timeout: int = 8) -> dict:
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "Libreta-Documentation-Audit/1.0"}
    if token:
        headers["Authorization"] = "Bearer " + token
    try:
        request = Request(api_url, headers=headers)
        with urlopen(request, timeout=timeout) as response:
            payload = json.loads(response.read().decode("utf-8"))
            license_data = payload.get("license") or {}
            return {
                "url": api_url,
                "status": response.status,
                "archived": payload.get("archived") is True,
                "license_spdx": license_data.get("spdx_id"),
            }
    except (HTTPError, URLError, TimeoutError, UnicodeDecodeError, json.JSONDecodeError, ValueError) as error:
        return {"url": api_url, "status": getattr(error, "code", None), "error": str(error)}


def check_live_sources(data: object, token: str | None = None) -> list[dict]:
    """Comprueba enlaces HTTP y estado archivado/licencia SPDX de repositorios GitHub."""
    records = data.get("applications", []) if isinstance(data, dict) else []
    urls = sorted({
        source
        for record in records if isinstance(record, dict)
        for source in (record.get("sources") or []) if isinstance(source, str)
    })
    github_urls = sorted({repo for url in urls if (repo := github_repository_url(url))})
    github_source_urls = {
        url for url in urls if github_repository_url(url) is not None
    }
    external_urls = [url for url in urls if url not in github_source_urls]
    results: list[dict] = []
    with ThreadPoolExecutor(max_workers=12) as executor:
        futures = {executor.submit(check_http_source, url): ("http", url) for url in external_urls}
        futures.update({
            executor.submit(check_github_repository, url, token): ("github", url)
            for url in github_urls
        })
        for future in as_completed(futures):
            kind, original = futures[future]
            try:
                result = future.result()
            except Exception as error:
                result = {"url": original, "status": None, "error": str(error)}
            result["kind"] = kind
            results.append(result)

    findings: list[dict] = []
    repo_results = {item["url"]: item for item in results if item["kind"] == "github"}
    source_to_repo = {url: github_repository_url(url) for url in urls}
    for record in records:
        if not isinstance(record, dict):
            continue
        name = str(record.get("name") or record.get("id") or "Aplicación desconocida")
        for source in record.get("sources") or []:
            if not isinstance(source, str):
                continue
            repo_url = source_to_repo.get(source)
            if repo_url:
                result = repo_results.get(repo_url, {})
                if result.get("status") != 200:
                    findings.append({"severity": "review", "kind": "github-source-unavailable", "name": name, "message": f"No se pudo confirmar el repositorio {source} (HTTP {result.get('status')})."})
                elif result.get("archived"):
                    findings.append({"severity": "review", "kind": "archived-project", "name": name, "message": f"El repositorio oficial figura archivado: {source}."})
                # Comparar solo el repositorio principal declarado expresamente;
                # no usar repositorios auxiliares, plugins, mods ni dependencias.
                if source == record.get("licenseRepository"):
                    expected_license = record.get("licenseSpdx")
                    actual_license = result.get("license_spdx")
                    if repository_license_mismatch(expected_license, actual_license):
                        findings.append({"severity": "review", "kind": "license-changed", "name": name, "message": f"El SPDX del repositorio principal ha cambiado: ficha {expected_license}, GitHub {actual_license} ({source})."})
            else:
                result = next((item for item in results if item["kind"] == "http" and item["url"] == source), {})
                if result.get("status") not in range(200, 400):
                    findings.append({"severity": "review", "kind": "official-link-review", "name": name, "message": f"Comprobar manualmente el enlace {source} (HTTP {result.get('status')})."})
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
                lines.append(f"- **{item['name']}** — confirmar licencia, versión, actividad del proyecto y fuentes oficiales; registrar SPDX de referencia cuando exista.")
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
    parser.add_argument("--check-links", action="store_true", help="Comprueba enlaces externos y estado de repositorios GitHub.")
    args = parser.parse_args()
    try:
        today = date.fromisoformat(args.as_of) if args.as_of else date.today()
        data = json.loads(AUDIT_FILE.read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, json.JSONDecodeError, ValueError) as error:
        print(f"No se pudo ejecutar la auditoría documental: {error}")
        return 1
    findings = audit_documentation(data, ROOT, today)
    if args.check_links:
        findings.extend(check_live_sources(data, os.environ.get("GITHUB_TOKEN")))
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
