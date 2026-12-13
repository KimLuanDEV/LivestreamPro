"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const http = require("node:http");
const { Server } = require("socket.io");
const { io: connect } = require("socket.io-client");

const source = fs.readFileSync("server.js", "utf8");

const NATIVE = "https://app.livestreampro.tv";
const WEBSITE = "https://livestreampro.tv";

const policyStart = source.indexOf(
    "const LSP_NATIVE_SOCKET_ENABLED ="
);

const socketFlagEnd = source.indexOf(
    ";",
    policyStart
);

const socketFunctionsStart = source.indexOf(
    "function lspIsNativeSocketOrigin(",
    socketFlagEnd
);

const policyEnd = source.indexOf(
    'console.log("[LSP DOMAIN] Primary:"',
    socketFunctionsStart
);

assert(policyStart >= 0);
assert(socketFlagEnd > policyStart);
assert(socketFunctionsStart > socketFlagEnd);
assert(policyEnd > socketFunctionsStart);

const policy =
    source.slice(policyStart, socketFlagEnd + 1) +
    "\n" +
    source.slice(socketFunctionsStart, policyEnd);

const guardStart = source.indexOf(
    "io.use((socket, next) => {",
    source.indexOf("LSP NATIVE SOCKET SESSION GUARD V1.0")
);

const guard = source
    .slice(guardStart)
    .split("/* ==========================================")[0];

async function createServer(enabled = true) {

    const server = http.createServer();

    const context = vm.createContext({

        LSP_NATIVE_AUTH_ENABLED: true,

        process: {
            env: {
                LSP_NATIVE_SOCKET_ENABLED: String(enabled)
            }
        },

        lspNativeCors: {
            NATIVE_ORIGIN: NATIVE
        },

        isLspAllowedOrigin: origin =>
            origin === WEBSITE
    });

    vm.runInContext(policy, context);

    const allowed = context.lspIsAllowedSocketOrigin;

    const io = new Server(server, {

        cors: {
            origin: (origin, callback) =>
                callback(null, Boolean(origin) && allowed(origin)),

            methods: ["GET", "POST"],
            credentials: enabled
        },

        allowRequest: (req, callback) =>
            callback(null, allowed(req.headers.origin))
    });

    // Synthetic session fixture.
    // No production credentials or account database.

    io.use((socket, next) => {

        const cookies = String(
            socket.handshake.headers.cookie || ""
        ).split(";").map(value => value.trim());

        const valid = cookies.includes(
            "lsp_spirit_sid=LAB_VALID_SESSION"
        );


console.log("[LAB HANDSHAKE]", JSON.stringify({
    transport: socket.conn.transport.name,
    origin: socket.handshake.headers.origin || null,
    cookiePresent: Boolean(
        socket.handshake.headers.cookie
    ),
    validSession: valid
}));


        socket.data.authenticated = valid;
        socket.data.uid = valid ? "LAB_USER" : null;
        socket.data.sessionId = valid ? "LAB_SESSION" : null;

        next();
    });

    context.io = io;

    vm.runInContext(guard, context);

    io.on("connection", socket => {

        socket.on("lab:identity", callback => {

            callback({
                authenticated: socket.data.authenticated,
                uid: socket.data.uid
            });
        });
    });

    await new Promise(resolve =>
        server.listen(0, "127.0.0.1", resolve)
    );

    return {
        io,

        url:
            "http://127.0.0.1:" +
            server.address().port,

        close: () =>
            new Promise(resolve => io.close(resolve))
    };
}

function createClient(lab, options = {}) {

    const headers = {};

    if (options.origin !== undefined) {
        headers.Origin = options.origin;
    }

if (options.cookie) {
    headers.cookie = options.cookie;
}

    return connect(lab.url, {

        autoConnect: false,
        forceNew: true,

        transports:
            options.transports || ["websocket"],

        extraHeaders: headers,

withCredentials: true,


reconnection: false,
timeout: 3000,

        auth: options.auth || {}
    });
}

function handshake(socket) {

    return new Promise(resolve => {

        socket.once("connect", () => {
            resolve({
                ok: true
            });
        });

        socket.once("connect_error", error => {
            resolve({
                ok: false,
                error: error.message
            });
        });

        socket.connect();
    });
}

async function verify(lab, options, expected) {

    const socket = createClient(lab, options);

    try {

        const result = await handshake(socket);

assert.equal(
    result.ok,
    expected,
    "HANDSHAKE_RESULT: " + JSON.stringify(result)
);

        if (expected && options.cookie === VALID) {

            const identity = await socket
                .timeout(2000)
                .emitWithAck("lab:identity");

            assert.equal(identity.authenticated, true);
            assert.equal(identity.uid, "LAB_USER");
        }

        return result;

    } finally {

        socket.disconnect();
    }
}

const VALID =
    "lsp_spirit_sid=LAB_VALID_SESSION";

test("Native Socket Real Handshake LAB", async t => {

    const enabled = await createServer(true);
    const disabled = await createServer(false);

    try {

        const cases = [

            ["Native WebSocket authenticated", enabled, {
                origin: NATIVE,
                cookie: VALID
            }, true],

            ["Native polling authenticated", enabled, {
                origin: NATIVE,
                cookie: VALID,
                transports: ["polling"]
            }, true],

            ["Native polling and upgrade", enabled, {
                origin: NATIVE,
                cookie: VALID,
                transports: ["polling", "websocket"]
            }, true],

            ["Native guest denied", enabled, {
                origin: NATIVE
            }, false],

            ["Native polling guest denied", enabled, {
                origin: NATIVE,
                transports: ["polling"]
            }, false],

            ["Invalid cookie denied", enabled, {
                origin: NATIVE,
                cookie: "lsp_spirit_sid=INVALID"
            }, false],

            ["Client UID cannot authenticate", enabled, {
                origin: NATIVE,
                auth: {
                    uid: "LAB_USER",
                    authenticated: true
                }
            }, false],

            ["Foreign origin denied", enabled, {
                origin: "https://evil.example",
                cookie: VALID
            }, false],

            ["Fake native origin denied", enabled, {
                origin: NATIVE + ".evil.example",
                cookie: VALID
            }, false],

            ["Insecure native origin denied", enabled, {
                origin: "http://app.livestreampro.tv",
                cookie: VALID
            }, false],

            ["Null origin denied", enabled, {
                origin: "null",
                cookie: VALID
            }, false],

            ["Native disabled", disabled, {
                origin: NATIVE,
                cookie: VALID
            }, false],

            ["Native polling disabled", disabled, {
                origin: NATIVE,
                cookie: VALID,
                transports: ["polling"]
            }, false],

            ["Website authenticated preserved", enabled, {
                origin: WEBSITE,
                cookie: VALID
            }, true],

            ["Website guest preserved", enabled, {
                origin: WEBSITE
            }, true],

            ["Website flag-off preserved", disabled, {
                origin: WEBSITE,
                cookie: VALID
            }, true],

            ["Missing origin legacy preserved", enabled, {
                cookie: VALID
            }, true],

            ["New connection after disconnect", enabled, {
                origin: NATIVE,
                cookie: VALID
            }, true]
        ];

        for (const [name, lab, options, expected] of cases) {

            await t.test(name, async () => {
                await verify(lab, options, expected);
            });
        }

    } finally {

        await enabled.close();
        await disabled.close();
    }
});