const { test, expect } = require("@playwright/test");
const { expectTreeReady } = require("../helpers/tree");
const { trees, flatten, cleanRoute } = require("../helpers/navigation-data");

const [firstSection, secondSection] = trees.index.sections;
if (!firstSection || !secondSection) throw new Error("El árbol principal necesita al menos dos secciones.");

async function openWiki(page) {
    await page.goto("wiki.html");
    await expectTreeReady(page);
    const drawer = page.locator("#tree_panel_toggle_btn");
    if (await drawer.getAttribute("aria-expanded") === "false") {
        await drawer.click();
        await expect(drawer).toHaveAttribute("aria-expanded", "true");
    }
}

async function openRecentPanel(page) {
    const drawer = page.locator("#tree_panel_toggle_btn");
    if (await drawer.getAttribute("aria-expanded") === "false") {
        await drawer.click();
        await expect(drawer).toHaveAttribute("aria-expanded", "true");
    }
    const panel = page.locator("#recent-pages");
    if (!(await panel.evaluate(element => element.open))) await panel.locator("summary").click();
}

async function navigateRootSection(page, node) {
    const item = page.locator('#tree_root > li[data-path="' + node.path + '"]');
    await item.locator(":scope > a").click();
    await expect(page.frameLocator("#page_frame").locator("h1").first()).toHaveText(node.name);
}

