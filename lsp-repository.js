/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0G.2

   POSTGRESQL REPOSITORY ENGINE

   STAGING READ ONLY

   NOT FOR PRODUCTION AUTHORIZATION
========================================== */

"use strict";

const db = require("./lsp-database");

const { createCache } =
  require("./lsp-ram-cache");

const VERSION = "V3.0G.2";


function validateUid(uid) {

  if (

    typeof uid !== "string" ||

    !uid ||

    uid.length > 256

  ) {

    throw new Error("INVALID_UID");

  }

}


/* ==========================================
   CREATE REPOSITORY
========================================== */

function createRepository(database = db) {

  const profileCache = createCache({

    maxEntries: 500,

    ttlMs: 30000,

    maxPending: 64

  });


  /* ======================================
     PUBLIC PROFILE PROJECTION

     Never select authentication secrets,
     bank details or financial information.
  ====================================== */

  async function getPublicProfile(uid) {

    validateUid(uid);


    return profileCache.get(

      `profile:${uid}`,

      async () => {

        const result = await database.query(`

          SELECT

            uid,

            profile_data->>'name'
              AS name,

            profile_data->>'avatar'
              AS avatar,

            profile_data->>'cover'
              AS cover,

            profile_data->>'bio'
              AS bio,

            profile_data->'level'
              AS level,

            profile_data->'verified'
              AS verified

          FROM lsp_migration.accounts

          WHERE uid = $1

        `, [uid]);


        if (result.rowCount === 0) {

          return null;

        }


        const row = result.rows[0];


        return {

          uid: row.uid,

          name: row.name || "User",

          avatar:

            row.avatar ||

            "/icons/icon-192.png",

          cover: row.cover || "",

          bio: row.bio || "",

          level: row.level ?? 1,

          verified: row.verified === true

        };

      }

    );

  }


  /* ======================================
     DIRECT WALLET READ

     NO RAM CACHE
     INTERNAL STAGING TEST ONLY
  ====================================== */

  async function getWallet(uid) {

    validateUid(uid);


    const result = await database.query(`

      SELECT

        uid,

        coins::text AS coins,

        coin_deposit::text
          AS "coinDeposit",

        coin_sent::text
          AS "coinSent",

        coin_received::text
          AS "coinReceived"

      FROM lsp_wallet_stage.wallets

      WHERE uid = $1

    `, [uid]);


    return result.rows[0] || null;

  }


  /* ======================================
     RELATIONSHIP STATE

     Preserve legacy follow direction.

     Internal staging inspection only.
  ====================================== */

  async function getRelationship(
    viewerUid,
    targetUid
  ) {

    validateUid(viewerUid);

    validateUid(targetUid);


    const result = await database.query(`

      SELECT

        EXISTS (

          SELECT 1

          FROM lsp_social_stage.relationships

          WHERE uid = $1

        ) AS viewer_exists,


        EXISTS (

          SELECT 1

          FROM lsp_social_stage.relationships

          WHERE uid = $2

        ) AS target_exists,


        EXISTS (

          SELECT 1

          FROM lsp_social_stage.edges

          WHERE owner_uid = $1

            AND target_uid = $2

            AND kind = 'friends'

        ) AS friend_forward,


        EXISTS (

          SELECT 1

          FROM lsp_social_stage.edges

          WHERE owner_uid = $2

            AND target_uid = $1

            AND kind = 'friends'

        ) AS friend_reverse,


        EXISTS (

          SELECT 1

          FROM lsp_social_stage.edges

          WHERE owner_uid = $2

            AND target_uid = $1

            AND kind = 'friendRequests'

        ) AS following,


        EXISTS (

          SELECT 1

          FROM lsp_social_stage.edges

          WHERE owner_uid = $1

            AND target_uid = $2

            AND kind = 'friendRequests'

        ) AS incoming_request,


        EXISTS (

          SELECT 1

          FROM lsp_social_stage.edges

          WHERE owner_uid = $1

            AND target_uid = $2

            AND kind = 'blockedUsers'

        ) AS blocked_by_viewer,


        EXISTS (

          SELECT 1

          FROM lsp_social_stage.edges

          WHERE owner_uid = $2

            AND target_uid = $1

            AND kind = 'blockedUsers'

        ) AS blocked_by_target

    `, [

      viewerUid,

      targetUid

    ]);


    const row = result.rows[0];


    if (

      !row.viewer_exists ||

      !row.target_exists

    ) {

      return null;

    }


    return {

      friends:

        row.friend_forward &&

        row.friend_reverse,

      following: row.following,

      incomingRequest: row.incoming_request,

      blockedByViewer: row.blocked_by_viewer,

      blockedByTarget: row.blocked_by_target

    };

  }


  /* ======================================
     PROFILE CACHE CONTROL
  ====================================== */

  function invalidateProfile(uid) {

    validateUid(uid);

    profileCache.invalidate(

      `profile:${uid}`

    );

  }


  function clearCache() {

    profileCache.clear();

  }


  function stats() {

    return {

      version: VERSION,

      mode: "STAGING_READ_ONLY",

      profileCache: profileCache.stats()

    };

  }


  return {

    getPublicProfile,

    getWallet,

    getRelationship,

    invalidateProfile,

    clearCache,

    stats

  };

}


module.exports = {

  VERSION,

  createRepository

};