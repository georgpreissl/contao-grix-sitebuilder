<?php

declare(strict_types=1);

namespace GeorgPreissl\ContaoGrixBundle\Migration;

use Contao\CoreBundle\Migration\AbstractMigration;
use Contao\CoreBundle\Migration\MigrationResult;
use Doctrine\DBAL\Connection;

/**
 * Stellt Grix-Raster von Bootstrap 3/4 auf Bootstrap 5.3 um.
 *
 * - Push/Pull (Bootstrap 3) wird, wo eindeutig möglich, in eine Reihenfolge
 *   (order-*) umgerechnet; sonst entfernt (die Artikel werden gemeldet).
 * - Spalten erhalten die Eigenschaft "order" für alle sechs Geräte.
 * - Das Frontend-HTML der Artikel wird aus den umgestellten Daten neu erzeugt
 *   (Klassen col-*, offset-*, order-*, mb-*), genau wie es der Grix-Editor tut.
 *
 * Die gespeicherten Gerätenamen (xs, sm, md, lg) bleiben unverändert: Bootstrap 4
 * und 5 verwenden dafür dieselben Breakpoints. xl und xxl erben von lg.
 */
class Bootstrap5Migration extends AbstractMigration
{
    private const DEVICES = ['xs', 'sm', 'md', 'lg', 'xl', 'xxl'];

    private const OLD_DEVICES = ['xs', 'sm', 'md', 'lg'];

    private const MARGIN_SCALE = ['0' => 0, 'xs' => 0.5, 's' => 1, 'm' => 1.5, 'l' => 2, 'xl' => 3, 'xxl' => 4, '3xl' => 6, '4xl' => 8];

    /**
     * @var list<string> Datensätze, bei denen Push/Pull nicht eindeutig umzurechnen war
     */
    private array $unclear = [];

    public function __construct(private readonly Connection $connection)
    {
    }

    public function getName(): string
    {
        return 'Grix: Umstellung auf Bootstrap 5.3';
    }

    public function shouldRun(): bool
    {
        foreach ($this->getRows() as [$table, $row]) {
            if ([] !== $this->convertRow($table, $row)) {
                return true;
            }
        }

        return false;
    }

    public function run(): MigrationResult
    {
        $count = 0;
        $this->unclear = [];

        foreach ($this->getRows() as [$table, $row]) {
            $changes = $this->convertRow($table, $row);

            if ([] !== $changes) {
                $this->connection->update($table, $changes, ['id' => $row['id']]);
                ++$count;
            }
        }

        $message = \sprintf('Grix: %d Datensätze auf Bootstrap 5.3 umgestellt.', $count);

        if ([] !== $this->unclear) {
            $message .= ' Push/Pull war nicht eindeutig in eine Reihenfolge umzurechnen und wurde entfernt – bitte prüfen: '.implode(', ', array_unique($this->unclear)).'.';
        }

        return $this->createResult(true, $message);
    }

    /**
     * @return iterable<array{string, array<string, mixed>}>
     */
    private function getRows(): iterable
    {
        $schemaManager = $this->connection->createSchemaManager();
        $targets = [
            'tl_article' => ['title', 'grixJs', 'grixHtmlFrontend'],
            'tl_grix_template' => ['title', 'grixJs'],
        ];

        foreach ($targets as $table => $columns) {
            if (!$schemaManager->tablesExist([$table])) {
                continue;
            }

            $existing = $schemaManager->listTableColumns($table);
            $columns = array_values(array_filter($columns, static fn (string $c): bool => isset($existing[strtolower($c)])));

            if (!\in_array('grixJs', $columns, true)) {
                continue;
            }

            $select = implode(', ', array_map(fn (string $c): string => $this->connection->quoteIdentifier($c), $columns));

            foreach ($this->connection->fetchAllAssociative("SELECT id, $select FROM $table WHERE grixJs IS NOT NULL AND grixJs != ''") as $row) {
                yield [$table, $row];
            }
        }
    }

    /**
     * @return array<string, string> geänderte Spalten
     */
    private function convertRow(string $table, array $row): array
    {
        $data = json_decode((string) $row['grixJs']);

        if (!\is_array($data)) {
            return [];
        }

        $label = ('tl_article' === $table ? 'Artikel' : 'Grix-Template').' ID '.$row['id'].(isset($row['title']) && '' !== $row['title'] ? ' „'.$row['title'].'“' : '');
        $changed = false;
        $this->convertElements($data, $changed, $label);

        $changes = [];

        if ($changed) {
            $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

            if (false === $json) {
                return [];
            }

            $changes['grixJs'] = $json;
        }

        // Frontend-HTML neu erzeugen, wenn sich die Daten geändert haben oder es noch
        // Bootstrap-3-Klassen enthält
        if (
            \array_key_exists('grixHtmlFrontend', $row)
            && ($changed || preg_match('/(?<![\w-])col-(?:xs|sm|md|lg)-(?:offset|push|pull)-\d+/', (string) $row['grixHtmlFrontend']))
        ) {
            $html = $this->renderFrontend($data);

            if ($html !== (string) $row['grixHtmlFrontend']) {
                $changes['grixHtmlFrontend'] = $html;
            }
        }

        return $changes;
    }

