// Applies the SQL migrations in ./drizzle. Run with `npm run db:migrate`.
// Prefers the unpooled URL, since DDL behind a transaction pooler can fail.
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";

// `vercel pull` writes sensitive variables as a "[SENSITIVE]" placeholder, so
// only take values that are real connection strings.
const url = [process.env.DATABASE_URL_UNPOOLED, process.env.DATABASE_URL].find((v) =>
  /^postgres(ql)?:\/\//.test(v ?? "")
);
if (!url) {
  if (process.env.GITHUB_ACTIONS) {
    // Vercel's Neon variables are sensitive, so `vercel pull` can't read them.
    // Don't block the deploy; add a DATABASE_URL repository secret to migrate.
    console.log(
      "::warning::Migrations skipped: no readable DATABASE_URL. Add the unpooled Neon URL as the DATABASE_URL repository secret."
    );
    process.exit(0);
  }
  console.error("Set DATABASE_URL (or DATABASE_URL_UNPOOLED) to run migrations.");
  process.exit(1);
}

const client = postgres(url, { max: 1, onnotice: () => {} });
try {
  await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  console.log("Migrations applied.");
} finally {
  await client.end();
}
