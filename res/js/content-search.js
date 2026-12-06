/* Búsqueda global de contenido: índice efímero construido desde los árboles existentes. */
(function () {
    "use strict";

    var input = document.getElementById("tree_search");
    var panel = document.getElementById("content-search-results");
    var status = document.getElementById("content-search-status");
    var list = document.getElementById("content-search-list");
    if (!input || !panel || !status || !list) return;

    var indexPromise = null;
    var indexedDocuments = [];
    var debounceHandle = null;
    var waitingForTree = false;
    var MAX_RESULTS = 12;
    var CONCURRENCY = 6;
    var scopeLabels = {
        index: "Ciberseguridad",
        dictionary: "Diccionario",
        library: "Biblioteca",
        modding: "Modding"
    };

    function normalize(value) {
        return String(value || "")
            .toLocaleLowerCase("es")
            .replace(/ñ/g, "n")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");
    }

    function addDocument(map, node, scope) {
        if (!node || typeof node.path !== "string" || !node.path.trim()) return;
        var path = node.path.replace(/^\/+/, "");
        if (!/^[a-z0-9_/-]+\.html$/i.test(path)) return;
        if (path.indexOf("subpags/diccionario/") === 0) scope = "dictionary";
        var entry = map.get(path);
        if (!entry) {
            entry = { path: path, title: typeof node.name === "string" ? node.name : path, tags: [], scope: scope };
            map.set(path, entry);
        }
        if (Array.isArray(node.tags)) {
            node.tags.forEach(function (tag) {
                if (typeof tag === "string" && entry.tags.indexOf(tag) === -1) entry.tags.push(tag);
            });
        }
        if (scope === "dictionary") entry.scope = "dictionary";
    }

    function walkTree(map, nodes, scope) {
        (nodes || []).forEach(function (node) {
            addDocument(map, node, scope);
            if (node && Array.isArray(node.children)) walkTree(map, node.children, scope);
        });
    }

    function walkDictionaryTree(map, nodes) {
        (nodes || []).forEach(function (node) {
            if (node && typeof node.path === "string" && node.path.indexOf("subpags/diccionario/") === 0) {
                addDocument(map, node, "dictionary");
            }
            if (node && Array.isArray(node.children)) walkDictionaryTree(map, node.children);
        });
    }

    function collectDocuments() {
        var map = new Map();
        var datasets = window.treeDatasets || {};
        walkTree(map, datasets.index && datasets.index.sections, "index");
        walkTree(map, datasets.library && datasets.library.sections, "library");
        walkTree(map, datasets.modding && datasets.modding.sections, "modding");
        walkDictionaryTree(map, window.treeData && window.treeData.sections);

        var glossaryPaths = Array.isArray(window.glossaryArticlePaths) ? window.glossaryArticlePaths : [];
        glossaryPaths.forEach(function (path) {
            if (typeof path !== "string") return;
            var normalizedPath = path.replace(/^\/+/, "");
            if (!map.has(normalizedPath)) {
                var slug = normalizedPath.split("/").slice(-2, -1)[0] || "Diccionario";
                map.set(normalizedPath, {
                    path: normalizedPath,
                    title: slug.replace(/-/g, " ").replace(/\b\w/g, function (letter) { return letter.toUpperCase(); }),
                    tags: [],
                    scope: "dictionary"
                });
            } else {
                map.get(normalizedPath).scope = "dictionary";
            }
        });
        return Array.from(map.values());
    }

    function extractPageText(html) {
        var parsed = new DOMParser().parseFromString(html, "text/html");
        var root = parsed.querySelector(".page") || parsed.querySelector("main") || parsed.body;
        if (!root) return "";
        var clone = root.cloneNode(true);
        clone.querySelectorAll("script, style, noscript, svg, nav, footer, button, form, .application-breadcrumb, .page-actions, .reading-index").forEach(function (element) {
            element.remove();
        });
        var description = parsed.querySelector('meta[name="description"]');
        var prefix = description ? description.getAttribute("content") || "" : "";
        return (prefix + " " + (clone.textContent || "")).replace(/\s+/g, " ").trim().slice(0, 18000);
    }

    function fetchDocument(documentInfo) {
        var url = new URL(documentInfo.path, document.baseURI);
        if (url.origin !== window.location.origin) return Promise.resolve(null);
        return fetch(url.href, { credentials: "same-origin" })
            .then(function (response) {
                if (!response.ok) return null;
                return response.text();
            })
            .then(function (html) {
                if (typeof html !== "string") return null;
                var content = extractPageText(html);
                var searchable = normalize([documentInfo.title, documentInfo.tags.join(" "), content].join(" "));
                return {
                    path: documentInfo.path,
                    title: documentInfo.title,
                    tags: documentInfo.tags,
                    scope: documentInfo.scope,
                    content: content,
                    searchable: searchable,
                    normalizedContent: normalize(content)
                };
            })
            .catch(function () { return null; });
    }

    function buildIndex() {
        if (indexPromise) return indexPromise;
        var documents = collectDocuments();
        if (!documents.length) return Promise.reject(new Error("No hay documentos navegables para indexar."));
        var cursor = 0;
        var completed = 0;
        var results = [];

        status.textContent = "Preparando el índice de contenido… 0/" + documents.length;
        indexPromise = Promise.all(Array.from({ length: Math.min(CONCURRENCY, documents.length) }, function () {
            return (function worker() {
                if (cursor >= documents.length) return Promise.resolve();
                var current = documents[cursor++];
                return fetchDocument(current).then(function (record) {
                    if (record) results.push(record);
                    completed++;
                    if (completed === documents.length || completed % 10 === 0) {
                        status.textContent = "Preparando el índice de contenido… " + completed + "/" + documents.length;
                    }
                    return worker();
                });
            })();
        })).then(function () {
            if (!results.length) throw new Error("No se pudo leer ningún documento.");
            indexedDocuments = results;
            return indexedDocuments;
        }).catch(function (error) {
            indexPromise = null;
            throw error;
        });
        return indexPromise;
    }

    function makeSnippet(content, normalizedContent, tokens) {
        var position = -1;
        tokens.some(function (token) {
            position = normalizedContent.indexOf(token);
            return position !== -1;
        });
        if (position === -1) return content.slice(0, 190);
        var start = Math.max(0, position - 75);
        var end = Math.min(content.length, position + 155);
        return (start > 0 ? "…" : "") + content.slice(start, end).trim() + (end < content.length ? "…" : "");
    }

    function searchDocuments(query) {
        var tokens = normalize(query).trim().split(/\s+/).filter(Boolean);
        if (!tokens.length) return [];
        return indexedDocuments.map(function (documentInfo) {
            if (!tokens.every(function (token) { return documentInfo.searchable.indexOf(token) !== -1; })) return null;
            var score = 0;
            tokens.forEach(function (token) {
                if (normalize(documentInfo.title).indexOf(token) !== -1) score += 30;
                if (normalize(documentInfo.tags.join(" ")).indexOf(token) !== -1) score += 12;
                if (documentInfo.normalizedContent.indexOf(token) !== -1) score += 2;
            });
            if (documentInfo.searchable.indexOf(normalize(query)) !== -1) score += 8;
            return {
                document: documentInfo,
                score: score,
                snippet: makeSnippet(documentInfo.content, documentInfo.normalizedContent, tokens)
            };
        }).filter(Boolean).sort(function (a, b) {
            return b.score - a.score || a.document.title.localeCompare(b.document.title, "es");
        }).slice(0, MAX_RESULTS);
    }

    function renderResults(query) {
        var matches = searchDocuments(query);
        list.replaceChildren();
        status.textContent = matches.length
            ? matches.length + (matches.length === 1 ? " resultado en el contenido" : " resultados en el contenido")
            : "No se encontraron coincidencias en el contenido.";
        matches.forEach(function (match) {
            var item = document.createElement("li");
            item.className = "content-search-item";
            var button = document.createElement("button");
            button.type = "button";
            button.className = "content-search-link";
            button.dataset.path = match.document.path;
            button.addEventListener("click", function () {
                if (typeof window.navigate === "function") window.navigate(match.document.path, true);
                else if (typeof window.changeFrame === "function") window.changeFrame(match.document.path);
            });
            var heading = document.createElement("span");
            heading.className = "content-search-title";
            heading.textContent = match.document.title;
            var scope = document.createElement("span");
            scope.className = "content-search-scope";
            scope.textContent = scopeLabels[match.document.scope] || "Documentación";
            var snippet = document.createElement("span");
            snippet.className = "content-search-snippet";
            snippet.textContent = match.snippet;
            button.append(heading, scope, snippet);
            item.appendChild(button);
            list.appendChild(item);
        });
    }

    function updateContentSearch(value) {
        var query = String(value || "").trim();
        if (query.length < 2) {
            panel.hidden = true;
            list.replaceChildren();
            status.textContent = "";
            return;
        }
        panel.hidden = false;
        if (!window.__libretaTreeReady) {
            status.textContent = "Cargando navegación para preparar la búsqueda…";
            if (!waitingForTree) {
                waitingForTree = true;
                window.addEventListener("libreta:tree-ready", function () {
                    waitingForTree = false;
                    updateContentSearch(input.value);
                }, { once: true });
            }
            return;
        }
        if (indexedDocuments.length) {
            renderResults(query);
            return;
        }
        if (indexPromise) return;
        status.textContent = "Preparando el índice de contenido…";
        buildIndex().then(function () {
            var latestQuery = input.value.trim();
            if (latestQuery.length >= 2) renderResults(latestQuery);
            else panel.hidden = true;
        }).catch(function (error) {
            status.textContent = "No se pudo preparar la búsqueda de contenido.";
            var retry = document.createElement("button");
            retry.type = "button";
            retry.className = "content-search-retry";
            retry.textContent = "Reintentar";
            retry.addEventListener("click", function () {
                indexPromise = null;
                updateContentSearch(input.value);
            });
            list.replaceChildren(retry);
            console.warn("Búsqueda global de contenido no disponible:", error);
        });
    }

    input.addEventListener("input", function () {
        window.clearTimeout(debounceHandle);
        debounceHandle = window.setTimeout(function () {
            updateContentSearch(input.value);
        }, 180);
    });

    window.libretaUpdateContentSearch = updateContentSearch;
    window.addEventListener("libreta:tree-ready", function () {
        if (input.value.trim().length >= 2) updateContentSearch(input.value);
    });
})();
