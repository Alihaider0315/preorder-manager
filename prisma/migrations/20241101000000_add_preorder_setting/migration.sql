-- CreateTable
CREATE TABLE "PreorderSetting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "shipDate" DATETIME,
    "message" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "PreorderSetting_shop_productId_key" ON "PreorderSetting"("shop", "productId");

-- CreateIndex
CREATE INDEX "PreorderSetting_shop_idx" ON "PreorderSetting"("shop");
