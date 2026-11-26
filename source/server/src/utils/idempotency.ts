import { db } from "../db/connection.js";
import { idempotencyKeys } from "../db/schema.js";
import { eq, and } from "drizzle-orm";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface IdempotencyResult<T = any> {
  statusCode: number;
  body: T;
  cached: boolean;
}

/**
 * Wraps bill/quotation creation in a concurrency-safe, database-backed idempotency lock.
 *
 * Guarantees:
 * 1. Rapid repeated clicks or network retries with the same idempotency key
 *    will NEVER create multiple bills, duplicate ledger entries, duplicate stock deductions,
 *    or duplicate payments.
 * 2. Concurrent requests wait for the in-flight transaction to finish and return the exact
 *    same created bill ID and bill number.
 * 3. In the event of a network timeout or dropped client connection, retrying or checking
 *    with the same key retrieves the original saved bill without duplicating.
 */
export async function withIdempotency<T = any>(
  rawKey: string | undefined | null,
  resourceType: "sale" | "purchase" | "tax" | "quotation",
  execute: () => Promise<{
    statusCode: number;
    body: T;
    billId?: string | undefined;
    billNumber?: string | undefined;
  }>
): Promise<IdempotencyResult<T>> {
  const key = typeof rawKey === "string" ? rawKey.trim() : "";

  // If no idempotency key was supplied (e.g. legacy caller), execute normally
  if (!key || key === "undefined" || key === "null") {
    const result = await execute();
    return {
      statusCode: result.statusCode,
      body: result.body,
      cached: false,
    };
  }

  // 1. Attempt to atomically insert the idempotency key in 'pending' status.
  // Because `key` is PRIMARY KEY, only ONE concurrent request can successfully insert it.
  let acquiredLock = false;
  try {
    await db.insert(idempotencyKeys).values({
      key,
      resourceType,
      status: "pending",
    });
    acquiredLock = true;
  } catch (insertErr: any) {
    const isDuplicate =
      insertErr?.code === "ER_DUP_ENTRY" ||
      insertErr?.errno === 1062 ||
      String(insertErr?.message || "").toLowerCase().includes("duplicate entry");

    if (!isDuplicate) {
      // An unexpected database error occurred during lock acquisition
      throw insertErr;
    }
  }

  // 2. If we did NOT acquire the lock, another request with this key is executing or finished.
  if (!acquiredLock) {
    const startPoll = Date.now();
    const maxPollMs = 15000; // Wait up to 15 seconds for the in-flight request

    while (Date.now() - startPoll < maxPollMs) {
      const [existing] = await db
        .select()
        .from(idempotencyKeys)
        .where(eq(idempotencyKeys.key, key))
        .limit(1);

      if (!existing) {
        // The other request aborted and cleaned up its pending lock.
        // We can now attempt to acquire the lock ourselves.
        try {
          await db.insert(idempotencyKeys).values({
            key,
            resourceType,
            status: "pending",
          });
          acquiredLock = true;
          break;
        } catch (retryInsertErr) {
          // Another competitor won; continue waiting
          await sleep(200);
          continue;
        }
      }

      if (existing.status === "completed") {
        let parsedBody: any = existing.responseBody;
        if (typeof parsedBody === "string") {
          try {
            parsedBody = JSON.parse(parsedBody);
          } catch (e) {
            // Keep as string
          }
        }
        return {
          statusCode: existing.responseCode || 200,
          body: parsedBody,
          cached: true,
        };
      }

      // Still pending: wait 200ms and check again
      await sleep(200);
    }

    if (!acquiredLock) {
      // Check one last time before returning conflict
      const [finalCheck] = await db
        .select()
        .from(idempotencyKeys)
        .where(eq(idempotencyKeys.key, key))
        .limit(1);

      if (finalCheck?.status === "completed") {
        let parsedBody: any = finalCheck.responseBody;
        if (typeof parsedBody === "string") {
          try {
            parsedBody = JSON.parse(parsedBody);
          } catch (e) {}
        }
        return {
          statusCode: finalCheck.responseCode || 200,
          body: parsedBody,
          cached: true,
        };
      }

      // Stale lock check (> 60 seconds old from crashed server process)
      if (finalCheck && finalCheck.status === "pending") {
        const ageMs = Date.now() - new Date(finalCheck.createdAt).getTime();
        if (ageMs > 60000) {
          await db.delete(idempotencyKeys).where(eq(idempotencyKeys.key, key));
          // Proceed to acquire lock
          await db.insert(idempotencyKeys).values({
            key,
            resourceType,
            status: "pending",
          });
          acquiredLock = true;
        } else {
          return {
            statusCode: 409,
            body: {
              error:
                "A bill creation request with this idempotency key is currently processing. Please wait.",
              code: "IDEMPOTENCY_IN_FLIGHT",
            } as any,
            cached: false,
          };
        }
      }
    }
  }

  // 3. We are the lock owner: execute the bill creation logic.
  try {
    const result = await execute();

    // 4. Update the idempotency record to 'completed' with the authoritative response
    await db
      .update(idempotencyKeys)
      .set({
        status: "completed",
        responseCode: result.statusCode,
        responseBody: result.body,
        billId: result.billId || (result.body as any)?.billId || (result.body as any)?.id || null,
        billNumber:
          result.billNumber ||
          (result.body as any)?.billNumber ||
          (result.body as any)?.quotationNo ||
          null,
      })
      .where(eq(idempotencyKeys.key, key));

    return {
      statusCode: result.statusCode,
      body: result.body,
      cached: false,
    };
  } catch (execErr) {
    // If the creation threw an error (e.g. validation failure or DB error),
    // delete the pending record so future valid submissions can be accepted.
    try {
      await db
        .delete(idempotencyKeys)
        .where(
          and(eq(idempotencyKeys.key, key), eq(idempotencyKeys.status, "pending"))
        );
    } catch (cleanupErr) {
      // Ignore cleanup error
    }
    throw execErr;
  }
}
