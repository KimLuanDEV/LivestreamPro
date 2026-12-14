"use strict";

const VERSION = "1.0B.2.7C.3.8D.4";

const NATIVE_ORIGIN =
    "https://app.livestreampro.tv";

const EXACT_ROUTES = Object.freeze([
    "/api/all-users",
    "/api/inbox",
    "/api/deposit-history",
    "/api/withdraw-history",
    "/api/profile/bank-default",
    "/api/diamonds/convert/state",
    "/api/topup-agents",
    "/api/card-topup/packages",
    "/api/virtual-live/rooms/Youtube1",
    "/api/virtual-live/rooms/Youtube2",
    "/api/virtual-live/rooms/Youtube3",
    "/api/market",
    "/api/spirit/state"
]);
const PARAMETER_ROUTES = Object.freeze([
    /^\/api\/me\/[a-zA-Z0-9_]{1,128}$/,
    /^\/api\/friends\/[a-zA-Z0-9_]{1,128}$/,
    /^\/api\/blocked\/[a-zA-Z0-9_]{1,128}$/,
    /^\/api\/market\/booth\/[1-9][0-9]{0,8}$/,
    /^\/api\/card-topup\/status\/LSP[A-F0-9]{20}$/
]);


const MARKET_POST_ROUTES = Object.freeze([
    "/api/market/rent",
    "/api/market/extend",
    "/api/market/product/add",
    "/api/market/product/update",
    "/api/market/product/delete",
    "/api/market/product/buy",
    "/api/market/order/cancel",
    "/api/market/order/contact",
    "/api/market/order/done",
    "/api/market/order/hide",
    "/api/market/order/received",
    "/api/market/order/dispute"
]);


const SPIRIT_POST_ROUTES = Object.freeze([
    "/api/spirit/buy",
    "/api/spirit/care",
    "/api/spirit/release",
    "/api/spirit/receipts"
]);


const MARKET_TRANSACTION_ROUTES = Object.freeze([
    "/api/market/rent",
    "/api/market/extend",
    "/api/market/product/buy"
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

/* ==========================================
   NATIVE WITHDRAW API V1.0
========================================== */

if (
    pathname === "/api/withdraw-request" ||
    pathname === "/api/diamonds/convert"
) {
    return Object.freeze({
        method: "POST",
        authenticated: true,
        contentType: "application/json",
        headers: Object.freeze([
            "content-type",
            "x-uid"
        ])
    });
}


    if (pathname === "/api/card-topup/create") {

    return Object.freeze({
        method: "POST",
        authenticated: true,
        contentType: "application/json",
        headers: Object.freeze([
            "content-type",
            "x-uid"
        ])
    });

}



if (pathname === "/api/w8share/sfu-token") {

    return Object.freeze({
        method: "POST",
        authenticated: true,
        contentType: "application/json",
        headers: Object.freeze([
            "content-type",
            "x-uid"
        ])
    });

}



if (SPIRIT_POST_ROUTES.includes(pathname)) {

    return Object.freeze({
        method: "POST",
        authenticated: true,
        contentType: "application/json",
        headers: Object.freeze([
            "content-type",
            "x-uid"
        ])
    });

}


    if (MARKET_POST_ROUTES.includes(pathname)) {

    const transaction =
        MARKET_TRANSACTION_ROUTES.includes(pathname);

    return Object.freeze({
        method: "POST",
        authenticated: true,
        contentType: "application/json",
        headers: Object.freeze(
            transaction
                ? [
                    "content-type",
                    "x-uid",
                    "x-market-actor",
                    "x-market-request-id"
                ]
                : [
                    "content-type",
                    "x-uid"
                ]
        )
    });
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


function isScopedWriteRequest(req, enabled) {

    if (
        req?.method !== "POST" ||
        !isAllowedRequest(req, enabled)
    ) {
        return false;
    }

    const policy = resolveRoute(req.path);

    return (
        policy?.authenticated === true &&
        policy.contentType === "application/json" &&
        typeof req.is === "function" &&
        Boolean(req.is("application/json"))
    );
}

module.exports = Object.freeze({
    VERSION,
    NATIVE_ORIGIN,
resolveRoute,
isAllowedRequest,
isScopedWriteRequest
});