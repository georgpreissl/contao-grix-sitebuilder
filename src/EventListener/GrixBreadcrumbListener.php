<?php

declare(strict_types=1);

namespace GeorgPreissl\ContaoGrixBundle\EventListener;

use Contao\BackendUser;
use Contao\CoreBundle\DataContainer\DcaUrlAnalyzer;
use Contao\CoreBundle\Event\MenuEvent;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\Routing\Generator\UrlGeneratorInterface;
use Symfony\Contracts\Translation\TranslatorInterface;

/**
 * Breadcrumb-Pfad im Grix-Editor (do=grixbe), wie bei der normalen Bearbeitung
 * eines Artikels: „Artikel › … › <Artikel> › Grix“.
 *
 * Läuft nach Contaos BackendBreadcrumbListener und ersetzt dessen Einträge (für
 * do=grixbe nur „Grix“) durch den Pfad zur Elementliste des Artikels. Ausgegeben
 * wird der Breadcrumb über GrixHooks::myParseBackendTemplate().
 */
class GrixBreadcrumbListener
{
    public function __construct(
        private readonly Security $security,
        private readonly DcaUrlAnalyzer $dcaUrlAnalyzer,
        private readonly RequestStack $requestStack,
        private readonly UrlGeneratorInterface $router,
        private readonly TranslatorInterface $translator,
    ) {
    }

    public function __invoke(MenuEvent $event): void
    {
        $tree = $event->getTree();

        if ('breadcrumbMenu' !== $tree->getName() || !$this->security->getUser() instanceof BackendUser) {
            return;
        }

        $request = $this->requestStack->getCurrentRequest();

        if (null === $request || 'grixbe' !== $request->query->get('do') || !($articleId = (int) $request->query->get('id'))) {
            return;
        }

        $factory = $event->getFactory();

        // Pfad zur Elementliste des Artikels (wie in der normalen Artikel-Bearbeitung)
        $articleUrl = $this->router->generate('contao_backend', ['do' => 'article', 'table' => 'tl_content', 'id' => $articleId]);
        $trail = $this->dcaUrlAnalyzer->getTrail($articleUrl, withTreeTrail: true);

        if ([] === $trail) {
            return;
        }

        $tree->setChildren([]);

        foreach ($trail as $level => ['label' => $label, 'url' => $url, 'treeTrail' => $treeTrail, 'treeSiblings' => $treeSiblings]) {
            if (\count($treeTrail ?? []) > 0) {
                $ancestorTrail = $factory->createItem('ancestor_trail');
                $index = 0;

                foreach ($treeTrail as $i => ['label' => $trailLabel, 'url' => $trailUrl]) {
                    $ancestorTrail->addChild('ancestor_trail_'.$i, [
                        'label' => $trailLabel,
                        'uri' => $trailUrl,
                        'extras' => ['index' => $index++],
                    ]);
                }

                $tree->addChild($ancestorTrail);
            }

            $hasSiblings = \is_array($treeSiblings) && \count($treeSiblings) > 1;

            $current = $factory
                ->createItem('current_'.$level)
                ->setLabel($label)
                ->setUri($url)
                ->setExtra('has_siblings', $hasSiblings)
            ;

            if ($hasSiblings) {
                foreach ($treeSiblings as $i => ['url' => $siblingUrl, 'label' => $siblingLabel, 'active' => $siblingActive]) {
                    $item = $current->addChild('sibling_'.$i, ['label' => $siblingLabel, 'uri' => $siblingUrl]);

                    if ($siblingActive) {
                        $item->setCurrent(true);
                    }
                }
            }

            $tree->addChild($current);
        }

        // zuletzt die aktuelle Seite: der Grix-Editor
        $tree->addChild(
            $factory
                ->createItem('current_grix')
                ->setLabel($this->translator->trans('MOD.grixbe.0', [], 'contao_modules'))
                ->setUri($request->getRequestUri())
        );
    }
}
