/* El motor visual se carga desde el punto común de todos los documentos interiores. */
(function loadVisualEngine() {
    if (window.libretaVisualEngineReady || document.querySelector("script[data-libreta-visual-engine]")) return;

    var currentScript = document.currentScript;
    if (!currentScript || !currentScript.src) return;

    var visualEngine = document.createElement("script");
    visualEngine.src = new URL("visual-engine.js", currentScript.src).href;
    visualEngine.async = true;
    visualEngine.dataset.libretaVisualEngine = "true";
    document.head.appendChild(visualEngine);
})();

/* Breadcrumbs universales: árbol central en el iframe y el mismo árbol para URL directa. */
var parentOrigin = null;
var embeddedInWiki = window.parent !== window;
var HOME_PATH = "subpags/inicio.html";
try {
    parentOrigin = new URL(document.referrer).origin;
} catch (error) {
    parentOrigin = null;
}

function getPublicRoutePath(path) {
    return typeof path === "string" ? path.replace(/\/index\.html$/i, "/") : path;
}

function normalizeIndexLinks() {
    document.querySelectorAll("a[href]").forEach(function (link) {
        var href = link.getAttribute("href");
        if (!href || href.trim().startsWith("#")) return;

        var target;
        try {
            target = new URL(href, window.location.href);
        } catch (error) {
            return;
        }

        if (target.origin !== window.location.origin || !/\/index\.html$/i.test(target.pathname)) return;

        var separatorIndex = href.search(/[?#]/);
        var pathPart = separatorIndex === -1 ? href : href.slice(0, separatorIndex);
        var suffix = separatorIndex === -1 ? "" : href.slice(separatorIndex);
        var cleanPath = pathPart.replace(/index\.html$/i, "");
        if (!cleanPath) cleanPath = "./";
        link.setAttribute("href", cleanPath + suffix);
    });

    /* También limpia las visitas directas que aún lleguen con /index.html. */
    if (!embeddedInWiki) {
        var currentUrl = new URL(window.location.href);
        if (/\/index\.html$/i.test(currentUrl.pathname)) {
            currentUrl.pathname = currentUrl.pathname.replace(/index\.html$/i, "");
            window.history.replaceState(window.history.state, "", currentUrl.href);
        }
    }
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", normalizeIndexLinks, { once: true });
} else {
    normalizeIndexLinks();
}


function loadApplicationDetailLibrary() {
    if (!document.querySelector(".application-detail-hero")) return;
    if (document.querySelector('script[data-application-detail-library]')) return;
    var script = document.createElement("script");
    script.src = "/Libreta/res/js/application-library.js";
    script.async = true;
    script.setAttribute("data-application-detail-library", "true");
    document.head.appendChild(script);
}
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", loadApplicationDetailLibrary, { once: true });
} else {
    loadApplicationDetailLibrary();
}

function removeLocalBreadcrumbs() {
    document.querySelectorAll(".application-breadcrumb").forEach(function (item) { item.remove(); });
}
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", removeLocalBreadcrumbs, { once: true });
} else {
    removeLocalBreadcrumbs();
}

function findBreadcrumbPath(nodes, targetPath, parents) {
    parents = parents || [];
    targetPath = targetPath.replace(/^\/+/, "");
    for (var i = 0; i < nodes.length; i++) {
        var node = nodes[i];
        var next = parents.concat(node);
        if ((node.path || "").replace(/^\/+/, "") === targetPath) return next;
        if (Array.isArray(node.children)) {
            var found = findBreadcrumbPath(node.children, targetPath, next);
            if (found) return found;
        }
    }
    return null;
}

function collectBreadcrumbPaths(nodes, paths) {
    paths = paths || [];
    nodes.forEach(function (node) {
        if (typeof node.path === "string") paths.push(node.path.replace(/^\/+/, ""));
        if (Array.isArray(node.children)) collectBreadcrumbPaths(node.children, paths);
    });
    return paths;
}

function renderGlobalBreadcrumb(nodes, allowedPaths, basePath) {
    window.allowedTreePaths = Array.isArray(allowedPaths) ? allowedPaths : [];
    var breadcrumb = document.getElementById("auto-breadcrumb");
    if (!Array.isArray(nodes) || nodes.length <= 1) {
        if (breadcrumb) breadcrumb.remove();
        return;
    }
    if (!breadcrumb) {
        breadcrumb = document.createElement("nav");
        breadcrumb.id = "auto-breadcrumb";
        breadcrumb.setAttribute("aria-label", "Ruta de navegación");
        var main = document.querySelector("main.page") || document.querySelector("main");
        if (main) main.insertBefore(breadcrumb, main.firstChild);
        else {
            var heading = document.querySelector("h1");
            if (heading && heading.parentNode) heading.parentNode.insertBefore(breadcrumb, heading);
        }
    }

    breadcrumb.replaceChildren();
    nodes.forEach(function (node, index) {
        if (index > 0) {
            var separator = document.createElement("span");
            separator.className = "separator";
            separator.setAttribute("aria-hidden", "true");
            separator.textContent = "›";
            breadcrumb.appendChild(separator);
        }
        if (index < nodes.length - 1 && typeof node.path === "string") {
            var link = document.createElement("a");
            var normalizedPath = node.path.replace(/^\/+/, "");
            link.textContent = node.name;
            if (embeddedInWiki) {
                link.href = "#";
                link.addEventListener("click", function (event) {
                    event.preventDefault();
                    var pathIndex = window.allowedTreePaths.indexOf(normalizedPath);
                    if (pathIndex !== -1) window.parent.postMessage({ type: "navigate", pathIndex: pathIndex }, "*");
                });
            } else {
                link.href = new URL(getPublicRoutePath(normalizedPath), new URL(basePath, window.location.origin)).href;
            }
            breadcrumb.appendChild(link);
        } else {
            var current = document.createElement("span");
            current.className = "current";
            current.setAttribute("aria-current", "page");
            current.textContent = node.name;
            breadcrumb.appendChild(current);
        }
    });
}

window.addEventListener("message", function (event) {
    if (!embeddedInWiki || event.source !== window.parent || event.origin !== parentOrigin ||
        !event.data || typeof event.data !== "object" ||
        event.data.type !== "breadcrumb" || !Array.isArray(event.data.breadcrumb)) return;
    renderGlobalBreadcrumb(event.data.breadcrumb, event.data.allowedPaths, null);
});

