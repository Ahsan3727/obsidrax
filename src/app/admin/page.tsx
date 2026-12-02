import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { isAdminRole } from "@/lib/rbac";
import { AdminConsole } from "@/components/admin/AdminConsole";

export default async function AdminPage() {
  const session = await getSession();
  if (!session?.user) {
    redirect("/login?callbackUrl=/admin");
  }
  if (!isAdminRole(session.user.role)) {
    redirect("/dashboard");
  }

  return (
    <AdminConsole
      actor={{
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        role: session.user.role,
      }}
    />
  );
}
