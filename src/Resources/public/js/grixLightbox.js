(function($){
	// Turbo-kompatibel: GrixLightbox sofort definieren (nicht erst bei document.ready),
	// damit der Konstruktor existiert, sobald das Init-Skript läuft.
		

		window.GrixLightbox = function(){
			
			var self = this;
		

			// Bind the event handler to the elements

			// aria-checked der Optionen an die Auswahl (Klasse 'selected') anpassen
			self.syncAria = function(){
				$('.grix-lb__unitsconf, .grix_lb_class, .grix__lb-ce').each(function(){
					this.setAttribute('aria-checked', $(this).hasClass('selected') ? 'true' : 'false');
				});

				// Zähler (CSS-Klassen, Inhaltselemente): data-items nennt die Auswahl-Elemente
				$('.grix_lb_count').each(function(){
					var $count = $(this);
					var n = $($count.data('items') + '.selected').length;
					$count.text(n ? $count.data(n == 1 ? 'one' : 'many').replace('%d', n) : '');
				});
			}

			self.bindEvents = function(){

				// Leertaste wählt eine Option aus (Enter klickt den Link ohnehin)
				$('.grix-lb__unitsconf').on('keydown', function(e) {
					if (e.key === ' ' || e.key === 'Spacebar') {
						e.preventDefault();
						$(this).trigger('click');
					}
				});

				// choose the units config for a row by click
				$('.grix-lb__unitsconf').click(function(e) {
					$(this).addClass('selected').siblings().removeClass('selected');
					self.syncAria();

					// empty then custom input field when a predefined option is selected
					if(!$(this).hasClass('grix_lb_unitsconf_custom')) {
						$(this).siblings('.grix_lb_unitsconf_custom').find('input').val('');
					}
					e.preventDefault();
				});

				// choose the units config for a row by text input
				$('.grix_lb_unitsconf_custom input').change(function(e) {
					//console.log('change');
					var val = $(this).val();
					if ($(this).val() != '') {
						$(this).parent().addClass('selected').siblings().removeClass('selected');
						self.syncAria();
						$(this).parent().data('config',val);
					};
					e.preventDefault();
				});

				// dont select a configuration if the text input is left empty
				$('.grix_lb_unitsconf_custom input').blur(function(e) {
					var val = $(this).val();
					if (val == '') {
						$(this).parent().removeClass('selected');
						self.syncAria();
					};
					e.preventDefault();
				});



				// import CE's from other articles via dropdown menu
				$(".grix_lb_articles select").change(function(){
				    var nrArtId = $(this).val();
				    //console.log('nrArtId: ',nrArtId);
				    // php action is defined in GrixHooks.php
					$.ajax({
						type: 'POST',
						data: {
							'action':'loadGrixCEs',
							'id':nrArtId,
							'REQUEST_TOKEN':Contao.request_token
						},
					    dataType: 'json',
						cache: false		     	
			        }).done(function(obj) {
			        	// Insert the loaded CE's
						$('.grix_lb_ces').html(obj.content);
						//console.log(obj);
					});	
			        return false;
				});

				// select an CE to import it
				$('.grix_lb').on("click", '.grix__lb-ce', function(event) { 
					$(this).toggleClass('selected');
					self.syncAria();
				});

				// Leertaste/Enter wählt ein Inhaltselement aus bzw. ab
				$('.grix_lb').on('keydown', '.grix__lb-ce', function(e) {
					if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter') {
						e.preventDefault();
						$(this).trigger('click');
					}
				});
				
				$('.grix_lb_overlay').click(function(e){
					self.close();
					e.preventDefault();
				});

				$('.grix_lb_cancel').click(function(e){
					self.close();
					e.preventDefault();
				});

				// select an css class to apply it
				$('.grix_lb_class').click(function(e) {
					$(this).toggleClass('selected');
					self.syncAria();
				});

				// Leertaste/Enter schaltet eine CSS-Klasse an bzw. aus
				$('.grix_lb_class').on('keydown', function(e) {
					if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter') {
						e.preventDefault();
						$(this).trigger('click');
					}
				});
				
				$('#grix_lb_apply').click(function(e){

					// collect the selected unit-configs for a row
					// gewählte Aufteilungen, auch eigene Eingaben
					$('.grix-lb__unitsconf.selected, .grix_lb_unitsconf_custom.selected').each(function(i,el){
						var dev = $(el).data('device');
						self.obCfg.unitsConf[dev] = $(el).data('config');
					});

					// collect the selected CEs
					$('.grix__lb-ce.selected').each(function(i,el){
						self.arCEchecked.push($(this).data("ceid"));
					});

					// collect the selected classes
					$('.grix_lb_class.selected').each(function(i,el){
						self.arCLchecked.push($(this).data("alias"));
					});

					// create the return object
					self.obCfg.arClasses = self.arCLchecked;
					self.obCfg.arCEs = self.arCEchecked;

					// first call the callback function
					self.settings.callBackFunction(self.settings.obTarget,self.obCfg);

					// afterwards close the lightbox
					self.close();

				});

			}



			// Open the lightbox window

			self.activate = function(settings){
				self.obCfg = {
					unitsConf:{}
				};
				self.settings = settings;

				// Start without a selection
				self.arCEchecked = [];
				self.arCLchecked = [];

				// get the clicked row/column
				// var obClicked = self.settings.obTarget.elements[self.settings.obTarget.pos];
				var obClicked = self.settings.obTarget;

				// Open the lightbox
				$('body').addClass('grix_lb_active grix_lb_'+obClicked.type);

				// Get the existing css classes of the row/column
				self.arClasses = obClicked.classes;

				// mark those existing css classes as selected
				for (var i = 0; i < self.arClasses.length; i++) {
					$('.grix_lb_classes').find('[data-alias="'+self.arClasses[i]+'"]').addClass('selected');
				}

				if (obClicked.type == 'row') {

					var arCols = obClicked.elements;
					// console.log('arCols: ',arCols);

					var arDevices = ['xs','sm','md','lg','xl','xxl'];

					// Mark the choosen units config as selected
					$('.grix_lb_colmenu').each(function(index, el) {
						var stUnCfg = obClicked.unitsConf[arDevices[index]];
						// ohne eigenen Wert (erbt vom kleineren Gerät): nichts vorauswählen
						if (stUnCfg === '' || stUnCfg === undefined || stUnCfg === null) return;
						// console.log('stUnCfg: ',stUnCfg);

						var $unConf = $(this).find('*[data-config="'+stUnCfg+'"]');
						if ($unConf.length) {
							$unConf.addClass('selected');
						} else {
							$(this).find('.grix_lb_unitsconf_custom input').val(stUnCfg);
							$(this).find('.grix_lb_unitsconf_custom').addClass('selected').data('config', stUnCfg);
						}
					});
				};

				// Inhaltselemente kennzeichnen, die schon im Raster stehen
				var arUsed = (settings.arUsedCEs || []).map(String);
				$('.grix__lb-ce').each(function(){
					var $ce = $(this);
					var used = arUsed.indexOf(String($ce.data('ceid'))) > -1;
					if ($ce.data('label') === undefined) $ce.data('label', $ce.attr('aria-label') || '');
					$ce.toggleClass('is-used', used);
					$ce.attr('aria-label', $ce.data('label') + (used ? ', ' + $ce.find('.grix__lb-ce-used').text() : ''));
				});

				self.syncAria();
			}


			// Close the lightbox window

			self.close = function(){

				self.obCfg = {
					unitsConf:{}
				};

				// Deselect everything
				$('.grix-lb__unitsconf, .grix_lb_unitsconf_custom').removeClass('selected');
				$('.grix_lb_class').removeClass('selected');
				$('.grix__lb-ce').removeClass('selected');

				$('.grix_lb_unitsconf_custom').each(function(index, el) {
					$(this).find('input').val('');
				});

				$('body').removeClass('grix_lb_active grix_lb_row grix_lb_col');
				self.syncAria();

			}


		}




		
		
})(jQuery);