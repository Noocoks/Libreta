const { test, expect } = require("@playwright/test");
const { expectTreeReady } = require("../helpers/tree");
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

function indexedPath(path) {
    for (const [key, dataset] of Object.entries(trees)) {
        const chain = flatten(dataset.sections).find(items => items.at(-1).path === path);
        if (chain) {
            const indexes = [];
            let siblings = dataset.sections;
            for (const item of chain) {
                const index = siblings.findIndex(candidate => candidate.path === item.path);
                indexes.push({ index });
                siblings = item.children || [];
            }
            return { key, chain, indexes };
        }
    }
    return null;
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

    test("el panel inicial expone los destinos principales definidos por los árboles", async ({ page }) => {
        await page.goto("wiki.html");
        await expectTreeReady(page);
        const content = page.frameLocator("#page_frame");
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
        await page.getByRole("button").filter({ has: page.locator('[data-path="' + destination.path + '"]') }).click().catch(async () => {
            await page.locator('[data-path="' + destination.path + '"]').click();
        });
        await expect(page).toHaveURL(url => url.pathname.endsWith("/" + destination.path));
        await expect(page.locator("h1").first()).toHaveText(destination.name);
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
    test("el árbol navega a una página y genera sus migas de pan", async ({ page }) => {
        await page.goto("wiki.html");
        await openIndex(page);
        await openIndex(page);

        // La primera sección del JSON es Pentesting; el enlace lleva un emoji decorativo.
        const cyberSecurity = page.locator('#tree_root > li[data-cat="ciberseguridad"]');
        await expect(cyberSecurity.locator(":scope > a")).toContainText("Pentesting");
        await cyberSecurity.locator(":scope > button").click();

        await page.getByRole("link", {
            name: /Ataques de fuerza bruta/
        }).click();

        const bruteForce = page.getByRole("link", {
            name: /Ataques de fuerza bruta/
        }).locator("xpath=..");

        await bruteForce.locator(":scope > button").click();
        await page.getByRole("link", { name: /Hydra/ }).click();

        const content = page.frameLocator("#page_frame");
        await expect(content.locator("h1").first()).toHaveText("Hydra");
        await expect(content.locator("#auto-breadcrumb")).toContainText("Pentesting");
        await expect(content.locator("#auto-breadcrumb")).toContainText("Hydra");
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
 const cyberSecurity=page.locator('#tree_root > li[data-cat="ciberseguridad"]');
 await cyberSecurity.locator(":scope > button").click();
 await page.getByRole("link",{name:/Ataques de fuerza bruta/}).click();
 const content=page.frameLocator("#page_frame");
 await expect(content.locator("h1").first()).toHaveText("Ataques de fuerza bruta");
 await expect(content.locator("#auto-breadcrumb")).toContainText("Pentesting");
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
    test("rechaza índices de navegación inválidos y mensajes desconocidos", async ({ page }) => {
        await page.goto("wiki.html");
        await openIndex(page);
        await openIndex(page);
        const firstSection = page.locator('#tree_root > li[data-cat="ciberseguridad"]');
        await expect(firstSection).toBeVisible();
        await firstSection.locator(":scope > a").click();
        await closeIndex(page);
        const iframe = page.locator("#page_frame");
        const content = page.frameLocator("#page_frame");
        await expect(content.locator("h1").first()).toBeVisible();

        const before = await iframe.getAttribute("src");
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
            invalidMessages.forEach((message) => window.parent.postMessage(message, "*"));
        });
        await page.waitForTimeout(150);
        await expect(iframe).toHaveAttribute("src", before);
    });

    test("ignora mensajes falsificados desde la ventana principal", async ({ page }) => {
        await page.goto("wiki.html");
        await openIndex(page);
        await openIndex(page);
        const firstSection = page.locator('#tree_root > li[data-cat="ciberseguridad"]');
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
        await page.waitForTimeout(100);
        await expect(iframe).toHaveAttribute("src", before);
    });
});

test.describe("Enlaces del contenido", () => {
    test("redirige enlaces internos permitidos a través del router", async ({ page }) => {
        await page.goto("wiki.html");
        await openIndex(page);
        const firstSection = page.locator('#tree_root > li[data-cat="ciberseguridad"]');
        await expect(firstSection).toBeVisible();
        await firstSection.locator(":scope > a").click();
        await closeIndex(page);

        const content = page.frameLocator("#page_frame");
        await expect(content.locator("h1").first()).toBeVisible();
        await closeIndex(page);
        await content.getByRole("link", { name: /Explorar OSINT/ }).click();

        await expect(content.locator("h1").first()).toHaveText("OSINT (Open Source Intelligence)");
        await expect(page).toHaveURL(/#subpags\/ciberseguridad\/osint\/index\.html$/);
    });

    test("abre enlaces HTTP(S) externos en una pestaña nueva y conserva la wiki", async ({ page, context }) => {
        await page.goto("wiki.html");
        await openIndex(page);
        const firstSection = page.locator('#tree_root > li[data-cat="ciberseguridad"]');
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

    test("no altera la navegación de enlaces internos ni los enlaces de anclaje", async ({ page }) => {
        await page.goto("wiki.html");
        await openIndex(page);
        const firstSection = page.locator('#tree_root > li[data-cat="ciberseguridad"]');
        await firstSection.locator(":scope > a").click();
        await closeIndex(page);

        const content = page.frameLocator("#page_frame");
        await expect(content.locator("h1").first()).toBeVisible();
        const internalLink = content.locator('a[href*="osint/index.html"]').first();
        await expect(internalLink).not.toHaveAttribute("target", "_blank");
        const anchor = content.locator('a[href^="#"]').first();
        if (await anchor.count()) {
            await expect(anchor).not.toHaveAttribute("target", "_blank");
        }
    });
});
