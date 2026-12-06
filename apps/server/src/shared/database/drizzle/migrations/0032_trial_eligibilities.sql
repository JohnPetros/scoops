CREATE TABLE "billing_trial_eligibilities" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email_hash" text NOT NULL,
	"establishment_id" uuid NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "billing_trial_eligibilities_email_hash_unique" ON "billing_trial_eligibilities" USING btree ("email_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "billing_trial_eligibilities_establishment_unique" ON "billing_trial_eligibilities" USING btree ("establishment_id");