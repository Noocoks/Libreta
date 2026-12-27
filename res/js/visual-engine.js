/* Libreta / motor visual compartido
 * Coordina estados de puntero y foco con delegación de eventos.
 * No sustituye los motores funcionales ni depende de nodos estáticos.
 */
(function () {
    "use strict";

    if (window.libretaVisualEngineReady) return;

    var interactiveSelector = [
        ".tree li",
        ".tree a",
        ".tree button",
        "a",
        "button",
        "summary",
        ".box",
        ".code-card",
        ".facet-option",
        ".facet-trigger",
        ".home-source",
        ".home-visual-card",
        ".glossary-directory-grid > a",
        ".tree-footer-box",
        ".reader-settings",
        ".recent-pages",
        ".knowledge-dashboard",
        ".content-search-results",
        ".reading-index",
        ".accordion",
        ".page-export-button"
    ].join(",");

    var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    var hovered = new Set();
    var focused = new Set();
    var active = new Set();

    function closestInteractive(target) {
        return target && target.nodeType === 1 ? target.closest(interactiveSelector) : null;
    }

    function relatedTreeItem(element) {
        return element && element.closest ? element.closest(".tree li") : null;
    }

    function addState(set, element, className) {
        if (!element || set.has(element)) return;
        set.add(element);
        element.classList.add(className);
    }

    function clearState(set, className, relatedTarget) {
        set.forEach(function (element) {
            if (relatedTarget && element.contains(relatedTarget)) return;
            element.classList.remove(className);
            set.delete(element);
        });
    }

    function applyPointerState(event) {
        if (!finePointer.matches) return;
        var target = closestInteractive(event.target);
        if (!target) return;
        addState(hovered, target, "visual-hover");
        addState(hovered, relatedTreeItem(target), "visual-hover");
    }

    document.addEventListener("pointerover", applyPointerState, { passive: true });
    document.addEventListener("pointerout", function (event) {
        if (!finePointer.matches) return;
        clearState(hovered, "visual-hover", event.relatedTarget);
    }, { passive: true });

    document.addEventListener("pointerdown", function (event) {
        var target = closestInteractive(event.target);
        if (!target) return;
        addState(active, target, "visual-active");
    }, { passive: true });

    document.addEventListener("pointerup", function () {
        clearState(active, "visual-active", null);
    }, { passive: true });

    document.addEventListener("pointercancel", function () {
        clearState(active, "visual-active", null);
    }, { passive: true });

    document.addEventListener("focusin", function (event) {
        var target = closestInteractive(event.target);
        if (!target) return;
        addState(focused, target, "visual-focus");
        addState(focused, relatedTreeItem(target), "visual-focus");
    });

    document.addEventListener("focusout", function (event) {
        clearState(focused, "visual-focus", event.relatedTarget);
    });

    finePointer.addEventListener("change", function (event) {
        if (!event.matches) clearState(hovered, "visual-hover", null);
    });

    window.libretaVisualEngineReady = true;
}());
