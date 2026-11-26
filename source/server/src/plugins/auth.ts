import { db } from "../db/connection.js"
import { sessions, users } from "../db/schema.js"
import { eq } from "drizzle-orm"
import bcrypt from "bcryptjs"

declare module "fastify" {
  interface FastifyRequest {
    user?: {
      id: string;
      username: string;
      role: string;
      passwordHash?: string;
    }
  }
}

export const authenticate = async (request: any, reply: any) => {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return reply.status(401).send({ error: 'Unauthorized' });
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    return reply.status(401).send({ error: 'Unauthorized' });
  }

  // Optimized: Single query with innerJoin instead of 2 sequential queries
  const rows = await db.select({
    userId: users.id,
    username: users.username,
    role: users.role,
    passwordHash: users.passwordHash,
    expiresAt: sessions.expiresAt,
  })
  .from(sessions)
  .innerJoin(users, eq(sessions.userId, users.id))
  .where(eq(sessions.id, token))
  .limit(1);

  const row = rows[0];
  if (!row || row.expiresAt < new Date()) {
    return reply.status(401).send({ error: 'Session expired or invalid' });
  }

  request.user = {
    id: row.userId,
    username: row.username,
    role: row.role,
    passwordHash: row.passwordHash,
  };
}

export const requireDeletePassword = async (request: any, reply: any) => {
  await authenticate(request, reply);
  if (reply.sent) return;

  let password = request.body?.password;
  if (!password && request.headers["x-delete-password"]) {
    try {
      password = decodeURIComponent(String(request.headers["x-delete-password"]));
    } catch {
      password = String(request.headers["x-delete-password"]);
    }
  }
  if (!password && request.headers["x-user-password"]) {
    password = String(request.headers["x-user-password"]);
  }

  if (!password || typeof password !== "string" || password.trim() === "") {
    return reply.status(400).send({
      error: "Password verification is required to delete records.",
      code: "PASSWORD_REQUIRED"
    });
  }

  // Optimized: Reuse passwordHash already fetched during authenticate() — 0 additional queries!
  const passwordHash = request.user?.passwordHash;
  if (!passwordHash) {
    return reply.status(401).send({
      error: "Authenticated user not found or session invalid.",
      code: "USER_NOT_FOUND"
    });
  }

  const isValid = await bcrypt.compare(password.trim(), passwordHash);
  if (!isValid) {
    return reply.status(403).send({
      error: "Incorrect password. Deletion cancelled.",
      code: "INVALID_DELETE_PASSWORD"
    });
  }
}