function loadStandaloneBreadcrumb() {
    if (embeddedInWiki) return;
    var stylesheet = document.querySelector('link[href*="res/css/styles.css"]');
    if (!stylesheet) return;
    var stylesheetPath = new URL(stylesheet.href).pathname;
    var marker = "res/css/styles.css";
    var markerIndex = stylesheetPath.lastIndexOf(marker);
    if (markerIndex < 0) return;
    var basePath = stylesheetPath.slice(0, markerIndex);
    var currentPath = window.location.pathname.slice(basePath.length).replace(/^\/+/, "");
    if (!currentPath) return;
    if (currentPath.endsWith("/")) currentPath += "index.html";

    var baseUrl = new URL(basePath, window.location.origin);
    var files = ["tree.json", "library-tree.json", "modding-tree.json", "glossary.json"];
    Promise.all(files.map(function (file) {
        return fetch(new URL("res/json/" + file, baseUrl), { credentials: "same-origin" })
            .then(function (response) {
                if (!response.ok) throw new Error("No se pudo cargar " + file);
                return response.json();
            });
    })).then(function (data) {
        var glossaryPaths = ["subpags/diccionario/index.html"];
        if (data[3] && Array.isArray(data[3].concepts)) {
            data[3].concepts.forEach(function (item) {
                if (item && item.level >= 2 && typeof item.path === "string" &&
                    /^subpags\/diccionario\/[a-z0-9-]+\/index\.html$/.test(item.path)) {
                    glossaryPaths.push(item.path);
                }
            });
        }
        var dictionary = {
            name: "Diccionario",
            cat: "dictionary",
            path: "subpags/diccionario/index.html",
            children: data[3] && Array.isArray(data[3].concepts) ? data[3].concepts.filter(function (item) {
                return item && item.level >= 2 && typeof item.term === "string" &&
                    typeof item.path === "string" && glossaryPaths.indexOf(item.path) !== -1 &&
                    item.path !== "subpags/diccionario/index.html";
            }).map(function (item) { return { name: item.term, path: item.path }; }) : []
        };
        var root = {
            name: "Libreta",
            path: data[0].startPage || HOME_PATH,
            children: data[0].sections.concat(data[1].sections, data[2].sections, [dictionary])
        };
        var nodes = findBreadcrumbPath([root], currentPath);
        if (nodes && currentPath !== "subpags/software/apps/index.html") {
            nodes = nodes.filter(function (node) { return node.cat !== "apps"; });
        }
        var paths = collectBreadcrumbPaths([root]).concat(glossaryPaths);
        renderGlobalBreadcrumb(nodes || [], Array.from(new Set(paths)), basePath);
    }).catch(function (error) {
        console.warn("No se pudo resolver la ruta de navegación directa:", error);
    });
}
loadStandaloneBreadcrumb();

/* ==============================
   INTERCEPTAR ENLACES INTERNOS (BREADCRUMBS)
============================== */
document.addEventListener("click", function (e) {

    if (!embeddedInWiki || e.defaultPrevented) return;

    var link = e.target.closest
        ? e.target.closest("a")
        : null;

    if (!link || link.hasAttribute("download")) return;

    var href = link.getAttribute("href");
    if (!href || href.trim().startsWith("#")) return;

    var target;

    try {
        target = new URL(href, window.location.href);
    } catch (error) {
        return;
    }

    /*
     * Los enlaces HTTP(S) externos salen del iframe en una pestaña nueva.
     * Se aplica antes de comprobar modificadores para conservar Ctrl/Cmd+clic.
     */
    var navigationOrigin = parentOrigin || window.location.origin;
    if (
        (target.protocol === "http:" || target.protocol === "https:") &&
        target.origin !== navigationOrigin
    ) {
        link.target = "_blank";
        var relTokens = (link.getAttribute("rel") || "")
            .split(/\s+/)
            .filter(Boolean);
        ["noopener", "noreferrer"].forEach(function (token) {
            if (relTokens.indexOf(token) === -1) relTokens.push(token);
        });
        link.setAttribute("rel", relTokens.join(" "));
        return;
    }

    if (
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        (link.target && link.target.toLowerCase() !== "_self")
    ) {
        return;
    }

    /* Bloquear protocolos ejecutables; conservar mailto: y tel:. */
    if (
        target.protocol === "javascript:" ||
        target.protocol === "data:" ||
        target.protocol === "vbscript:"
    ) {
        e.preventDefault();
        return;
    }

    if (target.origin !== window.location.origin ||
        (target.protocol !== "http:" && target.protocol !== "https:")) {
        return;
    }

    var allowedPath = null;

    try {
        var basePath = new URL(".", document.referrer).pathname;
        var relative = target.pathname.startsWith(basePath)
            ? decodeURIComponent(target.pathname.slice(basePath.length))
            : "";
        var canonicalRelative = relative.endsWith("/") ? relative + "index.html" : relative;
        allowedPath = window.allowedTreePaths.indexOf(canonicalRelative) !== -1 ? canonicalRelative : null;
    } catch (error) {
        return;
    }

    /*
     * Solo las páginas registradas en el árbol se cargan dentro del
     * enrutador principal. Los recursos internos (imágenes, archivos,
     * documentos o enlaces con fragmentos) conservan su navegación normal.
     */
    if (!allowedPath) {
        return;
    }

    var pathIndex = window.allowedTreePaths.indexOf(allowedPath);
    if (pathIndex === -1) {
        return;
    }

    e.preventDefault();
    window.parent.postMessage({
        type: "navigate",
        pathIndex: pathIndex
    }, "*");

});

/* ==============================
   ATAJOS DE TECLADO DESDE FRAME A "X"
============================== */
document.addEventListener("keydown", function (ev) {

    if (ev.key === "Escape") {
        ev.preventDefault();
        window.parent.postMessage({ type: "toggle-index" }, "*");

        return;
    }

    var target = ev.target;
    var isEditable = target && (
        target.isContentEditable ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
    );

    if (ev.key !== "!" || isEditable) {
        return;
    }

    ev.preventDefault();
    window.parent.postMessage({ type: "focus-search" }, "*");
});

