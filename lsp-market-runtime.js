"use strict";

const crypto = require("node:crypto");

const VERSION = "V21F.8C.2";
const DAY = 86400000;
const MAX = Number.MAX_SAFE_INTEGER;

const PLANS = Object.freeze({
  7: 1000,
  30: 3500,
  90: 9000
});

const ACTIONS = [
  "rent",
  "extend",
  "buy",
  "contact",
  "received",
  "cancel",
  "done",
  "dispute",
  "refund",
"approve",
"hide",
"product-delete",
"product-add",
"product-update",
"booth-lock",
"booth-revoke"
];


const BOOTH_ACTIONS = new Set([
  "rent",
  "extend",
  "buy",
  "product-delete",
  "product-add",
  "product-update",
  "booth-lock",
  "booth-revoke"
]);

const ADMIN_ACTIONS = new Set([
  "refund",
  "approve",
  "booth-lock",
  "booth-revoke"
]);

const TERMINAL_ORDERS = new Set([
  "done",
  "cancelled",
  "refunded"
]);



const TYPES = ACTIONS.map(
  action => "market.runtime." + action
);

function ensure(ok, code) {

  if (!ok) {
    throw Object.assign(
      new Error(code),
      { code }
    );
  }

}

function integer(value, min = 0) {

  ensure(
    Number.isSafeInteger(value) &&
    value >= min,
    "INVALID_MARKET_INTEGER"
  );

  return value;

}

function text(value, max, required = true) {

  ensure(
    typeof value === "string",
    "INVALID_MARKET_TEXT"
  );

  const result = value.trim();

  ensure(
    result.length <= max &&
    (!required || result.length > 0),
    "INVALID_MARKET_TEXT"
  );

  return result;

}

function rentalCost(days, price, trial, extend) {

  integer(days, 1);
  integer(price);

  ensure(days <= 180, "INVALID_RENT_PLAN");

  if (trial) {

    ensure(
      !extend && days === 30 && price === 0,
      "INVALID_TRIAL_PLAN"
    );

    return 0;

  }

  ensure(
    price === PLANS[days] ||
    (!extend && price === days * 150),
    "INVALID_RENT_PLAN"
  );

  return price;

}

/* ==========================================
   ATOMIC MARKET REPOSITORY
========================================== */

