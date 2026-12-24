-- Sessions store every setting, so the ones still on the wheel's defaults
-- move to the new look and race length. Values someone chose stay.
UPDATE "sessions" SET "settings" = "settings" - 'backgroundFrom' - 'backgroundTo'
WHERE "settings"->>'backgroundFrom' = '#3730a3' AND "settings"->>'backgroundTo' = '#0369a1';
--> statement-breakpoint
UPDATE "sessions" SET "settings" = "settings" - 'spinDurationMs'
WHERE "settings"->>'spinDurationMs' = '4000';
