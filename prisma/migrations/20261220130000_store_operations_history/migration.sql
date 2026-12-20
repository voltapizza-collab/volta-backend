-- Use the same database clock as Sale.createdAt. Only record time observed by Volta.
CREATE TABLE `StorePause` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `storeId` INTEGER NOT NULL,
  `startedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `resumedAt` DATETIME(3) NULL,
  `startKnown` BOOLEAN NOT NULL DEFAULT TRUE,
  `endKnown` BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (`id`),
  INDEX `StorePause_storeId_id_idx` (`storeId`, `id`),
  CONSTRAINT `StorePause_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `Store`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `Sale`
  ADD COLUMN `stripeConfirmedAt` DATETIME(3) NULL,
  ADD INDEX `Sale_storeId_createdAt_idx` (`storeId`, `createdAt`),
  ADD INDEX `Sale_storeId_stripeConfirmedAt_idx` (`storeId`, `stripeConfirmedAt`);

-- Never invent a start time for stores already paused at rollout.
INSERT INTO `StorePause` (`storeId`, `startKnown`) SELECT id, FALSE FROM `Store` WHERE operationsPaused = TRUE;
