CREATE INDEX "card_questions_card_order_idx" ON "card_questions" USING btree ("card_id","order");--> statement-breakpoint
CREATE INDEX "classrooms_course_idx" ON "classrooms" USING btree ("course_id");--> statement-breakpoint
CREATE INDEX "course_students_student_course_idx" ON "course_students" USING btree ("student_id","course_id");--> statement-breakpoint
CREATE INDEX "discussion_cards_classroom_status_idx" ON "discussion_cards" USING btree ("classroom_id","status");--> statement-breakpoint
CREATE INDEX "discussion_sessions_student_card_idx" ON "discussion_sessions" USING btree ("student_id","card_id");--> statement-breakpoint
CREATE INDEX "learning_cards_classroom_status_idx" ON "learning_cards" USING btree ("classroom_id","status");--> statement-breakpoint
CREATE INDEX "lesson_plan_sections_plan_order_idx" ON "lesson_plan_sections" USING btree ("lesson_plan_id","section_order");--> statement-breakpoint
CREATE INDEX "student_answers_student_question_idx" ON "student_answers" USING btree ("student_id","question_id");