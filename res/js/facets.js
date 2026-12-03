(function () {
    "use strict";
    var KEY = "libreta.active-facet.v1";
    var labels = { index: "Ciberseguridad", dictionary: "Diccionario", library: "Biblioteca", modding: "Modding" };
    var headings = { index: "CIBERSEGURIDAD", dictionary: "DICCIONARIO", library: "BIBLIOTECA", modding: "MODDING" };
    function getFacetStartPage(name) {
        if (name === "dictionary") return "subpags/diccionario/index.html";
        var dataset = window.treeDatasets && window.treeDatasets[name];
        return dataset && typeof dataset.startPage === "string" ? dataset.startPage : null;
    }
    var trigger = document.getElementById("facet-trigger");
    var switcher = document.getElementById("facet-switcher");
    var menu = document.getElementById("facet-menu");
    var close = document.getElementById("facet-menu-close");
    var heading = document.getElementById("facet-heading");
    var current = document.getElementById("facet-current-label");
    var treeRoot = document.getElementById("tree_root");
    var roots = { index: treeRoot, library: document.getElementById("library_tree_root"), modding: document.getElementById("modding_tree_root") };
    var secondary = document.getElementById("facet-secondary-view");
    var options = Array.prototype.slice.call(document.querySelectorAll("[data-facet]"));
    if (!trigger || !menu || !heading || !current || !treeRoot || !roots.library || !roots.modding || !secondary) return;

    var active = "index";
    var previousFocus = null;
    var glossary = null;
    var glossaryPromise = null;
    var dictionaryUpdate = null;
    var sharedSearch = document.getElementById("tree_search");
    var treeControls = document.querySelector(".index-controls");
    var searchPanel = document.querySelector(".index-search");
    if (searchPanel && secondary.parentElement) searchPanel.insertAdjacentElement("afterend", secondary);

    function placeMenu(open) {
        var destination = open ? document.body : switcher;
        if (menu.parentElement !== destination) destination.appendChild(menu);
        menu.classList.toggle("is-portaled", open);
        if (!open) {
            menu.style.removeProperty("left");
            menu.style.removeProperty("top");
        }
    }

    function syncMenuLayout() {
        var mobile = window.matchMedia("(max-width: 900px)").matches;
        placeMenu(!menu.hidden);
        if (!menu.hidden && !mobile) {
            var triggerRect = trigger.getBoundingClientRect();
            var menuWidth = Math.min(560, window.innerWidth - 32);
            var left = Math.max(16, Math.min(triggerRect.left, window.innerWidth - menuWidth - 16));
            var top = Math.min(triggerRect.bottom + 9, Math.max(16, window.innerHeight - Math.min(menu.offsetHeight, window.innerHeight - 32) - 16));
            menu.style.left = left + "px";
            menu.style.top = top + "px";
        }
        menu.setAttribute("aria-modal", String(mobile && !menu.hidden));
        var shell = document.querySelector(".two-panels");
        if (shell) {
            shell.inert = mobile && !menu.hidden;
            if (mobile && !menu.hidden) shell.setAttribute("aria-hidden", "true");
            else shell.removeAttribute("aria-hidden");
        }
        var treePanel = document.querySelector(".tree-panel");
        if (treePanel) treePanel.classList.toggle("facet-menu-expanded", !menu.hidden && !mobile);
    }

    function setMenu(open, restoreFocus) {
        var mobile = window.matchMedia("(max-width: 900px)").matches;
        if (open) previousFocus = document.activeElement;
        placeMenu(open);
        menu.hidden = !open;
        trigger.setAttribute("aria-expanded", String(open));
        // El bloqueo del scroll solo es necesario para el diálogo móvil a pantalla completa.
        // En escritorio ocultar la barra desplaza el viewport y anima el ancho del panel lateral,
        // haciendo que los siguientes clics no sean estables en WebKit.
        document.body.classList.toggle("facet-menu-open", open && mobile);
        syncMenuLayout();
        if (open) {
            var first = menu.querySelector("[data-facet]");
            if (first) first.focus();
        } else if (restoreFocus !== false && previousFocus && typeof previousFocus.focus === "function") {
            previousFocus.focus();
            previousFocus = null;
        }
    }

    function getGlossary() {
        if (glossary) return Promise.resolve(glossary);
        if (!glossaryPromise) {
            var script = document.querySelector('script[src*="/res/js/facets.js"]');
            var source = script ? new URL(script.src, document.baseURI) : new URL("res/js/facets.js", document.baseURI);
            var dataUrl = new URL("../json/glossary.json", source);
            glossaryPromise = fetch(dataUrl.href, { credentials: "same-origin" })
                .then(function (response) {
                    if (!response.ok) throw new Error("No se pudo cargar el diccionario (" + response.status + ")");
                    return response.json();
                })
                .then(function (data) {
                    if (!data || data.version !== 1 || !Array.isArray(data.concepts)) throw new Error("Formato de diccionario no válido");
                    var ids = new Set();
                    data.concepts.forEach(function (item) {
                        if (!item || typeof item.id !== "string" || !/^[a-z0-9-]+$/.test(item.id) || ids.has(item.id) ||
                            typeof item.term !== "string" || !item.term.trim() ||
                            typeof item.definition !== "string" || !item.definition.trim() ||
                            typeof item.category !== "string" || !item.category.trim() ||
                            !Array.isArray(item.aliases) || item.aliases.some(function (alias) { return typeof alias !== "string"; }) ||
                            !Array.isArray(item.related || []) ||
                            (item.level >= 2 && (typeof item.path !== "string" ||
                                !/^subpags\/diccionario\/[a-z0-9-]+\/index\.html$/.test(item.path)))) {
                            throw new Error("Entrada de diccionario no válida");
                        }
                        ids.add(item.id);
                    });
                    data.concepts.forEach(function (item) {
                        if ((item.related || []).some(function (id) {
                            return id === item.id || !ids.has(id);
                        })) throw new Error("Relación de diccionario desconocida o autorreferente: " + item.id);
                    });
                    glossary = data;
                    return data;
                })
                .catch(function (error) {
                    glossaryPromise = null;
                    throw error;
                });
        }
        return glossaryPromise;
    }

    function normalize(value) {
        return String(value || "").toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    }

    function searchTokens(value) {
        return normalize(value).trim().split(/\s+/).filter(Boolean);
    }

    function appendHighlightedText(element, value, tokens) {
        var source = String(value || "");
        if (!tokens || !tokens.length) { element.textContent = source; return; }
        var escaped = tokens.slice().sort(function (a, b) { return b.length - a.length; })
            .map(function (token) { return token.replace(/[^a-z0-9 ]/gi, function (character) { return "\\" + character; }); });
        var expression = new RegExp("(" + escaped.join("|") + ")", "ig");
        var cursor = 0, match;
        while ((match = expression.exec(source)) !== null) {
            if (match.index > cursor) element.appendChild(document.createTextNode(source.slice(cursor, match.index)));
            var mark = document.createElement("mark");
            mark.className = "facet-search-match";
            mark.textContent = match[0];
            element.appendChild(mark);
            cursor = expression.lastIndex;
        }
        if (cursor < source.length) element.appendChild(document.createTextNode(source.slice(cursor)));
    }

    function renderDictionary() {
        // Mantén búsqueda y conceptos desplegados al cambiar temporalmente de faceta.
        if (secondary.dataset.dictionaryInitialized === "true") return;
        secondary.dataset.dictionaryInitialized = "true";
        secondary.replaceChildren();
        secondary.hidden = false;
        Object.keys(roots).forEach(function (key) { roots[key].hidden = true; });
        var intro = document.createElement("p");
        intro.className = "facet-view-intro";
        intro.textContent = "Consulta términos técnicos, siglas y conceptos relacionados.";
        var status = document.createElement("p");
        status.className = "facet-dictionary-status";
        status.setAttribute("role", "status");
        status.setAttribute("aria-live", "polite");
        var results = document.createElement("div");
        results.className = "facet-dictionary-results";
        var expandedIds = new Set();
        status.textContent = "Cargando conceptos…";
        secondary.append(intro, status, results);

        getGlossary().then(function (data) {
            function update(searchValue) {
                var query = String(searchValue === undefined && sharedSearch ? sharedSearch.value : searchValue || "").trim();
                var tokens = searchTokens(query);
                var matches = data.concepts.filter(function (item) {
                    var searchable = normalize([item.term, item.category, item.definition].concat(item.aliases).join(" "));
                    return !tokens.length || tokens.every(function (token) { return searchable.indexOf(token) !== -1; });
                }).sort(function (a, b) { return a.term.localeCompare(b.term, "es"); });
                results.replaceChildren();
                status.textContent = matches.length + (matches.length === 1 ? " concepto" : " conceptos");
                if (!matches.length) {
                    var empty = document.createElement("p");
                    empty.className = "facet-dictionary-empty";
                    empty.textContent = query
                        ? "No hay conceptos que coincidan. Prueba con otra palabra, sigla o alias."
                        : "Todavía no hay conceptos disponibles.";
                    results.appendChild(empty);
                }
                matches.forEach(function (item) {
                    var card = document.createElement("article");
                    card.className = "facet-dictionary-entry";
                    var button = document.createElement("button");
                    button.type = "button";
                    button.className = "facet-dictionary-term";
                    button.dataset.conceptId = item.id;
                    appendHighlightedText(button, item.term, tokens);
                    var isExpanded = expandedIds.has(item.id);
                    button.setAttribute("aria-expanded", String(isExpanded));
                    button.setAttribute("aria-controls", "facet-definition-" + item.id);
                    var category = document.createElement("span");
                    category.className = "facet-dictionary-category";
                    appendHighlightedText(category, item.category, tokens);
                    var definition = document.createElement("p");
                    definition.className = "facet-dictionary-definition";
                    definition.id = "facet-definition-" + item.id;
                    appendHighlightedText(definition, item.definition, tokens);
                    definition.hidden = !isExpanded;
                    var relatedBox = document.createElement("div");
                    relatedBox.className = "facet-dictionary-related";
                    relatedBox.hidden = !isExpanded;
                    if ((item.related || []).length) {
                        var relationLabels = {
                            prerequisites: "Prerrequisitos",
                            complementary: "Mecanismos complementarios",
                            related: "Conceptos relacionados"
                        };
                        var relationGroups = [];
                        var typedRelations = item.relationTypes || {};
                        var typedIds = [];
                        Object.keys(relationLabels).forEach(function (kind) {
                            var ids = Array.isArray(typedRelations[kind]) ? typedRelations[kind] : [];
                            if (ids.length) {
                                relationGroups.push({ label: relationLabels[kind], ids: ids });
                                typedIds = typedIds.concat(ids);
                            }
                        });
                        var genericIds = item.related.filter(function (id) { return typedIds.indexOf(id) === -1; });
                        if (genericIds.length) relationGroups.push({ label: "Conceptos relacionados", ids: genericIds });
                        relationGroups.forEach(function (group) {
                            var relatedLabel = document.createElement("span");
                            relatedLabel.textContent = group.label;
                            relatedBox.appendChild(relatedLabel);
                            group.ids.forEach(function (id) {
                                var relatedItem = data.concepts.find(function (candidate) { return candidate.id === id; });
                                if (!relatedItem) return;
                                var relatedButton = document.createElement("button");
                                relatedButton.type = "button";
                                relatedButton.dataset.conceptId = relatedItem.id;
                                relatedButton.textContent = relatedItem.term;
                                relatedButton.addEventListener("click", function () {
                                    if (sharedSearch) sharedSearch.value = relatedItem.term;
                                    update(relatedItem.term);
                                    if (sharedSearch) sharedSearch.focus();
                                });
                                relatedBox.appendChild(relatedButton);
                            });
                        });
                    }
                    button.addEventListener("click", function () {
                        var expanded = button.getAttribute("aria-expanded") !== "true";
                        if (expanded) expandedIds.add(item.id);
                        else expandedIds.delete(item.id);
                        button.setAttribute("aria-expanded", String(expanded));
                        definition.hidden = !expanded;
                        relatedBox.hidden = !expanded || !relatedBox.children.length;
                    });
                    card.append(button, category, definition, relatedBox);
                    if (item.level >= 2 && item.path) {
                        var link = document.createElement("a");
                        link.className = "facet-dictionary-more";
                        link.href = item.path;
                        link.textContent = "Desarrollo técnico →";
                        link.setAttribute("aria-label", "Abrir desarrollo técnico de " + item.term);
                        link.addEventListener("click", function (event) {
                            event.preventDefault();
                            if (typeof navigate === "function") navigate(item.path, true);
                        });
                        card.appendChild(link);
                    }
                    results.appendChild(card);
                });
            }
            dictionaryUpdate = update;
            update(sharedSearch ? sharedSearch.value : "");
        }).catch(function (error) {
            status.textContent = "El diccionario no está disponible.";
            var retry = document.createElement("button");
            retry.type = "button";
            retry.className = "facet-dictionary-retry";
            retry.textContent = "Reintentar carga";
            retry.addEventListener("click", function () {
                secondary.dataset.dictionaryInitialized = "false";
                renderDictionary();
            });
            results.replaceChildren(retry);
            console.error("Error del diccionario técnico:", error);
        });
    }

    window.libretaHandleFacetSearch = function (value) {
        if (active !== "dictionary") return false;
        if (dictionaryUpdate) dictionaryUpdate(value);
        return true;
    };

    function setFacet(name, remember) {
        if (!Object.prototype.hasOwnProperty.call(labels, name)) return;
        active = name;
        if (treeControls) treeControls.hidden = name === "dictionary";
        if (sharedSearch) {
            sharedSearch.setAttribute("aria-label", name === "dictionary" ? "Buscar en el diccionario técnico" : name === "library" ? "Buscar en la biblioteca de aplicaciones" : name === "modding" ? "Buscar en Modding" : "Buscar en el índice");
            sharedSearch.placeholder = name === "dictionary" ? "Buscar conceptos, siglas o definiciones…" : name === "library" ? "Buscar aplicaciones…" : name === "modding" ? "Buscar modificaciones…" : "Buscar en el índice…";
        }
        current.textContent = labels[name];
        heading.textContent = headings[name];
        options.forEach(function (option) {
            var selected = option.dataset.facet === name;
            option.classList.toggle("is-active", selected);
            option.setAttribute("aria-pressed", String(selected));
        });
        if (name === "dictionary") {
            Object.keys(roots).forEach(function (key) { roots[key].hidden = true; });
            secondary.hidden = false;
            renderDictionary();
            if (dictionaryUpdate) dictionaryUpdate(sharedSearch ? sharedSearch.value : "");
        } else {
            secondary.hidden = true;
            var rootId = name === "library" ? "library_tree_root" : name === "modding" ? "modding_tree_root" : "tree_root";
            if (typeof window.libretaSetActiveTree === "function") window.libretaSetActiveTree(rootId);
            Object.keys(roots).forEach(function (key) { roots[key].hidden = roots[key].id !== rootId; });
            if (sharedSearch && sharedSearch.value) filterTree(sharedSearch.value);
        }
        var startPage = getFacetStartPage(name);
        if (startPage && typeof navigate === "function" && window.activeNavigationPath !== startPage) navigate(startPage, true);
        if (name === "library" || name === "modding") {
            var panel = document.querySelector(".tree-panel");
            if (panel && window.matchMedia("(max-width: 900px)").matches && !panel.classList.contains("hidden") &&
                typeof toggle_tree_panel === "function") toggle_tree_panel();
        }
        if (remember) {
            try { window.localStorage.setItem(KEY, name); } catch (error) { /* Preferencia opcional. */ }
        }
        setMenu(false);
    }

    window.addEventListener("resize", function () {
        if (!menu.hidden) syncMenuLayout();
    });

    trigger.addEventListener("click", function () { setMenu(menu.hidden); });
    if (close) close.addEventListener("click", function () { setMenu(false); });
    options.forEach(function (option) {
        option.addEventListener("click", function () {
            setFacet(option.dataset.facet, true);
        });
    });
    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && !menu.hidden) {
            setMenu(false);
            trigger.focus();
        }
        if (event.key === "Tab" && !menu.hidden && window.matchMedia("(max-width: 900px)").matches) {
            var focusable = Array.prototype.slice.call(menu.querySelectorAll("button:not([disabled]),a[href],input:not([disabled])"));
            if (!focusable.length) return;
            var first = focusable[0], last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
    });
    document.addEventListener("click", function (event) {
        if (menu.hidden || menu.contains(event.target) || trigger.contains(event.target)) return;
        if (!window.matchMedia("(max-width: 900px)").matches) setMenu(false);
    });

    try {
        var stored = window.localStorage.getItem(KEY);
        if (stored && Object.prototype.hasOwnProperty.call(labels, stored)) active = stored;
    } catch (error) { /* La vista inicial sigue siendo Índice. */ }
    if (active !== "index") setFacet(active, false);
    else setFacet("index", false);
    window.addEventListener("libreta:tree-ready", function () {
        if (active !== "index") setFacet(active, false);
    });

    /* El iframe de documentación conserva un origen opaco por sandbox.
       Las fichas se consultan desde esta ventana (mismo origen) y se devuelven
       al catálogo sin relajar el sandbox ni habilitar allow-same-origin. */
    (function installApplicationMetadataProxy() {
        var frame = document.getElementById("page_frame");
        if (!frame) return;

        window.addEventListener("message", function (event) {
            var data = event.data;
            if (event.source !== frame.contentWindow || event.origin !== "null" ||
                !data || typeof data !== "object" ||
                data.type !== "application-metadata-request" ||
                typeof data.requestId !== "string" || data.requestId.length > 100 ||
                !Array.isArray(data.slugs)) return;

            // Límite defensivo con margen para ampliar la Biblioteca sin truncar
            // silenciosamente las fichas actuales al añadir nuevas aplicaciones.
            var MAX_APPLICATION_METADATA_SLUGS = 250;
            var slugs = Array.from(new Set(data.slugs.filter(function (slug) {
                return typeof slug === "string" && /^[a-z0-9-]{1,80}$/.test(slug);
            }))).slice(0, MAX_APPLICATION_METADATA_SLUGS);

            var script = document.querySelector('script[src*="/res/js/facets.js"]');
            var projectRoot = script
                ? new URL("../../", script.src)
                : new URL("./", document.baseURI);

            function fetchOne(slug) {
                var url = new URL("subpags/software/apps/" + slug + ".html", projectRoot);
                return fetch(url.href, { credentials: "same-origin" })
                    .then(function (response) {
                        if (!response.ok) throw new Error("HTTP " + response.status);
                        return response.text();
                    })
                    .then(function (html) { return { slug: slug, html: html }; })
                    .catch(function (error) {
                        return { slug: slug, error: error && error.message ? error.message : "Error de lectura" };
                    });
            }

            function fetchBatches(index, collected) {
                var batch = slugs.slice(index, index + 8);
                if (!batch.length) return Promise.resolve(collected);
                return Promise.all(batch.map(fetchOne)).then(function (items) {
                    return fetchBatches(index + batch.length, collected.concat(items));
                });
            }

            var auditPromise = fetch(new URL("res/json/application-audit.json", projectRoot).href, { credentials: "same-origin" })
                .then(function (response) {
                    if (!response.ok) throw new Error("HTTP " + response.status);
                    return response.json();
                })
                .then(function (audit) {
                    var records = new Map();
                    (Array.isArray(audit.applications) ? audit.applications : []).forEach(function (record) {
                        if (!record || typeof record.id !== "string") return;
                        records.set(record.id, {
                            licenseStatus: record.licenseStatus === "verified" ? "verified" : "unverified",
                            licenseType: typeof record.licenseType === "string" ? record.licenseType : null,
                            pricingModel: typeof record.pricingModel === "string" ? record.pricingModel : "unknown",
                            licenseSpdx: typeof record.licenseSpdx === "string" ? record.licenseSpdx : null
                        });
                    });
                    return records;
                })
                .catch(function () { return new Map(); });

            Promise.all([fetchBatches(0, []), auditPromise]).then(function (loaded) {
                if (frame.contentWindow !== event.source) return;
                var items = loaded[0];
                var records = loaded[1];
                var bySlug = new Map(items.map(function (item) { return [item.slug, item]; }));
                slugs.forEach(function (slug) {
                    var record = records.get(slug) || { licenseStatus: "unverified", licenseType: null, pricingModel: "unknown", licenseSpdx: null };
                    var item = bySlug.get(slug) || { slug: slug };
                    item.licenseStatus = record.licenseStatus;
                    item.licenseType = record.licenseType;
                    item.pricingModel = record.pricingModel;
                    item.licenseSpdx = record.licenseSpdx;
                    if (!bySlug.has(slug)) items.push(item);
                });
                frame.contentWindow.postMessage({
                    type: "application-metadata-response",
                    requestId: data.requestId,
                    items: items
                }, "*");
            });
        });
    })();

    window.libretaSetFacet = function (name) { setFacet(name, true); };
})();