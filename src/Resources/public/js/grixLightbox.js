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

				// Anzahl der Auswahl auch am Tab, damit sie im verdeckten Tab nicht vergessen wird
				$('#grix_lb .grix_lb_tab').each(function(){
					var stItems = { lbTabClasses: '.grix_lb_class', lbTabCEs: '.grix__lb-ce' }[$(this).data('tab')];
					var n = stItems ? $(stItems + '.selected').length : 0;
					$(this).find('.grix_lb_tab__count').text(n ? n : '');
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



				// Artikel-Suche (Inhaltselemente aus einem anderen Artikel importieren)
				var $search = $('#grix_lb_article_search');
				var $artList = $('#grix_lb_article_list');

				// Liste per Klick, Tippen oder Pfeiltaste öffnen (nicht schon beim Fokus,
				// sonst ginge sie beim Öffnen des Dialogs von selbst auf)
				$search.on('focus', function(){
					this.select();
				});
				$search.on('click', function(){
					if ($artList.prop('hidden')) self.openArticleList();
				});
				$search.on('input', function(){
					self.openArticleList($(this).val());
				});
				$search.on('keydown', function(e){
					var boOpen = !$artList.prop('hidden');
					var $opts = $artList.find('[role=option]');
					var ix = $opts.index($opts.filter('.is-active'));

					if (e.key == 'ArrowDown' || e.key == 'ArrowUp') {
						e.preventDefault();
						if (!boOpen) { self.openArticleList($search.val()); return; }
						ix = e.key == 'ArrowDown' ? Math.min(ix + 1, $opts.length - 1) : Math.max(ix - 1, 0);
						self.activateOption($opts.eq(ix));
					} else if (e.key == 'Enter') {
						e.preventDefault();
						if (boOpen && ix > -1) self.chooseArticle($opts.eq(ix).data('id'));
					} else if (e.key == 'Escape' && boOpen) {
						// nur die Liste schließen, nicht den Dialog
						e.preventDefault();
						e.stopPropagation();
						self.closeArticleList();
					}
				});
				$search.on('blur', function(){
					self.closeArticleList();
				});
				// Klick in die Liste: Fokus im Suchfeld lassen
				$artList.on('mousedown', function(e){
					e.preventDefault();
				});
				$artList.on('click', '[role=option]', function(){
					self.chooseArticle($(this).data('id'));
				});

				// Tabs
				$('#grix_lb .grix_lb_tabs').on('click', '.grix_lb_tab', function(){
					self.selectTab($(this).data('tab'));
				});
				$('#grix_lb .grix_lb_tabs').on('keydown', '.grix_lb_tab', function(e){
					var $tabs = $('#grix_lb .grix_lb_tab');
					var ix = $tabs.index(this);
					if (e.key == 'ArrowRight') ix = (ix + 1) % $tabs.length;
					else if (e.key == 'ArrowLeft') ix = (ix - 1 + $tabs.length) % $tabs.length;
					else if (e.key == 'Home') ix = 0;
					else if (e.key == 'End') ix = $tabs.length - 1;
					else return;
					e.preventDefault();
					self.selectTab($tabs.eq(ix).data('tab'), true);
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
				
				// Klick auf den abgedunkelten Hintergrund schließt den Dialog
				// (der Inhalt füllt den Dialog, Klicks direkt auf <dialog> kommen nur vom Hintergrund)
				$('#grix_lb').on('click', function(e){
					if (e.target === this) self.close();
				});

				// Escape oder close(): Auswahl zurücksetzen
				$('#grix_lb').on('close', function(){
					self.reset();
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

					// nur sichtbare Bereiche auswerten (die übrigen gehören nicht zu diesem Typ)
					var $visible = $('#grix_lb .grix_lb_section:not([hidden])');

					// gewählte Spaltenaufteilungen, auch eigene Eingaben
					$visible.find('.grix-lb__unitsconf.selected, .grix_lb_unitsconf_custom.selected').each(function(i,el){
						var dev = $(el).data('device');
						self.obCfg.unitsConf[dev] = $(el).data('config');
					});

					// collect the selected CEs
					$visible.find('.grix__lb-ce.selected').each(function(i,el){
						self.arCEchecked.push($(this).data("ceid"));
					});

					// collect the selected classes
					$visible.find('.grix_lb_class.selected').each(function(i,el){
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

				// nur die Bereiche dieses Typs zeigen (data-for="row col" usw.)
				$('#grix_lb .grix_lb_section[data-for]').each(function(){
					this.hidden = String($(this).data('for')).split(' ').indexOf(obClicked.type) < 0;
				});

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
				self.arUsed = (settings.arUsedCEs || []).map(String);
				self.markUsed();

				// Import: wieder mit den Inhaltselementen dieses Artikels beginnen
				if (obClicked.type == 'col') {
					if (self.shownArticle && self.shownArticle != currentArticleId()) {
						self.shownArticle = currentArticleId();
						self.loadArticleCEs(self.shownArticle);
					}
					self.shownArticle = currentArticleId();
					self.showArticleName();
					self.loadArticles().then(self.showArticleName);
					$('#grix_lb .grix_lb_ces_empty').prop('hidden', $('#grix_lb .grix__lb-ce').length > 0);
				}

				self.buildTabs(obClicked.type);

				self.syncAria();

				// als modaler Dialog öffnen: Fokus im Dialog, Escape schließt, Seite dahinter gesperrt
				var elDialog = document.getElementById('grix_lb');
				if (settings.title) elDialog.setAttribute('aria-label', settings.title);
				if (!elDialog.open) elDialog.showModal();
			}


			// HTML maskieren
			function esc(st) {
				return String(st == null ? '' : st).replace(/[&<>"']/g, function(c) {
					return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
				});
			}

			// Inhaltselemente kennzeichnen, die schon im Raster stehen
			self.markUsed = function(){
				var arUsed = self.arUsed || [];
				$('.grix__lb-ce').each(function(){
					var $ce = $(this);
					var used = arUsed.indexOf(String($ce.data('ceid'))) > -1;
					if ($ce.data('label') === undefined) $ce.data('label', $ce.attr('aria-label') || '');
					$ce.toggleClass('is-used', used);
					$ce.attr('aria-label', $ce.data('label') + (used ? ', ' + $ce.find('.grix__lb-ce-used').text() : ''));
				});
			}

			// localStorage kann fehlen oder gesperrt sein
			function store(stKey, val) {
				try {
					if (val === undefined) return JSON.parse(window.localStorage.getItem(stKey));
					window.localStorage.setItem(stKey, JSON.stringify(val));
				} catch (e) {}
				return null;
			}

			// ---------------------------------------------------------------
			// Tabs: ein Tab je sichtbarem Bereich (z. B. CSS-Klassen | Inhaltselemente)
			// ---------------------------------------------------------------
			self.buildTabs = function(stType){
				var $dialog = $('#grix_lb');
				var $tabs = $dialog.find('.grix_lb_tabs').empty();
				var $secs = $dialog.find('.grix_lb_section[data-tab]');
				var $visible = $secs.filter(':not([hidden])');

				$secs.removeClass('is-tab-hidden').removeAttr('role aria-labelledby tabindex');
				self.tabType = stType;

				if ($visible.length < 2) {
					$tabs.prop('hidden', true);
					$dialog.removeClass('has-tabs');
					return;
				}

				$visible.each(function(){
					var stKey = $(this).data('tab');
					$(this).attr({ id: 'grix_lb_panel_' + stKey, role: 'tabpanel', 'aria-labelledby': 'grix_lb_tab_' + stKey, tabindex: '-1' });
					$("<button type='button' role='tab' class='grix_lb_tab'></button>")
						.attr({ id: 'grix_lb_tab_' + stKey, 'aria-controls': 'grix_lb_panel_' + stKey, 'data-tab': stKey })
						.append($("<span class='grix_lb_tab__label'></span>").text($(this).data('tab-label')))
						.append("<span class='grix_lb_tab__count' aria-hidden='true'></span>")
						.appendTo($tabs);
				});
				$tabs.prop('hidden', false);
				$dialog.addClass('has-tabs');

				// zuletzt benutzten Tab wieder öffnen
				var stLast = store('grix_lb_tab_' + stType);
				self.selectTab($tabs.find('[data-tab="' + stLast + '"]').length ? stLast : $tabs.find('.grix_lb_tab').first().data('tab'));
			}

			self.selectTab = function(stKey, boFocus){
				var $dialog = $('#grix_lb');
				$dialog.find('.grix_lb_tab').each(function(){
					var boSel = $(this).data('tab') == stKey;
					$(this).attr({ 'aria-selected': boSel ? 'true' : 'false', tabindex: boSel ? '0' : '-1' })
						// beim Öffnen des Dialogs den gewählten Tab fokussieren
						.prop('autofocus', boSel);
					if (boSel && boFocus) this.focus();
				});
				// nicht mit hidden ausblenden: das steuert, welche Bereiche „Anwenden“ auswertet
				$dialog.find('.grix_lb_section[role=tabpanel]').each(function(){
					$(this).toggleClass('is-tab-hidden', $(this).data('tab') != stKey);
				});
				$dialog.find('.grix_lb_inner').scrollTop(0);
				if (self.tabType) store('grix_lb_tab_' + self.tabType, stKey);
			}

			// ---------------------------------------------------------------
			// Artikel-Suche
			// ---------------------------------------------------------------
			self.articles = null;          // Liste aller Artikel (erst beim ersten Öffnen geladen)
			self.shownArticle = null;      // Artikel, dessen Inhaltselemente gerade angezeigt werden

			function comboText(stKey) {
				return $('#grix_lb .grix-combo').data(stKey) || '';
			}

			function currentArticleId() {
				return parseInt($('#grix_lb').data('article'), 10);
			}

			function articleById(nrId) {
				return (self.articles || []).filter(function(ar){ return ar.id == nrId; })[0] || null;
			}

			// Text im Suchfeld: Titel des angezeigten Artikels
			self.showArticleName = function(){
				var nrId = self.shownArticle || currentArticleId();
				var obAr = articleById(nrId);
				var stName = nrId == currentArticleId() ? comboText('current') + (obAr ? ' – ' + obAr.title : '') : (obAr ? obAr.title : '');
				var elSearch = document.getElementById('grix_lb_article_search');
				if (!elSearch) return;
				elSearch.value = stName;
				// noch im Feld (z. B. nach Escape): markiert lassen, damit Tippen neu sucht
				if (document.activeElement === elSearch) elSearch.select();
			}

			self.loadArticles = function(){
				if (self.articles) return $.Deferred().resolve(self.articles).promise();
				if (self.articlesRequest) return self.articlesRequest;
				self.articlesRequest = $.ajax({
					url: grixUrl('articles'),
					type: 'POST',
					dataType: 'json',
					data: { articleId: currentArticleId(), REQUEST_TOKEN: Contao.request_token }
				}).then(function(obRes){
					self.articles = obRes.data || [];
					return self.articles;
				}).always(function(){
					self.articlesRequest = null;
				});
				return self.articlesRequest;
			}

			function optionHtml(ar) {
				var stCes = ar.ces == 1 ? comboText('ce-one') : comboText('ce-many').replace('%d', ar.ces);
				var stMeta = (ar.path ? ar.path + ' · ' : '') + stCes;
				return "<li role='option' class='grix-combo__opt' id='grix_lb_art_" + ar.id + "' data-id='" + ar.id + "' aria-selected='" + (ar.id == (self.shownArticle || currentArticleId()) ? 'true' : 'false') + "'>"
					+ "<span class='grix-combo__title'>" + esc(ar.title) + " <span class='grix-combo__id'>ID " + ar.id + "</span></span>"
					+ "<span class='grix-combo__meta'>" + esc(stMeta) + "</span></li>";
			}

			function groupHtml(stLabel) {
				return "<li role='presentation' class='grix-combo__group'>" + esc(stLabel) + "</li>";
			}

			self.openArticleList = function(stQuery){
				var $search = $('#grix_lb_article_search');
				var $list = $('#grix_lb_article_list');

				self.loadArticles().then(function(arAll){
					if (document.activeElement !== $search[0]) return;

					var stHtml = '';
					var arWords = String(stQuery || '').toLowerCase().split(/\s+/).filter(Boolean);
					var nrCurrent = currentArticleId();

					if (!arWords.length) {
						var obCur = articleById(nrCurrent);
						if (obCur) stHtml += groupHtml(comboText('current')) + optionHtml(obCur);

						var arRecent = (store('grix_recent_articles') || []).map(articleById).filter(function(ar){ return ar && ar.id != nrCurrent; }).slice(0, 5);
						if (arRecent.length) stHtml += groupHtml(comboText('recent')) + arRecent.map(optionHtml).join('');

						var arRest = arAll.filter(function(ar){ return ar.id != nrCurrent; });
						if (arRest.length) stHtml += groupHtml(comboText('all')) + arRest.map(optionHtml).join('');
					} else {
						var arHits = arAll.filter(function(ar){
							var st = (ar.title + ' ' + ar.path + ' ' + ar.id).toLowerCase();
							return arWords.every(function(w){ return st.indexOf(w) > -1; });
						});
						if (arHits.length) {
							stHtml += groupHtml(comboText('hits')) + arHits.slice(0, 50).map(optionHtml).join('');
							if (arHits.length > 50) stHtml += "<li role='presentation' class='grix-combo__note'>" + esc(comboText('more').replace('%d', arHits.length - 50)) + "</li>";
						} else {
							stHtml += "<li role='presentation' class='grix-combo__note'>" + esc(comboText('none')) + "</li>";
						}
					}

					$list.html(stHtml).prop('hidden', false);
					$search.attr('aria-expanded', 'true');

					// gewählten Artikel bzw. ersten Treffer markieren
					var $opts = $list.find('[role=option]');
					var $sel = arWords.length ? $opts.first() : $opts.filter('[aria-selected=true]').first();
					self.activateOption($sel.length ? $sel : $opts.first(), true);
				});
			}

			self.activateOption = function($opt, boNoScroll){
				var $list = $('#grix_lb_article_list');
				$list.find('.is-active').removeClass('is-active');
				if (!$opt || !$opt.length) {
					$('#grix_lb_article_search').removeAttr('aria-activedescendant');
					return;
				}
				$opt.addClass('is-active');
				$('#grix_lb_article_search').attr('aria-activedescendant', $opt.attr('id'));
				// nur in der Liste scrollen (scrollIntoView würde auch den Dialog verschieben)
				var elList = $list[0], elOpt = $opt[0];
				if (boNoScroll) {
					elList.scrollTop = Math.max(0, elOpt.offsetTop - (elList.clientHeight - elOpt.offsetHeight) / 2);
				} else if (elOpt.offsetTop < elList.scrollTop) {
					elList.scrollTop = elOpt.offsetTop;
				} else if (elOpt.offsetTop + elOpt.offsetHeight > elList.scrollTop + elList.clientHeight) {
					elList.scrollTop = elOpt.offsetTop + elOpt.offsetHeight - elList.clientHeight;
				}
			}

			self.closeArticleList = function(){
				$('#grix_lb_article_list').prop('hidden', true).empty();
				$('#grix_lb_article_search').attr('aria-expanded', 'false').removeAttr('aria-activedescendant');
				self.showArticleName();
			}

			self.chooseArticle = function(nrId){
				nrId = parseInt(nrId, 10);
				if (!nrId) return;

				// zuletzt verwendete Artikel merken
				if (nrId != currentArticleId()) {
					var arRecent = (store('grix_recent_articles') || []).filter(function(id){ return id != nrId; });
					arRecent.unshift(nrId);
					store('grix_recent_articles', arRecent.slice(0, 5));
				}

				self.shownArticle = nrId;
				self.closeArticleList();
				self.loadArticleCEs(nrId);
			}

			// Inhaltselemente eines Artikels laden und als Kacheln zeigen
			self.loadArticleCEs = function(nrArtId){
				var $dialog = $('#grix_lb');
				var $list = $dialog.find('.grix__lb-ce-list');
				$list.attr('aria-busy', 'true');

				$.ajax({
					url: grixUrl('article-ces'),
					type: 'POST',
					dataType: 'json',
					data: {
						articleId: $dialog.data('article'),
						sourceId: nrArtId,
						REQUEST_TOKEN: Contao.request_token
					}
				}).done(function(obRes){
					var stUsed = $list.data('used-text') || '';
					var stHtml = '';

					(obRes.data || []).forEach(function(ce){
						stHtml += "<li class='grix__lb-ce' data-ceid='" + ce.id + "' role='checkbox' aria-checked='false' tabindex='0' aria-label='" + esc(ce.label + ', ID ' + ce.id) + "'>"
							+ "<div class='grix__lb-ce-header' title='" + esc(ce.label + (ce.label !== ce.type ? ' (' + ce.type + ')' : '') + ' · ID ' + ce.id) + "'>"
							+ "<span class='grix__lb-ce-type'><span class='grix_lb_class__box' aria-hidden='true'></span><span class='grix__lb-ce-type-name'>" + esc(ce.label) + "</span></span>"
							+ "<span class='grix__lb-ce-id'>ID " + ce.id + "</span>"
							+ "</div>"
							+ "<div class='grix__lb-ce-content'>" + ce.html + "</div>"
							+ "<span class='grix__lb-ce-used'>" + esc(stUsed) + "</span>"
							+ "<span class='grix__lb-ce-state'></span>"
							+ "</li>";

						// für die Darstellung im Raster bereithalten (wie die Elemente des Artikels)
						if (!$('.grix_celist [data-ceid="' + ce.id + '"]').length) {
							$("<li class='grix_ce'></li>")
								.attr({
									'id': 'grixce_' + ce.id,
									'data-ceid': ce.id,
									'data-pid': ce.pid,
									'data-label': ce.label,
									'data-invisible': ce.invisible ? '1' : '0',
									'data-start': ce.start,
									'data-stop': ce.stop
								})
								.html(ce.html)
								.appendTo('.grix_celist');
						}
					});

					$list.html(stHtml);
					$dialog.find('.grix_lb_ces_empty').prop('hidden', !!stHtml);
					self.markUsed();
					self.syncAria();

					// Status (ausgeblendet usw.) an den Kacheln zeigen – siehe grix.js
					$(document).trigger('grix:lb-ces-loaded');
				}).fail(function(xhr){
					window.alert('Grix: ' + (xhr.status || 'error'));
				}).always(function(){
					$list.removeAttr('aria-busy');
				});
			}

			// Dialog schließen (das Zurücksetzen übernimmt der close-Event)
			self.close = function(){
				var elDialog = document.getElementById('grix_lb');
				if (elDialog && elDialog.open) {
					elDialog.close();
				} else {
					self.reset();
				}
			}

			// Auswahl im Dialog zurücksetzen
			self.reset = function(){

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

				self.syncAria();

			}


		}




		
		
})(jQuery);