import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { MemberConsole } from "@/components/member/MemberConsole";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session?.user) {
    redirect("/login?callbackUrl=/dashboard");
  }
  return <MemberConsole />;
}
