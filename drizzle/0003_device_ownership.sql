ALTER TABLE "ingredients" ADD COLUMN "device_id" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "device_id" text DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE INDEX "ingredients_device_id_idx" ON "ingredients" USING btree ("device_id");--> statement-breakpoint
CREATE INDEX "recipes_device_id_idx" ON "recipes" USING btree ("device_id");