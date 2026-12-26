-- CreateTable
CREATE TABLE `OrderReception` (
    `saleId` INTEGER NOT NULL,
    `startsAt` DATETIME(3) NOT NULL,
    `deadline` DATETIME(3) NULL,
    `state` VARCHAR(16) NOT NULL DEFAULT 'WAITING',
    `acceptedAt` DATETIME(3) NULL,
    `acceptedBy` VARCHAR(120) NULL,
    `canceledAt` DATETIME(3) NULL,
    `canceledBy` VARCHAR(120) NULL,
    `reason` VARCHAR(24) NULL,
    `note` VARCHAR(400) NULL,

    INDEX `OrderReception_state_deadline_idx`(`state`, `deadline`),
    PRIMARY KEY (`saleId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `OrderRefund` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `saleId` INTEGER NOT NULL,
    `source` VARCHAR(12) NOT NULL,
    `checkoutId` VARCHAR(191) NOT NULL,
    `refundId` VARCHAR(191) NULL,
    `state` VARCHAR(16) NOT NULL DEFAULT 'QUEUED',
    `amountMinor` INTEGER NULL,
    `currency` VARCHAR(8) NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `nextAttemptAt` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
    `error` VARCHAR(60) NULL,

    UNIQUE INDEX `OrderRefund_checkoutId_key`(`checkoutId`),
    UNIQUE INDEX `OrderRefund_refundId_key`(`refundId`),
    INDEX `OrderRefund_state_nextAttemptAt_idx`(`state`, `nextAttemptAt`),
    INDEX `OrderRefund_saleId_idx`(`saleId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `OrderReception` ADD CONSTRAINT `OrderReception_saleId_fkey` FOREIGN KEY (`saleId`) REFERENCES `Sale`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrderRefund` ADD CONSTRAINT `OrderRefund_saleId_fkey` FOREIGN KEY (`saleId`) REFERENCES `OrderReception`(`saleId`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- A browser session is separate from the installed Android applications.
ALTER TABLE `WebSession` ADD COLUMN `posLastSeenAt` DATETIME(3) NULL,
    ADD COLUMN `posReceptionCapable` BOOLEAN NULL;
