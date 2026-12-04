/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22 - 5F.3B.3B

   DURABLE LIVE CLOSE RECEIPT

   SOURCE CANDIDATE ONLY
   NO PRODUCTION INSTALLATION
   NO AUTOMATIC REPLAY
========================================== */


/* ==========================================
   01 - INDEPENDENT CLOSE RECEIPT TABLE
========================================== */

CREATE TABLE lsp_runtime.live_close_receipts_v1 (

  operation_id uuid PRIMARY KEY,

  request_id text NOT NULL UNIQUE,

  intent jsonb NOT NULL,

  auth_version_sha256 text NOT NULL,

  stage text NOT NULL DEFAULT 'PREPARED',

  item_key bigint,

  created_at timestamptz NOT NULL
    DEFAULT clock_timestamp(),

  committed_at timestamptz,

  CHECK (
    request_id ~ '^notify-[a-f0-9]{64}$'
  ),

  CHECK (
    auth_version_sha256 ~ '^[a-f0-9]{64}$'
  ),

  CHECK (
    jsonb_typeof(intent) = 'object'
  ),

  CHECK (
    intent->>'operationId' IS NOT NULL
    AND intent->>'operationId' = operation_id::text
  ),

  CHECK (
    intent->>'requestId' IS NOT NULL
    AND intent->>'requestId' = request_id
  ),

  CHECK (

    (
      stage = 'PREPARED'
      AND item_key IS NULL
      AND committed_at IS NULL
    )

    OR

    (
      stage = 'COMMITTED'
      AND item_key IS NOT NULL
      AND committed_at IS NOT NULL
    )

  )

);

REVOKE ALL ON TABLE
  lsp_runtime.live_close_receipts_v1
FROM PUBLIC;


/* ==========================================
   02 - CLOSE INTENT VALIDATION
========================================== */

CREATE FUNCTION lsp_runtime.validate_live_close_v1(
  p_intent jsonb
)

RETURNS void

LANGUAGE plpgsql

SET search_path = pg_catalog, pg_temp

AS $function$

DECLARE

  v_event text;
  v_request text;
  v_start bigint;
  v_close bigint;

