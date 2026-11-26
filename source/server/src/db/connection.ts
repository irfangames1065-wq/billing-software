import { drizzle } from "drizzle-orm/mysql2"
import mysql from "mysql2/promise"
import dotenv from "dotenv"
import path from "path"
import fs from "fs"
import * as schema from "./schema.js"

const getDirname = () => {
  try {
    if (typeof __dirname !== "undefined") return __dirname;
    if (typeof import.meta !== "undefined" && (import.meta as any).url) {
      return path.dirname(new URL((import.meta as any).url).pathname);
    }
  } catch (e) {}
  return process.cwd();
};
const safeDirname = getDirname();

const candidateEnvPaths = [
  path.join(process.cwd(), ".env"),
  path.join(safeDirname, ".env"),
  path.join(safeDirname, "..", ".env"),
  path.join(safeDirname, "..", "..", ".env"),
  path.join(safeDirname, "..", "..", "..", ".env"),
  path.join(process.cwd(), "..", ".env"),
  path.join(process.cwd(), "..", "..", ".env")
];
for (const p of candidateEnvPaths) {
  if (fs.existsSync(p)) {
    dotenv.config({ path: p });
    break;
  }
}

function resolveEnv(val: string | undefined): string | undefined {
  if (!val) return undefined;
  if (val === "MYSQLHOST" || val === "MYSQL_HOST" || val === "${MYSQLHOST}") return process.env.MYSQLHOST || process.env.MYSQL_HOST;
  if (val === "MYSQLUSER" || val === "MYSQL_USER" || val === "${MYSQLUSER}") return process.env.MYSQLUSER || process.env.MYSQL_USER;
  if (val === "MYSQLPASSWORD" || val === "MYSQL_PASSWORD" || val === "${MYSQLPASSWORD}") return process.env.MYSQLPASSWORD || process.env.MYSQL_PASSWORD;
  if (val === "MYSQLDATABASE" || val === "MYSQL_DATABASE" || val === "${MYSQLDATABASE}") return process.env.MYSQLDATABASE || process.env.MYSQL_DATABASE;
  if (val === "MYSQLPORT" || val === "MYSQL_PORT" || val === "${MYSQLPORT}") return process.env.MYSQLPORT || process.env.MYSQL_PORT;
  if (val === "DB_SOCKET" || val === "${DB_SOCKET}") return process.env.DB_SOCKET;
  return val;
}

let rawHost = resolveEnv(process.env.DB_HOST) || process.env.MYSQLHOST || process.env.MYSQL_HOST || "127.0.0.1";
if (rawHost === "localhost") {
  rawHost = "127.0.0.1";
}

let socketPath = resolveEnv(process.env.DB_SOCKET);
if (!socketPath && process.platform === 'linux' && (rawHost === '127.0.0.1' || rawHost === 'localhost')) {
  const commonSockets = ['/var/lib/mysql/mysql.sock', '/run/mysqld/mysqld.sock', '/tmp/mysql.sock'];
  for (const s of commonSockets) {
    try {
      if (fs.existsSync(s)) {
        socketPath = s;
        break;
      }
    } catch (_) {}
  }
}

let dbUser = resolveEnv(process.env.DB_USER) || process.env.MYSQLUSER || process.env.MYSQL_USER || "middwork_billinguser";

let dbName = resolveEnv(process.env.DB_NAME) || process.env.MYSQLDATABASE || process.env.MYSQL_DATABASE || "middwork_billing";

const poolOptions: any = {
  user: dbUser,
  password: resolveEnv(process.env.DB_PASSWORD) || process.env.MYSQLPASSWORD || process.env.MYSQL_PASSWORD || "BillingApp@123",
  database: dbName,
  charset: "utf8mb4",
  waitForConnections: true,
  connectionLimit: 4,
  maxIdle: 2, 
  idleTimeout: 30000, 
  queueLimit: 20,
  enableKeepAlive: true,
  keepAliveInitialDelay: 30000,
  connectTimeout: 5000
};

if (socketPath && socketPath !== 'none') {
  poolOptions.socketPath = socketPath;
} else {
  poolOptions.host = rawHost;
  poolOptions.port = parseInt(resolveEnv(process.env.DB_PORT) || process.env.MYSQLPORT || process.env.MYSQL_PORT || "3306");
}

let connectionString = process.env.DATABASE_URL || process.env.MYSQL_URL || process.env.DB_URL;
if (connectionString === "MYSQL_URL" || connectionString === "${MYSQL_URL}") {
  connectionString = process.env.MYSQL_URL;
}
if (connectionString && !connectionString.includes("charset=")) {
  connectionString += (connectionString.includes("?") ? "&" : "?") + "charset=utf8mb4";
}

export const poolConnection = connectionString 
  ? mysql.createPool(connectionString) 
  : mysql.createPool(poolOptions);

poolConnection.on("connection", (conn: any) => {
  conn.query("SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci");
});

export const db = drizzle(poolConnection, { mode: "default", schema });

export async function testDbConnection(): Promise<{ ok: boolean; message?: string; details?: any }> {
  try {
    const conn = await poolConnection.getConnection();
    try {
      await conn.ping();
      const [rows] = await conn.query("SELECT DATABASE() as dbName, USER() as dbUser, VERSION() as version");
      return { 
        ok: true, 
        details: {
          connectedInfo: rows,
          host: poolOptions.host || poolOptions.socketPath,
          database: poolOptions.database,
          user: poolOptions.user,
          type: poolOptions.socketPath ? 'unix_socket' : 'tcp'
        }
      };
    } finally {
      conn.release();
    }
  } catch (err: any) {
    return {
      ok: false,
      message: err.message,
      details: {
        code: err.code,
        errno: err.errno,
        sqlState: err.sqlState,
        host: poolOptions.host || poolOptions.socketPath,
        port: poolOptions.port,
        database: poolOptions.database,
        user: poolOptions.user,
        connectionType: poolOptions.socketPath ? 'unix_socket' : 'tcp',
        help: err.code === 'ER_ACCESS_DENIED_ERROR'
          ? `Check DB_PASSWORD and verify that user '${poolOptions.user}' has ALL PRIVILEGES on database '${poolOptions.database}' in cPanel MySQL Databases.`
          : err.code === 'ER_BAD_DB_ERROR'
          ? `Database '${poolOptions.database}' does not exist on this MySQL server. Verify database name in cPanel.`
          : err.code === 'ECONNREFUSED'
          ? `Connection to ${poolOptions.host || poolOptions.socketPath} refused. Check DB_HOST or DB_SOCKET in .env.`
          : 'Check MySQL server status and .env configuration.'
      }
    };
  }
}