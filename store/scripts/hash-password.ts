// node scripts/hash-password.ts '<password>'  -> prints the value for ADMIN_PASSWORD_HASH
import { randomBytes, scryptSync } from "node:crypto";

const pw = process.argv[2];
if (!pw || pw.length < 12) {
  console.error("Usage: node scripts/hash-password.ts '<password of 12+ characters>'");
  process.exit(1);
}
const salt = randomBytes(16);
console.log(`scrypt:${salt.toString("hex")}:${scryptSync(pw, salt, 32).toString("hex")}`);
