-- AlterTable
ALTER TABLE `Store` ADD COLUMN `attendanceZone` VARCHAR(64) NULL;

-- CreateTable
CREATE TABLE `AttendanceWorker` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `partnerId` INTEGER NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `pinLookup` CHAR(64) NOT NULL,
    `pinHash` VARCHAR(200) NOT NULL,

    INDEX `AttendanceWorker_partnerId_name_idx`(`partnerId`, `name`),
    UNIQUE INDEX `AttendanceWorker_partnerId_pinLookup_key`(`partnerId`, `pinLookup`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AttendanceAssignment` (
    `workerId` INTEGER NOT NULL,
    `storeId` INTEGER NOT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `segments` JSON NOT NULL,
    `exceptions` JSON NULL,
    `revision` INTEGER NOT NULL DEFAULT 1,

    INDEX `AttendanceAssignment_storeId_active_idx`(`storeId`, `active`),
    PRIMARY KEY (`workerId`, `storeId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AttendanceShift` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `workerId` INTEGER NOT NULL,
    `partnerId` INTEGER NOT NULL,
    `storeId` INTEGER NOT NULL,
    `zone` VARCHAR(64) NOT NULL,
    `enteredAt` DATETIME(3) NOT NULL,
    `exitedAt` DATETIME(3) NULL,
    `plannedStart` DATETIME(3) NULL,
    `plannedEnd` DATETIME(3) NULL,
    `dueAt` DATETIME(3) NULL,
    `flaggedAt` DATETIME(3) NULL,
    `entryOrigin` VARCHAR(72) NULL,
    `exitOrigin` VARCHAR(72) NULL,
    `entryKey` CHAR(36) NOT NULL,
    `exitKey` CHAR(36) NULL,
    `openWorkerId` INTEGER NULL,

    UNIQUE INDEX `AttendanceShift_entryKey_key`(`entryKey`),
    UNIQUE INDEX `AttendanceShift_exitKey_key`(`exitKey`),
    UNIQUE INDEX `AttendanceShift_openWorkerId_key`(`openWorkerId`),
    INDEX `AttendanceShift_partnerId_storeId_enteredAt_idx`(`partnerId`, `storeId`, `enteredAt`),
    INDEX `AttendanceShift_flaggedAt_exitedAt_dueAt_idx`(`flaggedAt`, `exitedAt`, `dueAt`),
    INDEX `AttendanceShift_workerId_enteredAt_idx`(`workerId`, `enteredAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AttendanceAdjustment` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `shiftId` INTEGER NOT NULL,
    `actor` VARCHAR(120) NOT NULL,
    `reason` VARCHAR(500) NOT NULL,
    `correctedEnd` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AttendanceAdjustment_shiftId_id_idx`(`shiftId`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `AttendanceWorker` ADD CONSTRAINT `AttendanceWorker_partnerId_fkey` FOREIGN KEY (`partnerId`) REFERENCES `Partner`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AttendanceAssignment` ADD CONSTRAINT `AttendanceAssignment_workerId_fkey` FOREIGN KEY (`workerId`) REFERENCES `AttendanceWorker`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AttendanceAssignment` ADD CONSTRAINT `AttendanceAssignment_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `Store`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AttendanceShift` ADD CONSTRAINT `AttendanceShift_workerId_fkey` FOREIGN KEY (`workerId`) REFERENCES `AttendanceWorker`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AttendanceAdjustment` ADD CONSTRAINT `AttendanceAdjustment_shiftId_fkey` FOREIGN KEY (`shiftId`) REFERENCES `AttendanceShift`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

