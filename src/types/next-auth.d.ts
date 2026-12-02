import "next-auth";
import type { UserRole } from "@/lib/rbac";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name: string;
      email: string;
      role: UserRole;
      username: string;
      mustChangePassword?: boolean;
    };
  }

  interface User {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    username: string;
    mustChangePassword?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    uid?: string;
    role?: UserRole;
    username?: string;
    mustChangePassword?: boolean;
  }
}
