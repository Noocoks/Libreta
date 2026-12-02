(function () {
    "use strict";
    var page = document.querySelector(".page[data-cat~='software']");
    if (!page || !/\\/subpags\\/software\\/index\\.html$/.test(location.pathname)) return;
    fetch("/Libreta/subpags/software/apps/index.html", { credentials: "same-origin" })
        .then(function (response) {
            if (!response.ok) throw new Error("No se pudo cargar el catálogo");
            return response.text();
        })
        .then(function (html) {
            var documentCopy = new DOMParser().parseFromString(html, "text/html");
            var catalog = documentCopy.querySelector("main.application-library");
            if (!catalog) throw new Error("El catálogo no contiene la estructura esperada");
            var imported = document.importNode(catalog, true);
            imported.querySelectorAll("a[href]").forEach(function (link) {
                var href = link.getAttribute("href");
                if (href && href.startsWith("./") && !href.startsWith("./#")) {
                    link.setAttribute("href", "./apps/" + href.slice(2));
                }
            });
            var intro = page.querySelector(".box--info");
            var oldCatalogLink = page.querySelector("a[href='./apps/index.html']");
            if (oldCatalogLink) oldCatalogLink.closest(".box").remove();
            page.appendChild(imported);
            var script = document.createElement("script");
            script.src = "/Libreta/res/js/application-library.js";
            script.defer = true;
            document.body.appendChild(script);
        })
        .catch(function (error) {
            var message = document.createElement("p");
            message.className = "library-load-error";
            message.setAttribute("role", "alert");
            message.textContent = "No se ha podido cargar el catálogo. Puedes abrirlo directamente desde el índice de aplicaciones.";
            page.appendChild(message);
            console.error(error);
        });
})();