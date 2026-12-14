"use strict";

const {
    isValidToken
} = require("./lsp-native-push-engine");

const VERSION = "1.0B.6.5D.5B.1";

const MAX_DEVICES_PER_USER = 10;
const MAX_TOTAL_DEVICES = 50000;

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

function createNativePushStore(options = {}) {

    const records = new Map();

    const now = typeof options.now === "function"
        ? options.now
        : Date.now;

    function cleanupExpired() {

        let removed = 0;

        const ts = now();

        for (const [token, record] of records) {

            if (
                ts - record.updatedAt >= TOKEN_TTL_MS ||
ts >= record.expiresAt
            ) {
                records.delete(token);
                removed++;
            }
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
typeof authVersion !== "string" ||
!authVersion ||
authVersion.length > 128 ||
!Number.isSafeInteger(expiresAt) ||
expiresAt <= now()
        ) {
            return {
                ok: false,
                code: "INVALID_BINDING"
            };
        }

        cleanupExpired();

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

        // Một token chỉ thuộc một tài khoản.
        records.set(token, record);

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

        const current = records.get(token);

        if (
            current &&
            current.uid === uid &&
            current.sessionId === sessionId
        ) {
            records.delete(token);
        }

        return { ok: true };
    }

    function list(uid) {

        if (!validUid(uid)) return [];

        cleanupExpired();

        return [...records.values()]
            .filter(record => record.uid === uid);
    }

function isCurrent(record) {

    const ts = now();

    return Boolean(
        record &&
        records.get(record.token) === record &&
        ts < record.expiresAt &&
        ts - record.updatedAt < TOKEN_TTL_MS
    );
}

    function removeIfCurrent(record) {

        if (!isCurrent(record)) return false;

        return records.delete(record.token);
    }

    function revokeAccount(uid) {

        let removed = 0;

        for (const [token, record] of records) {

            if (record.uid === uid) {

                records.delete(token);
                removed++;
            }
        }

        return removed;
    }

    function size() {

        cleanupExpired();

        return records.size;
    }

    return Object.freeze({
        version: VERSION,
        bind,
        unbind,
        list,
        isCurrent,
        removeIfCurrent,
        revokeAccount,
        cleanupExpired,
        size
    });
}

module.exports = Object.freeze({
    VERSION,
    MAX_DEVICES_PER_USER,
    MAX_TOTAL_DEVICES,
    TOKEN_TTL_MS,
    createNativePushStore
});