ALTER TABLE "shipping_settings"
    ADD COLUMN "shippingFee" INTEGER NOT NULL DEFAULT 80;

ALTER TABLE "shipping_settings"
    DROP COLUMN "dhakaShippingFee",
    DROP COLUMN "outsideDhakaShippingFee",
    DROP COLUMN "freeShippingThreshold";
