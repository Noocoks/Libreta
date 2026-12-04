const { test, expect } = require("../helpers/webkit-test");
const { expectTreeReady, expectAllTreesMatchData } = require("../helpers/tree");
const { trees, glossary, applicationAudit, flatten, breadcrumbNodes } = require("../helpers/navigation-data");

async function openIndex(page) {
    const toggle = page.locator("#tree_panel_toggle_btn");
    await expect(toggle).toBeVisible();
    if (await toggle.getAttribute("aria-expanded") !== "true") {
        await toggle.click();
        await expect(toggle).toHaveAttribute("aria-expanded", "true");
    }
}

async function closeIndex(page) {
    const toggle = page.locator("#tree_panel_toggle_btn");
    if (await toggle.getAttribute("aria-expanded") === "true") {
        await toggle.click();
        await expect(toggle).toHaveAttribute("aria-expanded", "false");
    }
}

async function openDataPath(page, rootSelector, nodes) {
    let parent = page.locator(rootSelector);
    for (let index = 0; index < nodes.length; index += 1) {
        const node = parent.locator(":scope > li").nth(nodes[index].index);
        if (index === nodes.length - 1) {
            await node.locator(":scope > a").click();
            return;
        }
        const toggle = node.locator(":scope > button[aria-expanded]");
        if (await toggle.count()) {
            if (await toggle.getAttribute("aria-expanded") !== "true") await toggle.click();
        }
        parent = node.locator(":scope > ul.subtree");
    }
}


async function expectBreadcrumbPath(container, path) {
    const expected = breadcrumbNodes(path);
    expect(expected, "La ruta debe existir en la jerarquía de navegación").not.toBeNull();
    const crumb = container.locator("#auto-breadcrumb");
    await expect(crumb).toHaveCount(1);
    const actual = await crumb.locator("a, .current").allTextContents();
    expect(actual.map(value => value.trim())).toEqual(expected.map(node => node.name));
}

