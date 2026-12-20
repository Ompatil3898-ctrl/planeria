CREATE TABLE "garden_preferences" (
	"user_id" text PRIMARY KEY NOT NULL,
	"light" text NOT NULL,
	"easy" boolean NOT NULL,
	"pet_safe" boolean NOT NULL,
	"budget" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "garden_preferences" ADD CONSTRAINT "garden_preferences_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;