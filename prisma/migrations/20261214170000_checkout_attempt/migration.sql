CREATE TABLE `CheckoutAttempt` (
    `keyHash` CHAR(64) NOT NULL,
    `quoteHash` CHAR(64) NOT NULL,
    `saleId` INTEGER NOT NULL,
    `failed` BOOLEAN NOT NULL DEFAULT false,
    PRIMARY KEY (`keyHash`),
    UNIQUE INDEX `CheckoutAttempt_saleId_key` (`saleId`),
    CONSTRAINT `CheckoutAttempt_saleId_fkey` FOREIGN KEY (`saleId`) REFERENCES `Sale`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
