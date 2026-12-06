-- Give every existing card a numeric label without changing its route code.
WITH base AS (
  SELECT COALESCE(MAX("card_number"), 0) AS max_number
  FROM "cards"
),
numbered AS (
  SELECT
    c.id,
    base.max_number + row_number() OVER (ORDER BY c."created_at", c.id) AS rn
  FROM "cards" c, base
  WHERE c."card_number" IS NULL
)
UPDATE "cards" c
SET "card_number" = n.rn
FROM numbered n
WHERE c.id = n.id;
