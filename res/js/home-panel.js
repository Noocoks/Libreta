(function () {
    "use strict";
    var HOME_PATH = "subpags/inicio.html";
    var parentOrigin = null;
    var currentScript = document.currentScript;
    var scriptUrl = currentScript && currentScript.src ? new URL(currentScript.src) : new URL(document.baseURI);
    var marker = "res/js/home-panel.js";
    var markerIndex = scriptUrl.pathname.lastIndexOf(marker);
    var baseUrl = new URL(markerIndex >= 0 ? scriptUrl.pathname.slice(0, markerIndex) : "/", scriptUrl.origin);
    function openStandalonePath(path) {
        if (!/^[a-z0-9][a-z0-9/_-]*\.html$/i.test(path)) return;
        window.location.href = new URL(path, baseUrl).href;
    }
    try { parentOrigin = new URL(document.referrer).origin; } catch (error) { parentOrigin = null; }

    document.addEventListener("click", function (event) {
        var button = event.target.closest("[data-path]");
        if (!button) return;
        var path = button.getAttribute("data-path");
        if (!path || path.length > 240) return;
        if (window.parent === window) { openStandalonePath(path); } else { window.parent.postMessage({ type: "navigate-path", path: path }, "*"); }
    });


    var grid = document.getElementById("home-panel-grid");
    var cardMetadata = {
        ciberseguridad: { icon: "⌘", description: "Auditoría, reconocimiento, técnicas y laboratorios de seguridad.", action: "Explorar" },
        android: { icon: "◇", description: "Administración, ADB, herramientas y personalización de Android.", action: "Explorar" },
        ia: { icon: "⌁", description: "Modelos locales, integraciones y herramientas de inteligencia artificial.", action: "Explorar" },
        software: { icon: "▤", description: "Aplicaciones organizadas por actividad, finalidad y plataforma.", action: "Explorar" },
        modding: { icon: "⌬", description: "Sistemas operativos, ROMs y modificaciones.", action: "Explorar" },
        dictionary: { icon: "Aa", description: "Conceptos técnicos, siglas, definiciones y relaciones.", action: "Consultar" }
    };

    function renderHomeAreas(entries) {
        if (!grid || !Array.isArray(entries)) return;
        entries = entries.filter(function (node) {
            return node && typeof node.name === "string" && typeof node.path === "string";
        });

        grid.replaceChildren();
        entries.forEach(function (node, index) {
            var metadata = cardMetadata[node.cat] || { icon: "◇", description: "Consulta esta parte de la base de conocimiento.", action: "Explorar" };
            var card = document.createElement("button");
            card.type = "button";
            card.className = "home-panel-card";
            card.dataset.path = node.path;

            var number = document.createElement("span");
            number.className = "home-panel-card-index";
            number.textContent = String(index + 1).padStart(2, "0");
            var icon = document.createElement("span");
            icon.className = "home-panel-card-icon";
            icon.setAttribute("aria-hidden", "true");
            icon.textContent = metadata.icon;
            var title = document.createElement("strong");
            title.textContent = node.cat === "dictionary" ? "Diccionario técnico" : node.name;
            var description = document.createElement("span");
            description.textContent = metadata.description;
            var action = document.createElement("span");
            action.className = "home-panel-card-action";
            action.append(document.createTextNode(metadata.action + " "));
            var arrow = document.createElement("span");
            arrow.setAttribute("aria-hidden", "true");
            arrow.textContent = "→";
            action.appendChild(arrow);
            card.append(number, icon, title, description, action);
            grid.appendChild(card);
        });
        grid.dataset.ready = "true";
    }

    function loadHomeAreas() {
        var names = ["tree.json", "library-tree.json", "modding-tree.json"];
        Promise.all(names.map(function (name) {
            return fetch(new URL("res/json/" + name, baseUrl), { credentials: "same-origin" })
                .then(function (response) {
                    if (!response.ok) throw new Error("No se pudo cargar " + name);
                    return response.json();
                });
        })).then(function (data) {
            var entries = [];
            data.forEach(function (dataset, index) {
                if (!dataset || !Array.isArray(dataset.sections) || !dataset.sections.length ||
                    typeof dataset.startPage !== "string") throw new Error("Árbol de navegación no válido: " + index);
                entries = entries.concat(dataset.sections);
            });
            entries.push({ name: "Diccionario", cat: "dictionary", path: "subpags/diccionario/index.html" });
            renderHomeAreas(entries);
        }).catch(function (error) {
            if (!grid) return;
            grid.replaceChildren();
            var message = document.createElement("p");
            message.className = "home-panel-muted";
            message.setAttribute("role", "alert");
            message.textContent = "No se han podido cargar las áreas de Libreta. Recarga la página para volver a intentarlo.";
            grid.appendChild(message);
            console.error("No se pudo construir la portada global:", error);
        });
    }

    if (window.parent === window) loadHomeAreas();

    window.addEventListener("message", function (event) {
        if (event.source !== window.parent || event.origin !== parentOrigin ||
            !event.data || typeof event.data !== "object" ||
            event.data.type !== "libreta:home-data" ||
            !Array.isArray(event.data.recentPages)) return;

        if (Array.isArray(event.data.areas)) renderHomeAreas(event.data.areas);

        var list = document.getElementById("home-recent-list");
        var empty = document.getElementById("home-recent-empty");
        if (!list || !empty) return;
        list.replaceChildren();

        var entries = event.data.recentPages.filter(function (entry) {
            return entry && typeof entry.title === "string" &&
                typeof entry.path === "string" && entry.path !== HOME_PATH;
        }).slice(0, 8);

        empty.hidden = entries.length > 0;
        entries.forEach(function (entry) {
            var item = document.createElement("li");
            var button = document.createElement("button");
            button.type = "button";
            button.className = "home-panel-recent-link";
            button.textContent = entry.title;
            button.addEventListener("click", function () {
                if (window.parent === window) { openStandalonePath(entry.path); } else { window.parent.postMessage({ type: "navigate-path", path: entry.path }, "*"); }
            });
            item.appendChild(button);
            list.appendChild(item);
        });
    });
})();
