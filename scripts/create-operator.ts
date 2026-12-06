import * as auth from "../src/auth.js";
import * as db from "../src/db.js";

async function main() {
  const username = process.argv[2];
  const password = process.argv[3];
  if (!username || !password) {
    console.error("Usage: npm run create-operator -- <username> <password>");
    process.exit(1);
  }
  await db.initDb();
  const op = await auth.createOperator(username, password);
  console.log("Created operator:", { id: op.id, username: op.username });
}

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});
