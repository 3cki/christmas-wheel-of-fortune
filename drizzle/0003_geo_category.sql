-- "Wo in Berlin?" becomes a Street View round. Its photos stay in "questions",
-- so setting kind back to 'photo' brings the old version back.
UPDATE "categories" SET "description" = 'Erkennst du Berlin? Ihr landet irgendwo in Berlin und seht euch in Street View um. Jeder setzt auf der Karte der Fernbedienung einen Pin. Wer am nächsten dran ist, gewinnt!'
WHERE "kind" = 'photo' AND "label" ILIKE 'wo in berlin%'
  AND "description" = 'Erkennst du Berlin? Dir wird ein Foto von einem Ort in Berlin gezeigt. Rate, wo genau das Foto aufgenommen wurde!';--> statement-breakpoint
UPDATE "categories" SET "kind" = 'geo' WHERE "kind" = 'photo' AND "label" ILIKE 'wo in berlin%';
