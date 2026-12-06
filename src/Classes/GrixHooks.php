<?php

/**
 * Grid Extension for Contao
 *
 * Copyright (c) 2017 Georg Preissl
 *
 * @package gp_grix
 * @link    https://www.georg-preissl.at
 * @license https://opensource.org/licenses/MIT MIT
 */

/**
 * Namespace
 */
namespace GeorgPreissl\ContaoGrixBundle\Classes;



use Contao\DataContainer;
use Contao\LayoutModel;
use Contao\PageModel;
use Contao\PageRegular;
use Contao\Backend;
use Contao\Input;
use Contao\ContentModel;
use Contao\Controller;
use Contao\System;
use Contao\StringUtil;
use Contao\Image;


class GrixHooks extends Backend {


	private function getRequestToken()
	{
		return System::getContainer()->get('contao.csrf.token_manager')->getDefaultTokenValue(); 

	}


	/**
	 * Change the output if grixJs is set and activated
	 */
	public function myCompileArticle($objTemplate, $arrData, $objModule)
	{
		// Grix-Vorschau aus dem Backend: ungespeicherter Stand aus der Session (sonst null)
		$strPreviewHtml = $this->getGrixPreviewHtml((int) $arrData['id']);

		if ($arrData['grixToggle'] == '1')
		{
			if ($strPreviewHtml !== null)
			{
				$objTemplate->elements = array($strPreviewHtml);
			}
			elseif ($arrData['grixJs'] !== '')
			{
				$strGrixHtmlFrontend = $arrData['grixHtmlFrontend'];
				$objTemplate->elements = array($strGrixHtmlFrontend);
			}
		}

		if ($strPreviewHtml !== null)
		{
			// Sprungziel für das Vorschau-iframe und Contao-Vorschauleiste darin ausblenden
			$arrElements = \is_array($objTemplate->elements) ? $objTemplate->elements : array();
			array_unshift($arrElements, '<span id="grix-preview-target"></span>');
			$objTemplate->elements = $arrElements;

			$GLOBALS['TL_CSS'][] = 'bundles/georgpreisslcontaogrix/css/grix_preview_frame.css|static';
		}
	}


	/**
	 * Liefert das Frontend-HTML aus der Grix-Vorschau (Backend), wenn
	 * - die Seite über Contaos Frontend-Vorschau mit grix_preview=<Artikel-ID> aufgerufen wird,
	 * - ein Backend-User angemeldet ist und
	 * - für diesen Artikel ein Stand in seiner Session liegt (höchstens 2 Stunden alt).
	 * Sonst null.
	 */
	private function getGrixPreviewHtml(int $intArticleId): ?string
	{
		$container = System::getContainer();
		$request = $container->get('request_stack')->getCurrentRequest();

		if (
			$request === null
			|| !$request->attributes->get('_preview', false)
			|| (int) $request->query->get('grix_preview') !== $intArticleId
			|| !$request->hasSession()
			|| !$container->get('contao.security.token_checker')->hasBackendUser()
		)
		{
			return null;
		}

		$arrPreviews = $request->getSession()->get('grix_preview', array());
		$arrPreview = \is_array($arrPreviews) ? ($arrPreviews[$intArticleId] ?? null) : null;

		if (!\is_array($arrPreview) || !isset($arrPreview['html']) || ($arrPreview['time'] ?? 0) < time() - 7200)
		{
			return null;
		}

		return (string) $arrPreview['html'];
	}


	/**
	 * Generate the grix icon in the article list view
	 */
	public function addGrixIcon()
	{
		$GLOBALS['TL_DCA']['tl_article']['list']['operations']['grix'] = array
		(
			'label'               => &$GLOBALS['TL_LANG']['tl_article']['grixListIcon'],
			'icon'                => 'bundles/georgpreisslcontaogrix/img/icon.svg',
			'button_callback'     => array('GeorgPreissl\ContaoGrixBundle\Classes\GrixHooks', 'createGrixIcon')
		);
	}


	/**
	 * Create the html for the icon
	 */
	public function createGrixIcon($row, $href, $label, $title, $icon, $attributes)
	{
		$strIcon = ($row['grixToggle'] == '') ? 'icon--disabled' : 'icon';
		return '<a class="grix_icon" href="contao?do=grixbe&amp;id='.$row['id'].'&amp;ref='.$this->getRequestToken().'" title="'.StringUtil::specialchars($title).'"'.$attributes.'>'
		.Image::getHtml('bundles/georgpreisslcontaogrix/img/'.$strIcon.'.svg', $label)
		.'</a> ';
	}


	/**
	 * Add a class to the body when editing an article with grix
	 */
	public function myParseBackendTemplate($strBuffer, $strTemplate)
	{
	    if ($strTemplate == 'be_main' && Input::get('do') == 'grixbe')
	    {
	        $strBuffer = str_replace('<body id="top" class="', '<body id="top" class="grix_active grix_xs grix_sm grix_md grix_lg ', $strBuffer);

	        // Turbo: Grix-Seite nicht cachen. Sonst würde beim Zurück-Navigieren eine
	        // veraltete Momentaufnahme (mit altem Grid-Stand) wiederhergestellt.
	        $strBuffer = str_replace('</head>', '<meta name="turbo-cache-control" content="no-cache">' . "\n</head>", $strBuffer);
	    }
	    return $strBuffer;          
	}




    public function grixPreAction($strAction)
    {
    }




    public function grixPostAction($strAction, $dc)
    {
        	// $dc->table  ... is 'tl_article'!
        	// $dc->id     ... is the id of the current edited article
 

 		// load the content elements in the grix lightbox

        if ($strAction == 'loadGrixCEs')
        {

        	$id = (int) Input::post('id');

			// nur Artikel, die der User lesen darf
			GrixPermission::checkArticle($id);

			$html = '';
			$objCte = ContentModel::findPublishedByPidAndTable($id, 'tl_article');

			if ($objCte !== null)
			{
				$html = "<ul>";
			 	while ($objCte->next())
				{
					$objRow = $objCte->current();
					$strBuffer = Controller::getContentElement($objRow, "main");

					$html .= "<li class='grix_lb_ce' data-ceid='".$objCte->id."' >";
					$html .= "<div class='grix_lb_ce_inner' id='grixce_".$objCte->id."' >";
					$html .= $strBuffer;
					$html .= "</div>";
					$html .= "</li>";
				}
				$html .= "</ul>";
			}

			echo json_encode(array 
			( 
			    'content'    => $html, 
			    'token'      => $this->getRequestToken() 
			));  
            exit; 
        }  
    }




	// Include the frontend css files if the user has specified so in the layout settings

	public function generatePageHook(PageModel $page, LayoutModel $layout, PageRegular $pageRegular)
	{
		if ($layout->grix_load_css) {
			$GLOBALS['TL_CSS'][] = 'bundles/georgpreisslcontaogrix/css/bootstrap-5/bootstrap-grid.min.css||static';
			$GLOBALS['TL_CSS'][] = 'bundles/georgpreisslcontaogrix/css/margin-bottom.css||static';
		}
	}


}