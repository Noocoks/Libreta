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

    window.addEventListener("message", function (event) {
        if (event.source !== window.parent || event.origin !== parentOrigin ||
            !event.data || typeof event.data !== "object" ||
            event.data.type !== "libreta:home-data" ||
            !Array.isArray(event.data.recentPages)) return;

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
