"use strict";

const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../../..");
const readJson = relative => JSON.parse(fs.readFileSync(path.join(root, relative), "utf8"));

const trees = {
    index: readJson("res/json/tree.json"),
    library: readJson("res/json/library-tree.json"),
    modding: readJson("res/json/modding-tree.json")
};
const glossary = readJson("res/json/glossary.json");
const applicationAudit = readJson("res/json/application-audit.json");

function cleanRoute(route) {
    return String(route || "").replace(/\/index\.html$/, "/");
}

function flatten(nodes, parents = []) {
    return (nodes || []).flatMap(node => {
        const chain = parents.concat(node);
        return [chain, ...flatten(node.children, chain)];
    });
}

function findNodePath(relativePath) {
    const target = String(relativePath || "").replace(/^\/+/, "");
    for (const dataset of Object.values(trees)) {
        const found = flatten(dataset.sections).find(chain =>
            chain[chain.length - 1].path === target
        );
        if (found) return found;
    }

    const concept = (glossary.concepts || []).find(item => item.path === target);
    if (concept) {
        return [
            { name: "Diccionario", cat: "dictionary", path: "subpags/diccionario/index.html" },
            { name: concept.term, path: concept.path }
        ];
    }
    return null;
}

function breadcrumbNodes(relativePath) {
    const chain = findNodePath(relativePath);
    if (!chain) return null;
    const startPage = trees.index.startPage;
    return [
        { name: "Libreta", path: startPage },
        ...chain.filter(node => node.cat !== "apps")
    ];
}

module.exports = {
    trees,
    glossary,
    applicationAudit,
    flatten,
    findNodePath,
    breadcrumbNodes,
    cleanRoute
};
