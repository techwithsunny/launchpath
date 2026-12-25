DROP INDEX "auth_accounts_issuer_account_unique";--> statement-breakpoint
CREATE UNIQUE INDEX "auth_accounts_provider_account_unique" ON "auth_accounts" USING btree ("provider_id","account_id");--> statement-breakpoint
ALTER TABLE "auth_accounts" DROP COLUMN "issuer";