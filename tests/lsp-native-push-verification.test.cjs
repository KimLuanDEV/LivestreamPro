"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
    createNativePushStore
} = require("../lsp-native-push-store");

const {
    createNativePushChallenge
} = require("../lsp-native-push-challenge");

const {
    createNativePushApi
} = require("../lsp-native-push-api");

const TOKEN = "T".repeat(128);

const A = Object.freeze({
    uid: "10001",
    sessionId: "a".repeat(64),
    expiresAt: Date.now() + 3600000
});

const B = Object.freeze({
    uid: "10002",
    sessionId: "b".repeat(64),
    expiresAt: Date.now() + 3600000
});

function setup() {

    const store = createNativePushStore();

    const challenge =
        createNativePushChallenge();

    let validSession = true;
    let deliveryOK = true;
    let deliveryHook = null;

    const messages = [];

    const api = createNativePushApi({

        enabled: true,

        store,

        challenge,

        verifySession() {
            return validSession;
        },

        engine: {

            async sendChallenge(
                token, id, secret
            ) {

                messages.push({
                    token,
                    challengeId: id,
                    secret
                });

                if (deliveryHook) {
                    await deliveryHook();
                }

                return { ok: deliveryOK };
            }
        }
    });

    async function request(
        operation,
        auth,
        body
    ) {

        const req = {
            method: "POST",
            path: "/api/native-push/" + operation,
            headers: {
                origin:
                    "https://app.livestreampro.tv",
                "content-type":
                    "application/json"
            },
            is: () => true,
            auth,
            body
        };

        const res = {

            statusCode: 200,

            setHeader() {
    return this;
},

set() {
    return this;
},

            status(code) {
                this.statusCode = code;
                return this;
            },

            json(data) {
                this.body = data;
                return this;
            }
        };

        await api[operation](req, res);

        return res;
    }

    async function issue(auth = A) {

        const response = await request(
            "register",
            auth,
            { token: TOKEN }
        );

        assert.equal(response.statusCode, 202);

        const message = messages.at(-1);

        assert.equal(
            response.body.challengeId,
            message.challengeId
        );

        assert.equal(
            response.body.secret,
            undefined
        );

        assert.equal(
            response.body.token,
            undefined
        );

        return message;
    }

    return {
        store,
        challenge,
        request,
        issue,
        messages,

        invalidateSession() {
            validSession = false;
        },

        failDelivery() {
            deliveryOK = false;
        },

        onDelivery(fn) {
            deliveryHook = fn;
        }
    };
}

test("Challenge issue does not bind token", async () => {

    const s = setup();

    await s.issue();

    assert.equal(s.store.size(), 0);
});

test("Verified challenge binds token", async () => {

    const s = setup();

    const proof = await s.issue();

    const r = await s.request(
        "register", A, proof
    );

    assert.equal(r.statusCode, 200);
    assert.equal(r.body.code, "DEVICE_REGISTERED");
    assert.equal(s.store.list(A.uid).length, 1);
});

test("Challenge replay denied", async () => {

    const s = setup();

    const proof = await s.issue();

    await s.request("register", A, proof);

    const r = await s.request(
        "register", A, proof
    );

    assert.equal(r.statusCode, 403);
});

test("Foreign account cannot verify", async () => {

    const s = setup();

    const proof = await s.issue();

    const r = await s.request(
        "register", B, proof
    );

    assert.equal(r.statusCode, 403);
    assert.equal(s.store.size(), 0);
});

test("Foreign session cannot verify", async () => {

    const s = setup();

    const proof = await s.issue();

    const r = await s.request(
        "register",
        {
            uid: A.uid,
            sessionId: B.sessionId
        },
        proof
    );

    assert.equal(r.statusCode, 403);
});

test("Invalid secret cannot bind", async () => {

    const s = setup();

    const proof = await s.issue();

    const r = await s.request(
        "register",
        A,
        {
            ...proof,
            secret: "0".repeat(64)
        }
    );

    assert.equal(r.statusCode, 403);
    assert.equal(s.store.size(), 0);
});

test("Revoked session cannot bind", async () => {

    const s = setup();

    const proof = await s.issue();

    s.invalidateSession();

    const r = await s.request(
        "register", A, proof
    );

    assert.equal(r.statusCode, 401);
    assert.equal(s.store.size(), 0);
});

test("FCM failure cancels challenge", async () => {

    const s = setup();

    s.failDelivery();

    const r = await s.request(
        "register", A, { token: TOKEN }
    );

    assert.equal(r.statusCode, 503);
    assert.equal(s.challenge.size(), 0);
    assert.equal(s.store.size(), 0);
});

test("Unregister invalidates pending proof", async () => {

    const s = setup();

    const proof = await s.issue();

    await s.request(
        "unregister", A, { token: TOKEN }
    );

    const r = await s.request(
        "register", A, proof
    );

    assert.equal(r.statusCode, 403);
});

test("Account revocation invalidates proof", async () => {

    const s = setup();

    const proof = await s.issue();

    s.challenge.revokeAccount(A.uid);

    const r = await s.request(
        "register", A, proof
    );

    assert.equal(r.statusCode, 403);
});

test("Revocation during FCM delivery", async () => {

    const s = setup();

    s.onDelivery(() => {
        s.challenge.revokeAccount(A.uid);
    });

    const r = await s.request(
        "register", A, { token: TOKEN }
    );

    assert.equal(r.statusCode, 503);
    assert.equal(s.challenge.size(), 0);
});

test("Session invalidated during FCM delivery", async () => {

    const s = setup();

    s.onDelivery(() => {
        s.invalidateSession();
    });

    const r = await s.request(
        "register", A, { token: TOKEN }
    );

    assert.equal(r.statusCode, 503);
    assert.equal(s.challenge.size(), 0);
});

test("Token transfer invalidates older proof", async () => {

    const s = setup();

    const oldProof = await s.issue(A);
    const newProof = await s.issue(B);

    const bound = await s.request(
        "register", B, newProof
    );

    assert.equal(bound.statusCode, 200);

    const stale = await s.request(
        "register", A, oldProof
    );

    assert.equal(stale.statusCode, 403);
    assert.equal(s.store.list(A.uid).length, 0);
    assert.equal(s.store.list(B.uid).length, 1);
});

test("Foreign unregister preserves proof", async () => {

    const s = setup();

    const proof = await s.issue(A);

    await s.request(
        "unregister", B, { token: TOKEN }
    );

    const r = await s.request(
        "register", A, proof
    );

    assert.equal(r.statusCode, 200);
});

test("Unregister during FCM delivery", async () => {

    const s = setup();

    s.onDelivery(async () => {

        await s.request(
            "unregister",
            A,
            { token: TOKEN }
        );
    });

    const r = await s.request(
        "register", A, { token: TOKEN }
    );

    assert.equal(r.statusCode, 503);
    assert.equal(s.challenge.size(), 0);
});