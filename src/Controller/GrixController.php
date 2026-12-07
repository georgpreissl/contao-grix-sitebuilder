<?php

declare(strict_types=1);

namespace GeorgPreissl\ContaoGrixBundle\Controller;

use Contao\CoreBundle\Csrf\ContaoCsrfTokenManager;
use Contao\CoreBundle\Framework\ContaoFramework;
use Contao\CoreBundle\Routing\ContentUrlGenerator;
use Contao\CoreBundle\Security\ContaoCorePermissions;
use Contao\CoreBundle\Security\DataContainer\ReadAction;
use Contao\CoreBundle\Security\DataContainer\UpdateAction;
use Contao\ContentModel;
use Contao\Controller;
use Contao\PageModel;
use Contao\StringUtil;
use Contao\System;
use Doctrine\DBAL\Connection;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Generator\UrlGeneratorInterface;
use Symfony\Component\Security\Csrf\CsrfToken;

/**
 * Ajax-Endpunkte für Grix (Laden/Speichern des Grid-JSON eines Artikels).
 *
 * Jede Anfrage muss
 *  - von einem angemeldeten Backend-User kommen,
 *  - ein gültiges REQUEST_TOKEN mitsenden,
 *  - einen Artikel betreffen, den der User laut Contao-Rechten lesen bzw. bearbeiten darf.
 */
class GrixController
{
    public function __construct(
        private readonly Security $security,
        private readonly ContaoCsrfTokenManager $csrfTokenManager,
        private readonly Connection $connection,
        private readonly string $csrfTokenName,
        private readonly ContaoFramework $framework,
        private readonly ContentUrlGenerator $contentUrlGenerator,
        private readonly UrlGeneratorInterface $router,
    ) {
    }

    /**
     * Legt den aktuellen (auch ungespeicherten) Raster-Stand eines Artikels für die
     * Frontend-Vorschau in der Session ab und liefert die Vorschau-URL für das iframe.
     *
     * Die Seite wird über Contaos Vorschau (contao_backend_preview) geladen. Der Parameter
     * grix_preview=<Artikel-ID> sorgt dafür, dass GrixHooks::myCompileArticle() für diesen
     * Artikel den Stand aus der Session ausgibt.
     */
    public function preview(Request $request): JsonResponse
    {
        $article = $this->getArticle($request, true);
        $html = (string) $request->request->get('grixHtmlFrontend');

        if (\strlen($html) > 2 * 1024 * 1024) {
            throw new BadRequestHttpException('Grix preview data too large.');
        }

        $articleId = (int) $article['id'];

        $session = $request->getSession();
        $previews = $session->get('grix_preview', []);
        $previews = \is_array($previews) ? $previews : [];
        $previews[$articleId] = ['html' => $html, 'time' => time()];
        $session->set('grix_preview', $previews);

        $this->framework->initialize();
        $page = $this->framework->getAdapter(PageModel::class)->findWithDetails((int) $article['pid']);

        if (null === $page) {
            throw new NotFoundHttpException('Page not found.');
        }

        try {
            $pageUrl = $this->contentUrlGenerator->generate($page, [], UrlGeneratorInterface::ABSOLUTE_URL);
        } catch (\Throwable) {
            return new JsonResponse(['status' => 'ERROR', 'message' => 'no_url']);
        }

        $pageHost = (string) parse_url($pageUrl, PHP_URL_HOST);

        // Gleicher Host: Seite mit grix_preview-Parameter laden (zeigt den ungespeicherten Stand).
        // Anderer Host (z. B. eigene Domain des Startpunkts): dort gibt es diese Session nicht,
        // daher normale Vorschau der Seite mit dem gespeicherten Stand.
        if ('' === $pageHost || $pageHost === $request->getHost()) {
            $path = (string) parse_url($pageUrl, PHP_URL_PATH);
            $basePath = $request->getBasePath();

            if ('' !== $basePath && str_starts_with($path, $basePath.'/')) {
                $path = substr($path, \strlen($basePath));
            }

            $query = (string) parse_url($pageUrl, PHP_URL_QUERY);
            $query = ('' !== $query ? $query.'&' : '').'grix_preview='.$articleId;

            return new JsonResponse([
                'status' => 'OK',
                'unsaved' => true,
                'url' => $this->router->generate('contao_backend_preview', ['url' => ltrim($path, '/').'?'.$query]),
            ]);
        }

        return new JsonResponse([
            'status' => 'OK',
            'unsaved' => false,
            'url' => $this->router->generate('contao_backend_preview', ['page' => (int) $page->id]),
        ]);
    }

