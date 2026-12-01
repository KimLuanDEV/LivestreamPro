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