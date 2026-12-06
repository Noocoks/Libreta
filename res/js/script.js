
/* Estado y utilidades compartidas del índice: el router vive en base.js. */
var treeData = null;
var activeTreeRootId = "tree_root";
var treeDatasets = { index: null, library: null, modding: null };
function getActiveTreeRoot() { return document.getElementById(activeTreeRootId) || document.getElementById("tree_root"); }
function setActiveTreeRoot(id) {
    if (["tree_root", "library_tree_root", "modding_tree_root"].indexOf(id) === -1) return;
    activeTreeRootId = id;
    ["tree_root", "library_tree_root", "modding_tree_root"].forEach(function (rootId) {
        var root = document.getElementById(rootId); if (root) root.hidden = rootId !== id;
    });
    var input = document.getElementById("tree_search");
    if (input) { input.setAttribute("aria-label", id === "library_tree_root" ? "Buscar en la biblioteca de aplicaciones" : id === "modding_tree_root" ? "Buscar en Modding" : "Buscar en el índice"); input.placeholder = id === "library_tree_root" ? "Buscar aplicaciones…" : id === "modding_tree_root" ? "Buscar modificaciones…" : "Buscar en el índice…"; }
}
window.libretaSetActiveTree = setActiveTreeRoot;
var activeNavigationPath = null;
var HOME_PATH = "subpags/inicio.html";
var recentPages = [];
var RECENT_PAGES_KEY = "libreta.recent-pages.v1";
var RECENT_PAGES_LIMIT = 8;
var glossaryArticlePaths = [
    "subpags/diccionario/index.html",
    "subpags/diccionario/api/index.html",
    "subpags/diccionario/bios-uefi/index.html",
    "subpags/diccionario/contenedores/index.html",
    "subpags/diccionario/csp/index.html",
    "subpags/diccionario/cgroups/index.html",
    "subpags/diccionario/kernel/index.html",
    "subpags/diccionario/namespaces/index.html",
    "subpags/diccionario/tls/index.html"
];

function updateGlossaryArticlePaths(data) {
    if (!data || data.version !== 1 || !Array.isArray(data.concepts)) return;
    var paths = ["subpags/diccionario/index.html"];
    data.concepts.forEach(function (item) {
        if (item && item.level >= 2 && typeof item.path === "string" &&
            /^subpags\/diccionario\/[a-z0-9-]+\/index\.html$/.test(item.path)) {
            paths.push(item.path);
        }
    });
    glossaryArticlePaths = Array.from(new Set(paths));
}

function findTreeNode(nodes, targetPath) {
    if (!Array.isArray(nodes)) return null;
    for (var i = 0; i < nodes.length; i++) {
        var node = nodes[i];
        if (node && typeof node.path === "string" &&
            node.path.replace(/^\/+/, "") === targetPath) return node;
        var child = findTreeNode(node && node.children, targetPath);
        if (child) return child;
    }
    return null;
}

function renderRecentPages() {
    var list = document.getElementById("recent-pages-list");
    var empty = document.getElementById("recent-pages-empty");
    var clear = document.getElementById("recent-pages-clear");
    if (!list || !empty || !clear) return;

    list.replaceChildren();
    empty.hidden = recentPages.length > 0;
    clear.disabled = recentPages.length === 0;

    recentPages.forEach(function (entry) {
        var item = document.createElement("li");
        var button = document.createElement("button");
        button.type = "button";
        button.className = "recent-page-link";
        button.textContent = entry.title;
        button.title = entry.path;
        button.addEventListener("click", function () {
            navigate(entry.path, true);
        });
        item.appendChild(button);
        list.appendChild(item);
    });
}

function loadRecentPages() {
    recentPages = [];
    try {
        var stored = window.localStorage.getItem(RECENT_PAGES_KEY);
        if (stored) {
            var parsed = JSON.parse(stored);
            if (parsed && parsed.version === 1 && Array.isArray(parsed.items)) {
                var allowed = collectAllowedPaths(treeData.sections);
                parsed.items.forEach(function (entry) {
                    if (!entry || typeof entry.path !== "string" || entry.path === HOME_PATH ||
                        allowed.indexOf(entry.path) === -1 ||
                        recentPages.some(function (item) { return item.path === entry.path; })) return;
                    var node = findTreeNode(treeData.sections, entry.path);
                    if (!node || typeof node.name !== "string") return;
                    recentPages.push({ path: entry.path, title: node.name });
                });
                recentPages = recentPages.slice(0, RECENT_PAGES_LIMIT);
            }
        }
    } catch (error) {
        recentPages = [];
    }
    renderRecentPages();
}

