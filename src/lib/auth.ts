import { betterAuth } from "better-auth";
import { eq } from "drizzle-orm";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins";
import { db } from "@/db";
import { env } from "@/env";
import * as schema from "@/db/schema";
import { sendMagicLinkEmail } from "@/lib/email";
import { deleteObject } from "@/lib/r2";

const MAGIC_LINK_EXPIRES_IN_SECONDS = 10 * 60;

// Better Auth reads BETTER_AUTH_SECRET and BETTER_AUTH_URL from the environment
// itself; src/env.ts checks that both are set.
export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  user: {
    deleteUser: {
      enabled: true,
      // Google and magic link accounts have no password, so Better Auth only lets a session
      // created within session.freshAge (1 day by default) delete the account.
      beforeDelete: async (user) => {
        // Sessions, accounts, quotas and tool runs go with the user row (cascade). The PDFs
        // live in R2, so remove the documents here, while their file keys can still be read.
        const removed = await db.delete(schema.chats).where(eq(schema.chats.userId, user.id)).returning({ fileKey: schema.chats.fileKey });
        await Promise.all(
          removed.map(({ fileKey }) => deleteObject(fileKey).catch((error) => console.error(`Failed to delete ${fileKey}`, error)))
        );
      },
    },
  },
  socialProviders: {
    google: {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    },
  },
  plugins: [
    magicLink({
      expiresIn: MAGIC_LINK_EXPIRES_IN_SECONDS,
      sendMagicLink: async ({ email, url }) => {
        await sendMagicLinkEmail({
          to: email,
          url,
          expiresInMinutes: MAGIC_LINK_EXPIRES_IN_SECONDS / 60,
        });
      },
    }),
    // nextCookies must stay the last plugin so it can set cookies from
    // server actions.
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;