/* ==============================
   TAGS INTERACTIVAS
   Selección, deselección y
   sincronización con el buscador.
============================== */

/*INTERACCIÓN DESDE EL FRAME*/
function clearTagSelection() {

    var tags =
        document.querySelectorAll(
            ".tag"
        );

    for (var i = 0; i < tags.length; i++) {

        tags[i].classList.remove(
            "tag-match"
        );
    }
}

/* RESALTADO DESDE ÍNDICE */
window.addEventListener("message", function (e) {

    if (
        e.source !== window.parent ||
        e.origin !== parentOrigin ||
        !e.data ||
        typeof e.data !== "object" ||
        e.data.type !== "highlight-tag"
    ) {
        return;
    }

    clearTagSelection();

    if (!e.data.tag) {
        return;
    }

    var tags =
        document.querySelectorAll(
            ".tag"
        );

    for (var i = 0; i < tags.length; i++) {

        if (
            tags[i].textContent ===
            e.data.tag
        ) {
            tags[i].classList.add(
                "tag-match"
            );
        }
    }
});

/* FILTRADO POR TAGS */
document.addEventListener("click", function (ev) {

    if (!ev.target.classList.contains("tag")) {
        return;
    }

    var tag =
        ev.target.textContent.trim();

    /* si ya está seleccionada, desactivar */
    if (
        ev.target.classList.contains(
            "tag-match"
        )
    ) {

        clearTagSelection();

        window.parent.postMessage({ type: "clear-search" }, "*");

        return;
    }

    clearTagSelection();

    ev.target.classList.add(
        "tag-match"
    );

    window.parent.postMessage({ type: "search-tag", tag: tag }, "*");
});


/* ==============================
   PREFERENCIAS DE LECTURA
   El documento hijo no accede al almacenamiento del padre.
   Solo acepta valores enumerados enviados por la ventana contenedora.
============================== */
(function () {
    "use strict";

    var allowed = {
        textSize: ["small", "normal", "large"],
        readingWidth: ["compact", "normal", "wide"],
        spacing: ["compact", "normal", "relaxed"]
    };

    window.addEventListener("message", function (event) {
        if (event.source !== window.parent ||
            event.origin !== parentOrigin ||
            !event.data ||
            typeof event.data !== "object" ||
            event.data.type !== "reader-preferences") {
            return;
        }

        var values = event.data.preferences;
        if (!values || typeof values !== "object" || Array.isArray(values)) return;

        var normalized = {};
        Object.keys(allowed).forEach(function (key) {
            if (allowed[key].indexOf(values[key]) === -1) return;
            normalized[key] = values[key];
        });

        var page = document.querySelector(".page");
        if (!page) return;

        Object.keys(normalized).forEach(function (key) {
            page.dataset[key === "textSize" ? "textSize" :
                key === "readingWidth" ? "readingWidth" : "spacing"] = normalized[key];
        });
    });
})();


