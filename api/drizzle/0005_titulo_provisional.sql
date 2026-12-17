ALTER TABLE `meetings` ADD `title_is_provisional` integer DEFAULT false NOT NULL;--> statement-breakpoint
-- Los títulos que ponía la propia app pasan a provisionales para que la IA los cambie al arrancar:
-- el de por defecto, el de la grabación («Reunión del 17 dic 2026, 13:31») y el nombre del archivo
-- subido, que se reconoce porque no tiene espacios y lleva una fecha o una hora («Recording-20261026_120536»).
UPDATE `meetings` SET `title_is_provisional` = true
WHERE `title` = 'Reunión sin título'
   OR `title` LIKE 'Reunión del %'
   OR (instr(`title`, ' ') = 0 AND `title` GLOB '*[0-9][0-9][0-9][0-9]*');
