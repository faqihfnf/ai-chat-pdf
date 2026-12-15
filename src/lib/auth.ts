import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins";
import { db } from "@/db";
import { env } from "@/env";
import * as schema from "@/db/schema";
import { sendMagicLinkEmail } from "@/lib/email";

const MAGIC_LINK_EXPIRES_IN_SECONDS = 10 * 60;

// Better Auth reads BETTER_AUTH_SECRET and BETTER_AUTH_URL from the environment
// itself; src/env.ts checks that both are set.
export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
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
