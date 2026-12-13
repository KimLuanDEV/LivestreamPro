"use strict";

const VERSION = "1.0B.2.7C.3.6B.1";

const NATIVE_ORIGIN = "https://app.livestreampro.tv";

function policy(authenticated, contentType, self = false) {

    return Object.freeze({
        authenticated,
        contentType,
        self
    });
}

const ROUTES = Object.freeze({

    "POST /api/register-device":
        policy(false, null),

    "POST /api/register":
        policy(false, "application/json"),

    "POST /api/auth/logout-all":
        policy(true, null),

    "POST /api/change-password":
        policy(true, "application/json", true),

    "POST /api/change-security-code":
        policy(true, "application/json"),

    "GET /api/account/delete-request":
        policy(true, null),

    "POST /api/account/delete-request":
        policy(true, "application/json")
});

function resolveRoute(pathname, method) {

    if (
        typeof pathname !== "string" ||
        typeof method !== "string"
    ) {
        return null;
    }

    const key = method + " " + pathname;

    return Object.hasOwn(ROUTES, key)
        ? ROUTES[key]
        : null;
}

function isAllowedRequest(req, enabled) {

    if (
        enabled !== true ||
        req?.headers?.origin !== NATIVE_ORIGIN
    ) {
        return false;
    }

    const route = resolveRoute(
        req.path,
        req.method
    );

    if (!route) return false;

    if (route.contentType) {

        return typeof req.is === "function" &&
            Boolean(req.is(route.contentType));
    }

    return true;
}

function isScopedWriteRequest(req, enabled) {

    return req?.method === "POST" &&
        isAllowedRequest(req, enabled);
}

function isRegistrationRequest(req, enabled) {

    return (
        req?.method === "POST" &&
        (
            req.path === "/api/register-device" ||
            req.path === "/api/register"
        ) &&
        isAllowedRequest(req, enabled)
    );
}

function isSelfPasswordRequest(req) {

    return (
        req?.method === "POST" &&
        req.path === "/api/change-password" &&
        typeof req.auth?.uid === "string" &&
        req.auth.uid.length > 0 &&
        typeof req.body?.username === "string" &&
        req.body.username === req.auth.uid
    );
}

module.exports = Object.freeze({
    VERSION,
    NATIVE_ORIGIN,
    resolveRoute,
    isAllowedRequest,
    isScopedWriteRequest,
    isRegistrationRequest,
    isSelfPasswordRequest
});