    /**
     * Liefert alle Grix-Templates (Titel, Beschreibung, Spaltenraster) für den
     * Einfügen-Dialog im Grix-Editor.
     */
    public function templateList(Request $request): JsonResponse
    {
        $this->assertEditor($request);

        $templates = $this->connection->fetchAllAssociative(
            'SELECT id, title, description, grixJs FROM tl_grix_template ORDER BY title',
        );

        return new JsonResponse([
            'status' => 'OK',
            'data' => array_map(static fn (array $t): array => [
                'id' => (int) $t['id'],
                // in der Datenbank wie bei Contao üblich mit kodierten Sonderzeichen gespeichert
                'title' => StringUtil::decodeEntities((string) $t['title']),
                'description' => StringUtil::decodeEntities((string) $t['description']),
                'grixJs' => (string) $t['grixJs'],
            ], $templates),
        ]);
    }

    /**
     * Speichert das aktuelle Spaltenraster als neues Grix-Template.
     * Etappe 1: Inhaltselemente werden dabei entfernt, gespeichert wird nur das Gerüst.
     */
    public function templateSave(Request $request): JsonResponse
    {
        $this->assertEditor($request);

        $title = trim((string) $request->request->get('title'));

        if ('' === $title || mb_strlen($title) > 255) {
            throw new BadRequestHttpException('Invalid template title.');
        }

        $rows = json_decode($this->getValidGrixJs($request, 'grixjs'), true);

        $this->connection->insert('tl_grix_template', [
            'tstamp' => time(),
            // Sonderzeichen kodieren wie Contao bei Formulareingaben (z. B. & → &amp;)
            'title' => StringUtil::specialchars($title),
            'description' => StringUtil::specialchars(trim((string) $request->request->get('description'))),
            'grixJs' => json_encode($this->stripContentElements($rows), JSON_THROW_ON_ERROR),
        ]);

        return new JsonResponse(['status' => 'OK', 'id' => (int) $this->connection->lastInsertId()]);
    }

    /**
     * Angemeldeter Backend-User mit gültigem REQUEST_TOKEN und Zugriff auf das
     * Artikel-Modul (wer Grix verwenden darf, darf auch Templates verwenden).
     */
    private function assertEditor(Request $request): void
    {
        if (!$this->security->isGranted('ROLE_USER')) {
            throw new AccessDeniedHttpException('Not logged in.');
        }

        $token = new CsrfToken($this->csrfTokenName, (string) $request->request->get('REQUEST_TOKEN'));

        if (!$this->csrfTokenManager->isTokenValid($token)) {
            throw new BadRequestHttpException('Invalid request token.');
        }

        if (!$this->security->isGranted(ContaoCorePermissions::USER_CAN_ACCESS_MODULE, 'article')) {
            throw new AccessDeniedHttpException('No access to the article module.');
        }
    }

    /**
     * Entfernt alle Inhaltselemente aus einem Raster (rekursiv), Reihen und Spalten bleiben.
     */
    private function stripContentElements(array $elements): array
    {
        $result = [];

        foreach ($elements as $element) {
            if (!\is_array($element) || 'ce' === ($element['type'] ?? null)) {
                continue;
            }

            if (\is_array($element['elements'] ?? null)) {
                $element['elements'] = $this->stripContentElements($element['elements']);
            }

            $result[] = $element;
        }

        return $result;
    }

    /**
     * Speichert das Grix-JSON eines Artikels.
     */
    public function save(Request $request): JsonResponse
    {
        $article = $this->getArticle($request, true);
        $grixJs = $this->getValidGrixJs($request, 'grixjs');

        $affectedRows = $this->connection->update('tl_article', ['grixJs' => $grixJs], ['id' => $article['id']]);

        return new JsonResponse(['data' => $affectedRows, 'status' => 'OK']);
    }

