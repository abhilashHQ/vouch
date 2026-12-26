CREATE TABLE "provider_keys" (
	"tenant_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"sealed" text NOT NULL,
	"last4" text NOT NULL,
	"models" jsonb NOT NULL,
	"saved_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "provider_keys_tenant_id_provider_pk" PRIMARY KEY("tenant_id","provider")
);
--> statement-breakpoint
ALTER TABLE "provider_keys" ADD CONSTRAINT "provider_keys_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;