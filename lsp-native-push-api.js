"use strict";

const policy = require("./lsp-native-push-policy");

const VERSION = "1.0B.11.5C.5C";

function createNativePushApi(options = {}) {

   const store = options.store;
const enabled = options.enabled === true;

const challenge = options.challenge;
const engine = options.engine;

const verifySession =
    typeof options.verifySession === "function"
        ? options.verifySession
        : () => false;

const verificationReady = Boolean(
    challenge &&
    typeof challenge.issue === "function" &&
    typeof challenge.consume === "function" &&
    typeof challenge.cancel === "function" &&
typeof challenge.revokeBinding === "function" &&
typeof challenge.revokeToken === "function" &&
typeof challenge.isPending === "function" &&
    engine &&
    typeof engine.sendChallenge === "function"
);

    if (
        !store ||
        typeof store.bind !== "function" ||
        typeof store.unbind !== "function"
    ) {
        throw new Error("NATIVE_PUSH_STORE_REQUIRED");
    }

    const limits = new Map();

    const WINDOW_MS = 60000;
    const MAX_REQUESTS = 15;
    const MAX_ACTORS = 50000;

    function allowRequest(uid) {

        const now = Date.now();

        let entry = limits.get(uid);

        if (!entry || now >= entry.expiresAt) {

            if (limits.size >= MAX_ACTORS) {

                for (const [key, value] of limits) {

                    if (now >= value.expiresAt) {
                        limits.delete(key);
                    }
                }

                if (limits.size >= MAX_ACTORS) {
                    return false;
                }
            }

            entry = {
                count: 0,
                expiresAt: now + WINDOW_MS
            };

            limits.set(uid, entry);
        }

        if (entry.count >= MAX_REQUESTS) {
            return false;
        }

        entry.count++;

        return true;
    }

    function reject(res, status, code) {

        return res.status(status).json({
            ok: false,
            code
        });
    }

    function handle(req, res, operation) {

        res.set("Cache-Control", "no-store");

        if (!policy.isAllowedRequest(req, enabled)) {

            return reject(
                res, 403, "NATIVE_PUSH_DENIED"
            );
        }

        if (!policy.validateIdentity(req.auth)) {

            return reject(
                res, 401, "AUTH_REQUIRED"
            );
        }

        const { uid, sessionId } = req.auth;

        if (!allowRequest(uid)) {

            return reject(
                res, 429, "RATE_LIMIT"
            );
        }

        const isVerification =
    operation === "register" &&
    policy.validateVerificationBody(req.body);

if (
    !policy.validateBody(req.body) &&
    !isVerification
) {

            return reject(
                res, 400, "INVALID_PAYLOAD"
            );
        }

const token = req.body.token;

try {

    if (
        typeof store.isHealthy === "function" &&
        !store.isHealthy()
    ) {

        return reject(
            res,
            503,
            "NATIVE_PUSH_UNAVAILABLE"
        );
    }

if (operation === "register") {

    if (!verificationReady) {

        return reject(
            res,
            503,
            "DEVICE_VERIFICATION_PENDING"
        );
    }

    if (verifySession(req) !== true) {

        return reject(
            res, 401, "AUTH_REQUIRED"
        );
    }

    if (isVerification) {

        const verified = challenge.consume(
            req.auth,
            token,
            req.body.challengeId,
            req.body.secret
        );

        if (!verified) {

            return reject(
                res, 403,
                "DEVICE_VERIFICATION_FAILED"
            );
        }

const result = store.bind(
    uid,
    sessionId,
    token,
    req.auth.expiresAt,
    req.auth.sessionVersion || "legacy"
);

if (!result.ok) {

    if (result.code === "STORAGE_UNAVAILABLE") {

        return reject(
            res, 503, "NATIVE_PUSH_UNAVAILABLE"
        );
    }

    return reject(
        res, 409, "DEVICE_BIND_FAILED"
    );
}
challenge.revokeToken(token);

return res.json({
    ok: true,
    code: "DEVICE_REGISTERED"
});
    }

    const issued = challenge.issue(
        req.auth,
        token
    );

    if (!issued.ok) {

        return reject(
            res, 429, "CHALLENGE_LIMIT"
        );
    }

    return Promise.resolve()
        .then(() => engine.sendChallenge(
            token,
            issued.id,
            issued.secret
        ))
        .then(result => {

if (
    !result?.ok ||
    !challenge.isPending(issued.id) ||
    verifySession(req) !== true
) {

                challenge.cancel(issued.id);

                return reject(
                    res, 503,
                    "CHALLENGE_UNAVAILABLE"
                );
            }

            return res.status(202).json({
                ok: true,
                code: "CHALLENGE_SENT",
                challengeId: issued.id
            });
        })
        .catch(() => {

            challenge.cancel(issued.id);

            return reject(
                res, 503,
                "CHALLENGE_UNAVAILABLE"
            );
        });
}

if (verificationReady) {

    challenge.revokeBinding(
        req.auth,
        token
    );
}

const result = store.unbind(
    uid,
    sessionId,
    token
);

if (!result.ok) {

    if (result.code === "STORAGE_UNAVAILABLE") {

        return reject(
            res, 503, "NATIVE_PUSH_UNAVAILABLE"
        );
    }

    return reject(
        res, 400, "UNBIND_FAILED"
    );
}

            return res.json({ ok: true });

        } catch {

            return reject(
                res, 503, "NATIVE_PUSH_UNAVAILABLE"
            );
        }
    }

    return Object.freeze({

        version: VERSION,

        register(req, res) {
            return handle(req, res, "register");
        },

        unregister(req, res) {
            return handle(req, res, "unregister");
        }
    });
}

module.exports = Object.freeze({
    VERSION,
    createNativePushApi
});