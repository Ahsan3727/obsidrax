import { getServerSession, type NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { getAuthSecret } from "./env";
import { checkRateLimit } from "./security";
import { Store } from "./store";

export const authOptions: NextAuthOptions = {
  secret: getAuthSecret(),
  session: {
    strategy: "jwt",
    maxAge: 30 * 60, // 30-minute idle/session lifetime aligned with admin security setting
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        identifier: { label: "Email or username", type: "text" },
        password: { label: "Password", type: "password" },
        totpCode: { label: "2FA code", type: "text" },
      },
      async authorize(credentials, req) {
        const identifier = String(credentials?.identifier ?? "").trim();
        const password = String(credentials?.password ?? "");
        const totpCode = String(credentials?.totpCode ?? "").trim();
        if (!identifier || !password) return null;

        const ip =
          (typeof req?.headers?.["x-forwarded-for"] === "string"
            ? req.headers["x-forwarded-for"].split(",")[0]?.trim()
            : undefined) ?? "127.0.0.1";
        const limit = checkRateLimit(`login:${ip}:${identifier.toLowerCase()}`, 10, 5 * 60 * 1000);
        if (!limit.allowed) {
          throw new Error("Too many login attempts. Please wait a few minutes.");
        }

        const user = await Store.authenticateUser(identifier, password, totpCode || undefined);
        if (!user) return null;

        await Store.addAudit(user.name, user.role, "auth", "Signed in", user.id, user.email);

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          username: user.username,
          mustChangePassword: Boolean(user.mustChangePassword),
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.uid = user.id;
        token.role = user.role;
        token.username = user.username;
        token.mustChangePassword = user.mustChangePassword;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.uid ?? "");
        session.user.role = (token.role as "owner" | "finance" | "support" | "member") ?? "member";
        session.user.username = String(token.username ?? "");
        session.user.mustChangePassword = Boolean(token.mustChangePassword);
      }
      return session;
    },
  },
};

export function getSession() {
  return getServerSession(authOptions);
}
