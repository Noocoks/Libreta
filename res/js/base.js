/* Router central de Libreta: iframe, mensajes y navegación del navegador. */

/* Depende de los datos y helpers compartidos declarados en script.js. */

/* ==============================
   ROUTER / IFRAME NAVIGATION
============================== */
function getIframe() {
    return document.getElementById("page_frame");
}

/* La allowlist conserva rutas físicas, pero el navegador publica directorios. */
function getPublicRoutePath(path) {
    return typeof path === "string" ? path.replace(/\/index\.html$/i, "/") : path;
}

function getAllowedPath(file_path) {

    if (
        typeof file_path !== "string" ||
        !file_path.trim() ||
        /[\\\\\u0000-\u001f]/.test(file_path) ||
        /%2f|%5c/i.test(file_path)
    ) {
        return null;
    }

    var rawPath = file_path.trim();

    if (
        rawPath.startsWith("//") ||
        /(?:^|\/)\.\.?\//.test(rawPath) ||
        /(?:^|\/)\.\.?$/.test(rawPath)
    ) {
        return null;
    }

    var target;

    try {
        target = new URL(rawPath, window.location.href);
    } catch (e) {
        return null;
    }

    if (
        target.origin !== window.location.origin ||
        (target.protocol !== "http:" && target.protocol !== "https:") ||
        target.search ||
        target.hash
    ) {
        return null;
    }

    var basePath = new URL(".", window.location.href).pathname;

    if (!target.pathname.startsWith(basePath)) {
        return null;
    }

    var relativePath;

    try {
        relativePath = decodeURIComponent(
            target.pathname.slice(basePath.length)
        );
    } catch (e) {
        return null;
    }

    if (
        !relativePath ||
        relativePath.startsWith("/") ||
        relativePath.split("/").some(function (part) {
            return part === "." || part === "..";
        })
    ) {
        return null;
    }

    /*
     * Las rutas públicas terminadas en / representan el index.html del
     * directorio. La allowlist sigue devolviendo la ruta física registrada.
     */
    var routeCandidate = relativePath.endsWith("/") ? relativePath + "index.html" : relativePath;

    /*
     * Devuelve la ruta canónica almacenada en el árbol, nunca la cadena
     * proporcionada por la URL. La comparación exacta aplica la allowlist:
     * el valor que llega al sink de navegación procede de tree.json.
     */
    function findCanonicalTreePath(nodes, candidate) {
        for (var i = 0; i < nodes.length; i++) {
            var node = nodes[i];

            if (typeof node.path === "string") {
                var canonicalPath = node.path.replace(/^\/+/, "");
                if (canonicalPath === candidate) {
                    return canonicalPath;
                }
            }

            if (Array.isArray(node.children)) {
                var childPath = findCanonicalTreePath(node.children, candidate);
                if (childPath !== null) {
                    return childPath;
                }
            }
        }

        return null;
    }

    var canonicalTreePath = null;
    if (treeData && Array.isArray(treeData.sections)) {
        canonicalTreePath = findCanonicalTreePath(treeData.sections, routeCandidate);
        if (canonicalTreePath !== null) return canonicalTreePath;
    }

    /*
     * La búsqueda global indexa los tres árboles originales por separado.
     * Mantenerlos también como allowlist evita depender de que el árbol
     * combinado esté disponible o sincronizado en el momento de navegar.
     */
    var datasetKeys = ["index", "library", "modding"];
    for (var datasetIndex = 0; datasetIndex < datasetKeys.length; datasetIndex++) {
        var dataset = treeDatasets && treeDatasets[datasetKeys[datasetIndex]];
        if (!dataset || !Array.isArray(dataset.sections)) continue;
        canonicalTreePath = findCanonicalTreePath(dataset.sections, routeCandidate);
        if (canonicalTreePath !== null) return canonicalTreePath;
    }

    /* Los artículos del diccionario se derivan de glossary.json validado. */
    return glossaryArticlePaths.indexOf(routeCandidate) !== -1 ? routeCandidate : null;
}

var navigationLoadTimer = null;
var navigationRequestId = 0;
var NAVIGATION_LOAD_TIMEOUT = 12000;

function challengeLoadedDocument() {
    var iframe = getIframe();
    if (!iframe || !activeNavigationPath || !iframe.contentWindow) return;

    iframe.contentWindow.postMessage({
        type: "libreta:ready-challenge",
        requestId: navigationRequestId
    }, "*");
}

document.addEventListener("DOMContentLoaded", function () {
    var iframe = getIframe();
    if (iframe) iframe.addEventListener("load", challengeLoadedDocument);
});