function saveRecentPages() {
    try {
        window.localStorage.setItem(RECENT_PAGES_KEY, JSON.stringify({
            version: 1,
            items: recentPages
        }));
    } catch (error) {
        /* El historial sigue disponible durante la sesión si el almacenamiento está bloqueado. */
    }
}

function rememberRecentPage(path) {
    var node = findTreeNode(treeData.sections, path);
    if (!node || path === HOME_PATH) return;

    recentPages = recentPages.filter(function (entry) {
        return entry.path !== path;
    });
    recentPages.unshift({ path: path, title: node.name });
    recentPages = recentPages.slice(0, RECENT_PAGES_LIMIT);
    saveRecentPages();
    renderRecentPages();
}

function clearRecentPages() {
    recentPages = [];
    try {
        window.localStorage.removeItem(RECENT_PAGES_KEY);
    } catch (error) {
        /* El estado en memoria se limpia aunque el almacenamiento no esté disponible. */
    }
    renderRecentPages();
    var status = document.getElementById("recent-pages-status");
    if (status) status.textContent = "Historial limpiado";
}

/* ==============================
   TOGGLE NODE
============================== */
function toggleSubTree(element) {
    var next = element.parentElement.querySelector("ul.subtree");
    if (!next) return;

    if (next.classList.contains("hide")) {
        next.classList.remove("hide");
        element.textContent = "-";
        element.dataset.open = "true";
        element.setAttribute("aria-expanded", "true");
        element.setAttribute("aria-label", "Contraer " + element.parentElement.querySelector("a").textContent);
    } else {
        next.classList.add("hide");
        element.textContent = "+";
        element.dataset.open = "false";
        element.setAttribute("aria-expanded", "false");
        element.setAttribute("aria-label", "Expandir " + element.parentElement.querySelector("a").textContent);
    }
}

/* ==============================
   EXPAND ALL
============================== */
function expandAllSubtrees() {
    var root = getActiveTreeRoot();
    var subtrees = root ? root.getElementsByClassName("subtree") : [];

    for (var i = 0; i < subtrees.length; i++) {
        subtrees[i].classList.remove("hide");

        var btn = subtrees[i].parentElement.querySelector("button");
        if (btn) {
            btn.textContent = "-";
            btn.dataset.open = "true";
            btn.setAttribute("aria-expanded", "true");
            var link = btn.parentElement.querySelector("a");
            if (link) btn.setAttribute("aria-label", "Contraer " + link.textContent);
        }
    }
}

/* ==============================
   COLLAPSE ALL
============================== */
function collapseAllSubtrees() {
    var root = getActiveTreeRoot();
    var subtrees = root ? root.getElementsByClassName("subtree") : [];

    for (var i = 0; i < subtrees.length; i++) {
        subtrees[i].classList.add("hide");

        var btn = subtrees[i].parentElement.querySelector("button");
        if (btn) {
            btn.textContent = "+";
            btn.dataset.open = "false";
            btn.setAttribute("aria-expanded", "false");
            var link = btn.parentElement.querySelector("a");
            if (link) btn.setAttribute("aria-label", "Expandir " + link.textContent);
        }
    }
}

/* ==============================
   INIT TREE
============================== */
function initTreeState(targetRoot, deferReady) {

    var tree = document.querySelector(".tree");
    var scope = targetRoot || getActiveTreeRoot();
    var subtrees = scope ? scope.querySelectorAll(".subtree") : [];

    if (tree) {
        tree.classList.add("no-anim");
        tree.classList.remove("ready");
    }

    for (var i = 0; i < subtrees.length; i++) {
        subtrees[i].classList.add("hide");

        var btn = subtrees[i].parentElement.querySelector("button");
        if (btn) {
            btn.textContent = "+";
            btn.dataset.open = "false";
            btn.setAttribute("aria-expanded", "false");
            var link = btn.parentElement.querySelector("a");
            if (link) btn.setAttribute("aria-label", "Expandir " + link.textContent);
        }
    }

    void document.body.offsetHeight;

    if (!deferReady) {
        requestAnimationFrame(function () {
            if (tree) {
                tree.classList.remove("no-anim");
                tree.classList.add("ready");
            }
        });
    }
}

