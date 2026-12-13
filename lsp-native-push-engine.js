"use strict";

const VERSION = "1.0B.6.5D.4B";

const TOKEN_PATTERN = /^[A-Za-z0-9_:\-]{20,4096}$/;

function isValidToken(token) {

    return (
        typeof token === "string" &&
        TOKEN_PATTERN.test(token)
    );
}

function createNativePushEngine(options = {}) {

    const enabled = options.enabled === true;

    let messaging = null;

    function getClient() {

        if (!enabled) return null;

        if (messaging) return messaging;

        const {
            initializeApp,
            getApps,
            cert
        } = require("firebase-admin/app");

        const {
            getMessaging
        } = require("firebase-admin/messaging");

        const raw =
            process.env.LSP_FIREBASE_SERVICE_ACCOUNT_JSON;

        if (!raw) {
            throw new Error("FCM_CREDENTIALS_MISSING");
        }

        const credentials = JSON.parse(raw);

        if (
            credentials.type !== "service_account" ||
            !credentials.project_id ||
            !credentials.client_email ||
            !credentials.private_key
        ) {
            throw new Error("FCM_CREDENTIALS_INVALID");
        }

        const name = "lsp-native-push";

        const app = getApps().find(
            item => item.name === name
        ) || initializeApp({
            credential: cert(credentials)
        }, name);

        messaging = getMessaging(app);

        return messaging;
    }

    async function send(token) {

        if (!enabled) {
            return {
                ok: false,
                code: "FCM_DISABLED",
                removeToken: false
            };
        }

        if (!isValidToken(token)) {
            return {
                ok: false,
                code: "INVALID_TOKEN",
                removeToken: true
            };
        }

        try {

            const client = getClient();

            await client.send({

                token,

                notification: {
                    title: "Livestream Pro",
                    body: "You have a new notification."
                },

                data: {
                    type: "notification",
                    version: "1"
                },

                android: {
                    priority: "high",
                    ttl: 60000,
                    notification: {
                        tag: "lsp-notification",
                        visibility: "private"
                    }
                }
            });

            return {
                ok: true,
                code: "FCM_SENT",
                removeToken: false
            };

        } catch (error) {

            const code = error?.code;

            const removeToken = (
                code ===
                    "messaging/registration-token-not-registered" ||
                code ===
                    "messaging/invalid-registration-token"
            );

            return {
                ok: false,
                code: removeToken
                    ? "FCM_TOKEN_EXPIRED"
                    : "FCM_DELIVERY_FAILED",
                removeToken
            };
        }
    }

    async function sendChallenge(
        token,
        challengeId,
        secret
    ) {

        if (!enabled) {
            return {
                ok: false,
                code: "FCM_DISABLED"
            };
        }

        if (
            !isValidToken(token) ||
            typeof challengeId !== "string" ||
            !/^[a-f0-9]{32}$/.test(challengeId)||
            typeof secret !== "string" ||
            !/^[a-f0-9]{64}$/.test(secret)
        ) {
            return {
                ok: false,
                code: "INVALID_CHALLENGE"
            };
        }

        try {

            const client = getClient();

            await client.send({
                token,

                data: {
                    type: "device_verification",
                    version: "1",
                    challengeId,
                    secret
                },

                android: {
                    priority: "normal",
                    ttl: 60000
                }
            });

            return {
                ok: true,
                code: "CHALLENGE_SENT"
            };

        } catch {

            return {
                ok: false,
                code: "CHALLENGE_DELIVERY_FAILED"
            };
        }
    }

    return Object.freeze({
        version: VERSION,
        enabled,
        send,
        sendChallenge
    });
}

module.exports = Object.freeze({
    VERSION,
    isValidToken,
    createNativePushEngine
});