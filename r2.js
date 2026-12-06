const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand
} = require("@aws-sdk/client-s3");


const r2 = new S3Client({
  region: "auto",
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY,
    secretAccessKey: process.env.R2_SECRET_KEY
  }
});


/* ==========================================
   PUBLIC MEDIA STORAGE
========================================== */

async function uploadToR2(buffer, key, mime) {

  await r2.send(new PutObjectCommand({

    Bucket: process.env.R2_BUCKET,
    Key: key,
    Body: buffer,
    ContentType: mime,
    ContentDisposition: "inline",
    CacheControl: "public, max-age=31536000"

  }));

  return `${process.env.R2_PUBLIC_URL}/${key}`;

}


/* ==========================================
   PRIVATE DISPUTE STORAGE V1.1F.2C
========================================== */

let privateDisputeClient;

function getPrivateDisputeStorage() {

  const bucket =
    process.env.LSP_R2_DISPUTE_BUCKET;

  const accessKeyId =
    process.env.LSP_R2_DISPUTE_ACCESS_KEY;

  const secretAccessKey =
    process.env.LSP_R2_DISPUTE_SECRET_KEY;

  if (
    bucket !== "livestreampro-disputes-private" ||

    bucket === process.env.R2_BUCKET ||

    bucket === process.env.LSP_R2_BACKUP_BUCKET ||

    !process.env.R2_ACCOUNT_ID ||

    !accessKeyId ||

    !secretAccessKey
  ) {

    throw new Error(
      "PRIVATE_DISPUTE_STORAGE_NOT_CONFIGURED"
    );

  }

  if (!privateDisputeClient) {

    privateDisputeClient = new S3Client({

      region: "auto",

      endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,

      credentials: {
        accessKeyId,
        secretAccessKey
      }

    });

  }

  return {
    client: privateDisputeClient,
    bucket
  };

}


/* ==========================================
   PRIVATE EVIDENCE UPLOAD
========================================== */

async function uploadPrivateDispute(
  buffer,
  key,
  mime
) {

  const { client, bucket } =
    getPrivateDisputeStorage();

  await client.send(new PutObjectCommand({

    Bucket: bucket,
    Key: key,
    Body: buffer,
    ContentType: mime,
    ContentDisposition: "inline",
    CacheControl: "private, no-store"

  }));

}


/* ==========================================
   PRIVATE EVIDENCE READ
========================================== */

async function readPrivateDispute(
  key,
  range
) {

  const { client, bucket } =
    getPrivateDisputeStorage();

  return client.send(new GetObjectCommand({

    Bucket: bucket,
    Key: key,

    ...(range ? { Range: range } : {})

  }));

}


module.exports = {

  uploadToR2,

  uploadPrivateDispute,

  readPrivateDispute

};