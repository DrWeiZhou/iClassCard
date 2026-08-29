import { db } from "@/lib/db";
import { cardQuestions, studentAnswers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

type Database = typeof db;

export async function submitAnswerForStudent(
  studentId: string,
  questionId: string,
  answer: unknown,
  deviceType: string,
  database: Database = db
) {
  const [question] = await database
    .select()
    .from(cardQuestions)
    .where(eq(cardQuestions.id, questionId));

  if (!question) return { error: "题目不存在" };
  if (question.closedAt) return { error: "该题目已收题，无法作答" };

  let score: number | null = null;

  if (question.type === "multiple_choice") {
    const studentAnswer = answer as string[];
    const correctAnswer = JSON.parse(
      question.correctAnswer || "[]"
    ) as string[];
    const isCorrect =
      studentAnswer.length === correctAnswer.length &&
      studentAnswer.every((item) => correctAnswer.includes(item)) &&
      correctAnswer.every((item) => studentAnswer.includes(item));
    score = isCorrect ? question.score : 0;
  }

  if (question.type === "self_assessment") {
    const selfAssessment = answer as { stars?: number; comment?: string };
    score = Math.round((selfAssessment.stars ?? 0) * (question.score / 5));
  }

  const [result] = await database
    .insert(studentAnswers)
    .values({
      questionId,
      studentId,
      answer,
      score,
      deviceType,
    })
    .onConflictDoNothing({
      target: [studentAnswers.questionId, studentAnswers.studentId],
    })
    .returning();

  if (!result) return { error: "已提交，不能重复作答" };

  return { success: true, answerId: result.id, score };
}
