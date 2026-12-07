/**
 * Optional S3-compatible object storage (Neon Object Storage, AWS S3, R2…).
 *
 * The user pastes values into Server/.env; when any required piece is
 * missing, storage is simply disabled and room photos keep working as
 * inline data-URLs. Nothing else in the app depends on this module.
 *
 * Required env (STORAGE_* wins, standard AWS_* accepted as fallback —
 * `neon deploy` / `neon env pull` writes the AWS_* names):
 *   STORAGE_BUCKET  (or first of STORAGE_BUCKETS split on comma — Neon has no bucket var)
 *   STORAGE_ENDPOINT  (fallback AWS_ENDPOINT_URL_S3)  e.g. https://br-xxx.storage.c-2.us-east-2.aws.neon.tech
 *   STORAGE_REGION    (fallback AWS_REGION)           e.g. us-east-2
 *   STORAGE_ACCESS_KEY_ID     (fallback AWS_ACCESS_KEY_ID)      — Neon token_id
 *   STORAGE_SECRET_ACCESS_KEY (fallback AWS_SECRET_ACCESS_KEY)  — Neon s3_secret_access_key
 * Optional:
 *   STORAGE_PUBLIC_BASE_URL — overrides the public file URL base (CDN origin).
 *   STORAGE_MAX_MB          — per-file cap, default 5.
 *   STORAGE_URL_EXPIRES_SEC — presigned PUT lifetime, default 300.
 *
 * IMPORTANT: create the bucket with public-read access
 * (`neon config add bucket <name> --access public_read`) — the viewer loads
 * photos anonymously, so a private bucket's images would never render.
 */
const { config } = require('./env');

const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const EXT_BY_TYPE = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };

function pick(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim() !== '') return String(value).trim();
  }
  return '';
}

function storageConfig() {
  const bucket = pick(process.env.STORAGE_BUCKET, (process.env.STORAGE_BUCKETS || '').split(',')[0]);
  const endpoint = pick(process.env.STORAGE_ENDPOINT, process.env.AWS_ENDPOINT_URL_S3);
  const region = pick(process.env.STORAGE_REGION, process.env.AWS_REGION);
  const accessKeyId = pick(process.env.STORAGE_ACCESS_KEY_ID, process.env.AWS_ACCESS_KEY_ID);
  const secretAccessKey = pick(process.env.STORAGE_SECRET_ACCESS_KEY, process.env.AWS_SECRET_ACCESS_KEY);
  const publicBaseUrl = pick(process.env.STORAGE_PUBLIC_BASE_URL).replace(/\/+$/, '');
  const maxMb = Number(process.env.STORAGE_MAX_MB) > 0 ? Number(process.env.STORAGE_MAX_MB) : 5;
  const expiresSec = Number(process.env.STORAGE_URL_EXPIRES_SEC) > 0
    ? Math.min(Number(process.env.STORAGE_URL_EXPIRES_SEC), 3600)
    : 300;
  return { bucket, endpoint, region, accessKeyId, secretAccessKey, publicBaseUrl, maxMb, expiresSec };
}

function isStorageEnabled() {
  const { bucket, endpoint, region, accessKeyId, secretAccessKey } = storageConfig();
  return Boolean(bucket && endpoint && region && accessKeyId && secretAccessKey);
}

function missingStorageVars() {
  const { bucket, endpoint, region, accessKeyId, secretAccessKey } = storageConfig();
  const missing = [];
  if (!bucket) missing.push('STORAGE_BUCKET');
  if (!endpoint) missing.push('STORAGE_ENDPOINT');
  if (!region) missing.push('STORAGE_REGION');
  if (!accessKeyId) missing.push('STORAGE_ACCESS_KEY_ID');
  if (!secretAccessKey) missing.push('STORAGE_SECRET_ACCESS_KEY');
  return missing;
}

let clientPromise = null;

async function getStorageClient() {
  if (!clientPromise) {
    clientPromise = import('@aws-sdk/client-s3').then(({ S3Client }) => {
      const { endpoint, region, accessKeyId, secretAccessKey } = storageConfig();
      // Neon Object Storage requires path-style addressing (bucket in the
      // path, never as a subdomain) — see Neon docs "S3 compatibility".
      return new S3Client({
        endpoint, region, forcePathStyle: true,
        credentials: { accessKeyId, secretAccessKey },
      });
    });
  }
  return clientPromise;
}

/** Public https URL a viewer can load anonymously (bucket must be public_read). */
function publicFileUrl(key) {
  const { endpoint, bucket, publicBaseUrl } = storageConfig();
  const base = publicBaseUrl || `${endpoint.replace(/\/+$/, '')}/${bucket}`;
  return `${base}/${String(key).replace(/^\/+/, '')}`;
}

/**
 * Mint a presigned PUT for one room photo. Returns { key, uploadUrl, fileUrl }.
 * Throws with status 400/503 on bad input or unconfigured storage.
 */
async function createPhotoUpload({ filename, contentType, size } = {}) {
  const { bucket, maxMb, expiresSec } = storageConfig();
  if (!isStorageEnabled()) {
    const error = new Error(`Object storage is not configured (missing: ${missingStorageVars().join(', ')})`);
    error.status = 503;
    throw error;
  }
  const type = String(contentType || '').toLowerCase().split(';')[0].trim();
  if (!IMAGE_TYPES.has(type)) {
    const error = new Error('Only PNG, JPEG, WebP or GIF photos can be uploaded');
    error.status = 400;
    throw error;
  }
  if (size !== undefined && size !== null && size !== '') {
    const bytes = Number(size);
    if (!Number.isFinite(bytes) || bytes <= 0 || bytes > maxMb * 1024 * 1024) {
      const error = new Error(`Photo must be under ${maxMb}MB`);
      error.status = 400;
      throw error;
    }
  }
  const ext = EXT_BY_TYPE[type];
  const { randomUUID } = require('crypto');
  const key = `room-photos/${randomUUID()}.${ext}`;
  const [s3, presigner] = await Promise.all([
    getStorageClient(),
    import('@aws-sdk/s3-request-presigner').then((m) => m.getSignedUrl),
  ]);
  const { PutObjectCommand } = await import('@aws-sdk/client-s3');
  const uploadUrl = await presigner(s3, new PutObjectCommand({
    Bucket: bucket, Key: key, ContentType: type, CacheControl: 'public, max-age=31536000, immutable',
  }), { expiresIn: expiresSec });
  void filename; // key is server-generated; original name is never trusted
  return { key, uploadUrl, fileUrl: publicFileUrl(key) };
}

module.exports = {
  storageConfig,
  isStorageEnabled,
  missingStorageVars,
  publicFileUrl,
  createPhotoUpload,
};