test.describe("Historial y navegación inteligente", () => {
    test("registra páginas visitadas y permite volver a ellas", async ({ page }) => {
        await openWiki(page);
        await openRecentPanel(page);
        await expect(page.locator("#recent-pages-empty")).toBeVisible();
        await expect(page.locator("#recent-pages-clear")).toBeDisabled();

        await navigateRootSection(page, firstSection);
        await navigateRootSection(page, secondSection);
        await openRecentPanel(page);

        const entries = page.locator("#recent-pages-list .recent-page-link");
        await expect(entries).toHaveCount(2);
        await expect(entries.nth(0)).toHaveText(secondSection.name);
        await expect(entries.nth(1)).toHaveText(firstSection.name);

        await entries.nth(1).click();
        await expect(page.frameLocator("#page_frame").locator("h1").first()).toHaveText(firstSection.name);
    });

    test("persiste el historial al recargar y permite limpiarlo", async ({ page }) => {
        await openWiki(page);
        await navigateRootSection(page, firstSection);
        await navigateRootSection(page, secondSection);
        await page.reload();
        await expectTreeReady(page);
        await expect(page.frameLocator("#page_frame").locator("h1").first()).toHaveText(secondSection.name);
        await openRecentPanel(page);

        const entries = page.locator("#recent-pages-list .recent-page-link");
        await expect(entries).toHaveCount(2);
        await page.locator("#recent-pages-clear").click();
        await expect(entries).toHaveCount(0);
        await expect(page.locator("#recent-pages-empty")).toBeVisible();
        await expect(page.locator("#recent-pages-clear")).toBeDisabled();
        expect(await page.evaluate(() => localStorage.getItem("libreta.recent-pages.v1"))).toBeNull();
    });

    test("atrás y adelante sincronizan el iframe con la ruta del navegador", async ({ page }) => {
        await openWiki(page);
        await navigateRootSection(page, firstSection);
        await expect(page).toHaveURL(url => url.hash === "#" + cleanRoute(firstSection.path));
        const firstPath = await page.evaluate(() => window.history.state && window.history.state.libretaPath);
        expect(firstPath).toBe(firstSection.path);

        await navigateRootSection(page, secondSection);
        await expect(page).toHaveURL(url => url.hash === "#" + cleanRoute(secondSection.path));
        const secondPath = await page.evaluate(() => window.history.state && window.history.state.libretaPath);
        expect(secondPath).toBe(secondSection.path);
        expect(secondPath).not.toBe(firstPath);

        await page.evaluate(() => window.history.back());
        await expect(page).toHaveURL(url => url.hash === "#" + cleanRoute(firstSection.path));
        await expect(page.frameLocator("#page_frame").locator("h1").first()).toHaveText(firstSection.name);

        await page.evaluate(() => window.history.forward());
        await expect(page).toHaveURL(url => url.hash === "#" + cleanRoute(secondSection.path));
        await expect(page.frameLocator("#page_frame").locator("h1").first()).toHaveText(secondSection.name);
    });

    test("valida las rutas guardadas y reconstruye los títulos desde el árbol autorizado", async ({ page }) => {
        await page.addInitScript(({ path }) => {
            localStorage.setItem("libreta.recent-pages.v1", JSON.stringify({
                version: 1,
                items: [
                    { path, title: "Título falsificado" },
                    { path: "https://attacker.invalid/", title: "Externo" },
                    { path, title: "Duplicado" }
                ]
            }));
        }, { path: secondSection.path });
        await openWiki(page);
        await openRecentPanel(page);

        const entries = page.locator("#recent-pages-list .recent-page-link");
        await expect(entries).toHaveCount(1);
        await expect(entries.first()).toHaveText(secondSection.name);
        await expect(entries.first()).toHaveAttribute("title", secondSection.path);
    });

    test("tolera almacenamiento local con JSON corrupto", async ({ page }) => {
        await page.addInitScript(() => {
            localStorage.setItem("libreta.recent-pages.v1", "{json roto");
        });
        await openWiki(page);
        await openRecentPanel(page);
        await expect(page.locator("#recent-pages-empty")).toBeVisible();
        await expect(page.locator("#recent-pages-list li")).toHaveCount(0);
    });

    test("limita el historial a ocho páginas y no duplica visitas repetidas", async ({ page }) => {
        await openWiki(page);
        const nodes = flatten(trees.index.sections).map(chain => chain[chain.length - 1]);
        const uniqueNodes = [...new Map(nodes.filter(node => node.path).map(node => [node.path, node])).values()];
        expect(uniqueNodes.length).toBeGreaterThan(8);
        const visited = uniqueNodes.slice(0, 9);
        await page.evaluate(items => {
            items.forEach(item => window.navigate(item.path, true));
            window.navigate(items[items.length - 1].path, true);
        }, visited);
        await openRecentPanel(page);

        const entries = page.locator("#recent-pages-list .recent-page-link");
        await expect(entries).toHaveCount(8);
        await expect(entries.first()).toHaveText(visited[8].name);
        await expect(entries.first()).toHaveAttribute("title", visited[8].path);
        await expect(page.locator('#recent-pages-list .recent-page-link[title="' + visited[0].path + '"]'))
            .toHaveCount(0);
    });

    test("rechaza destinos manipulados antes de tocar el iframe", async ({ page }) => {
        await openWiki(page);
        const initialFrameSrc = await page.locator("#page_frame").getAttribute("src");
        expect(new URL(initialFrameSrc, page.url()).pathname.endsWith("/" + trees.index.startPage)).toBe(true);

        const rejected = await page.evaluate(() => {
            const payloads = [
                "https://attacker.invalid/",
                "//attacker.invalid/path",
                "javascript:alert(1)",
                "../outside.html",
                "%2e%2e/outside.html",
                "subpags%2fandroid/index.html",
                "subpags/android/index.html?next=https://attacker.invalid",
                "subpags/android/index.html#redirect"
            ];
            return payloads.map(path => ({ path, accepted: window.navigate(path, false) }));
        });

        expect(rejected.every(result => result.accepted === false)).toBe(true);
        expect(await page.locator("#page_frame").getAttribute("src")).toBe(initialFrameSrc);
        const canonical = await page.evaluate(path => window.getAllowedPath(path), secondSection.path);
        expect(canonical).toBe(secondSection.path);
        const cleanPath = cleanRoute(secondSection.path);
        const cleanCanonical = await page.evaluate(path => window.getAllowedPath(path), cleanPath);
        expect(cleanCanonical).toBe(secondSection.path);
    });

    test("un fragmento externo manipulado no carga contenido en el iframe", async ({ page }) => {
        await page.goto("wiki.html#https%3A%2F%2Fattacker.invalid%2Fpayload");
        await expectTreeReady(page);
        const iframe = page.locator("#page_frame");
        const initialFrameSrc = await iframe.getAttribute("src");
        expect(new URL(initialFrameSrc, page.url()).pathname.endsWith("/" + trees.index.startPage)).toBe(true);
        await expect(iframe).toHaveAttribute("src", initialFrameSrc);
        await expect(page).toHaveURL(url => url.pathname.endsWith("/wiki.html"));
    });

    test("mantiene la navegación funcional si localStorage está bloqueado", async ({ page }) => {
        await page.addInitScript(() => {
            ["getItem", "setItem", "removeItem"].forEach(method => {
                Object.defineProperty(Storage.prototype, method, {
                    configurable: true,
                    value() { throw new DOMException("Almacenamiento bloqueado", "SecurityError"); }
                });
            });
        });
        await openWiki(page);
        await navigateRootSection(page, firstSection);
        await openRecentPanel(page);
        await expect(page.locator("#recent-pages-list .recent-page-link")).toHaveCount(1);
        await expect(page.locator("#recent-pages-list .recent-page-link").first()).toHaveText(firstSection.name);
    });
});
