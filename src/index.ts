import { PORT } from "./config.js";
import { startServer } from "./server.js";

startServer(PORT).catch((err) => {
  console.error("Failed to start:", err?.message || err);
  process.exit(1);
});
