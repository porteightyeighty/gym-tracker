import { createHash, timingSafeEqual } from "node:crypto";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import * as schema from "./schema";

/** Unset INVITE_CODE closes sign-up. Hashed first so the comparison is constant-time at any length. */
function inviteCodeMatches(given: unknown): boolean {
  const expected = process.env.INVITE_CODE;
  if (!expected || typeof given !== "string") return false;
  const digest = (value: string) => createHash("sha256").update(value.trim()).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail(
        user.email,
        "Reset your gym tracker password",
        `Someone asked to reset the password for this account. To choose a new one, open:\n\n${url}\n\nThe link expires in an hour. If it wasn't you, ignore this email.`,
      );
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/sign-up/email" && !inviteCodeMatches(ctx.body?.inviteCode)) {
        throw new APIError("FORBIDDEN", { message: "Invalid invite code" });
      }
    }),
  },
  // Signed session cookie skips the session DB lookup on most API requests.
  session: { cookieCache: { enabled: true, maxAge: 5 * 60 } },
  advanced: { database: { generateId: () => crypto.randomUUID() } },
});
