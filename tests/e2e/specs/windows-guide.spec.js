const { test, expect } = require("@playwright/test");

test.describe("Biblioteca de aplicaciones", () => {
    test("el catálogo muestra las 16 categorías, las 107 fichas y permite buscar", async ({ page }) => {
        await page.goto("subpags/software/apps/index.html");
        const body = page.locator("body");
        await expect(body.getByRole("heading", { name: "Biblioteca de aplicaciones" })).toBeVisible();
        await expect(body.locator(".library-category")).toHaveCount(16);
        await expect(body.locator("[data-app-card]")).toHaveCount(107);
        await expect(body.locator(".library-card-link")).toHaveCount(107);

        const expectedCategoryApps = [
            { id: 4, name: "DroidCam", count: 9, absent: true },
            { id: 7, name: "DroidCam", count: 6 },
            { id: 11, name: "LittleBigMouse", count: 5 }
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
        await expect(body.locator("#application-results")).toHaveText("107 aplicaciones disponibles");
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
