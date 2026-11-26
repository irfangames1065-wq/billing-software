import { defineConfig } from "drizzle-kit"
import dotenv from "dotenv"
import path from "path"

dotenv.config({ path: path.resolve(__dirname, "../../.env") })

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./src/db/migrations",
  dialect: "mysql",
  dbCredentials: {
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    database: process.env.DB_NAME || "billing_app",
    port: parseInt(process.env.DB_PORT || "3306"),
    ...(process.env.DB_PASSWORD ? { password: process.env.DB_PASSWORD } : {}),
  },
})
