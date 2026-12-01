/* LSP_ATOMIC_SOCIAL_REWARD_V1 */

IF p_action = 'create_rewarded' THEN

  DECLARE

    v_now timestamptz := clock_timestamp();
    v_day text;
    v_scope text;
    v_day_scope text;
    v_hash text;

    v_payload jsonb;
    v_result jsonb;
    v_entry jsonb;

    v_previous lsp_runtime.operations%ROWTYPE;
    v_wallet lsp_runtime.wallets%ROWTYPE;
    v_profile jsonb;

    v_operation uuid := gen_random_uuid();
    v_reward_operation uuid;

    v_rewarded boolean := false;
    v_claim_type text;

  BEGIN

    /* Validate trusted post input */

    IF p_expected_revision IS NOT NULL

       OR p_post_id !~ '^post-[a-f0-9]{64}$'

       OR jsonb_typeof(p_payload)
          IS DISTINCT FROM 'object'

       OR p_payload->>'id'
          IS DISTINCT FROM p_post_id

       OR p_payload->>'uid'
          IS DISTINCT FROM p_actor

       OR jsonb_typeof(p_payload->'text')
          IS DISTINCT FROM 'string'

OR char_length(p_payload->>'text') > 500

OR jsonb_typeof(p_payload->'images')
   IS DISTINCT FROM 'array'

OR jsonb_typeof(p_payload->'video')
   IS DISTINCT FROM 'string'

OR (
  p_payload - ARRAY[
    'id','uid','text','images','video'
  ]
) <> '{}'::jsonb

    THEN

      RAISE EXCEPTION 'CONTENT_INVALID_REWARD_POST';

    END IF;



