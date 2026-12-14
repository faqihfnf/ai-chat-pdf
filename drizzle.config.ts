import { defineConfig } from "drizzle-kit";

// drizzle-kit runs outside Next.js, so load env files here.
// Next.js gives .env.local priority over .env; loadEnvFile never
// overwrites a variable that is already set, so load .env.local first.
for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // file does not exist
  }
}

export default defineConfig({
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  strict: true,
  verbose: true,
});
