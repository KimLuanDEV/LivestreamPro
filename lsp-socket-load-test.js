/* ==========================================
   LIVESTREAM PRO
   SOCKET LOAD TEST V1.8.2
   STAGING ENVIRONMENT ONLY
========================================== */

"use strict";

const { io } = require("socket.io-client");
const { performance } = require("node:perf_hooks");

if (process.env.LSP_TEST_ENV !== "staging") {

  console.error(
    "[LOAD TEST] Staging environment required"
  );

  process.exit(1);

}

const PORT = Number(
  process.env.TEST_PORT || 10000
);

const TARGET =
  `http://127.0.0.1:${PORT}`;

const TOTAL = Number(
  process.env.TEST_CONNECTIONS || 50
);

if (![50, 80, 100, 200, 500].includes(TOTAL)) {

  throw new Error(
    "Invalid connection count"
  );

}

/* ==========================================
   LONG-RUNNING SOAK TEST V1.8.4
========================================== */

const HOLD_MS = process.argv.includes("--soak")
  ? 30 * 60 * 1000
  : 60000;

/* FIREWALL COMPATIBLE CONNECTION RAMP */

const RAMP_DELAY_MS = 6500;

const sockets = new Set();

const latencies = [];

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms));

let connected = 0;
let failed = 0;
let disconnected = 0;
let closing = false;


/* ==========================================
   CONNECT ONE TEST CLIENT
========================================== */

function connectClient() {

  return new Promise(resolve => {

    const started = performance.now();

    const extraHeaders = {};

    // Use only the authorized staging secret.

    if (process.env.LSP_EDGE_SECRET) {

      extraHeaders["x-lsp-edge-secret"] =
        process.env.LSP_EDGE_SECRET;

    }

    const socket = io(TARGET, {

      autoConnect: false,

      transports: ["websocket"],

      forceNew: true,

      reconnection: false,

      timeout: 5000,

      extraHeaders

    });

    sockets.add(socket);


    socket.once("connect", () => {

      connected++;

      latencies.push(
        performance.now() - started
      );

      resolve(true);

    });


    socket.once("connect_error", error => {

      failed++;

      console.warn(
        "[SOCKET TEST ERROR]",
        error.message
      );

      socket.disconnect();

      resolve(false);

    });


    socket.on("disconnect", () => {

      if (!closing) {

        disconnected++;

      }

    });


    socket.connect();

  });

}


/* ==========================================
   STATISTICS
========================================== */

function report() {

  const active = [...sockets].filter(
    socket => socket.connected
  ).length;

  const sorted = [...latencies]
    .sort((a, b) => a - b);

  const p95 = sorted.length

    ? sorted[
        Math.ceil(sorted.length * 0.95) - 1
      ]

    : null;

  return {

    target: TOTAL,

    connected,

    active,

    failed,

    disconnected,

    handshakeP95Ms:

      p95 === null
        ? null
        : Number(p95.toFixed(2))

  };

}


/* ==========================================
   CLEANUP
========================================== */

function cleanup() {

  closing = true;

  for (const socket of sockets) {

    socket.disconnect();

  }

  sockets.clear();

}

process.once("SIGINT", () => {

  cleanup();

  process.exit(130);

});

process.once("SIGTERM", () => {

  cleanup();

  process.exit(143);

});


/* ==========================================
   CONTROLLED CONNECTION RAMP
========================================== */

async function main() {

console.log("[LSP SOCKET LOAD] START", {

  target: TARGET,

  connections: TOTAL,

  holdMinutes: HOLD_MS / 60000,

  mode: process.argv.includes("--soak")
    ? "LONG_RUNNING_SOAK"
    : "STANDARD"

});

  try {

    for (let i = 0; i < TOTAL; i += 5) {

      const count = Math.min(
        5,
        TOTAL - i
      );

      await Promise.all(

        Array.from(
          { length: count },
          () => connectClient()
        )

      );

      console.log(

        "[SOCKET RAMP]",

        JSON.stringify(report())

      );

      if (failed > 0 || disconnected > 0) {

        throw new Error(
          "Connection failure. Test stopped."
        );

      }

      await sleep(RAMP_DELAY_MS);

    }


    /* HOLD CONNECTIONS FOR 60 SECONDS */

    for (
      let elapsed = 0;
      elapsed < HOLD_MS;
      elapsed += 5000
    ) {

      await sleep(5000);

      console.log(

        "[SOCKET HOLD]",

        JSON.stringify(report())

      );

      if (failed > 0 || disconnected > 0) {

        throw new Error(
          "Connection interrupted."
        );

      }

    }


    console.log(

      "[LSP SOCKET LOAD V1.8.2]",

      JSON.stringify(report())

    );

  } finally {

    cleanup();

    console.log(
      "[SOCKET TEST] All test clients closed"
    );

  }

}


main().catch(error => {

  console.error(
    "[SOCKET TEST FAILED]",
    error.message
  );

  process.exitCode = 1;

});