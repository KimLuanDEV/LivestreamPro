"use strict";

const {
    isValidToken
} = require("./lsp-native-push-engine");

const VERSION = "1.0B.11.5C.4";

const MAX_DEVICES_PER_USER = 10;
const MAX_TOTAL_DEVICES = 5000;

const TOKEN_TTL_MS =
    30 * 24 * 60 * 60 * 1000;

function validUid(uid) {

    return (
        typeof uid === "string" &&
        /^[A-Za-z0-9_.-]{1,128}$/.test(uid) &&
        uid !== "guest"
    );
}

function validSession(sessionId) {

    return (
        typeof sessionId === "string" &&
        /^[a-f0-9]{64}$/.test(sessionId)
    );
}

function validAuthVersion(value) {

    return (
        typeof value === "string" &&
        value.length > 0 &&
        value.length <= 128
    );
}

function createNativePushStore(options = {}) {

    let records = new Map();

    let storageHealthy = true;

    const persistence = options.persistence || null;

    const now = typeof options.now === "function"
        ? options.now
        : Date.now;

    function expired(record, ts) {

        return (
            ts - record.updatedAt >= TOKEN_TTL_MS ||
            ts >= record.expiresAt
        );
    }

    function validRecord(record, ts) {

        return Boolean(
            record &&
            typeof record === "object" &&
            !Array.isArray(record) &&
            validUid(record.uid) &&
            validSession(record.sessionId) &&
            isValidToken(record.token) &&
            validAuthVersion(record.authVersion) &&
            Number.isSafeInteger(record.updatedAt) &&
            record.updatedAt >= 0 &&
            record.updatedAt <= ts &&
            Number.isSafeInteger(record.expiresAt) &&
            record.expiresAt > record.updatedAt
        );
    }

    function commit(next) {

        if (!storageHealthy) return false;

        try {

            if (persistence) {
                persistence.save([...next.values()]);
            }

            records = next;

            return true;

        } catch {

            storageHealthy = false;

            records.clear();

            console.error(
                "[NATIVE PUSH] STORAGE_WRITE_FAILED"
            );

            return false;
        }
    }

    function restore() {

        if (!persistence) return;

        const saved = persistence.load();

        if (
            !Array.isArray(saved) ||
            saved.length > MAX_TOTAL_DEVICES
        ) {
            throw new Error("INVALID_PUSH_DATABASE");
        }

        const ts = now();
        const seen = new Set();
        const counts = new Map();
        const restored = new Map();

        for (const record of saved) {

            if (
                !validRecord(record, ts) ||
                seen.has(record.token)
            ) {
                throw new Error("INVALID_PUSH_RECORD");
            }

            seen.add(record.token);

            if (expired(record, ts)) continue;

            const count =
                (counts.get(record.uid) || 0) + 1;

            if (count > MAX_DEVICES_PER_USER) {
                throw new Error("PUSH_DEVICE_LIMIT");
            }

            counts.set(record.uid, count);

            restored.set(
                record.token,
                Object.freeze({
                    uid: record.uid,
                    sessionId: record.sessionId,
                    token: record.token,
                    expiresAt: record.expiresAt,
                    authVersion: record.authVersion,
                    updatedAt: record.updatedAt
                })
            );
        }

        if (restored.size !== saved.length) {

            if (!commit(restored)) {
                throw new Error("PUSH_RESTORE_FAILED");
            }

        } else {

            records = restored;

        }
    }

    function cleanupExpired() {

        if (!storageHealthy) return 0;

        const ts = now();
        const next = new Map(records);

        let removed = 0;

        for (const [token, record] of next) {

            if (expired(record, ts)) {

                next.delete(token);
                removed++;

            }
        }

        if (removed && !commit(next)) {
            return 0;
        }

        return removed;
    }

    function bind(
        uid,
        sessionId,
        token,
        expiresAt,
        authVersion = "legacy"
    ) {

        if (
            !validUid(uid) ||
            !validSession(sessionId) ||
            !isValidToken(token) ||
            !validAuthVersion(authVersion) ||
            !Number.isSafeInteger(expiresAt) ||
            expiresAt <= now()
        ) {
            return {
                ok: false,
                code: "INVALID_BINDING"
            };
        }

        cleanupExpired();

        if (!storageHealthy) {

            return {
                ok: false,
                code: "STORAGE_UNAVAILABLE"
            };
        }

        const previous = records.get(token);

        const owned = [...records.values()]
            .filter(record =>
                record.uid === uid &&
                record.token !== token
            );

        if (owned.length >= MAX_DEVICES_PER_USER) {

            return {
                ok: false,
                code: "DEVICE_LIMIT"
            };
        }

        if (
            !previous &&
            records.size >= MAX_TOTAL_DEVICES
        ) {
            return {
                ok: false,
                code: "STORE_LIMIT"
            };
        }

        const reused = Boolean(
            previous &&
            previous.uid === uid &&
            previous.sessionId === sessionId
        );

        const record = Object.freeze({
            uid,
            sessionId,
            token,
            expiresAt,
            authVersion,
            updatedAt: now()
        });

        const next = new Map(records);

        next.set(token, record);

        if (!commit(next)) {

            return {
                ok: false,
                code: "STORAGE_UNAVAILABLE"
            };
        }

        return {
            ok: true,
            reused
        };
    }

    function unbind(uid, sessionId, token) {

        if (
            !validUid(uid) ||
            !validSession(sessionId) ||
            !isValidToken(token)
        ) {
            return {
                ok: false,
                code: "INVALID_BINDING"
            };
        }

        if (!storageHealthy) {

            return {
                ok: false,
                code: "STORAGE_UNAVAILABLE"
            };
        }

        const current = records.get(token);

        if (
            current &&
            current.uid === uid &&
            current.sessionId === sessionId
        ) {

            const next = new Map(records);

            next.delete(token);

            if (!commit(next)) {

                return {
                    ok: false,
                    code: "STORAGE_UNAVAILABLE"
                };
            }
        }

        return { ok: true };
    }

    function list(uid) {

        if (
            !storageHealthy ||
            !validUid(uid)
        ) return [];

        cleanupExpired();

        if (!storageHealthy) return [];

        return [...records.values()]
            .filter(record => record.uid === uid);
    }

    function isCurrent(record) {

        return Boolean(
            storageHealthy &&
            record &&
            records.get(record.token) === record &&
            !expired(record, now())
        );
    }

    function removeIfCurrent(record) {

        if (!isCurrent(record)) return false;

        const next = new Map(records);

        next.delete(record.token);

        return commit(next);
    }

    function revokeAccount(uid) {

        if (!storageHealthy) {

            throw new Error(
                "PUSH_STORAGE_UNAVAILABLE"
            );
        }

        const next = new Map(records);

        let removed = 0;

        for (const [token, record] of next) {

            if (record.uid === uid) {

                next.delete(token);
                removed++;

            }
        }

        if (removed && !commit(next)) {

            throw new Error(
                "PUSH_REVOCATION_FAILED"
            );
        }

        return removed;
    }

    function size() {

        cleanupExpired();

        return storageHealthy
            ? records.size
            : 0;
    }

function isHealthy() {

    return storageHealthy;
}

function sealForShutdown() {

    const wasHealthy = storageHealthy;

    storageHealthy = false;

    records.clear();

    return wasHealthy;
}

    restore();

    return Object.freeze({
        version: VERSION,
        bind,
        unbind,
        list,
        isCurrent,
        removeIfCurrent,
        revokeAccount,
        cleanupExpired,
size,
isHealthy,
sealForShutdown
    });
}

module.exports = Object.freeze({
    VERSION,
    MAX_DEVICES_PER_USER,
    MAX_TOTAL_DEVICES,
    TOKEN_TTL_MS,
    createNativePushStore
});