CREATE TYPE "public"."billing_checkout_status" AS ENUM('open', 'paid', 'declined', 'cancelled', 'expired');--> statement-breakpoint
CREATE TYPE "public"."billing_holder_type" AS ENUM('individual', 'company');--> statement-breakpoint
CREATE TYPE "public"."billing_provider_event_type" AS ENUM('checkout-paid', 'checkout-cancelled', 'checkout-expired', 'payment-confirmed', 'payment-under-risk-analysis', 'payment-declined', 'pix-authorization-changed');--> statement-breakpoint
CREATE TYPE "public"."billing_payment_method_type" AS ENUM('card', 'automatic-pix');--> statement-breakpoint
CREATE TABLE "billing_acceptances" (
	"id" uuid PRIMARY KEY NOT NULL,
	"establishment_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"terms_version" text NOT NULL,
	"privacy_version" text NOT NULL,
	"ip_address" text NOT NULL,
	"accepted_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "billing_checkouts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"establishment_id" uuid NOT NULL,
	"payment_method" "billing_payment_method_type" NOT NULL,
	"status" "billing_checkout_status" NOT NULL,
	"previous_subscription_status" "billing_subscription_status" NOT NULL,
	"provider_checkout_id" text,
	"provider_subscription_id" text,
	"provider_payment_id" text,
	"url" text,
	"expires_at" timestamp with time zone NOT NULL,
	"settled_at" timestamp with time zone,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "billing_profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"establishment_id" uuid NOT NULL,
	"holder_type" "billing_holder_type" NOT NULL,
	"holder_name" text NOT NULL,
	"tax_id" text NOT NULL,
	"billing_email" text NOT NULL,
	"phone" text NOT NULL,
	"address" jsonb NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "billing_provider_events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"provider_event_id" text NOT NULL,
	"provider_event_type" text NOT NULL,
	"type" "billing_provider_event_type" NOT NULL,
	"establishment_id" uuid,
	"provider_checkout_id" text,
	"provider_payment_id" text,
	"provider_subscription_id" text,
	"provider_customer_id" text,
	"occurred_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "billing_acceptances_establishment_accepted_at_idx" ON "billing_acceptances" USING btree ("establishment_id","accepted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "billing_checkouts_open_establishment_unique" ON "billing_checkouts" USING btree ("establishment_id") WHERE "billing_checkouts"."status" = 'open';--> statement-breakpoint
CREATE UNIQUE INDEX "billing_checkouts_provider_checkout_unique" ON "billing_checkouts" USING btree ("provider_checkout_id");--> statement-breakpoint
CREATE INDEX "billing_checkouts_provider_subscription_idx" ON "billing_checkouts" USING btree ("provider_subscription_id");--> statement-breakpoint
CREATE INDEX "billing_checkouts_establishment_created_at_idx" ON "billing_checkouts" USING btree ("establishment_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "billing_profiles_establishment_unique" ON "billing_profiles" USING btree ("establishment_id");--> statement-breakpoint
CREATE UNIQUE INDEX "billing_provider_events_provider_event_unique" ON "billing_provider_events" USING btree ("provider_event_id");--> statement-breakpoint
CREATE UNIQUE INDEX "billing_subscriptions_provider_customer_unique" ON "billing_subscriptions" USING btree ("provider_customer_id");