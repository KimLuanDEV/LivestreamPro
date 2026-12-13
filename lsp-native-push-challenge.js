"use strict";

const crypto = require("node:crypto");

const policy = require("./lsp-native-push-policy");

const VERSION = "1.0B.6.5D.4A";

const TTL_MS = 120000;
const MAX_PENDING = 10000;
const MAX_PER_ACCOUNT = 5;

function createNativePushChallenge(options = {}) {

    const pending = new Map();

    const now = typeof options.now === "function"
        ? options.now
        : Date.now;

    function digest(value) {

        return crypto
            .createHash("sha256")
            .update(value)
            .digest("hex");
    }

    function cleanup() {

        const ts = now();

        for (const [id, record] of pending) {

            if (ts >= record.expiresAt) {
                pending.delete(id);
            }
        }
    }

    function issue(auth, token) {

        if (
            !policy.validateIdentity(auth) ||
            !policy.validateBody({ token })
        ) {
            return {
                ok: false,
                code: "INVALID_CHALLENGE_REQUEST"
            };
        }

        cleanup();

        const tokenHash = digest(token);

        let count = 0;

        for (const record of pending.values()) {

            if (record.uid === auth.uid) {
                count++;
            }
        }

        if (
            count >= MAX_PER_ACCOUNT ||
            pending.size >= MAX_PENDING
        ) {
            return {
                ok: false,
                code: "CHALLENGE_LIMIT"
            };
        }

        const id = crypto.randomBytes(16)
            .toString("hex");

        const secret = crypto.randomBytes(32)
            .toString("hex");

        pending.set(id, Object.freeze({
            uid: auth.uid,
            sessionId: auth.sessionId,
            tokenHash,
            secretHash: digest(secret),
            expiresAt: now() + TTL_MS
        }));

        // Internal server result only.
        // Never return secret in HTTP response.

        return Object.freeze({
            ok: true,
            id,
            secret
        });
    }

    function consume(auth, token, id, secret) {

        if (
            !policy.validateIdentity(auth) ||
            !policy.validateBody({ token }) ||
            typeof id !== "string" ||
            !/^[a-f0-9]{32}$/.test(id) ||
            typeof secret !== "string" ||
            !/^[a-f0-9]{64}$/.test(secret)
        ) {
            return false;
        }

        const record = pending.get(id);

        if (!record) return false;

        if (now() >= record.expiresAt) {

            pending.delete(id);

            return false;
        }

        if (
            record.uid !== auth.uid ||
            record.sessionId !== auth.sessionId ||
            record.tokenHash !== digest(token)
        ) {
            return false;
        }

        const valid = crypto.timingSafeEqual(
            Buffer.from(record.secretHash, "hex"),
            Buffer.from(digest(secret), "hex")
        );

        if (!valid) return false;

        pending.delete(id);

        return true;
    }

    function cancel(id) {

        return pending.delete(id);
    }

    function revokeAccount(uid) {

        let removed = 0;

        for (const [id, record] of pending) {

            if (record.uid === uid) {

                pending.delete(id);

                removed++;
            }
        }

        return removed;
    }



    function revokeBinding(auth, token) {

    if (
        !policy.validateIdentity(auth) ||
        !policy.validateBody({ token })
    ) {
        return 0;
    }

    const tokenHash = digest(token);

    let removed = 0;

    for (const [id, record] of pending) {

        if (
            record.uid === auth.uid &&
            record.sessionId === auth.sessionId &&
            record.tokenHash === tokenHash
        ) {

            pending.delete(id);

            removed++;
        }
    }

    return removed;
}



function revokeToken(token) {

    if (!policy.validateBody({ token })) {
        return 0;
    }

    const tokenHash = digest(token);

    let removed = 0;

    for (const [id, record] of pending) {

        if (record.tokenHash === tokenHash) {

            pending.delete(id);

            removed++;
        }
    }

    return removed;
}



function isPending(id) {

    cleanup();

    return pending.has(id);
}

    function size() {

        cleanup();

        return pending.size;
    }

    return Object.freeze({
        version: VERSION,
        issue,
        consume,
        cancel,
revokeAccount,
revokeBinding,
revokeToken,
isPending,
cleanup,
size
    });
}

module.exports = Object.freeze({
    VERSION,
    TTL_MS,
    MAX_PENDING,
    MAX_PER_ACCOUNT,
    createNativePushChallenge
});