/* ==============================
   ÍNDICE DINÁMICO Y PROGRESO DE LECTURA
============================== */
(function () {
    "use strict";

    var cleanupReadingIndex = null;

    function createUniqueHeadingId(heading, usedIds) {
        var existing = heading.id;
        if (existing && !usedIds.has(existing)) {
            usedIds.add(existing);
            return existing;
        }

        var label = (heading.textContent || "").replace(/\s+/g, " ").trim();
        if (!label) return null;

        var slug = label.toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "") || "seccion";
        var candidate = existing && usedIds.has(existing)
            ? slug + "-seccion"
            : slug;
        var suffix = 2;

        while (usedIds.has(candidate) || document.getElementById(candidate)) {
            candidate = slug + "-" + suffix;
            suffix += 1;
        }

        heading.id = candidate;
        usedIds.add(candidate);
        return candidate;
    }

    function initReadingIndex() {
        if (cleanupReadingIndex) {
            cleanupReadingIndex();
            cleanupReadingIndex = null;
        }

        var page = document.querySelector(".page");
        if (!page) return;

        var previousIndex = page.querySelector(".reading-index");
        if (previousIndex) previousIndex.remove();
        var previousProgress = document.querySelector(".reading-progress");
        if (previousProgress) previousProgress.remove();

        var headings = Array.prototype.slice.call(
            page.querySelectorAll("h2, h3, h4")
        ).filter(function (heading) {
            return heading.textContent.trim() &&
                !heading.closest("[hidden], [aria-hidden='true']") &&
                heading.getClientRects().length > 0;
        });

        if (!headings.length) return;

        var headingSet = new Set(headings);
        var usedIds = new Set(
            Array.prototype.map.call(document.querySelectorAll("[id]"), function (element) {
                return !headingSet.has(element) ? element.id : "";
            }).filter(Boolean)
        );
        var entries = [];

        headings.forEach(function (heading, index) {
            var id = createUniqueHeadingId(heading, usedIds);
            if (id) entries.push({ heading: heading, id: id });
        });

        if (!entries.length) return;

        var progress = document.createElement("progress");
        progress.className = "reading-progress";
        progress.max = 100;
        progress.value = 0;
        progress.setAttribute("role", "progressbar");
        progress.setAttribute("aria-label", "Progreso de lectura");
        progress.setAttribute("aria-valuemin", "0");
        progress.setAttribute("aria-valuemax", "100");
        progress.setAttribute("aria-valuenow", "0");
        document.body.appendChild(progress);

        var nav = document.createElement("nav");
        nav.className = "reading-index";
        nav.setAttribute("aria-label", "Índice del documento");

        var details = document.createElement("details");
        details.className = "reading-index-details";
        details.open = false;

        var summary = document.createElement("summary");
        summary.textContent = "En esta página";
        details.appendChild(summary);

        var list = document.createElement("ol");
        list.className = "reading-index-list";

        entries.forEach(function (entry) {
            var item = document.createElement("li");
            item.className = "reading-index-item";
            item.dataset.level = entry.heading.tagName.toLowerCase();

            var link = document.createElement("a");
            link.href = "#" + encodeURIComponent(entry.id);
            link.textContent = entry.heading.textContent.replace(/\s+/g, " ").trim();
            link.addEventListener("click", function () {
                setActive(entry.id);
                if (window.matchMedia("(max-width: 700px)").matches) {
                    details.open = false;
                }
            });

            item.appendChild(link);
            list.appendChild(item);
        });

        details.appendChild(list);
        nav.appendChild(details);

        var firstHeading = page.querySelector("h1");
        if (firstHeading && firstHeading.parentNode) {
            firstHeading.parentNode.insertBefore(nav, firstHeading.nextSibling);
        } else {
            page.insertBefore(nav, page.firstChild);
        }

        function setActive(id) {
            var items = list.querySelectorAll("a");
            items.forEach(function (link) {
                var active = decodeURIComponent(link.hash.slice(1)) === id;
                if (active) link.setAttribute("aria-current", "location");
                else link.removeAttribute("aria-current");
            });
        }

        function updateProgress() {
            var doc = document.documentElement;
            var maxScroll = Math.max(0, doc.scrollHeight - window.innerHeight);
            var percent = maxScroll > 0
                ? Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100))
                : 100;
            var value = Math.round(percent);
            progress.value = value;
            progress.setAttribute("aria-valuenow", String(value));
            progress.setAttribute("aria-valuetext", value + "% leído");

            /* Al final del documento el margen de IntersectionObserver puede
               dejar el último encabezado fuera de su zona activa. En ese caso,
               el último apartado es el contexto de lectura actual. */
            if (window.scrollY >= maxScroll - 2) {
                setActive(entries[entries.length - 1].id);
            }
        }

        var observer = null;
        var fallbackScrollHandler = null;

        if ("IntersectionObserver" in window) {
            observer = new IntersectionObserver(function (observations) {
                var visible = observations.filter(function (item) {
                    return item.isIntersecting;
                }).sort(function (a, b) {
                    return a.boundingClientRect.top - b.boundingClientRect.top;
                });
                if (visible.length) setActive(visible[0].target.id);
            }, {
                rootMargin: "-12% 0px -72% 0px",
                threshold: 0
            });
            entries.forEach(function (entry) {
                observer.observe(entry.heading);
            });
        } else {
            fallbackScrollHandler = function () {
                var current = entries[0];
                entries.forEach(function (entry) {
                    if (entry.heading.getBoundingClientRect().top <= 140) current = entry;
                });
                if (current) setActive(current.id);
            };
            window.addEventListener("scroll", fallbackScrollHandler, { passive: true });
        }

        function handleHashChange() {
            var targetId;
            try {
                targetId = decodeURIComponent(window.location.hash.slice(1));
            } catch (error) {
                targetId = "";
            }
            if (entries.some(function (entry) { return entry.id === targetId; })) {
                setActive(targetId);
            }
        }

        window.addEventListener("scroll", updateProgress, { passive: true });
        window.addEventListener("resize", updateProgress);
        window.addEventListener("hashchange", handleHashChange);
        cleanupReadingIndex = function () {
            if (observer) observer.disconnect();
            if (fallbackScrollHandler) {
                window.removeEventListener("scroll", fallbackScrollHandler);
            }
            window.removeEventListener("scroll", updateProgress);
            window.removeEventListener("resize", updateProgress);
            window.removeEventListener("hashchange", handleHashChange);
        };
        updateProgress();

        if (window.location.hash) {
            var targetId;
            try {
                targetId = decodeURIComponent(window.location.hash.slice(1));
            } catch (error) {
                targetId = "";
            }
            if (entries.some(function (entry) { return entry.id === targetId; })) {
                setActive(targetId);
            }
        }

    }

    window.initReadingIndex = initReadingIndex;

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initReadingIndex, { once: true });
    } else {
        initReadingIndex();
    }
})();


