"use server";

import { getAuthUser } from "@/lib/auth";
import { submitAnswerForStudent } from "@/lib/services/answer-submission";

export async function submitAnswer(
  questionId: string,
  answer: unknown,
  deviceType: string
) {
  const user = await getAuthUser();
  if (!user || user.role !== "student") return { error: "未授权" };

  return submitAnswerForStudent(user.id, questionId, answer, deviceType);
}
