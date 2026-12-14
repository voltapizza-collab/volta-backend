ALTER TABLE `CheckoutAttempt`
  ADD COLUMN `nextKeyHash` CHAR(64) NULL,
  ADD COLUMN `interruptedAt` DATETIME(3) NULL,
  ADD COLUMN `resumedAt` DATETIME(3) NULL,
  ADD COLUMN `confirmedAt` DATETIME(3) NULL,
  ADD INDEX `CheckoutAttempt_nextKeyHash_idx` (`nextKeyHash`);
