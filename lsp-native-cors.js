
"use strict";

const nativeApiPolicy = require(
    "./lsp-native-api-policy"
);

const nativeAccountPolicy = require(
    "./lsp-native-account-policy"
);

const nativeUploadPolicy = require(
    "./lsp-native-upload-policy"
);


const nativePushPolicy = require(
    "./lsp-native-push-policy"
);

const NATIVE_ORIGIN =
    "https://app.livestreampro.tv";

const ROUTES = new Map([
    ["/api/prelogin", "POST"],
    ["/api/login", "POST"],
    ["/api/check-trusted", "POST"],
    ["/api/push-current-account", "GET"]
]);

const SFU_ROUTES = new Map([
    ["/api/sfu/token", "POST"],
    ["/api/sfu/pk-token", "POST"]
]);

function isNativeSfuRequest(req, enabled) {

    return (
        enabled === true &&
        req.headers.origin === NATIVE_ORIGIN &&
        req.method === "POST" &&
        SFU_ROUTES.has(req.path) &&
        Boolean(req.is("application/json"))
    );
}

/* ==========================================
   NATIVE FIREWALL ROUTE POLICY V1.0
========================================== */

function isScopedNativeOrigin(req, options = {}) {

    if (
        options.authEnabled !== true ||
        req.headers.origin !== NATIVE_ORIGIN
    ) {
        return false;
    }

    const method =
        req.method === "OPTIONS"
            ? req.headers["access-control-request-method"]
            : req.method;

 const path = req.path;

/* NATIVE PUSH FIREWALL V1.0 */

const pushMethod =
    nativePushPolicy.resolveRoute(path);

if (pushMethod) {

    return (
        options.pushEnabled === true &&
        pushMethod === method
    );
}

    if (ROUTES.has(path)) {
        return ROUTES.get(path) === method;
    }

    if (SFU_ROUTES.has(path)) {
        return (
            options.sfuEnabled === true &&
            SFU_ROUTES.get(path) === method
        );
    }

    const uploadPolicy =
        nativeUploadPolicy.resolveRoute(path);

    if (uploadPolicy) {
        return (
            options.uploadEnabled === true &&
            method === "POST"
        );
    }

    const accountPolicy =
        nativeAccountPolicy.resolveRoute(path, method);

    if (accountPolicy) {
        return options.accountEnabled === true;
    }

    const apiPolicy =
        nativeApiPolicy.resolveRoute(path);

    if (apiPolicy) {
        return (
            options.apiEnabled === true &&
            apiPolicy.method === method
        );
    }

    return false;
}

