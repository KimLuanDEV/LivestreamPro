"use strict";

const VERSION = "1.0B.2.7C.3.7B.1";

const NATIVE_ORIGIN =
    "https://app.livestreampro.tv";

const IMAGE_TYPES = Object.freeze([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif"
]);

const VIDEO_TYPES = Object.freeze([
    "video/mp4",
    "video/webm",
    "video/quicktime"
]);

function policy(field, sizeMiB, types) {

    return Object.freeze({
        method: "POST",
        authenticated: true,
        contentType: "multipart/form-data",
        headers: Object.freeze([
            "content-type",
            "x-uid"
        ]),
        field,
        maxBytes: sizeMiB * 1024 * 1024,
        types
    });
}

const ROUTES = Object.freeze({

    "/api/upload-avatar":
        policy("avatar", 5, IMAGE_TYPES),

    "/api/upload-cover":
        policy("cover", 5, IMAGE_TYPES),

    "/api/upload-chat-image":
        policy("image", 20, IMAGE_TYPES),

    "/api/upload-chat-video":
        policy("video", 20, VIDEO_TYPES),

    "/api/upload-post-image":
        policy("image", 30, IMAGE_TYPES),

"/api/upload-post-video":
    policy("video", 30, VIDEO_TYPES),

"/api/upload-product-image":
    policy("image", 30, IMAGE_TYPES),

"/api/upload-dispute-media":
    policy("file", 30, Object.freeze([
        ...IMAGE_TYPES,
        ...VIDEO_TYPES
    ]))
});

function resolveRoute(pathname) {

    if (typeof pathname !== "string") {
        return null;
    }

    return Object.hasOwn(ROUTES, pathname)
        ? ROUTES[pathname]
        : null;
}

function isAllowedRequest(req, enabled) {

    return (
        enabled === true &&
        req?.headers?.origin === NATIVE_ORIGIN &&
        req.method === "POST" &&
        Boolean(resolveRoute(req.path)) &&
        typeof req.is === "function" &&
        Boolean(req.is("multipart/form-data"))
    );
}

function validateFile(pathname, file) {

    const route = resolveRoute(pathname);

    if (!route) {
        return "NATIVE_UPLOAD_ROUTE_DENIED";
    }

    if (!file || !Buffer.isBuffer(file.buffer)) {
        return "NO_FILE";
    }

    if (file.fieldname !== route.field) {
        return "INVALID_UPLOAD_FIELD";
    }

    if (
        !Number.isSafeInteger(file.size) ||
        file.size <= 0 ||
        file.size !== file.buffer.length
    ) {
        return "INVALID_FILE_SIZE";
    }

    if (file.size > route.maxBytes) {
        return "FILE_TOO_LARGE";
    }

    const mime = String(
        file.mimetype || ""
    ).toLowerCase();

    if (!route.types.includes(mime)) {
        return "INVALID_MEDIA_TYPE";
    }

    return null;
}

module.exports = Object.freeze({
    VERSION,
    NATIVE_ORIGIN,
    resolveRoute,
    isAllowedRequest,
    validateFile
});