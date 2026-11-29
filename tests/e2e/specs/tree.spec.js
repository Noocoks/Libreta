const { test, expect } = require("@playwright/test");
const { expectTreeReady } = require("../helpers/tree");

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
    test("Biblioteca tiene un árbol propio y permite abrir el catálogo", async ({ page }) => {
        const libraryPanelToggle = page.locator("#tree_panel_toggle_btn");
        if (await libraryPanelToggle.getAttribute("aria-expanded") !== "true") await libraryPanelToggle.click();
        await page.locator("#facet-trigger").click();
        await page.locator("#facet-menu").getByRole("button", { name: /Biblioteca de aplicaciones/ }).click();
        if (await libraryPanelToggle.getAttribute("aria-expanded") !== "true") await libraryPanelToggle.click();

        const libraryRoot = page.locator("#library_tree_root");
        await expect(libraryRoot).toBeVisible();
        const libraryNode = libraryRoot.locator(':scope > li[data-cat="software"]');
        await expect(libraryNode).toHaveCount(1);
        await expect(libraryNode.locator(":scope > a")).toContainText("Biblioteca de aplicaciones");
        await expect(page.frameLocator("#page_frame").locator("h1").first()).toHaveText("Biblioteca de aplicaciones");

        await libraryNode.locator(":scope > button[aria-expanded]").click();
        const catalogLink = libraryNode.locator(":scope > ul.subtree > li > a").filter({ hasText: "Catálogo de aplicaciones" });
        await expect(catalogLink).toBeVisible();
        await catalogLink.click();
        await expect(page.frameLocator("#page_frame").locator("h1").first()).toHaveText("Biblioteca de aplicaciones");
        await expect(page.frameLocator("#page_frame").locator(".library-category")).toHaveCount(16);
    });

    test("Modding tiene un árbol propio y ofrece sus plataformas", async ({ page }) => {
        const moddingPanelToggle = page.locator("#tree_panel_toggle_btn");
        if (await moddingPanelToggle.getAttribute("aria-expanded") !== "true") await moddingPanelToggle.click();
        await page.locator("#facet-trigger").click();
        await page.locator("#facet-menu").getByRole("button", { name: /Modding/ }).click();
        if (await moddingPanelToggle.getAttribute("aria-expanded") !== "true") await moddingPanelToggle.click();

        const moddingRoot = page.locator("#modding_tree_root");
        await expect(moddingRoot).toBeVisible();
        const moddingNode = moddingRoot.locator(':scope > li[data-cat="modding"]');
        await expect(moddingNode).toHaveCount(1);
        await expect(moddingNode.locator(":scope > a")).toContainText("Modding");
        await expect(page.frameLocator("#page_frame").locator("h1").first()).toHaveText("Modding");

        await moddingNode.locator(":scope > button[aria-expanded]").click();
        for (const platform of ["Windows", "Linux", "Android"]) {
            await expect(moddingNode.locator(":scope > ul.subtree > li > a").filter({ hasText: platform })).toBeVisible();
        }

        const platformNodes = moddingNode.locator(":scope > ul.subtree > li");
        const windowsNode = platformNodes.nth(0);
        const linuxNode = platformNodes.nth(1);
        const androidNode = platformNodes.nth(2);
        await expect(windowsNode.locator(":scope > a")).toHaveText("Windows");
        await expect(linuxNode.locator(":scope > a")).toHaveText("Linux");
        await expect(androidNode.locator(":scope > a")).toHaveText("Android");
        await windowsNode.locator(":scope > button[aria-expanded]").click();
        await linuxNode.locator(":scope > button[aria-expanded]").click();
        await androidNode.locator(":scope > button[aria-expanded]").click();
        const androidSystems = androidNode.locator(":scope > ul.subtree > li").first();
        await expect(androidSystems.locator(":scope > a")).toHaveText("Sistemas operativos Android");
        await androidSystems.locator(":scope > button[aria-expanded]").click();

        const expectedProjects = [
            "AtlasOS", "Ubuntu y variantes", "Linux Mint", "Kali Linux", "Arch Linux", "BlackArch",
            "Fedora", "Red Hat Enterprise Linux", "Debian", "Parrot OS", "CachyOS",
            "SteamOS", "LineageOS", "crDroid"
        ];
        for (const project of expectedProjects) {
            const projectNode = moddingRoot.getByRole("link", { name: project, exact: true });
            await expect(projectNode).toHaveCount(1);
            await expect(projectNode).toBeVisible();
        }
    });
});