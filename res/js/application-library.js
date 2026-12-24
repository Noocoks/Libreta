(function () {
    "use strict";
    var input = document.getElementById("application-search");
    var result = document.getElementById("application-results");
    var status = document.getElementById("application-filter-status");
    var cards = Array.prototype.slice.call(document.querySelectorAll("[data-app-card]"));
    var categories = Array.prototype.slice.call(document.querySelectorAll("[data-library-category]"));
    var categoryFilter = document.getElementById("application-filter-category");
    var platformFilter = document.getElementById("application-filter-platform");
    var licenseTypeFilter = document.getElementById("application-filter-license-type");
    var licenseStatusFilter = document.getElementById("application-filter-license-status");
    var pricingFilter = document.getElementById("application-filter-pricing");
    var profileFilter = document.getElementById("application-filter-profile");
    var portableFilter = document.getElementById("application-filter-portable");
    if (!input || !result) return;

    var metadata = new Map();
    var metadataPromise = null;
    var metadataLoaded = false;
    var metadataRequestSequence = 0;
    var normalizedSearch = new Map();
    function norm(value) {
        return String(value || "").toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    }
    function sectionText(doc, headingPattern) {
        var section = Array.prototype.slice.call(doc.querySelectorAll(".application-detail-section")).find(function (candidate) {
            var heading = candidate.querySelector("h2");
            return headingPattern.test(heading ? heading.textContent : "");
        });
        return section ? section.textContent : "";
    }
    function extractMetadata(html) {
        var doc = new DOMParser().parseFromString(html, "text/html");
        var audience = Array.prototype.slice.call(doc.querySelectorAll(".application-audience")).find(function (item) {
            var label = item.querySelector("strong");
            return label && norm(label.textContent).indexOf("publico objetivo") !== -1;
        });
        var platform = Array.prototype.slice.call(doc.querySelectorAll(".application-audience")).find(function (item) {
            var label = item.querySelector("strong");
            return label && norm(label.textContent).indexOf("plataformas") !== -1;
        });
        var audienceText = audience ? audience.textContent.replace(/^[^:]+:\s*/, "") : "";
        var platformText = norm((platform ? platform.textContent.replace(/^[^:]+:\s*/, "") : "") + " " + sectionText(doc, /compatibilidad y estado/i));
        var licenseTypeMeta = doc.querySelector('meta[name="application-license-type"]');
        var pricingMeta = doc.querySelector('meta[name="application-pricing-model"]');
        var installText = norm(sectionText(doc, /instalacion|configuracion/i));
        var platforms = [];
        if (/windows|win32|win64/.test(platformText)) platforms.push("windows");
        if (/macos|mac os|os x/.test(platformText)) platforms.push("macos");
        if (/gnu\/linux|linux|steamos|ubuntu|debian/.test(platformText)) platforms.push("linux");
        if (/android/.test(platformText)) platforms.push("android");
        if (/ios|ipados|iphone|ipad/.test(platformText)) platforms.push("ios");

        var allowedLicenseTypes = ["open-source", "proprietary", "source-available", "unknown"];
        var allowedPricingModels = ["free", "freemium", "paid", "subscription", "trial", "unknown"];
        var licenseType = licenseTypeMeta ? (licenseTypeMeta.getAttribute("content") || "").trim() : null;
        var pricingModel = pricingMeta ? (pricingMeta.getAttribute("content") || "").trim() : "unknown";
        if (licenseType !== null && allowedLicenseTypes.indexOf(licenseType) === -1) licenseType = null;
        if (allowedPricingModels.indexOf(pricingModel) === -1) pricingModel = "unknown";

        var profileText = norm(audienceText);
        var profiles = [];
        if (/jugador|videojuego|gaming|gamer/.test(profileText)) profiles.push("gaming");
        if (/desarrollador|programador|desarrollo|programacion/.test(profileText)) profiles.push("development");
        if (/artista|disen|creador|animador|modelado|fotograf|ilustr/.test(profileText)) profiles.push("creative");
        if (/administrador|tecnico|soporte|sistemas|redes|mantenimiento/.test(profileText)) profiles.push("admin");
        if (/seguridad|privacidad|ciberseguridad|credenciales/.test(profileText)) profiles.push("security");
        if (/audio|musica|video|edicion|streaming|sonido/.test(profileText)) profiles.push("multimedia");
        if (/productividad|oficina|organizacion|notas|estudiante|profesional|documentos/.test(profileText)) profiles.push("productivity");

        var portable = "unknown";
        if (/no (?:dispone|existe|hay|incluye).{0,45}(?:portable|portatil)|(?:portable|portatil).{0,35}no disponible/.test(installText)) portable = "no";
        else if (/portable|portatil/.test(installText)) portable = "yes";
        return { platforms: platforms, licenseType: licenseType, licenseStatus: "unverified", pricingModel: pricingModel, profiles: profiles, portable: portable };
    }

    function cardSlug(card) {
        var link = card.querySelector(".library-card-link");
        return link ? (link.getAttribute("href") || "").split("/").pop().replace(/\.html$/, "") : "";
    }

    function renderLicenseSummary(card, meta) {
        var summary = card.querySelector("[data-license-summary]");
        if (!summary) {
            summary = document.createElement("div");
            summary.className = "library-card-meta";
            summary.setAttribute("data-license-summary", "");
            var anchor = card.querySelector(".library-card-summary, .library-card-audience, .library-card-link");
            if (anchor) anchor.parentNode.insertBefore(summary, anchor.nextSibling);
            else card.appendChild(summary);
        }
        summary.textContent = "";
        summary.setAttribute("data-license-type", meta.licenseType || "unknown");
        summary.setAttribute("data-pricing-model", meta.pricingModel || "unknown");
        summary.setAttribute("data-license-status", meta.licenseStatus || "unverified");
        var labels = {
            "open-source": "Código abierto",
            proprietary: "Propietaria",
            "source-available": "Código fuente disponible",
            unknown: "Tipo de licencia no documentado"
        };
        var pricing = {
            free: "Gratuito",
            freemium: "Freemium",
            paid: "De pago",
            subscription: "Suscripción",
            trial: "Prueba temporal",
            unknown: "Precio no documentado"
        };
        [labels[meta.licenseType] || labels.unknown, pricing[meta.pricingModel] || pricing.unknown,
            meta.licenseStatus === "verified" ? "Licencia revisada" : "Licencia pendiente"].forEach(function (label) {
            var badge = document.createElement("span");
            badge.textContent = label;
            summary.appendChild(badge);
        });
        if (meta.licenseSpdx) {
            var spdx = document.createElement("span");
            spdx.className = "library-card-spdx";
            spdx.textContent = "SPDX: " + meta.licenseSpdx;
            summary.appendChild(spdx);
        }
    }

    function requestParentMetadata() {
        return new Promise(function (resolve, reject) {
            var parentOrigin = "";
            try { parentOrigin = new URL(document.referrer).origin; } catch (error) { /* El origen se valida mediante source. */ }
            var requestId = "application-metadata-" + Date.now() + "-" + (++metadataRequestSequence);
            var slugs = cards.map(cardSlug);
            var timeout = window.setTimeout(function () {
                window.removeEventListener("message", receive);
                reject(new Error("El documento principal no respondió a la consulta de metadatos."));
            }, 30000);

            function receive(event) {
                if (event.source !== window.parent ||
                    (parentOrigin && event.origin !== parentOrigin) ||
                    !event.data || typeof event.data !== "object" ||
                    event.data.type !== "application-metadata-response" ||
                    event.data.requestId !== requestId) return;
                window.clearTimeout(timeout);
                window.removeEventListener("message", receive);
                resolve(Array.isArray(event.data.items) ? event.data.items : []);
            }

            window.addEventListener("message", receive);
            window.parent.postMessage({
                type: "application-metadata-request",
                requestId: requestId,
                slugs: slugs
            }, parentOrigin || "*");
        });
    }

    function loadCardMetadata(card) {
        if (metadata.has(card)) return Promise.resolve({ card: card, value: metadata.get(card) });
        var link = card.querySelector(".library-card-link");
        if (!link) return Promise.resolve({ card: card, error: "La tarjeta no contiene un enlace a su ficha." });
        return fetch(link.href, { credentials: "same-origin" })
            .then(function (response) {
                if (!response.ok) throw new Error("HTTP " + response.status);
                return response.text();
            })
            .then(function (html) {
                return { card: card, value: extractMetadata(html) };
            })
            .catch(function (error) {
                return { card: card, error: error && error.message ? error.message : "Error de lectura" };
            });
    }

    function loadAllMetadata() {
        if (metadataPromise) return metadataPromise;
        if (status) status.textContent = "Consultando metadatos de las fichas…";

        var sourcePromise;
        if (window.parent !== window) {
            sourcePromise = requestParentMetadata().then(function (items) {
                var bySlug = new Map();
                items.forEach(function (item) {
                    if (item && typeof item.slug === "string") bySlug.set(item.slug, item);
                });
                return cards.map(function (card) {
                    var slug = cardSlug(card);
                    var item = bySlug.get(slug);
                    if (!item || typeof item.html !== "string") {
                        return {
                            card: card,
                            error: item && item.error ? item.error : "La ficha no llegó desde el documento principal.",
                            licenseStatus: item && item.licenseStatus,
                            licenseType: item && item.licenseType,
                            pricingModel: item && item.pricingModel,
                            licenseSpdx: item && item.licenseSpdx
                        };
                    }
                    try {
                        return {
                            card: card,
                            value: extractMetadata(item.html),
                            licenseStatus: item.licenseStatus,
                            licenseType: item.licenseType,
                            pricingModel: item.pricingModel,
                            licenseSpdx: item.licenseSpdx
                        };
                    } catch (error) {
                        return {
                            card: card,
                            error: "No se pudieron interpretar sus metadatos.",
                            licenseStatus: item.licenseStatus,
                            licenseType: item.licenseType,
                            pricingModel: item.pricingModel,
                            licenseSpdx: item.licenseSpdx
                        };
                    }
                });
            });
        } else {
            sourcePromise = Promise.all(cards.map(loadCardMetadata));
        }

        var licenseStatusPromise = window.parent === window
            ? fetch("../../../res/json/application-audit.json", { credentials: "same-origin" })
                .then(function (response) {
                    if (!response.ok) throw new Error("HTTP " + response.status);
                    return response.json();
                })
                .then(function (audit) {
                    var bySlug = new Map();
                    (Array.isArray(audit.applications) ? audit.applications : []).forEach(function (record) {
                        if (record && typeof record.id === "string") {
                            bySlug.set(record.id, {
                                licenseStatus: record.licenseStatus === "verified" ? "verified" : "unverified",
                                licenseType: typeof record.licenseType === "string" ? record.licenseType : null,
                                pricingModel: typeof record.pricingModel === "string" ? record.pricingModel : "unknown",
                                licenseSpdx: typeof record.licenseSpdx === "string" ? record.licenseSpdx : null
                            });
                        }
                    });
                    return bySlug;
                })
            : Promise.resolve(null);
        metadataPromise = Promise.all([sourcePromise, licenseStatusPromise]).then(function (loaded) {
            var results = loaded[0];
            var licenseStatuses = loaded[1];
            var failures = [];
            results.forEach(function (item) {
                if (item && item.card && item.value) {
                    var licenseRecord = licenseStatuses && licenseStatuses.get(cardSlug(item.card));
                    item.value.licenseStatus = item.licenseStatus || (licenseRecord && licenseRecord.licenseStatus) || "unverified";
                    item.value.licenseType = (licenseRecord && licenseRecord.licenseType) || item.licenseType || item.value.licenseType;
                    item.value.pricingModel = (licenseRecord && licenseRecord.pricingModel) || item.pricingModel || item.value.pricingModel;
                    item.value.licenseSpdx = (licenseRecord && licenseRecord.licenseSpdx) || item.licenseSpdx || null;
                    metadata.set(item.card, item.value);
                    renderLicenseSummary(item.card, item.value);
                } else if (item && item.card) {
                    var fallbackLicense = licenseStatuses && licenseStatuses.get(cardSlug(item.card));
                    var fallback = {
                        platforms: [],
                        licenseType: (fallbackLicense && fallbackLicense.licenseType) || item.licenseType || null,
                        licenseStatus: item.licenseStatus || (fallbackLicense && fallbackLicense.licenseStatus) || "unverified",
                        pricingModel: (fallbackLicense && fallbackLicense.pricingModel) || item.pricingModel || "unknown",
                        licenseSpdx: (fallbackLicense && fallbackLicense.licenseSpdx) || item.licenseSpdx || null,
                        profiles: [],
                        portable: "unknown"
                    };
                    metadata.set(item.card, fallback);
                    renderLicenseSummary(item.card, fallback);
                    failures.push(cardSlug(item.card));
                }
            });
            metadataLoaded = true;
            if (status) {
                status.textContent = failures.length
                    ? "No se pudieron consultar " + failures.length + " fichas: " + failures.slice(0, 5).join(", ") + (failures.length > 5 ? "…" : "") + ". Los datos no disponibles no se consideran verificados."
                    : "La licencia pendiente de revisión se distingue de una clasificación desconocida tras la revisión; el precio se muestra por separado.";
            }
        }).catch(function (error) {
            metadataLoaded = true;
            cards.forEach(function (card) {
                if (!metadata.has(card)) {
                    var fallback = { platforms: [], licenseType: null, licenseStatus: "unverified", pricingModel: "unknown", licenseSpdx: null, profiles: [], portable: "unknown" };
                    metadata.set(card, fallback);
                    renderLicenseSummary(card, fallback);
                }
            });
            if (status) status.textContent = "No se pudieron consultar los metadatos de licencia: " + (error && error.message ? error.message : "error desconocido") + ".";
        });
        return metadataPromise;
    }

    if (categoryFilter) {
        var seenCategories = new Set();
        categories.forEach(function (category) {
            var title = category.querySelector(".library-category-title");
            var value = title ? title.textContent.trim() : "";
            if (!value || seenCategories.has(value)) return;
            seenCategories.add(value);
            var option = document.createElement("option");
            option.value = value;
            option.textContent = value;
            categoryFilter.appendChild(option);
        });
    }

    function filter() {
        var query = norm(input.value.trim());
        var categoryValue = categoryFilter ? categoryFilter.value : "";
        var platformValue = platformFilter ? platformFilter.value : "";
        var licenseTypeValue = licenseTypeFilter ? licenseTypeFilter.value : "";
        var licenseStatusValue = licenseStatusFilter ? licenseStatusFilter.value : "";
        var pricingValue = pricingFilter ? pricingFilter.value : "";
        var profileValue = profileFilter ? profileFilter.value : "";
        var portableValue = portableFilter ? portableFilter.value : "";
        var needsMetadata = Boolean(platformValue || licenseTypeValue || licenseStatusValue || pricingValue || profileValue || portableValue);
        if (needsMetadata && !metadataLoaded) {
            loadAllMetadata().then(filter);
            return;
        }

        var visible = 0;
        categories.forEach(function (category) {
            var count = 0;
            var categoryTitle = category.querySelector(".library-category-title");
            var categoryName = categoryTitle ? categoryTitle.textContent.trim() : "";
            category.querySelectorAll("[data-app-card]").forEach(function (card) {
                var haystack = normalizedSearch.get(card);
                if (haystack === undefined) {
                    haystack = norm(card.getAttribute("data-search") || card.textContent);
                    normalizedSearch.set(card, haystack);
                }
                var meta = metadata.get(card) || { platforms: [], licenseType: null, licenseStatus: "unverified", pricingModel: "unknown", profiles: [], portable: "unknown" };
                var matches = (!query || norm(haystack).indexOf(query) !== -1) &&
                    (!categoryValue || categoryName === categoryValue) &&
                    (!platformValue || meta.platforms.indexOf(platformValue) !== -1) &&
                    (!licenseTypeValue || meta.licenseType === licenseTypeValue) &&
                    (!licenseStatusValue || meta.licenseStatus === licenseStatusValue) &&
                    (!pricingValue || meta.pricingModel === pricingValue) &&
                    (!profileValue || meta.profiles.indexOf(profileValue) !== -1) &&
                    (!portableValue || meta.portable === portableValue);
                card.hidden = !matches;
                if (matches) { visible++; count++; }
            });
            category.hidden = count === 0;
            var details = category.querySelector("details");
            if (details) details.open = Boolean(query || categoryValue || needsMetadata);
        });
        var hasFilters = Boolean(query || categoryValue || platformValue || licenseTypeValue || licenseStatusValue || pricingValue || profileValue || portableValue);
        result.textContent = !hasFilters
            ? visible + " aplicaciones disponibles"
            : visible + (visible === 1 ? " resultado" : " resultados");
    }

    input.addEventListener("input", filter);
    input.addEventListener("search", filter);
    [categoryFilter, platformFilter, licenseTypeFilter, licenseStatusFilter, pricingFilter, profileFilter, portableFilter].forEach(function (control) {
        if (control) control.addEventListener("change", filter);
    });
    filter();
})();
/* Logotipos vectoriales de marca disponibles localmente. */
(function(){
"use strict";
var cards = Array.prototype.slice.call(document.querySelectorAll("[data-app-card]"));
var icons={
"sculta":"sculta",
"irfanview":"irfanview","sumatrapdf":"sumatrapdf",
"mpc-hc":"mpc-hc","qview":"qview","vivaldi":"vivaldi",
"crapfixer":"crapfixer","heretic":"heretic","veracrypt":"veracrypt",
"portmaster":"portmaster",
"wintoys":"wintoys",
"neuralagent":"neuralagent",
"wiztree":"wiztree",
"everything":"everything",
"autoruns":"autoruns",
"process-explorer-procexp":"process-explorer-procexp",
"rammap":"rammap",
"display-driver-uninstaller-ddu":"display-driver-uninstaller-ddu",
"peace":"peace",
"voicemeeter":"voicemeeter",
"bulk-rename-utility":"bulk-rename-utility",
"cpu-z":"cpu-z",
"geek-uninstaller":"geek-uninstaller",
"lightshot":"lightshot",
"o-o-shutup10":"o-o-shutup10",
"pdfgear":"pdfgear",
"recuva":"recuva",
"revo-uninstaller":"revo-uninstaller",
"winstep-nexus-dock":"winstep-nexus-dock",
"winutil-chris-titus-tech":"winutil","vysor":"vysor","sunshine":"sunshine","droidcam":"droidcam","freefilesync":"freefilesync","java-jdk":"java-jdk","jdownloader":"jdownloader",
"blender":"blender","gimp":"gimp","krita":"krita","obs-studio":"obsstudio",
"docker-desktop":"docker","steam":"steam","brave":"brave","firefox":"firefox",
"audacity":"audacity","7-zip":"7zip","qbittorrent":"qbittorrent",
"tailscale":"tailscale","rustdesk":"rustdesk","localsend":"localsend",
"obsidian":"obsidian","libreoffice":"libreoffice","autohotkey":"autohotkey",
"epic-games-store":"epicgames","ubisoft-connect":"ubisoft","bitwarden":"bitwarden",
"keepassxc":"keepassxc","proton-vpn":"protonvpn","winamp":"winamp","inkscape":"inkscape","kdenlive":"kdenlive","dbeaver-community":"dbeaver","joplin":"joplin","vscodium":"vscodium","syncthing":"syncthing","freecad":"freecad","mixxx":"mixxx","files":"files","rainmeter":"rainmeter","librewolf":"librewolf","sharex":"sharex","davinci-resolve":"davinciresolve","vlc":"vlcmediaplayer","deepl":"deepl","apache-netbeans":"apachenetbeanside","notepad":"notepadplusplus","nvidia-profile-inspector":"nvidia","nilesoft-shell":"nilesoft-shell","translucenttb":"translucenttb","lively-wallpaper":"lively-wallpaper","twinkle-tray":"twinkle-tray","system-informer":"system-informer","scrcpy":"scrcpy","upscayl":"upscayl","losslesscut":"losslesscut","unigetui":"unigetui","rufus":"rufus","ventoy":"ventoy","eartrumpet":"eartrumpet","spicetify":"spicetify","screentogif":"screentogif","flow-launcher":"flow-launcher","powertoys":"powertoys","buzz":"buzz","ditto":"ditto","bulk-crap-uninstaller":"bulk-crap-uninstaller","playnite":"playnite","winscp":"winscp","magpie":"magpie","responsively-app":"responsively-app","handbrake":"handbrake","capframex":"capframex","text-grab":"text-grab","visual-studio-code":"visual-studio-code","fluentflyout":"fluentflyout","fan-control":"fan-control","openrgb":"openrgb","littlebigmouse":"littlebigmouse","crystaldiskinfo":"crystaldiskinfo","kde-connect":"kdeconnect","windhawk":"windhawk","seelen-ui":"seelen-ui","quicklook":"quicklook","curseforge":"curseforge","msi-afterburner":"msi","heroic-games-launcher":"heroic"
};
var iconExtensions={
"irfanview":"png","sumatrapdf":"png",
"mpc-hc":"svg","qview":"svg","vivaldi":"svg",
"crapfixer":"png","heretic":"png","veracrypt":"svg","wintoys":"png",
"neuralagent":"png",
"wiztree":"png",
"everything":"ico",
"autoruns":"ico",
"process-explorer-procexp":"ico",
"rammap":"ico",
"display-driver-uninstaller-ddu":"ico",
"peace":"ico",
"voicemeeter":"png",
"bulk-rename-utility":"ico",
"cpu-z":"ico",
"geek-uninstaller":"ico",
"lightshot":"ico",
"o-o-shutup10":"ico",
"pdfgear":"ico",
"recuva":"ico",
"revo-uninstaller":"ico",
"winstep-nexus-dock":"ico","winutil-chris-titus-tech":"png","nilesoft-shell":"png","translucenttb":"png","lively-wallpaper":"png","twinkle-tray":"png","system-informer":"png","rufus":"png","ventoy":"png","eartrumpet":"png","spicetify":"png","screentogif":"ico","powertoys":"png","ditto":"png","bulk-crap-uninstaller":"ico","playnite":"png","winscp":"ico","magpie":"png","visual-studio-code":"ico","handbrake":"png","capframex":"png","text-grab":"png","fluentflyout":"png","fan-control":"gif","openrgb":"ico","littlebigmouse":"ico","crystaldiskinfo":"ico"};
document.querySelectorAll("[data-app-card]").forEach(function(card){
var link=card.querySelector(".library-card-link");
var top=card.querySelector(".library-card-top");
if(!link||!top)return;
var file=(link.getAttribute("href")||"").split("/").pop().replace(/\.html$/,"");
var icon=icons[file];
if(!icon)return;
var image=document.createElement("img");
image.className="library-app-logo";
image.src="/Libreta/images/apps/"+icon+"."+(iconExtensions[file]||"svg");
image.alt="";
image.setAttribute("aria-hidden","true");
image.loading="lazy";
image.decoding="async";
image.addEventListener("error",function(){image.remove();},{once:true});
top.prepend(image);
});

    /* Logos de aplicación en las tarjetas del catálogo. */
    cards.forEach(function (card) {
        var title = card.querySelector(".library-card-title");
        var link = card.querySelector(".library-card-link");
        if (!title || !link || card.querySelector(".library-card-logo")) return;
        var slug = (link.getAttribute("href") || "").split("/").pop().replace(/\.html?$/i, "");
        var aliases = { "7-zip":"7zip", "apache-netbeans":"apachenetbeanside", "davinci-resolve":"davinciresolve", "dbeaver-community":"dbeaver", "docker-desktop":"docker", "epic-games-store":"epicgames", "heroic-games-launcher":"heroic", "kde-connect":"kdeconnect", "obs-studio":"obsstudio", "homepage-dashboard":"homepage" };
        var asset = aliases[slug] || slug;
        var extensions = ["svg", "png", "ico", "webp", "gif"];
        var image = document.createElement("img");
        image.className = "library-card-logo";
        image.alt = "";
        image.setAttribute("aria-hidden", "true");
        image.loading = "lazy";
        var iconIndex = 0;
        image.onerror = function () {
            iconIndex += 1;
            if (iconIndex >= extensions.length) { image.remove(); return; }
            image.src = "/Libreta/images/apps/" + asset + "." + extensions[iconIndex];
        };
        var heading = card.querySelector(".library-card-top");
        if (heading) heading.insertBefore(image, heading.firstChild);
        else title.parentNode.insertBefore(image, title);
        image.src = "/Libreta/images/apps/" + asset + "." + extensions[iconIndex];
    });
})();