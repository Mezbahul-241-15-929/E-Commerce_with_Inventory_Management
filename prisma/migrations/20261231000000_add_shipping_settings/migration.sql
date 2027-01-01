CREATE TABLE "shipping_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "dhakaShippingFee" INTEGER NOT NULL DEFAULT 80,
    "outsideDhakaShippingFee" INTEGER NOT NULL DEFAULT 130,
    "freeShippingThreshold" INTEGER NOT NULL DEFAULT 5000,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shipping_settings_pkey" PRIMARY KEY ("id")
);
