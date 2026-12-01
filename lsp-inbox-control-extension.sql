/* LSP_MESSAGE_CONTROL_V1 */

IF p_action IN ('revoke_message', 'seen_message') THEN

  DECLARE

    v_sender text;
    v_receiver text;
    v_actor_count integer;
    v_peer_count integer;
    v_changed integer := 0;

    v_row lsp_runtime.inbox_items%ROWTYPE;
    v_next_payload jsonb;

  BEGIN

    /* Validate control request */

    IF p_actor IS NULL
       OR p_owner IS NULL
       OR p_actor = p_owner
       OR p_auth_version IS NULL
       OR p_request_id IS NULL
       OR char_length(p_request_id) NOT BETWEEN 1 AND 128
       OR p_item_key IS NOT NULL
       OR p_expected_revision IS NOT NULL
       OR p_payload IS NOT NULL

    THEN

      RAISE EXCEPTION 'INBOX_INVALID_CONTROL_REQUEST';

    END IF;


    /* Determine actual sender and receiver */

    IF p_action = 'revoke_message' THEN

      v_sender := p_actor;
      v_receiver := p_owner;

    ELSE

      v_sender := p_owner;
      v_receiver := p_actor;

    END IF;


    /* Serialize both account lifecycle operations */

    FOR v_uid IN

      SELECT DISTINCT uid COLLATE "C"

      FROM unnest(
        ARRAY[p_actor, p_owner]
      ) t(uid)

      ORDER BY uid COLLATE "C"

    LOOP

      PERFORM pg_advisory_xact_lock(

        hashtextextended(
          'lsp-account-lifecycle:' || v_uid,
          0
        )

      );

    END LOOP;


    /* Verify current authenticated account */

    SELECT COALESCE(

      NULLIF(
        credential_data->>'authVersion',
        ''
      ),

      'legacy'

    )

    INTO v_version

    FROM lsp_accounts.credentials

    WHERE uid = p_actor

      AND COALESCE(

        authorization_data
          ->'profile'
          ->'accountBlocked',

        'false'::jsonb

      ) = 'false'::jsonb;


    IF NOT FOUND
       OR v_version IS DISTINCT FROM p_auth_version

    THEN

      RAISE EXCEPTION 'INBOX_AUTH_VERSION_CHANGED';

    END IF;


    /* Reject closed or deleted accounts */

    IF EXISTS (

      SELECT 1

      FROM lsp_accounts.closures

      WHERE uid IN (p_actor, p_owner)

    )

    OR EXISTS (

      SELECT 1

      FROM lsp_deletion_stage.tombstones

      WHERE uid_hash IN (

        encode(
          sha256(convert_to(p_actor, 'UTF8')),
          'hex'
        ),

        encode(
          sha256(convert_to(p_owner, 'UTF8')),
          'hex'
        )

      )

    )

    THEN

      RAISE EXCEPTION 'INBOX_ACCOUNT_UNAVAILABLE';

    END IF;


    /* Verify message ownership */

    SELECT

      COUNT(*) FILTER (
        WHERE uid = p_actor
      )::integer,

      COUNT(*) FILTER (
        WHERE uid = p_owner
      )::integer

    INTO

      v_actor_count,

      v_peer_count

    FROM lsp_runtime.inbox_items

    WHERE uid IN (p_actor, p_owner)

      AND payload->>'id' = p_request_id

      AND payload->>'from' = v_sender

      AND payload->>'to' = v_receiver

      AND jsonb_typeof(payload->'text') = 'string';


    IF v_actor_count <> 1
       OR v_peer_count > 1

    THEN

      RAISE EXCEPTION 'INBOX_MESSAGE_ACCESS_DENIED';

    END IF;


    /* ======================================
       UPDATE EXISTING MESSAGE COPIES

       Never delete request_id.
       Never recreate missing historical copies.
    ====================================== */

    FOR v_row IN

      SELECT *

      FROM lsp_runtime.inbox_items

      WHERE uid IN (p_actor, p_owner)

        AND payload->>'id' = p_request_id

        AND payload->>'from' = v_sender

        AND payload->>'to' = v_receiver

        AND jsonb_typeof(payload->'text') = 'string'

      ORDER BY uid COLLATE "C", item_key

      FOR UPDATE

    LOOP

      v_next_payload := v_row.payload;


      /* Unsend: sender only */

      IF p_action = 'revoke_message' THEN

        v_next_payload :=

          v_next_payload ||

          jsonb_build_object(

            'text', '__REVOKED__',

            'revoked', true

          );


      /* Seen: receiver only */

      ELSIF p_action = 'seen_message' THEN

        IF v_row.uid = v_receiver THEN

          v_next_payload :=

            v_next_payload ||

            jsonb_build_object(

              'seen', true,

              'delivered', true

            );

        ELSE

          v_next_payload :=

            v_next_payload ||

            jsonb_build_object(

              'read', true,

              'delivered', true

            );

        END IF;

      END IF;


      /* Persist actual changes only */

      IF v_next_payload
           IS DISTINCT FROM v_row.payload

      THEN

        UPDATE lsp_runtime.inbox_items

        SET

          payload = v_next_payload,

          revision = revision + 1

        WHERE uid = v_row.uid

          AND item_key = v_row.item_key;


        UPDATE lsp_runtime.inbox_owners

        SET revision = revision + 1

        WHERE uid = v_row.uid;


        v_changed := v_changed + 1;

      END IF;

    END LOOP;


    RETURN jsonb_build_object(

      'ok', true,

      'msgId', p_request_id,

      'action', p_action,

      'from', v_sender,

      'to', v_receiver,

      'copiesFound',
        v_actor_count + v_peer_count,

      'changed', v_changed

    );

  END;

END IF;