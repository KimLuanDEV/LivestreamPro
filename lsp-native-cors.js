
"use strict";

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

function createNativeCors(options = {}) {

    const routes = new Map(ROUTES);

    if (options.sfuEnabled === true) {
        for (const [path, method] of SFU_ROUTES) {
            routes.set(path, method);
        }
    }

    return function nativeCors(req, res, next) {

        const method = routes.get(req.path);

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
                    header => header !== "content-type"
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
                "Content-Type"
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

        return next();
    };
}

module.exports = {
    NATIVE_ORIGIN,
    createNativeCors,
    isNativeSfuRequest
};
