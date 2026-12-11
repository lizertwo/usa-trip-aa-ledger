CREATE TABLE `expenses` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`day` text NOT NULL,
	`segment` text NOT NULL,
	`payer` text NOT NULL,
	`currency` text NOT NULL,
	`cents` integer NOT NULL,
	`provisional` integer NOT NULL,
	`revision` integer NOT NULL,
	`deleted` integer DEFAULT 0 NOT NULL,
	`mime` text,
	`photo` blob
);
