#!/usr/bin/env python3
"""Audita integridad del catálogo, rutas de fichas y logotipos SVG locales."""
from __future__ import annotations

import base64
import binascii
import json
import re
from datetime import date
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG = "subpags/software/index.html"
ICON_MAP = re.compile(r'var icons\s*=\s*\{([^}]+)\}', re.S)
ICON_ENTRY = re.compile(r'"([a-z0-9-]+)"\s*:\s*"([a-z0-9-]+)"')
ICON_EXTENSIONS = re.compile(r'var iconExtensions\s*=\s*\{([^}]+)\}', re.S)
ICON_EXTENSION_ENTRY = re.compile(r'"([a-z0-9-]+)"\s*:\s*"(svg|png|ico|gif)"')


class CatalogParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.cards: list[dict[str, str]] = []
        self.current: dict[str, str] | None = None
        self.in_title = False
        self.in_category = False
        self.category_counts: dict[str, int] = {}
        self.current_category: str | None = None
        self.category_stack: list[str | None] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        classes = set((values.get("class") or "").split())
        if tag == "section":
            category_id = values.get("id")
            active_category = (
                category_id
                if "library-category" in classes
                and category_id
                and category_id.startswith("library-category-")
                else None
            )
            self.category_stack.append(active_category)
            if active_category:
                self.current_category = active_category
                self.category_counts.setdefault(active_category, 0)
        if tag == "article" and "data-app-card" in values:
            self.current = {"href": "", "title": "", "category": self.current_category or ""}
        if self.current is not None and tag == "a" and "library-card-link" in (values.get("class") or ""):
            self.current["href"] = values.get("href") or ""
        if self.current is not None and tag == "h3" and "library-card-title" in (values.get("class") or ""):
            self.in_title = True

    def handle_endtag(self, tag: str) -> None:
        if tag == "h3":
            self.in_title = False
        if tag == "article" and self.current is not None:
            self.cards.append(self.current)
            if self.current_category is not None:
                self.category_counts[self.current_category] = self.category_counts.get(self.current_category, 0) + 1
            self.current = None
        if tag == "section":
            if self.category_stack:
                self.category_stack.pop()
            self.current_category = next(
                (category for category in reversed(self.category_stack) if category),
                None,
            )

    def handle_data(self, data: str) -> None:
        if self.current is not None and self.in_title:
            self.current["title"] += data


MAX_SVG_BYTES = 512 * 1024
SVG_ACTIVE_ELEMENTS = {"script", "foreignobject", "iframe", "object", "embed", "audio", "video"}
SVG_URL_FUNCTION = re.compile(r"url\(\s*(.*?)\s*\)", re.IGNORECASE)

# Subconjunto habitual de identificadores SPDX admitidos en licenseSpdx.
# Se admiten expresiones compuestas con la precedencia definida por SPDX:
# WITH > AND > OR, además de paréntesis para agrupar.
SUPPORTED_SPDX_LICENSE_IDS = {
    "0BSD", "AGPL-3.0-only", "AGPL-3.0-or-later", "Apache-2.0",
    "BSD-2-Clause", "BSD-3-Clause", "BSL-1.0", "CC0-1.0", "CC-BY-4.0", "CC-BY-ND-4.0",
    "CDDL-1.0", "EPL-2.0", "EUPL-1.2", "GFDL-1.3-only",
    "GFDL-1.3-or-later", "GPL-2.0-only", "GPL-2.0-or-later",
    "GPL-3.0", "GPL-3.0-only", "GPL-3.0-or-later", "ISC", "LGPL-2.1-only",
    "LGPL-2.1-or-later", "LGPL-3.0-only", "LGPL-3.0-or-later",
    "MIT", "MS-PL", "MPL-2.0", "PostgreSQL", "Unlicense", "Zlib",
}
SUPPORTED_SPDX_EXCEPTION_IDS = {"Classpath-exception-2.0", "LLVM-exception", "OpenSSL-exception"}
SPDX_TOKEN = re.compile(r"[A-Za-z0-9.+-]+|[()]")


