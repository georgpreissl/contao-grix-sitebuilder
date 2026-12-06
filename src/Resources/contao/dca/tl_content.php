<?php 



use Contao\Input;
use Contao\Database;
use Contao\DC_Table;



// When the CE editor is loaded
$GLOBALS['TL_DCA']['tl_content']['config']['onload_callback'][] = array('gp_grix','addGrixJs');


// Die Rückkehr nach Grix nach „Speichern und schließen“ übernimmt
// GeorgPreissl\ContaoGrixBundle\EventListener\GrixRedirectListener.



/**
 * Class gp_grix
 * Provide miscellaneous methods that are used by the data configuration array.
 */
class gp_grix extends tl_content
{

	/**
	 * Add the grix js when a new CE is created via grix
	 */
    public function addGrixJs(DC_Table $dc)
    {


    	if(Input::get('grix')=='create')
    	{

    		// do not remove!!!
			if (!isset($GLOBALS['TL_JAVASCRIPT']))
			{
				$GLOBALS['TL_JAVASCRIPT'] = array();
			}

		    // add the jquery-library at the beginning of TL_JAVASCRIPT
			array_unshift($GLOBALS['TL_JAVASCRIPT'], 'assets/jquery/js/jquery.min.js');

		    // add "jQuery.noConflict()" after the jquery-library
			$GLOBALS['TL_JAVASCRIPT'][] = 'bundles/georgpreisslcontaogrix/js/jquery.noconflict.js';

			// add the js for ce creating
    		$GLOBALS['TL_JAVASCRIPT'][] = 'bundles/georgpreisslcontaogrix/js/grixElement.js';
    		$GLOBALS['TL_JAVASCRIPT'][] = 'bundles/georgpreisslcontaogrix/js/grixCE.js';
			
    	};

    }

}






 ?>