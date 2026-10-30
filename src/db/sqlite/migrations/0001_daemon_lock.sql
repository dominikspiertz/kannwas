CREATE TABLE `daemon` (
	`expires_at` integer NOT NULL,
	`id` integer PRIMARY KEY NOT NULL,
	`last_heartbeat` integer NOT NULL,
	`pid` integer NOT NULL,
	`started_at` integer NOT NULL,
	CONSTRAINT "daemon_singleton_check" CHECK("daemon"."id" = 1)
) STRICT;
