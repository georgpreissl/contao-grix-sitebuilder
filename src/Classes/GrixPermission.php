<?php

declare(strict_types=1);

namespace GeorgPreissl\ContaoGrixBundle\Classes;

use Contao\CoreBundle\Exception\AccessDeniedException;
use Contao\CoreBundle\Security\ContaoCorePermissions;
use Contao\CoreBundle\Security\DataContainer\ReadAction;
use Contao\CoreBundle\Security\DataContainer\UpdateAction;
use Contao\System;

/**
 * Prüft, ob der aktuelle Backend-User einen Artikel in Grix lesen bzw. bearbeiten darf.
 * Verwendet Contaos eigene Rechte (Artikel-Modul, Seitenmounts, „Artikel bearbeiten“).
 */
class GrixPermission
{
    /**
     * Gibt den Artikel-Datensatz zurück oder wirft eine AccessDeniedException.
     */
    public static function checkArticle(int $articleId, bool $write = false): array
    {
        $container = System::getContainer();
        $security = $container->get('security.helper');

        if (!$security->isGranted('ROLE_USER') || !$security->isGranted(ContaoCorePermissions::USER_CAN_ACCESS_MODULE, 'article')) {
            throw new AccessDeniedException('No access to the article module.');
        }

        $article = $container->get('database_connection')->fetchAssociative('SELECT * FROM tl_article WHERE id = ?', [$articleId]);

        if (false === $article) {
            throw new AccessDeniedException('Article ID '.$articleId.' does not exist.');
        }

        $action = $write ? new UpdateAction('tl_article', $article) : new ReadAction('tl_article', $article);

        if (!$security->isGranted(ContaoCorePermissions::DC_PREFIX.'tl_article', $action)) {
            throw new AccessDeniedException('Not allowed to '.($write ? 'edit' : 'read').' article ID '.$articleId.'.');
        }

        return $article;
    }
}
