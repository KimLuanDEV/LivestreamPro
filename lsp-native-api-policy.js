"use strict";

const VERSION = "1.0B.2.7C.3.8D.4";

const NATIVE_ORIGIN =
    "https://app.livestreampro.tv";

const EXACT_ROUTES = Object.freeze([
    "/api/all-users",
    "/api/inbox",
    "/api/deposit-history",
    "/api/virtual-live/rooms/Youtube1",
    "/api/virtual-live/rooms/Youtube2",
    "/api/virtual-live/rooms/Youtube3"
]);

const PARAMETER_ROUTES = Object.freeze([
    /^\/api\/me\/[a-zA-Z0-9_]{1,128}$/,
    /^\/api\/friends\/[a-zA-Z0-9_]{1,128}$/,
    /^\/api\/blocked\/[a-zA-Z0-9_]{1,128}$/
]);


function resolveRoute(pathname) {

    if (
        typeof pathname !== "string" ||
        pathname.length > 256 ||
        !pathname.startsWith("/api/") ||
        /[%\\?#\s]/.test(pathname)
    ) {
        return null;
    }

    const allowed =
        EXACT_ROUTES.includes(pathname) ||
        PARAMETER_ROUTES.some(
            pattern => pattern.test(pathname)
        );

    if (!allowed) {
        return null;
    }

    return Object.freeze({
        method: "GET",
        authenticated: true,
        contentType: null,
        headers: Object.freeze(["x-uid"])
    });
}

function isAllowedRequest(req, enabled) {

    if (
        enabled !== true ||
        !req ||
        req.headers?.origin !== NATIVE_ORIGIN
    ) {
        return false;
    }

    const policy = resolveRoute(req.path);

    return Boolean(
        policy &&
        req.method === policy.method
    );
}

module.exports = Object.freeze({
    VERSION,
    NATIVE_ORIGIN,
    resolveRoute,
    isAllowedRequest
});