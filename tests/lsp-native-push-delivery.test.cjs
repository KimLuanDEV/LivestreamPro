"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync(
    require.resolve("../lsp-native-push-engine"),
    "utf8"
);

const TOKEN = "FCM_TEST_TOKEN_1234567890";

function createLab(errorCode = null) {

    const sent = [];
    const apps = [];

    let initCount = 0;
    let messagingCount = 0;

    const sandbox = {

        module: { exports: {} },

        process: {
            env: {
                LSP_FIREBASE_SERVICE_ACCOUNT_JSON:
                    JSON.stringify({
                        type: "service_account",
                        project_id: "lab-project",
                        client_email: "lab@example.invalid",
                        private_key: "LAB_ONLY"
                    })
            }
        },

        require(name) {

            if (name === "firebase-admin/app") {

                return {

                    getApps: () => apps,

                    cert: value => value,

                    initializeApp(options, name) {

                        initCount++;

                        const app = { name };

                        apps.push(app);

                        return app;
                    }
                };
            }

            if (name === "firebase-admin/messaging") {

                return {

                    getMessaging() {

                        messagingCount++;

                        return {

                            async send(message) {

                                sent.push(
                                    JSON.parse(
                                        JSON.stringify(message)
                                    )
                                );

                                if (errorCode) {

                                    throw Object.assign(
                                        new Error("LAB_ERROR"),
                                        { code: errorCode }
                                    );
                                }

                                return "LAB_MESSAGE_ID";
                            }
                        };
                    }
                };
            }

            throw new Error("UNEXPECTED_MODULE");
        }
    };

    vm.runInNewContext(source, sandbox);

    const engine =
        sandbox.module.exports.createNativePushEngine({
            enabled: true
        });

    return {
        engine,
        sent,
        getInitCount: () => initCount,
        getMessagingCount: () => messagingCount
    };
}

test("Successful FCM delivery", async () => {

    const lab = createLab();

    const result = await lab.engine.send(TOKEN);

    assert.equal(result.ok, true);
    assert.equal(result.code, "FCM_SENT");
    assert.equal(result.removeToken, false);
    assert.equal(lab.sent.length, 1);
    assert.equal(lab.sent[0].token, TOKEN);
});

test("Firebase initialization reused", async () => {

    const lab = createLab();

    await lab.engine.send(TOKEN);
    await lab.engine.send(TOKEN);

    assert.equal(lab.getInitCount(), 1);
    assert.equal(lab.getMessagingCount(), 1);
    assert.equal(lab.sent.length, 2);
});

test("Generic notification only", async () => {

    const lab = createLab();

    await lab.engine.send(TOKEN);

    assert.deepEqual(lab.sent[0].notification, {
        title: "Livestream Pro",
        body: "You have a new notification."
    });
});

test("Restricted notification data", async () => {

    const lab = createLab();

    await lab.engine.send(TOKEN, {
        uid: "PRIVATE_UID",
        password: "PRIVATE_PASSWORD",
        body: "PRIVATE_MESSAGE"
    });

    assert.deepEqual(lab.sent[0].data, {
        type: "notification",
        version: "1"
    });

    assert.equal(
        JSON.stringify(lab.sent[0]).includes("PRIVATE_"),
        false
    );
});

test("Android TTL restricted", async () => {

    const lab = createLab();

    await lab.engine.send(TOKEN);

    assert.equal(lab.sent[0].android.ttl, 60000);
});

test("Private lock screen visibility", async () => {

    const lab = createLab();

    await lab.engine.send(TOKEN);

    assert.equal(
        lab.sent[0].android.notification.visibility,
        "private"
    );
});

test("Notification replacement tag", async () => {

    const lab = createLab();

    await lab.engine.send(TOKEN);

    assert.equal(
        lab.sent[0].android.notification.tag,
        "lsp-notification"
    );
});

for (const code of [
    "messaging/registration-token-not-registered",
    "messaging/invalid-registration-token"
]) {

    test("Expired token: " + code, async () => {

        const lab = createLab(code);

        const result = await lab.engine.send(TOKEN);

        assert.equal(result.ok, false);
        assert.equal(result.removeToken, true);
        assert.equal(result.code, "FCM_TOKEN_EXPIRED");
    });
}

for (const code of [
    "messaging/server-unavailable",
    "messaging/internal-error",
    "messaging/mismatched-credential",
    "messaging/message-rate-exceeded",
    "messaging/authentication-error"
]) {

    test("Preserve token: " + code, async () => {

        const lab = createLab(code);

        const result = await lab.engine.send(TOKEN);

        assert.equal(result.ok, false);
        assert.equal(result.removeToken, false);
        assert.equal(result.code, "FCM_DELIVERY_FAILED");
        assert.equal(lab.sent.length, 1);
    });
}

test("Invalid token never reaches Firebase", async () => {

    const lab = createLab();

    const result = await lab.engine.send("invalid");

    assert.equal(result.ok, false);
    assert.equal(lab.getInitCount(), 0);
    assert.equal(lab.sent.length, 0);
});

test("No credentials or token in result", async () => {

    const lab = createLab();

    const result = await lab.engine.send(TOKEN);

    const output = JSON.stringify(result);

    assert.equal(output.includes(TOKEN), false);
    assert.equal(output.includes("LAB_ONLY"), false);
    assert.equal(output.includes("LAB_MESSAGE_ID"), false);
});