    private function convertElements(array $elements, bool &$changed, string $label): void
    {
        foreach ($elements as $element) {
            if (!$element instanceof \stdClass) {
                continue;
            }

            if ('row' === ($element->type ?? null) && \is_array($element->elements ?? null)) {
                $this->convertColumns($element->elements, $changed, $label);
            }

            if (\is_array($element->elements ?? null)) {
                $this->convertElements($element->elements, $changed, $label);
            }
        }
    }

    /**
     * Push/Pull der Spalten einer Reihe in eine Reihenfolge (order) umrechnen.
     */
    private function convertColumns(array $elements, bool &$changed, string $label): void
    {
        $cols = array_values(array_filter($elements, static fn ($c): bool => $c instanceof \stdClass && 'col' === ($c->type ?? null)));

        if ([] === $cols) {
            return;
        }

        $hasPushPull = false;
        $hasLegacyProps = false;

        foreach ($cols as $col) {
            foreach (['push', 'pull'] as $prop) {
                if (!property_exists($col, $prop)) {
                    continue;
                }

                $hasLegacyProps = true;

                if ($col->$prop instanceof \stdClass) {
                    foreach (get_object_vars($col->$prop) as $value) {
                        if ((int) $value !== 0) {
                            $hasPushPull = true;
                        }
                    }
                }
            }
        }

        if ($hasPushPull) {
            $orders = $this->ordersFromPushPull($cols);

            if (null === $orders) {
                $this->unclear[] = $label;
            } else {
                foreach ($cols as $i => $col) {
                    foreach ($orders[$i] as $device => $value) {
                        $this->ensureDevices($col, 'order');
                        $col->order->$device = $value;
                    }
                }
            }
        }

        foreach ($cols as $col) {
            if ($hasLegacyProps) {
                unset($col->push, $col->pull);
                $changed = true;
            }

            if (!isset($col->order) || !$col->order instanceof \stdClass) {
                $this->ensureDevices($col, 'order');
                $changed = true;
            }
        }
    }

    /**
     * Ermittelt je Gerät (xs bis lg) die sichtbare Reihenfolge der Spalten, wie sie
     * Bootstrap 3 mit Push/Pull dargestellt hat, und gibt die nötigen order-Werte
     * zurück: [Spaltenindex => [Gerät => Wert]]. null, wenn das nicht eindeutig geht
     * (Spalten umgebrochen oder überlappend, mehr als sechs Spalten).
     *
     * @param list<\stdClass> $cols
     *
     * @return array<int, array<string, string>>|null
     */
    private function ordersFromPushPull(array $cols): array|null
    {
        $count = \count($cols);

        if ($count > 6) {
            return null;
        }

        $result = array_fill(0, $count, []);
        $current = range(0, $count - 1);

        foreach (self::OLD_DEVICES as $device) {
            $perm = $this->visualOrder($cols, $device);

            if (null === $perm) {
                return null;
            }

            if ($perm === $current) {
                continue;
            }

            foreach ($perm as $rank => $colIndex) {
                $result[$colIndex][$device] = (string) $rank;
            }

            $current = $perm;
        }

        return $result;
    }

    /**
     * @param list<\stdClass> $cols
     *
     * @return list<int>|null Spaltenindizes in sichtbarer Reihenfolge
     */
    private function visualOrder(array $cols, string $device): array|null
    {
        $items = [];
        $cursor = 0;
        $moved = false;
        $wrapped = false;

        foreach ($cols as $i => $col) {
            $width = (int) ($this->effectiveValue($col, 'width', $device) ?: 12);
            $offset = (int) $this->effectiveValue($col, 'offset', $device);
            $shift = (int) $this->effectiveValue($col, 'push', $device) - (int) $this->effectiveValue($col, 'pull', $device);

            if (0 !== $shift) {
                $moved = true;
            }

            $start = $cursor + $offset;

            if ($start + $width > 12) {
                $wrapped = true;
            }

            $cursor = $start + $width;
            $items[] = ['index' => $i, 'left' => $start + $shift, 'width' => $width];
        }

        if (!$moved) {
            return range(0, \count($cols) - 1);
        }

        if ($wrapped) {
            return null;
        }

        usort($items, static fn (array $a, array $b): int => $a['left'] <=> $b['left'] ?: $a['index'] <=> $b['index']);

        // überlappende Spalten: keine eindeutige Reihenfolge
        for ($i = 1, $n = \count($items); $i < $n; ++$i) {
            if ($items[$i - 1]['left'] + $items[$i - 1]['width'] > $items[$i]['left']) {
                return null;
            }
        }

        return array_column($items, 'index');
    }

