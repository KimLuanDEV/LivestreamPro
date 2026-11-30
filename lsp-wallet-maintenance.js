"use strict";

/* ==========================================
   LIVESTREAM PRO
   EXCLUSIVE WALLET MAINTENANCE
   NO APPLICATION DATA WRITERS
========================================== */

const http = require("node:http");

const PORT = Number(process.env.PORT || 10000);

const server = http.createServer((req, res) => {

  res.setHeader("Cache-Control", "no-store");

  const pathname = req.url.split("?")[0];

  if (pathname === "/healthz") {

    res.writeHead(200, {
      "Content-Type": "text/plain"
    });

    return res.end("OK");
  }

  /* Internal migration probe */

  if (
    pathname === "/__lsp_wallet_migration_guard" &&
    [
      "127.0.0.1",
      "::1",
      "::ffff:127.0.0.1"
    ].includes(req.socket.remoteAddress)
  ) {

    res.writeHead(200, {
      "Content-Type": "application/json"
    });

    return res.end(JSON.stringify({
      mode: "WALLET_MIGRATION_EXCLUSIVE",
      pid: process.pid
    }));
  }

  res.writeHead(503, {
    "Content-Type": "text/html; charset=utf-8",
    "Retry-After": "300"
  });

  res.end(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport"
      content="width=device-width,initial-scale=1">
<title>Livestream Pro</title>
<style>
body {
  margin: 0;
  min-height: 100dvh;
  display: grid;
  place-items: center;
  background: #fffdf5;
  color: #493711;
  font-family: system-ui, sans-serif;
  text-align: center;
}
main { padding: 32px; }
h1 { color: #ad820d; }
p { color: #827456; }
</style>
</head>
<body>
<main>
  <h1>Livestream Pro</h1>
  <h2>System Maintenance</h2>
  <p>Database integrity upgrade in progress.</p>
</main>
</body>
</html>`);

});

server.listen(PORT, "0.0.0.0", () => {

  console.log(
    "[LSP MAINTENANCE] EXCLUSIVE MODE ACTIVE"
  );

  console.log(
    "[LSP MAINTENANCE] PID",
    process.pid
  );

});