def is_supported_spdx_license_id(value: object) -> bool:
    """Valida un identificador o expresión SPDX usando solo IDs y excepciones permitidos."""
    if not isinstance(value, str) or not value.strip():
        return False
    tokens = SPDX_TOKEN.findall(value)
    if "".join(tokens) != re.sub(r"\s+", "", value):
        return False
    position = 0

    def current() -> str | None:
        return tokens[position] if position < len(tokens) else None

    def consume(expected: str | None = None) -> str | None:
        nonlocal position
        token = current()
        if token is None or (expected is not None and token != expected):
            return None
        position += 1
        return token

    def parse_primary() -> bool:
        token = current()
        if token == "(":
            consume("(")
            if not parse_or() or consume(")") is None:
                return False
            return True
        if token in SUPPORTED_SPDX_LICENSE_IDS:
            consume()
            return True
        return False

    def parse_with() -> bool:
        if not parse_primary():
            return False
        if current() == "WITH":
            consume("WITH")
            exception = current()
            if exception not in SUPPORTED_SPDX_EXCEPTION_IDS:
                return False
            consume()
        return True

    def parse_and() -> bool:
        if not parse_with():
            return False
        while current() == "AND":
            consume("AND")
            if not parse_with():
                return False
        return True

    def parse_or() -> bool:
        if not parse_and():
            return False
        while current() == "OR":
            consume("OR")
            if not parse_and():
                return False
        return True

    return parse_or() and position == len(tokens)


SUPPORTED_LICENSE_TYPES = {"open-source", "proprietary", "source-available", "unknown"}
SUPPORTED_PRICING_MODELS = {"free", "freemium", "paid", "subscription", "trial", "unknown"}
SUPPORTED_LICENSE_STATUSES = {"verified", "unverified"}


def is_supported_license_type(value: object) -> bool:
    """Comprueba la naturaleza de la licencia, no el precio del producto."""
    return isinstance(value, str) and value in SUPPORTED_LICENSE_TYPES


def is_supported_pricing_model(value: object) -> bool:
    """Comprueba el modelo económico o de acceso al producto."""
    return isinstance(value, str) and value in SUPPORTED_PRICING_MODELS

def validate_license_metadata(record: dict) -> list[str]:
    """Valida coherencia entre verificación de licencia, tipo, SPDX y repositorio."""
    errors: list[str] = []
    app_id = record.get("id")
    status = record.get("licenseStatus")
    license_type = record.get("licenseType")
    spdx = record.get("licenseSpdx")
    repository = record.get("licenseRepository")
    license_source = record.get("licenseSource")

    if status not in SUPPORTED_LICENSE_STATUSES:
        errors.append(f"licenseStatus no válido para {app_id!r}; usa verified o unverified.")
    elif status == "unverified":
        if license_type is not None or spdx is not None or repository is not None or license_source is not None:
            errors.append(f"Metadatos de licencia contradictorios para {app_id!r}: una licencia sin verificar no puede declarar tipo, SPDX ni fuentes de licencia.")
    elif not is_supported_license_type(license_type):
        errors.append(f"licenseType obligatorio y válido para {app_id!r} cuando licenseStatus es verified.")

    if license_type == "open-source" and not spdx:
        errors.append(f"La aplicación {app_id!r} marcada open-source necesita licenseSpdx confirmado.")
    if spdx is not None and not is_supported_spdx_license_id(spdx):
        errors.append(f"licenseSpdx no admitido para {app_id!r}: {spdx!r}.")
    if repository is not None:
        if not isinstance(repository, str) or not re.fullmatch(r"https://github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/?", repository):
            errors.append(f"licenseRepository no válido para {app_id!r}: debe ser la URL canónica del repositorio principal.")
    if license_source is not None and (not isinstance(license_source, str) or not re.fullmatch(r"https://[^/\s]+(?:/[^\s]*)?", license_source)):
        errors.append(f"licenseSource no válido para {app_id!r}: debe ser una URL HTTPS oficial.")
    if spdx is not None and not repository and not license_source:
        errors.append(f"La ficha {app_id!r} necesita licenseRepository o licenseSource para contrastar la licencia SPDX.")
    return errors


