#!/usr/bin/env python3
"""Valida el registro editorial de candidatas de la Biblioteca."""
from __future__ import annotations

import json
import re
import sys
import unicodedata
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
REGISTER = "docs/application-candidate-register.json"
INVENTORY = "images/apps/INVENTORY.md"
SCORE_KEYS = {"utility", "maintenance", "privacy", "freeTier", "distinctiveness"}
STATUSES = {"pending-research", "researched", "approved", "implemented", "rejected", "already-in-catalog"}


def normalize_name(value: str) -> str:
    decomposed = unicodedata.normalize("NFKD", value.casefold())
    ascii_value = "".join(char for char in decomposed if not unicodedata.combining(char))
    return re.sub(r"[^a-z0-9]+", " ", ascii_value).strip()


def weighted_score(scores: dict, weights: dict) -> float:
    return sum(scores[key] * weights[key] for key in SCORE_KEYS)


def validate_candidate_register(root: Path = ROOT) -> list[str]:
    errors: list[str] = []
    try:
        data = json.loads((root / REGISTER).read_text(encoding="utf-8"))
        inventory_text = (root / INVENTORY).read_text(encoding="utf-8")
    except (OSError, json.JSONDecodeError) as error:
        return [f"No se pudo leer el registro o inventario de candidatas: {error}"]

    if not isinstance(data, dict) or data.get("version") != 1:
        return ["El registro de candidatas debe ser un objeto versionado (version=1)."]
    try:
        updated = date.fromisoformat(data.get("updated", ""))
        if updated.isoformat() != data.get("updated"):
            raise ValueError("fecha no canónica")
    except (TypeError, ValueError):
        errors.append("updated debe ser una fecha ISO YYYY-MM-DD válida.")

    score_scale = data.get("scoreScale")
    if score_scale != {"minimum": 0, "maximum": 5}:
        errors.append("scoreScale debe definir el rango admitido de 0 a 5.")

    weights = data.get("scoringWeights")
    if not isinstance(weights, dict) or set(weights) != SCORE_KEYS:
        errors.append("scoringWeights debe definir exactamente las cinco dimensiones.")
        weights = {}
    elif any(not isinstance(value, (int, float)) or isinstance(value, bool) or value < 0 for value in weights.values()) or abs(sum(weights.values()) - 1.0) > 0.000001:
        errors.append("Los pesos deben ser números no negativos que sumen exactamente 1.")
    threshold = data.get("approvalThreshold")
    if not isinstance(threshold, (int, float)) or isinstance(threshold, bool) or not 0 <= threshold <= 5:
        errors.append("approvalThreshold debe estar entre 0 y 5.")

    rows = [(name, slug) for name, slug in re.findall(r"^\|\s*(.*?)\s*\|\s*([a-z0-9-]+)\s*\|$", inventory_text, re.M) if slug != "---"]
    inventory_names = {normalize_name(name) for name, _ in rows}
    inventory_slugs = {slug for _, slug in rows}
    inventory_by_slug = {slug: normalize_name(name) for name, slug in rows}
    applications = data.get("applications")
    if not isinstance(applications, list) or not applications:
        return errors + ["applications debe ser una lista no vacía."]

    seen_ids: set[str] = set()
    seen_names: set[str] = set()
    overlap_groups: dict[str, list[dict]] = {}
    for index, item in enumerate(applications):
        location = f"applications[{index}]"
        if not isinstance(item, dict):
            errors.append(f"{location} debe ser un objeto.")
            continue
        app_id = item.get("id")
        name = item.get("name")
        if not isinstance(app_id, str) or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", app_id):
            errors.append(f"{location}.id no es un slug válido.")
        elif app_id in seen_ids:
            errors.append(f"Identificador de candidata duplicado: {app_id}.")
        else:
            seen_ids.add(app_id)
        if not isinstance(name, str) or not name.strip():
            errors.append(f"{location}.name debe ser texto no vacío.")
            normalized = ""
        else:
            normalized = normalize_name(name)
            if normalized in seen_names:
                errors.append(f"Nombre de candidata duplicado: {name}.")
            seen_names.add(normalized)
            if isinstance(app_id, str) and app_id != normalized.replace(" ", "-"):
                errors.append(f"{location}.id debe corresponder al nombre normalizado de la candidata.")
        if not isinstance(item.get("category"), str) or not item["category"].strip():
            errors.append(f"{location}.category debe ser texto no vacío.")
        if not isinstance(item.get("purpose"), str) or not item["purpose"].strip():
            errors.append(f"{location}.purpose debe explicar una utilidad concreta.")
        status = item.get("status")
        if status not in STATUSES:
            errors.append(f"{location}.status no válido.")
        if normalized in inventory_names and status not in {"already-in-catalog", "implemented"}:
            errors.append(f"La candidata {name!r} ya figura en INVENTORY.md; debe marcarse como implementada o ya catalogada.")
        if status in {"already-in-catalog", "implemented"}:
            matched_slug = item.get("matchedInventorySlug")
            if matched_slug not in inventory_slugs:
                errors.append(f"{location} debe enlazar a un slug existente mediante matchedInventorySlug.")
            elif normalized != inventory_by_slug[matched_slug]:
                errors.append(f"{location}.matchedInventorySlug no corresponde al nombre de la aplicación.")
        approval_override = item.get("approvalOverride")
        if approval_override is not None and (
            status != "implemented" or not isinstance(approval_override, str) or not approval_override.strip()
        ):
            errors.append(f"{location}.approvalOverride solo puede ser una justificación no vacía de una implementación aprobada.")

        overlap_group = item.get("overlapGroup")
        related_slugs = item.get("relatedCatalogSlugs", [])
        if overlap_group is not None:
            if not isinstance(overlap_group, str) or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", overlap_group):
                errors.append(f"{location}.overlapGroup debe ser un identificador simple.")
            else:
                overlap_groups.setdefault(overlap_group, []).append(item)
        if not isinstance(related_slugs, list) or any(slug not in inventory_slugs for slug in related_slugs):
            errors.append(f"{location}.relatedCatalogSlugs debe referenciar únicamente fichas existentes.")
        if (overlap_group or related_slugs) and not str(item.get("overlapNotes") or "").strip():
            errors.append(f"{location} necesita overlapNotes para justificar el solapamiento funcional.")

        source = item.get("officialSource")
        try:
            parsed_source = urlsplit(source) if isinstance(source, str) else None
        except ValueError:
            parsed_source = None
        if not parsed_source or parsed_source.scheme != "https" or not parsed_source.hostname:
            errors.append(f"{location}.officialSource debe ser una URL HTTPS válida.")

        scores = item.get("scores")
        if not isinstance(scores, dict) or set(scores) != SCORE_KEYS:
            errors.append(f"{location}.scores debe definir exactamente las cinco dimensiones.")
            scores = {}
        else:
            values = list(scores.values())
            if any(value is not None and (not isinstance(value, (int, float)) or isinstance(value, bool) or not 0 <= value <= 5) for value in values):
                errors.append(f"{location}.scores solo admite números de 0 a 5 o null.")
            complete = all(value is not None for value in values)
            if status == "pending-research" and any(value is not None for value in values):
                errors.append(f"{location}: una candidata pendiente no puede tener puntuaciones parciales.")
            if status in {"researched", "approved", "implemented", "rejected"} and not complete:
                errors.append(f"{location}: el estado {status} exige las cinco puntuaciones.")
            if status in {"approved", "implemented"} and complete and weights and isinstance(threshold, (int, float)):
                total = weighted_score(scores, weights)
                below_threshold = total < threshold or any(scores[key] < 3 for key in ("maintenance", "privacy", "freeTier"))
                if below_threshold and not (status == "implemented" and isinstance(approval_override, str) and approval_override.strip()):
                    errors.append(f"{location}: no alcanza los umbrales de aprobación ({total:.2f}/5) y necesita una justificación explícita.")

        reviewed = item.get("reviewedAt")
        if status in {"researched", "approved", "implemented", "rejected"}:
            try:
                parsed_date = date.fromisoformat(reviewed)
                if parsed_date.isoformat() != reviewed:
                    raise ValueError("fecha no canónica")
            except (TypeError, ValueError):
                errors.append(f"{location}.reviewedAt debe ser una fecha ISO para estados revisados.")
        if status == "researched" and not str(item.get("reviewNotes") or "").strip():
            errors.append(f"{location}: una candidata investigada necesita reviewNotes con evidencias y límites.")
        if status == "rejected" and not str(item.get("decisionReason") or "").strip():
            errors.append(f"{location}: una candidata descartada necesita decisionReason.")
        if status in {"approved", "implemented"} and not str(item.get("reviewNotes") or "").strip():
            errors.append(f"{location}: una candidata aprobada o implementada necesita reviewNotes.")
        if status == "implemented" and not str(item.get("decisionReason") or "").strip():
            errors.append(f"{location}: una candidata implementada necesita decisionReason.")
    for group, members in overlap_groups.items():
        if len(members) > 1:
            for member in members:
                if not str(member.get("overlapNotes") or "").strip():
                    errors.append(f"El grupo funcional {group!r} necesita una nota de diferenciación para cada candidata.")
    return errors


def main() -> int:
    errors = validate_candidate_register()
    if errors:
        print("\n".join(f"[ERROR] {error}" for error in errors))
        return 1
    print("[OK] Registro de candidatas coherente.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
