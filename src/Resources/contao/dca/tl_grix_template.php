<?php

use Contao\DataContainer;
use Contao\DC_Table;

/**
 * Grix-Templates: gespeicherte Spaltenraster, die in jedes Grix-Raster eingefügt
 * werden können. Etappe 1: nur das Spaltengerüst (ohne Inhaltselemente).
 */
$GLOBALS['TL_DCA']['tl_grix_template'] = array
(
	'config' => array
	(
		'dataContainer'               => DC_Table::class,
		'enableVersioning'            => true,
		'sql' => array
		(
			'keys' => array
			(
				'id' => 'primary'
			)
		)
	),
	'list' => array
	(
		'sorting' => array
		(
			'mode'                    => DataContainer::MODE_SORTED,
			'fields'                  => array('title'),
			'flag'                    => DataContainer::SORT_INITIAL_LETTER_ASC,
			'panelLayout'             => 'search,limit'
		),
		'label' => array
		(
			'fields'                  => array('title', 'description', 'grixJs'),
			'showColumns'             => true,
			'label_callback'          => static function (array $row, string $label, DataContainer $dc, array $args): array
			{
				// Spalte „Aufbau“: Anzahl der Reihen und Spalten statt des JSON
				$arrRows = json_decode((string) $row['grixJs'], true);
				$intRows = 0;
				$intCols = 0;

				$count = static function (array $arrElements) use (&$count, &$intRows, &$intCols): void
				{
					foreach ($arrElements as $arrEl)
					{
						if (($arrEl['type'] ?? '') === 'row') { ++$intRows; }
						if (($arrEl['type'] ?? '') === 'col') { ++$intCols; }
						if (\is_array($arrEl['elements'] ?? null)) { $count($arrEl['elements']); }
					}
				};

				if (\is_array($arrRows))
				{
					$count($arrRows);
				}

				$args[2] = \sprintf($GLOBALS['TL_LANG']['tl_grix_template']['structure'] ?? '%s / %s', $intRows, $intCols);

				return $args;
			}
		),
		'operations' => array
		(
			'edit',
			'copy',
			'delete',
			'show'
		)
	),
	'palettes' => array
	(
		'default'                     => '{title_legend},title,description'
	),
	'fields' => array
	(
		'id' => array
		(
			'sql'                     => "int(10) unsigned NOT NULL auto_increment"
		),
		'tstamp' => array
		(
			'sql'                     => "int(10) unsigned NOT NULL default '0'"
		),
		'title' => array
		(
			'exclude'                 => true,
			'search'                  => true,
			'inputType'               => 'text',
			'eval'                    => array('mandatory' => true, 'maxlength' => 255, 'tl_class' => 'w50'),
			'sql'                     => "varchar(255) NOT NULL default ''"
		),
		'description' => array
		(
			'exclude'                 => true,
			'search'                  => true,
			'inputType'               => 'textarea',
			'eval'                    => array('tl_class' => 'clr'),
			'sql'                     => "text NULL"
		),
		// Spaltenraster als JSON (wird in Grix erzeugt, nicht im Formular bearbeitet)
		'grixJs' => array
		(
			'sql'                     => "mediumtext NULL"
		)
	)
);
