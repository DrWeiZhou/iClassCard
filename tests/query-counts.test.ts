import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import type { db as appDatabase } from "@/lib/db";
import {
  queryStudentCards,
  queryStudentDiscussionCards,
} from "@/lib/queries/student-dashboard";
import { submitAnswerForStudent } from "@/lib/services/answer-submission";

type Database = typeof appDatabase;

function queryChain<T>(result: T) {
  const calls: Record<string, number> = {};
  const chain: Record<string, unknown> = {};
  const methods = [
    "from",
    "innerJoin",
    "leftJoin",
    "where",
    "limit",
    "offset",
    "values",
    "onConflictDoNothing",
    "returning",
  ];

  for (const method of methods) {
    calls[method] = 0;
    chain[method] = () => {
      calls[method] += 1;
      return chain;
    };
  }

  chain.then = (
    resolve: (value: T) => unknown,
    reject: (reason: unknown) => unknown
  ) => Promise.resolve(result).then(resolve, reject);

  return { chain, calls };
}

function fakeDatabase(selectResults: unknown[], insertResults: unknown[] = []) {
  let selectCount = 0;
  let insertCount = 0;
  let lastInsertCalls: Record<string, number> | null = null;

  const database = {
    select() {
      const query = queryChain(selectResults[selectCount]);
      selectCount += 1;
      return query.chain;
    },
    insert() {
      const query = queryChain(insertResults[insertCount]);
      insertCount += 1;
      lastInsertCalls = query.calls;
      return query.chain;
    },
  } as unknown as Database;

  return {
    database,
    counts: () => ({ select: selectCount, insert: insertCount }),
    insertCalls: () => lastInsertCalls,
  };
}

describe("student dashboard query counts", () => {
  let studentId: string;

  beforeEach(() => {
    studentId = "00000000-0000-0000-0000-000000000001";
  });

  test("loads learning cards, counts, and pagination metadata in one query", async () => {
    const fake = fakeDatabase([
      [
        {
          cardId: "card-1",
          cardName: "Card 1",
          courseName: "Course 1",
          courseId: "course-1",
          classroomDate: "2026-08-29",
          total: 4,
          questionCount: 2,
          answerCount: 2,
        },
      ],
    ]);

    const result = await queryStudentCards(studentId, 20, 0, fake.database);

    assert.deepEqual(fake.counts(), { select: 1, insert: 0 });
    assert.deepEqual(result, {
      total: 4,
      cards: [
        {
          cardId: "card-1",
          cardName: "Card 1",
          courseName: "Course 1",
          courseId: "course-1",
          classroomDate: "2026-08-29",
          totalQuestions: 2,
          totalAnswers: 2,
          answered: true,
        },
      ],
    });
  });

  test("loads discussion cards and the current student's session in one query", async () => {
    const fake = fakeDatabase([
      [
        {
          cardId: "discussion-1",
          topic: "Topic 1",
          courseName: "Course 1",
          courseId: "course-1",
          classroomDate: "2026-08-29",
          sessionStatus: "completed",
          totalScore: 80,
          total: 3,
        },
      ],
    ]);

    const result = await queryStudentDiscussionCards(
      studentId,
      20,
      0,
      fake.database
    );

    assert.deepEqual(fake.counts(), { select: 1, insert: 0 });
    assert.equal(result.total, 3);
    assert.deepEqual(result.cards, [
      {
        cardId: "discussion-1",
        topic: "Topic 1",
        courseName: "Course 1",
        courseId: "course-1",
        classroomDate: "2026-08-29",
        sessionStatus: "completed",
        totalScore: 80,
      },
    ]);
  });

  test("preserves the total for an out-of-range pagination offset", async () => {
    const fake = fakeDatabase([[], [{ total: 7 }]]);

    const result = await queryStudentCards(studentId, 20, 40, fake.database);

    assert.deepEqual(fake.counts(), { select: 2, insert: 0 });
    assert.deepEqual(result, { cards: [], total: 7 });
  });
});

describe("answer submission query counts", () => {
  const studentId = "00000000-0000-0000-0000-000000000001";

  test("uses one read and one conflict-safe insert on the normal path", async () => {
    const fake = fakeDatabase(
      [
        [
          {
            id: "question-1",
            type: "multiple_choice",
            correctAnswer: '["A"]',
            score: 10,
            closedAt: null,
          },
        ],
      ],
      [[{ id: "answer-1" }]]
    );

    const result = await submitAnswerForStudent(
      studentId,
      "question-1",
      ["A"],
      "desktop",
      fake.database
    );

    assert.deepEqual(fake.counts(), { select: 1, insert: 1 });
    assert.equal(fake.insertCalls()?.onConflictDoNothing, 1);
    assert.deepEqual(result, {
      success: true,
      answerId: "answer-1",
      score: 10,
    });
  });

  test("maps an insert conflict to the existing duplicate-answer error", async () => {
    const fake = fakeDatabase(
      [
        [
          {
            id: "question-1",
            type: "text",
            correctAnswer: null,
            score: 10,
            closedAt: null,
          },
        ],
      ],
      [[]]
    );

    const result = await submitAnswerForStudent(
      studentId,
      "question-1",
      "answer",
      "mobile",
      fake.database
    );

    assert.deepEqual(result, { error: "已提交，不能重复作答" });
  });
});
