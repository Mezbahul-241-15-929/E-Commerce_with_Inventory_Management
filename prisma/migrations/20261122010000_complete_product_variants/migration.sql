ALTER TABLE "product" ADD COLUMN IF NOT EXISTS "model" TEXT NOT NULL DEFAULT '';
CREATE UNIQUE INDEX IF NOT EXISTS "product_sku_key" ON "product"("sku");

ALTER TABLE "product_variant"
  ADD COLUMN IF NOT EXISTS "sku" TEXT,
  ADD COLUMN IF NOT EXISTS "compareAtPrice" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "minStockAlert" INTEGER NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS "active" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "product_variant_image"
  ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "isPrimary" BOOLEAN NOT NOT NULL DEFAULT false;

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
  "value" TEXT NOT NULL,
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

ALTER TABLE "sale_item" ADD COLUMN IF NOT EXISTS "variantId" TEXT;
ALTER TABLE "purchase_item" ADD COLUMN IF NOT EXISTS "variantId" TEXT;
ALTER TABLE "return_item" ADD COLUMN IF NOT EXISTS "variantId" TEXT;
ALTER TABLE "stock_adjustment" ADD COLUMN IF NOT EXISTS "variantId" TEXT;
ALTER TABLE "stock_transfer" ADD COLUMN IF NOT EXISTS "variantId" TEXT;