    /**
     * Sichtbarkeit von Inhaltselementen eines Artikels (invisible, start, stop),
     * z. B. nach dem Ein-/Ausblenden im Grix-Editor.
     */
    public function ceStatus(Request $request): JsonResponse
    {
        $article = $this->getArticle($request, false);
        $ids = array_values(array_filter(array_map('intval', (array) $request->request->all('ids'))));

        if ([] === $ids) {
            return new JsonResponse(['data' => [], 'status' => 'OK']);
        }

        // auch Inhaltselemente anderer Artikel (importiert), sofern der User diese lesen darf
        $rows = $this->connection->fetchAllAssociative(
            "SELECT id, pid, invisible, start, stop FROM tl_content WHERE ptable = 'tl_article' AND id IN (?)",
            [$ids],
            [\Doctrine\DBAL\ArrayParameterType::INTEGER],
        );

        $data = [];
        $readable = [(int) $article['id'] => true];

        foreach ($rows as $row) {
            $pid = (int) $row['pid'];

            if (!isset($readable[$pid])) {
                $readable[$pid] = $this->canRead($pid);
            }

            if (!$readable[$pid]) {
                continue;
            }

            $data[(int) $row['id']] = [
                'pid' => $pid,
                'invisible' => (bool) $row['invisible'],
                'start' => (int) $row['start'],
                'stop' => (int) $row['stop'],
            ];
        }

        return new JsonResponse(['data' => $data, 'status' => 'OK']);
    }

    /**
     * Inhaltselemente eines (anderen) Artikels für den Dialog „Inhaltselemente
     * importieren“: ID, Typ, Bezeichnung, Backend-Vorschau und Sichtbarkeit.
     */
    public function articleCes(Request $request): JsonResponse
    {
        $this->getArticle($request, false);
        $sourceId = (int) $request->request->get('sourceId');

        if (!$this->canRead($sourceId)) {
            throw new AccessDeniedHttpException('Not allowed to read article ID '.$sourceId.'.');
        }

        $this->framework->initialize();
        System::loadLanguageFile('default');

        $data = [];
        $models = ContentModel::findBy(['pid=?', 'ptable=?'], [$sourceId, 'tl_article'], ['order' => 'sorting']);

        if (null !== $models) {
            foreach ($models as $model) {
                // lesbarer Name des Elementtyps, sonst der technische Typ
                $label = $GLOBALS['TL_LANG']['CTE'][$model->type] ?? null;
                $label = \is_array($label) ? ($label[0] ?? null) : $label;

                $data[] = [
                    'id' => (int) $model->id,
                    'pid' => (int) $model->pid,
                    'type' => (string) $model->type,
                    'label' => \is_string($label) && '' !== $label ? $label : (string) $model->type,
                    'html' => Controller::getContentElement($model, 'main'),
                    'invisible' => (bool) $model->invisible,
                    'start' => (int) $model->start,
                    'stop' => (int) $model->stop,
                ];
            }
        }

        return new JsonResponse(['data' => $data, 'status' => 'OK']);
    }

    /**
     * Artikel für die Suche im Dialog „Inhaltselemente importieren“: alle Artikel mit
     * Inhaltselementen, die der User lesen darf (dazu immer der aktuelle Artikel),
     * in der Reihenfolge des Seitenbaums, jeweils mit dem Pfad der Seite.
     */
    public function articles(Request $request): JsonResponse
    {
        $current = $this->getArticle($request, false);

        // Seitenbaum: Reihenfolge und Pfad (Startpunkt › … › Seite)
        $pages = $this->connection->fetchAllAssociative('SELECT id, pid, title FROM tl_page ORDER BY pid, sorting');
        $children = [];
        $titles = [];

        foreach ($pages as $page) {
            $children[(int) $page['pid']][] = (int) $page['id'];
            $titles[(int) $page['id']] = (string) $page['title'];
        }

        $order = [];
        $paths = [];
        $walk = static function (int $pid, array $path) use (&$walk, &$order, &$paths, $children, $titles): void {
            foreach ($children[$pid] ?? [] as $id) {
                $order[$id] = \count($order);
                $paths[$id] = [...$path, $titles[$id]];
                $walk($id, $paths[$id]);
            }
        };
        $walk(0, []);

        $rows = $this->connection->fetchAllAssociative(
            "SELECT a.*, (SELECT COUNT(*) FROM tl_content c WHERE c.pid = a.id AND c.ptable = 'tl_article') AS grix_ces FROM tl_article a",
        );

        $data = [];

        foreach ($rows as $row) {
            $id = (int) $row['id'];
            $isCurrent = $id === (int) $current['id'];

            $ces = (int) $row['grix_ces'];
            unset($row['grix_ces']);

            if (!$isCurrent && $ces < 1) {
                continue;
            }

            if (!$isCurrent && !$this->security->isGranted(ContaoCorePermissions::DC_PREFIX.'tl_article', new ReadAction('tl_article', $row))) {
                continue;
            }

            $pid = (int) $row['pid'];

            $data[] = [
                'id' => $id,
                'title' => (string) $row['title'],
                'path' => implode(' › ', $paths[$pid] ?? []),
                'ces' => $ces,
                'current' => $isCurrent,
                '_sort' => [$order[$pid] ?? PHP_INT_MAX, (int) $row['sorting']],
            ];
        }

        usort($data, static fn (array $a, array $b): int => $a['_sort'] <=> $b['_sort']);

        foreach ($data as &$article) {
            unset($article['_sort']);
        }

        return new JsonResponse(['data' => $data, 'status' => 'OK']);
    }

