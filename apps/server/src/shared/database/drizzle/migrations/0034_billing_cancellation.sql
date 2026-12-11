CREATE TYPE "public"."billing_subscription_cancellation_reason" AS ENUM('too-expensive', 'low-usage', 'missing-features', 'product-problems', 'other-system', 'business-closing', 'other');--> statement-breakpoint
CREATE TABLE "billing_subscription_cancellations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"subscription_id" uuid NOT NULL,
	"establishment_id" uuid NOT NULL,
	"requested_by_user_id" uuid NOT NULL,
	"requested_by_name" text NOT NULL,
	"reason" "billing_subscription_cancellation_reason",
	"requested_at" timestamp with time zone NOT NULL,
	"access_ends_at" timestamp with time zone NOT NULL,
	"removed_provider_payment_ids" text[] DEFAULT '{}' NOT NULL,
	"resumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "billing_subscription_cancellations_subscription_requested_idx" ON "billing_subscription_cancellations" USING btree ("subscription_id","requested_at" DESC NULLS FIRST);