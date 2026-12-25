CREATE TABLE "model_catalog" (
	"provider" text PRIMARY KEY NOT NULL,
	"models" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
