"use strict";

const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { randomUUID } = require("node:crypto");

const source = fs.readFileSync("server.js", "utf8");

const start = source.indexOf(
    "const LSP_SOCIAL_SCHEMA = Object.freeze("
);

const end = source.indexOf(
    "function lspSocialReject(",
    start
);

assert.ok(start >= 0 && end > start);

const context = {

    lspIsSocketObjectPayload(value) {
        return value !== null &&
            typeof value === "object" &&
            !Array.isArray(value);
    }
};

vm.createContext(context);

vm.runInContext(
    source.slice(start, end) +
    "\nglobalThis.validate = lspSocialPayloadError;",
    context
);

function validate(body, authenticated = true) {

    return context.validate(
        {
            data: {
                uid: "100001",
                authenticated
            }
        },
        "lp-post",
        body
    );
}

function payload(id) {

    return {
        uid: "100001",
        text: "LAB POST",
        images: [],
        video: "",
        clientRequestId: id
    };
}

test("01 - Valid UUID accepted", () => {

    assert.equal(
        validate(payload(randomUUID())),
        null
    );
});

test("02 - Legacy payload accepted", () => {

    assert.equal(
        validate({ text: "LEGACY POST" }),
        null
    );
});

const invalidIds = [

    "",
    null,
    123,
    true,
    {},
    [],
    "invalid-uuid",
    "a".repeat(4096),
    " " + randomUUID(),
    randomUUID() + " ",
    randomUUID() + "\n",
    "00000000-0000-0000-0000-000000000000",
    "12345678-1234-1234-8234-123456789abc",
    "12345678-1234-4234-1234-123456789abc"
];

invalidIds.forEach((id, index) => {

    test(`Invalid UUID ${index + 1} rejected`, () => {

        assert.equal(
            validate(payload(id)),
            "INVALID_POST_REQUEST_ID"
        );
    });
});

test("17 - Foreign UID rejected", () => {

    assert.equal(
        validate({
            ...payload(randomUUID()),
            uid: "999999"
        }),
        "SOCIAL_ACTOR_MISMATCH"
    );
});

test("18 - Unauthenticated post rejected", () => {

    assert.equal(
        validate(payload(randomUUID()), false),
        "AUTH_REQUIRED"
    );
});

test("19 - Invalid media rejected", () => {

    assert.equal(
        validate({
            ...payload(randomUUID()),
            images: ["javascript:alert(1)"]
        }),
        "INVALID_SOCIAL_PAYLOAD"
    );
});

test("20 - Invalid text rejected", () => {

    assert.equal(
        validate({
            ...payload(randomUUID()),
            text: {}
        }),
        "INVALID_SOCIAL_PAYLOAD"
    );
});