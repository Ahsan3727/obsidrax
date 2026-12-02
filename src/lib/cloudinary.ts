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

/** Generate a short-lived signed download URL for an authenticated Cloudinary asset. */
export function createSignedAssetUrl(publicId: string, ttlSeconds = 300): string {
  const env = getRawEnv();
  const cloudName = env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Cloudinary credentials are not configured.");
  }

  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
  const format = "png";
  const toSign = `expires_at=${expiresAt}&public_id=${publicId}&type=authenticated${apiSecret}`;
  const signature = crypto.createHash("sha1").update(toSign).digest("hex");

  const qs = new URLSearchParams({
    api_key: apiKey,
    expires_at: String(expiresAt),
    public_id: publicId,
    signature,
    type: "authenticated",
    format,
  });

  return `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/download?${qs.toString()}`;
}
