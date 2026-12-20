-- Only the first verified observation per session. Existing causes stay unknown.
ALTER TABLE `CheckoutAttempt`
  ADD COLUMN `paymentFailedAt` DATETIME(3) NULL,
  ADD COLUMN `expiredAt` DATETIME(3) NULL;