BEGIN

  IF jsonb_typeof(p_intent)
       IS DISTINCT FROM 'object'

  THEN

    RAISE EXCEPTION 'LIVE_CLOSE_INVALID_INTENT';

  END IF;


  IF NOT (
    p_intent ?& ARRAY[
      'roomId',
      'ownerUid',
      'liveStartTs',
      'closeTime',
      'operationId',
      'oldRevision',
      'revision',
      'eventId',
      'requestId',
      'payload'
    ]
  )

  OR p_intent - ARRAY[
      'roomId',
      'ownerUid',
      'liveStartTs',
      'closeTime',
      'operationId',
      'oldRevision',
      'revision',
      'eventId',
      'requestId',
      'payload'
    ] <> '{}'::jsonb

  THEN

    RAISE EXCEPTION 'LIVE_CLOSE_INVALID_FIELDS';

  END IF;


  IF EXISTS (

    SELECT 1

    FROM unnest(ARRAY[
      'roomId',
      'ownerUid',
      'operationId',
      'oldRevision',
      'revision',
      'eventId',
      'requestId'
    ]) AS k(name)

    WHERE jsonb_typeof(p_intent->k.name)
      IS DISTINCT FROM 'string'

  ) THEN

    RAISE EXCEPTION 'LIVE_CLOSE_INVALID_FIELD_TYPE';

  END IF;


  IF char_length(p_intent->>'roomId')
       NOT BETWEEN 1 AND 128

    OR char_length(p_intent->>'ownerUid')
       NOT BETWEEN 1 AND 128

    OR btrim(p_intent->>'roomId')
       <> p_intent->>'roomId'

    OR btrim(p_intent->>'ownerUid')
       <> p_intent->>'ownerUid'

    OR p_intent->>'roomId' ~ '[[:cntrl:]]'

    OR p_intent->>'ownerUid' ~ '[[:cntrl:]]'

  THEN

    RAISE EXCEPTION 'LIVE_CLOSE_INVALID_IDENTITY';

  END IF;


  IF p_intent->>'operationId'
       !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'

    OR p_intent->>'oldRevision'
       !~ '^[a-f0-9]{64}$'

    OR p_intent->>'revision'
       !~ '^[a-f0-9]{64}$'

    OR p_intent->>'oldRevision'
       = p_intent->>'revision'

  THEN

    RAISE EXCEPTION 'LIVE_CLOSE_INVALID_REVISION';

  END IF;


  IF jsonb_typeof(p_intent->'liveStartTs')
       IS DISTINCT FROM 'number'

    OR jsonb_typeof(p_intent->'closeTime')
       IS DISTINCT FROM 'number'

    OR p_intent->>'liveStartTs'
       !~ '^[1-9][0-9]{0,15}$'

    OR p_intent->>'closeTime'
       !~ '^[1-9][0-9]{0,15}$'

  THEN

    RAISE EXCEPTION 'LIVE_CLOSE_INVALID_TIMESTAMP';

  END IF;


  v_start := (p_intent->>'liveStartTs')::bigint;
  v_close := (p_intent->>'closeTime')::bigint;

  IF v_start > 9007199254740991
    OR v_close > 9007199254740991
    OR v_close < v_start

  THEN

    RAISE EXCEPTION 'LIVE_CLOSE_INVALID_TIMESTAMP';

  END IF;


  /* Stable event identity */

  v_event := 'live-close-v1-' ||

    encode(

      sha256(

        convert_to(

          '[' ||

          to_json(p_intent->>'roomId')::text || ',' ||

          to_json(p_intent->>'ownerUid')::text || ',' ||

          v_start::text || ',' ||

          to_json(p_intent->>'operationId')::text ||

          ']',

          'UTF8'

        )

      ),

      'hex'

    );


  /* Stable notification request identity */

  v_request := 'notify-' ||

    encode(

      sha256(

        convert_to(

          '[' ||

          to_json(p_intent->>'ownerUid')::text || ',' ||

          to_json(p_intent->>'ownerUid')::text || ',' ||

          '"system",' ||

          to_json(v_event)::text ||

          ']',

          'UTF8'

        )

      ),

      'hex'

    );


  IF p_intent->>'eventId'
       IS DISTINCT FROM v_event

    OR p_intent->>'requestId'
       IS DISTINCT FROM v_request

  THEN

    RAISE EXCEPTION 'LIVE_CLOSE_REQUEST_ID_MISMATCH';

  END IF;


  IF p_intent->'payload'

    IS DISTINCT FROM jsonb_build_object(

      'type', 'system',

      'text', 'Your livestream room has been closed',

      'time', v_close

    )

  THEN

    RAISE EXCEPTION 'LIVE_CLOSE_INVALID_PAYLOAD';

  END IF;

END;

$function$;


/* ==========================================
   03 - TRUSTED ACCOUNT AUTHORIZATION

   Same account lifecycle lock namespace
   used by write_inbox_item_v1().
========================================== */

CREATE FUNCTION lsp_runtime.assert_live_close_actor_v1(

  p_uid text,

  p_auth_version text

)

RETURNS void

LANGUAGE plpgsql

SET search_path = pg_catalog, pg_temp

AS $function$

DECLARE

  v_version text;

