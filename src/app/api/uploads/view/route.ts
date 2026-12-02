import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/api-guard";
import { fetchAuthenticatedAsset, isValidObsidraxPublicId } from "@/lib/cloudinary";
import { can } from "@/lib/rbac";
import { safeError } from "@/lib/security";
import { Store } from "@/lib/store";

export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.res;

  const depositId = req.nextUrl.searchParams.get("depositId")?.trim();
  if (!depositId) return safeError(400, "Deposit ID required.");

  const dep = await Store.getDepositById(depositId);
  if (!dep) return safeError(404, "Receipt not found.");

  const isStaffTx = can(auth.ctx.role, "tx");
  if (!isStaffTx && dep.userId !== auth.ctx.userId) {
    return safeError(403, "Forbidden.");
  }

  if (!isValidObsidraxPublicId(dep.receiptPublicId)) {
    return safeError(400, "Invalid receipt asset identifier.");
  }

  try {
    const asset = await fetchAuthenticatedAsset(dep.receiptPublicId, dep.receiptFormat || "png");
    if (!asset.ok || !asset.body) {
      return safeError(404, "Unable to fetch authenticated receipt from storage.");
    }
    return new NextResponse(asset.body, {
      status: 200,
      headers: {
        "Content-Type": asset.contentType,
        "Cache-Control": "private, no-store, max-age=0",
      },
    });
  } catch {
    return safeError(500, "Storage error while loading receipt.");
  }
}
