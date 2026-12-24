CREATE TABLE `alerts` (
	`id` text PRIMARY KEY NOT NULL,
	`transaction_id` text NOT NULL,
	`rule` text NOT NULL,
	`severity` text NOT NULL,
	`status` text NOT NULL,
	`message` text NOT NULL,
	`data` text NOT NULL,
	`created_at` text NOT NULL,
	`resolved_at` text,
	`resolution_note` text
);
--> statement-breakpoint
CREATE INDEX `alerts_txn_idx` ON `alerts` (`transaction_id`);--> statement-breakpoint
CREATE INDEX `alerts_status_idx` ON `alerts` (`status`);--> statement-breakpoint
CREATE TABLE `audit_log` (
	`id` text PRIMARY KEY NOT NULL,
	`actor_user_id` text NOT NULL,
	`action` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`at` text NOT NULL,
	`details` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `audit_log_entity_idx` ON `audit_log` (`entity_type`,`entity_id`);--> statement-breakpoint
CREATE INDEX `audit_log_at_idx` ON `audit_log` (`at`);--> statement-breakpoint
CREATE TABLE `credentials` (
	`id` text PRIMARY KEY NOT NULL,
	`password_hash` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `evidence` (
	`id` text PRIMARY KEY NOT NULL,
	`report_id` text NOT NULL,
	`file_name` text NOT NULL,
	`content_type` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`storage_key` text NOT NULL,
	`uploaded_at` text NOT NULL,
	`uploaded_by` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `evidence_report_idx` ON `evidence` (`report_id`);--> statement-breakpoint
CREATE TABLE `fx_rates` (
	`id` text PRIMARY KEY NOT NULL,
	`base` text NOT NULL,
	`quote` text NOT NULL,
	`rate` real NOT NULL,
	`source` text NOT NULL,
	`fetched_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `fx_rates_pair_idx` ON `fx_rates` (`base`,`quote`,`fetched_at`);--> statement-breakpoint
CREATE TABLE `investees` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`sector` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `investors` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `milestones` (
	`id` text PRIMARY KEY NOT NULL,
	`transaction_id` text NOT NULL,
	`title` text NOT NULL,
	`due_date` text NOT NULL,
	`status` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `milestones_txn_idx` ON `milestones` (`transaction_id`);--> statement-breakpoint
CREATE TABLE `price_snapshots` (
	`id` text PRIMARY KEY NOT NULL,
	`commodity` text NOT NULL,
	`price_per_unit` real NOT NULL,
	`currency` text NOT NULL,
	`unit` text NOT NULL,
	`source` text NOT NULL,
	`fetched_at` text NOT NULL,
	`is_simulated` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `price_snapshots_commodity_idx` ON `price_snapshots` (`commodity`,`fetched_at`);--> statement-breakpoint
CREATE TABLE `recommendations` (
	`id` text PRIMARY KEY NOT NULL,
	`transaction_id` text NOT NULL,
	`alert_id` text,
	`text` text NOT NULL,
	`created_at` text NOT NULL,
	`created_by` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `recommendations_txn_idx` ON `recommendations` (`transaction_id`);--> statement-breakpoint
CREATE TABLE `repayments` (
	`id` text PRIMARY KEY NOT NULL,
	`transaction_id` text NOT NULL,
	`amount_kobo` integer NOT NULL,
	`paid_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `repayments_txn_idx` ON `repayments` (`transaction_id`);--> statement-breakpoint
CREATE TABLE `report_events` (
	`id` text PRIMARY KEY NOT NULL,
	`report_id` text NOT NULL,
	`type` text NOT NULL,
	`version` integer NOT NULL,
	`actor_user_id` text NOT NULL,
	`at` text NOT NULL,
	`note` text
);
--> statement-breakpoint
CREATE INDEX `report_events_report_idx` ON `report_events` (`report_id`);--> statement-breakpoint
CREATE TABLE `reports` (
	`id` text PRIMARY KEY NOT NULL,
	`transaction_id` text NOT NULL,
	`status` text NOT NULL,
	`title` text NOT NULL,
	`narrative` text NOT NULL,
	`verified_actual_volume` real,
	`version` integer NOT NULL,
	`created_at` text NOT NULL,
	`created_by` text NOT NULL,
	`verified_at` text,
	`verified_by` text,
	`published_at` text,
	`published_by` text
);
--> statement-breakpoint
CREATE INDEX `reports_txn_idx` ON `reports` (`transaction_id`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`expires_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `sessions_user_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`investee_id` text NOT NULL,
	`investor_id` text NOT NULL,
	`commodity` text NOT NULL,
	`sector` text NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text NOT NULL,
	`capital_deployed_kobo` integer NOT NULL,
	`expected_volume` real NOT NULL,
	`volume_unit` text NOT NULL,
	`procurement_price_per_unit_kobo` integer NOT NULL,
	`projected_selling_price_per_unit_kobo` integer NOT NULL,
	`deviation_threshold` real NOT NULL
);
--> statement-breakpoint
CREATE INDEX `transactions_investor_idx` ON `transactions` (`investor_id`);--> statement-breakpoint
CREATE INDEX `transactions_investee_idx` ON `transactions` (`investee_id`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`role` text NOT NULL,
	`party_id` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE INDEX `users_party_idx` ON `users` (`party_id`);