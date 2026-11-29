/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0D.2

   ATOMIC WALLET TRANSACTION ENGINE

   STAGING TEST ONLY
   CONCURRENT TRANSACTION SAFETY
========================================== */

"use strict";

const MAX_BALANCE = 9007199254740991n;

const VERSION = "V3.0D.2";


/* ==========================================
   ERROR HANDLER
========================================== */

function fail(code) {

  const error = new Error(code);

  error.code = code;

  throw error;

}


/* ==========================================
   CREATE ISOLATED WALLET ENGINE
========================================== */

function createEngine(pool, schema) {

  if (
    typeof schema !== "string" ||
    !/^lsp_wallet_test_[a-f0-9]{16}$/.test(schema)
  ) {

    fail("TEST_SCHEMA_REQUIRED");

  }

  const S = `"${schema}"`;


  /* ========================================
     ATOMIC TRANSFER
  ======================================== */

  async function transfer({
    requestId,
    fromUid,
    toUid,
    amount
  }) {

    /* INPUT VALIDATION */

    if (
      typeof requestId !== "string" ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(requestId)
    ) {

      fail("INVALID_REQUEST_ID");

    }

    if (
      typeof fromUid !== "string" ||
      typeof toUid !== "string" ||
      !fromUid ||
      !toUid ||
      fromUid.length > 256 ||
      toUid.length > 256 ||
      fromUid === toUid
    ) {

      fail("INVALID_WALLET_PAIR");

    }

    if (
      typeof amount !== "bigint" ||
      amount <= 0n ||
      amount > MAX_BALANCE
    ) {

      fail("INVALID_AMOUNT");

    }


    const client = await pool.connect();

    let active = false;

    let broken = null;


    try {

      /* START TRANSACTION */

      await client.query(
        "BEGIN ISOLATION LEVEL READ COMMITTED"
      );

      active = true;


      /* ====================================
         IDEMPOTENCY RESERVATION

         A unique request ID can only be
         committed once.
      ==================================== */

      const reservation = await client.query(`

        INSERT INTO ${S}.requests
        (
          request_id,
          from_uid,
          to_uid,
          amount
        )

        VALUES ($1, $2, $3, $4::bigint)

        ON CONFLICT (request_id)
        DO NOTHING

        RETURNING request_id

      `, [

        requestId,
        fromUid,
        toUid,
        amount.toString()

      ]);


      /* DUPLICATE REQUEST */

      if (reservation.rowCount === 0) {

        const previous = await client.query(`

          SELECT
            from_uid,
            to_uid,
            amount,
            result

          FROM ${S}.requests

          WHERE request_id = $1

        `, [requestId]);


        const item = previous.rows[0];

        if (!item || !item.result) {

          fail("REQUEST_STATE_INVALID");

        }

        if (
          item.from_uid !== fromUid ||
          item.to_uid !== toUid ||
          BigInt(item.amount) !== amount
        ) {

          fail("REQUEST_ID_CONFLICT");

        }

        await client.query("COMMIT");

        active = false;

        return {

          ...item.result,

          duplicate: true

        };

      }


      /* ====================================
         DETERMINISTIC ROW LOCKING
      ==================================== */

      const locked = await client.query(`

        SELECT

          uid,
          coins,
          version

        FROM ${S}.wallets

        WHERE uid IN ($1, $2)

        ORDER BY uid COLLATE "C"

        FOR UPDATE

      `, [fromUid, toUid]);


      if (locked.rowCount !== 2) {

        fail("WALLET_NOT_FOUND");

      }


      const wallets = new Map(

        locked.rows.map(row => [
          row.uid,
          row
        ])

      );


      const sender = wallets.get(fromUid);

      const receiver = wallets.get(toUid);

      const senderBefore = BigInt(sender.coins);

      const receiverBefore = BigInt(receiver.coins);


      /* BALANCE VALIDATION */

      if (senderBefore < amount) {

        fail("INSUFFICIENT_BALANCE");

      }

      const senderAfter =
        senderBefore - amount;

      const receiverAfter =
        receiverBefore + amount;


      if (receiverAfter > MAX_BALANCE) {

        fail("BALANCE_LIMIT_EXCEEDED");

      }


      /* ====================================
         UPDATE BOTH WALLETS
      ==================================== */

      const updated = await client.query(`

        UPDATE ${S}.wallets

        SET

          coins = CASE

            WHEN uid = $1 THEN $3::bigint

            ELSE $4::bigint

          END,

          version = version + 1,

          updated_at = NOW()

        WHERE uid IN ($1, $2)

        RETURNING uid, version

      `, [

        fromUid,
        toUid,
        senderAfter.toString(),
        receiverAfter.toString()

      ]);


      if (updated.rowCount !== 2) {

        fail("WALLET_UPDATE_MISMATCH");

      }


      const versions = new Map(

        updated.rows.map(row => [
          row.uid,
          row.version
        ])

      );


      /* ====================================
         DOUBLE-ENTRY LEDGER

         Debit and credit in one transaction.
      ==================================== */

      await client.query(`

        INSERT INTO ${S}.ledger
        (
          request_id,
          uid,
          version,
          delta,
          balance_before,
          balance_after
        )

        VALUES

        (
          $1,
          $2,
          $3::bigint,
          $4::bigint,
          $5::bigint,
          $6::bigint
        ),

        (
          $1,
          $7,
          $8::bigint,
          $9::bigint,
          $10::bigint,
          $11::bigint
        )

      `, [

        requestId,

        fromUid,

        versions.get(fromUid),

        (-amount).toString(),

        senderBefore.toString(),

        senderAfter.toString(),

        toUid,

        versions.get(toUid),

        amount.toString(),

        receiverBefore.toString(),

        receiverAfter.toString()

      ]);


      /* ====================================
         PERSIST ORIGINAL TRANSACTION RESULT
      ==================================== */

      const result = {

        ok: true,

        requestId,

        amount: amount.toString(),

        senderBalance: senderAfter.toString(),

        receiverBalance: receiverAfter.toString()

      };


      const saved = await client.query(`

        UPDATE ${S}.requests

        SET result = $2::jsonb

        WHERE request_id = $1

      `, [

        requestId,

        JSON.stringify(result)

      ]);


      if (saved.rowCount !== 1) {

        fail("REQUEST_SAVE_FAILED");

      }


      /* COMMIT */

      await client.query("COMMIT");

      active = false;


      return {

        ...result,

        duplicate: false

      };


    } catch (error) {

      if (active) {

        try {

          await client.query("ROLLBACK");

        } catch (rollbackError) {

          broken = rollbackError;

        }

      } else {

        // Discard a connection if BEGIN failed.

        broken = error;

      }

      throw error;

    } finally {

      client.release(broken || undefined);

    }

  }


  return {

    VERSION,

    transfer

  };

}


module.exports = {

  VERSION,

  createEngine

};