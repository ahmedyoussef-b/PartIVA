-- Budget LLM journalier désormais séparé par fournisseur.
ALTER TABLE "llm_daily_usage" ADD COLUMN IF NOT EXISTS "provider" TEXT NOT NULL DEFAULT 'global';

ALTER TABLE "llm_daily_usage" DROP CONSTRAINT IF EXISTS "llm_daily_usage_pkey";
ALTER TABLE "llm_daily_usage" ADD CONSTRAINT "llm_daily_usage_pkey" PRIMARY KEY ("day", "provider");