IF jsonb_array_length(p_payload->'images') > 5

   OR char_length(p_payload->>'video') > 2048

   OR EXISTS (

     SELECT 1

     FROM jsonb_array_elements(
       p_payload->'images'
     ) AS media(item)

     WHERE jsonb_typeof(item) <> 'string'

       OR char_length(item #>> '{}')
          NOT BETWEEN 1 AND 2048

   )

   OR (

     btrim(p_payload->>'text') = ''

     AND jsonb_array_length(
       p_payload->'images'
     ) = 0

     AND p_payload->>'video' = ''

   )

THEN

  RAISE EXCEPTION 'CONTENT_INVALID_POST_MEDIA';

END IF;



    /* Persistent post request identity */

    v_scope := 'social:post:' || p_actor;

    v_hash := encode(

      sha256(convert_to(

jsonb_build_array(
  p_actor,
  p_post_id,
  p_payload->>'text',
  p_payload->'images',
  p_payload->>'video'
)::text,

        'UTF8'

      )),

      'hex'

    );

    SELECT *
    INTO v_previous

    FROM lsp_runtime.operations

    WHERE actor_scope = v_scope

      AND request_id = p_post_id;


    IF FOUND THEN

      IF v_previous.operation_type
           IS DISTINCT FROM 'social.post.create'

         OR v_previous.payload_sha256
           IS DISTINCT FROM v_hash

      THEN

        RAISE EXCEPTION 'CONTENT_REQUEST_CONFLICT';

      END IF;

      RETURN v_previous.receipt->'result'
        || jsonb_build_object('replayed', true);

    END IF;


    /* Server database clock - Vietnam time */

    v_day := to_char(

      v_now AT TIME ZONE 'Asia/Ho_Chi_Minh',

      'YYYY-MM-DD'

    );

    v_day_scope := 'mission:social:' || p_actor;


    /* Load current profile */

    SELECT profile_data
    INTO STRICT v_profile

    FROM lsp_accounts.profiles

    WHERE uid = p_actor;


    /* Construct post on server */

    v_payload := jsonb_build_object(

      'id', p_post_id,

      'uid', p_actor,

      'name', left(
        COALESCE(
          v_profile->>'name',
          'User'
        ),
        20
      ),

      'avatar', COALESCE(
        v_profile->>'avatar',
        ''
      ),

      'text', p_payload->>'text',

'images', p_payload->'images',

'video', p_payload->>'video',

      'time', floor(
        extract(epoch FROM v_now) * 1000
      )::bigint,

      'likes', '[]'::jsonb,

      'comments', '[]'::jsonb

    );


    /* Reuse existing verified post creation */

    v_result := lsp_runtime.write_post_v1(

      p_actor,

      p_auth_version,

      'create',

      p_post_id,

      NULL::bigint,

      v_payload

    );

    IF v_result->>'ok' IS DISTINCT FROM 'true'

       OR v_result->>'replayed'
          IS DISTINCT FROM 'false'

    THEN

      RAISE EXCEPTION 'CONTENT_POST_CREATE_CONFLICT';

    END IF;


    /* Lock wallet */

    SELECT *
    INTO STRICT v_wallet

    FROM lsp_runtime.wallets

    WHERE uid = p_actor

    FOR UPDATE;


    /* Check daily claim under account lifecycle lock */

    SELECT operation_type

    INTO v_claim_type

    FROM lsp_runtime.operations

    WHERE actor_scope = v_day_scope

      AND request_id = v_day;


    IF FOUND THEN

      IF v_claim_type NOT IN (
        'legacy.social.daily',
        'social.daily.reward'
      ) THEN

        RAISE EXCEPTION 'CONTENT_DAILY_CLAIM_CONFLICT';

      END IF;

    ELSE

      /* Award exactly 100 spendable diamonds */

      IF v_wallet.coins > 9007199254740891

         OR v_wallet.revision >= 9007199254740991

      THEN

        RAISE EXCEPTION 'CONTENT_WALLET_OVERFLOW';

      END IF;

      v_reward_operation := gen_random_uuid();

      v_entry := jsonb_build_object(

        'uid', p_actor,

        'asset', 'coins',

        'delta', '100',

        'balanceBefore',
          v_wallet.coins::text,

        'balanceAfter',
          (v_wallet.coins + 100)::text,

        'revision',
          (v_wallet.revision + 1)::text

      );


      /* Daily operation receipt */

      INSERT INTO lsp_runtime.operations (

        operation_id,
        actor_scope,
        request_id,
        operation_type,
        payload_sha256,
        receipt

      ) VALUES (

        v_reward_operation,

        v_day_scope,

        v_day,

        'social.daily.reward',

        encode(

          sha256(convert_to(

            jsonb_build_array(
              p_actor,
              v_day,
              p_post_id,
              100
            )::text,

            'UTF8'

          )),

          'hex'

        ),

        jsonb_build_object(

          'operationId', v_reward_operation,

          'operationType', 'social.daily.reward',

          'requestId', v_day,

          'actorUid', p_actor,

          'postId', p_post_id,

          'day', v_day,

          'amount', '100',

          'status', 'credited',

          'entries', jsonb_build_array(v_entry)

        )

      );


      /* Wallet mutation */

      UPDATE lsp_runtime.wallets

      SET

        coins = coins + 100,

        revision = revision + 1

      WHERE uid = p_actor;


      /* Matching immutable ledger entry */

      INSERT INTO lsp_runtime.ledger (

        uid,
        revision,
        operation_id,
        asset,
        delta,
        balance_before,
        balance_after

      ) VALUES (

        p_actor,

        v_wallet.revision + 1,

        v_reward_operation,

        'coins',

        100,

        v_wallet.coins,

        v_wallet.coins + 100

      );

      v_rewarded := true;

    END IF;


    /* Persist post receipt, including non-rewarded posts */

    v_result := v_result || jsonb_build_object(

      'operationId', v_operation,

      'rewardOperationId', v_reward_operation,

      'rewarded', v_rewarded,

      'amount', CASE
        WHEN v_rewarded THEN 100
        ELSE 0
      END,

      'day', v_day,

      'replayed', false

    );

    INSERT INTO lsp_runtime.operations (

      operation_id,
      actor_scope,
      request_id,
      operation_type,
      payload_sha256,
      receipt

    ) VALUES (

      v_operation,

      v_scope,

      p_post_id,

      'social.post.create',

      v_hash,

      jsonb_build_object(

        'operationId', v_operation,

        'operationType', 'social.post.create',

        'actorUid', p_actor,

        'requestId', p_post_id,

        'result', v_result,

        'entries', '[]'::jsonb

      )

    );

    RETURN v_result;

  END;

END IF;



/* LSP_ATOMIC_SOCIAL_GIFT_V1 */

IF p_action = 'gift_post' THEN

  DECLARE
    v_id text;
    v_gift text;
    v_scope text;
    v_hash text;
    v_cost bigint;

    v_operation uuid := gen_random_uuid();
    v_previous lsp_runtime.operations%ROWTYPE;
    v_wallet lsp_runtime.wallets%ROWTYPE;

    v_change record;
    v_account text;

    v_before bigint;
    v_after bigint;
    v_revision bigint;

    v_profile jsonb;
    v_level bigint;
    v_exp bigint;

    v_gifts jsonb;
    v_total bigint;
    v_user_total bigint;

    v_entries jsonb := '[]'::jsonb;
    v_result jsonb;
    v_notification jsonb;

    v_max constant bigint := 9007199254740991;

  BEGIN

    /* Validate request */

    IF p_expected_revision IS NOT NULL
       OR p_actor = v_owner
       OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object'
       OR p_payload->>'id' IS DISTINCT FROM p_post_id
       OR p_payload->>'toUid' IS DISTINCT FROM v_owner
       OR (
         p_payload - ARRAY[
           'id','toUid','giftId','requestId'
         ]
       ) <> '{}'::jsonb
    THEN
      RAISE EXCEPTION 'CONTENT_INVALID_GIFT';
    END IF;

    v_id := p_payload->>'requestId';
    v_gift := p_payload->>'giftId';

    IF v_id IS NULL OR v_id !~
      '^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$'
    THEN
      RAISE EXCEPTION 'CONTENT_INVALID_GIFT_REQUEST_ID';
    END IF;


    /* Authoritative gift prices */

    v_cost := CASE v_gift

      WHEN 'rose' THEN 10
      WHEN 'beer' THEN 20
      WHEN 'cake' THEN 50
      WHEN 'diamond' THEN 100
      WHEN 'rocket' THEN 200
      WHEN 'crown' THEN 500
      WHEN 'car' THEN 1000
      WHEN 'castle' THEN 2000
      WHEN 'sword' THEN 5000
      WHEN 'phoenix' THEN 10000
      WHEN 'dragon' THEN 20000

      ELSE NULL

    END;

    IF v_cost IS NULL THEN
      RAISE EXCEPTION 'CONTENT_INVALID_GIFT_PRICE';
    END IF;


    /* Persistent request identity */

    v_scope := 'social:gift:' || p_actor;

    v_hash := encode(
      sha256(convert_to(
        jsonb_build_array(
          p_actor,
          v_owner,
          p_post_id,
          v_gift,
          v_cost
        )::text,
        'UTF8'
      )),
      'hex'
    );

    SELECT *
    INTO v_previous
    FROM lsp_runtime.operations

    WHERE actor_scope = v_scope
      AND request_id = v_id;

    IF FOUND THEN

      IF v_previous.operation_type
           IS DISTINCT FROM 'social.gift.send'

         OR v_previous.payload_sha256
           IS DISTINCT FROM v_hash

      THEN
        RAISE EXCEPTION 'CONTENT_REQUEST_CONFLICT';
      END IF;

      RETURN v_previous.receipt->'result'
        || jsonb_build_object('replayed', true);

    END IF;


    /* Verify social interaction permission */

    IF v_role IS DISTINCT FROM 'admin'

       AND v_owner_role IS DISTINCT FROM 'admin'

       AND NOT EXISTS (

         SELECT 1

         FROM lsp_runtime.relationships a
         CROSS JOIN lsp_runtime.relationships b

         WHERE a.uid = p_actor
           AND b.uid = v_owner

           AND NOT (
             v_owner = ANY(a.blocked_users)
           )

           AND NOT (
             p_actor = ANY(b.blocked_users)
           )

           AND (

             (
               v_owner = ANY(a.friends)
               AND p_actor = ANY(b.friends)
             )

             OR p_actor = ANY(b.incoming_requests)

           )

       )

    THEN
      RAISE EXCEPTION 'CONTENT_PERMISSION_DENIED';
    END IF;


    /* Lock authoritative post */

    SELECT *
    INTO v_post
    FROM lsp_runtime.posts
    WHERE post_id = p_post_id
    FOR UPDATE;

    IF NOT FOUND
       OR v_post.deleted_at IS NOT NULL
       OR v_post.owner_uid <> v_owner
    THEN
      RAISE EXCEPTION 'CONTENT_POST_NOT_FOUND';
    END IF;


    /* Lock wallets in deterministic order */

    FOR v_account IN

      SELECT uid COLLATE "C"

      FROM unnest(
        ARRAY[p_actor, v_owner]
      ) AS t(uid)

      ORDER BY uid COLLATE "C"

    LOOP

      PERFORM 1
      FROM lsp_runtime.wallets
      WHERE uid = v_account
      FOR UPDATE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'CONTENT_WALLET_NOT_FOUND';
      END IF;

    END LOOP;


    /* Apply all three wallet mutations */

    FOR v_change IN

      SELECT *
      FROM (
        VALUES
          (p_actor, 'coins', -v_cost, 1),
          (p_actor, 'coin_sent', v_cost, 2),
          (v_owner, 'coin_received', v_cost, 3)
      ) AS changes(uid, asset, delta, seq)

      ORDER BY seq

    LOOP

      SELECT *
      INTO STRICT v_wallet

      FROM lsp_runtime.wallets
      WHERE uid = v_change.uid;

      v_before := CASE v_change.asset

        WHEN 'coins' THEN v_wallet.coins
        WHEN 'coin_sent' THEN v_wallet.coin_sent
        WHEN 'coin_received' THEN v_wallet.coin_received

      END;

      v_after := v_before + v_change.delta;
      v_revision := v_wallet.revision + 1;

      IF v_after < 0 THEN
        RAISE EXCEPTION 'CONTENT_INSUFFICIENT_BALANCE';
      END IF;

      IF v_after > v_max OR v_revision > v_max THEN
        RAISE EXCEPTION 'CONTENT_WALLET_OVERFLOW';
      END IF;

      UPDATE lsp_runtime.wallets

      SET

        coins = CASE
          WHEN v_change.asset = 'coins'
          THEN v_after
          ELSE coins
        END,

        coin_sent = CASE
          WHEN v_change.asset = 'coin_sent'
          THEN v_after
          ELSE coin_sent
        END,

        coin_received = CASE
          WHEN v_change.asset = 'coin_received'
          THEN v_after
          ELSE coin_received
        END,

        revision = v_revision

      WHERE uid = v_change.uid;

      v_entries := v_entries || jsonb_build_array(

        jsonb_build_object(

          'uid', v_change.uid,
          'asset', v_change.asset,
          'delta', v_change.delta::text,
          'balanceBefore', v_before::text,
          'balanceAfter', v_after::text,
          'revision', v_revision::text

        )

      );

    END LOOP;


    /* Atomic EXP and Level progression */

    FOR v_account IN

      SELECT uid COLLATE "C"
      FROM unnest(
        ARRAY[p_actor, v_owner]
      ) AS t(uid)
      ORDER BY uid COLLATE "C"

    LOOP

      SELECT profile_data
      INTO STRICT v_profile

      FROM lsp_accounts.profiles
      WHERE uid = v_account
      FOR UPDATE;

      v_level := COALESCE(
        (v_profile->>'level')::bigint,
        1
      );

      v_exp := COALESCE(
        (v_profile->>'exp')::bigint,
        0
      );

      IF v_level < 1
         OR v_level > v_max
         OR v_exp < 0
         OR v_exp > v_max
         OR v_exp >= v_level * 100
      THEN
        RAISE EXCEPTION 'CONTENT_INVALID_PROGRESSION';
      END IF;

      v_exp := v_exp + CASE

        WHEN v_account = p_actor
        THEN v_cost / 2

        ELSE v_cost

      END;

      WHILE v_exp >= v_level * 100 LOOP

        v_exp := v_exp - v_level * 100;
        v_level := v_level + 1;

      END LOOP;

      IF v_level > v_max OR v_exp > v_max THEN
        RAISE EXCEPTION 'CONTENT_PROGRESSION_OVERFLOW';
      END IF;

      UPDATE lsp_accounts.profiles

      SET profile_data = profile_data ||
        jsonb_build_object(
          'level', v_level,
          'exp', v_exp
        )

      WHERE uid = v_account;

    END LOOP;


    /* Atomic gift statistics */

    v_gifts := COALESCE(

      v_post.payload->'gifts',

      '{"total":0,"byUser":{}}'::jsonb

    );

    IF jsonb_typeof(v_gifts) IS DISTINCT FROM 'object'

       OR jsonb_typeof(v_gifts->'byUser')
          IS DISTINCT FROM 'object'

    THEN
      RAISE EXCEPTION 'CONTENT_INVALID_GIFT_STATISTICS';
    END IF;

    v_total := (v_gifts->>'total')::bigint;

    v_user_total := COALESCE(

      (v_gifts->'byUser'->>p_actor)::bigint,
      0

    );

    IF v_total IS NULL

       OR v_total < 0

       OR v_user_total < 0

       OR v_user_total > v_total

       OR v_total > v_max - v_cost

    THEN
      RAISE EXCEPTION 'CONTENT_GIFT_STATISTICS_OVERFLOW';
    END IF;

    v_total := v_total + v_cost;
    v_user_total := v_user_total + v_cost;

    v_gifts := jsonb_set(

      v_gifts,
      ARRAY['byUser', p_actor],
      to_jsonb(v_user_total),
      true

    );

    v_gifts := jsonb_set(
      v_gifts,
      '{total}',
      to_jsonb(v_total)
    );

    UPDATE lsp_runtime.posts

    SET

      payload = jsonb_set(
        payload,
        '{gifts}',
        v_gifts,
        true
      ),

      revision = revision + 1

    WHERE post_id = p_post_id

    RETURNING * INTO v_post;


    /* Durable notification in the same transaction */

    v_notification := jsonb_build_object(

      'type', 'post-gift',
      'from', p_actor,
      'postId', p_post_id,
      'amount', v_cost,

      'text',
        p_actor || ' gifted you ' ||
        v_cost::text || ' diamonds',

      'time',
        floor(
          extract(epoch FROM clock_timestamp()) * 1000
        )::bigint,

      'read', false,
      'seen', false,
      'delivered', false

    );

    PERFORM lsp_runtime.write_inbox_item_v1(

      p_actor,
      p_auth_version,
      v_owner,
      'append',
      NULL::bigint,
      NULL::bigint,
      'gift-' || v_operation::text,
      v_notification

    );


    /* Immutable operation receipt */

    v_result := jsonb_build_object(

      'ok', true,

      'operationId', v_operation,
      'requestId', v_id,
      'postId', p_post_id,

      'fromUid', p_actor,
      'toUid', v_owner,
      'giftId', v_gift,

      'amount', v_cost,
      'total', v_total,
      'revision', v_post.revision::text,

      'replayed', false

    );

    INSERT INTO lsp_runtime.operations (

      operation_id,
      actor_scope,
      request_id,
      operation_type,
      payload_sha256,
      receipt

    ) VALUES (

      v_operation,
      v_scope,
      v_id,
      'social.gift.send',
      v_hash,

      jsonb_build_object(

        'operationId', v_operation,
        'operationType', 'social.gift.send',
        'requestId', v_id,
        'fromUid', p_actor,
        'toUid', v_owner,
        'postId', p_post_id,
        'giftId', v_gift,
        'amount', v_cost::text,
        'status', 'sent',
        'entries', v_entries,
        'result', v_result

      )

    );


    /* Matching immutable ledger entries */

    INSERT INTO lsp_runtime.ledger (

      uid,
      revision,
      operation_id,
      asset,
      delta,
      balance_before,
      balance_after

    )

    SELECT

      item->>'uid',
      (item->>'revision')::bigint,
      v_operation,
      item->>'asset',
      (item->>'delta')::bigint,
      (item->>'balanceBefore')::bigint,
      (item->>'balanceAfter')::bigint

    FROM jsonb_array_elements(v_entries) AS t(item);

    RETURN v_result;

  END;

END IF;