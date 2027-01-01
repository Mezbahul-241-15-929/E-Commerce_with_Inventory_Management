ALTER TABLE "product" ADD COLUMN IF NOT EXISTS "model" TEXT NOT NULL DEFAULT '';
CREATE UNIQUE INDEX IF NOT EXISTS "product_sku_key" ON "product"("sku");

CREATE TABLE IF NOT EXISTS "product_variant" (
  "id" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "sku" TEXT,
  "combinationKey" TEXT,
  "title" TEXT NOT NULL,
  "attributes" JSONB NOT NULL,
  "price" DOUBLE PRECISION NOT NULL,
  "compareAtPrice" DOUBLE PRECISION,
  "cost" DOUBLE PRECISION NOT NULL,
  "stock" INTEGER NOT NULL,
  "minStockAlert" INTEGER NOT NULL DEFAULT 5,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "product_variant_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "product_variant" ADD COLUMN IF NOT EXISTS "sku" TEXT;
ALTER TABLE "product_variant" ADD COLUMN IF NOT EXISTS "combinationKey" TEXT;
ALTER TABLE "product_variant" ADD COLUMN IF NOT EXISTS "compareAtPrice" DOUBLE PRECISION;
ALTER TABLE "product_variant" ADD COLUMN IF NOT EXISTS "minStockAlert" INTEGER NOT NULL DEFAULT 5;
ALTER TABLE "product_variant" ADD COLUMN IF NOT EXISTS "active" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "product_variant" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "product_variant" DROP CONSTRAINT IF EXISTS "product_variant_productId_fkey";
ALTER TABLE "product_variant" ADD CONSTRAINT "product_variant_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE UNIQUE INDEX IF NOT EXISTS "product_variant_sku_key" ON "product_variant"("sku") WHERE "sku" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "product_variant_product_combination_key" ON "product_variant"("productId", "combinationKey") WHERE "combinationKey" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "product_variant_productId_active_idx" ON "product_variant"("productId", "active");

CREATE TABLE IF NOT EXISTS "product_variant_image" (
  "id" TEXT NOT NULL,
  "variantId" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isPrimary" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "product_variant_image_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "product_variant_image" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "product_variant_image" ADD COLUMN IF NOT EXISTS "isPrimary" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "product_variant_image" DROP CONSTRAINT IF EXISTS "product_variant_image_variantId_fkey";
ALTER TABLE "product_variant_image" ADD CONSTRAINT "product_variant_image_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "variant_attribute" (
  "id" TEXT NOT NOT NULL,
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
