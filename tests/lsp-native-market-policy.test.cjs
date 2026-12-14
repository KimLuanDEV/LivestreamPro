"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const policy = require("../lsp-native-api-policy");

const ORIGIN = "https://app.livestreampro.tv";

const ROUTES = [
    "rent",
    "extend",
    "product/add",
    "product/update",
    "product/delete",
    "product/buy",
    "order/cancel",
    "order/contact",
    "order/done",
    "order/hide",
    "order/received",
    "order/dispute"
];

const TRANSACTIONS = [
    "rent",
    "extend",
    "product/buy"
];

function request(path, overrides = {}) {
    return {
        path,
        method: "POST",
        headers: {
            origin: ORIGIN,
            "content-type": "application/json"
        },
        is: type => type === "application/json",
        ...overrides
    };
}

for (const route of ROUTES) {

    const path = "/api/market/" + route;

    test("POST allowed: " + route, () => {
        assert.equal(
            policy.isScopedWriteRequest(
                request(path), true
            ),
            true
        );
    });

    test("Authentication required: " + route, () => {
        assert.equal(
            policy.resolveRoute(path).authenticated,
            true
        );
    });

    test("Header isolation: " + route, () => {

        const expected = [
            "content-type",
            "x-uid"
        ];

        if (TRANSACTIONS.includes(route)) {
            expected.push(
                "x-market-actor",
                "x-market-request-id"
            );
        }

        assert.deepEqual(
            [...policy.resolveRoute(path).headers].sort(),
            expected.sort()
        );
    });
}

const path = "/api/market/rent";

for (const method of [
    "GET", "PUT", "PATCH",
    "DELETE", "HEAD", "OPTIONS"
]) {
    test("Wrong method denied: " + method, () => {
        assert.equal(
            policy.isScopedWriteRequest(
                request(path, { method }), true
            ),
            false
        );
    });
}

for (const origin of [
    "https://evil.example",
    "https://app.livestreampro.tv.evil.example",
    "http://app.livestreampro.tv",
    "null",
    "",
    undefined
]) {
    test("Foreign origin denied: " + origin, () => {
        assert.equal(
            policy.isScopedWriteRequest(
                request(path, {
                    headers: { origin }
                }), true
            ),
            false
        );
    });
}

for (const invalid of [
    "/api/market/unknown",
    "/api/market/rent/",
    "/api/market/rent/extra",
    "/api/market/rent?t=1",
    "/api/market/%72ent",
    "/api/market/RENT",
    "/api/admin/market/lock",
    "/api/withdraw-request",
    "/api/transfer",
    "/api/market",
    "/api/market/booth/1"
]) {
    test("Unlisted write denied: " + invalid, () => {
        assert.equal(
            policy.isScopedWriteRequest(
                request(invalid), true
            ),
            false
        );
    });
}

test("Feature disabled", () => {
    assert.equal(
        policy.isScopedWriteRequest(
            request(path), false
        ),
        false
    );
});

test("Invalid content type denied", () => {
    assert.equal(
        policy.isScopedWriteRequest(
            request(path, {
                is: () => false
            }), true
        ),
        false
    );
});

test("Missing content validator denied", () => {
    assert.equal(
        policy.isScopedWriteRequest(
            request(path, {
                is: undefined
            }), true
        ),
        false
    );
});

test("Market GET preserved", () => {
    assert.equal(
        policy.resolveRoute("/api/market").method,
        "GET"
    );
});

test("Booth GET preserved", () => {
    assert.equal(
        policy.resolveRoute("/api/market/booth/1").method,
        "GET"
    );
});

test("Balance GET preserved", () => {
    assert.equal(
        policy.resolveRoute("/api/me/coin").method,
        "GET"
    );
});