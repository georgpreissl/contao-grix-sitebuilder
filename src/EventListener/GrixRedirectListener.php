<?php

declare(strict_types=1);

namespace GeorgPreissl\ContaoGrixBundle\EventListener;

use Contao\CoreBundle\Routing\ScopeMatcher;
use Contao\StringUtil;
use Doctrine\DBAL\Connection;
use Symfony\Component\HttpKernel\Event\ResponseEvent;
use Symfony\Component\Routing\Generator\UrlGeneratorInterface;

/**
 * Inhaltselemente, die aus Grix heraus angelegt oder bearbeitet werden.
 *
 * Läuft auf kernel.response, also nachdem Contao vollständig gespeichert hat
 * (inkl. aller onsubmit_callbacks und Versionierung):
 *
 * - Neu angelegtes Element (grix=create): beim ersten erfolgreichen Speichern an
 *   der gewählten Stelle (phid) ins Raster des Artikels einfügen.
 * - Nach „Speichern und schließen“ bzw. „Speichern und zurück“ zurück in die
 *   Grix-Ansicht des Artikels leiten (nur die Weiterleitung wird umgebogen,
 *   die Contao ohnehin schickt).
 */
class GrixRedirectListener
{
    private const DEVICES = ['xs', 'sm', 'md', 'lg', 'xl', 'xxl'];

    public function __construct(
        private readonly ScopeMatcher $scopeMatcher,
        private readonly Connection $connection,
        private readonly UrlGeneratorInterface $router,
    ) {
    }

    public function __invoke(ResponseEvent $event): void
    {
        $request = $event->getRequest();
        $response = $event->getResponse();

        // Contao leitet nach erfolgreichem Speichern immer weiter; bei
        // Eingabefehlern kommt das Formular erneut (kein Redirect)
        if (
            !$event->isMainRequest()
            || !$this->scopeMatcher->isBackendRequest($request)
            || 'POST' !== $request->getMethod()
            || !$response->isRedirection()
            || 'tl_content' !== $request->query->get('table')
            || !\in_array($request->query->get('grix'), ['create', 'edit'], true)
        ) {
            return;
        }

        $ceId = (int) $request->query->get('id');

        $ce = $this->connection->fetchAssociative(
            'SELECT pid, ptable FROM tl_content WHERE id = ?',
            [$ceId],
        );

        if (false === $ce || 'tl_article' !== $ce['ptable']) {
            return;
        }

        if ('create' === $request->query->get('grix')) {
            $this->insertIntoGrid((int) $ce['pid'], $ceId, (string) $request->query->get('phid', ''));
        }

        // Nur bei den Buttons, die die Bearbeitung verlassen. Contao sendet sie
        // ohne Wert (leerer String), daher has() statt eines Wahrheitstests.
        if (!$request->request->has('saveNclose') && !$request->request->has('saveNback')) {
            return;
        }

        $response->headers->set(
            'Location',
            $this->router->generate('contao_backend', ['do' => 'grixbe', 'id' => (int) $ce['pid']]),
        );
    }

    /**
     * Fügt das Inhaltselement an der Stelle $phid ins Raster ein (Spalte: am Ende,
     * Inhaltselement: direkt dahinter). Steht es schon im Raster, passiert nichts –
     * so schadet auch mehrmaliges Speichern nicht.
     */
    private function insertIntoGrid(int $articleId, int $ceId, string $phid): void
    {
        $article = $this->connection->fetchAssociative(
            'SELECT grixJs, CEsUsed FROM tl_article WHERE id = ?',
            [$articleId],
        );

        if (false === $article || '' === (string) $article['grixJs']) {
            return;
        }

        $grid = json_decode((string) $article['grixJs'], true);

        if (!\is_array($grid) || $this->containsCe($grid, $ceId)) {
            return;
        }

        $newCe = [
            'margin' => array_fill_keys(self::DEVICES, ''),
            'type' => 'ce',
            'classes' => '',
            'id' => (string) $ceId,
        ];

        $inserted = false;

        if (preg_match('/^\d+(_\d+)*$/', $phid)) {
            $inserted = $this->insertAt($grid, array_map('intval', explode('_', $phid)), $newCe);
        }

        // Stelle nicht (mehr) vorhanden: in die erste Spalte, damit das Element sichtbar ist
        if (!$inserted) {
            $inserted = $this->appendToFirstCol($grid, $newCe);
        }

        if (!$inserted) {
            return;
        }

        $used = StringUtil::deserialize($article['CEsUsed'], true);

        if (!\in_array($ceId, array_map('intval', $used), true)) {
            $used[] = (string) $ceId;
        }

        $this->connection->update(
            'tl_article',
            [
                'grixJs' => json_encode($grid, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                'CEsUsed' => serialize($used),
            ],
            ['id' => $articleId],
        );
    }

    private function insertAt(array &$elements, array $path, array $newCe): bool
    {
        $ix = array_shift($path);

        if (!isset($elements[$ix]) || !\is_array($elements[$ix])) {
            return false;
        }

        if ([] !== $path) {
            if (!isset($elements[$ix]['elements']) || !\is_array($elements[$ix]['elements'])) {
                return false;
            }

            return $this->insertAt($elements[$ix]['elements'], $path, $newCe);
        }

        if ('ce' === ($elements[$ix]['type'] ?? null)) {
            array_splice($elements, $ix + 1, 0, [$newCe]);

            return true;
        }

        if ('col' !== ($elements[$ix]['type'] ?? null)) {
            return false;
        }

        if (!isset($elements[$ix]['elements']) || !\is_array($elements[$ix]['elements'])) {
            $elements[$ix]['elements'] = [];
        }

        $elements[$ix]['elements'][] = $newCe;

        return true;
    }

    private function appendToFirstCol(array &$elements, array $newCe): bool
    {
        foreach ($elements as &$el) {
            if (!\is_array($el)) {
                continue;
            }

            if ('col' === ($el['type'] ?? null)) {
                $el['elements'] = \is_array($el['elements'] ?? null) ? $el['elements'] : [];
                $el['elements'][] = $newCe;

                return true;
            }

            if (\is_array($el['elements'] ?? null) && $this->appendToFirstCol($el['elements'], $newCe)) {
                return true;
            }
        }

        return false;
    }

    private function containsCe(array $elements, int $ceId): bool
    {
        foreach ($elements as $el) {
            if (!\is_array($el)) {
                continue;
            }

            if ('ce' === ($el['type'] ?? null) && (int) ($el['id'] ?? 0) === $ceId) {
                return true;
            }

            if (\is_array($el['elements'] ?? null) && $this->containsCe($el['elements'], $ceId)) {
                return true;
            }
        }

        return false;
    }
}
