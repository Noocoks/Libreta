const { test, expect } = require("@playwright/test");
const { applicationAudit, applicationCategories } = require("../helpers/application-catalog-data");

const expectedAppCount = applicationAudit.applications.length;
const categoryCount = id => {
    const category = applicationCategories[id - 1];
    if (!category || !Array.isArray(category.children)) throw new Error("Categoría no encontrada en library-tree.json: " + id);
    return category.children.length;
};

test.describe("Biblioteca de aplicaciones", () => {
    test("el catálogo refleja los recuentos del inventario y permite buscar", async ({ page }) => {
        await page.goto("subpags/software/apps/index.html");
        const body = page.locator("body");
        await expect(body.getByRole("heading", { name: "Biblioteca de aplicaciones" })).toBeVisible();
        await expect(body.locator(".library-category")).toHaveCount(applicationCategories.length);
        await expect(body.locator("[data-app-card]")).toHaveCount(expectedAppCount);
        await expect(body.locator(".library-card-link")).toHaveCount(expectedAppCount);

        const expectedCategoryApps = [
            { id: 4, name: "DroidCam", count: categoryCount(4), absent: true },
            { id: 7, name: "DroidCam", count: categoryCount(7) },
            { id: 11, name: "LittleBigMouse", count: categoryCount(11) }
        ];
        for (const category of expectedCategoryApps) {
            const section = body.locator("#library-category-" + category.id);
            await section.locator("summary").click();
            await expect(section.locator("[data-app-card]")).toHaveCount(category.count);
            const app = section.locator(".library-card-title").filter({ hasText: new RegExp("^" + category.name + "$") });
            if (category.absent) await expect(app).toHaveCount(0);
            else await expect(app).toHaveCount(1);
        }

        const networkCategory = body.locator("#library-category-4");
        await networkCategory.locator("summary").click();
        await expect(networkCategory.locator(".library-card-title").filter({ hasText: /^Portmaster$/ })).toHaveCount(1);

        await body.locator("#application-search").fill("steam");
        const steamTitle = body.locator(".library-card-title").filter({ hasText: /^Steam$/ });
        await expect(steamTitle).toHaveCount(1);
        const steam = steamTitle.locator("xpath=ancestor::article[1]");
        await expect(steam.locator(".library-card-category")).toHaveText("Videojuegos y experiencia gaming");
        await expect(body.locator("#application-results")).toHaveText("1 resultado");

        await body.locator("#application-search").fill("");
        await expect(body.locator("#application-results")).toHaveText(expectedAppCount + " aplicaciones disponibles");
    });

    test("la ficha de Steam abre desde su categoría", async ({ page }) => {
        await page.goto("subpags/software/apps/index.html");
        await page.locator("#library-category-12 > details > summary").click();
        const steamTitle = page.locator("#library-category-12 .library-card-title")
            .filter({ hasText: /^Steam$/ });
        await expect(steamTitle).toBeVisible();
        const steamCard = steamTitle.locator("xpath=ancestor::article[1]");
        await expect(steamCard.locator(".library-card-link")).toHaveAttribute("href", "./steam.html");
        await steamCard.locator(".library-card-link").click();
        await expect(page.getByRole("heading", { name: "Steam" })).toBeVisible();
        await expect(page.getByRole("heading", { name: "Compatibilidad y estado" })).toBeVisible();
        await expect(page.getByRole("link", { name: "Biblioteca de aplicaciones" })).toBeVisible();
    });
});
