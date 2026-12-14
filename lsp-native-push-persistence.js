"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const VERSION = "1.0B.11.5C.5D.2";
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_RECORDS = 5000;

function createNativePushPersistence(file) {

    if (
        typeof file !== "string" ||
        !path.isAbsolute(file)
    ) {
        throw new Error("INVALID_PUSH_STORAGE_PATH");
    }

    const directory = path.dirname(file);


const marker = file + ".pending";


const runtimeMarker = file + ".running";

let runtimeStarted = false;

function startRuntime() {

    if (runtimeStarted) {
        throw new Error("PUSH_RUNTIME_ALREADY_STARTED");
    }

    const fd = fs.openSync(
        runtimeMarker,
        "wx",
        0o600
    );

    try {

        fs.writeFileSync(fd, "RUNNING\n", "utf8");

        fs.fsyncSync(fd);

    } finally {

        fs.closeSync(fd);

    }

    syncDirectory();

    runtimeStarted = true;
}

function finishRuntime() {

    if (!runtimeStarted) return;

    assertNoPendingTransaction();

    fs.unlinkSync(runtimeMarker);

    syncDirectory();

    runtimeStarted = false;
}

function syncDirectory() {

    if (process.platform === "win32") return;

    const fd = fs.openSync(directory, "r");

    try {
        fs.fsyncSync(fd);
    } finally {
        fs.closeSync(fd);
    }
}

function assertNoPendingTransaction() {

    try {

        fs.lstatSync(marker);

    } catch (error) {

        if (error.code === "ENOENT") return;

        throw error;
    }

    throw new Error("PUSH_TRANSACTION_INCOMPLETE");
}

function load() {

    assertNoPendingTransaction();

    let fd;

        try {

            fd = fs.openSync(
                file,
                fs.constants.O_RDONLY |
                (fs.constants.O_NOFOLLOW || 0)
            );

        } catch (error) {

            if (error.code === "ENOENT") {
                return [];
            }

            throw error;
        }

        try {

            const stat = fs.fstatSync(fd);

            if (
                !stat.isFile() ||
                stat.size <= 0 ||
                stat.size > MAX_FILE_BYTES
            ) {
                throw new Error("INVALID_PUSH_STORAGE_FILE");
            }

            const db = JSON.parse(
                fs.readFileSync(fd, "utf8")
            );

            if (
                !db ||
                db.version !== 1 ||
                !Array.isArray(db.records) ||
                db.records.length > MAX_RECORDS
            ) {
                throw new Error("INVALID_PUSH_STORAGE_DATA");
            }

            return db.records;

        } finally {

            fs.closeSync(fd);

        }
    }

function saveSnapshot(records) {

        if (
            !Array.isArray(records) ||
            records.length > MAX_RECORDS
        ) {
            throw new Error("INVALID_PUSH_STORAGE_RECORDS");
        }

        const payload = JSON.stringify({
            version: 1,
            records
        });

        if (
            Buffer.byteLength(payload) >
            MAX_FILE_BYTES
        ) {
            throw new Error("PUSH_STORAGE_SIZE_LIMIT");
        }

        const temp = file + "." +
            crypto.randomBytes(12).toString("hex") +
            ".tmp";

        let fd;

        try {

            fd = fs.openSync(temp, "wx", 0o600);

            fs.writeFileSync(fd, payload, "utf8");

            fs.fsyncSync(fd);

            fs.closeSync(fd);

            fd = undefined;

            fs.renameSync(temp, file);

            if (process.platform !== "win32") {

                const parent = fs.openSync(
                    directory,
                    "r"
                );

                try {
                    fs.fsyncSync(parent);
                } finally {
                    fs.closeSync(parent);
                }

            }

        } finally {

            if (fd !== undefined) {
                fs.closeSync(fd);
            }

            try {
                fs.unlinkSync(temp);
            } catch (error) {
                if (error.code !== "ENOENT") {
                    throw error;
                }
            }

        }
    }


function save(records) {

    if (
        !Array.isArray(records) ||
        records.length > MAX_RECORDS
    ) {
        throw new Error("INVALID_PUSH_STORAGE_RECORDS");
    }

    assertNoPendingTransaction();

    const fd = fs.openSync(marker, "wx", 0o600);

    try {

        fs.writeFileSync(fd, "PENDING\n", "utf8");

        fs.fsyncSync(fd);

    } finally {

        fs.closeSync(fd);

    }

    syncDirectory();

    // Preserve marker on any snapshot failure.
    saveSnapshot(records);

    fs.unlinkSync(marker);

    syncDirectory();
}

return Object.freeze({
    version: VERSION,
    load,
    save,
    startRuntime,
    finishRuntime
});

}

module.exports = Object.freeze({
    VERSION,
    createNativePushPersistence
});