BEGIN

  IF p_uid IS NULL
    OR p_auth_version IS NULL

    OR char_length(p_auth_version)
       NOT BETWEEN 1 AND 256

  THEN

    RAISE EXCEPTION 'LIVE_CLOSE_AUTH_REQUIRED';

  END IF;


  PERFORM pg_advisory_xact_lock(

    hashtextextended(

      'lsp-account-lifecycle:' || p_uid,

      0

    )

  );


  SELECT COALESCE(

    NULLIF(
      c.credential_data->>'authVersion',
      ''
    ),

    'legacy'

  )

  INTO v_version

  FROM lsp_accounts.credentials c

  WHERE c.uid = p_uid

    AND COALESCE(

      c.authorization_data
        ->'profile'
        ->'accountBlocked',

      'false'::jsonb

    ) = 'false'::jsonb

    AND NOT EXISTS (

      SELECT 1

      FROM lsp_accounts.closures x

      WHERE x.uid = p_uid

    )

    AND NOT EXISTS (

      SELECT 1

      FROM lsp_deletion_stage.tombstones t

      WHERE t.uid_hash = encode(

        sha256(convert_to(p_uid, 'UTF8')),

        'hex'

      )

    );


  IF NOT FOUND
    OR v_version IS DISTINCT FROM p_auth_version

  THEN

    RAISE EXCEPTION 'LIVE_CLOSE_AUTH_DENIED';

  END IF;

END;

$function$;


/* ==========================================
   04 - PREPARE DURABLE RECEIPT

   Duplicate PREPARE is rejected.
   Existing evidence is never overwritten.
========================================== */

CREATE FUNCTION lsp_runtime.prepare_live_close_v1(

  p_intent jsonb,

  p_auth_version text

)

RETURNS jsonb

LANGUAGE plpgsql

SECURITY DEFINER

SET search_path = pg_catalog, pg_temp

AS $function$

BEGIN

  PERFORM lsp_runtime.validate_live_close_v1(
    p_intent
  );

  PERFORM lsp_runtime.assert_live_close_actor_v1(

    p_intent->>'ownerUid',

    p_auth_version

  );


  INSERT INTO lsp_runtime.live_close_receipts_v1 (

    operation_id,

    request_id,

    intent,

    auth_version_sha256,

    stage

  )

  VALUES (

    (p_intent->>'operationId')::uuid,

    p_intent->>'requestId',

    p_intent,

    encode(

      sha256(convert_to(p_auth_version, 'UTF8')),

      'hex'

    ),

    'PREPARED'

  );


  RETURN jsonb_build_object(

    'ok', true,

    'stage', 'PREPARED',

    'operationId', p_intent->>'operationId',

    'requestId', p_intent->>'requestId'

  );

END;

$function$;


/* ==========================================
   05 - ATOMIC NOTIFICATION + CLOSE RECEIPT

   Never automatically replay an existing
   COMMITTED operation.
========================================== */

CREATE FUNCTION lsp_runtime.commit_live_close_v1(

  p_intent jsonb,

  p_auth_version text

)

RETURNS jsonb

LANGUAGE plpgsql

SECURITY DEFINER

SET search_path = pg_catalog, pg_temp

AS $function$

DECLARE

  v_receipt
    lsp_runtime.live_close_receipts_v1%ROWTYPE;

  v_payload jsonb;
  v_outcome jsonb;
  v_uid text;
  v_changed integer;

