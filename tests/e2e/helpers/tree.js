const { expect } = require("@playwright/test");
const { trees } = require("./navigation-data");

/**
 * Comprueba que cada árbol renderizado conserva exactamente la estructura
 * declarada por su fuente JSON. Los nombres visibles se comparan con los datos,
 * nunca con cadenas copiadas en los tests.
 */
async function expectTreeMatchesData(root, nodes, location = "tree") {
    const actual = await root.evaluate(element => {
        function read(container) {
            return Array.from(container.children)
                .filter(node => node.tagName === "LI")
                .map(node => {
                    const link = node.querySelector(":scope > a");
                    const subtree = node.querySelector(":scope > ul.subtree");
                    return {
                        cat: node.hasAttribute("data-cat") ? node.getAttribute("data-cat") : null,
                        path: node.getAttribute("data-path"),
                        name: link ? link.textContent.trim() : null,
                        children: subtree ? read(subtree) : []
                    };
                });
        }
        return read(element);
    });
    const expected = nodes.map(node => ({
        cat: typeof node.cat === "string" ? node.cat : null,
        path: node.path,
        name: node.name,
        children: Array.isArray(node.children) ? node.children.map(child => ({
            cat: typeof child.cat === "string" ? child.cat : null,
            path: child.path,
            name: child.name,
            children: child.children || []
        })) : []
    }));
    function normalize(nodes) {
        return nodes.map(node => ({
            cat: typeof node.cat === "string" ? node.cat : null,
            path: node.path,
            name: node.name,
            children: normalize(node.children || [])
        }));
    }
    expect(actual, location + " debe conservar categorías, rutas, nombres y relaciones").toEqual(normalize(expected));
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
