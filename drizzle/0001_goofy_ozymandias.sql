CREATE TABLE `presence` (
	`visitor` text PRIMARY KEY NOT NULL,
	`nickname` text NOT NULL,
	`location` text NOT NULL,
	`seen` integer NOT NULL
);
