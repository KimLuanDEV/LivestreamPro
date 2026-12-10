
/* ==========================================
   LSP LANGUAGE BROWSER LAB SERVER
   LOCAL ONLY - V1.0A.3
========================================== */

"use strict";

const http = require("node:http");

const fs = require("node:fs");

const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");

const PORT = 18765;

const ROUTES = new Map([

  [
    "/",
    {
      file: "tests/lsp-i18n-browser.lab.html",
      type: "text/html"
    }
  ],

  [
    "/lsp-i18n.js",
    {
      file: "public/lsp-i18n.js",
      type: "application/javascript"
    }
  ],

  [
    "/locales/en.json",
    {
      file: "public/locales/en.json",
      type: "application/json"
    }
  ],

  [
    "/locales/vi.json",
    {
      file: "public/locales/vi.json",
      type: "application/json"
    }
  ]

]);

const server = http.createServer(
  (req, res) => {

    if (req.method !== "GET") {

      res.writeHead(405);

      return res.end(
        "METHOD_NOT_ALLOWED"
      );

    }

    let pathname;

    try {

      pathname = new URL(
        req.url,
        "http://127.0.0.1:" + PORT
      ).pathname;

    } catch (_) {

      res.writeHead(400);

      return res.end("BAD_REQUEST");

    }

    const route = ROUTES.get(pathname);

    if (!route) {

      res.writeHead(404);

      return res.end("NOT_FOUND");

    }

    try {

      const data = fs.readFileSync(
        path.join(ROOT, route.file)
      );

      res.writeHead(200, {

        "Content-Type":
          route.type + "; charset=utf-8",

        "Cache-Control": "no-store",

        "X-Content-Type-Options":
          "nosniff"

      });

      res.end(data);

    } catch (error) {

      res.writeHead(500);

      res.end("LAB_FILE_READ_FAILED");

      console.error(error.message);

    }

  }
);

server.listen(
  PORT,
  "127.0.0.1",
  () => {

    console.log(
      "===== LSP BROWSER LAB V1.0A.3 ====="
    );

    console.log("[PASS] LOCAL SERVER");

    console.log(
      "URL=http://127.0.0.1:" + PORT
    );

    console.log("DATABASE_ACCESS=NONE");

    console.log("PRODUCTION_ACCESS=NONE");

    console.log("Press Ctrl+C to stop.");

  }
);