def validate_svg_file(svg_path: Path, root: Path = ROOT) -> list[str]:
    """Valida un SVG local con límites y sin CSS ni referencias activas externas."""
    errors: list[str] = []
    try:
        raw = svg_path.read_bytes()
    except OSError as error:
        return [f"No se pudo leer el SVG {svg_path}: {error}."]
    relative = svg_path.relative_to(root).as_posix()
    if len(raw) > MAX_SVG_BYTES:
        return [f"SVG demasiado grande (máximo {MAX_SVG_BYTES} bytes): {relative}."]
    if re.search(rb"<!\s*(DOCTYPE|ENTITY)\b", raw, re.IGNORECASE):
        return [f"DOCTYPE o entidades XML no permitidas en {relative}."]
    try:
        svg = ET.fromstring(raw)
    except ET.ParseError as error:
        return [f"SVG no válido ({relative}): {error}."]
    if svg.tag.rsplit("}", 1)[-1].lower() != "svg":
        errors.append(f"El documento no tiene raíz SVG: {relative}.")
        return errors
    if not (svg.attrib.get("viewBox") or (svg.attrib.get("width") and svg.attrib.get("height"))):
        errors.append(f"SVG sin dimensiones/viewBox válidos: {relative}.")
    for element in svg.iter():
        local_tag = element.tag.rsplit("}", 1)[-1].lower()
        if local_tag in SVG_ACTIVE_ELEMENTS:
            errors.append(f"Elemento SVG activo no permitido en {relative}: {local_tag}.")
        if local_tag == "style":
            css = element.text or ""
            if re.search(r"@import|expression\s*\(|behavior\s*:|-moz-binding", css, re.IGNORECASE):
                errors.append(f"Construcción CSS activa o importación no permitida en {relative}.")
            for match in SVG_URL_FUNCTION.finditer(css):
                target = match.group(1).strip().strip("\\'\\\"")
                if not re.fullmatch(r"#[A-Za-z_][A-Za-z0-9_.:-]*", target):
                    errors.append(f"CSS url() externo o no local no permitido en {relative}: {target[:100]!r}.")
        for attribute, value in element.attrib.items():
            local_attribute = attribute.rsplit("}", 1)[-1].lower()
            if local_attribute.startswith("on"):
                errors.append(f"Evento inline SVG no permitido en {relative}.")
            if local_attribute in {"href", "src"} and value and not value.startswith("#"):
                embedded_image = re.fullmatch(
                    r"data:image/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}",
                    value,
                    re.IGNORECASE,
                )
                embedded_icon = re.fullmatch(
                    r"data:image/x-icon;base64,([A-Za-z0-9+/]+={0,2})",
                    value,
                    re.IGNORECASE,
                )
                if embedded_image:
                    if len(value) > 350_000:
                        errors.append(f"Imagen SVG incrustada demasiado grande en {relative}.")
                elif embedded_icon:
                    try:
                        icon_bytes = base64.b64decode(embedded_icon.group(1), validate=True)
                    except (ValueError, binascii.Error):
                        errors.append(f"ICO incrustado no válido en {relative}.")
                    else:
                        if not icon_bytes.startswith(b"\x00\x00\x01\x00") or len(value) > MAX_SVG_BYTES:
                            errors.append(f"ICO incrustado no válido o demasiado grande en {relative}.")
                else:
                    errors.append(f"Referencia externa SVG no permitida en {relative}: {value[:100]!r}.")
            for match in SVG_URL_FUNCTION.finditer(value or ""):
                target = match.group(1).strip().strip("\'\"")
                if not re.fullmatch(r"#[A-Za-z_][A-Za-z0-9_.:-]*", target):
                    errors.append(f"CSS url() externo o no local no permitido en {relative}: {target[:100]!r}.")
    return errors


