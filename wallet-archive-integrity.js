"use strict";

/* ==========================================
   LIVESTREAM PRO
   ARCHIVE INTEGRITY REVIEW V1.14D
   HISTORICAL EVIDENCE - READ ONLY
========================================== */

const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const os = require("node:os");

const SUFFIX = ".receipt-v19-ok";

const HEX = /^[a-f0-9]{64}$/;

const CUTOFF = Date.parse(
  "2026-11-28T21:03:20.711Z"
);

const DIR =
  "/opt/render/project/data/security-backups";


/* ==========================================
   BACKUP TIMESTAMP
========================================== */

function stamp(name) {

  const m =
    /^hourly-(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z\.lspbak$/
      .exec(name);

  return m

    ? Date.parse(
        `${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z`
      )

    : NaN;

}


/* ==========================================
   SECURE MARKER READER
========================================== */

function readMarker(file, name) {

  const fd = fs.openSync(

    file,

    fs.constants.O_RDONLY |
    fs.constants.O_NOFOLLOW |
    fs.constants.O_NONBLOCK

  );

  try {

    const st = fs.fstatSync(fd);

    assert(

      st.isFile() &&
      st.uid === process.getuid() &&
      !(st.mode & 0o077) &&
      st.size > 0 &&
      st.size <= 4096

    );


    const b = Buffer.alloc(
      st.size + 1
    );

    const n = fs.readSync(
      fd, b, 0, b.length, 0
    );

    const end = fs.fstatSync(fd);


    assert(

      n === st.size &&
      end.size === st.size &&
      end.mtimeMs === st.mtimeMs &&
      end.ctimeMs === st.ctimeMs

    );


    const r = JSON.parse(
      b.subarray(0, n)
    );


    assert(

      r.version === 19 &&

      r.filename === name &&

      [

        r.archiveId,
        r.cipherSha256,
        r.backupSha256

      ].every(x =>

        typeof x === "string" &&
        HEX.test(x)

      ) &&

      Number.isSafeInteger(
        r.snapshotCreatedAt
      ) &&

      r.snapshotCreatedAt > 0 &&

      r.snapshotCreatedAt <= CUTOFF

    );


    return r;

  } finally {

    fs.closeSync(fd);

  }

}


/* ==========================================
   HISTORICAL ARCHIVE INVENTORY
========================================== */

async function audit(dir, verify) {

  const names = new Set();


  for (const e of fs.readdirSync(dir)) {

    const name = e.endsWith(SUFFIX)

      ? e.slice(0, -SUFFIX.length)

      : e;


    if (stamp(name) <= CUTOFF) {

      names.add(name);

    }

  }


  const rows = [];


  /* ======================================
     VERIFY INDIVIDUAL ARCHIVE REFERENCES
  ====================================== */

  for (const name of [...names].sort()) {

    const row = {

      backup: name,

      localBackupPresent: false,

      marker: "UNVERIFIED",

      remote: "NOT_CHECKED",

      localBackupHashVerified: false

    };

    rows.push(row);


    /* CHECK LOCAL BACKUP PRESENCE */

    try {

      const st = fs.lstatSync(
        path.join(dir, name)
      );

      row.localBackupPresent =
        st.isFile();

    } catch (e) {

      if (e.code !== "ENOENT") {

        row.localBackupReadError = true;

      }

    }


    /* READ EXISTING MARKER */

    let r;

    try {

      r = readMarker(

        path.join(dir, name + SUFFIX),

        name

      );

      row.marker = "VALID_FORMAT";

    } catch (e) {

      row.marker =

        e.code === "ENOENT"

          ? "MISSING"

          : "INVALID_OR_UNREADABLE";

      continue;

    }


    row.archiveId = r.archiveId;


    /* ====================================
       REMOTE OBJECT READBACK
    ==================================== */

    try {

      const a = await verify(

        r.archiveId,

        r.cipherSha256

      );


      row.remote =

        a.archiveVerified === true &&

        Date.parse(a.snapshotCreatedAt) ===
          r.snapshotCreatedAt &&

        a.archiveId === r.archiveId &&

        a.cipherSha256 === r.cipherSha256

          ? "VERIFIED_AGAINST_MARKER"

          : "REPORT_MISMATCH";


      row.missingSources =
        a.missingSources ?? [];


    } catch (e) {

      row.remote =

        e?.$metadata?.httpStatusCode === 404 ||

        e?.name === "NoSuchKey"

          ? "NOT_FOUND"

          : "FAILED_OR_UNAVAILABLE";

    }

  }


  /* ======================================
     FINAL HISTORICAL ARCHIVE REPORT
  ====================================== */

  const count = key =>

    rows.filter(
      r => r.remote === key
    ).length;


  return {

    version: "1.14D",

    mode: "HISTORICAL_ARCHIVE_READ_ONLY",

    cutoff:
      new Date(CUTOFF).toISOString(),

    discovered:
      rows.length,

    missingMarkers:

      rows.filter(
        r => r.marker === "MISSING"
      ).length,

    invalidMarkers:

      rows.filter(
        r => r.marker ===
          "INVALID_OR_UNREADABLE"
      ).length,

    remoteVerified:
      count("VERIFIED_AGAINST_MARKER"),

    remoteNotFound:
      count("NOT_FOUND"),

    remoteFailedOrMismatch:

      count("FAILED_OR_UNAVAILABLE") +

      count("REPORT_MISMATCH"),

    rows,

    historyCompletenessCertified: false,

    allRemoteObjectsVerified: false,

    activationAllowed: false,

    replayAllowed: false

  };

}


/* ==========================================
   SYNTHETIC REGRESSION TEST
========================================== */

async function test() {

  const dir = fs.mkdtempSync(

    path.join(

      os.tmpdir(),

      "lsp-archive-audit-"

    )

  );


  try {

    const id = "a".repeat(64);

    const digest = "b".repeat(64);


    const kinds = [

      "ok",
      "missing",
      "invalid",
      "remoteMissing",
      "remoteMismatch",
      "remoteError"

    ];


    for (const [i, kind] of kinds.entries()) {

      const name =

        `hourly-2026-11-28T10-00-0${i}-000Z.lspbak`;


      fs.writeFileSync(

        path.join(dir, name),

        "fixture",

        { mode: 0o600 }

      );


      if (kind !== "missing") {

        fs.writeFileSync(

          path.join(dir, name + SUFFIX),

          kind === "invalid"

            ? "bad"

            : JSON.stringify({

                version: 19,

                filename: name,

                archiveId: id,

                cipherSha256: digest,

                backupSha256: digest,

                snapshotCreatedAt:
                  stamp(name)

              }),

          { mode: 0o600 }

        );

      }

    }


    let calls = 0;


    const r = await audit(dir, async () => {

      const n = calls++;


      if (n === 1) {

        throw Object.assign(

          new Error(),

          { name: "NoSuchKey" }

        );

      }


      if (n === 3) {

        throw Error("network");

      }


      return {

        archiveVerified: true,

        archiveId: id,

        cipherSha256: digest,

        snapshotCreatedAt:
          "2026-11-28T10:00:00.000Z"

      };

    });


    assert.equal(r.discovered, 6);

    assert.equal(r.remoteVerified, 1);

    assert.equal(r.missingMarkers, 1);

    assert.equal(r.invalidMarkers, 1);

    assert.equal(r.remoteNotFound, 1);

    assert.equal(r.remoteFailedOrMismatch, 2);

    assert.equal(r.activationAllowed, false);


    console.log(

      "[ARCHIVE INTEGRITY V1.14D TEST] PASS"

    );


  } finally {

    fs.rmSync(dir, {

      recursive: true,

      force: true

    });

  }

}


/* ==========================================
   COMMAND LINE INTERFACE
========================================== */

async function main() {

  if (process.argv.length !== 3) {

    throw Error("Usage: test | audit");

  }


  if (process.argv[2] === "test") {

    return test();

  }


  if (process.argv[2] !== "audit") {

    throw Error("INVALID_COMMAND");

  }


  const archive = require(

    "./wallet-receipt-archive"

  );


  const ctx = archive.config();


  try {

    const report = await audit(

      DIR,

      (id, digest) => archive.verify(

        id,

        digest,

        ctx.key,

        ctx.store

      )

    );


    console.log(

      JSON.stringify(report, null, 2)

    );


  } finally {

    ctx.close();

  }

}


main().catch(() => {

  console.error(

    "[ARCHIVE INTEGRITY] FAILED"

  );

  process.exitCode = 1;

});