function setPagePanelState(state) {
    var iframe = getIframe();
    var panel = iframe && iframe.closest(".page-panel");
    if (!panel) return;

    panel.classList.remove("is-loading", "is-entering", "is-error");
    if (state === "loading") panel.classList.add("is-loading");
    if (state === "loaded") panel.classList.add("is-entering");
    if (state === "error") panel.classList.add("is-error");

    var overlay = document.getElementById("page-load-overlay");
    var loadingMessage = document.getElementById("page-load-message");
    var errorMessage = document.getElementById("page-load-error");
    var retryButton = document.getElementById("page-load-retry");
    var spinner = document.querySelector(".page-load-spinner");

    if (overlay) overlay.setAttribute("aria-hidden", state === "loading" || state === "error" ? "false" : "true");
    if (loadingMessage) loadingMessage.hidden = state !== "loading";
    if (spinner) spinner.hidden = state !== "loading";
    if (errorMessage) errorMessage.hidden = state !== "error";
    if (retryButton) retryButton.hidden = state !== "error";
}

function cancelPendingNavigation() {
    if (navigationLoadTimer !== null) {
        window.clearTimeout(navigationLoadTimer);
        navigationLoadTimer = null;
    }
    navigationRequestId += 1;
    setPagePanelState("idle");
}

function sendActiveBreadcrumb(iframe, path) {
    try {
        var breadcrumbData = findNodePath(treeData.sections, path);
        if (breadcrumbData && path !== "subpags/software/apps/index.html") {
            breadcrumbData = breadcrumbData.filter(function (node) { return node.cat !== "apps"; });
        }
        iframe.contentWindow.postMessage({
            type: "breadcrumb",
            path: path,
            breadcrumb: breadcrumbData || [],
            allowedPaths: collectAllowedPaths(treeData.sections)
        }, "*");
        if (path === HOME_PATH) {
            var homeRoot = treeData && Array.isArray(treeData.sections) ? treeData.sections[0] : null;
            iframe.contentWindow.postMessage({
                type: "libreta:home-data",
                areas: homeRoot && Array.isArray(homeRoot.children) ? homeRoot.children : [],
                recentPages: recentPages.slice(0, RECENT_PAGES_LIMIT)
            }, "*");
        }
    } catch (error) {
        console.warn("No se pudo enviar breadcrumb", error);
    }
}

/* El origen del iframe es deliberadamente "null" por sandbox="allow-scripts".
   Se valida también la ventana emisora y la ruta contra la allowlist del árbol. */
var glossaryDataPromise = null;

window.addEventListener("message", function (event) {
    var iframe = getIframe();
    if (!iframe || event.source !== iframe.contentWindow || event.origin !== "null" ||
        !event.data || typeof event.data !== "object") {
        return;
    }

    if (event.data.type === "libreta:glossary-request") {
        if (!Number.isSafeInteger(event.data.requestId) || !activeNavigationPath ||
            !getAllowedPath(activeNavigationPath)) return;
        if (!glossaryDataPromise) {
            glossaryDataPromise = fetch(new URL("res/json/glossary.json", new URL(".", window.location.href)), {
                credentials: "same-origin",
                cache: "no-cache"
            }).then(function (response) {
                if (!response.ok) throw new Error("No se pudo cargar glossary.json (" + response.status + ")");
                return response.json();
            }).catch(function (error) {
                glossaryDataPromise = null;
                throw error;
            });
        }
        glossaryDataPromise.then(function (data) {
            if (event.source !== getIframe().contentWindow || event.origin !== "null") return;
            event.source.postMessage({
                type: "libreta:glossary-data",
                requestId: event.data.requestId,
                data: data
            }, "*");
        }).catch(function (error) {
            console.error("No se pudo entregar el diccionario contextual:", error);
            event.source.postMessage({
                type: "libreta:glossary-error",
                requestId: event.data.requestId
            }, "*");
        });
        return;
    }

    if (event.data.type !== "libreta:page-ready" ||
        !Number.isSafeInteger(event.data.requestId) ||
        event.data.requestId !== navigationRequestId ||
        typeof event.data.path !== "string" ||
        !activeNavigationPath) {
        return;
    }

    var expectedPath;
    try {
        expectedPath = new URL(getPublicRoutePath(activeNavigationPath), window.location.href).pathname;
    } catch (error) {
        return;
    }

    if (event.data.path !== expectedPath) return;

    var readyPath = getAllowedPath(activeNavigationPath);
    if (!readyPath) return;

    if (navigationLoadTimer !== null) {
        window.clearTimeout(navigationLoadTimer);
        navigationLoadTimer = null;
    }

    setPagePanelState("loaded");
    sendActiveBreadcrumb(iframe, readyPath);
});