/* ==============================
   PANEL TOGGLE
============================== */
function toggle_tree_panel() {
    var tree = document.getElementsByClassName("tree-panel")[0];
    var btn = document.getElementById("tree_panel_toggle_btn");

    if (!tree || !btn) return;

    if (tree.classList.contains("hidden")) {
        tree.classList.remove("hidden");
        document.body.classList.remove("tree-hidden");
        btn.textContent = "❮";
        btn.setAttribute("aria-expanded", "true");
        btn.setAttribute("aria-label", "Ocultar índice");
    } else {
        tree.classList.add("hidden");
        document.body.classList.add("tree-hidden");
        btn.textContent = "❯";
        btn.setAttribute("aria-expanded", "false");
        btn.setAttribute("aria-label", "Mostrar índice");
    }
}

/* ==============================
   HELPERS
============================== */
function get_tree() {
    return document.getElementsByClassName("tree")[0];
}

function get_tree_panel() {
    return document.getElementsByClassName("tree-panel")[0];
}

/* ==============================
   JSON TREE LOADER
============================== */

function createTreeNode(item) {

    var li = document.createElement("li");

    /* categoría para iconos */
    if (item.cat) {
        li.dataset.cat = item.cat;
    }
    // Expone la identidad de ruta para pruebas y automatizaciones sin depender del texto visible.
    li.dataset.path = item.path;

    if (item.children && item.children.length) {

        var btn = document.createElement("button");

        btn.onclick = function () {
            toggleSubTree(this);
        };

        btn.textContent = "+";
        btn.type = "button";
        btn.setAttribute("aria-expanded", "false");
        btn.setAttribute("aria-label", "Expandir " + item.name);

        li.appendChild(btn);
    }

    var link = document.createElement("a");

    link.href = "#";
    link.textContent = item.name;

    var appIconFiles = {
        "blender":"blender","gimp":"gimp","krita":"krita","obs-studio":"obsstudio",
        "docker-desktop":"docker","steam":"steam","brave":"brave","firefox":"firefox",
        "audacity":"audacity","7-zip":"7zip","qbittorrent":"qbittorrent",
        "tailscale":"tailscale","rustdesk":"rustdesk","localsend":"localsend",
        "obsidian":"obsidian","libreoffice":"libreoffice","autohotkey":"autohotkey",
        "epic-games-store":"epicgames","ubisoft-connect":"ubisoft","bitwarden":"bitwarden",
        "keepassxc":"keepassxc","proton-vpn":"protonvpn","winamp":"winamp","inkscape":"inkscape",
        "kdenlive":"kdenlive","dbeaver-community":"dbeaver","joplin":"joplin","vscodium":"vscodium",
        "syncthing":"syncthing","freecad":"freecad","mixxx":"mixxx","kde-connect":"kdeconnect",
        "windhawk":"windhawk","seelen-ui":"seelen-ui","quicklook":"quicklook","curseforge":"curseforge",
        "msi-afterburner":"msi","heroic-games-launcher":"heroic","capframex":"capframex",
        "cpu-z":"cpu-z","crystaldiskinfo":"crystaldiskinfo","davinci-resolve":"davinciresolve",
        "jdownloader":"jdownloader","losslesscut":"losslesscut","magpie":"magpie",
        "nilesoft-shell":"nilesoft-shell","notepadplusplus":"notepadplusplus","openrgb":"openrgb",
        "playnite":"playnite","portmaster":"portmaster","powertoys":"powertoys","protonvpn":"protonvpn",
        "rufus":"rufus","scrcpy":"scrcpy","sharex":"sharex","sunshine":"sunshine",
        "translucenttb":"translucenttb","twinkle-tray":"twinkle-tray","unigetui":"unigetui",
        "upscayl":"upscayl","ventoy":"ventoy","vlc":"vlcmediaplayer","vysor":"vysor",
        "winutil":"winutil","wintoys":"wintoys","wiztree":"wiztree"
    };
    if (item.path && /^subpags\/software\/apps\/[a-z0-9-]+\.html$/.test(item.path)) {
        var slug = item.path.split("/").pop().replace(/\.html$/, "");
        var asset = appIconFiles[item.cat] || slug;
        var extensions = ["svg", "png", "ico", "webp", "gif"];
        var appIcon = document.createElement("img");
        appIcon.className = "tree-app-logo";
        appIcon.alt = "";
        appIcon.setAttribute("aria-hidden", "true");
        appIcon.loading = "lazy";
        li.appendChild(appIcon);
        function loadTreeIcon(index) {
            if (index >= extensions.length) { appIcon.remove(); return; }
            var url = "/Libreta/images/apps/" + asset + "." + extensions[index];
            fetch(url, { method: "HEAD", credentials: "same-origin" }).then(function (response) {
                if (response.ok) appIcon.src = url;
                else loadTreeIcon(index + 1);
            }).catch(function () { loadTreeIcon(index + 1); });
        }
        loadTreeIcon(0);
    }
    if (item.cat === "software" || item.cat === "apps" || item.cat === "modding" ||
        item.cat === "modding-windows" || item.cat === "modding-linux" || item.cat === "modding-android") {
        li.classList.add("tree-section-" + item.cat);
    }

    link.onclick = function (e) {
        e.preventDefault();
        changeFrame(item.path);
    };

    li.appendChild(link);

    /* tags */
    if (item.tags && item.tags.length) {

        li.dataset.tags = item.tags.join(" ");

        var tagsDiv = document.createElement("div");
        tagsDiv.className = "node-tags";

        for (var t = 0; t < item.tags.length; t++) {

            var tag = document.createElement("span");

            tag.className = "tag";
            tag.textContent = item.tags[t];

            tag.onclick = function (e) {

                e.stopPropagation();

                searchByTag(
                    this.textContent
                );
            };

            tagsDiv.appendChild(tag);
        }

        li.appendChild(tagsDiv);
    }

    if (item.children && item.children.length) {

        var ul = document.createElement("ul");
        ul.className = "subtree";

        for (var i = 0; i < item.children.length; i++) {

            ul.appendChild(
                createTreeNode(item.children[i])
            );
        }

        li.appendChild(ul);
    }

    return li;
}

