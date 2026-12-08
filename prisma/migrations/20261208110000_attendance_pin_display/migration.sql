-- Existing PINs remain valid; only new or explicitly reset PINs are recoverable.
ALTER TABLE `AttendanceWorker` ADD COLUMN `encryptedPin` VARCHAR(160) NULL;
