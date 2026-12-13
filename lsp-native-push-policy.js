"use strict";

const {
    isValidToken
} = require("./lsp-native-push-engine");

const VERSION = "1.0B.6.5D.4C";

const NATIVE_ORIGIN =
    "https://app.livestreampro.tv";

const ROUTES = new Map([
    ["/api/native-push/register", "POST"],
    ["/api/native-push/unregister", "POST"]
]);

function resolveRoute(path) {

    return ROUTES.get(path) || null;
}

function isAllowedRequest(req, enabled) {

    return Boolean(
        enabled === true &&
        req?.headers?.origin === NATIVE_ORIGIN &&
        req.method === "POST" &&
        resolveRoute(req.path) === req.method &&
        typeof req.is === "function" &&
        req.is("application/json")
    );
}

function validateBody(body) {

    if (
        !body ||
        typeof body !== "object" ||
        Array.isArray(body)
    ) {
        return false;
    }

    const keys = Object.keys(body);

    return (
        keys.length === 1 &&
        keys[0] === "token" &&
        isValidToken(body.token)
    );
}


function validateVerificationBody(body) {

    if (
        !body ||
        typeof body !== "object" ||
        Array.isArray(body)
    ) {
        return false;
    }

    const keys = Object.keys(body).sort();

    return (
        keys.length === 3 &&
        keys[0] === "challengeId" &&
        keys[1] === "secret" &&
        keys[2] === "token" &&

        isValidToken(body.token) &&

        typeof body.challengeId === "string" &&
        /^[a-f0-9]{32}$/.test(body.challengeId) &&

        typeof body.secret === "string" &&
        /^[a-f0-9]{64}$/.test(body.secret)
    );
}

function validateIdentity(auth) {

    return Boolean(
        auth &&
        typeof auth.uid === "string" &&
        /^[A-Za-z0-9_.-]{1,128}$/.test(auth.uid) &&
        auth.uid !== "guest" &&
        typeof auth.sessionId === "string" &&
        /^[a-f0-9]{64}$/.test(auth.sessionId)
    );
}

module.exports = Object.freeze({
    VERSION,
    NATIVE_ORIGIN,
    resolveRoute,
    isAllowedRequest,
    validateBody,
    validateVerificationBody,
    validateIdentity
});