test.describe("Navegación principal", () => {
    test("la portada permite acceder a la wiki y cargar el árbol", async ({ page }) => {
        await page.goto("index.html");

        await expect(page).toHaveTitle(/Libreta/);
        await page.getByRole("link", { name: /Explorar Libreta/ }).click();

        await expect(page).toHaveURL(/\/Libreta\/wiki\.html$/);
        await expectTreeReady(page);
        await expect(page.locator("#page_frame")).toBeVisible();
    });

    test("los tres árboles representan íntegramente sus fuentes de datos", async ({ page }) => {
        await page.goto("wiki.html");
        await expectAllTreesMatchData(page);
    });

    test("el panel inicial expone los destinos principales definidos por los árboles", async ({ page }) => {
        await page.goto("wiki.html");
        await expectTreeReady(page);
        const content = page.frameLocator("#page_frame");
        await expect(content.locator("#home-panel-grid")).toHaveAttribute("data-ready", "true");
        const expectedPaths = [
            ...trees.index.sections,
            ...trees.library.sections,
            ...trees.modding.sections,
            { path: "subpags/diccionario/index.html" }
        ].map(node => node.path).sort();
        const actualPaths = await content.locator(".home-panel-card[data-path]").evaluateAll(nodes =>
            nodes.map(node => node.getAttribute("data-path")).sort()
        );
        expect(actualPaths).toEqual(expectedPaths);
        await expect(content.locator("#home-panel-grid .home-panel-card")).toHaveCount(expectedPaths.length);
        await expect(content.locator("#auto-breadcrumb")).toHaveCount(0);

        const library = trees.library.sections[0];
        await content.locator('.home-panel-card[data-path="' + library.path + '"]').click();
        await expect(page).toHaveURL(url => url.hash === "#" + library.path);
        await expect(content.locator("h1").first()).toHaveText(library.name);
        await expectBreadcrumbPath(content, library.path);

        await content.locator("#auto-breadcrumb a").first().click();
        await expect(content.locator("#home-title")).toBeVisible();
        await expect(content.locator("#home-recent-list")).toContainText(library.name);
    });
    test("el panel inicial funciona también fuera del iframe", async ({ page }) => {
        await page.goto("subpags/inicio.html");
        const destination = trees.index.sections[0];
        await page.locator('[data-path="' + destination.path + '"]').click();
        await expect(page).toHaveURL(url => url.pathname.endsWith("/" + destination.path));
        await expect(page.locator("h1").first()).toHaveText(destination.name);
    });
    test("cada faceta carga su portada y la raíz recupera el índice global", async ({ page }) => {
        await page.goto("wiki.html");
        await expectTreeReady(page);
        const content = page.frameLocator("#page_frame");
        await expect(content.locator("#home-panel-grid")).toHaveAttribute("data-ready", "true");

        const destinations = [
            ["library", "subpags/software/index.html"],
            ["modding", "subpags/modding/index.html"]
        ];

        for (const [facet, path] of destinations) {
            await page.locator("#facet-trigger").click();
            await page.locator('[data-facet="' + facet + '"]').click();
            await expect(page).toHaveURL(url => url.hash === "#" + path);
        }

        await content.locator("#auto-breadcrumb a").first().click();
        await expect(page).toHaveURL(url => url.hash === "#" + trees.index.startPage);

        for (const [facet, path] of [
            ["dictionary", "subpags/diccionario/index.html"],
            ["index", trees.index.startPage]
        ]) {
            await page.locator("#facet-trigger").click();
            await page.locator('[data-facet="' + facet + '"]').click();
            await expect(page).toHaveURL(url => url.hash === "#" + path);
        }
        await expect(content.locator("#home-panel-grid")).toHaveAttribute("data-ready", "true");
        const expectedPaths = [
            ...trees.index.sections,
            ...trees.library.sections,
            ...trees.modding.sections,
            { path: "subpags/diccionario/index.html" }
        ].map(node => node.path).sort();
        const actualPaths = await content.locator(".home-panel-card[data-path]").evaluateAll(nodes =>
            nodes.map(node => node.getAttribute("data-path")).sort()
        );
        expect(actualPaths).toEqual(expectedPaths);
    });

    test("una ficha de aplicación usa los datos del inventario y muestra una única ruta", async ({ page }) => {
        const application = applicationAudit.applications.find(record => record.id === "blender");
        expect(application, "Debe existir la ficha representativa del catálogo").toBeDefined();
        await page.goto("wiki.html#" + application.path);
        await expectTreeReady(page);
        const content = page.frameLocator("#page_frame");
        await expect(content.locator(".application-detail-hero h1")).toHaveText(application.name);
        await expect(content.locator("main.application-detail > #auto-breadcrumb")).toHaveCount(1);
        await expect(content.locator(".application-breadcrumb")).toHaveCount(0);
        await expect(content.locator(".application-detail-hero h1 .application-detail-logo")).toBeVisible();
        await expectBreadcrumbPath(content, application.path);
        await expect(content.locator("#auto-breadcrumb")).not.toContainText("Catálogo de aplicaciones");
    });
    test("una ficha abierta directamente conserva la jerarquía y permite volver al panel", async ({ page }) => {
        const application = applicationAudit.applications.find(record => record.id === "blender");
        expect(application).toBeDefined();
        await page.goto(application.path);
        await expectBreadcrumbPath(page, application.path);
        await expect(page.locator(".application-breadcrumb")).toHaveCount(0);
        await page.locator("#auto-breadcrumb a").first().click();
        await expect(page).toHaveURL(url => url.pathname.endsWith("/" + trees.index.startPage));
        await expect(page.locator("#home-title")).toBeVisible();
    });
    test("los artículos del diccionario usan la jerarquía central", async ({ page }) => {
        const concept = glossary.concepts.find(item => item.level >= 2 && typeof item.path === "string");
        expect(concept, "El glosario debe exponer artículos navegables").toBeDefined();
        await page.goto("wiki.html#" + concept.path);
        await expectTreeReady(page);
        const content = page.frameLocator("#page_frame");
        await expect(content.locator("h1").first()).toHaveText(concept.term);
        await expectBreadcrumbPath(content, concept.path);
    });
    test("los iconos de las facetas y de todas las plataformas tienen recursos válidos", async ({ page }) => {
        await page.goto("wiki.html");
        await expectTreeReady(page);
        const libraryRoot = trees.library.sections[0];
        const moddingRoot = trees.modding.sections[0];
        for (const [selector, node] of [
            ["#library_tree_root", libraryRoot],
            ["#modding_tree_root", moddingRoot]
        ]) {
            const item = page.locator(selector + ' > li[data-cat="' + node.cat + '"]');
            const content = await item.locator(":scope > a").evaluate(anchor =>
                getComputedStyle(anchor, "::before").content
            );
            expect(content).not.toBe("none");
            expect(content).not.toBe('""');
        }

        for (const platform of moddingRoot.children || []) {
            const item = page.locator('#modding_tree_root li[data-cat="' + platform.cat + '"]');
            const background = await item.locator(":scope > a").evaluate(anchor =>
                getComputedStyle(anchor, "::before").backgroundImage
            );
            const match = background.match(/url\(["']?(.*?)["']?\)/);
            expect(match, "Cada plataforma debe tener un icono gráfico").not.toBeNull();
            const response = await page.request.get(new URL(match[1], page.url()).href);
            expect(response.ok(), "El recurso de icono debe responder correctamente").toBe(true);
        }
    });
    test("una ruta profunda se navega desde el árbol y conserva sus ancestros", async ({ page }) => {
        await page.goto("wiki.html");
        await expectTreeReady(page);
        await openIndex(page);

        const selected = flatten(trees.index.sections).find(chain => chain.length >= 3);
        expect(selected, "Debe existir al menos una ruta con varios niveles").toBeDefined();
        const indexes = [];
        let siblings = trees.index.sections;
        for (const item of selected) {
            indexes.push({ index: siblings.findIndex(candidate => candidate.path === item.path) });
            siblings = item.children || [];
        }
        await openDataPath(page, "#tree_root", indexes);

        const content = page.frameLocator("#page_frame");
        await expect(content.locator("h1").first()).toHaveText(selected.at(-1).name);
        await expectBreadcrumbPath(content, selected.at(-1).path);
    });
});


test("iframe sandbox isolates documentation without allow-same-origin", async ({ page }) => {
 await page.goto("wiki.html");
        await openIndex(page); await openIndex(page); const frame=page.locator("#page_frame");
 const sandboxPermissions = await frame.getAttribute("sandbox");
 await expect(sandboxPermissions.split(/\s+/).sort()).toEqual([
  "allow-popups",
  "allow-popups-to-escape-sandbox",
  "allow-scripts"
 ]);
 expect(sandboxPermissions).not.toContain("allow-same-origin");
 await expect(frame).toHaveAttribute("referrerpolicy","same-origin");
 const firstSection = page.locator("#tree_root > li").first();
 await firstSection.locator(":scope > a").click();
 const content=page.frameLocator("#page_frame");
 await expect(content.locator("h1").first()).toHaveText(trees.index.sections[0].name);
 await expectBreadcrumbPath(content, trees.index.sections[0].path);
 const isolation=await content.locator("body").evaluate(() => {
  let parentAccess;
  try { void window.parent.document; parentAccess="accessible"; }
  catch (error) { parentAccess=error.name; }
  return parentAccess;
 });
 // Firefox may report the URL origin here; the security boundary is proved by denied DOM access.
 expect(isolation).toBe("SecurityError");
});

test.describe("Validación de mensajes del iframe", () => {
    test("rechaza mensajes inválidos y falsificados del iframe", async ({ page }) => {
        test.setTimeout(60_000);
        await page.goto("wiki.html");
        await openIndex(page);
        const firstSection = page.locator("#tree_root > li").first();
        await firstSection.locator(":scope > a").click();
        await closeIndex(page);
        const iframe = page.locator("#page_frame");
        const content = page.frameLocator("#page_frame");
        await expect(content.locator("h1").first()).toBeVisible();
        await test.step("rechaza índices de navegación inválidos y mensajes desconocidos", async () => {
            const firstSection = page.locator("#tree_root > li").first();
                    await expect(firstSection).toBeVisible();
                    await firstSection.locator(":scope > a").click();
                    await closeIndex(page);
                    const iframe = page.locator("#page_frame");
                    const content = page.frameLocator("#page_frame");
                    await expect(content.locator("h1").first()).toBeVisible();
            
                    const before = await iframe.getAttribute("src");
                    const drained = page.evaluate(() => new Promise(resolve => {
                        const frameWindow = document.getElementById("page_frame").contentWindow;
                        const listener = event => {
                            if (event.source === frameWindow && event.data &&
                                event.data.type === "__test:message-queue-drained") {
                                window.removeEventListener("message", listener);
                                resolve(true);
                            }
                        };
                        window.addEventListener("message", listener);
                    }));
                    const frame = page.frameLocator("#page_frame");
                    await frame.locator("body").evaluate(() => {
                        const invalidMessages = [
                            { type: "navigate", pathIndex: -1 },
                            { type: "navigate", pathIndex: 999999 },
                            { type: "navigate", pathIndex: 1.5 },
                            { type: "navigate", pathIndex: "0" },
                            { type: "navigate", pathIndex: null },
                            { type: "navigate", path: "https://attacker.invalid/" },
                            { type: "navigate-path", path: "https://attacker.invalid/" },
                            { type: "navigate-path", path: "../wiki.html" },
                            { type: "navigate-path", path: "subpags/not-registered/index.html" },
                            { type: "unknown-command", pathIndex: 0 }
                        ];
                        invalidMessages.forEach(message => window.parent.postMessage(message, "*"));
                        window.parent.postMessage({ type: "__test:message-queue-drained" }, "*");
                    });
                    await drained;
                    await expect(iframe).toHaveAttribute("src", before);
        });
        await test.step("ignora mensajes falsificados desde la ventana principal", async () => {
            const firstSection = page.locator("#tree_root > li").first();
                    await expect(firstSection).toBeVisible();
                    await firstSection.locator(":scope > a").click();
                    const iframe = page.locator("#page_frame");
                    const content = page.frameLocator("#page_frame");
                    await expect(content.locator("h1").first()).toBeVisible();
                    const before = await iframe.getAttribute("src");
            
                    await page.evaluate(() => {
                        window.dispatchEvent(new MessageEvent("message", {
                            data: { type: "navigate", pathIndex: 0 },
                            origin: "null"
                        }));
                    });
                    await expect(iframe).toHaveAttribute("src", before);
        });
    });
    test("mantiene el enrutado interno, los enlaces externos y los anclajes", async ({ page, context }) => {
        test.setTimeout(60_000);
        await page.goto("wiki.html");
        await openIndex(page);
        const firstSection = page.locator('#tree_root > li[data-cat="ciberseguridad"]');
        await expect(firstSection).toBeVisible();
        await firstSection.locator(":scope > a").click();
        await closeIndex(page);
        const iframe = page.locator("#page_frame");
        const content = page.frameLocator("#page_frame");
        await expect(content.locator("h1").first()).toBeVisible();
        await test.step("redirige enlaces internos permitidos a través del router", async () => {
            await content.getByRole("link", { name: /Explorar OSINT/ }).click();
            
                    await expect(content.locator("h1").first()).toHaveText("OSINT (Open Source Intelligence)");
                    await expect(page).toHaveURL(/#subpags\/ciberseguridad\/osint\/index\.html$/);
        });
        await test.step("abre enlaces HTTP(S) externos en una pestaña nueva y conserva la wiki", async () => {
            await page.evaluate(path => window.navigate(path, true), "subpags/ciberseguridad/index.html");
            await expect(content.locator("h1").first()).toBeVisible();
            await expect(firstSection).toBeVisible();
                    await firstSection.locator(":scope > a").click();
                    await closeIndex(page);
            
                    const iframe = page.locator("#page_frame");
                    const content = page.frameLocator("#page_frame");
                    await expect(content.locator("h1").first()).toBeVisible();
                    const originalSrc = await iframe.getAttribute("src");
                    const originalUrl = page.url();
            
                    await context.route("https://example.org/**", (route) => route.fulfill({
                        status: 200,
                        contentType: "text/html",
                        body: "<h1>External destination</h1>"
                    }));
            
                    await content.locator("body").evaluate((body) => {
                        const link = document.createElement("a");
                        link.id = "external-link-security-test";
                        link.href = "https://example.org/";
                        link.target = "_self";
                        link.textContent = "External security test";
                        body.appendChild(link);
                    });
            
                    const popupPromise = context.waitForEvent("page");
                    await content.locator("#external-link-security-test").click();
                    const popup = await popupPromise;
                    await expect(popup).toHaveURL("https://example.org/");
                    await expect(popup.locator("h1")).toHaveText("External destination");
            
                    await expect(iframe).toHaveAttribute("src", originalSrc);
                    await expect(page).toHaveURL(originalUrl);
                    await expect(content.locator("#external-link-security-test")).toHaveAttribute("target", "_blank");
                    await expect(content.locator("#external-link-security-test")).toHaveAttribute("rel", /noopener/);
                    await expect(content.locator("#external-link-security-test")).toHaveAttribute("rel", /noreferrer/);
        });
        await test.step("no altera la navegación de enlaces internos ni los enlaces de anclaje", async () => {
            const internalLink = content.locator('a[href*="osint/index.html"]').first();
                    await expect(internalLink).not.toHaveAttribute("target", "_blank");
                    const anchor = content.locator('a[href^="#"]').first();
                    if (await anchor.count()) {
                        await expect(anchor).not.toHaveAttribute("target", "_blank");
                    }
        });
    });
});