BEGIN

  PERFORM lsp_runtime.validate_live_close_v1(
    p_intent
  );

  v_uid := p_intent->>'ownerUid';

  PERFORM lsp_runtime.assert_live_close_actor_v1(

    v_uid,

    p_auth_version

  );


  SELECT *

  INTO v_receipt

  FROM lsp_runtime.live_close_receipts_v1

  WHERE operation_id =
    (p_intent->>'operationId')::uuid

  FOR UPDATE;


  IF NOT FOUND THEN

    RAISE EXCEPTION 'LIVE_CLOSE_RECEIPT_NOT_FOUND';

  END IF;


  IF v_receipt.stage <> 'PREPARED'

    OR v_receipt.intent
       IS DISTINCT FROM p_intent

    OR v_receipt.request_id
       IS DISTINCT FROM p_intent->>'requestId'

    OR v_receipt.auth_version_sha256
       IS DISTINCT FROM encode(

         sha256(convert_to(p_auth_version, 'UTF8')),

         'hex'

       )

  THEN

    RAISE EXCEPTION 'LIVE_CLOSE_RECEIPT_CONFLICT';

  END IF;


  /* Exact persistent notification payload */

  v_payload :=

    p_intent->'payload' ||

    jsonb_build_object(

      'read', false,

      'seen', false,

      'delivered', false

    );


  /* Existing authorized inbox writer */

  v_outcome := lsp_runtime.write_inbox_item_v1(

    v_uid,

    p_auth_version,

    v_uid,

    'append',

    NULL::bigint,

    NULL::bigint,

    p_intent->>'requestId',

    v_payload

  );


  IF v_outcome->'ok'
       IS DISTINCT FROM 'true'::jsonb

    OR v_outcome->'replayed'
       IS DISTINCT FROM 'false'::jsonb

    OR jsonb_typeof(v_outcome->'itemKey')
       IS DISTINCT FROM 'string'

    OR v_outcome->>'itemKey'
       !~ '^-?[0-9]+$'

  THEN

    RAISE EXCEPTION 'LIVE_CLOSE_INBOX_RESULT_INVALID';

  END IF;


  /* Same transaction as notification append */

  UPDATE lsp_runtime.live_close_receipts_v1

  SET

    stage = 'COMMITTED',

    item_key =
      (v_outcome->>'itemKey')::bigint,

    committed_at = clock_timestamp()

  WHERE operation_id =
    v_receipt.operation_id

    AND stage = 'PREPARED'

    AND item_key IS NULL;


  GET DIAGNOSTICS v_changed = ROW_COUNT;

  IF v_changed <> 1 THEN

    RAISE EXCEPTION 'LIVE_CLOSE_FINALIZATION_FAILED';

  END IF;


  RETURN v_outcome ||

    jsonb_build_object(

      'stage', 'COMMITTED',

      'operationId', p_intent->>'operationId',

      'requestId', p_intent->>'requestId'

    );

END;

$function$;


/* ==========================================
   06 - INDEPENDENT RECEIPT READBACK

   Does not depend on notification still
   being present in the user's inbox.
========================================== */

CREATE FUNCTION lsp_runtime.read_live_close_v1(

  p_operation_id uuid,

  p_request_id text

)

RETURNS jsonb

LANGUAGE sql

STABLE

SECURITY DEFINER

SET search_path = pg_catalog, pg_temp

AS $function$

  SELECT jsonb_build_object(

    'operationId', r.operation_id::text,

    'requestId', r.request_id,

    'intent', r.intent,

    'stage', r.stage,

    'itemKey', r.item_key::text,

    'committedAt', r.committed_at

  )

  FROM lsp_runtime.live_close_receipts_v1 r

  WHERE r.operation_id = p_operation_id

    AND r.request_id = p_request_id;

$function$;


/* ==========================================
   07 - DENY PUBLIC ACCESS

   Restricted role grants will be installed
   separately after ACL verification.
========================================== */

REVOKE ALL ON FUNCTION
  lsp_runtime.validate_live_close_v1(jsonb)
FROM PUBLIC;

REVOKE ALL ON FUNCTION
  lsp_runtime.assert_live_close_actor_v1(text,text)
FROM PUBLIC;

REVOKE ALL ON FUNCTION
  lsp_runtime.prepare_live_close_v1(jsonb,text)
FROM PUBLIC;

REVOKE ALL ON FUNCTION
  lsp_runtime.commit_live_close_v1(jsonb,text)
FROM PUBLIC;

REVOKE ALL ON FUNCTION
  lsp_runtime.read_live_close_v1(uuid,text)
FROM PUBLIC;

/* ==========================================
   08 - UNIQUE LIVE GENERATION RECEIPT

   One close receipt per livestream generation.
========================================== */

CREATE UNIQUE INDEX live_close_generation_unique_v1

ON lsp_runtime.live_close_receipts_v1 (

  (intent->>'roomId'),

  (intent->>'ownerUid'),

  (intent->>'liveStartTs')

);

