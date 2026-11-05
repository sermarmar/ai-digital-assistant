CREATE TABLE `tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`meeting_id` text NOT NULL,
	`position` integer NOT NULL,
	`descripcion` text NOT NULL,
	`responsable` text,
	`fecha_limite` text,
	`prioridad` text DEFAULT 'media' NOT NULL,
	`contexto` text,
	`minuto` text,
	`status` text DEFAULT 'pendiente' NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`meeting_id`) REFERENCES `meetings`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `tasks_meeting_id_idx` ON `tasks` (`meeting_id`);--> statement-breakpoint
ALTER TABLE `meetings` ADD `series` text;--> statement-breakpoint
ALTER TABLE `summaries` ADD `titular` text;--> statement-breakpoint
ALTER TABLE `summaries` ADD `palabras_clave` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `summaries` ADD `semaforo` text;--> statement-breakpoint
ALTER TABLE `summaries` ADD `temas_abiertos` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `summaries` ADD `bloqueos` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `summaries` ADD `riesgos` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `summaries` ADD `momentos_clave` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `summaries` ADD `cambios` text;--> statement-breakpoint
-- Datos de las reuniones ya resumidas. Las decisiones y los temas pasan de texto a objetos;
-- lo que entonces no se extraía queda a null o vacío.
UPDATE `summaries` SET `decisiones` = (
	SELECT json_group_array(json_object('que', `value`, 'porQue', NULL, 'alternativasDescartadas', json('[]'), 'quienDecide', NULL))
	FROM json_each(`summaries`.`decisiones`)
);--> statement-breakpoint
UPDATE `summaries` SET `temas` = (
	SELECT json_group_array(json_object('nombre', `value`, 'desde', NULL, 'hasta', NULL))
	FROM json_each(`summaries`.`temas`)
);--> statement-breakpoint
-- Las tareas pasan del JSON de summaries a la tabla tasks, con un UUID v4 como id y la fecha
-- de la reunión como último cambio. La columna summaries.tareas se borra en la migración 0002.
INSERT INTO `tasks` (`id`, `meeting_id`, `position`, `descripcion`, `responsable`, `updated_at`)
SELECT
	lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-' || substr('89ab', 1 + abs(random()) % 4, 1) || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6))),
	`s`.`meeting_id`,
	`t`.`key`,
	json_extract(`t`.`value`, '$.descripcion'),
	json_extract(`t`.`value`, '$.responsable'),
	`m`.`created_at`
FROM `summaries` `s`
JOIN `meetings` `m` ON `m`.`id` = `s`.`meeting_id`
JOIN json_each(`s`.`tareas`) `t`;
