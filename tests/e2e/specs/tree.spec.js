const { test, expect } = require("@playwright/test");
const { expectTreeReady } = require("../helpers/tree");
const { trees, flatten, cleanRoute } = require("../helpers/navigation-data");

async function selectFacet(page, id) {
    await page.locator("#facet-trigger").click();
    const menu = page.locator("#facet-menu");
    await expect(menu).toBeVisible();
    await menu.locator('[data-facet="' + id + '"]').click();
    await expect(menu).toBeHidden();
    await expect(menu.locator('[data-facet="' + id + '"]')).toHaveAttribute("aria-pressed", "true");
}

test.describe("Controles del árbol", () => {
    test.beforeEach(async ({ page }) => {
        await page.goto("wiki.html");
        await expectTreeReady(page);
    });

    test("abrir y cerrar todas las ramas actualiza su estado accesible", async ({ page }) => {
        const indexToggle = page.locator("#tree_panel_toggle_btn");
        if (await indexToggle.getAttribute("aria-expanded") !== "true") await indexToggle.click();
        await page.getByRole("button", { name: "Abrir", exact: true }).click();

        const branches = page.locator("#tree_root button[aria-expanded]");
        expect(await branches.count()).toBeGreaterThan(0);
        await expect(branches.first()).toHaveAttribute("aria-expanded", "true");

        await page.getByRole("button", { name: "Cerrar", exact: true }).click();
        await expect(branches.first()).toHaveAttribute("aria-expanded", "false");
    });

    test("el panel lateral se puede ocultar y volver a mostrar", async ({ page }) => {
        const toggle = page.locator("#tree_panel_toggle_btn");
        await expect(toggle).toBeVisible();
        const mobileLayout = await page.evaluate(() => window.matchMedia("(max-width: 900px)").matches);
        const initialExpanded = mobileLayout ? "false" : "true";
        await expect(toggle).toHaveAttribute("aria-expanded", initialExpanded);

        await toggle.click();
        await expect(toggle).toHaveAttribute("aria-expanded", mobileLayout ? "true" : "false");
        await toggle.click();
        await expect(toggle).toHaveAttribute("aria-expanded", initialExpanded);
    });

    test("Biblioteca muestra su árbol y abre el catálogo declarado", async ({ page }) => {
        const libraryRootData = trees.library.sections[0];
        const catalogNode = flatten([libraryRootData]).map(chain => chain[chain.length - 1])
            .find(node => node.cat === "apps");
        expect(catalogNode).toBeDefined();

        await selectFacet(page, "library");
        const panelToggle = page.locator("#tree_panel_toggle_btn");
        if (await panelToggle.getAttribute("aria-expanded") !== "true") await panelToggle.click();

        const libraryRoot = page.locator("#library_tree_root");
        await expect(libraryRoot).toBeVisible();
        const rootNode = libraryRoot.locator(':scope > li[data-path="' + libraryRootData.path + '"]');
        await expect(rootNode).toHaveCount(1);
        await expect(rootNode.locator(":scope > a")).toHaveText(libraryRootData.name);

        const rootToggle = rootNode.locator(":scope > button[aria-expanded]");
        if (await rootToggle.getAttribute("aria-expanded") !== "true") await rootToggle.click();
        const catalogLink = rootNode.locator(':scope > ul.subtree > li[data-path="' + catalogNode.path + '"] > a');
        await expect(catalogLink).toHaveText(catalogNode.name);
        await catalogLink.click();

        await expect(page).toHaveURL(url => url.hash === "#" + cleanRoute(catalogNode.path));
        const content = page.frameLocator("#page_frame");
        await expect(content.locator(".library-category")).toHaveCount(
            trees.library.sections[0].children.find(node => node.cat === "apps").children.length
        );
    });

    test("Modding conserva las plataformas y ramas declaradas en su árbol", async ({ page, browserName }) => {
        const moddingData = trees.modding.sections[0];
        await selectFacet(page, "modding");
        const panelToggle = page.locator("#tree_panel_toggle_btn");
        if (await panelToggle.getAttribute("aria-expanded") !== "true") await panelToggle.click();

        const root = page.locator("#modding_tree_root");
        await expect(root).toBeVisible();
        const moddingNode = root.locator(':scope > li[data-path="' + moddingData.path + '"]');
        await expect(moddingNode).toHaveCount(1);
        await expect(moddingNode.locator(":scope > a")).toHaveText(moddingData.name);

        const rootToggle = moddingNode.locator(":scope > button[aria-expanded]");
        if (await rootToggle.getAttribute("aria-expanded") !== "true") await rootToggle.click();
        const platforms = moddingData.children || [];
        const renderedPlatforms = moddingNode.locator(":scope > ul.subtree > li");
        await expect(renderedPlatforms).toHaveCount(platforms.length);

        for (let index = 0; index < platforms.length; index += 1) {
            const platform = platforms[index];
            const rendered = renderedPlatforms.nth(index);
            await expect(rendered).toHaveAttribute("data-path", platform.path);
            await expect(rendered.locator(":scope > a")).toHaveText(platform.name);

            const children = platform.children || [];
            if (children.length) {
                const toggle = rendered.locator(":scope > button[aria-expanded]");
                await toggle.click();
                const descendants = rendered.locator(":scope > ul.subtree > li");
                await expect(descendants).toHaveCount(children.length);
                if (browserName === "webkit") {
                    // Tras confirmar la expansión y el número de ramas, leer sus datos juntos.
                    const actualChildren = await descendants.evaluateAll(items =>
                        items.map(item => ({
                            path: item.getAttribute("data-path"),
                            name: item.querySelector(":scope > a")?.textContent?.trim() || ""
                        }))
                    );
                    expect(actualChildren.map(item => item.path))
                        .toEqual(children.map(child => child.path));
                    expect(actualChildren.map(item => item.name))
                        .toEqual(children.map(child => child.name));
                } else {
                    for (let childIndex = 0; childIndex < children.length; childIndex += 1) {
                        await expect(descendants.nth(childIndex)).toHaveAttribute("data-path", children[childIndex].path);
                        await expect(descendants.nth(childIndex).locator(":scope > a")).toHaveText(children[childIndex].name);
                    }
                }
            }
        }
    });
});
