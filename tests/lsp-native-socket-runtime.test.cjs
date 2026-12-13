"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const http = require("node:http");

const { Server } = require("socket.io");
const { io: connect } = require("socket.io-client");

const NATIVE = "https://app.livestreampro.tv";
const WEB = "https://livestreampro.tv";
const FOREIGN = "https://evil.example";

const source = fs.readFileSync("server.js", "utf8");

const policyStart = source.indexOf(
    "const LSP_NATIVE_SOCKET_ENABLED ="
);

const policyEnd = source.indexOf(
    'console.log("[LSP DOMAIN] Primary:"'
);

const middlewareStart = source.indexOf(
    "io.engine.use((req, res, next) => {"
);

const middlewareEnd = source.indexOf(
    "SOCKET.IO FIREWALL",
    middlewareStart
);

assert(policyStart >= 0);
assert(policyEnd > policyStart);
assert(middlewareStart >= 0);
assert(middlewareEnd > middlewareStart);

const socketFlagEnd = source.indexOf(
    ";",
    policyStart
);

const socketFunctionsStart = source.indexOf(
    "function lspIsNativeSocketOrigin(",
    socketFlagEnd
);

assert(socketFlagEnd > policyStart);
assert(socketFunctionsStart > socketFlagEnd);
assert(policyEnd > socketFunctionsStart);

const policy =
    source.slice(policyStart, socketFlagEnd + 1) +
    "\n" +
    source.slice(socketFunctionsStart, policyEnd);

const middleware = source.slice(
    middlewareStart,
    middlewareEnd
).replace(/\/\*[^*]*$/, "");

assert(
    middleware.includes('require("cors")'),
    "SCOPED_CORS_SOURCE_MISSING"
);

assert(
    middleware.includes("lspSocketCors((req, callback)"),
    "SCOPED_CORS_REGISTRATION_MISSING"
);

