"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(
    path.join(
        __dirname,
        "../lsp-native-push-engine.js"
    ),
    "utf8"
);

const TOKEN = "T".repeat(128);
const ID = "a".repeat(32);
const SECRET = "b".repeat(64);

function setup(enabled = true, fail = false) {

    const messages = [];
    const module = { exports: {} };

    let sdkCalls = 0;

    vm.runInNewContext(source, {
        module,

        process: {
            env: {
                LSP_FIREBASE_SERVICE_ACCOUNT_JSON:
                    JSON.stringify({
                        type: "service_account",
                        project_id: "lab",
                        client_email: "lab@example.test",
                        private_key: "LAB_ONLY"
                    })
            }
        },

        require(name) {

            sdkCalls++;

            if (name === "firebase-admin/app") {
                return {
                    getApps: () => [],
                    cert: value => value,
                    initializeApp: () => ({})
                };
            }

            if (name === "firebase-admin/messaging") {
                return {
                    getMessaging: () => ({
                        async send(message) {

                            messages.push(message);

                            if (fail) {
                                throw new Error(
                                    "LAB_DELIVERY_ERROR"
                                );
                            }

                            return "LAB_MESSAGE_ID";
                        }
                    })
                };
            }

            throw new Error("UNEXPECTED_MODULE");
        }
    });

    return {
        engine: module.exports
            .createNativePushEngine({ enabled }),

        messages,

        sdkCalls: () => sdkCalls
    };
}

test("Challenge delivery succeeds", async () => {

    const { engine, messages } = setup();

    const result = await engine.sendChallenge(
        TOKEN, ID, SECRET
    );

    assert.equal(result.ok, true);
    assert.equal(result.code, "CHALLENGE_SENT");
    assert.equal(messages.length, 1);
});

test("Challenge is data-only", async () => {

    const { engine, messages } = setup();

    await engine.sendChallenge(TOKEN, ID, SECRET);

    assert.equal(messages[0].notification, undefined);

    assert.equal(
        messages[0].android.notification,
        undefined
    );
});

test("Challenge payload is restricted", async () => {

    const { engine, messages } = setup();

    await engine.sendChallenge(TOKEN, ID, SECRET);

    const data = messages[0].data;

    assert.equal(data.type, "device_verification");
    assert.equal(data.version, "1");
    assert.equal(data.challengeId, ID);
    assert.equal(data.secret, SECRET);

    assert.equal(Object.keys(data).length, 4);
});

test("Challenge TTL is restricted", async () => {

    const { engine, messages } = setup();

    await engine.sendChallenge(TOKEN, ID, SECRET);

    assert.equal(messages[0].android.ttl, 60000);

    assert.equal(
        messages[0].android.priority,
        "normal"
    );
});

test("Disabled engine never reaches Firebase", async () => {

    const lab = setup(false);

    const result = await lab.engine.sendChallenge(
        TOKEN, ID, SECRET
    );

    assert.equal(result.ok, false);
    assert.equal(result.code, "FCM_DISABLED");
    assert.equal(lab.sdkCalls(), 0);
});

for (const [name, token, id, secret] of [
    ["Invalid token", "bad", ID, SECRET],
    ["Invalid challenge ID", TOKEN, "", SECRET],
    ["Invalid secret", TOKEN, ID, "short"],
    ["Object secret", TOKEN, ID, {}],
    ["Oversized secret", TOKEN, ID, "x".repeat(129)]
]) {

    test(name, async () => {

        const lab = setup();

        const result = await lab.engine.sendChallenge(
            token, id, secret
        );

        assert.equal(result.ok, false);
        assert.equal(result.code, "INVALID_CHALLENGE");
        assert.equal(lab.sdkCalls(), 0);
    });
}

test("FCM failure handled safely", async () => {

    const { engine } = setup(true, true);

    const result = await engine.sendChallenge(
        TOKEN, ID, SECRET
    );

    assert.equal(result.ok, false);

    assert.equal(
        result.code,
        "CHALLENGE_DELIVERY_FAILED"
    );
});

test("Response never exposes token or secret", async () => {

    const { engine } = setup();

    const result = await engine.sendChallenge(
        TOKEN, ID, SECRET
    );

    const json = JSON.stringify(result);

    assert.equal(json.includes(TOKEN), false);
    assert.equal(json.includes(SECRET), false);
    assert.equal(json.includes(ID), false);
});

test("Normal notification remains unchanged", async () => {

    const { engine, messages } = setup();

    const result = await engine.send(TOKEN);

    assert.equal(result.ok, true);

    assert.equal(
        messages[0].notification.title,
        "Livestream Pro"
    );

    assert.equal(
        messages[0].data.type,
        "notification"
    );
});

test("Challenge engine remains immutable", () => {

    const { engine } = setup();

    assert.equal(Object.isFrozen(engine), true);
});