    /**
     * Wert eines Geräts oder, wenn leer, des nächstkleineren (mobile first).
     */
    private function effectiveValue(\stdClass $col, string $prop, string $device): string
    {
        $value = '';

        if (!isset($col->$prop) || !$col->$prop instanceof \stdClass) {
            return $value;
        }

        foreach (self::DEVICES as $dev) {
            $v = $col->$prop->$dev ?? '';

            if ('' !== $v && null !== $v) {
                $value = (string) $v;
            }

            if ($dev === $device) {
                break;
            }
        }

        return $value;
    }

    private function ensureDevices(\stdClass $col, string $prop): void
    {
        if (!isset($col->$prop) || !$col->$prop instanceof \stdClass) {
            $col->$prop = new \stdClass();
        }

        foreach (self::DEVICES as $device) {
            if (!property_exists($col->$prop, $device)) {
                $col->$prop->$device = '';
            }
        }
    }

    /**
     * Frontend-HTML wie createFeHtmlCode() in grix.js.
     */
    private function renderFrontend(array $elements, string $id = ''): string
    {
        $html = '';

        foreach (array_values($elements) as $y => $element) {
            if (!$element instanceof \stdClass) {
                continue;
            }

            $classes = $this->classList($element);
            $custom = $this->marginClasses($element, null !== $classes ? ' '.implode(' ', $classes) : '');

            if ('row' === ($element->type ?? null)) {
                $html .= "<div class='row".$custom."' >";

                foreach (array_values(\is_array($element->elements ?? null) ? $element->elements : []) as $x => $col) {
                    if (!$col instanceof \stdClass) {
                        continue;
                    }

                    $newId = '' === $id ? $y.'-'.$x : $id.'-'.$y.'-'.$x;
                    $class = $this->marginClasses($col, 'col').' '.$this->colClasses($col);
                    $colClasses = $this->classList($col);

                    if (null !== $colClasses) {
                        $class .= ' '.implode(' ', $colClasses);
                    }

                    $html .= "<div class='".$class."' id='el-".$newId."' >";

                    if (\is_array($col->elements ?? null)) {
                        $html .= $this->renderFrontend($col->elements, $newId);
                    }

                    $html .= '</div>';
                }

                $html .= '</div>';
            }

            if ('ce' === ($element->type ?? null)) {
                $newId = '' === $id ? (string) $y : $id.'-'.$y;
                $html .= "<div class='".$this->marginClasses($element, 'ce')."' id='el-".$newId."' >";
                $html .= '{{insert_content::'.(int) ($element->id ?? 0).'}}';
                $html .= '</div>';
            }
        }

        return $html;
    }

    /**
     * @return list<string>|null null wie ein leerer Wert in JavaScript (keine Klassen)
     */
    private function classList(\stdClass $element): array|null
    {
        $classes = $element->classes ?? null;

        if (\is_array($classes)) {
            return array_map('strval', $classes);
        }

        if (\is_string($classes) && '' !== $classes) {
            return array_values(array_filter(explode(' ', $classes), static fn (string $c): bool => '' !== $c));
        }

        return null;
    }

    private function marginClasses(\stdClass $element, string $class): string
    {
        if (!isset($element->margin) || !$element->margin instanceof \stdClass) {
            return $class;
        }

        foreach (get_object_vars($element->margin) as $device => $value) {
            $value = self::marginValue($value);

            if ('' !== $value) {
                $class .= ' mb-'.$device.'-'.$value;
            }
        }

        return $class;
    }

    private function colClasses(\stdClass $col): string
    {
        $classes = [];

        foreach (['width' => 'col', 'offset' => 'offset', 'order' => 'order'] as $prop => $prefix) {
            if (!isset($col->$prop) || !$col->$prop instanceof \stdClass) {
                continue;
            }

            foreach (self::DEVICES as $device) {
                $value = $col->$prop->$device ?? '';

                if ('' === $value || null === $value) {
                    continue;
                }

                $classes[] = $prefix.('xs' === $device ? '' : '-'.$device).'-'.$value;
            }
        }

        return implode(' ', $classes);
    }

    /**
     * Wie grixMbValue() in grix.js: gültige Stufe, alte Zahl (rem) → nächstliegende Stufe.
     */
    private static function marginValue(mixed $value): string
    {
        if (null === $value || '' === $value) {
            return '';
        }

        $value = (string) $value;

        if (\array_key_exists($value, self::MARGIN_SCALE)) {
            return $value;
        }

        if (!preg_match('/^\d+$/', $value)) {
            return '';
        }

        $best = '0';
        $bestDiff = PHP_FLOAT_MAX;

        foreach (self::MARGIN_SCALE as $step => $rem) {
            $diff = abs($rem - (int) $value);

            if ($diff <= $bestDiff) {
                $bestDiff = $diff;
                $best = (string) $step;
            }
        }

        return $best;
    }
}
