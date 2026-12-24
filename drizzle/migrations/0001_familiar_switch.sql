ALTER TABLE `milestones` ADD `expected_value` text;--> statement-breakpoint
ALTER TABLE `reports` ADD `observed_metrics` text DEFAULT '[]' NOT NULL;