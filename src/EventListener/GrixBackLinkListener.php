<?php

declare(strict_types=1);

namespace GeorgPreissl\ContaoGrixBundle\EventListener;

use Contao\CoreBundle\Routing\ScopeMatcher;
use Doctrine\DBAL\Connection;
use Symfony\Component\HttpKernel\Event\ResponseEvent;
use Symfony\Component\Routing\Generator\UrlGeneratorInterface;

/**
 * Zurück-Pfeil in der Bearbeitungsmaske eines Inhaltselements, das aus Grix heraus
 * geöffnet wurde (grix=edit bzw. grix=create): Er führt zurück in die Grix-Ansicht
 * des Artikels statt in Contaos Elementliste.
 *
 * Contao 5 ermittelt das Ziel des Zurück-Pfeils aus der Struktur (Elternelement),
 * eine Einstellung dafür gibt es in der Bearbeitungsmaske nicht. Deshalb wird im
 * fertigen HTML nur der Link mit der Klasse "header_back" angepasst.
 */
class GrixBackLinkListener
{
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

        if (
            !$event->isMainRequest()
            || !$this->scopeMatcher->isBackendRequest($request)
            || !$request->isMethod('GET')
            || 200 !== $response->getStatusCode()
            || 'tl_content' !== $request->query->get('table')
            || 'edit' !== $request->query->get('act')
            || !\in_array($request->query->get('grix'), ['create', 'edit'], true)
            || !str_contains((string) $response->headers->get('Content-Type'), 'text/html')
        ) {
            return;
        }

        $content = (string) $response->getContent();

        if (!str_contains($content, 'header_back')) {
            return;
        }

        // Artikel des Inhaltselements
        $ce = $this->connection->fetchAssociative(
            'SELECT pid, ptable FROM tl_content WHERE id = ?',
            [(int) $request->query->get('id')],
        );

        if (false === $ce || 'tl_article' !== $ce['ptable']) {
            return;
        }

        $url = $this->router->generate('contao_backend', ['do' => 'grixbe', 'id' => (int) $ce['pid']]);
        $href = htmlspecialchars($url, ENT_QUOTES, 'UTF-8');

        // href im <a>-Tag mit der Klasse "header_back" ersetzen
        $content = preg_replace_callback(
            '/<a\b[^>]*\bclass="[^"]*\bheader_back\b[^"]*"[^>]*>/',
            static fn (array $m): string => preg_replace('/\bhref="[^"]*"/', 'href="'.$href.'"', $m[0], 1),
            $content,
        );

        if (null !== $content) {
            $response->setContent($content);
        }
    }
}
