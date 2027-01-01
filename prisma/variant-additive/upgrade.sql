ALTER TABLE "product" ADD COLUMN IF NOT EXISTS "model" TEXT NOT NULL DEFAULT '';

DO $$
DECLARE
  rec RECORD;
  new_sku TEXT;
BEGIN
  FOR rec IN SELECT "id", "name", "sku" FROM "product" ORDER BY "createdAt" ASC LOOP
    new_sku := upper(regexp_replace(coalesce(rec."name", ''), '[^A-Za-z0-9]', '', 'g'));
    new_sku := lpad(left(new_sku, 3), 3, 'X') || '-' || lpad(regexp_replace(rec."id", '[^0-9]', '', 'g'), 5, '0');
    IF new_sku = 'XXX-00000' THEN
      new_sku := 'SKU-' || lpad(md5(rec."id")::text, 8, '0');
    END IF;
    IF coalesce(rec."sku", '') = '' OR EXISTS (SELECT 1 FROM "product" p WHERE p."sku" = rec."sku" AND p."id" <> rec."id") THEN
      WHILE EXISTS (SELECT 1 FROM "product" p WHERE p."sku" = new_sku) LOOP
        new_sku := 'SKU-' || md5(rec."id" || clock_timestamp()::text);
      END LOOP;
      UPDATE "product" SET "sku" = new_sku WHERE "id" = rec."id";
    END IF;
  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "product_sku_key" ON "product"("sku");

ALTER TABLE "product_variant"
  ADD COLUMN IF NOT EXISTS "sku" TEXT,
  ADD COLUMN IF NOT EXISTS "compareAtPrice" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "active" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0;

DO $$
DECLARE
  rec RECORD;
  generated TEXT;
BEGIN
  FOR rec IN SELECT v."id", v."title", v."stock", p."sku" AS "productSku"
             FROM "product_variant" v JOIN "product" p ON p."id" = v."productId"
             WHERE coalesce(v."sku", '') = '' LOOP
    generated := rec."productSku" || '-V-' || upper(substr(md5(rec."id"), 1, 8));
    WHILE EXISTS (SELECT 1 FROM "product_variant" v WHERE v."sku" = generated) LOOP
      generated := rec."productSku" || '-V-' || upper(substr(md5(rec."id" || clock_timestamp()::text), 1, 8));
    END LOOP;
    UPDATE "product_variant" SET "sku" = generated WHERE "id" = rec."id";
  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "product_variant_sku_key" ON "product_variant"("sku") WHERE "sku" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "product_variant_productId_active_idx" ON "product_variant"("productId", "active");

CREATE TABLE IF NOT EXISTS "variant_attribute" (
  "id" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "variant_attribute_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "variant_attribute_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "variant_attribute_productId_name_key" UNIQUE ("productId", "name")
);

CREATE TABLE IF NOT EXISTS "variant_option" (
  "id" TEXT NOT NULL,
  "attributeId" TEXT NOT NULL,
  "value" TEXT NOT NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "variant_option_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "variant_option_attributeId_fkey" FOREIGN KEY ("attributeId") REFERENCES "variant_attribute"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "variant_option_attributeId_value_key" UNIQUE ("attributeId", "value")
);

CREATE TABLE IF NOT EXISTS "product_image" (
  "id" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isPrimary" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "product_image_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "product_image_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "product_image_productId_sortOrder_idx" ON "product_image"("productId", "sortOrder");
