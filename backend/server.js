import dotenv from "dotenv";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";
import { createApp, MongoStore } from "./app.js";

dotenv.config({ path: fileURLToPath(new URL("./.env", import.meta.url)) });

const {
  MONGODB_URI,
  SESSION_SECRET,
  APP_ORIGIN: appOrigin = "http://localhost:5173",
  PORT = "3001",
} = process.env;

if (!MONGODB_URI) throw new Error("MONGODB_URI is required.");
if (!SESSION_SECRET || SESSION_SECRET.length < 32) {
  throw new Error("SESSION_SECRET must be set to at least 32 characters.");
}

await mongoose.connect(MONGODB_URI);
const store = MongoStore.create({
  client: mongoose.connection.getClient(),
  collectionName: "sessions",
  ttl: 7 * 24 * 60 * 60,
  autoRemove: "native",
});
const app = createApp({ sessionSecret: SESSION_SECRET, appOrigin, sessionStore: store });
const server = app.listen(Number(PORT), () => {
  console.log(`Pinku API listening on port ${PORT}; MongoDB is connected.`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  });
}
