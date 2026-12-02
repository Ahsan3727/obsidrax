import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { isAdminRole } from "@/lib/rbac";
import { LoginClient } from "@/components/auth/LoginClient";

export default async function LoginPage() {
  const session = await getSession();
  if (session?.user) {
    redirect(isAdminRole(session.user.role) ? "/admin" : "/dashboard");
  }
  return <LoginClient />;
}