/* ==============================
   BLOQUES DE CÓDIGO AVANZADOS
   Copia limpia, lenguaje, líneas y plegado sin dependencias externas.
============================== */
(function () {
    "use strict";

    var LANGUAGE_LABELS = {
        bash: "Bash", shell: "Shell", sh: "Shell",
        javascript: "JavaScript", js: "JavaScript",
        python: "Python", py: "Python", json: "JSON", css: "CSS"
    };

    var KEYWORDS = {
        javascript: "const let var function return if else for while switch case break continue class new this async await try catch throw import export from default true false null undefined typeof instanceof",
        js: "const let var function return if else for while switch case break continue class new this async await try catch throw import export from default true false null undefined typeof instanceof",
        python: "def class return if elif else for while in break continue import from as try except finally raise with lambda yield async await pass True False None and or not is",
        py: "def class return if elif else for while in break continue import from as try except finally raise with lambda yield async await pass True False None and or not is",
        json: "true false null",
        bash: "if then else elif fi for while do done case esac function export local readonly sudo",
        sh: "if then else elif fi for while do done case esac function export local readonly sudo",
        shell: "if then else elif fi for while do done case esac function export local readonly sudo",
        css: "important"
    };

    function normalizeLanguage(value) {
        if (typeof value !== "string") return "";
        var language = value.trim().toLowerCase().replace(/^language-/, "").replace(/^lang-/, "");
        if (language === "zsh") return "shell";
        return Object.prototype.hasOwnProperty.call(LANGUAGE_LABELS, language) ? language : "";
    }

    function inferLanguage(pre, code, source) {
        var candidates = [
            code.getAttribute("data-language"),
            pre.getAttribute("data-language"),
            code.className,
            pre.className
        ];

        for (var i = 0; i < candidates.length; i += 1) {
            var candidate = candidates[i] || "";
            var match = candidate.match(/(?:^|\s)(?:language|lang)-([a-z0-9+#.-]+)/i);
            var normalized = normalizeLanguage(match ? match[1] : candidate);
            if (normalized) return normalized;
        }

        var filename = pre.closest(".code-card");
        var title = filename && filename.querySelector(".code-header strong");
        var extension = title && title.textContent.match(/\.([a-z0-9]+)\s*$/i);
        if (extension) {
            var byExtension = {
                sh: "bash", bash: "bash", js: "javascript", mjs: "javascript",
                py: "python", json: "json", css: "css"
            };
            if (byExtension[extension[1].toLowerCase()]) return byExtension[extension[1].toLowerCase()];
        }

        if (/^#!.*\b(?:python|python3)\b/.test(source)) return "python";
        if (/^#!.*\b(?:bash|sh)\b/.test(source)) return "bash";
        return "";
    }

    function appendTokenizedLine(container, line, language) {
        var keywords = (KEYWORDS[language] || "").split(/\s+/);
        var pattern = /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\x60(?:\\.|[^\x60\\])*\x60|\/\/.*|#.*|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][\w$]*\b)/g;
        var cursor = 0;
        var match;

        while ((match = pattern.exec(line))) {
            if (match.index > cursor) {
                container.appendChild(document.createTextNode(line.slice(cursor, match.index)));
            }

            var token = match[0];
            var className = "";
            if (/^(["'\x60])/.test(token)) className = "code-token-string";
            else if (/^(\/\/|#)/.test(token)) className = "code-token-comment";
            else if (/^\d/.test(token)) className = "code-token-number";
            else if (keywords.indexOf(token) !== -1) className = "code-token-keyword";

            if (className) {
                var span = document.createElement("span");
                span.className = className;
                span.textContent = token;
                container.appendChild(span);
            } else {
                container.appendChild(document.createTextNode(token));
            }
            cursor = pattern.lastIndex;
        }

        if (cursor < line.length) container.appendChild(document.createTextNode(line.slice(cursor)));
    }

    function createCodeShell(pre, code, source, lineCount, language) {
        var shell = document.createElement("div");
        shell.className = "code-block-shell";

        var gutter = document.createElement("ol");
        gutter.className = "code-block-line-gutter";
        gutter.setAttribute("aria-hidden", "true");
        gutter.hidden = true;

        var normalized = source.replace(/\r\n?/g, "\n");
        var lines = normalized.split("\n");
        var hasTrailingNewline = lines.length > 1 && lines[lines.length - 1] === "";
        if (hasTrailingNewline) lines.pop();
        lines.forEach(function (line, index) {
            var lineElement = document.createElement("span");
            lineElement.className = "code-line";
            appendTokenizedLine(lineElement, line, language);
            code.appendChild(lineElement);
            if (index < lines.length - 1 || hasTrailingNewline) {
                code.appendChild(document.createTextNode("\n"));
            }

            var number = document.createElement("li");
            number.textContent = String(index + 1);
            gutter.appendChild(number);
        });

        shell.appendChild(gutter);
        shell.dataset.lineCount = String(lineCount);
        return { shell: shell, gutter: gutter };
    }

    function copyWithFallback(text) {
        var textarea = document.createElement("textarea");
        textarea.className = "code-copy-fallback";
        textarea.value = text;
        textarea.setAttribute("readonly", "");
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();

        var copied = false;
        try {
            copied = document.execCommand("copy");
        } catch (error) {
            copied = false;
        }
        textarea.remove();
        return copied;
    }

    function copyText(text) {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
            return navigator.clipboard.writeText(text).then(function () {
                return true;
            }).catch(function () {
                return copyWithFallback(text);
            });
        }
        return Promise.resolve(copyWithFallback(text));
    }

    function createToolbar(language, lineCount, shell, gutter, source) {
        var toolbar = document.createElement("div");
        toolbar.className = "code-block-toolbar";

        var metadata = document.createElement("div");
        metadata.className = "code-block-metadata";

        if (language) {
            var languageLabel = document.createElement("span");
            languageLabel.className = "code-block-language";
            languageLabel.textContent = LANGUAGE_LABELS[language];
            metadata.appendChild(languageLabel);
        }

        var count = document.createElement("span");
        count.className = "code-block-line-count";
        count.textContent = lineCount + (lineCount === 1 ? " línea" : " líneas");
        metadata.appendChild(count);

        var actions = document.createElement("div");
        actions.className = "code-block-actions";

        var lineButton = document.createElement("button");
        lineButton.className = "code-block-lines-toggle";
        lineButton.type = "button";
        lineButton.textContent = "N.º líneas";
        lineButton.setAttribute("aria-pressed", "false");
        lineButton.addEventListener("click", function () {
            var active = lineButton.getAttribute("aria-pressed") !== "true";
            lineButton.setAttribute("aria-pressed", String(active));
            shell.classList.toggle("has-line-numbers", active);
            gutter.hidden = !active;
        });

        var copyButton = document.createElement("button");
        copyButton.className = "code-block-copy";
        copyButton.type = "button";
        copyButton.textContent = "Copiar";
        var status = document.createElement("span");
        status.className = "code-block-copy-status";
        status.setAttribute("role", "status");
        status.setAttribute("aria-live", "polite");

        copyButton.addEventListener("click", function () {
            copyButton.disabled = true;
            copyText(source).then(function (success) {
                copyButton.textContent = success ? "Copiado" : "Error al copiar";
                status.textContent = success
                    ? "Código copiado al portapapeles."
                    : "No se ha podido copiar el código. Selecciónalo manualmente.";
            }).catch(function () {
                copyButton.textContent = "Error al copiar";
                status.textContent = "No se ha podido copiar el código. Selecciónalo manualmente.";
            }).finally(function () {
                copyButton.disabled = false;
            });
        });

        actions.appendChild(lineButton);
        actions.appendChild(copyButton);
        toolbar.appendChild(metadata);
        toolbar.appendChild(actions);
        toolbar.appendChild(status);
        return toolbar;
    }

    function enhanceCodeBlock(pre) {
        if (pre.dataset.codeEnhanced === "true") return;
        pre.dataset.codeEnhanced = "true";

        var code = pre.querySelector(":scope > code");
        if (!code) {
            code = document.createElement("code");
            while (pre.firstChild) code.appendChild(pre.firstChild);
            pre.appendChild(code);
        }

        var source = code.textContent || "";
        var language = inferLanguage(pre, code, source);
        var normalized = source.replace(/\r\n?/g, "\n");
        var lines = normalized.split("\n");
        var lineCount = Math.max(1, lines.length - (lines.length > 1 && lines[lines.length - 1] === "" ? 1 : 0));

        code.replaceChildren();

        var built = createCodeShell(pre, code, source, lineCount, language);
        var toolbar = createToolbar(language, lineCount, built.shell, built.gutter, source);

        var existingCard = pre.closest(".code-card");
        var existingDetails = pre.closest("details");
        if (existingCard) {
            var descriptor = existingCard.querySelector(".code-header span");
            if (descriptor) {
                descriptor.textContent = (language ? LANGUAGE_LABELS[language] : "Código") +
                    " · " + lineCount + (lineCount === 1 ? " línea" : " líneas");
            }
        }

        if (!existingDetails && lineCount >= 18) {
            var details = document.createElement("details");
            details.className = "code-block-fold";
            var summary = document.createElement("summary");
            summary.textContent = (language ? LANGUAGE_LABELS[language] : "Código") +
                " · " + lineCount + " líneas";
            pre.parentNode.replaceChild(details, pre);
            details.appendChild(summary);
            details.appendChild(toolbar);
            details.appendChild(built.shell);
            built.shell.appendChild(pre);
        } else {
            pre.parentNode.insertBefore(toolbar, pre);
            pre.parentNode.replaceChild(built.shell, pre);
            built.shell.appendChild(pre);
        }
    }

    function initCodeBlocks() {
        var page = document.querySelector(".page");
        if (!page) return;
        page.querySelectorAll("pre").forEach(enhanceCodeBlock);
    }

    window.initCodeBlocks = initCodeBlocks;
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initCodeBlocks, { once: true });
    } else {
        initCodeBlocks();
    }
})();


/* ==============================
   EXPORTACIÓN A PDF
   Utiliza el diálogo nativo del navegador; no transmite el documento.
============================== */
(function () {
    "use strict";

    function initPdfExport() {
        var page = document.querySelector(".page");
        if (!page || page.querySelector(".page-export-toolbar")) return;

        var collapsedDetails = [];

        function preparePrintDetails() {
            collapsedDetails = [];
            var detailsElements = page.querySelectorAll("details:not([open])");
            for (var i = 0; i < detailsElements.length; i++) {
                var details = detailsElements[i];
                collapsedDetails.push(details);
                details.open = true;
            }
        }

        function restorePrintDetails() {
            collapsedDetails.forEach(function (details) {
                details.open = false;
            });
            collapsedDetails = [];
        }

        window.addEventListener("afterprint", restorePrintDetails);
        window.addEventListener("message", function (event) {
            if (event.source === window.parent && event.origin === parentOrigin &&
                event.data && event.data.type === "print-finished") {
                restorePrintDetails();
            }
        });

        var toolbar = document.createElement("div");
        toolbar.className = "page-export-toolbar";
        toolbar.setAttribute("role", "group");
        toolbar.setAttribute("aria-label", "Exportar documentación");

        var button = document.createElement("button");
        button.className = "page-export-button";
        button.type = "button";
        button.textContent = "Imprimir / Guardar como PDF";
        button.addEventListener("click", function () {
            try {
                preparePrintDetails();
            } catch (error) {
                restorePrintDetails();
                console.error("No se pudo preparar el contenido desplegable para imprimir.", error);
                return;
            }

            if (window.parent !== window) {
                var documentHeight = Math.ceil(Math.max(
                    document.documentElement.scrollHeight,
                    document.body ? document.body.scrollHeight : 0
                ));
                window.parent.postMessage({
                    type: "print-document",
                    height: documentHeight
                }, "*");
            } else {
                window.print();
            }
        });

        toolbar.appendChild(button);

        var breadcrumb = page.querySelector("#auto-breadcrumb");
        if (breadcrumb && breadcrumb.parentNode === page) {
            breadcrumb.insertAdjacentElement("afterend", toolbar);
        } else {
            page.insertBefore(toolbar, page.firstChild);
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initPdfExport, { once: true });
    } else {
        initPdfExport();
    }
})();


/* ==============================
   CONFIRMACIÓN DE DOCUMENTO LISTO
   El padre solo desafía al documento después del evento load del iframe.
   Así se evita que una respuesta antigua de la misma ruta cierre una carga nueva.
============================== */
(function () {
    "use strict";

    window.addEventListener("message", function (event) {
        if (event.source !== window.parent ||
            !event.data || typeof event.data !== "object" ||
            event.data.type !== "libreta:ready-challenge" ||
            !Number.isSafeInteger(event.data.requestId) ||
            event.data.requestId < 1 ||
            document.readyState !== "complete") {
            return;
        }

        window.parent.postMessage({
            type: "libreta:page-ready",
            requestId: event.data.requestId,
            path: window.location.pathname
        }, "*");
    });
})();


/* ==============================
   RECUENTO AUTOMÁTICO DE APLICACIONES
   Mantiene sincronizados los totales de la guía
   con las entradas reales de cada categoría.
============================== */
(function () {
    "use strict";

    function initWindowsCategoryCounts() {
        var categories = document.querySelectorAll(".windows-category");

        categories.forEach(function (category) {
            var details = category.querySelector(":scope > details");
            var summaryCount = details && details.querySelector(".windows-category-count");
            var categoryId = category.id;
            var appCount = category.querySelectorAll(".windows-app").length;

            if (summaryCount) {
                summaryCount.textContent = appCount + (appCount === 1 ? " aplicación" : " aplicaciones");
            }

            if (categoryId) {
                var indexLink = document.querySelector(
                    '.windows-guide-index a[href="#' + CSS.escape(categoryId) + '"]'
                );
                var indexCount = indexLink && indexLink.parentElement.querySelector("span");
                if (indexCount) indexCount.textContent = "(" + appCount + ")";
            }
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initWindowsCategoryCounts, { once: true });
    } else {
        initWindowsCategoryCounts();
    }
})();

/* ==============================
   DICCIONARIO CONTEXTUAL
   Primera aparición de cada concepto por documento.
============================== */
(function () {
    "use strict";
    var glossaryPromise = null;
    var glossaryRequestId = 0;
    function loadGlossary() {
        if (!glossaryPromise) {
            var script = document.querySelector('script[src*="/res/js/page.js"]');
            if (!script) return Promise.reject(new Error("No se pudo determinar la ruta del glosario"));
            var dataUrl = new URL("../json/glossary.json", new URL(script.src, document.baseURI));
            if (window.parent === window) {
                glossaryPromise = fetch(dataUrl.href, { credentials: "same-origin" }).then(function (response) {
                    if (!response.ok) throw new Error("No se pudo cargar glossary.json (" + response.status + ")");
                    return response.json();
                });
            } else {
                glossaryPromise = new Promise(function (resolve, reject) {
                    var requestId = ++glossaryRequestId;
                    var timeout = window.setTimeout(function () {
                        window.removeEventListener("message", receiveGlossary);
                        reject(new Error("Tiempo de espera agotado al solicitar el diccionario al contenedor"));
                    }, 8000);
                    function receiveGlossary(event) {
                        if (event.source !== window.parent || event.origin !== dataUrl.origin ||
                            !event.data || typeof event.data !== "object" ||
                            event.data.requestId !== requestId) return;
                        if (event.data.type !== "libreta:glossary-data" &&
                            event.data.type !== "libreta:glossary-error") return;
                        window.clearTimeout(timeout);
                        window.removeEventListener("message", receiveGlossary);
                        if (event.data.type === "libreta:glossary-error") {
                            reject(new Error("El contenedor no pudo cargar glossary.json"));
                            return;
                        }
                        resolve(event.data.data);
                    }
                    window.addEventListener("message", receiveGlossary);
                    window.parent.postMessage({
                        type: "libreta:glossary-request",
                        requestId: requestId
                    }, dataUrl.origin);
                });
            }
        }
        return glossaryPromise;
    }
    function escapeRegex(value) {
        return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }
    function foldText(value) {
        var folded = "";
        var starts = [];
        var ends = [];
        for (var index = 0; index < value.length;) {
            var codePoint = value.codePointAt(index);
            var character = String.fromCodePoint(codePoint);
            var next = index + character.length;
            var normalized = character.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es");
            if (!normalized && starts.length) ends[ends.length - 1] = next;
            for (var offset = 0; offset < normalized.length; offset++) {
                starts.push(index);
                ends.push(next);
            }
            folded += normalized;
            index = next;
        }
        return { value: folded, starts: starts, ends: ends };
    }
    function positionTooltip(term) {
        if (window.matchMedia("(max-width: 600px)").matches) return;
        var rect = term.getBoundingClientRect();
        var width = Math.min(310, window.innerWidth - 40);
        var center = rect.left + rect.width / 2;
        var align = center < width / 2 + 12 ? "left" :
            center > window.innerWidth - width / 2 - 12 ? "right" : "center";
        term.dataset.tooltipAlign = align;
        term.dataset.tooltipPlacement = rect.top < 125 ? "below" : "above";
    }
    function enhanceText(root, concepts) {
        var aliases = [];
        var aliasLookup = Object.create(null);
        concepts.forEach(function (item) {
            [item.term].concat(item.aliases || []).forEach(function (alias) {
                if (typeof alias !== "string" || !alias.trim()) return;
                var folded = foldText(alias.trim()).value;
                if (!folded) return;
                aliases.push({ value: folded, item: item });
                aliasLookup[folded] = item;
            });
        });
        aliases.sort(function (a, b) { return b.value.length - a.value.length; });
        var pattern = new RegExp("(^|[^\\p{L}\\p{N}_])(" + aliases.map(function (entry) {
            return escapeRegex(entry.value);
        }).join("|") + ")(?=$|[^\\p{L}\\p{N}_])", "gu");
        var seen = Object.create(null);
        var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
            acceptNode: function (node) {
                var parent = node.parentElement;
                if (!parent || !node.nodeValue.trim() ||
                    parent.closest("script,style,pre,code,textarea,input,select,button,a,svg,.glossary-term,[contenteditable=true],[data-no-glossary]")) {
                    return NodeFilter.FILTER_REJECT;
                }
                return NodeFilter.FILTER_ACCEPT;
            }
        });
        var nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        nodes.forEach(function (node) {
            var source = node.nodeValue;
            var foldedSource = foldText(source);
            pattern.lastIndex = 0;
            var fragment = document.createDocumentFragment();
            var cursor = 0;
            var changed = false;
            var match;
            while ((match = pattern.exec(foldedSource.value))) {
                var item = aliasLookup[match[2]];
                if (!item || seen[item.id]) continue;
                var termStart = match.index + match[1].length;
                var termEnd = termStart + match[2].length;
                var originalStart = foldedSource.starts[termStart];
                var originalEnd = foldedSource.ends[termEnd - 1];
                if (typeof originalStart !== "number" || typeof originalEnd !== "number" ||
                    originalStart < cursor || originalEnd <= originalStart) continue;
                if (originalStart > cursor) fragment.appendChild(document.createTextNode(source.slice(cursor, originalStart)));
                let term = document.createElement("button");
                term.type = "button";
                term.className = "glossary-term";
                term.textContent = source.slice(originalStart, originalEnd);
                term.setAttribute("aria-expanded", "false");
                term.setAttribute("aria-label", term.textContent + ": " + item.definition);
                term.dataset.definition = item.definition;
                term.dataset.conceptId = item.id;
                term.addEventListener("pointerenter", function () { positionTooltip(term); });
                term.addEventListener("focus", function () { positionTooltip(term); });
                function toggleGlossaryTerm() {
                    var expanded = term.getAttribute("aria-expanded") !== "true";
                    document.querySelectorAll(".glossary-term[aria-expanded=true]").forEach(function (other) {
                        if (other !== term) other.setAttribute("aria-expanded", "false");
                    });
                    term.setAttribute("aria-expanded", String(expanded));
                    if (expanded) positionTooltip(term);
                }
                /*
                 * La activación de teclado se delega en el documento en fase
                 * capture (fuera del propio botón) para que otros listeners
                 * del contenido no puedan interceptar Enter/Espacio antes
                 * del control. El click de puntero y AT sigue en el botón.
                 */
                term.addEventListener("click", function (event) {
                    event.stopPropagation();
                    toggleGlossaryTerm();
                });
                fragment.appendChild(term);
                cursor = originalEnd;
                seen[item.id] = true;
                changed = true;
            }
            if (!changed) return;
            if (cursor < source.length) fragment.appendChild(document.createTextNode(source.slice(cursor)));
            node.parentNode.replaceChild(fragment, node);
        });
    }
    function getCurrentDocumentPath() {
        var script = document.querySelector('script[src*="/res/js/page.js"]');
        if (!script) return "";
        try {
            var baseUrl = new URL("../", new URL(script.src, document.baseURI));
            var currentUrl = new URL(window.location.href);
            if (currentUrl.origin !== baseUrl.origin ||
                !currentUrl.pathname.startsWith(baseUrl.pathname)) return "";
            return decodeURIComponent(currentUrl.pathname.slice(baseUrl.pathname.length)).replace(/^\/+/, "");
        } catch (error) {
            return "";
        }
    }
    function initGlossary() {
        var root = document.querySelector(".page") || document.body;
        if (!root || root.dataset.glossaryEnhanced === "true") return;
        root.dataset.glossaryEnhanced = "true";
        loadGlossary().then(function (data) {
            if (!data || data.version !== 1 || !Array.isArray(data.concepts)) throw new Error("Estructura de glosario inválida");
            var currentPath = getCurrentDocumentPath();
            var concepts = currentPath ? data.concepts.filter(function (item) {
                return !item || typeof item.path !== "string" ||
                    item.path.replace(/^\/+/, "") !== currentPath;
            }) : data.concepts;
            enhanceText(root, concepts);
        }).catch(function (error) {
            delete root.dataset.glossaryEnhanced;
            console.error("Diccionario contextual no disponible:", error);
        });
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initGlossary, { once: true });
    else initGlossary();
    document.addEventListener("click", function (event) {
        if (!event.target.closest || !event.target.closest(".glossary-term")) {
            document.querySelectorAll(".glossary-term[aria-expanded=true]").forEach(function (term) {
                term.setAttribute("aria-expanded", "false");
            });
        }
    });
})();


/* Identidad visual de las fichas de aplicaciones. */
document.addEventListener("DOMContentLoaded", function () {
    var detail = document.querySelector("main.application-detail:not(.category-landing)");
    if (!detail) return;
    var heading = detail.querySelector(".application-detail-hero h1");
    if (!heading || detail.querySelector(".application-detail-logo")) return;
    var slug = location.pathname.split("/").pop().replace(/\.html?$/i, "");
    var aliases = {
        "7-zip": "7zip",
        "apache-netbeans": "apachenetbeanside",
        "davinci-resolve": "davinciresolve",
        "dbeaver-community": "dbeaver",
        "docker-desktop": "docker",
        "epic-games-store": "epicgames",
        "heroic-games-launcher": "heroic",
        "homepage-dashboard": "homepage",
        "kde-connect": "kdeconnect",
        "msi-afterburner": "msi",
        "notepad": "notepadplusplus",
        "nvidia-profile-inspector": "nvidia",
        "obs-studio": "obsstudio",
        "proton-vpn": "protonvpn",
        "ubisoft-connect": "ubisoft",
        "visual-studio-code": "visual-studio-code",
        "vlc": "vlcmediaplayer",
        "winutil-chris-titus-tech": "winutil"
    };
    var asset = aliases[slug] || slug;
    var extensions = ["svg", "png", "ico", "webp", "gif"];
    var source = "/Libreta/images/apps/" + asset;
    var image = document.createElement("img");
    image.className = "application-detail-logo";
    image.alt = "";
    image.setAttribute("aria-hidden", "true");
    image.width = 88;
    image.height = 88;
    image.decoding = "async";
    var iconIndex = 0;
    image.onerror = function () {
        iconIndex += 1;
        if (iconIndex >= extensions.length) { image.remove(); return; }
        image.src = source + "." + extensions[iconIndex];
    };
    heading.insertBefore(image, heading.firstChild);
    image.src = source + "." + extensions[iconIndex];
});


/* Logos de las aplicaciones en las páginas independientes de categoría. */
document.addEventListener("DOMContentLoaded", function () {
    var cards = document.querySelectorAll(".category-app-card");
    cards.forEach(function (card) {
        var link = card.querySelector("h3 a");
        var heading = card.querySelector("h3");
        if (!link || !heading || card.querySelector(".category-app-logo")) return;
        var slug = (link.getAttribute("href") || "").split("/").pop().replace(/\.html?$/i, "");
        var aliases = { "7-zip":"7zip", "apache-netbeans":"apachenetbeanside", "davinci-resolve":"davinciresolve", "dbeaver-community":"dbeaver", "docker-desktop":"docker", "epic-games-store":"epicgames", "heroic-games-launcher":"heroic", "homepage-dashboard":"homepage", "kde-connect":"kdeconnect", "msi-afterburner":"msi", "notepad":"notepadplusplus", "nvidia-profile-inspector":"nvidia", "obs-studio":"obsstudio", "proton-vpn":"protonvpn", "ubisoft-connect":"ubisoft", "vlc":"vlcmediaplayer", "winutil-chris-titus-tech":"winutil" };
        var asset = aliases[slug] || slug;
        var extensions = ["svg", "png", "ico", "webp", "gif"];
        var image = document.createElement("img");
        image.className = "category-app-logo";
        image.alt = "";
        image.setAttribute("aria-hidden", "true");
        image.loading = "lazy";
        var iconIndex = 0;
        image.onerror = function () {
            iconIndex += 1;
            if (iconIndex >= extensions.length) { image.remove(); return; }
            image.src = "/Libreta/images/apps/" + asset + "." + extensions[iconIndex];
        };
        heading.insertBefore(image, heading.firstChild);
        image.src = "/Libreta/images/apps/" + asset + "." + extensions[iconIndex];
    });
});


/* Recuento automático de fichas en páginas de categoría. */
document.addEventListener("DOMContentLoaded", function () {
    var category = document.querySelector("main.application-detail.category-landing");
    if (!category) return;
    var cards = Array.prototype.slice.call(category.querySelectorAll(".category-app-card"));
    var count = cards.length;
    var isExtension = category.getAttribute("data-category-kind") === "extension";
    var metaCount = category.querySelector(".category-meta strong");
    if (metaCount) {
        metaCount.textContent = String(count);
        if (metaCount.nextSibling && metaCount.nextSibling.nodeType === 3) {
            metaCount.nextSibling.nodeValue = count === 1
                ? (isExtension ? " extensión catalogada" : " aplicación catalogada")
                : (isExtension ? " extensiones catalogadas" : " aplicaciones catalogadas");
        }
    }
    var summary = category.querySelector(".category-apps-heading p");
    if (summary) {
        summary.textContent = count + (count === 1 ? " ficha disponible" : " fichas disponibles") +
            " · selecciona una para consultar sus detalles";
    }
    cards.forEach(function (card, index) {
        var number = card.querySelector(".category-app-number");
        if (number) number.textContent = (isExtension ? "EXTENSIÓN " : "APLICACIÓN ") + String(index + 1).padStart(2, "0");
    });
});