function createNativeCors(options = {}) {

   const routes = new Map(ROUTES);

/* NATIVE PUSH CORS V1.0 */

if (options.pushEnabled === true) {

    routes.set(
        "/api/native-push/register",
        "POST"
    );

    routes.set(
        "/api/native-push/unregister",
        "POST"
    );
}

    if (options.sfuEnabled === true) {
        for (const [path, method] of SFU_ROUTES) {
            routes.set(path, method);
        }
    }

        return function nativeCors(req, res, next) {

        /* ==========================================
           NATIVE UPLOAD CORS V1.0
        ========================================== */

        const uploadPolicy =
            nativeUploadPolicy.resolveRoute(req.path);

        if (uploadPolicy) {

            res.vary("Origin");

            if (req.headers.origin === NATIVE_ORIGIN) {

                res.setHeader("Cache-Control", "no-store");

                if (options.uploadEnabled !== true) {

                    return res.status(403).json({
                        ok: false,
                        error: "NATIVE_UPLOAD_DISABLED"
                    });
                }

                if (req.method === "OPTIONS") {

                    res.vary("Access-Control-Request-Method");
                    res.vary("Access-Control-Request-Headers");

                    const requestedMethod =
                        req.headers["access-control-request-method"];

                    const requestedHeaders = String(
                        req.headers["access-control-request-headers"] || ""
                    )
                        .split(",")
                        .map(value => value.trim().toLowerCase())
                        .filter(Boolean);

                    if (
                        requestedMethod !== "POST" ||
                        requestedHeaders.some(
                            header => !uploadPolicy.headers.includes(header)
                        )
                    ) {
                        return res.sendStatus(403);
                    }

                } else if (req.method !== "POST") {

                    return res.status(405).json({
                        ok: false,
                        error: "NATIVE_METHOD_DENIED"
                    });
                }

                res.setHeader(
                    "Access-Control-Allow-Origin",
                    NATIVE_ORIGIN
                );

                res.setHeader(
                    "Access-Control-Allow-Credentials",
                    "true"
                );

                if (req.method === "OPTIONS") {

                    res.setHeader(
                        "Access-Control-Allow-Methods",
                        "POST"
                    );

                    res.setHeader(
                        "Access-Control-Allow-Headers",
                        uploadPolicy.headers.join(", ")
                    );

                    res.setHeader(
                        "Access-Control-Max-Age",
                        "300"
                    );

                    return res.status(204).end();
                }

                if (
                    !nativeUploadPolicy.isAllowedRequest(
                        req,
                        options.uploadEnabled
                    )
                ) {

                    return res.status(415).json({
                        ok: false,
                        error: "NATIVE_CONTENT_TYPE_DENIED"
                    });
                }

                if (typeof options.requireAuth !== "function") {

                    return res.status(503).json({
                        ok: false,
                        error: "NATIVE_AUTH_UNAVAILABLE"
                    });
                }

                return options.requireAuth(req, res, next);
            }
        }

    /* ==========================================
       NATIVE ACCOUNT CORS V1.0
    ========================================== */

    const accountMethod =
        req.method === "OPTIONS"
            ? req.headers["access-control-request-method"]
            : req.method;

    const accountPolicy =
        options.accountEnabled === true
            ? nativeAccountPolicy.resolveRoute(
                req.path,
                accountMethod
            )
            : null;

    if (
        nativeAccountPolicy.resolveRoute(req.path, "GET") ||
        nativeAccountPolicy.resolveRoute(req.path, "POST")
    ) {
        res.vary("Origin");
    }

    if (
        req.headers.origin === NATIVE_ORIGIN &&
        accountPolicy
    ) {

        res.setHeader("Cache-Control", "no-store");

        const allowedHeaders =
            accountPolicy.contentType
                ? ["content-type"]
                : [];

        if (req.method === "OPTIONS") {

            res.vary("Access-Control-Request-Method");
            res.vary("Access-Control-Request-Headers");

            const requestedHeaders = String(
                req.headers["access-control-request-headers"] || ""
            )
                .split(",")
                .map(value => value.trim().toLowerCase())
                .filter(Boolean);

            if (
                requestedHeaders.some(
                    header => !allowedHeaders.includes(header)
                )
            ) {
                return res.sendStatus(403);
            }
        }

        res.setHeader(
            "Access-Control-Allow-Origin",
            NATIVE_ORIGIN
        );

        res.setHeader(
            "Access-Control-Allow-Credentials",
            "true"
        );

        if (req.method === "OPTIONS") {

            res.setHeader(
                "Access-Control-Allow-Methods",
                accountMethod
            );

            if (allowedHeaders.length) {

                res.setHeader(
                    "Access-Control-Allow-Headers",
                    allowedHeaders.join(", ")
                );
            }

            res.setHeader(
                "Access-Control-Max-Age",
                "300"
            );

            return res.status(204).end();
        }

        if (
            !nativeAccountPolicy.isAllowedRequest(
                req,
                options.accountEnabled
            )
        ) {

            return res.status(415).json({
                ok: false,
                error: "NATIVE_CONTENT_TYPE_DENIED"
            });
        }

        if (accountPolicy.authenticated) {

            if (
                typeof options.requireAuth !== "function"
            ) {

                return res.status(503).json({
                    ok: false,
                    error: "NATIVE_AUTH_UNAVAILABLE"
                });
            }

            return options.requireAuth(req, res, next);
        }

        return next();
    }

    /* ===== EXISTING NATIVE CORS ENGINE ===== */

        const apiPolicy =
    options.apiEnabled === true
        ? nativeApiPolicy.resolveRoute(req.path)
        : null;

const method =
    routes.get(req.path) ||
    apiPolicy?.method;

const allowedHeaders = apiPolicy
    ? apiPolicy.headers
    : ["content-type"];

        if (method) {
            res.vary("Origin");
        }

        if (req.headers.origin !== NATIVE_ORIGIN) {
            return next();
        }

        res.vary("Origin");
        res.setHeader("Cache-Control", "no-store");

        if (!method) {
            return res.status(403).json({
                ok: false,
                error: "NATIVE_ROUTE_DENIED"
            });
        }

        if (req.method === "OPTIONS") {

            res.vary("Access-Control-Request-Method");
            res.vary("Access-Control-Request-Headers");

            const requestedMethod =
                req.headers["access-control-request-method"];

            const requestedHeaders = String(
                req.headers["access-control-request-headers"] || ""
            )
                .split(",")
                .map(value => value.trim().toLowerCase())
                .filter(Boolean);

            if (
                requestedMethod !== method ||
                requestedHeaders.some(
                    header => !allowedHeaders.includes(header)
                )
            ) {
                return res.sendStatus(403);
            }

        } else if (req.method !== method) {

            return res.status(405).json({
                ok: false,
                error: "NATIVE_METHOD_DENIED"
            });
        }

        res.setHeader(
            "Access-Control-Allow-Origin",
            NATIVE_ORIGIN
        );

        res.setHeader(
            "Access-Control-Allow-Credentials",
            "true"
        );

        if (req.method === "OPTIONS") {

            res.setHeader(
                "Access-Control-Allow-Methods",
                method
            );

res.setHeader(
    "Access-Control-Allow-Headers",
    allowedHeaders.join(", ")
);

            res.setHeader(
                "Access-Control-Max-Age",
                "300"
            );

            return res.status(204).end();
        }

        if (
            method === "POST" &&
            !req.is("application/json")
        ) {
            return res.status(415).json({
                ok: false,
                error: "NATIVE_CONTENT_TYPE_DENIED"
            });
        }

if (apiPolicy) {

    if (
        typeof options.requireAuth !== "function"
    ) {
        return res.status(503).json({
            ok: false,
            error: "NATIVE_AUTH_UNAVAILABLE"
        });
    }

    return options.requireAuth(
        req,
        res,
        next
    );
}

return next();
    };
}

module.exports = {
    NATIVE_ORIGIN,
    createNativeCors,
    isNativeSfuRequest,
    isScopedNativeOrigin
};