function isValidTreeNode(node) {

    if (
        !node ||
        typeof node !== "object" ||
        Array.isArray(node) ||
        typeof node.name !== "string" ||
        !node.name.trim() ||
        typeof node.path !== "string" ||
        !node.path.trim() ||
        (node.cat !== undefined && typeof node.cat !== "string") ||
        (node.tags !== undefined && (
            !Array.isArray(node.tags) ||
            !node.tags.every(function (tag) {
                return typeof tag === "string";
            })
        )) ||
        (node.children !== undefined && !Array.isArray(node.children))
    ) {
        return false;
    }

    return !node.children || node.children.every(isValidTreeNode);
}

function isValidTree(data) {

    return Boolean(
        data &&
        Array.isArray(data.sections) &&
        data.sections.every(isValidTreeNode)
    );
}

function buildTree(data, rootId) {

    var root = document.getElementById(rootId || "tree_root");

    if (!root) return;

    root.replaceChildren();

    if (!isValidTree(data)) return;

    for (var i = 0; i < data.sections.length; i++) {
        var section = data.sections[i];
        root.appendChild(createTreeNode(section));
    }

    initTreeState(root, true);
}

function loadTree() {
    var glossaryPromise = fetch(new URL("res/json/glossary.json", document.baseURI).href)
        .then(function (response) {
            if (!response.ok) throw new Error("No se pudo cargar glossary.json (" + response.status + ")");
            return response.json();
        })
        .catch(function (error) {
            console.warn("No se pudieron actualizar las rutas del diccionario:", error);
            return null;
        });

    var files = [
        { key: "index", url: "res/json/tree.json", root: "tree_root" },
        { key: "library", url: "res/json/library-tree.json", root: "library_tree_root" },
        { key: "modding", url: "res/json/modding-tree.json", root: "modding_tree_root" }
    ];
    Promise.all(files.map(function (file) {
        return fetch(new URL(file.url, document.baseURI).href).then(function (response) {
            if (!response.ok) throw new Error("No se pudo cargar " + file.url + " (" + response.status + ")");
            return response.json();
        }).then(function (data) {
            if (!isValidTree(data)) throw new Error(file.url + " contiene una estructura no válida");
            treeDatasets[file.key] = data;
            buildTree(data, file.root);
            return data;
        });
    }).concat([glossaryPromise])).then(function (results) {
        updateGlossaryArticlePaths(results[3]);
        if (typeof results[0].startPage === "string") HOME_PATH = results[0].startPage;
        var dictionaryNode = {
            name: "Diccionario",
            cat: "dictionary",
            path: "subpags/diccionario/index.html",
            children: results[3] && Array.isArray(results[3].concepts) ? results[3].concepts.filter(function (item) {
                return item && item.level >= 2 && typeof item.term === "string" &&
                    typeof item.path === "string" && glossaryArticlePaths.indexOf(item.path) !== -1 &&
                    item.path !== "subpags/diccionario/index.html";
            }).map(function (item) {
                return { name: item.term, path: item.path };
            }) : []
        };
        treeData = {
            title: "Libreta",
            sections: [{
                name: "Libreta",
                path: HOME_PATH,
                children: results[0].sections.concat(results[1].sections, results[2].sections, [dictionaryNode])
            }]
        };
        // Publicar el estado ready solo cuando los tres árboles estén montados.
        initTreeState(getActiveTreeRoot());
        loadRecentPages();
        var panelToggle = document.getElementById("tree_panel_toggle_btn");
        // El árbol móvil se cierra al terminar la carga. Publicar ready después
        // de ese cierre evita que las pruebas y la interfaz interactúen con un
        // panel que va a desaparecer inmediatamente.
        if (window.matchMedia("(max-width: 900px)").matches && panelToggle && panelToggle.getAttribute("aria-expanded") === "true") toggle_tree_panel();
        syncNavigationFromLocation();
        window.dispatchEvent(new CustomEvent("libreta:tree-ready"));
        window.__libretaTreeReady = true;
    }).catch(function (error) {
        console.error("Error cargando los árboles de navegación:", error);
        var root = getActiveTreeRoot();
        if (root) { root.replaceChildren(); var message = document.createElement("li"); message.className = "tree-load-error"; message.textContent = "No se pudo cargar la navegación. Recarga la página o inténtalo más tarde."; root.appendChild(message); }
        window.__libretaTreeError = error && error.message ? error.message : "Error de carga";
        window.__libretaTreeReady = true;
    });
}

