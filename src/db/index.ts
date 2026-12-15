import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { env } from "@/env";
import * as schema from "./schema";

// The Neon HTTP driver is stateless (one HTTP request per query), so a
// module-level instance is safe in serverless functions.
const sql = neon(env.DATABASE_URL);

export const db = drizzle({ client: sql, schema });

export type Db = typeof db;
