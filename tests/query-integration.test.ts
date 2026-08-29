import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/lib/db/schema";
import {
  queryStudentCards,
  queryStudentDiscussionCards,
} from "@/lib/queries/student-dashboard";

const shouldRun = process.env.RUN_DB_INTEGRATION === "1";
const missingStudentId = "ffffffff-ffff-4fff-8fff-ffffffffffff";

describe("student dashboard database integration", () => {
  test(
    "executes each card loader as one database query",
    { skip: !shouldRun },
    async () => {
      let queryCount = 0;
      const client = postgres(process.env.DATABASE_URL!, {
        prepare: false,
        max: 1,
        debug: () => {
          queryCount += 1;
        },
      });
      const database = drizzle(client, { schema });

      try {
        await client`select 1`;
        queryCount = 0;

        assert.deepEqual(
          await queryStudentCards(missingStudentId, 20, 0, database),
          { cards: [], total: 0 }
        );
        assert.equal(queryCount, 1);

        queryCount = 0;
        assert.deepEqual(
          await queryStudentDiscussionCards(
            missingStudentId,
            20,
            0,
            database
          ),
          { cards: [], total: 0 }
        );
        assert.equal(queryCount, 1);
      } finally {
        await client.end();
      }
    }
  );
});
