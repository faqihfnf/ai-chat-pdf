import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { sendMagicLinkEmail } from "@/lib/email";

const MAGIC_LINK_EXPIRES_IN_SECONDS = 10 * 60;

// BETTER_AUTH_SECRET and BETTER_AUTH_URL are read from the environment
// by Better Auth itself.
export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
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