    /**
     * Darf der User den Artikel lesen?
     */
    private function canRead(int $articleId): bool
    {
        $article = $this->connection->fetchAssociative('SELECT * FROM tl_article WHERE id = ?', [$articleId]);

        return false !== $article && $this->security->isGranted(
            ContaoCorePermissions::DC_PREFIX.'tl_article',
            new ReadAction('tl_article', $article),
        );
    }

    /**
     * Liefert das Grix-JSON eines Artikels.
     */
    public function load(Request $request): JsonResponse
    {
        $article = $this->getArticle($request, false);

        return new JsonResponse(['data' => $article['grixJs'], 'status' => 'OK']);
    }

    /**
     * Speichert das Grix-JSON und trägt ein Inhaltselement als „verwendet“ ein.
     */
    public function insert(Request $request): JsonResponse
    {
        $article = $this->getArticle($request, true);
        $grixJs = $this->getValidGrixJs($request, 'grixJs');
        $ceId = (int) $request->request->get('ceId');

        // Das Inhaltselement muss zu diesem Artikel gehören
        $ce = $this->connection->fetchAssociative('SELECT pid, ptable FROM tl_content WHERE id = ?', [$ceId]);

        if (false === $ce || (int) $ce['pid'] !== (int) $article['id'] || 'tl_article' !== $ce['ptable']) {
            throw new BadRequestHttpException('Invalid content element.');
        }

        $arrUsedCEs = StringUtil::deserialize($article['CEsUsed'], true);

        if (!\in_array($ceId, array_map('intval', $arrUsedCEs), true)) {
            $arrUsedCEs[] = (string) $ceId;
        }

        $this->connection->update(
            'tl_article',
            ['grixJs' => $grixJs, 'CEsUsed' => serialize($arrUsedCEs)],
            ['id' => $article['id']],
        );

        return new JsonResponse(['data' => $arrUsedCEs, 'status' => 'OK']);
    }

    /**
     * Prüft Login, CSRF-Token und Rechte und gibt den Artikel-Datensatz zurück.
     */
    private function getArticle(Request $request, bool $write): array
    {
        if (!$this->security->isGranted('ROLE_USER')) {
            throw new AccessDeniedHttpException('Not logged in.');
        }

        $token = new CsrfToken($this->csrfTokenName, (string) $request->request->get('REQUEST_TOKEN'));

        if (!$this->csrfTokenManager->isTokenValid($token)) {
            throw new BadRequestHttpException('Invalid request token.');
        }

        if (!$this->security->isGranted(ContaoCorePermissions::USER_CAN_ACCESS_MODULE, 'article')) {
            throw new AccessDeniedHttpException('No access to the article module.');
        }

        $article = $this->connection->fetchAssociative(
            'SELECT * FROM tl_article WHERE id = ?',
            [(int) $request->request->get('articleId')],
        );

        if (false === $article) {
            throw new NotFoundHttpException('Article not found.');
        }

        $action = $write ? new UpdateAction('tl_article', $article) : new ReadAction('tl_article', $article);

        if (!$this->security->isGranted(ContaoCorePermissions::DC_PREFIX.'tl_article', $action)) {
            throw new AccessDeniedHttpException('Not allowed to access article ID '.$article['id'].'.');
        }

        return $article;
    }

    /**
     * Nimmt nur gültiges JSON (ein Array von Zeilen) als Grix-Daten an.
     */
    private function getValidGrixJs(Request $request, string $key): string
    {
        $grixJs = (string) $request->request->get($key);

        try {
            $data = json_decode($grixJs, true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new BadRequestHttpException('Invalid Grix data.');
        }

        if (!\is_array($data)) {
            throw new BadRequestHttpException('Invalid Grix data.');
        }

        return $grixJs;
    }
}
