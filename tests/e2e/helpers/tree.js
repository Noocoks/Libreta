const { expect } = require("@playwright/test");
const { trees } = require("./navigation-data");

/**
 * Comprueba que cada árbol renderizado conserva exactamente la estructura
 * declarada por su fuente JSON. Los nombres visibles se comparan con los datos,
 * nunca con cadenas copiadas en los tests.
 */
async function expectTreeMatchesData(root, nodes, location = "tree") {
    const rendered = root.locator(":scope > li");
    await expect(rendered, location).toHaveCount(nodes.length);

    for (let index = 0; index < nodes.length; index += 1) {
        const expected = nodes[index];
        const actual = rendered.nth(index);
        const nodeLocation = location + "[" + index + "]";

        if (typeof expected.cat === "string") {
            await expect(actual, nodeLocation).toHaveAttribute("data-cat", expected.cat);
        } else {
            await expect(actual, nodeLocation).not.toHaveAttribute("data-cat");
        }

        await expect(actual, nodeLocation + " canonical path").toHaveAttribute("data-path", expected.path);
        await expect(actual.locator(":scope > a"), nodeLocation + " link")
            .toHaveText(expected.name);

        const children = Array.isArray(expected.children) ? expected.children : [];
        const subtree = actual.locator(":scope > ul.subtree");
        if (children.length) {
            await expect(subtree, nodeLocation + " subtree").toHaveCount(1);
            await expectTreeMatchesData(subtree, children, nodeLocation + ".children");
        } else {
            await expect(subtree, nodeLocation + " unexpected subtree").toHaveCount(0);
        }
    }
}

/** Espera solo a la señal de disponibilidad, sin repetir validaciones costosas. */
async function expectTreeReady(page) {
    await page.waitForFunction(() => window.__libretaTreeReady === true);
    await expect(page.locator(".tree.ready")).toBeVisible();
    for (const selector of ["#tree_root", "#library_tree_root", "#modding_tree_root"]) {
        await expect(page.locator(selector)).toBeAttached();
    }
}

async function expectAllTreesMatchData(page) {
    await expectTreeReady(page);
    const roots = [
        ["#tree_root", trees.index.sections],
        ["#library_tree_root", trees.library.sections],
        ["#modding_tree_root", trees.modding.sections]
    ];
    for (const [selector, sections] of roots) {
        await expectTreeMatchesData(page.locator(selector), sections, selector);
    }
}

module.exports = { expectTreeReady, expectTreeMatchesData, expectAllTreesMatchData };
