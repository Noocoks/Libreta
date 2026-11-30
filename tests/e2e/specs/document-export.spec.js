const { test, expect } = require("@playwright/test");
const { expectTreeReady } = require("../helpers/tree");

test.describe("Exportación PDF y bloques de código", () => {
    test("prepara todas las secciones plegadas para imprimir y restaura el estado al cancelar", async ({ page }) => {
        await page.setViewportSize({ width: 1366, height: 900 });
        await page.goto("wiki.html");
        await expectTreeReady(page);

        const tree = page.locator('#tree_root > li[data-cat="ciberseguridad"]');
        const branch = tree.locator(":scope > button");
        if (await branch.getAttribute("aria-expanded") !== "true") await branch.click();
        await page.getByRole("link", { name: /Ataques de fuerza bruta/ }).click();

        const documentFrame = page.frameLocator("#page_frame");
        await expect(documentFrame.locator("h1").first()).toHaveText("Ataques de fuerza bruta");
        const exportButton = documentFrame.getByRole("button", { name: "Imprimir / Guardar como PDF" });
        await expect(exportButton).toBeVisible();

        const folded = documentFrame.locator("details:not([open])").first();
        const hadFoldedSection = await folded.count();
        if (hadFoldedSection) {
            await exportButton.click();
            await expect(folded).toHaveAttribute("open", "");
            const confirmation = page.getByRole("group", { name: "Confirmar impresión" });
            await expect(confirmation).toBeVisible();
            await confirmation.getByRole("button", { name: "Cancelar" }).click();
            await expect(folded).not.toHaveAttribute("open", "");
            await expect(confirmation).toBeHidden();
        }
    });

    test("los bloques conservan el código original, los controles y la numeración alineada", async ({ page }) => {
        await page.setViewportSize({ width: 1366, height: 900 });
        await page.goto("wiki.html");
        await expectTreeReady(page);
        const tree = page.locator('#tree_root > li[data-cat="ciberseguridad"]');
        const branch = tree.locator(":scope > button");
        if (await branch.getAttribute("aria-expanded") !== "true") await branch.click();
        await page.getByRole("link", { name: /Ataques de fuerza bruta/ }).click();

        const frame = page.frameLocator("#page_frame");
        await expect(frame.locator("h1").first()).toHaveText("Ataques de fuerza bruta");
        const code = frame.locator(".code-block-shell pre code").first();
        await expect(code).toBeVisible();
        const lineCount = await code.locator(".code-line").count();
        expect(lineCount).toBeGreaterThan(0);
        await expect(frame.locator(".code-block-copy").first()).toBeVisible();
        const lineToggle = frame.locator(".code-block-lines-toggle").first();
        await lineToggle.click();
        await expect(lineToggle).toHaveAttribute("aria-pressed", "true");
        const gutter = frame.locator(".code-block-line-gutter").first();
        await expect(gutter).toBeVisible();
        expect(await gutter.locator("li").count()).toBe(lineCount);
    });
});
