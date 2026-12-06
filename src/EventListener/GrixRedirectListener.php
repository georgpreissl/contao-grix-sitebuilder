<?php

declare(strict_types=1);

namespace GeorgPreissl\ContaoGrixBundle\EventListener;

use Contao\CoreBundle\Routing\ScopeMatcher;
use Doctrine\DBAL\Connection;
use Symfony\Component\HttpKernel\Event\ResponseEvent;
use Symfony\Component\Routing\Generator\UrlGeneratorInterface;

/**
 * Nach „Speichern und schließen“ eines Inhaltselements, das aus Grix heraus
 * angelegt oder bearbeitet wurde, zurück in die Grix-Ansicht des Artikels leiten.
 *
 * Läuft auf kernel.response, also nachdem Contao vollständig gespeichert hat
 * (inkl. aller onsubmit_callbacks und Versionierung). Es wird nur die
 * Weiterleitung umgebogen, die Contao ohnehin schickt.
 */
class GrixRedirectListener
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
            || 'POST' !== $request->getMethod()
            || !$response->isRedirection()
            || 'tl_content' !== $request->query->get('table')
            || !\in_array($request->query->get('grix'), ['create', 'edit'], true)
        ) {
            return;
        }

        // Nur bei den Buttons, die die Bearbeitung verlassen. Contao sendet sie
        // ohne Wert (leerer String), daher has() statt eines Wahrheitstests.
        if (!$request->request->has('saveNclose') && !$request->request->has('saveNback')) {
            return;
        }

        // Artikel-ID aus dem gespeicherten Inhaltselement
        $ce = $this->connection->fetchAssociative(
            'SELECT pid, ptable FROM tl_content WHERE id = ?',
            [(int) $request->query->get('id')],
        );

        if (false === $ce || 'tl_article' !== $ce['ptable']) {
            return;
        }

        $response->headers->set(
            'Location',
            $this->router->generate('contao_backend', ['do' => 'grixbe', 'id' => (int) $ce['pid']]),
        );
    }
}
