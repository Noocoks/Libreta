#!/usr/bin/env node
"use strict";

/**
 * Servidor E2E local que reproduce el prefijo /Libreta de GitHub Pages.
 * Solo sirve archivos del repositorio y aplica la excepción CSP de pruebas
 * en memoria; nunca modifica los documentos publicados.
 */

const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");

const ROOT = fs.realpathSync(path.resolve(__dirname, "../.."));
const HOST = "127.0.0.1";
const PORT = 4173;
const PREFIX = "/Libreta";
const MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".ico": "image/x-icon",
    ".txt": "text/plain; charset=utf-8",
    ".md": "text/markdown; charset=utf-8",
    ".pdf": "application/pdf",
    ".woff": "font/woff",
    ".woff2": "font/woff2"
};

function isInsideRoot(candidate) {
    const relative = path.relative(ROOT, candidate);
    return relative === "" || (
        relative !== ".." &&
        !relative.startsWith(".." + path.sep) &&
        !path.isAbsolute(relative)
    );
}

function sendText(response, status, message) {
    const body = Buffer.from(message, "utf8");
    response.writeHead(status, {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Length": body.length,
        "Cache-Control": "no-store"
    });
    response.end(body);
}

async function resolveRequestPath(requestUrl, response) {
    let pathname;
    try {
        pathname = decodeURIComponent(new URL(requestUrl, "http://localhost").pathname);
    } catch {
        sendText(response, 400, "Bad request");
        return null;
    }

    if (pathname === PREFIX) {
        response.writeHead(301, { Location: PREFIX + "/" });
        response.end();
        return null;
    }

    if (!pathname.startsWith(PREFIX + "/")) {
        sendText(response, 404, "Not found");
        return null;
    }

    const projectPath = pathname.slice(PREFIX.length) || "/";
    let candidate = path.resolve(ROOT, "." + projectPath);

    if (!isInsideRoot(candidate)) {
        sendText(response, 403, "Forbidden");
        return null;
    }

    try {
        let stat = await fs.promises.stat(candidate);
        if (stat.isDirectory()) {
            if (!projectPath.endsWith("/")) {
                response.writeHead(301, { Location: pathname + "/" });
                response.end();
                return null;
            }
            candidate = path.join(candidate, "index.html");
            stat = await fs.promises.stat(candidate);
        }

        const realCandidate = await fs.promises.realpath(candidate);
        if (!isInsideRoot(realCandidate) || !stat.isFile()) {
            sendText(response, 403, "Forbidden");
            return null;
        }
        return { file: realCandidate, stat };
    } catch (error) {
        if (error && (error.code === "ENOENT" || error.code === "ENOTDIR")) {
            sendText(response, 404, "Not found");
            return null;
        }
        sendText(response, 500, "Internal server error");
        return null;
    }
}

const server = http.createServer(async (request, response) => {
    if (request.method !== "GET" && request.method !== "HEAD") {
        response.writeHead(405, { Allow: "GET, HEAD" });
        response.end();
        return;
    }

    const resolved = await resolveRequestPath(request.url || "/", response);
    if (!resolved) return;

    const { file, stat } = resolved;
    const extension = path.extname(file).toLowerCase();
    let body;

    try {
        body = await fs.promises.readFile(file);
    } catch {
        sendText(response, 500, "Unable to read file");
        return;
    }

    // Mantiene el comportamiento del servidor Python de pruebas: el iframe
    // sandboxed puede cargar recursos locales sin relajar la CSP publicada.
    if (extension === ".html") {
        const html = body.toString("utf8");
        if (html.includes("Content-Security-Policy")) {
            body = Buffer.from(html.replace(
                "https://noocoks.github.io",
                "https://noocoks.github.io http://127.0.0.1:4173"
            ), "utf8");
        }
    }

    response.writeHead(200, {
        "Content-Type": MIME_TYPES[extension] || "application/octet-stream",
        "Content-Length": body.length,
        "Last-Modified": stat.mtime.toUTCString(),
        "Cache-Control": "no-store"
    });
    response.end(request.method === "HEAD" ? undefined : body);
});

server.listen(PORT, HOST, () => {
    process.stdout.write(`Libreta E2E server: http://${HOST}:${PORT}${PREFIX}/\n`);
});

function shutdown() {
    server.close(() => process.exit(0));
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
