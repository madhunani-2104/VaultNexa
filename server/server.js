require("dotenv").config();

const { connectDatabase, disconnectDatabase } = require("./config/database");
const { assertStorageConfigured } = require("./services/storageService");
const { createApp } = require("./app");

const PORT = process.env.PORT || 5000;

async function startServer() {
  assertStorageConfigured();
  const connection = await connectDatabase();
  const app = createApp({ mongoClient: connection.getClient() });

  const server = app.listen(PORT, () => {
    console.log(`TrustVault server listening on port ${PORT}`);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received; shutting down gracefully`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error("Failed to start TrustVault:", error.message);
    process.exit(1);
  });
}

module.exports = { createApp, startServer };
