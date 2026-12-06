<?php

declare(strict_types=1);

namespace GeorgPreissl\ContaoGrixBundle\Migration;

use Contao\CoreBundle\Migration\AbstractMigration;
use Contao\CoreBundle\Migration\MigrationResult;
use Doctrine\DBAL\Connection;

/**
 * Stellt den Abstand unterhalb (margin-bottom) von der alten Skala (Zahl 1–20 = rem)
 * auf die neue Skala um: 0, xs, s, m, l, xl, xxl, 3xl, 4xl.
 *
 * - grixJs (Artikel und Grix-Templates): Werte im Feld "margin"
 * - grixHtmlFrontend: Klassen mb-{gerät}-{zahl}; die überflüssigen Klassen
 *   col-{gerät}-margin-{zahl} werden entfernt
 */
class MarginScaleMigration extends AbstractMigration
{
    /**
     * Stufe => Wert in rem (wie in margin-bottom.css und grix.js)
     */
    private const SCALE = ['0' => 0, 'xs' => 0.5, 's' => 1, 'm' => 1.5, 'l' => 2, 'xl' => 3, 'xxl' => 4, '3xl' => 6, '4xl' => 8];

    private const TARGETS = [
        'tl_article' => ['grixJs', 'grixHtmlFrontend'],
        'tl_grix_template' => ['grixJs'],
    ];

    public function __construct(private readonly Connection $connection)
    {
    }

    public function getName(): string
    {
        return 'Grix: neue Abstufung des Abstands unterhalb';
    }

    public function shouldRun(): bool
    {
        foreach ($this->getRows() as [, $row]) {
            if ([] !== $this->convertRow($row)) {
                return true;
            }
        }

        return false;
    }

    public function run(): MigrationResult
    {
        $count = 0;

        foreach ($this->getRows() as [$table, $row]) {
            $changes = $this->convertRow($row);

            if ([] !== $changes) {
                $this->connection->update($table, $changes, ['id' => $row['id']]);
                ++$count;
            }
        }

        return $this->createResult(true, \sprintf('Grix: Abstand in %d Datensätzen auf die neue Abstufung umgestellt.', $count));
    }

    /**
     * @return iterable<array{string, array<string, mixed>}>
     */
    private function getRows(): iterable
    {
        $schemaManager = $this->connection->createSchemaManager();

        foreach (self::TARGETS as $table => $columns) {
            if (!$schemaManager->tablesExist([$table])) {
                continue;
            }

            $existing = $schemaManager->listTableColumns($table);
            $columns = array_values(array_filter($columns, static fn (string $c): bool => isset($existing[strtolower($c)])));

            if ([] === $columns) {
                continue;
            }

            $select = implode(', ', array_map(fn (string $c): string => $this->connection->quoteIdentifier($c), $columns));

            foreach ($this->connection->fetchAllAssociative("SELECT id, $select FROM $table") as $row) {
                yield [$table, $row];
            }
        }
    }

    /**
     * @return array<string, string> geänderte Spalten
     */
    private function convertRow(array $row): array
    {
        $changes = [];

        if (isset($row['grixJs']) && \is_string($row['grixJs']) && '' !== $row['grixJs']) {
            $json = $this->convertJson($row['grixJs']);

            if (null !== $json && $json !== $row['grixJs']) {
                $changes['grixJs'] = $json;
            }
        }

        if (isset($row['grixHtmlFrontend']) && \is_string($row['grixHtmlFrontend']) && '' !== $row['grixHtmlFrontend']) {
            $html = $this->convertHtml($row['grixHtmlFrontend']);

            if ($html !== $row['grixHtmlFrontend']) {
                $changes['grixHtmlFrontend'] = $html;
            }
        }

        return $changes;
    }

    /**
     * Ohne assoziative Arrays dekodieren, damit leere Objekte {} erhalten bleiben.
     */
    private function convertJson(string $json): string|null
    {
        $data = json_decode($json);

        if (!\is_array($data)) {
            return null;
        }

        $changed = false;
        $data = $this->convertElements($data, $changed);

        if (!$changed) {
            return null;
        }

        return json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: null;
    }

    private function convertElements(array $elements, bool &$changed): array
    {
        foreach ($elements as $element) {
            if (!$element instanceof \stdClass) {
                continue;
            }

            if (isset($element->margin) && $element->margin instanceof \stdClass) {
                foreach (get_object_vars($element->margin) as $device => $value) {
                    $new = self::convertValue($value);

                    if (null !== $new && $new !== $value) {
                        $element->margin->$device = $new;
                        $changed = true;
                    }
                }
            }

            if (isset($element->elements) && \is_array($element->elements)) {
                $element->elements = $this->convertElements($element->elements, $changed);
            }
        }

        return $elements;
    }

    private function convertHtml(string $html): string
    {
        $html = preg_replace_callback(
            '/(?<![\w-])mb-(xs|sm|md|lg)-(\d+)(?![\w-])/',
            static fn (array $m): string => 'mb-'.$m[1].'-'.self::convertValue($m[2]),
            $html,
        );

        return preg_replace('/\s*(?<![\w-])col-(?:xs|sm|md|lg)-margin-\d+(?![\w-])/', '', $html);
    }

    /**
     * Alte Zahl (rem) => nächstliegende Stufe, bei Gleichstand die größere.
     * Liefert null für Werte, die nicht umgestellt werden müssen.
     */
    private static function convertValue(mixed $value): string|null
    {
        if (\is_int($value)) {
            $value = (string) $value;
        }

        if (!\is_string($value) || !preg_match('/^\d+$/', $value)) {
            return null;
        }

        $number = (int) $value;
        $best = '0';
        $bestDiff = PHP_FLOAT_MAX;

        foreach (self::SCALE as $step => $rem) {
            $diff = abs($rem - $number);

            if ($diff <= $bestDiff) {
                $bestDiff = $diff;
                $best = (string) $step;
            }
        }

        return $best;
    }
}
