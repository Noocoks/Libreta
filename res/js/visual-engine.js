/* Motor visual compartido de Libreta.
   Se carga una vez por documento: ventana principal y cada documento interior.
   No sustituye los módulos funcionales; coordina únicamente estados de puntero/foco.
*/
(function () {
    "use strict";

    var root = document.documentElement;
    var body = document.body;
    var pointerSupport = window.matchMedia("(hover: hover) and (pointer: fine)");
    var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    var surfaceSelector = [
        "a", "button", "input", "select", "textarea", "summary", '[role="button"]',
        ".tag", ".box", ".code-card", ".facet-trigger", ".facet-option",
        ".facet-dictionary-entry", ".glossary-directory-grid>a", ".home-source",
        ".home-visual-card", ".tree li", ".tree-footer-box", ".reader-settings",
        ".recent-pages", ".knowledge-dashboard", ".content-search-results",
        ".reading-index", ".accordion", ".page-export-button", ".glossary-term"
    ].join(",");
    var activeSurface = null;
    var pointerPosition = null;
    var frameRequest = 0;
    var enabled = pointerSupport.matches && !reducedMotion.matches;

    function setEngineState(state) {
        root.setAttribute("data-visual-engine", state);
    }

    function closestSurface(target) {
        if (!target || target.nodeType !== 1 || typeof target.closest !== "function") return null;
        return target.closest(surfaceSelector);
    }

    function clearSurface(surface) {
        if (!surface) return;
        surface.classList.remove("visual-hover", "visual-pressed");
        if (surface.dataset.visualState === "hover" || surface.dataset.visualState === "pressed") {
            delete surface.dataset.visualState;
        }
        surface.style.removeProperty("--visual-local-x");
        surface.style.removeProperty("--visual-local-y");
    }

    function schedulePointerUpdate(event) {
        if (!enabled || (event.pointerType && event.pointerType === "touch")) return;
        pointerPosition = { x: event.clientX, y: event.clientY };
        if (frameRequest) return;

        frameRequest = window.requestAnimationFrame(function () {
            frameRequest = 0;
            if (!pointerPosition) return;

            var x = pointerPosition.x;
            var y = pointerPosition.y;
            root.style.setProperty("--visual-pointer-x", (x / Math.max(window.innerWidth, 1) * 100).toFixed(2) + "%");
            root.style.setProperty("--visual-pointer-y", (y / Math.max(window.innerHeight, 1) * 100).toFixed(2) + "%");
            if (body) body.classList.add("visual-pointer-active");

            if (activeSurface && activeSurface.isConnected) {
                var rect = activeSurface.getBoundingClientRect();
                var localX = Math.max(0, Math.min(100, (x - rect.left) / Math.max(rect.width, 1) * 100));
                var localY = Math.max(0, Math.min(100, (y - rect.top) / Math.max(rect.height, 1) * 100));
                activeSurface.style.setProperty("--visual-local-x", localX.toFixed(2) + "%");
                activeSurface.style.setProperty("--visual-local-y", localY.toFixed(2) + "%");
            }
        });
    }

    function handlePointerOver(event) {
        if (!enabled || (event.pointerType && event.pointerType === "touch")) return;
        var next = closestSurface(event.target);
        if (!next || next === activeSurface || (activeSurface && activeSurface.contains(next))) {
            schedulePointerUpdate(event);
            return;
        }
        if (activeSurface && activeSurface.contains(event.relatedTarget)) {
            schedulePointerUpdate(event);
            return;
        }
        clearSurface(activeSurface);
        activeSurface = next;
        activeSurface.classList.add("visual-hover");
        activeSurface.dataset.visualState = "hover";
        schedulePointerUpdate(event);
    }

    function handlePointerOut(event) {
        if (!enabled || !activeSurface || activeSurface.contains(event.relatedTarget)) return;
        var leaving = activeSurface;
        activeSurface = null;
        clearSurface(leaving);
    }

    function handlePointerDown(event) {
        if (!enabled || (event.pointerType && event.pointerType === "touch")) return;
        var surface = closestSurface(event.target);
        if (!surface) return;
        surface.classList.add("visual-pressed");
        surface.dataset.visualState = "pressed";
    }

    function handlePointerUp(event) {
        var surface = closestSurface(event.target);
        if (!surface) return;
        surface.classList.remove("visual-pressed");
        if (surface.classList.contains("visual-hover")) surface.dataset.visualState = "hover";
        else delete surface.dataset.visualState;
    }

    function handleFocusIn(event) {
        var surface = closestSurface(event.target);
        if (surface) surface.classList.add("visual-focus");
    }

    function handleFocusOut(event) {
        var surface = closestSurface(event.target);
        if (surface && !surface.contains(event.relatedTarget)) surface.classList.remove("visual-focus");
    }

    function resetPointer() {
        pointerPosition = null;
        if (frameRequest) {
            window.cancelAnimationFrame(frameRequest);
            frameRequest = 0;
        }
        root.style.setProperty("--visual-pointer-x", "-100%");
        root.style.setProperty("--visual-pointer-y", "-100%");
        if (body) body.classList.remove("visual-pointer-active");
        clearSurface(activeSurface);
        activeSurface = null;
    }

    if (!pointerSupport.matches) {
        setEngineState("static");
        return;
    }
    if (reducedMotion.matches) {
        setEngineState("reduced-motion");
        return;
    }

    setEngineState("ready");
    document.addEventListener("pointermove", schedulePointerUpdate, { passive: true });
    document.addEventListener("pointerover", handlePointerOver, true);
    document.addEventListener("pointerout", handlePointerOut, true);
    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("pointerup", handlePointerUp, true);
    document.addEventListener("pointercancel", handlePointerUp, true);
    document.addEventListener("focusin", handleFocusIn, true);
    document.addEventListener("focusout", handleFocusOut, true);
    document.addEventListener("visibilitychange", function () {
        if (document.hidden) resetPointer();
    });
    window.addEventListener("blur", resetPointer);
    window.addEventListener("pointerleave", resetPointer);
    pointerSupport.addEventListener("change", function (event) {
        if (!event.matches) resetPointer();
        setEngineState(event.matches && !reducedMotion.matches ? "ready" : "static");
    });
    reducedMotion.addEventListener("change", function (event) {
        if (event.matches) resetPointer();
        setEngineState(event.matches ? "reduced-motion" : (pointerSupport.matches ? "ready" : "static"));
    });
})();