function searchByTag(tag) {

    var input =
        document.getElementById(
            "tree_search"
        );

    if (!input) return;

    /* toggle */
    if (input.value === tag) {

        input.value = "";

        filterTree("");
        if (window.libretaUpdateContentSearch) window.libretaUpdateContentSearch("");

        return;
    }

    input.value = tag;

    filterTree(tag);
    if (window.libretaUpdateContentSearch) window.libretaUpdateContentSearch(tag);

    input.focus();
}

/* ==============================
   TREE SEARCH
============================== */

function clearTreeSearch() {

    var input = document.getElementById("tree_search");

    if (!input) return;

    input.value = "";

    if (!(window.libretaHandleFacetSearch && window.libretaHandleFacetSearch(""))) {
        filterTree("");
    }
    if (window.libretaUpdateContentSearch) window.libretaUpdateContentSearch("");

    input.focus();
}

function normalizeSearchText(text) {

    return text
        .toLowerCase()
        .replace(/ñ/g, "n")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

function showAllChildren(li) {

    li.classList.remove("search-hidden");

    var children = li.querySelectorAll("li");

    for (var i = 0; i < children.length; i++) {
        children[i].classList.remove("search-hidden");
    }

    var subtrees = li.querySelectorAll("ul.subtree");

    for (var j = 0; j < subtrees.length; j++) {
        subtrees[j].classList.remove("hide");
    }

    var buttons = li.querySelectorAll("button[aria-expanded]");

    for (var k = 0; k < buttons.length; k++) {
        buttons[k].textContent = "-";
        buttons[k].dataset.open = "true";
        buttons[k].setAttribute("aria-expanded", "true");
        var link = buttons[k].parentElement.querySelector("a");
        if (link) buttons[k].setAttribute("aria-label", "Contraer " + link.textContent);
    }
}

function filterTree(search) {

    search = normalizeSearchText(search.trim());

    var root = getActiveTreeRoot();

    if (!root) return;

    var nodes = root.children;

    for (var i = 0; i < nodes.length; i++) {
        filterTreeNode(nodes[i], search);
    }

    /* restaurar árbol al limpiar */
    if (search === "") {
        initTreeState();
    }

    syncFrameTags(search);
}

function filterTreeNode(li, search) {

    var link = null;
    var subtree = null;
    var btn = null;

    for (var i = 0; i < li.children.length; i++) {

        var child = li.children[i];

        if (child.tagName === "A") {
            link = child;
        }

        if (
            child.tagName === "UL" &&
            child.classList.contains("subtree")
        ) {
            subtree = child;
        }

        if (child.tagName === "BUTTON") {
            btn = child;
        }
    }

    var selfMatch = false;
    var tagMatch = false;

    if (link) {

        var text = normalizeSearchText(
            link.textContent
        );

        var tags = normalizeSearchText(
            li.dataset.tags || ""
        );

        tagMatch =
            search !== "" &&
            tags.includes(search);

        selfMatch =
            search === "" ||
            text.includes(search) ||
            tagMatch;
    }

    var childMatch = false;

    if (subtree) {

        var children = subtree.children;

        for (var j = 0; j < children.length; j++) {

            if (filterTreeNode(children[j], search)) {
                childMatch = true;
            }
        }
    }

    var visible = selfMatch || childMatch;

    li.classList.toggle("search-hidden", !visible);

    if (search !== "") {

        /* si coincide este nodo, mostrar toda la rama */
        if (selfMatch) {

            showAllChildren(li);

            if (subtree) {

                subtree.classList.remove("hide");

                if (btn) {
                    btn.textContent = "-";
                    btn.dataset.open = "true";
                    btn.setAttribute("aria-expanded", "true");
                    btn.setAttribute("aria-label", "Contraer " + link.textContent);
                }
            }
        }

        /* si coincide un hijo, abrir automáticamente */
        if (childMatch && subtree) {

            subtree.classList.remove("hide");

            if (btn) {
                btn.textContent = "-";
                btn.dataset.open = "true";
                btn.setAttribute("aria-expanded", "true");
                btn.setAttribute("aria-label", "Contraer " + link.textContent);
            }
        }
    }

    /* resaltar tags coincidentes */
    var tagsElements =
        li.querySelectorAll(".tag");

    for (var k = 0; k < tagsElements.length; k++) {

        tagsElements[k].classList.remove(
            "tag-match"
        );

        if (
            search !== "" &&
            normalizeSearchText(
                tagsElements[k].textContent
            ).includes(search)
        ) {
            tagsElements[k].classList.add(
                "tag-match"
            );
        }
    }

    return visible;
}

/* ==============================
   BREADCRUMB HELPERS
============================== */

function collectAllowedPaths(nodes, result) {
    var isRootCall = !result;
    result = result || [];
    if (!Array.isArray(nodes)) return result;
    nodes.forEach(function (node) {
        if (node && typeof node.path === "string") {
            var path = node.path;
            while (path.charAt(0) === "/") path = path.slice(1);
            result.push(path);
        }
        if (node && Array.isArray(node.children)) collectAllowedPaths(node.children, result);
    });
    if (isRootCall) glossaryArticlePaths.forEach(function (path) { result.push(path); });
    return isRootCall ? Array.from(new Set(result)) : result;
}

function findNodePath(
    nodes,
    targetPath,
    currentPath
) {

    currentPath = currentPath || [];

    targetPath = targetPath.replace(/^\/+/, "");

    for (var i = 0; i < nodes.length; i++) {

        var node = nodes[i];

        var nodePath =
            (node.path || "")
                .replace(/^\/+/, "");

        var newPath =
            currentPath.concat(node);

        if (nodePath === targetPath) {
            return newPath;
        }

        if (node.children) {

            var result = findNodePath(
                node.children,
                targetPath,
                newPath
            );

            if (result) {
                return result;
            }
        }
    }

    return null;
}

var pendingPrintHeight = null;

function showPrintConfirmation() {
    var panel = document.getElementById("pdf-print-confirmation");
    if (!panel) {
        panel = document.createElement("div");
        panel.id = "pdf-print-confirmation";
        panel.className = "pdf-print-confirmation";
        panel.setAttribute("role", "group");
        panel.setAttribute("aria-label", "Confirmar impresión");
        panel.setAttribute("aria-live", "polite");

        var message = document.createElement("span");
        message.textContent = "El documento está preparado para imprimir.";
        panel.appendChild(message);

        var confirmButton = document.createElement("button");
        confirmButton.type = "button";
        confirmButton.className = "pdf-print-confirm";
        confirmButton.textContent = "Continuar e imprimir";
        confirmButton.addEventListener("click", function () {
            var iframe = getIframe();
            if (!iframe || !iframe.contentWindow || !Number.isSafeInteger(pendingPrintHeight)) {
                finishPrintRequest();
                return;
            }

            iframe.setAttribute("height", String(pendingPrintHeight));
            document.body.classList.add("printing-document");
            window.print();
        });
        panel.appendChild(confirmButton);

        var cancelButton = document.createElement("button");
        cancelButton.type = "button";
        cancelButton.className = "pdf-print-cancel";
        cancelButton.textContent = "Cancelar";
        cancelButton.addEventListener("click", finishPrintRequest);
        panel.appendChild(cancelButton);

        document.body.appendChild(panel);
    }
    panel.hidden = false;
    panel.querySelector(".pdf-print-confirm").focus();
}

function finishPrintRequest() {
    var iframe = getIframe();
    if (iframe && iframe.contentWindow) {
        iframe.contentWindow.postMessage({ type: "print-finished" }, "*");
        iframe.removeAttribute("height");
    }
    pendingPrintHeight = null;
    document.body.classList.remove("printing-document");
    var panel = document.getElementById("pdf-print-confirmation");
    if (panel) panel.hidden = true;
}

window.addEventListener("afterprint", finishPrintRequest);

/* ==============================
   TAGS SYNC
============================== */

function syncFrameTags(tag) {

    var iframe = getIframe();

    if (!iframe || !iframe.contentWindow) return;

    try {

        iframe.contentWindow.postMessage({
            type: "highlight-tag",
            tag: tag || ""
        }, "*");

    } catch (e) {

        console.warn("No se pudieron sincronizar las etiquetas.", e);

    }
}

/* ==============================
   INIT
============================== */
window.addEventListener("load", function () {
    var retryButton = document.getElementById("page-load-retry");
    if (retryButton) {
        retryButton.addEventListener("click", function () {
            if (activeNavigationPath) navigate(activeNavigationPath, false);
        });
    }


    var clearRecentButton = document.getElementById("recent-pages-clear");
    if (clearRecentButton) {
        clearRecentButton.addEventListener("click", clearRecentPages);
    }

    loadTree();

    document.addEventListener("keydown", function (ev) {

        if (ev.key === "Escape") {
            var toggle = document.getElementById("tree_panel_toggle_btn");

            if (toggle && toggle.getAttribute("aria-expanded") === "true") {
                toggle_tree_panel();
            }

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

        var input = document.getElementById("tree_search");

        if (!input) return;

        ev.preventDefault();
        input.focus();
        input.select();

    });

    var panels = document.getElementsByClassName("two-panels")[0];

    if (panels) {

        var btn = document.createElement("button");

        btn.onclick = toggle_tree_panel;
        btn.textContent = "❮";
        btn.id = "tree_panel_toggle_btn";
        btn.type = "button";
        btn.setAttribute("aria-label", "Ocultar índice");
        btn.setAttribute("aria-expanded", "true");

        panels.insertBefore(btn, panels.children[1]);
    }
});


