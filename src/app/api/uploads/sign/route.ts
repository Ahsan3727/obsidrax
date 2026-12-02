import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/api-guard";
import { createAuthenticatedUploadSignature } from "@/lib/cloudinary";
import { getEnvStatus } from "@/lib/env";
import { checkRateLimit, getClientIp, safeError } from "@/lib/security";

const SignSchema = z.object({
  purpose: z.enum(["deposit_receipt", "support_attachment", "kyc_preview"]).default("deposit_receipt"),
});

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.res;

  const ip = getClientIp(req);
  const limit = checkRateLimit(`upload-sign:${auth.ctx.userId}:${ip}`, 15, 5 * 60 * 1000);
  if (!limit.allowed) {
    return safeError(429, "Too many upload requests. Please wait.");
  }

  const envStatus = getEnvStatus();
  if (!envStatus.cloudinaryConfigured) {
    return safeError(503, "Private upload storage is not configured in environment.");
  }

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const parsed = SignSchema.safeParse(body);
  if (!parsed.success) return safeError(400, "Invalid upload purpose.");

  try {
    const signed = createAuthenticatedUploadSignature(parsed.data.purpose);
    return NextResponse.json({
      signed,
      policy: {
        maxBytes: 5 * 1024 * 1024,
        allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
        deliveryType: "authenticated",
      },
    });
  } catch {
    return safeError(500, "Failed to sign upload parameters.");
  }
}
