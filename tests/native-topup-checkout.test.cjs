"use strict";

const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const path = require("node:path");

const policy = require("../lsp-native-api-policy");

const source = fs.readFileSync(
    path.join(__dirname, "../server.js"),
    "utf8"
);

const start = source.indexOf(
    "const pgNativeTickets = new Map();"
);

const end = source.indexOf(
    'app.post(',
    start
);

const routeStart = source.indexOf(
    'app.get(\n  "/api/card-topup/native-checkout",'
);

const normalized = source.replace(/\r\n/g, "\n");

const route = normalized.indexOf(
    'app.get(\n  "/api/card-topup/native-checkout",'
);

const routeEnd = normalized.indexOf(
    "\n);",
    route
);

assert.ok(start >= 0 && end > start);
assert.ok(route >= 0 && routeEnd > route);

const uid = "TEST_USER";
const invoice = "LSP" + "A".repeat(20);

const destination =
    "https://sandbox.pay.sepay.vn/v1/init";

let handler;
let orders;
let users;

const tombstones = new Set();

const context = vm.createContext({
    crypto,
    Date,
    console,
    app: {
        get(address, callback) {
            assert.equal(
                address,
                "/api/card-topup/native-checkout"
            );
            handler = callback;
        }
    },
    pgLoadOrders: () => orders,
    loadUsersReadOnly: () => users,
    lspDeletionTombstones: tombstones
});

vm.runInContext(
    source.slice(start, end) +
    normalized.slice(route, routeEnd + 3) +
    `
    globalThis.engine = {
        create: pgNativeCreateTicket,
        store: pgNativeTickets
    };
    `,
    context
);

function reset() {

    context.engine.store.clear();
    tombstones.clear();

    orders = {
        [invoice]: {
            uid,
            status: "pending",
            amountVnd: 10000
        }
    };

    users = {
        [uid]: {
            profile: {
                accountBlocked: false
            }
        }
    };
}

function ticket() {

    const url = context.engine.create(
        uid,
        invoice,
        destination,
        {
            signature: "MOCK_SIGNATURE",
            description: '<script>alert(1)</script>'
        }
    );

    return new URL(url).searchParams.get("ticket");
}

function request(value, options = {}) {

    const result = {
        status: 200,
        headers: {},
        body: ""
    };

    const res = {
        set(headers) {
            Object.assign(result.headers, headers);
            return this;
        },
        status(code) {
            result.status = code;
            return this;
        },
        type(value) {
            result.type = value;
            return this;
        },
        send(body) {
            result.body = body;
            return this;
        }
    };

    handler({
    method: "GET",
    headers: {},
    query: { ticket: value },
    ...options
}, res);

    return result;
}

let passed = 0;
let failed = 0;

function test(name, fn) {

    reset();

    try {

        fn();
        passed++;

        console.log("[PASS]", name);

    } catch (error) {

        failed++;

        console.error(
            "[FAIL]",
            name,
            error.message
        );
    }
}

test("VALID_CHECKOUT", () => {

    const r = request(ticket());

    assert.equal(r.status, 200);
    assert.equal(r.type, "html");
    assert.ok(r.body.includes(destination));
    assert.ok(r.body.includes(invoice));

});

test("REPLAY_DENIED", () => {

    const t = ticket();

    assert.equal(request(t).status, 200);
    assert.equal(request(t).status, 410);

});

test("MISSING_TICKET_DENIED", () => {
    assert.equal(request(undefined).status, 410);
});

test("UNKNOWN_TICKET_DENIED", () => {
    assert.equal(request("a".repeat(64)).status, 410);
});

test("FOREIGN_ORDER_DENIED", () => {

    orders[invoice].uid = "OTHER_USER";

    assert.equal(request(ticket()).status, 403);

});

test("MISSING_ORDER_DENIED", () => {

    delete orders[invoice];

    assert.equal(request(ticket()).status, 403);

});

test("PAID_ORDER_DENIED", () => {

    orders[invoice].status = "paid";

    assert.equal(request(ticket()).status, 403);

});

test("BLOCKED_ACCOUNT_DENIED", () => {

    users[uid].profile.accountBlocked = true;

    assert.equal(request(ticket()).status, 403);

});

test("DELETED_ACCOUNT_DENIED", () => {

    tombstones.add(uid);

    assert.equal(request(ticket()).status, 403);

});

test("MISSING_ACCOUNT_DENIED", () => {

    delete users[uid];

    assert.equal(request(ticket()).status, 403);

});

test("HTML_ESCAPE", () => {

    const r = request(ticket());

    assert.equal(r.status, 200);
    assert.ok(!r.body.includes("<script>"));
    assert.ok(r.body.includes("&lt;script&gt;"));

});

test("CACHE_PROTECTION", () => {

    const r = request(ticket());

    assert.ok(
        r.headers["Cache-Control"].includes("no-store")
    );

});

test("REFERRER_PROTECTION", () => {

    assert.equal(
        request(ticket()).headers["Referrer-Policy"],
        "no-referrer"
    );

});

test("FRAME_PROTECTION", () => {

    assert.equal(
        request(ticket()).headers["X-Frame-Options"],
        "DENY"
    );

});

test("CSP_PROTECTION", () => {

    const csp =
        request(ticket()).headers[
            "Content-Security-Policy"
        ];

    assert.ok(csp.includes("default-src 'none'"));
    assert.ok(csp.includes("frame-ancestors 'none'"));
    assert.ok(csp.includes("form-action https://pay.sepay.vn"));

});

function nativeRequest(overrides = {}) {

    return {
        method: "POST",
        path: "/api/card-topup/create",
        headers: {
            origin: policy.NATIVE_ORIGIN
        },
        is: type => type === "application/json",
        ...overrides
    };
}

test("NATIVE_SCOPED_WRITE", () => {

    assert.equal(
        policy.isScopedWriteRequest(
            nativeRequest(),
            true
        ),
        true
    );

});

test("FOREIGN_ORIGIN_DENIED", () => {

    assert.equal(
        policy.isScopedWriteRequest(
            nativeRequest({
                headers: {
                    origin: "https://example.com"
                }
            }),
            true
        ),
        false
    );

});

test("FEATURE_DISABLED_DENIED", () => {

    assert.equal(
        policy.isScopedWriteRequest(
            nativeRequest(),
            false
        ),
        false
    );

});

test("NON_JSON_DENIED", () => {

    assert.equal(
        policy.isScopedWriteRequest(
            nativeRequest({ is: () => false }),
            true
        ),
        false
    );

});

test("WRONG_METHOD_DENIED", () => {

    assert.equal(
        policy.isScopedWriteRequest(
            nativeRequest({ method: "GET" }),
            true
        ),
        false
    );

});


test("HEAD_PRESERVES_TICKET", () => {

    const t = ticket();

    assert.equal(
        request(t, { method: "HEAD" }).status,
        405
    );

    assert.equal(request(t).status, 200);

});

test("PREFETCH_PRESERVES_TICKET", () => {

    const t = ticket();

    assert.equal(
        request(t, {
            headers: { purpose: "prefetch" }
        }).status,
        403
    );

    assert.equal(request(t).status, 200);

});

test("PRERENDER_PRESERVES_TICKET", () => {

    const t = ticket();

    assert.equal(
        request(t, {
            headers: {
                "sec-purpose": "prefetch;prerender"
            }
        }).status,
        403
    );

    assert.equal(request(t).status, 200);

});


console.log("==============================");
console.log("PASSED=" + passed);
console.log("FAILED=" + failed);
console.log("TOTAL=" + passed + "/" + (passed + failed));

process.exitCode = failed ? 1 : 0;