assert.equal(
    (middleware.match(/io\.engine\.use\s*\(/g) || []).length,
    2,
    "ENGINE_MIDDLEWARE_COUNT_MISMATCH"
);

console.log("[PASS] EXACT_MIDDLEWARE_EXTRACTION");

async function createLab(enabled = true) {

    const server = http.createServer();

    const io = new Server(server, {
        cors: false
    });

    const context = vm.createContext({
        io,
        require,
        LSP_NATIVE_AUTH_ENABLED: true,
        LSP_EDGE_REQUIRED: true,
        process: {
            env: {
                LSP_NATIVE_SOCKET_ENABLED: String(enabled)
            }
        },
        lspNativeCors: {
            NATIVE_ORIGIN: NATIVE
        },
        isLspAllowedOrigin: origin => origin === WEB,
        lspVerifyCloudflare: req =>
            req.headers["x-lab-edge"] === "valid"
    });

    vm.runInContext(policy, context);
    vm.runInContext(middleware, context);

    io.on("connection", socket => {
        socket.on("lab:ping", ack => ack("pong"));
    });

    await new Promise(resolve =>
        server.listen(0, "127.0.0.1", resolve)
    );

    const url =
        "http://127.0.0.1:" + server.address().port;

    return {
        io,
        url,
        close: () => new Promise(resolve =>
            io.close(resolve)
        )
    };
}

async function request(lab, origin, options = {}) {

    const headers = {
        "x-lab-edge": options.edge || "valid"
    };

    if (origin !== undefined) {
        headers.Origin = origin;
    }

    if (options.method === "OPTIONS") {
        headers["Access-Control-Request-Method"] = "POST";
    }

    return fetch(
        lab.url +
        "/socket.io/?EIO=4&transport=polling" +
        (options.sid ? "&sid=" + options.sid : ""),
        {
            method: options.method || "GET",
            headers,
            signal: AbortSignal.timeout(3000)
        }
    );
}

test("Engine.IO Runtime Security LAB", async t => {

    const lab = await createLab(true);
    const disabled = await createLab(false);

    try {

        await t.test("Native preflight credentials", async () => {

            const r = await request(lab, NATIVE, {
                method: "OPTIONS"
            });

            assert.equal(r.status, 204);

            assert.equal(
                r.headers.get("access-control-allow-origin"),
                NATIVE
            );

            assert.equal(
                r.headers.get("access-control-allow-credentials"),
                "true"
            );
        });

        await t.test("Website credentials not expanded", async () => {

            const r = await request(lab, WEB, {
                method: "OPTIONS"
            });

            assert.equal(r.status, 204);

            assert.equal(
                r.headers.get("access-control-allow-origin"),
                WEB
            );

            assert.equal(
                r.headers.get("access-control-allow-credentials"),
                null
            );
        });

        await t.test("Foreign preflight denied", async () => {

            const r = await request(lab, FOREIGN, {
                method: "OPTIONS"
            });

            assert(r.status >= 400);

            assert.equal(
                r.headers.get("access-control-allow-origin"),
                null
            );
        });

        await t.test("Edge protection before preflight", async () => {

            const r = await request(lab, NATIVE, {
                method: "OPTIONS",
                edge: "invalid"
            });

            assert(r.status >= 400);

            assert.equal(
                r.headers.get("access-control-allow-origin"),
                null
            );
        });

        await t.test("Disabled Native preflight denied", async () => {

            const r = await request(disabled, NATIVE, {
                method: "OPTIONS"
            });

            assert(r.status >= 400);
        });

        await t.test("Native polling credentials", async () => {

            const r = await request(lab, NATIVE);

            assert.equal(r.status, 200);

            assert.equal(
                r.headers.get("access-control-allow-credentials"),
                "true"
            );

            await r.text();
        });

        await t.test("Native session Origin isolation", async () => {

            const initial = await request(lab, NATIVE);

            assert.equal(initial.status, 200);

            const packet = await initial.text();

            assert.equal(packet[0], "0");

            const { sid } = JSON.parse(packet.slice(1));

            for (const origin of [WEB, FOREIGN, undefined]) {

                const r = await request(lab, origin, {
                    sid,
                    method: "OPTIONS"
                });

                assert(
                    r.status >= 400,
                    "ORIGIN_NOT_BLOCKED: " + origin
                );
            }

            const valid = await request(lab, NATIVE, {
                sid,
                method: "OPTIONS"
            });

            assert.equal(valid.status, 204);
        });

        await t.test("Actual WebSocket upgrade and ACK", async () => {

            const socket = connect(lab.url, {
                autoConnect: false,
                forceNew: true,
                transports: ["polling", "websocket"],
                upgrade: true,
                reconnection: false,
                withCredentials: true,
                timeout: 3000,
                extraHeaders: {
                    Origin: NATIVE,
                    "x-lab-edge": "valid"
                }
            });

            try {

                await new Promise((resolve, reject) => {

                    const timer = setTimeout(
                        () => reject(
                            new Error("UPGRADE_TIMEOUT")
                        ),
                        5000
                    );

                    socket.once("connect_error", error => {
                        clearTimeout(timer);
                        reject(error);
                    });

                    socket.io.once("open", () => {

                        const engine = socket.io.engine;

                        engine.once("upgrade", transport => {

                            clearTimeout(timer);

                            if (transport.name !== "websocket") {
                                reject(
                                    new Error("INVALID_UPGRADE")
                                );
                                return;
                            }

                            resolve();
                        });
                    });

                    socket.connect();
                });

                assert.equal(
                    socket.io.engine.transport.name,
                    "websocket"
                );

                const result = await socket
                    .timeout(3000)
                    .emitWithAck("lab:ping");

                assert.equal(result, "pong");

            } finally {
                socket.disconnect();
            }
        });

    } finally {

        await lab.close();
        await disabled.close();
    }
});