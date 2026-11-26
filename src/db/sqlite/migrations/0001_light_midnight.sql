DROP INDEX `command_pending`;--> statement-breakpoint
CREATE INDEX `command_pending` ON `command` (`created_at`,`id`) WHERE "command"."consumed_at" is null;