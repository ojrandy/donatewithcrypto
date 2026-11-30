/**
 * Create or reset a dashboard user.
 *   npm run admin:create -- --email you@org.com --name "Jane Doe" --password "long-secret"
 */
import bcrypt from "bcryptjs";
import { createDb, schema } from "../src/lib/db/client";

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

async function main() {
  const email = arg("email")?.toLowerCase().trim();
  const name = arg("name") ?? "Admin";
  const password = arg("password");
  if (!email || !password) throw new Error("Usage: --email <email> --password <password> [--name <name>]");
  if (password.length < 12) throw new Error("Use a password of at least 12 characters.");
  const { db, close } = await createDb();
  const passwordHash = await bcrypt.hash(password, 12);
  await db
    .insert(schema.adminUsers)
    .values({ email, name, passwordHash })
    .onConflictDoUpdate({ target: schema.adminUsers.email, set: { name, passwordHash } });
  console.log(`Admin user ready: ${email}`);
  await close();
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
