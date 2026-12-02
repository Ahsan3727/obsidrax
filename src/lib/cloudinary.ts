import crypto from "crypto";
import { getRawEnv } from "./env";

export interface SignedUploadPayload {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  type: "authenticated";
  signature: string;
  uploadUrl: string;
}

/**
 * Generate a server-signed Cloudinary upload payload using `type: "authenticated"`.
 * Private user uploads (such as future verification or receipt images) must never use public upload URLs.
 */
export function createAuthenticatedUploadSignature(subFolder = "private"): SignedUploadPayload {
  const env = getRawEnv();
  const cloudName = env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Cloudinary credentials are not configured.");
  }

  const safeFolder = `obsidrax/${subFolder.replace(/[^a-zA-Z0-9_-]/g, "") || "private"}`;
  const timestamp = Math.floor(Date.now() / 1000);

  // Cloudinary signs sorted key=value pairs joined by "&", followed directly by api_secret.
  const paramsToSign: Record<string, string | number> = {
    folder: safeFolder,
    timestamp,
    type: "authenticated",
  };
  const serialized = Object.keys(paramsToSign)
    .sort()
    .map((k) => `${k}=${paramsToSign[k]}`)
    .join("&");

  const signature = crypto
    .createHash("sha1")
    .update(`${serialized}${apiSecret}`)
    .digest("hex");

  return {
    cloudName,
    apiKey,
    timestamp,
    folder: safeFolder,
    type: "authenticated",
    signature,
    uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
  };
}

/** Validate Cloudinary public_id belongs strictly inside OBSIDRAX private folders. */
export function isValidObsidraxPublicId(publicId: string): boolean {
  return /^obsidrax\/(deposit_receipt|support_attachment|kyc_preview|private)\/[a-zA-Z0-9_-]{4,120}$/.test(
    publicId.trim()
  );
}

/** Generate a short-lived signed download URL for an authenticated Cloudinary asset. */
export function createSignedAssetUrl(publicId: string, format = "png", ttlSeconds = 300): string {
  const env = getRawEnv();
  const cloudName = env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Cloudinary credentials are not configured.");
  }

  const safeFormat = format.replace(/[^a-z0-9]/gi, "").toLowerCase() || "png";
  const timestamp = Math.floor(Date.now() / 1000);
  const expiresAt = timestamp + ttlSeconds;
  const params: Record<string, string | number> = {
    expires_at: expiresAt,
    format: safeFormat,
    public_id: publicId,
    timestamp,
    type: "authenticated",
  };
  const serialized = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  const signature = crypto.createHash("sha1").update(`${serialized}${apiSecret}`).digest("hex");

  const qs = new URLSearchParams({
    api_key: apiKey,
    expires_at: String(expiresAt),
    format: safeFormat,
    public_id: publicId,
    signature,
    timestamp: String(timestamp),
    type: "authenticated",
  });

  return `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/download?${qs.toString()}`;
}

/** Fetch an authenticated Cloudinary asset server-side using Basic API credentials fallback or signed download. */
export async function fetchAuthenticatedAsset(publicId: string, format = "png"): Promise<{
  ok: boolean;
  status: number;
  contentType: string;
  body?: ArrayBuffer;
}> {
  const signedUrl = createSignedAssetUrl(publicId, format, 120);
  const res = await fetch(signedUrl, { cache: "no-store" });
  if (!res.ok) {
    return { ok: false, status: res.status, contentType: "application/octet-stream" };
  }
  const contentType = res.headers.get("content-type") || `image/${format === "jpg" ? "jpeg" : format}`;
  const body = await res.arrayBuffer();
  return { ok: true, status: 200, contentType, body };
}