def validate_catalog(root: Path = ROOT) -> list[str]:
    errors: list[str] = []
    try:
        tree = json.loads((root / "res/json/library-tree.json").read_text(encoding="utf-8"))
        catalog_text = (root / CATALOG).read_text(encoding="utf-8")
        library_js = (root / "res/js/application-library.js").read_text(encoding="utf-8")
        page_js = (root / "res/js/page.js").read_text(encoding="utf-8")
        icon_readme = (root / "images/apps/README.md").read_text(encoding="utf-8")
        audit = json.loads((root / "res/json/application-audit.json").read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        return [f"No se pudo cargar el catálogo o sus metadatos: {error}"]

    parser = CatalogParser()
    parser.feed(catalog_text)
    if not parser.cards:
        errors.append("El catálogo no contiene tarjetas de aplicaciones.")
    hrefs: set[str] = set()
    for card in parser.cards:
        href = card["href"]
        if not href.startswith("./apps/") or not href.endswith(".html"):
            errors.append(f"Enlace de ficha no canónico: {href!r}.")
            continue
        if href in hrefs:
            errors.append(f"Enlace de ficha duplicado: {href}.")
        hrefs.add(href)
        target = (root / "subpags/software/apps" / href[len("./apps/"):]).resolve()
        try:
            target.relative_to(root.resolve())
        except ValueError:
            errors.append(f"Enlace de ficha fuera del proyecto: {href}.")
        else:
            if not target.is_file():
                errors.append(f"Ficha enlazada inexistente: {href}.")

    def walk(nodes: list[dict]) -> list[str]:
        found: list[str] = []
        for node in nodes:
            path = node.get("path")
            if isinstance(path, str) and path.startswith("subpags/software/apps/") and path != "subpags/software/apps/index.html":
                found.append(path)
            if isinstance(node.get("children"), list):
                found.extend(walk(node["children"]))
        return found

    tree_apps = set(walk(tree.get("sections", [])))
    catalog_apps = {"subpags/software/apps/" + href[len("./apps/"):] for href in hrefs}
    if catalog_apps != tree_apps:
        missing_tree = sorted(catalog_apps - tree_apps)
        missing_catalog = sorted(tree_apps - catalog_apps)
        if missing_tree:
            errors.append("Fichas no registradas en library-tree.json: " + ", ".join(missing_tree))
        if missing_catalog:
            errors.append("Entradas de la biblioteca ausentes del catálogo: " + ", ".join(missing_catalog))

    if not parser.cards:
        errors.append("El catálogo no puede quedarse sin aplicaciones.")

    software_section = next((item for item in tree.get("sections", []) if item.get("cat") == "software"), {})
    categories = [item for item in software_section.get("children", []) if item.get("cat") != "apps"]
    for category in categories:
        category_path = category.get("path")
        if not isinstance(category_path, str):
            errors.append(f"Categoría sin ruta: {category.get('name')!r}.")
            continue
        try:
            category_html = (root / category_path).read_text(encoding="utf-8")
        except OSError:
            errors.append(f"Portada de categoría inexistente: {category_path}.")
            continue
        actual_cards = len(re.findall(r'class="category-app-card"', category_html))
        expected_cards = len(category.get("children", []))
        if actual_cards != expected_cards:
            errors.append(
                f"Tarjetas de categoría desincronizadas en {category_path}: "
                f"árbol {expected_cards}, portada {actual_cards}."
            )
        declared = re.search(
            r'<strong>(\d+|—)</strong>\s+(?:aplicación|aplicaciones|extensión|extensiones)\s+catalogadas?',
            category_html,
        )
        if not declared:
            errors.append(f"Recuento editorial incorrecto o ausente en {category_path}.")
        elif declared.group(1).isdigit() and int(declared.group(1)) != expected_cards:
            errors.append(f"Recuento editorial desincronizado en {category_path}.")
        elif declared.group(1) == "—" and (
            "res/js/page.js" not in category_html
            or 'querySelector(".category-meta strong")' not in page_js
        ):
            errors.append(f"Recuento editorial dinámico sin controlador en {category_path}.")
        detail_count = re.search(r'<p>\s*(\d+|—)\s+fichas? disponibles?', category_html)
        if not detail_count:
            errors.append(f"Recuento de fichas desincronizado en {category_path}.")
        elif detail_count.group(1).isdigit() and int(detail_count.group(1)) != expected_cards:
            errors.append(f"Recuento de fichas incorrecto en {category_path}.")
        elif detail_count.group(1) == "—" and (
            "res/js/page.js" not in category_html
            or 'querySelector(".category-apps-heading p")' not in page_js
        ):
            errors.append(f"Recuento de fichas dinámico sin controlador en {category_path}.")

    if not isinstance(audit, dict):
        errors.append("application-audit.json debe contener un objeto JSON.")
        audit = {}
    audit_records = audit.get("applications", [])
    if not isinstance(audit_records, list):
        errors.append("applications en application-audit.json debe ser una lista.")
        audit_records = []
    audit_by_path = {item.get("path"): item for item in audit_records if isinstance(item, dict)}
    if len(audit_records) != len(tree_apps) or set(audit_by_path) != tree_apps:
        errors.append("El registro de auditoría debe contener exactamente una entrada por ficha del catálogo.")
    if len({item.get("id") for item in audit_records if isinstance(item, dict)}) != len(audit_records):
        errors.append("Hay identificadores duplicados en application-audit.json.")
    audit_ids = {item.get("id") for item in audit_records if isinstance(item, dict)}
    excluded_records = audit.get("excluded", [])
    if not isinstance(excluded_records, list):
        errors.append("excluded en application-audit.json debe ser una lista.")
        excluded_records = []
    excluded_ids = [item.get("id") for item in excluded_records if isinstance(item, dict)]
    if len(set(excluded_ids)) != len(excluded_ids):
        errors.append("Hay identificadores duplicados en la lista de exclusiones.")
    for excluded in excluded_records:
        if not isinstance(excluded, dict):
            errors.append("Entrada de exclusión no válida.")
            continue
        if not excluded.get("id") or not excluded.get("reason") or not excluded.get("decisionDate"):
            errors.append("Cada exclusión debe indicar id, fecha y motivo.")
        else:
            try:
                decision_date = date.fromisoformat(excluded["decisionDate"])
                if decision_date.isoformat() != excluded["decisionDate"]:
                    raise ValueError("fecha no canónica")
            except (TypeError, ValueError):
                errors.append(f"Fecha decisionDate no válida para {excluded.get('id')!r}.")
        if excluded.get("id") in audit_ids:
            errors.append(f"La aplicación excluida {excluded.get('id')!r} sigue dentro del catálogo.")
        if excluded.get("path") in tree_apps or excluded.get("path") in catalog_apps:
            errors.append(f"La ficha excluida {excluded.get('id')!r} ha reaparecido en el catálogo.")

    allowed_status = {"verified", "partial", "pending"}
    for record in audit_records:
        if not isinstance(record, dict):
            errors.append("Entrada de auditoría no válida.")
            continue
        if record.get("status") not in allowed_status:
            errors.append(f"Estado de auditoría desconocido para {record.get('id')!r}.")
        if "licenseModel" in record:
            errors.append(f"Campo obsoleto licenseModel en {record.get('id')!r}; usa licenseType y pricingModel.")
        errors.extend(validate_license_metadata(record))
        license_type = record.get("licenseType")
        pricing_model = record.get("pricingModel")
        if license_type is not None and not is_supported_license_type(license_type):
            errors.append(f"licenseType no válido para {record.get('id')!r}.")
        if pricing_model is not None and not is_supported_pricing_model(pricing_model):
            errors.append(f"pricingModel no válido para {record.get('id')!r}.")
        detail_path = record.get("path")
        if isinstance(detail_path, str) and (root / detail_path).is_file():
            detail_html = (root / detail_path).read_text(encoding="utf-8")
            for field, meta_name, expected, validator_fn in (
                ("licenseType", "application-license-type", license_type, is_supported_license_type),
                ("pricingModel", "application-pricing-model", pricing_model, is_supported_pricing_model),
            ):
                meta_match = re.search(
                    rf'<meta\s+name=["\']{re.escape(meta_name)}["\']\s+content=["\']([^"\']+)["\']',
                    detail_html,
                    re.IGNORECASE,
                )
                actual = meta_match.group(1) if meta_match else None
                if actual != expected:
                    errors.append(
                        f"{field} desincronizado para {record.get('id')!r}: "
                        f"el JSON y {meta_name} deben coincidir."
                    )
                if actual is not None and not validator_fn(actual):
                    errors.append(f"{meta_name} no válido en {detail_path}.")
        license_spdx = record.get("licenseSpdx")
        if license_spdx is not None and not is_supported_spdx_license_id(license_spdx):
            errors.append(
                f"licenseSpdx no admitido para {record.get('id')!r}: "
                "debe ser un identificador o expresión del subconjunto SPDX admitido; "
                "comprueba operadores, paréntesis, identificadores y excepciones permitidos."
            )
        if isinstance(detail_path, str) and (root / detail_path).is_file():
            spdx_meta = re.search(
                r'<meta\s+name=["\']application-license-spdx["\']\s+content=["\']([^"\']+)["\']',
                detail_html,
                re.IGNORECASE,
            )
            page_spdx = spdx_meta.group(1) if spdx_meta else None
            if page_spdx != license_spdx:
                errors.append(
                    f"licenseSpdx desincronizado para {record.get('id')!r}: "
                    "application-audit.json y application-license-spdx deben coincidir."
                )
            if page_spdx is not None and not is_supported_spdx_license_id(page_spdx):
                errors.append(f"application-license-spdx no válido en {detail_path}.")
        sources = record.get("sources")
        license_repository = record.get("licenseRepository")
        license_source = record.get("licenseSource")
        valid_sources = sources if isinstance(sources, list) else []
        if license_repository is not None and (
            not isinstance(license_repository, str)
            or not license_repository.startswith("https://github.com/")
            or license_repository not in valid_sources
        ):
            errors.append(
                f"licenseRepository no válido para {record.get('id')!r}: "
                "debe ser un repositorio GitHub principal incluido en sources."
            )
        if license_source is not None and (
            not isinstance(license_source, str)
            or not re.fullmatch(r"https://[^/\s]+(?:/[^\s]*)?", license_source)
            or license_source not in valid_sources
        ):
            errors.append(
                f"licenseSource no válido para {record.get('id')!r}: "
                "debe ser una fuente HTTPS oficial incluida en sources."
            )
        if license_spdx is not None and not license_repository and not license_source:
            errors.append(
                f"La ficha {record.get('id')!r} necesita licenseRepository o licenseSource "
                "para comparar la licencia con una fuente oficial."
            )
        if not isinstance(sources, list) or not all(
            isinstance(url, str) and url.startswith("https://") for url in sources
        ):
            errors.append(f"Fuentes no válidas para {record.get('id')!r}.")
        if record.get("status") == "verified" and (
            not record.get("lastVerified") or not sources
        ):
            errors.append(f"La ficha verificada {record.get('id')!r} necesita fecha y fuentes.")
        if record.get("status") == "partial" and (not record.get("lastVerified") or not sources):
            errors.append(f"La ficha parcialmente verificada {record.get('id')!r} necesita fecha y fuentes.")
        if record.get("status") == "pending" and record.get("lastVerified") is not None:
            errors.append(f"La ficha pendiente {record.get('id')!r} no puede tener fecha de verificación.")
    if audit.get("version") != 3 or not isinstance(audit.get("updated"), str):
        errors.append("Metadatos de application-audit.json no válidos.")
    else:
        try:
            updated_date = date.fromisoformat(audit["updated"])
            if updated_date.isoformat() != audit["updated"]:
                raise ValueError("fecha no canónica")
        except ValueError:
            errors.append("updated en application-audit.json debe ser una fecha ISO YYYY-MM-DD válida.")

    for record in audit_records:
        if not isinstance(record, dict):
            continue
        verified = record.get("lastVerified")
        if verified is not None:
            try:
                parsed_date = date.fromisoformat(verified)
                if parsed_date.isoformat() != verified:
                    raise ValueError("fecha no canónica")
            except (TypeError, ValueError):
                errors.append(f"Fecha lastVerified no válida para {record.get('id')!r}.")

    count_pattern = re.compile(
        r'<section class="library-category" id="library-category-(\d+)"[^>]*>.*?'
        r'<span class="library-category-count">(\d+|—)</span>',
        re.S,
    )
    dynamic_library_counts = (
        'category.querySelector(".library-category-count")' in library_js
        and "categoryCount.textContent = count +" in library_js
    )
    for category_id, declared_count in count_pattern.findall(catalog_text):
        actual_count = parser.category_counts.get("library-category-" + category_id, 0)
        if declared_count.isdigit() and actual_count != int(declared_count):
            errors.append(
                f"Recuento incorrecto en la categoría {category_id}: "
                f"declara {declared_count}, contiene {actual_count} tarjetas."
            )
        elif declared_count == "—" and not dynamic_library_counts:
            errors.append(f"Recuento dinámico sin controlador en la categoría {category_id}.")
    if len(count_pattern.findall(catalog_text)) != len(parser.category_counts):
        errors.append("El catálogo debe mostrar un contador por cada categoría.")

    match = ICON_MAP.search(library_js)
    extension_match = ICON_EXTENSIONS.search(library_js)
    extensions = dict(ICON_EXTENSION_ENTRY.findall(extension_match.group(1))) if extension_match else {}
    if not match:
        errors.append("No se encontró el mapa de iconos del catálogo.")
    else:
        for app_slug, icon_slug in ICON_ENTRY.findall(match.group(1)):
            extension = extensions.get(app_slug, "svg")
            icon_path = root / "images/apps" / f"{icon_slug}.{extension}"
            if not icon_path.is_file():
                errors.append(f"Icono asignado a {app_slug} inexistente: {icon_path.relative_to(root)}.")
                continue
            if extension == "svg":
                errors.extend(validate_svg_file(icon_path, root))
                continue
            try:
                raw_icon = icon_path.read_bytes()
            except OSError as error:
                errors.append(f"No se pudo leer el icono {icon_path.relative_to(root)}: {error}.")
                continue
            if len(raw_icon) > 2 * 1024 * 1024:
                errors.append(f"Icono raster demasiado grande (máximo 2 MiB): {icon_path.relative_to(root)}.")
            elif extension == "png" and not raw_icon.startswith(b"\x89PNG\r\n\x1a\n"):
                errors.append(f"PNG no válido: {icon_path.relative_to(root)}.")
            elif extension == "ico" and not raw_icon.startswith(b"\x00\x00\x01\x00"):
                errors.append(f"ICO no válido: {icon_path.relative_to(root)}.")
            elif extension == "gif" and not raw_icon.startswith((b"GIF87a", b"GIF89a")):
                errors.append(f"GIF no válido: {icon_path.relative_to(root)}.")
    if "CC0 1.0" not in icon_readme or "simple-icons" not in icon_readme.lower():
        errors.append("La procedencia y licencia de los logotipos debe documentar Simple Icons y CC0 1.0.")
    return errors


def main() -> int:
    errors = validate_catalog()
    if errors:
        for error in errors:
            print("ERROR: " + error, file=sys.stderr)
        return 1
    print("OK: catálogo, fichas, árbol y logotipos SVG íntegros.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
