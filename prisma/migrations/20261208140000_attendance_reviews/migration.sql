CREATE TABLE `AttendanceSettings` (
  `storeId` INTEGER NOT NULL,
  `managerEmail` VARCHAR(254) NULL,
  PRIMARY KEY (`storeId`),
  CONSTRAINT `AttendanceSettings_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `Store` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `AttendanceReview` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `shiftId` INTEGER NOT NULL,
  `kind` VARCHAR(8) NOT NULL,
  `status` VARCHAR(12) NOT NULL DEFAULT 'PENDING',
  `actor` VARCHAR(120) NULL,
  `reason` VARCHAR(500) NULL,
  `decidedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `notificationSentAt` DATETIME(3) NULL,
  `nextAttemptAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `leaseUntil` DATETIME(3) NULL,
  `attempts` INTEGER NOT NULL DEFAULT 0,
  `notificationError` VARCHAR(40) NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `AttendanceReview_shiftId_kind_key` (`shiftId`, `kind`),
  INDEX `AttendanceReview_notificationSentAt_nextAttemptAt_idx` (`notificationSentAt`, `nextAttemptAt`),
  CONSTRAINT `AttendanceReview_shiftId_fkey` FOREIGN KEY (`shiftId`) REFERENCES `AttendanceShift` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
