"use strict";

/* ==========================================
   LIVESTREAM PRO ACCOUNT CLOSURE

   V3.0I.4C.3G.4D.10B.21D.6A
========================================== */

const crypto = require("node:crypto");
const bcrypt = require("bcrypt");

const db = require("./lsp-database");

const VERSION =
  "V3.0I.4C.3G.4D.10B.21D.6A";


function ensure(ok, code) {

  if (!ok) {

    throw Object.assign(
      new Error(code),
      { code }
    );

  }

}


/* ==========================================
   PERMANENT ACCOUNT STATUS READER

   Fails closed if SQL registry is unavailable.
========================================== */

async function isClosed(uid) {

  ensure(

    typeof uid === "string" &&

    uid.length > 0 &&

    uid.length <= 128,

    "INVALID_CLOSURE_UID"

  );

  ensure(

    process.env.LSP_ACCOUNT_CLOSURE_SQL_ENABLED

      === "true",

    "ACCOUNT_CLOSURE_REGISTRY_DISABLED"

  );

  const result = await db.query(`

    SELECT EXISTS (

      SELECT 1

      FROM lsp_accounts.closures

      WHERE uid = $1

    ) AS closed

  `, [uid]);

  return result.rows[0].closed === true;

}


/* ==========================================
   ISOLATED LAB CLOSURE REPOSITORY
========================================== */

async function closeLabAccount(client, {

  uid,

  closureId,

  expectedVersion

}) {

  ensure(

    typeof uid === "string" &&

    /^runtime-v6-[a-f0-9]{32}$/.test(uid),

    "SYNTHETIC_UID_REQUIRED"

  );


  const identity = await client.query(`

    SELECT

      current_database() AS db,

      session_user AS username

  `);

  ensure(

    identity.rows[0].db ===
      "lsp_recovery_lab_v1" &&

    identity.rows[0].username ===
      "lsp_restore_user",

    "UNSAFE_CLOSURE_DATABASE"

  );


  /* Generate secrets which are never retained */

  const [passwordHash, securityHash] =

    await Promise.all([

      bcrypt.hash(

        crypto.randomBytes(32)
          .toString("hex"),

        10

      ),

      bcrypt.hash(

        crypto.randomBytes(32)
          .toString("hex"),

        10

      )

    ]);


  const result = await client.query(`

    SELECT lsp_accounts.close_account_lab_v1(

      $1::text,

      $2::uuid,

      $3::text,

      $4::text,

      $5::text,

      $6::text

    ) AS result

  `, [

    uid,

    closureId,

    expectedVersion,

    passwordHash,

    securityHash,

    crypto.randomBytes(32)
      .toString("hex")

  ]);


  const outcome = result.rows[0]?.result;

  ensure(

    outcome?.ok === true &&

    outcome.uid === uid &&

    outcome.closed === true,

    "INVALID_CLOSURE_RESULT"

  );

  return Object.freeze(outcome);

}


/* ==========================================
   PRODUCTION CLOSURE DISABLED
========================================== */

async function closeProductionAccount() {

  throw Object.assign(

    new Error(
      "PRODUCTION_ACCOUNT_CLOSURE_NOT_READY"
    ),

    {

      code:
        "PRODUCTION_ACCOUNT_CLOSURE_NOT_READY"

    }

  );

}


module.exports = Object.freeze({

  VERSION,

  isClosed,

  closeLabAccount,

  closeProductionAccount

});