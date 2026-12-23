ALTER TABLE "book" ADD COLUMN "submission_token" text;--> statement-breakpoint
CREATE UNIQUE INDEX "book_user_id_submission_token_idx" ON "book" USING btree ("user_id","submission_token");