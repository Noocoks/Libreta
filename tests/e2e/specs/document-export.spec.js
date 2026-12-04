const { test, expect } = require("@playwright/test");
const { expectTreeReady } = require("../helpers/tree");

async function openHydra(page) {
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.goto("wiki.html");
    await expectTreeReady(page);
    const tree = page.locator('#tree_root > li[data-cat="ciberseguridad"]');
    const branch = tree.locator(":scope > button");
    if (await branch.getAttribute("aria-expanded") !== "true") await branch.click();
    await page.getByRole("link", { name: /Ataques de fuerza bruta/ }).click();

    const documentFrame = page.frameLocator("#page_frame");
    await expect(documentFrame.locator("h1").first()).toHaveText("Ataques de fuerza bruta");
    await documentFrame.getByRole("link", { name: /Documentación de Hydra/ }).click();
    await expect(documentFrame.locator("h1").first()).toHaveText("Hydra");
    return documentFrame;
}

test.describe("Exportación PDF y bloques de código", () => {
    test("la exportación conserva impresión, acordeones y bloques de código", async ({ page }) => {
        test.setTimeout(45_000);
        const documentFrame = await openHydra(page);
        const frame = documentFrame;
        {
            const documentFrame = await openHydra(page);
            
                    // Se crea un acordeón temporal para que la prueba no dependa del contenido editorial actual.
                    await documentFrame.locator(".page").evaluate(element => {
                        const details = document.createElement("details");
                        details.innerHTML = "<summary>Sección de prueba</summary><p>Contenido completo de prueba</p>";
                        element.appendChild(details);
                    });
            
                    const exportButton = documentFrame.getByRole("button", { name: "Imprimir / Guardar como PDF" });
                    await expect(exportButton).toBeVisible();
                    const testSection = documentFrame.locator(".page details").last();
                    await expect(testSection).toHaveCount(1);
                    await expect(testSection).not.toHaveAttribute("open", "");
            
                    await exportButton.click();
                    await expect(testSection).toHaveAttribute("open", "");
            
                    // Simula el fin del diálogo de impresión en la ventana padre.
                    // El handler real envía print-finished al iframe, que restaura los acordeones.
                    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
                    await expect(testSection).not.toHaveAttribute("open", "");
        }
        {
            const frame = await openHydra(page);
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
                    const source = await code.innerText();
                    expect(source.trim().length).toBeGreaterThan(0);
        }
    });
});
