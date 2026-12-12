CREATE TABLE "billing_subscription_change_locks" (
	"establishment_id" uuid PRIMARY KEY NOT NULL,
	"lock_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
