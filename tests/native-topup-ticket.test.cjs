"use strict";

const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");
const path = require("node:path");

const source = fs.readFileSync(
    path.join(__dirname, "../server.js"),
    "utf8"
);

const start = source.indexOf(
    "const pgNativeTickets = new Map();"
);

const end = source.indexOf(
    "function pgNativeEscapeHTML",
    start
);

assert.ok(start >= 0 && end > start);

let now = 1700000000000;

const context = vm.createContext({
    crypto,
    Date: {
        now: () => now
    }
});

vm.runInContext(
    source.slice(start, end) + `
    globalThis.engine = {
        create: pgNativeCreateTicket,
        consume: pgNativeConsumeTicket,
        prune: pgNativePruneTickets,
        hash: pgNativeTicketHash,
        store: pgNativeTickets
    };
    `,
    context
);

const e = context.engine;

const invoice = "LSP" + "A".repeat(20);

const destination =
    "https://sandbox.pay.sepay.vn/v1/init";

const fields = {
    order_invoice_number: invoice,
    order_amount: "10000",
    signature: "MOCK_SIGNATURE"
};

function create(
    uid = "TEST_USER",
    id = invoice,
    url = destination,
    data = fields
) {
    return new URL(
        e.create(uid, id, url, data)
    ).searchParams.get("ticket");
}

let passed = 0;
let failed = 0;

function test(name, fn) {

    e.store.clear();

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

test("VALID_TICKET", () => {
    assert.match(create(), /^[a-f0-9]{64}$/);
});

test("UNIQUE_TICKETS", () => {
    assert.notEqual(create(), create());
});

test("HASHED_STORAGE", () => {

    const ticket = create();

    assert.equal(e.store.has(ticket), false);
    assert.equal(e.store.has(e.hash(ticket)), true);

});

test("VALID_CONSUME", () => {

    const entry = e.consume(create());

    assert.equal(entry.uid, "TEST_USER");
    assert.equal(entry.invoice, invoice);
    assert.equal(entry.checkoutUrl, destination);

});

test("REPLAY_DENIED", () => {

    const ticket = create();

    assert.ok(e.consume(ticket));
    assert.equal(e.consume(ticket), null);

});

test("EXPIRED_TICKET_DENIED", () => {

    const ticket = create();

    now += 120001;

    assert.equal(e.consume(ticket), null);

});

test("EXACT_EXPIRATION_BOUNDARY", () => {

    const ticket = create();

    now += 120000;

    assert.equal(e.consume(ticket), null);

});

test("UNKNOWN_TICKET_DENIED", () => {
    assert.equal(e.consume("a".repeat(64)), null);
});

test("MALFORMED_TICKET_DENIED", () => {
    assert.equal(e.consume("../checkout"), null);
});

test("ARRAY_TICKET_DENIED", () => {
    assert.equal(e.consume(["a".repeat(64)]), null);
});

test("MISSING_UID_DENIED", () => {
    assert.throws(() => create(""));
});

test("INVALID_INVOICE_DENIED", () => {
    assert.throws(() => create("TEST_USER", "INVALID"));
});

test("EXTERNAL_DESTINATION_DENIED", () => {

    assert.throws(() =>
        create(
            "TEST_USER",
            invoice,
            "https://example.com/payment"
        )
    );

});

test("HTTP_DESTINATION_DENIED", () => {

    assert.throws(() =>
        create(
            "TEST_USER",
            invoice,
            "http://pay.sepay.vn/v1/init"
        )
    );

});

test("INVALID_FIELDS_DENIED", () => {

    assert.throws(() =>
        create("TEST_USER", invoice, destination, null)
    );

});

test("FIELDS_SNAPSHOT", () => {

    const original = { ...fields };

    const ticket = create(
        "TEST_USER",
        invoice,
        destination,
        original
    );

    original.order_amount = "1";

    assert.equal(
        e.consume(ticket).fields.order_amount,
        "10000"
    );

});

test("ACCOUNT_BINDING", () => {

    const a = create("USER_A");
    const b = create("USER_B");

    assert.equal(e.consume(a).uid, "USER_A");
    assert.equal(e.consume(b).uid, "USER_B");

});

test("EXPIRED_TICKET_CLEANUP", () => {

    create();
    create();

    now += 120001;

    e.prune();

    assert.equal(e.store.size, 0);

});

test("CAPACITY_LIMIT", () => {

    for (let i = 0; i < 2000; i++) {
        create();
    }

    assert.equal(e.store.size, 2000);
    assert.throws(() => create());

});

console.log("==============================");
console.log("PASSED=" + passed);
console.log("FAILED=" + failed);
console.log("TOTAL=" + passed + "/" + (passed + failed));

process.exitCode = failed ? 1 : 0;