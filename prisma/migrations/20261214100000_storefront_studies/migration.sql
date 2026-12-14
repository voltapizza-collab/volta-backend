-- CreateTable
CREATE TABLE `StorefrontStudy` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `activeSlot` INTEGER NULL,
    `startsAt` DATETIME(3) NOT NULL,
    `endsAt` DATETIME(3) NOT NULL,
    `stoppedAt` DATETIME(3) NULL,

    UNIQUE INDEX `StorefrontStudy_activeSlot_key`(`activeSlot`),
    INDEX `StorefrontStudy_startsAt_idx`(`startsAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StorefrontCount` (
    `studyId` INTEGER NOT NULL,
    `partnerId` INTEGER NOT NULL,
    `storeScope` INTEGER NOT NULL,
    `localDay` CHAR(10) NOT NULL,
    `mode` VARCHAR(12) NOT NULL,
    `step` VARCHAR(24) NOT NULL,
    `reason` VARCHAR(24) NOT NULL,
    `total` INTEGER NOT NULL DEFAULT 0,

    INDEX `StorefrontCount_partnerId_idx`(`partnerId`),
    PRIMARY KEY (`studyId`, `localDay`, `partnerId`, `storeScope`, `mode`, `step`, `reason`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `StorefrontCount` ADD CONSTRAINT `StorefrontCount_studyId_fkey` FOREIGN KEY (`studyId`) REFERENCES `StorefrontStudy`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StorefrontCount` ADD CONSTRAINT `StorefrontCount_partnerId_fkey` FOREIGN KEY (`partnerId`) REFERENCES `Partner`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
