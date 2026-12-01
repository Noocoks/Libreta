const { test, expect } = require("@playwright/test");

test.describe("Biblioteca de aplicaciones", () => {
    test("el catálogo refleja el total, no incluye apps solo de pago y carga logotipos SVG locales", async ({ page }) => {
        await page.goto("subpags/software/apps/index.html");
        const cards = page.locator("[data-app-card]");
        const total = await cards.count();
        expect(total).toBeGreaterThan(0);
        await expect(page.locator("#application-results")).toHaveText(total + " aplicaciones disponibles");
        for (const slug of ["mydockfinder", "wallpaper-engine", "lossless-scaling", "anima-engine", "file-pilot"]) {
            await expect(page.locator('[data-app-card] a[href="./' + slug + '.html"]')).toHaveCount(0);
        }
        const category = page.locator("#library-category-8 details");
        await category.locator("summary").click();
        const blenderCard = page.locator("[data-app-card]").filter({ has: page.locator('a[href="./blender.html"]') });
        const logo = blenderCard.locator("img.library-app-logo");
        await expect(logo).toBeVisible();
        await expect(logo).toHaveAttribute("src", "/Libreta/images/apps/blender.svg");
        await expect.poll(() => logo.evaluate((image) => image.complete && image.naturalWidth > 0)).toBe(true);
    });

    test("las nuevas aplicaciones aparecen en sus fichas técnicas y categorías", async ({ page }) => {
        await page.goto("subpags/software/apps/index.html");
        await page.locator("[data-library-category] details").evaluateAll(details => details.forEach(detail => { detail.open = true; }));
        for (const slug of ["mixxx", "inkscape", "freecad", "kdenlive", "dbeaver-community", "joplin", "vscodium", "kde-connect", "syncthing"]) {
            await expect(page.locator("[data-app-card]").filter({ has: page.locator('a[href="./' + slug + '.html"]') })).toBeVisible();
        }
    });

    test("el filtro de licencia usa metadatos estructurados y no infiere desde el texto", async ({ page }) => {
        await page.goto("subpags/software/apps/index.html");
        await page.locator("[data-library-category] details").evaluateAll(details => details.forEach(detail => { detail.open = true; }));
        const filter = page.locator("#application-filter-license");
        await filter.selectOption("libre");
        await expect(page.locator("#application-results")).toHaveText("3 resultados");
        for (const slug of ["brave", "blender", "vlc"]) {
            const card = page.locator("[data-app-card]").filter({ has: page.locator('a[href="./' + slug + '.html"]') });
            await expect(card).toBeVisible();
        }
        const deeplCard = page.locator("[data-app-card]").filter({ has: page.locator('a[href="./deepl.html"]') });
        await expect(deeplCard).toBeHidden();
        await filter.selectOption("unknown");
        await expect(page.locator("#application-results")).toHaveText("103 resultados");
        await expect(deeplCard).toBeVisible();
        await expect(page.locator("#application-filter-status")).toContainText("metadatos estructurados confirmados");
    });

});
