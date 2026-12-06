CREATE TABLE `board` (
	`cursor` text,
	`last_sync_at` integer
) STRICT;
--> statement-breakpoint
CREATE TABLE `checklist_item` (
	`external_id` text NOT NULL,
	`id` text PRIMARY KEY NOT NULL,
	`label` text NOT NULL,
	`ordinal` integer NOT NULL,
	`satisfied_at` integer,
	`satisfied_by_run` text,
	`ticket_id` text NOT NULL,
	FOREIGN KEY (`satisfied_by_run`) REFERENCES `run`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`ticket_id`) REFERENCES `ticket`(`id`) ON UPDATE no action ON DELETE no action
) STRICT;
--> statement-breakpoint
CREATE TABLE `command` (
	`consumed_at` integer,
	`created_at` integer NOT NULL,
	`error` text,
	`id` text PRIMARY KEY NOT NULL,
	`payload` text,
	`ticket_id` text,
	`verb` text NOT NULL,
	FOREIGN KEY (`ticket_id`) REFERENCES `ticket`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "command_verb_check" CHECK("command"."verb" in ('poke', 'run', 'cancel', 'open_board', 'refresh', 'shutdown'))
) STRICT;
--> statement-breakpoint
CREATE INDEX `command_pending` ON `command` (`created_at`,`id`) WHERE "command"."consumed_at" is null;--> statement-breakpoint
CREATE TABLE `definition` (
	`adopted_at` integer NOT NULL,
	`agent_files` text NOT NULL,
	`config_file` text NOT NULL,
	`first_seen_at` integer NOT NULL,
	`hash` text PRIMARY KEY NOT NULL,
	`system_prompt` text DEFAULT '' NOT NULL
) STRICT;
--> statement-breakpoint
CREATE TABLE `event` (
	`at` integer NOT NULL,
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`payload` text NOT NULL,
	`run_id` text NOT NULL,
	`seq` integer NOT NULL,
	FOREIGN KEY (`run_id`) REFERENCES `run`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "event_kind_check" CHECK("event"."kind" in ('message', 'thought', 'tool_call', 'tool_result', 'tool_denied', 'plan', 'report', 'board_write', 'note'))
) STRICT, WITHOUT ROWID;
--> statement-breakpoint
CREATE INDEX `event_run` ON `event` (`run_id`,`seq`);--> statement-breakpoint
CREATE INDEX `event_age` ON `event` (`at`);--> statement-breakpoint
CREATE TABLE `lease` (
	`acquired_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`last_heartbeat` integer NOT NULL,
	`pid` integer,
	`run_id` text PRIMARY KEY NOT NULL,
	`ticket_id` text NOT NULL,
	FOREIGN KEY (`run_id`) REFERENCES `run`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`ticket_id`) REFERENCES `ticket`(`id`) ON UPDATE no action ON DELETE no action
) STRICT, WITHOUT ROWID;
--> statement-breakpoint
CREATE UNIQUE INDEX `lease_ticket_id_unique` ON `lease` (`ticket_id`);--> statement-breakpoint
CREATE INDEX `lease_expiry` ON `lease` (`expires_at`);--> statement-breakpoint
CREATE TABLE `run` (
	`agent` text NOT NULL,
	`attempt` integer NOT NULL,
	`closed_at` integer,
	`definition_hash` text NOT NULL,
	`error` text,
	`harness` text NOT NULL,
	`id` text PRIMARY KEY NOT NULL,
	`model` text NOT NULL,
	`outcome` text,
	`stage_id` text NOT NULL,
	`started_at` integer NOT NULL,
	`stopped_at` integer,
	`stop_reason` text,
	`ticket_id` text NOT NULL,
	FOREIGN KEY (`definition_hash`) REFERENCES `definition`(`hash`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`ticket_id`) REFERENCES `ticket`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "run_stop_reason_check" CHECK("run"."stop_reason" in ('end_turn', 'max_turns', 'refusal', 'cancelled', 'error', 'stranded', 'tool_denied', 'interrupted', 'lease_lost', 'agent_unavailable', 'board_unavailable')),
	CONSTRAINT "run_outcome_check" CHECK("run"."outcome" in ('advanced', 'reworked', 'halted', 'failed'))
) STRICT;
--> statement-breakpoint
CREATE INDEX `run_ticket` ON `run` (`ticket_id`,`started_at`);--> statement-breakpoint
CREATE TABLE `ticket` (
	`assignee` text NOT NULL,
	`board_assignee` text NOT NULL,
	`board_fingerprint` text NOT NULL,
	`board_seen_at` integer NOT NULL,
	`board_stage_id` text NOT NULL,
	`branch` text,
	`created_at` integer NOT NULL,
	`external_id` text NOT NULL,
	`failure_count` integer DEFAULT 0 NOT NULL,
	`id` text PRIMARY KEY NOT NULL,
	`rework_count` integer NOT NULL,
	`stage_id` text NOT NULL,
	`status` text NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "ticket_status_check" CHECK("ticket"."status" in ('none', 'working', 'awaiting_human', 'blocked_external', 'errored', 'stalled', 'handed_off'))
) STRICT;
--> statement-breakpoint
CREATE UNIQUE INDEX `ticket_external_id_unique` ON `ticket` (`external_id`);--> statement-breakpoint
CREATE INDEX `ticket_stage` ON `ticket` (`stage_id`);--> statement-breakpoint
CREATE INDEX `ticket_status` ON `ticket` (`status`) WHERE "ticket"."status" != 'none';
--> statement-breakpoint
CREATE TABLE `daemon` (
	`expires_at` integer NOT NULL,
	`id` integer PRIMARY KEY NOT NULL,
	`last_heartbeat` integer NOT NULL,
	`pid` integer NOT NULL,
	`started_at` integer NOT NULL,
	CONSTRAINT "daemon_singleton_check" CHECK("daemon"."id" = 1)
) STRICT;
