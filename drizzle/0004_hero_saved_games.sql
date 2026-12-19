CREATE TABLE "hero_saved_games" (
	"code_hash" text PRIMARY KEY NOT NULL,
	"rotation" integer NOT NULL,
	"answers" jsonb NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "hero_saved_games_rotation" CHECK ("hero_saved_games"."rotation" between 0 and 7)
);
