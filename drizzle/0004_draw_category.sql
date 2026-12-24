-- "Montagsmaler" gets the sheet on the phone. Setting kind back to
-- 'instruction' brings the old version back.
UPDATE "categories" SET "description" = 'Zeit zum Malen! Eine Person nimmt die Fernbedienung und malt mit dem Finger das Wort, das nur dort steht. Die anderen raten am Fernseher mit. Dabei darf nicht gesprochen oder geschrieben werden - nur malen!'
WHERE "kind" = 'instruction' AND "label" ILIKE 'montagsmaler%'
  AND "description" = 'Zeit zum Malen! Eine Person malt einen Begriff und die anderen müssen erraten, was es ist. Dabei darf nicht gesprochen oder geschrieben werden - nur malen!';--> statement-breakpoint
UPDATE "categories" SET "kind" = 'draw' WHERE "kind" = 'instruction' AND "label" ILIKE 'montagsmaler%';
