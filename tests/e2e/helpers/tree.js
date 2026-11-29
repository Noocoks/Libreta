const { expect } = require("@playwright/test");

/**
 * Waits for the knowledge tree and verifies its stable top-level areas.
 * New sections may be added without making unrelated navigation tests brittle.
 */
async function expectTreeReady(page) {
    await page.waitForFunction(() => window.__libretaTreeReady === true);
    await expect(page.locator(".tree.ready")).toBeVisible();

    const requiredSections = [
        ["ciberseguridad", "Ciberseguridad"],
        ["android", "Android"],
        ["ia", "IA"]
    ];

    for (const [category, title] of requiredSections) {
        const node = page.locator(`#tree_root > li[data-cat="${category}"]`);
        await expect(node).toHaveCount(1);
        await expect(node.locator(":scope > a")).toContainText(title);
    }

    await expect(page.locator('#library_tree_root > li[data-cat="software"]')).toHaveCount(1);
    await expect(page.locator('#modding_tree_root > li[data-cat="modding"]')).toHaveCount(1);
}

module.exports = { expectTreeReady };
