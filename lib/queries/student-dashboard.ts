import { db } from "@/lib/db";
import {
  cardQuestions,
  classrooms,
  courses,
  courseStudents,
  discussionCards,
  discussionSessions,
  learningCards,
  studentAnswers,
} from "@/lib/db/schema";
import { and, count, eq, sql } from "drizzle-orm";

type Database = typeof db;

export async function queryStudentCards(
  studentId: string,
  limit = 20,
  offset = 0,
  database: Database = db
) {
  const rows = await database
    .select({
      cardId: learningCards.id,
      cardName: learningCards.name,
      courseName: courses.name,
      courseId: courses.id,
      classroomDate: classrooms.date,
      total: sql<number>`count(*) over()`.mapWith(Number),
      questionCount: sql<number>`(
        select count(*)::int
        from ${cardQuestions}
        where ${cardQuestions.cardId} = ${learningCards.id}
      )`.mapWith(Number),
      answerCount: sql<number>`(
        select count(*)::int
        from ${studentAnswers}
        inner join ${cardQuestions} as answered_questions
          on ${studentAnswers.questionId} = answered_questions.id
        where ${studentAnswers.studentId} = ${studentId}
          and answered_questions.card_id = ${learningCards.id}
      )`.mapWith(Number),
    })
    .from(courseStudents)
    .innerJoin(courses, eq(courseStudents.courseId, courses.id))
    .innerJoin(classrooms, eq(classrooms.courseId, courses.id))
    .innerJoin(learningCards, eq(learningCards.classroomId, classrooms.id))
    .where(
      and(
        eq(courseStudents.studentId, studentId),
        eq(learningCards.status, "published")
      )
    )
    .limit(limit)
    .offset(offset);

  let total = rows[0]?.total ?? 0;
  if (rows.length === 0 && offset > 0) {
    const [countRow] = await database
      .select({ total: count() })
      .from(courseStudents)
      .innerJoin(courses, eq(courseStudents.courseId, courses.id))
      .innerJoin(classrooms, eq(classrooms.courseId, courses.id))
      .innerJoin(learningCards, eq(learningCards.classroomId, classrooms.id))
      .where(
        and(
          eq(courseStudents.studentId, studentId),
          eq(learningCards.status, "published")
        )
      );
    total = countRow.total;
  }
  const cards = rows.map((row) => {
    const totalQuestions = row.questionCount ?? 0;
    const totalAnswers = row.answerCount ?? 0;
    return {
      cardId: row.cardId,
      cardName: row.cardName,
      courseName: row.courseName,
      courseId: row.courseId,
      classroomDate: row.classroomDate,
      totalQuestions,
      totalAnswers,
      answered: totalQuestions > 0 && totalAnswers >= totalQuestions,
    };
  });

  return { cards, total };
}

export async function queryStudentDiscussionCards(
  studentId: string,
  limit = 20,
  offset = 0,
  database: Database = db
) {
  const rows = await database
    .select({
      cardId: discussionCards.id,
      topic: discussionCards.topic,
      courseName: courses.name,
      courseId: courses.id,
      classroomDate: classrooms.date,
      sessionStatus: discussionSessions.status,
      totalScore: discussionSessions.totalScore,
      total: sql<number>`count(*) over()`.mapWith(Number),
    })
    .from(courseStudents)
    .innerJoin(courses, eq(courseStudents.courseId, courses.id))
    .innerJoin(classrooms, eq(classrooms.courseId, courses.id))
    .innerJoin(
      discussionCards,
      eq(discussionCards.classroomId, classrooms.id)
    )
    .leftJoin(
      discussionSessions,
      and(
        eq(discussionSessions.cardId, discussionCards.id),
        eq(discussionSessions.studentId, studentId)
      )
    )
    .where(
      and(
        eq(courseStudents.studentId, studentId),
        eq(discussionCards.status, "published")
      )
    )
    .limit(limit)
    .offset(offset);

  let total = rows[0]?.total ?? 0;
  if (rows.length === 0 && offset > 0) {
    const [countRow] = await database
      .select({ total: count() })
      .from(courseStudents)
      .innerJoin(courses, eq(courseStudents.courseId, courses.id))
      .innerJoin(classrooms, eq(classrooms.courseId, courses.id))
      .innerJoin(
        discussionCards,
        eq(discussionCards.classroomId, classrooms.id)
      )
      .where(
        and(
          eq(courseStudents.studentId, studentId),
          eq(discussionCards.status, "published")
        )
      );
    total = countRow.total;
  }
  const cards = rows.map((row) => ({
    cardId: row.cardId,
    topic: row.topic,
    courseName: row.courseName,
    courseId: row.courseId,
    classroomDate: row.classroomDate,
    sessionStatus: row.sessionStatus,
    totalScore: row.totalScore,
  }));

  return { cards, total };
}