function createMarketRuntime({

  run,
  sha,
  validateUid,
  lockRequest,
  lockWallets,
  planMutation,
  insertOperation,
  applyMutation

}) {

  /* ======================================
     RESTORE MARKET FROM SQL
  ====================================== */

  async function project(client) {

    const archive = await client.query(`

      SELECT receipt

      FROM lsp_runtime.operations

      WHERE actor_scope = 'archive:market'

        AND request_id = 'market-snapshot-v1'

        AND operation_type = 'legacy.market.archive'

    `);

    ensure(
      archive.rowCount === 1,
      "MARKET_ARCHIVE_REQUIRED"
    );

    const baseline = archive.rows[0].receipt;

    ensure(
      baseline.legacyImported === true &&
      baseline.openingBalanceIncluded === true &&
      baseline.market &&
      Array.isArray(baseline.usedTrials),
      "INVALID_MARKET_ARCHIVE"
    );

    const market = Object.assign(
      Object.create(null),
      structuredClone(baseline.market)
    );

    const trials = new Set(
      baseline.usedTrials
    );

    const events = await client.query(`

      SELECT receipt

      FROM lsp_runtime.operations

      WHERE operation_type = ANY($1::text[])

      ORDER BY
        (receipt->>'marketRevision')::bigint

      LIMIT 5001

    `, [TYPES]);

    ensure(
      events.rowCount <= 5000,
      "MARKET_PROJECTION_LIMIT"
    );

    let revision = 0;

    for (const row of events.rows) {

      const event = row.receipt;

      ensure(
        event.marketRevision === revision + 1,
        "MARKET_REVISION_GAP"
      );

      applyChange(
        market,
        trials,
        event
      );

      revision++;

    }

    return {
      market,
      trials,
      revision
    };

  }

  /* ======================================
     APPLY COMMITTED EVENT
  ====================================== */

  function applyChange(market, trials, event) {

    const id = event.boothId;
    const change = event.change;

    if (event.action === "rent") {

      ensure(
        !market[id],
        "MARKET_RENT_CONFLICT"
      );

      market[id] = structuredClone(
        change.booth
      );

      if (change.trial) {
        trials.add(event.actorUid);
      }

      return;

    }

    const booth = market[id];

    ensure(booth, "MARKET_BOOTH_MISSING");

    if (event.action === "extend") {

      booth.expireAt = change.expireAt;

      return;

    }

    if (event.action === "buy") {

      const product = booth.products.find(
        p => p.id === change.order.productId
      );

      ensure(
        product &&
        product.stock === change.stockBefore,
        "MARKET_STOCK_CONFLICT"
      );

      product.stock = change.stockAfter;

      booth.orders ||= [];

      booth.orders.unshift(
        structuredClone(change.order)
      );

      return;

    }


    /* ==========================================
   PRODUCT & BOOTH PROJECTION V21F.8C.2
========================================== */

if (event.action === "product-add") {

  ensure(
    !booth.products.some(
      p => p.id === change.product.id
    ),
    "DUPLICATE_PRODUCT_ID"
  );

  booth.products.unshift(
    structuredClone(change.product)
  );

  return;

}

if (event.action === "product-update") {

  const index = booth.products.findIndex(
    p => p.id === change.product.id
  );

  ensure(
    index >= 0,
    "PRODUCT_NOT_FOUND"
  );

  booth.products[index] =
    structuredClone(change.product);

  return;

}

if (event.action === "booth-lock") {

  booth.locked = change.locked;

  return;

}

if (event.action === "booth-revoke") {

  ensure(
    !(booth.orders || []).length,
    "BOOTH_HAS_ORDER_HISTORY"
  );

  market[id] = null;

  return;

}


    if (event.action === "product-delete") {

  const index = booth.products.findIndex(
    p => p.id === change.productId
  );

  ensure(
    index >= 0,
    "PRODUCT_NOT_FOUND"
  );

  booth.products.splice(index, 1);

  return;

}

    const order = (booth.orders || []).find(
      item => item.id === change.orderId
    );

    ensure(
      order &&
      order.status === change.previousStatus,
      "MARKET_ORDER_CONFLICT"
    );

    Object.assign(
      order,
      structuredClone(change.patch)
    );

    if (change.restoreStock) {

      const product = booth.products.find(
        p => p.id === order.productId
      );

      if (product) {

        product.stock = integer(
          product.stock + order.qty
        );

      }

    }

  }

  /* ======================================
     VALIDATE ACTIVE ACCOUNTS
  ====================================== */

  async function lockAccounts(client, uids) {

    const accounts = [...new Set(uids)]
      .sort((a, b) =>
        Buffer.compare(
          Buffer.from(a),
          Buffer.from(b)
        )
      );

    for (const uid of accounts) {

      validateUid(uid);

      await client.query(`

        SELECT pg_advisory_xact_lock(
          hashtextextended($1, 0)
        )

      `, ["lsp-account-lifecycle:" + uid]);

    }

    return accounts;

  }

  /* ======================================
     READ CURRENT MARKET
  ====================================== */

  async function readMarket() {

    return run(async client => {

      const result = await project(client);

      // Internal repository result only.
      // Never broadcast directly.

      return {

        market: result.market,

        usedTrials: [...result.trials],

        revision: result.revision

      };

    });

  }

  /* ======================================
     MARKET MUTATION
  ====================================== */

  async function execute(input) {

    const {
      actorUid,
      action,
      requestId,
      assertAuthorized
    } = input;

    validateUid(actorUid);

    ensure(
      ACTIONS.includes(action),
      "INVALID_MARKET_ACTION"
    );

    ensure(
      typeof requestId === "string" &&
      /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
        .test(requestId),
      "INVALID_MARKET_REQUEST_ID"
    );

    ensure(
      typeof assertAuthorized === "function",
      "MARKET_AUTHORIZATION_REQUIRED"
    );

const adminAction = ADMIN_ACTIONS.has(action);

    /* Normalize payload before hashing */

    const payload = {};

if (BOOTH_ACTIONS.has(action)) {

      payload.boothId = String(input.boothId);

      ensure(
        /^[1-9][0-9]{0,3}$/.test(
          payload.boothId
        ),
        "INVALID_BOOTH_ID"
      );

    }

    if (["rent", "extend"].includes(action)) {

      payload.days = integer(input.days, 1);
      payload.price = integer(input.price);

      payload.trial =
        action === "rent" &&
        input.trial === true;

      rentalCost(
        payload.days,
        payload.price,
        payload.trial,
        action === "extend"
      );

    }

    if (action === "buy") {

      payload.productId =
        text(input.productId, 128);

      payload.expectedOwnerUid =
        text(input.expectedOwnerUid, 128);

      payload.expectedPrice =
        integer(input.expectedPrice, 1);

      const info = input.buyerInfo || {};

      payload.buyerInfo = {

        name: text(info.name, 100),

        phone: text(info.phone, 40),

        address: text(info.address, 500),

        note: text(info.note || "", 500, false),

        qty: integer(info.qty, 1)

      };

    }

if (!BOOTH_ACTIONS.has(action)) {

      payload.orderId =
        text(input.orderId, 128);

    }


    if (action === "product-delete") {

  payload.productId =
    text(input.productId, 128);

}

if (action === "hide") {

  ensure(
    ["buyer", "seller"].includes(input.role),
    "INVALID_ORDER_ROLE"
  );

  payload.role = input.role;

}



/* PRODUCT PAYLOAD */

if (
  action === "product-add" ||
  action === "product-update"
) {

  const product = input.product;

  ensure(
    product &&
    typeof product === "object" &&
    !Array.isArray(product),
    "INVALID_PRODUCT"
  );

  const images = product.images ?? [];

  ensure(

    Array.isArray(images) &&
    images.length >= 1 &&
    images.length <= 5 &&
    new Set(images).size === images.length,

    "INVALID_PRODUCT_IMAGES"

  );

  payload.product = {

    name: text(product.name, 100),

    desc: text(product.desc || "", 1000, false),

    price: integer(product.price, 1),

    stock: integer(product.stock),

    images: images.map(
      url => text(url, 2048)
    )

  };

  if (action === "product-update") {

    payload.productId =
      text(input.productId, 128);

    payload.expectedRevision =
      integer(input.expectedRevision);

  }

}

/* ADMIN BOOTH PAYLOAD */

if (
  action === "booth-lock" ||
  action === "booth-revoke"
) {

  payload.expectedOwnerUid =
    text(input.expectedOwnerUid, 128);

  if (action === "booth-lock") {

    ensure(
      typeof input.lock === "boolean",
      "INVALID_BOOTH_LOCK"
    );

    payload.lock = input.lock;

  }

}


if (action === "dispute") {

  payload.reason =
    text(input.reason, 1000);

  ensure(

    input.evidences == null ||

    (
      Array.isArray(input.evidences) &&
      input.evidences.length === 0
    ),

    "PRIVATE_EVIDENCE_STORAGE_REQUIRED"

  );

}

    const scope = "market:user:" + actorUid;

    const type = "market.runtime." + action;

    const payloadHash = sha(
      JSON.stringify([
        type,
        actorUid,
        payload
      ])
    );

    return run(async client => {

      /*
       * Single market transaction lock.
       * Prevent concurrent rent, stock and
       * escrow updates from conflicting.
       */

      await client.query(`

        SELECT pg_advisory_xact_lock(
          hashtextextended(
            'lsp-market-runtime-v1',
            0
          )
        )

      `);

      const state = await project(client);

      ensure(
        state.revision < 5000,
        "MARKET_PROJECTION_LIMIT"
      );

      /* Resolve the order and participants */

      let boothId = payload.boothId;
      let booth = state.market[boothId];
      let order = null;

      if (payload.orderId) {

        for (const [id, candidate] of
          Object.entries(state.market)) {

          const found = candidate?.orders?.find(
            item => item.id === payload.orderId
          );

          if (!found) continue;

          ensure(
            order === null,
            "DUPLICATE_MARKET_ORDER"
          );

          boothId = id;
          booth = candidate;
          order = found;

        }

        ensure(
          order,
          "ORDER_NOT_FOUND"
        );

      }

      const participants = [actorUid];

      if (booth?.ownerUid) {
        participants.push(booth.ownerUid);
      }

      if (order?.buyerUid) {
        participants.push(order.buyerUid);
      }

      const accounts = await lockAccounts(
        client,
        participants
      );

      async function authorized() {

        ensure(

          await assertAuthorized({

            actorUid,

            participants: accounts,

            admin: adminAction

          }) === true,

          "MARKET_AUTHORIZATION_DENIED"

        );

      }

      await authorized();

      /* Persistent request replay protection */

      const previous = await lockRequest(

        client,
        scope,
        requestId,
        payloadHash

      );

      if (previous) return previous;

      const nowResult = await client.query(`

        SELECT FLOOR(
          EXTRACT(EPOCH FROM clock_timestamp())
          * 1000
        )::bigint::text AS now

      `);

      const now = Number(nowResult.rows[0].now);

      integer(now, 1);

      const operationId =
        crypto.randomUUID();

      const entries = [];

      let change;
      let createHold = null;
      let finishHold = null;

      /* ====================================
         RENT / TRIAL
      ==================================== */

      if (action === "rent") {

const maxSlot = Math.max(

  12,

  ...Object.keys(state.market).map(Number)

);

ensure(

  Number(boothId) <= maxSlot,

  "INVALID_BOOTH_ID"

);


        ensure(
          !booth,
          "ALREADY_RENTED"
        );

        ensure(
          !Object.values(state.market).some(
            b => b?.ownerUid === actorUid
          ),
          "ALREADY_HAVE_BOOTH"
        );

        if (payload.trial) {

          ensure(
            !state.trials.has(actorUid),
            "TRIAL_USED"
          );

        }

        const profile = await input.readProfile(
          actorUid
        );

        ensure(
          profile &&
          profile.uid === actorUid,
          "MARKET_PROFILE_UNAVAILABLE"
        );

        const cost = BigInt(payload.price);

        if (cost > 0n) {

          const wallets = await lockWallets(
            client,
            [actorUid]
          );

          const wallet =
            wallets.get(actorUid);

          entries.push(

            planMutation(wallet, "coins", -cost),

            planMutation(wallet, "coin_sent", cost)

          );

        }

        change = {

          trial: payload.trial,

          booth: {

            boothId,

            ownerUid: actorUid,

            name: String(profile.name || actorUid),

            logo: String(profile.avatar || ""),

            locked: false,

            trial: payload.trial,

            expireAt: integer(
              now + payload.days * DAY
            ),

            products: [],

            orders: []

          }

        };

      }

      /* ====================================
         EXTEND
      ==================================== */

      else if (action === "extend") {

        ensure(
          booth &&
          booth.ownerUid === actorUid &&
          !booth.locked,
          "NO_PERMISSION"
        );

        const wallets = await lockWallets(
          client,
          [actorUid]
        );

        const wallet = wallets.get(actorUid);
        const cost = BigInt(payload.price);

        entries.push(

          planMutation(wallet, "coins", -cost),

          planMutation(wallet, "coin_sent", cost)

        );

        change = {

          expireAt: integer(

            Math.max(
              integer(booth.expireAt),
              now
            ) + payload.days * DAY

          )

        };

      }

      /* ====================================
         BUY / RESERVE ESCROW
      ==================================== */

      else if (action === "buy") {

        ensure(

          booth &&

          !booth.locked &&

          integer(booth.expireAt) > now &&

          booth.ownerUid !== actorUid &&

          booth.ownerUid ===
            payload.expectedOwnerUid,

          "BOOTH_UNAVAILABLE"

        );

        const product = booth.products.find(
          p => p.id === payload.productId
        );

        ensure(
          product,
          "PRODUCT_NOT_FOUND"
        );

        const price = integer(product.price, 1);
        const qty = payload.buyerInfo.qty;
        const stock = integer(product.stock);

        ensure(
          price === payload.expectedPrice,
          "PRODUCT_PRICE_CHANGED"
        );

        ensure(
          stock >= qty,
          "OUT_OF_STOCK"
        );

        const totalPrice = integer(
          price * qty,
          1
        );

        const wallets = await lockWallets(

          client,

          [actorUid, booth.ownerUid]

        );

        const buyer = wallets.get(actorUid);

        const amount = BigInt(totalPrice);

        entries.push(

          planMutation(buyer, "coins", -amount),

          planMutation(buyer, "coin_sent", amount)

        );

        const orderId =
          "market-" + operationId;

        createHold = {

          uid: actorUid,

          id: orderId,

          amount: String(totalPrice)

        };

        change = {

          stockBefore: stock,

          stockAfter: stock - qty,

          order: {

            id: orderId,

            productId: product.id,

            productName: product.name,

            price,

            qty,

            totalPrice,

            buyerUid: actorUid,

            sellerUid: booth.ownerUid,

            buyerInfo: payload.buyerInfo,

            status: "pending",

            escrow: totalPrice,

            createdAt: now

          }

        };

      }



      /* ==========================================
   PRODUCT ADD / UPDATE
========================================== */

else if (
  action === "product-add" ||
  action === "product-update"
) {

  ensure(

    booth &&
    booth.ownerUid === actorUid &&
    !booth.locked &&
    integer(booth.expireAt) > now,

    "BOOTH_UNAVAILABLE"

  );

  let previousProduct = null;

  if (action === "product-update") {

    ensure(
      payload.expectedRevision === state.revision,
      "MARKET_REVISION_CHANGED"
    );

    previousProduct = booth.products.find(
      p => p.id === payload.productId
    );

    ensure(
      previousProduct,
      "PRODUCT_NOT_FOUND"
    );

  } else {

    ensure(
      booth.products.length < 100,
      "PRODUCT_LIMIT_REACHED"
    );

  }

  const oldImages = new Set(

    previousProduct?.images ||

    (
      previousProduct?.image
        ? [previousProduct.image]
        : []
    )

  );

  const newImages =
    payload.product.images.filter(
      url => !oldImages.has(url)
    );

  ensure(
    typeof input.verifyProductImage === "function",
    "PRODUCT_MEDIA_VERIFIER_REQUIRED"
  );

  // Only newly attached images require
  // ownership verification.

  await Promise.all(

    newImages.map(async url => {

      ensure(

        await input.verifyProductImage(
          actorUid,
          url
        ) === true,

        "PRODUCT_MEDIA_OWNERSHIP_DENIED"

      );

    })

  );

  change = {

    product: {

      id: previousProduct?.id ||
        "p_" + operationId,

      ...payload.product,

      image: payload.product.images[0],

      createdAt:
        previousProduct?.createdAt ?? now,

      updatedAt: now

    }

  };

}

/* ==========================================
   ADMIN LOCK / REVOKE
========================================== */

else if (
  action === "booth-lock" ||
  action === "booth-revoke"
) {

  ensure(

    booth &&
    booth.ownerUid ===
      payload.expectedOwnerUid,

    "BOOTH_OWNER_CHANGED"

  );

  if (action === "booth-lock") {

    change = {
      locked: payload.lock
    };

  } else {

    ensure(

      !(booth.orders || []).length,

      "BOOTH_HAS_ORDER_HISTORY"

    );

    change = {
      revoked: true
    };

  }

}


/* PRODUCT INVENTORY DELETION */

else if (action === "product-delete") {

  ensure(

    booth &&
    booth.ownerUid === actorUid &&
    !booth.locked,

    "NO_PERMISSION"

  );

  ensure(

    booth.products.some(
      p => p.id === payload.productId
    ),

    "PRODUCT_NOT_FOUND"

  );

  ensure(

    !(booth.orders || []).some(order =>

      order.productId === payload.productId &&

      !["done", "cancelled", "refunded"]
        .includes(order.status)

    ),

    "PRODUCT_HAS_ACTIVE_ORDERS"

  );

  change = {
    productId: payload.productId
  };

}

/* HIDE COMPLETED ORDER HISTORY */

else if (action === "hide") {

  ensure(order && booth, "ORDER_NOT_FOUND");

  ensure(

    ["done", "cancelled", "refunded"]
      .includes(order.status),

    "ORDER_NOT_ALLOWED"

  );

  ensure(

    payload.role === "buyer"

      ? order.buyerUid === actorUid

      : booth.ownerUid === actorUid,

    "NO_PERMISSION"

  );

  change = {

    orderId: order.id,

    previousStatus: order.status,

    patch: {

      [payload.role === "buyer"
        ? "hiddenByBuyer"
        : "hiddenBySeller"]: true

    },

    restoreStock: false

  };

}

      /* ====================================
         ORDER STATE / SETTLEMENT
      ==================================== */

      else {

        ensure(
          order && booth,
          "ORDER_NOT_FOUND"
        );

        const buyerAction = [
          "received",
          "cancel",
          "dispute"
        ].includes(action);

        if (!adminAction) {

          ensure(

            buyerAction

              ? actorUid === order.buyerUid

              : actorUid === booth.ownerUid,

            "NO_PERMISSION"

          );

        }

        const rules = {

          contact: ["pending"],

          received: ["contacted"],

          cancel: ["pending"],

          done: ["buyer_received"],

          dispute: [
            "contacted",
            "buyer_received"
          ],

          refund: ["dispute"],

          approve: ["dispute"]

        };

        ensure(
          rules[action].includes(order.status),
          "INVALID_ORDER_STATUS"
        );

        const next = {

          contact: "contacted",

          received: "buyer_received",

          cancel: "cancelled",

          done: "done",

          dispute: "dispute",

          refund: "refunded",

          approve: "done"

        }[action];

        const patch = {
          status: next,
          updatedAt: now
        };

        if (action === "contact") {
          patch.contactedAt = now;
        }

        if (action === "received") {
          patch.receivedAt = now;
        }

        if (action === "dispute") {

          patch.dispute = {
            reason: payload.reason,
            evidences: [],
            ts: now
          };

        }

        const refund = [
          "cancel",
          "refund"
        ].includes(action);

        const settlement = [
          "done",
          "approve"
        ].includes(action);

        /* Verify escrow before releasing funds */

        if (refund || settlement) {

          const amount = integer(
            order.totalPrice,
            1
          );

          ensure(
            order.escrow === amount,
            "INVALID_ORDER_ESCROW"
          );

          const hold = await client.query(`

            SELECT
              asset,
              amount::text,
              status

            FROM lsp_runtime.holds

            WHERE uid = $1
              AND hold_id = $2

            FOR UPDATE

          `, [
            order.buyerUid,
            order.id
          ]);

          ensure(

            hold.rowCount === 1 &&

            hold.rows[0].asset === "coins" &&

            hold.rows[0].status === "reserved" &&

            hold.rows[0].amount === String(amount),

            "MARKET_ESCROW_HOLD_INVALID"

          );

          const wallets = await lockWallets(

            client,

            [
              order.buyerUid,
              booth.ownerUid
            ]

          );

          const value = BigInt(amount);

          if (refund) {

            const buyer =
              wallets.get(order.buyerUid);

            entries.push(

              planMutation(
                buyer,
                "coins",
                value
              ),

              planMutation(
                buyer,
                "coin_sent",
                -value
              )

            );

          } else {

            const seller =
              wallets.get(booth.ownerUid);

            entries.push(

              planMutation(
                seller,
                "coin_received",
                value
              )

            );

          }

          finishHold = {

            uid: order.buyerUid,

            id: order.id,

            status: refund

              ? "released"

              : "finalized"

          };

          patch.escrow = 0;

          if (action === "cancel") {
            patch.cancelledAt = now;
          }

          if (action === "refund") {
            patch.refundedAt = now;
          }

          if (settlement) {
            patch.doneAt = now;
          }

          if (action === "approve") {

            patch.adminApproved = true;
            patch.adminApprovedAt = now;

          }

        }

        change = {

          orderId: order.id,

          previousStatus: order.status,

          patch,

          restoreStock: refund

        };

      }

      /* ====================================
         IMMUTABLE OPERATION RECEIPT
      ==================================== */

      const receipt = {

        operationId,

        operationType: type,

        actorUid,

        requestId,

        action,

        boothId,

        marketRevision: state.revision + 1,

        createdAt: now,

        change,

        entries

      };

      // Check projection before touching SQL.

      applyChange(
        state.market,
        state.trials,
        receipt
      );

      await insertOperation(

        client,
        operationId,
        scope,
        requestId,
        type,
        payloadHash,
        receipt

      );

      if (createHold) {

        await client.query(`

          INSERT INTO lsp_runtime.holds (

            uid,
            hold_id,
            asset,
            amount,
            status,
            created_operation_id

          )

          VALUES (
            $1,$2,'coins',$3,'reserved',$4
          )

        `, [

          createHold.uid,

          createHold.id,

          createHold.amount,

          operationId

        ]);

      }

      for (const entry of entries) {

        await applyMutation(
          client,
          operationId,
          entry
        );

      }

      if (finishHold) {

        const result = await client.query(`

          UPDATE lsp_runtime.holds

          SET

            status = $3,

            terminal_operation_id = $4,

            updated_at = clock_timestamp()

          WHERE uid = $1

            AND hold_id = $2

            AND status = 'reserved'

        `, [

          finishHold.uid,

          finishHold.id,

          finishHold.status,

          operationId

        ]);

        ensure(
          result.rowCount === 1,
          "MARKET_HOLD_TRANSITION_FAILED"
        );

      }

      await authorized();

      return {

        reused: false,

        receipt

      };

    });

  }

  return Object.freeze({

    VERSION,

    readMarket,

    execute

  });

}

module.exports = Object.freeze({
  createMarketRuntime
});