function navigate(file_path, push = true) {
    var iframe = getIframe();
    var allowedPath = getAllowedPath(file_path);

    if (!iframe || !allowedPath) {
        console.warn("Navegación bloqueada: ruta no permitida.", file_path);
        return false;
    }

    if (navigationLoadTimer !== null) {
        window.clearTimeout(navigationLoadTimer);
        navigationLoadTimer = null;
    }

    activeNavigationPath = allowedPath;
    var requestId = ++navigationRequestId;
    rememberRecentPage(allowedPath);
    setPagePanelState("loading");

    navigationLoadTimer = window.setTimeout(function () {
        if (requestId !== navigationRequestId || activeNavigationPath !== allowedPath) return;
        navigationLoadTimer = null;
        setPagePanelState("error");
    }, NAVIGATION_LOAD_TIMEOUT);

    var publicPath = getPublicRoutePath(allowedPath);
    var targetUrl = new URL(publicPath, window.location.href).href;
    if (iframe.hasAttribute("src") && iframe.contentWindow) {
        try {
            iframe.contentWindow.location.replace(targetUrl);
        } catch (error) {
            iframe.src = targetUrl;
        }
    } else {
        iframe.src = targetUrl;
    }

    if (push) {
        var nextUrl = new URL(window.location.href);
        nextUrl.hash = publicPath;
        if (nextUrl.href !== window.location.href) {
            window.history.pushState({ libretaPath: allowedPath }, "", nextUrl.href);
        }
    }

    return true;
}

function changeFrame(file_path) {
    return navigate(file_path, true);
}

/* API pública para controles externos al router, como la búsqueda global. */
window.changeFrame = changeFrame;



/* ==============================
   IFRAME -> PARENT NAVIGATION
============================== */

window.addEventListener("message", function (event) {
    var iframe = getIframe();
    var data = event.data;
    if (!iframe || event.source !== iframe.contentWindow ||
        event.origin !== "null" || !data || typeof data !== "object") return;

    if (data.type === "navigate-path" && typeof data.path === "string" && data.path.length <= 240) {
        var requestedPath = getAllowedPath(data.path);
        if (requestedPath) navigate(requestedPath, true);
    } else if (data.type === "navigate" && Number.isSafeInteger(data.pathIndex)) {
        if (treeData && Array.isArray(treeData.sections)) {
            var allowedPaths = collectAllowedPaths(treeData.sections);
            if (data.pathIndex >= 0 && data.pathIndex < allowedPaths.length) {
                navigate(allowedPaths[data.pathIndex], true);
            }
        }
    } else if (data.type === "search-tag" && typeof data.tag === "string" &&
        data.tag.length > 0 && data.tag.length <= 100) {
        searchByTag(data.tag);
    } else if (data.type === "clear-search") {
        clearTreeSearch();
    } else if (data.type === "toggle-index") {
        toggle_tree_panel();
    } else if (data.type === "focus-search") {
        var input = document.getElementById("tree_search");
        if (input) { input.focus(); input.select(); }
    } else if (data.type === "print-document") {
        if (!Number.isSafeInteger(data.height) || data.height <= 0 || data.height > 5000000) {
            iframe.contentWindow.postMessage({ type: "print-finished" }, "*");
            return;
        }

        pendingPrintHeight = data.height;
        showPrintConfirmation();
    }
});



/* ==============================
   BROWSER HISTORY NAVIGATION
============================== */
function syncNavigationFromLocation() {
    var path = window.location.hash.slice(1);
    try {
        path = decodeURIComponent(path);
    } catch (error) {
        path = "";
    }

    path = (path || "").trim().replace(/^\/+/, "");

    if (!path) {
        if (activeNavigationPath !== HOME_PATH) navigate(HOME_PATH, false);
        return;
    }

    /*
     * Convierte el fragmento externo en una ruta canónica del árbol autorizado
     * antes de entregarlo al router. Nunca se pasa el fragmento original a
     * navigate ni al destino del iframe.
     */
    var canonicalPath = getAllowedPath(path);
    if (!canonicalPath) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        activeNavigationPath = null;
        cancelPendingNavigation();
        // Un fragmento no autorizado nunca llega al iframe: se restaura la portada
        // local permitida para evitar dejar el panel vacío tras rechazarlo.
        navigate(HOME_PATH, false);
        return;
    }

    var publicPath = getPublicRoutePath(canonicalPath);
    if (path !== publicPath) {
        var normalizedUrl = new URL(window.location.href);
        normalizedUrl.hash = publicPath;
        window.history.replaceState(window.history.state, "", normalizedUrl.href);
    }

    if (canonicalPath !== activeNavigationPath && !navigate(canonicalPath, false)) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        activeNavigationPath = null;
        var invalidIframe = getIframe();
        if (invalidIframe && invalidIframe.hasAttribute("src")) invalidIframe.removeAttribute("src");
    }
}

window.addEventListener("popstate", syncNavigationFromLocation);
window.addEventListener("hashchange", syncNavigationFromLocation);

