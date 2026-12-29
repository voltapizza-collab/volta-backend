-- Size codes remain catalog keys. The identity belongs to a product variant.
ALTER TABLE MenuPizza ADD COLUMN variantIdsBySize JSON NULL;
ALTER TABLE Incentive ADD COLUMN rewardVariantId VARCHAR(36) NULL;

UPDATE MenuPizza p JOIN (
  SELECT m.id, JSON_OBJECTAGG(s.code, UUID()) AS ids
  FROM MenuPizza m
  JOIN JSON_TABLE(m.selectSize, '$[*]' COLUMNS(code VARCHAR(80) PATH '$')) s
  WHERE m.type = 'SELLABLE' AND s.code IS NOT NULL AND s.code <> ''
  GROUP BY m.id
) variants ON variants.id = p.id
SET p.variantIdsBySize = variants.ids;

-- A multi-size legacy reward requires explicit review, even if only one
-- price is currently valid. Never change sales, schedules or thresholds.
UPDATE Incentive i JOIN MenuPizza p ON p.id = i.rewardPizzaId AND p.partnerId = i.partnerId
SET i.rewardVariantId = JSON_UNQUOTE(JSON_EXTRACT(p.variantIdsBySize,
  CONCAT('$.', JSON_QUOTE(JSON_UNQUOTE(JSON_EXTRACT(p.selectSize, '$[0]'))))))
WHERE JSON_LENGTH(p.selectSize) = 1 AND JSON_LENGTH(p.variantIdsBySize) = 1
  AND i.rewardVariantId IS NULL;
