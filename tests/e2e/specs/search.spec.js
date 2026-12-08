const { test, expect } = require("@playwright/test");
const { expectTreeReady } = require("../helpers/tree");
const { trees, flatten } = require("../helpers/navigation-data");

const nodes = flatten(trees.index.sections).map(chain => chain[chain.length - 1]);
const searchableNode = nodes.find(node => typeof node.name === "string" && node.name.length > 0);
const accentedTagNode = nodes.find(node =>
    Array.isArray(node.tags) && node.tags.some(tag => /[áéíóúüñ]/i.test(tag))
);
const removeAccents = value => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const escapeRegExp = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

test.describe("Buscador y etiquetas", () => {
    test.beforeEach(async ({ page }) => {
        await page.goto("wiki.html");
        await expectTreeReady(page);
        const toggle = page.locator("#tree_panel_toggle_btn");
        if (await toggle.getAttribute("aria-expanded") !== "true") {
            await toggle.click();
            await expect(toggle).toHaveAttribute("aria-expanded", "true");
        }
    });

    test("encuentra nodos por nombre sin distinguir mayúsculas", async ({ page }) => {
        expect(searchableNode).toBeDefined();
        await page.locator("#tree_search").fill(searchableNode.name.toLocaleUpperCase("es"));
        await expect(page.locator('#tree_root li[data-path="' + searchableNode.path + '"] > a')).toBeVisible();
    });

    test("normaliza acentos al buscar etiquetas", async ({ page }) => {
        expect(accentedTagNode).toBeDefined();
        const accentedTag = accentedTagNode.tags.find(tag => /[áéíóúüñ]/i.test(tag));
        await page.locator("#tree_search").fill(removeAccents(accentedTag));
        await expect(page.locator('#tree_root li[data-path="' + accentedTagNode.path + '"] > a')).toBeVisible();
    });

    test("busca contenido y abre resultados de Biblioteca, Modding y Diccionario", async ({ page }) => {
        test.setTimeout(40000);
        const search = page.locator("#tree_search");
        const results = page.locator("#content-search-results");

        await search.fill("datablocks");
        const blender = results.locator('[data-path="subpags/software/apps/blender.html"]');
        await expect(blender).toBeVisible({ timeout: 30000 });
        await expect(blender.locator(".content-search-snippet")).toContainText("datablocks");
        await blender.click();
        const documentFrame = page.frameLocator("#page_frame");
        await expect(documentFrame.locator("h1").first()).toHaveText("Blender");

        await search.fill("LTSC");
        const atlas = results.locator('[data-path="subpags/modding/windows/atlasos/index.html"]');
        await expect(atlas).toBeVisible();
        await expect(atlas.locator(".content-search-scope")).toHaveText("Modding");
        await atlas.click();
        await expect(documentFrame.locator("h1").first()).toHaveText("AtlasOS");

        await search.fill("Secure Boot");
        const bios = results.locator('[data-path="subpags/diccionario/bios-uefi/index.html"]');
        await expect(bios).toBeVisible();
        await expect(bios.locator(".content-search-scope")).toHaveText("Diccionario");
        await bios.click();
        await expect(documentFrame.locator("h1").first()).toHaveText("BIOS y UEFI");
    });

    test("limpia la búsqueda y restaura el árbol completo", async ({ page }) => {
        expect(searchableNode).toBeDefined();
        const search = page.locator("#tree_search");
        await search.fill(searchableNode.name);
        await expect(page.locator('#tree_root li[data-path="' + searchableNode.path + '"] > a')).toBeVisible();

        await page.getByRole("button", { name: "Limpiar búsqueda" }).click();
        await expect(search).toHaveValue("");
        await expectTreeReady(page);
        await expect(page.locator('#tree_root > li[data-path="' + trees.index.sections[0].path + '"] > a'))
            .toHaveText(trees.index.sections[0].name);
    });

    test("una etiqueta de una página sincroniza la búsqueda con su nodo de origen", async ({ page }) => {
        expect(accentedTagNode).toBeDefined();
        const tag = accentedTagNode.tags.find(value => /[áéíóúüñ]/i.test(value));
        await page.locator("#tree_search").fill(accentedTagNode.name);
        await page.locator('#tree_root li[data-path="' + accentedTagNode.path + '"] > a').click();

        const content = page.frameLocator("#page_frame");
        await expect(content.locator("h1").first()).toHaveText(accentedTagNode.name);

        const indexToggle = page.locator("#tree_panel_toggle_btn");
        if (await indexToggle.isVisible() && await indexToggle.getAttribute("aria-expanded") === "true") {
            await indexToggle.click();
            await expect(indexToggle).toHaveAttribute("aria-expanded", "false");
        }

        const tagLocator = content.locator(".node-tags .tag").filter({
            hasText: new RegExp("^" + escapeRegExp(tag) + "$", "i")
        });
        await expect(tagLocator).toBeVisible();
        await tagLocator.click();

        await expect(page.locator("#tree_search")).toHaveValue(tag);
        await expect(page.locator('#tree_root li[data-path="' + accentedTagNode.path + '"] > a')).toBeVisible();
    });
});
