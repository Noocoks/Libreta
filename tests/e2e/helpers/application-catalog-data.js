"use strict";

const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "../../..");
const applicationAudit = JSON.parse(
    fs.readFileSync(path.join(projectRoot, "res/json/application-audit.json"), "utf8")
);
const libraryTree = JSON.parse(
    fs.readFileSync(path.join(projectRoot, "res/json/library-tree.json"), "utf8")
);

const softwareSection = (libraryTree.sections || []).find(section => section.cat === "software");
const appsSection = (softwareSection && softwareSection.children || []).find(section => section.cat === "apps");

if (!Array.isArray(applicationAudit.applications) || !appsSection || !Array.isArray(appsSection.children)) {
    throw new Error("No se pudieron cargar los datos de referencia de la Biblioteca para E2E.");
}

module.exports = {
    applicationAudit,
    applicationCategories: appsSection.children
};
