"use strict";

/* ==========================================
   LIVESTREAM PRO WALLET AUTHORITY

   V1.0 - PRE-CUTOVER CONTROL
========================================== */

const VERSION = "V1.0";

const AUTHORITY = Object.freeze({

  JSON: "JSON",

  POSTGRESQL: "POSTGRESQL"

});

const mode =

  process.env.LSP_WALLET_AUTHORITY ??

  AUTHORITY.JSON;

const writerEnabled =

  process.env.LSP_RUNTIME_WRITER_ENABLED ??

  "false";


function fail(code) {

  const error = new Error(code);

  error.code = code;

  throw error;

}


/* ==========================================
   FAIL-CLOSED STARTUP CONFIGURATION
========================================== */

function assertStartup() {

  if (!Object.values(AUTHORITY).includes(mode)) {

    fail("INVALID_WALLET_AUTHORITY");

  }

  if (!["true", "false"].includes(writerEnabled)) {

    fail("INVALID_RUNTIME_WRITER_CONFIGURATION");

  }

  /*
   * PostgreSQL authority must remain
   * disabled until all financial writers
   * have been migrated.
   */

  if (mode !== AUTHORITY.JSON) {

    fail("POSTGRESQL_WALLET_CUTOVER_NOT_READY");

  }

  if (writerEnabled !== "false") {

    fail("RUNTIME_WRITER_ACTIVATION_BLOCKED");

  }

  console.log(

    "[LSP WALLET AUTHORITY]",

    JSON.stringify({

      version: VERSION,

      mode,

      jsonAuthority: true,

      postgresqlAuthority: false,

      runtimeWriterEnabled: false

    })

  );

}


/* ==========================================
   LEGACY DATABASE WRITE GUARD
========================================== */

function assertLegacyWriteAllowed() {

  if (

    mode !== AUTHORITY.JSON ||

    writerEnabled !== "false"

  ) {

    fail("LEGACY_JSON_WRITE_BLOCKED");

  }

}


/* ==========================================
   CURRENT AUTHORITY STATUS
========================================== */

function status() {

  return {

    version: VERSION,

    authority: mode,

    jsonAuthoritative:

      mode === AUTHORITY.JSON,

    sqlAuthoritative: false,

    runtimeWriterEnabled: false,

    cutoverReady: false

  };

}


module.exports = Object.freeze({

  VERSION,

  AUTHORITY,

  assertStartup,

  assertLegacyWriteAllowed,

  status

});