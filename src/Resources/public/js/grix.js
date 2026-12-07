(function($){


    // URL eines Grix-Endpunkts, z.B. /contao/grix/save. Auf Backend-Seiten ist der
    // Pfad der URL das Backend-Präfix (/contao), so passt es auch bei geändertem Präfix.
    window.grixUrl = function(stAction) {
        return window.location.pathname.replace(/\/$/, '') + '/grix/' + stAction;
    };

    // Ausgabegeräte = Bootstrap-5-Breakpoints (xs ohne Präfix)
    const GRIX_DEVICES = ['xs', 'sm', 'md', 'lg', 'xl', 'xxl'];

    // Reihenfolge von Spalten (Bootstrap 5: order-first, order-0 … order-5, order-last)
    const GRIX_ORDER_STEPS = ['first', '0', '1', '2', '3', '4', '5', 'last'];

    // Bootstrap-5-Klassen einer Spalte für Breite, Versatz und Reihenfolge,
    // z. B. "col-12 col-md-6 offset-md-3 order-md-first" (für Backend und Frontend gleich)
    function grixColClasses(obCol) {
        var arCl = [];
        var obPrefix = { width: 'col', offset: 'offset', order: 'order' };
        for (var prop in obPrefix) {
            if (!obCol[prop]) continue;
            for (var i = 0; i < GRIX_DEVICES.length; i++) {
                var dev = GRIX_DEVICES[i];
                var v = obCol[prop][dev];
                if (v === '' || v === undefined || v === null) continue;
                arCl.push(obPrefix[prop] + (dev == 'xs' ? '' : '-' + dev) + '-' + v);
            }
        }
        return arCl.join(' ');
    }

    // Abstand unterhalb (margin-bottom): Stufen und ihre Werte in rem.
    // Im Frontend: Klassen mb-{gerät}-{stufe}, Werte in margin-bottom.css (--grix-space-*).
    const GRIX_MB_STEPS = ['0', 'xs', 's', 'm', 'l', 'xl', 'xxl', '3xl', '4xl'];
    const GRIX_MB_REM = { '0': 0, 'xs': .5, 's': 1, 'm': 1.5, 'l': 2, 'xl': 3, 'xxl': 4, '3xl': 6, '4xl': 8 };

    // Wert prüfen; alte Werte der früheren Skala (Zahl = rem) auf die nächstliegende Stufe
    function grixMbValue(v) {
        if (v === undefined || v === null || v === '') return '';
        v = String(v);
        if (GRIX_MB_REM[v] !== undefined) return v;
        if (!/^\d+$/.test(v)) return '';
        var nr = parseInt(v, 10), stBest = '0', nrDiff = Infinity;
        for (var i = 0; i < GRIX_MB_STEPS.length; i++) {
            var d = Math.abs(GRIX_MB_REM[GRIX_MB_STEPS[i]] - nr);
            if (d <= nrDiff) { nrDiff = d; stBest = GRIX_MB_STEPS[i]; }
        }
        return stBest;
    }

    window.Grix = function(obCfg) {



        // unveränderliche Werte
        const debug = false;
        const arResKeys = [38, 40, 49, 50, 51, 52, 53, 54, 83, 37, 39, 27, 32, 68];
        const arBootProps = ['width', 'offset', 'order', 'margin'];
        const arDevices = GRIX_DEVICES;
        const arConfDefault = ['12', '6-6', '3-3-3-3', '3-9', '9-3', '3-3-6', '6-3-3', '3-6-3', '4-4-4', '4-8', '8-4'];
        const $grix = $('.grix');
        const $body = $('body');

        // Zustand des Editors
        let obData = obCfg.data;        // Rasterdaten („Alles löschen“ ersetzt sie)
        let arCEsUsed = obCfg.CEsUsed;  // IDs der Inhaltselemente im Raster
        let arAct = [];                 // ausgewählte Elemente
        let device = 'lg';              // aktuelle Geräteansicht
        let obCeCount = {};             // Anzahl je Inhaltselement im Raster (Alias-Hinweis)


        this.init = function() {
            initUi();
            drawGrix();
        }

        function updateDebug() {
            $('#DbgCEsUsedNr').text(arCEsUsed.length);
            $('#DbgCEsUsedArr').text(arCEsUsed.join(','));
        }

        // ------------------------------------------------------------------
        // Frontend-Vorschau (Button „Vorschau“ bzw. Leertaste)
        //
        // Der aktuelle, auch ungespeicherte Stand wird an /contao/grix/preview
        // geschickt und die Seite in einem iframe über Contaos Frontend-Vorschau
        // geladen. Die iframe-Breite entspricht dem gewählten Ausgabegerät, damit
        // die Media Queries des Themes greifen. Schlägt das fehl, bleibt die
        // bisherige Raster-Vorschau (ohne Menüs) sichtbar.
        // ------------------------------------------------------------------

        // Übersetzung aus den Contao-Sprachdateien (tl_grix.xlf), vom Template übergeben
        function t(stKey) {
            var obLang = obCfg.lang || {};
            return obLang[stKey] !== undefined ? obLang[stKey] : stKey;
        }

        var $previewFrame = null;
        // Frontend-HTML, für das die (ausgeblendete) Vorschau geladen wurde
        var stPreviewHtml = null;
        // Breite der Frontend-Vorschau je Ausgabegerät (jeweils ab dem Breakpoint)
        var obFrameDevices = {
            xs: { label: t('deviceXs'), width: 390 },
            sm: { label: t('deviceSm'), width: 576 },
            md: { label: t('deviceMd'), width: 768 },
            lg: { label: t('deviceLg'), width: 992 },
            xl: { label: t('deviceXl'), width: 1200 },
            xxl: { label: t('deviceXxl'), width: 1400 }
        };

        function togglePreview() {
            if ($body.hasClass('grix_preview')) {
                closePreview();
            } else {
                openPreview();
            }
        }

        function openPreview() {
            // keine unsichtbaren Änderungen per Tastatur, solange das Raster verdeckt ist
            deselect();
            // Raster sofort ausblenden, die Vorschau zeigt bis zum Laden „Wird geladen“
            $body.addClass('grix_preview grix_preview_frame');

            var stHtml = $('#ctrl_grixHtmlFrontend').val();

            // Raster seit dem letzten Öffnen unverändert: geladene Vorschau wieder einblenden
            if ($previewFrame && $previewFrame.hasClass('loaded') && stPreviewHtml === stHtml) {
                $previewFrame.show();
                sizePreviewFrame();
                return;
            }
            removePreviewFrame();

            var $wrap = $("<div class='grix_frame_wrap'>\
                <div class='grix_frame_bar'>\
                    <span class='grix_frame_info'>" + escHtml(t('js_previewTitle')) + "</span>\
                    <span class='grix_frame_state'>" + escHtml(t('js_previewLoading')) + "</span>\
                </div>\
                <div class='grix_frame_viewport'></div>\
            </div>");
            $('.grix_grid').after($wrap);
            $previewFrame = $wrap;

            $.ajax({
                url: grixUrl('preview'),
                type: 'POST',
                dataType: 'json',
                data: {
                    articleId: obCfg.articleId,
                    grixHtmlFrontend: stHtml,
                    REQUEST_TOKEN: Contao.request_token
                },
                success: function(data) {
                    // Vorschau wurde inzwischen geschlossen
                    if ($previewFrame !== $wrap) return;

                    if (!data || data.status !== 'OK' || !data.url) {
                        previewFrameError();
                        return;
                    }

                    var $iframe = $("<iframe class='grix_frame'></iframe>").attr('title', t('js_previewTitle'));
                    $iframe.on('load', function() {
                        // nur das erste Laden; Klicks auf Links in der Vorschau nicht als „aktuell“ werten
                        if ($wrap.hasClass('loaded')) {
                            stPreviewHtml = null;
                            return;
                        }
                        scrollPreviewToArticle($iframe[0], $wrap);
                        $wrap.addClass('loaded');
                        stPreviewHtml = stHtml;
                        $wrap.find('.grix_frame_state').text(data.unsaved ? t('js_previewUnsaved') : t('js_previewSaved'));
                    });
                    // bewusst ohne #Sprungmarke: ein Anker-Sprung würde auch den umgebenden
                    // Vorschau-Kasten scrollen und das iframe oben abschneiden
                    $iframe.attr('src', data.url);
                    $wrap.find('.grix_frame_viewport').append($iframe);
                    sizePreviewFrame();
                },
                error: function() {
                    if ($previewFrame === $wrap) previewFrameError();
                }
            });
        }

        // nur innerhalb des iframes zum Artikel scrollen (nicht die umgebenden Elemente)
        function scrollPreviewToArticle(elIframe, $wrap) {
            $wrap.find('.grix_frame_viewport').scrollTop(0).scrollLeft(0);
            try {
                var win = elIframe.contentWindow;
                var elTarget = win.document.getElementById('grix-preview-target');
                if (elTarget) {
                    var nrTop = elTarget.getBoundingClientRect().top + win.scrollY - 20;
                    win.scrollTo(0, Math.max(0, nrTop));
                }
            } catch (e) {
                // anderer Host: kein Zugriff auf das iframe, Seite bleibt oben
            }
        }

        function previewFrameError() {
            $body.removeClass('grix_preview_frame');
            $previewFrame.addClass('error');
            $previewFrame.find('.grix_frame_state').text(t('js_previewError'));
        }

        // Geladene Vorschau nur ausblenden: Ist das Raster beim nächsten Öffnen
        // unverändert, erscheint sie sofort wieder (ohne neu zu laden)
        function closePreview() {
            $body.removeClass('grix_preview grix_preview_frame');
            if ($previewFrame && $previewFrame.hasClass('loaded')) {
                $previewFrame.hide();
            } else {
                removePreviewFrame();
            }
        }

        function removePreviewFrame() {
            if ($previewFrame) {
                $previewFrame.remove();
                $previewFrame = null;
            }
            stPreviewHtml = null;
        }

        // iframe auf die Breite des Ausgabegeräts setzen und bei Platzmangel verkleinern
        function sizePreviewFrame() {
            // ausgeblendete Vorschau wird beim Wiedereinblenden neu vermessen
            if (!$previewFrame || !$previewFrame.is(':visible')) return;

            var $viewport = $previewFrame.find('.grix_frame_viewport');
            var $iframe = $viewport.find('iframe');
            var obDev = obFrameDevices[device] || obFrameDevices.lg;
            var nrAvail = $viewport.innerWidth();
            var nrScale = Math.min(1, nrAvail / obDev.width);
            var nrHeight = Math.max(420, window.innerHeight - 180);

            $viewport.css('height', nrHeight);
            $iframe.css({
                width: obDev.width,
                height: Math.round(nrHeight / nrScale),
                transform: 'scale(' + nrScale + ')',
                marginLeft: nrScale < 1 ? 0 : Math.round((nrAvail - obDev.width) / 2)
            });

            $previewFrame.find('.grix_frame_info').text(
                t('js_previewTitle') + ' · ' + obDev.label + ' ' + obDev.width + ' px' +
                (nrScale < 1 ? ' · ' + t('js_previewScaled').replace('%s', Math.round(nrScale * 100)) : '')
            );
        }

        // ------------------------------------------------------------------
        // Grix-Templates (Etappe 1: nur das Spaltengerüst, ohne Inhaltselemente)
        // ------------------------------------------------------------------

        var arTemplates = [];

        // Anzahl Reihen und Spalten eines Rasters, z. B. für „Reihen: 2 · Spalten: 5“
        function countGrid(arElements) {
            var ob = { rows: 0, cols: 0 };
            (function walk(arEls) {
                for (var i = 0; i < arEls.length; i++) {
                    if (arEls[i].type == 'row') ob.rows++;
                    if (arEls[i].type == 'col') ob.cols++;
                    if (arEls[i].elements) walk(arEls[i].elements);
                }
            })(arElements || []);
            return ob;
        }

        function dialogStatus($dialog, stText, boError) {
            $dialog.find('.grix_dialog__status').text(stText || '').toggleClass('error', !!boError);
        }

        function initTemplateDialogs() {
            var $save = $('#grix_tpl_save_dialog');
            var $insert = $('#grix_tpl_insert_dialog');

            $('.grix_dialog__cancel').off('click.grix').on('click.grix', function() {
                $(this).closest('dialog')[0].close();
            });

            // Raster als Template speichern
            $save.find('form').off('submit.grix').on('submit.grix', function(e) {
                e.preventDefault();
                var stTitle = $.trim($save.find('[name="title"]').val());
                if (stTitle === '') {
                    dialogStatus($save, t('js_tplTitleMissing'), true);
                    $save.find('[name="title"]').trigger('focus');
                    return;
                }
                dialogStatus($save, t('js_tplSaving'));
                $.ajax({
                    url: grixUrl('template/save'),
                    type: 'POST',
                    dataType: 'json',
                    data: {
                        title: stTitle,
                        description: $save.find('[name="description"]').val(),
                        grixjs: JSON.stringify(obData),
                        REQUEST_TOKEN: Contao.request_token
                    },
                    success: function(data) {
                        if (!data || data.status !== 'OK') {
                            dialogStatus($save, t('js_tplError'), true);
                            return;
                        }
                        dialogStatus($save, t('js_tplSaved'));
                        setTimeout(function() { if ($save[0].open) $save[0].close(); }, 900);
                    },
                    error: function() {
                        dialogStatus($save, t('js_tplError'), true);
                    }
                });
            });

            // Template einfügen
            $insert.find('form').off('submit.grix').on('submit.grix', function(e) {
                e.preventDefault();
                var nrId = parseInt($insert.find('[name="template"]:checked').val(), 10);
                var obTpl = null;
                for (var i = 0; i < arTemplates.length; i++) {
                    if (arTemplates[i].id === nrId) obTpl = arTemplates[i];
                }
                if (!obTpl) {
                    dialogStatus($insert, t('js_tplChoose'), true);
                    return;
                }
                insertTemplate(obTpl, $insert.find('[name="mode"]:checked').val());
                $insert[0].close();
            });
        }

        function openTemplateSaveDialog() {
            var $save = $('#grix_tpl_save_dialog');
            $save.find('form')[0].reset();
            dialogStatus($save, '');
            deselect();
            $save[0].showModal();
        }

        function openTemplateInsertDialog() {
            var $insert = $('#grix_tpl_insert_dialog');
            var $list = $insert.find('.grix_tpl_list');
            $insert.find('form')[0].reset();
            dialogStatus($insert, '');
            $insert.find('.grix_dialog__confirm').prop('disabled', true);
            $list.empty().append($('<p class="grix_dialog__hint"></p>').text(t('js_tplLoading')));
            deselect();
            $insert[0].showModal();

            $.ajax({
                url: grixUrl('template/list'),
                type: 'POST',
                dataType: 'json',
                data: { REQUEST_TOKEN: Contao.request_token },
                success: function(data) {
                    $list.empty();
                    arTemplates = (data && data.status === 'OK' && data.data) ? data.data : [];
                    if (!arTemplates.length) {
                        $list.append($('<p class="grix_dialog__hint"></p>').text(t('js_tplNone')));
                        return;
                    }
                    for (var i = 0; i < arTemplates.length; i++) {
                        var obTpl = arTemplates[i];
                        var obCount = { rows: 0, cols: 0 };
                        try { obCount = countGrid(JSON.parse(obTpl.grixJs || '[]')); } catch (err) {}
                        var $item = $("<label class='grix_tpl_item'>\
                            <input type='radio' name='template'>\
                            <span class='grix_tpl_item__text'>\
                                <span class='grix_tpl_item__title'></span>\
                                <span class='grix_tpl_item__desc'></span>\
                            </span>\
                            <span class='grix_tpl_item__count'></span>\
                        </label>");
                        $item.find('input').val(obTpl.id).prop('checked', i === 0);
                        $item.find('.grix_tpl_item__title').text(obTpl.title);
                        $item.find('.grix_tpl_item__desc').text(obTpl.description || '');
                        $item.find('.grix_tpl_item__count').text(t('js_tplStructure').replace('%s', obCount.rows).replace('%s', obCount.cols));
                        $list.append($item);
                    }
                    $insert.find('.grix_dialog__confirm').prop('disabled', false);
                },
                error: function() {
                    $list.empty();
                    dialogStatus($insert, t('js_tplError'), true);
                }
            });
        }

        // Template ans Raster anhängen oder das Raster damit ersetzen. Beim Ersetzen bleiben
        // die bisherigen Inhaltselemente im Artikel und können über „Inhaltselemente
        // importieren“ wieder eingefügt werden. Gespeichert wird wie gewohnt mit „Speichern“.
        function insertTemplate(obTpl, stMode) {
            var arRows;
            try {
                arRows = normalizeGrixData(JSON.parse(obTpl.grixJs || '[]'));
            } catch (err) {
                return;
            }
            if (!arRows.length) return;

            if (stMode === 'replace') obData.length = 0;
            for (var i = 0; i < arRows.length; i++) obData.push(arRows[i]);

            arCEsUsed = scanForCEs({ elements: obData }, []);
            deselect();
            drawGrix();
        }

        function initUi() {

            $(document).off('keydown.grix').on('keydown.grix', function(e) {
                // keine Grix-Tastenkürzel beim Tippen in Feldern oder bei offenem Dialog
                if ($(e.target).is('input, textarea, select, [contenteditable]') || $('dialog[open]').length || $('#grix_ce_popup').is('.is-open')) return;

                var key = e.keyCode;
                //console.log(key);

                if (arResKeys.indexOf(key) != -1) {

                    // save
                    if ((e.ctrlKey || e.metaKey) && e.which == 83) $('input.grix_save').trigger('click');

                    // change device
                    if (key >= 49 && key <= 54) $('.grix_device').eq(key - 49).trigger('click');

                    // left and right keys
                    if (key == 37 && arAct.length) $('.grix_bt_width_minus').trigger('click');
                    if (key == 39 && arAct.length) $('.grix_bt_width_plus').trigger('click');

                    // up and down keys
                    if (key == 38 && arAct.length) $('.grix_bt_margin_minus').trigger('click');
                    if (key == 40 && arAct.length) $('.grix_bt_margin_plus').trigger('click');

                    // esc-key – unselect every column
                    if (key == 27) deselect();

                    // d and command – duplicate element
                    if (key == 68 && (e.ctrlKey || e.metaKey)) duplicate();

                    // space bar – toggle preview
                    if (key == 32) togglePreview();

                    e.preventDefault();
                }
            });

            $('#grix_deleteAll').click(function(e) {
                e.preventDefault();
                arCEsUsed = [];
                var obRow = new GrixRow();
                var obCol = new GrixCol();
                obCol.setDefault();
                obRow.addCol(obCol);
                var stData = '[' + JSON.stringify(obRow) + ']';
                $('#ctrl_grixJson').val(stData);
                obData = JSON.parse(stData);                
                drawGrix();
            })

            $('.grix_device').click(function(e) {
                device = $(this).data('device');
                $(this).addClass('active').siblings().removeClass('active');
                $body.removeClass(arDevices.map(function(d) { return 'grix_' + d; }).join(' '));
                for (var i = 0; i <= $(this).index('.grix_device'); i++) {
                    $body.addClass('grix_' + arDevices[i]);
                };
                drawGrix();
                sizePreviewFrame();
            })

            $('.grix_device_switch').click(function(e) {
                var ix = $('.grix_device.active').index('.grix_device');
                var nrLast = arDevices.length - 1;
                ix = $(this).data('direction') == 'next' ? (ix + 1 > nrLast ? 0 : ix + 1) : (ix - 1 < 0 ? nrLast : ix - 1);
                $('.grix_device').eq(ix).trigger('click');
            })

            $('.grix_toggle_preview').click(function(e) {
                togglePreview();
            });

            // Templates speichern / einfügen
            $('.grix_tpl_save').click(function(e) {
                e.preventDefault();
                openTemplateSaveDialog();
            });
            $('.grix_tpl_insert').click(function(e) {
                e.preventDefault();
                openTemplateInsertDialog();
            });
            initTemplateDialogs();

            // iframe-Vorschau an Fensterbreite anpassen
            $(window).off('resize.grix').on('resize.grix', sizePreviewFrame);

            $('.grix_bt').click(function(e) {

                e.preventDefault();
                var prop = $(this).data('prop');
                var dir = $(this).data('dir');
                if (arAct.length) {

                    for (var i = 0; i < arAct.length; i++) {

                        var obEl = getTarget(arAct[i]);

                        if (dir == 'remove') {
                            var nrV = '';
                        } else if (prop == 'margin' || prop == 'order') {
                            // eine Stufe weiter auf der Skala (ausgehend vom auch geerbten Wert);
                            // Reihenfolge ohne Wert beginnt bei 0
                            var arSteps = prop == 'margin' ? GRIX_MB_STEPS : GRIX_ORDER_STEPS;
                            var nrIx = arSteps.indexOf(getDeviceValue(obEl, prop).value);
                            if (nrIx < 0) nrIx = arSteps.indexOf('0');
                            nrIx += dir == 'minus' ? -1 : 1;
                            nrIx = Math.max(0, Math.min(arSteps.length - 1, nrIx));
                            var nrV = arSteps[nrIx];
                        } else {
                            var nrMin = 0;
                            var nrMax = prop == 'offset' ? 11 : 12;

                            if (prop == 'width') nrMin = 1;

                            // aktueller Wert, auch geerbt
                            var nrV = getDeviceValue(obEl, prop).value;

                            // if no value has been set yet
                            if (nrV == '') {
                                nrV = prop == 'width' ? 12 : 0;
                            }

                            // change the value
                            nrV = parseInt(nrV);
                            dir == 'minus' ? nrV-- : nrV++;
                            if (nrV < nrMin) nrV = nrMin;
                            if (nrV > nrMax) nrV = nrMax;
                        }

                        // assign the new value
                        obEl[prop][device] = String(nrV);
                        // eg: obEl.width.lg = 6


                        // adapt unitsConf of parent row
                        if (obEl.type == 'col' && prop == 'width') {
                            var obP = getTarget(arAct[i], 1);
                            var arConf = [];
                            for (var z = 0; z < obP.elements.length; z++) {
                                arConf.push(getDeviceValue(obP.elements[z], 'width').value || '12');
                            }
                            obP.unitsConf[device] = arConf.join('-');
                        }

                    };
                    // redraw the grid every time the values are changed
                    drawGrix();
                }
            });


            $('.grix_deselect').click(deselect);

            $('.grix_duplicate').click(duplicate);

            $('#grixBeForm').submit(function() {
                var stCEsUsed = JSON.stringify(arCEsUsed);
                $('input[name="CEsUsed"]').val(stCEsUsed);
            });


        }


        function getTarget(el, ix) {
            ix = ix == undefined ? 0 : ix;

            var stId = typeof el == 'string' ? el : String(el.data('id'));
            var arId = stId.split('_');

            var obRetObj = { elements: obData };
            for (var i = 0; i < arId.length - ix; i++) {
                obRetObj = obRetObj.elements[arId[i]];
            };
            return obRetObj;
        }

        function getIndex(el, ix) {
            ix = ix == undefined ? 0 : ix;
            var stId = typeof el == 'string' ? el : String(el.data("id"));
            var arId = stId.split("_");
            // als Zahl: mit dem Text "1" ergäbe "1" + 1 = "11"
            return parseInt(arId[arId.length - (ix + 1)], 10);
        }

        function scanForCEs(obj, ar) {
            if (obj.type == 'ce') ar.push(obj.id);
            if (obj.elements) {
                for (var i = 0; i < obj.elements.length; i++) {
                    ar = scanForCEs(obj.elements[i], ar);
                };
            };
            return ar;
        };

        function deselect() {
            arAct = [];
            $('.x').removeClass('active');
            $grix.removeClass('act_row act_col act_ce');
            $('.info').text('');
        }

        // Ausgewählte Elemente kopieren; die Kopie steht direkt hinter dem Original.
        // Von hinten nach vorne abarbeiten, damit sich die Positionen der übrigen
        // ausgewählten Elemente durch das Einfügen nicht verschieben.
        function duplicate() {
            var arIds = arAct.map(String).sort(function(a, b) {
                var arA = a.split('_').map(Number), arB = b.split('_').map(Number);
                for (var i = 0; i < Math.min(arA.length, arB.length); i++) {
                    if (arA[i] !== arB[i]) return arB[i] - arA[i];
                }
                return arB.length - arA.length;
            });

            for (var i = 0; i < arIds.length; i++) {
                var obT = getTarget(arIds[i]);
                var obP = getTarget(arIds[i], 1);

                // kopierte Inhaltselemente verweisen auf dasselbe Element
                var arCEsFound = scanForCEs(obT, []);
                for (var z = 0; z < arCEsFound.length; z++) {
                    arCEsUsed.push(arCEsFound[z]);
                }

                obP.elements.splice(getIndex(arIds[i]) + 1, 0, JSON.parse(JSON.stringify(obT)));
            }
            // bei mehreren Elementen haben sich Positionen verschoben: Auswahl aufheben,
            // damit sie nicht auf andere Elemente zeigt (ein einzelnes bleibt ausgewählt)
            if (arIds.length > 1) deselect();
            drawGrix();
        }

        function insertCol(el) {
            var obRow = getTarget(el);
            var obCol = new GrixCol();
            obCol.setDefault();
            // give it the width of the first column sibling
            obCol.width[device] = String(colWidth(obRow.elements[0]));

            obRow.elements.push(obCol);
            drawGrix();
        }

        function addRow(el) {
            var obCol = getTarget(el, 1);

            // create a new row with one containing column
            var obRowNew = new GrixRow();
            var obColNew = new GrixCol();
            obColNew.setDefault();
            obRowNew.addCol(obColNew);

            // insert the new row after the clicked one
            obCol.elements.splice(getIndex(el) + 1, 0, obRowNew);

            drawGrix();
        }

        function reorderRow(el, stDir) {
            var obP = getTarget(el, 1);
            var nrSwapIx;
            var arRows = obP.elements;
            var nrPos = parseInt(getIndex(el));
            var obRow = obP.elements[nrPos];

            if (stDir == 'up') {
                nrSwapIx = (nrPos - 1 == -1 ? arRows.length - 1 : nrPos - 1);
            } else {
                nrSwapIx = (nrPos + 1 == arRows.length ? 0 : nrPos + 1);
            };
            arRows[nrPos] = arRows[nrSwapIx];
            arRows[nrSwapIx] = obRow;
            drawGrix();
        }

        function deleteRow(el) {
            var obP = getTarget(el, 1);
            var obT = getTarget(el);

            var arCEsFound = scanForCEs(obT, []);

            obP.elements.splice(getIndex(el), 1);

            for (var i = 0; i < arCEsFound.length; i++) {
                var ix = arCEsUsed.indexOf(arCEsFound[i]);
                if (ix > -1) arCEsUsed.splice(ix, 1);
            };
            if (debug) updateDebug();
            drawGrix();
        }

        function splitCol(el, stUnits) {
            var obRow = getTarget(el);
            obRow.unitsConf[device] = stUnits;
            var arCols = obRow.elements;
            var arUnits = isNaN(stUnits) ? stUnits.split('-') : [stUnits];

            // how many cols do we have
            var nrColsOld = arCols.length;

            // how many cols do we need at least
            var nrColsNew = arUnits.length;

            if (nrColsNew > nrColsOld) {
                var nrColsToCreate = nrColsNew - nrColsOld;
                for (var i = 0; i < nrColsToCreate; i++) {
                    var obNewCol = new GrixCol();
                    obNewCol.setDefault();
                    arCols.push(obNewCol);
                };
            };
// console.log(arCols);
            // change existing cols
            var z = 0;
            for (var i = 0; i < arCols.length; i++) {
                arCols[i].width[device] = arUnits[z];
                if (z == arUnits.length - 1) {
                    z = 0;
                } else {
                    z++;
                }
            }
            drawGrix();
        }






        // col functions


        function addCE(el) {
            var stPhId = el.data('id');

            // var stFormData = $("#grixBeForm").serialize();

            // console.log(stPhId);

            $.ajax({
                // url:     '/grixsave/666',
                url: grixUrl('save'),
                type: 'POST',
                dataType: 'json',
                data: {
                    articleId: obCfg.articleId,
                    grixjs: $('#ctrl_grixJson').val(),
                    REQUEST_TOKEN: Contao.request_token
                },
                async: true,
                success: function(data, status) {
                    // console.log(data);
                    // console.log("start");
                    // console.log(data.data.pageTitle);
                    // console.log(status);
                    // $('.ajax-container').html(data.data)

                    // The usual URL when a new content item is created:
                    // contao?
                    // do=article
                    // &table=tl_content
                    // &id=5
                    // &act=create
                    // &mode=2
                    // &pid=5
                    // &rt=4oPnd2unpPG07dxIPmumlgLsm7DHj8gPgz6Luv8MbNA
                    // &ref=VXwFLOVm

                    // var href = "";
                    // href += "contao?";
                    // href += "&table=tl_content";
                    // href += "do=article";
                    // href += ("&rt=" + obCfg.requTok);
                    // href += "&act=edit";
                    // Status has been saved, now create the new CE
                    window.location.href = '/contao?do=article&table=tl_content&act=create&mode=2&pid=' + obCfg.articleId + '&id=' + obCfg.articleId + '&grix=create&rt=' + obCfg.requTok + '&phid=' + stPhId + '&grixarticle=' + obCfg.articleId;

                    // contao?do=article&grix=create&rt=4oPnd2unpPG07dxIPmumlgLsm7DHj8gPgz6Luv8MbNA&phid=1_0&table=tl_content&act=edit&id=50


                },
                error: function(xhr, textStatus, errorThrown) {
                    // console.log(xhr); 
                    // console.log(textStatus); 
                    // console.log(errorThrown); 
                }
            });

        }

        function insertRow(el) {
            var obCol = getTarget(el);

            var obRow = new GrixRow();
            var obColNew = new GrixCol();
            obColNew.setDefault();
            
            obRow.addCol(obColNew);

            obCol.elements.push(obRow);
            drawGrix();
        }

        // Breite einer Spalte für das aktuelle Gerät (auch geerbt), als Zahl
        function colWidth(obCol) {
            return parseInt(getDeviceValue(obCol, 'width').value, 10) || 12;
        }

        function deleteCol(el) {

            deselect();

            var obRow = getTarget(el, 1);
            var obCol = getTarget(el);

            // console.log(obRow.elements.length);

            // dont delete the last column
            if (obRow.elements.length == 1) return false;

            var arCEsFound = scanForCEs(obCol, []);
            // console.log('arCEsFound: ',arCEsFound);

            var arCols = obRow.elements;
            // console.log('arCols:',arCols);

            // how many units exist before deleting
            var nrUnitsExist = 0;
            for (var i = 0; i < arCols.length; i++) {
                nrUnitsExist += colWidth(arCols[i]);
            }
            // console.log('nrUnitsExist: ',nrUnitsExist);

            // how many units will be subtracted
            var nrUnitsToSubtr = colWidth(obCol);
            // console.log('nrUnitsToSubtr: ',nrUnitsToSubtr);

            // delete the col from the array
            arCols.splice(getIndex(el), 1);

            var nrColsRemain = arCols.length;
            // console.log('nrColsRemain: ',nrColsRemain);

            var nrUnitsRemain = nrUnitsExist - nrUnitsToSubtr;
            // console.log('nrUnitsRemain: ',nrUnitsRemain);

            if (nrUnitsRemain <= 12) {

                var arUnitsConf = [];

                // add the new units-val to each col
                for (i = 0; i < arCols.length; i++) {
                    var obCol = arCols[i];
                    arUnitsConf.push(colWidth(obCol));
                }

                // console.log('stUnitsConf:',stUnitsConf);
                obRow.unitsConf[device] = arUnitsConf.join('-');
            } else {
                obRow.unitsConf[device] = String(colWidth(arCols[0]));

            }

            for (var i = 0; i < arCEsFound.length; i++) {
                var ix = arCEsUsed.indexOf(arCEsFound[i]);
                if (ix > -1) arCEsUsed.splice(ix, 1);
            };
            if (debug) updateDebug();

            drawGrix();

        }



        // general functions


        // ------------------------------------------------------------------
        // Sichtbarkeit von Inhaltselementen (Feld invisible, Anzeigen ab/bis)
        // ------------------------------------------------------------------

        function fmtDate(nrTs) {
            return new Date(nrTs * 1000).toLocaleString(document.documentElement.lang || undefined, { dateStyle: 'short', timeStyle: 'short' });
        }

        // Status aus der versteckten Elementliste (data-invisible, data-start, data-stop):
        // visible, hidden (ausgeblendet), scheduled (noch nicht sichtbar), expired (abgelaufen)
        function ceState(stCeId) {
            var $ce = $('.grix_celist [data-ceid="' + stCeId + '"]').first();
            var ob = {
                invisible: String($ce.attr('data-invisible')) === '1',
                start: parseInt($ce.attr('data-start'), 10) || 0,
                stop: parseInt($ce.attr('data-stop'), 10) || 0,
                state: 'visible',
                text: ''
            };
            var nrNow = Date.now() / 1000;
            if (ob.invisible) {
                ob.state = 'hidden';
                ob.text = t('js_ceHidden');
            } else if (ob.start && ob.start > nrNow) {
                ob.state = 'scheduled';
                ob.text = t('js_ceScheduled').replace('%s', fmtDate(ob.start));
            } else if (ob.stop && ob.stop <= nrNow) {
                ob.state = 'expired';
                ob.text = t('js_ceExpired').replace('%s', fmtDate(ob.stop));
            }
            return ob;
        }

        // Status auch an den Kacheln im Dialog „Inhaltselemente importieren“ zeigen
        function syncLbCeStates() {
            $('.grix__lb-ce').each(function() {
                var obState = ceState(String($(this).data('ceid')));
                $(this).toggleClass('is-invisible', obState.state != 'visible')
                    .find('.grix__lb-ce-state').text(obState.text);
            });
        }

        // Umschalten über Contaos eigenes „Auge“ (act=toggle): Rechte, Versionen und
        // Callbacks bleiben erhalten. Danach den tatsächlichen Stand vom Server holen.
        function toggleCeVisibility(stCeId, $btn) {
            if (!stCeId || $btn.hasClass('is-busy')) return;
            var boBefore = ceState(stCeId).invisible;
            $btn.addClass('is-busy');

            var stUrl = window.location.pathname + '?' + $.param({
                do: 'article',
                table: 'tl_content',
                act: 'toggle',
                field: 'invisible',
                id: stCeId,
                rt: Contao.request_token
            });

            fetch(stUrl, { credentials: 'same-origin', headers: { 'Accept': 'text/html' } })
                .catch(function() {})
                .then(function() {
                    return $.ajax({
                        url: grixUrl('ce-status'),
                        type: 'POST',
                        dataType: 'json',
                        data: { articleId: obCfg.articleId, ids: [stCeId], REQUEST_TOKEN: Contao.request_token }
                    });
                })
                .then(function(data) {
                    var obNew = data && data.data ? data.data[stCeId] : null;
                    if (obNew) {
                        $('.grix_celist [data-ceid="' + stCeId + '"]').attr({
                            'data-invisible': obNew.invisible ? '1' : '0',
                            'data-start': obNew.start,
                            'data-stop': obNew.stop
                        });
                    }
                    drawGrix();
                    syncLbCeStates();
                    if (!obNew || obNew.invisible === boBefore) window.alert(t('js_ceToggleError'));
                }, function() {
                    $btn.removeClass('is-busy');
                    window.alert(t('js_ceToggleError'));
                });
        }

        // ------------------------------------------------------------------
        // Menü „Weitere Aktionen“ eines Inhaltselements (Popover)
        // ------------------------------------------------------------------
        var $ceMenuTrigger = null;

        function ceMenu() {
            var $menu = $('#grix_ce_popup');
            if ($menu.length) return $menu;

            var arItems = [
                ['insert', 'js_ceNewAfter', 'js_insertCeAfter'],
                ['duplicate', 'js_ceDuplicate', 'js_ceDuplicateHint'],
                ['alias', 'js_ceAlias', 'js_ceAliasHint'],
                ['-'],
                ['remove', 'js_ceRemove', 'js_ceRemoveHint'],
                ['delete', 'js_ceDelete', 'js_ceDeleteHint']
            ];
            $menu = $("<div class='grix_ce_popup' id='grix_ce_popup' popover role='menu'></div>").attr('aria-label', t('js_ceMore'));
            arItems.forEach(function(ar) {
                if (ar[0] == '-') {
                    $menu.append("<div class='grix_ce_popup__sep' role='separator'></div>");
                    return;
                }
                $("<button type='button' role='menuitem' class='grix_ce_popup__item'></button>")
                    .addClass('grix_ce_popup__item--' + ar[0])
                    .attr('data-action', ar[0])
                    .attr('title', ar[2] ? t(ar[2]) : '')
                    .text(t(ar[1]))
                    .appendTo($menu);
            });
            $('body').append($menu);

            $menu.on('click', '.grix_ce_popup__item', function(e) {
                e.preventDefault();
                var stAction = $(this).data('action');
                var stPath = $menu.data('path');
                var stCeId = $menu.data('ceid');
                $menu[0].hidePopover();
                ceAction(stAction, stPath, stCeId);
            });

            // Pfeiltasten im Menü
            $menu.on('keydown', function(e) {
                var $items = $menu.find('.grix_ce_popup__item');
                var ix = $items.index(document.activeElement);
                if (e.key == 'ArrowDown') ix = ix < $items.length - 1 ? ix + 1 : 0;
                else if (e.key == 'ArrowUp') ix = ix > 0 ? ix - 1 : $items.length - 1;
                else if (e.key == 'Home') ix = 0;
                else if (e.key == 'End') ix = $items.length - 1;
                else return;
                e.preventDefault();
                $items.eq(ix).trigger('focus');
            });

            // beim Schließen (auch Escape oder Klick daneben) den Fokus zurückgeben
            $menu.on('toggle', function(e) {
                var boOpen = e.originalEvent && e.originalEvent.newState == 'open';
                $menu.toggleClass('is-open', boOpen);
                if ($ceMenuTrigger) $ceMenuTrigger.attr('aria-expanded', boOpen ? 'true' : 'false');
                if (!boOpen && $ceMenuTrigger && $ceMenuTrigger[0].isConnected && $menu[0].contains(document.activeElement) === false) {
                    $ceMenuTrigger.trigger('focus');
                }
            });

            return $menu;
        }

        // ------------------------------------------------------------------
        // Verzögerter Tooltip (statt title), z. B. für „⋯“
        // ------------------------------------------------------------------
        var tipTimer = null;

        function showTipLater($el) {
            hideTip();
            tipTimer = window.setTimeout(function() {
                // nicht, wenn das Menü dieses Buttons offen ist
                if (!$el[0].isConnected || $el.attr('aria-expanded') == 'true') return;
                var $tip = $('#grix_tip');
                if (!$tip.length) $tip = $("<div class='grix_tip' id='grix_tip' role='tooltip'></div>").appendTo('body');
                $tip.text($el.attr('data-grix-tip')).addClass('is-visible');
                var r = $el[0].getBoundingClientRect();
                var nrW = $tip[0].offsetWidth;
                var nrLeft = Math.max(8, Math.min(r.left + r.width / 2 - nrW / 2, window.innerWidth - nrW - 8));
                $tip.css({ left: nrLeft + 'px', top: (r.bottom + 6) + 'px' });
            }, 1200);
        }

        function hideTip() {
            window.clearTimeout(tipTimer);
            $('#grix_tip').removeClass('is-visible');
        }

        function openCeMenu($btn) {
            var $menu = ceMenu();
            var elMenu = $menu[0];
            var $ce = $btn.closest('.x.ce');

            if (elMenu.matches(':popover-open')) {
                elMenu.hidePopover();
                if ($ceMenuTrigger && $ceMenuTrigger[0] === $btn[0]) return;
            }

            $ceMenuTrigger = $btn;
            $menu.data('path', String($ce.data('id'))).data('ceid', String($ce.data('ceid')));

            // Inhaltselement aus einem anderen Artikel (importiert): nicht von hier aus löschen
            $menu.find('.grix_ce_popup__item--delete').prop('hidden', isForeignCE(String($ce.data('ceid'))));
            elMenu.showPopover();

            // unter dem Button, rechtsbündig; am Bildschirmrand zur anderen Seite
            var r = $btn[0].getBoundingClientRect();
            var nrW = elMenu.offsetWidth, nrH = elMenu.offsetHeight;
            var nrLeft = Math.max(8, Math.min(r.right - nrW, window.innerWidth - nrW - 8));
            var nrTop = r.bottom + 4;
            if (nrTop + nrH > window.innerHeight - 8) nrTop = Math.max(8, r.top - nrH - 4);
            $menu.css({ left: nrLeft + 'px', top: nrTop + 'px' });

            $menu.find('.grix_ce_popup__item').first().trigger('focus');

            // beim Scrollen schließen (das Menü ist fest positioniert)
            $(window).off('scroll.grixmenu').one('scroll.grixmenu', function() {
                if (elMenu.matches(':popover-open')) elMenu.hidePopover();
            });
        }

        // gehört das Inhaltselement zu einem anderen Artikel?
        function isForeignCE(stCeId) {
            var nrPid = parseInt($('.grix_celist [data-ceid="' + stCeId + '"]').first().attr('data-pid'), 10) || 0;
            return nrPid > 0 && nrPid != parseInt(obCfg.articleId, 10);
        }

        function ceAction(stAction, stPath, stCeId) {
            var $menuEl = $grix.find(".ce_menu[data-id='" + stPath + "']");
            if (stAction == 'insert') addCE($menuEl);
            if (stAction == 'remove') removeElement($menuEl);
            if (stAction == 'alias') aliasCE(stPath);
            if (stAction == 'duplicate') duplicateCE(stPath, stCeId);
            if (stAction == 'delete') deleteCE(stPath, stCeId);
        }

        // Alias: dasselbe Inhaltselement ein weiteres Mal direkt dahinter einfügen
        function aliasCE(stPath) {
            var obEl = getTarget(stPath);
            var obP = getTarget(stPath, 1);
            obP.elements.splice(getIndex(stPath) + 1, 0, JSON.parse(JSON.stringify(obEl)));
            arCEsUsed.push(String(obEl.id));
            drawGrix();
        }

        // Adresse einer Contao-Aktion für ein Inhaltselement des Artikels
        function contentActionUrl(obParams) {
            return window.location.pathname + '?' + $.param($.extend({ do: 'article', table: 'tl_content', rt: Contao.request_token }, obParams));
        }

        // Duplizieren: echtes neues Inhaltselement über Contaos „Kopieren“ (direkt hinter
        // dem Original), im Raster dahinter einfügen, Raster speichern und neu laden
        function duplicateCE(stPath, stCeId) {
            $grix.addClass('is-busy');
            // Kopie direkt hinter das Original; bei einem Element aus einem anderen
            // Artikel stattdessen in diesen Artikel kopieren
            var obCopy = isForeignCE(stCeId) ? { mode: 2, pid: obCfg.articleId } : { mode: 1, pid: stCeId };
            fetch(contentActionUrl($.extend({ act: 'copy', id: stCeId }, obCopy)), { credentials: 'same-origin' })
                .then(function(res) {
                    // Contao leitet nach dem Kopieren zur Bearbeitung der Kopie weiter (…act=edit&id=NEU)
                    var obUrl = new URL(res.url, window.location.href);
                    var stNewId = obUrl.searchParams.get('act') == 'edit' ? obUrl.searchParams.get('id') : null;
                    if (!res.ok || !stNewId || stNewId == stCeId) throw new Error('copy');

                    var obCopy = JSON.parse(JSON.stringify(getTarget(stPath)));
                    obCopy.id = String(stNewId);
                    getTarget(stPath, 1).elements.splice(getIndex(stPath) + 1, 0, obCopy);
                    arCEsUsed.push(String(stNewId));
                    drawGrix();

                    return $.ajax({
                        url: grixUrl('insert'),
                        type: 'POST',
                        dataType: 'json',
                        data: { grixJs: $('#ctrl_grixJson').val(), articleId: obCfg.articleId, ceId: stNewId, REQUEST_TOKEN: Contao.request_token }
                    });
                })
                .then(function() {
                    // neu laden, damit die Vorschau der Kopie erscheint
                    window.location.reload();
                }, function() {
                    $grix.removeClass('is-busy');
                    window.alert(t('js_ceDuplicateError'));
                });
        }

        // Löschen: Inhaltselement über Contaos „Löschen“ entfernen (lässt sich unter
        // „Wiederherstellen“ zurückholen), alle Vorkommen aus dem Raster nehmen und speichern
        function deleteCE(stPath, stCeId) {
            var stLabel = $('#grixce_' + stCeId).data('label') || '';
            if (!window.confirm(t('js_ceDeleteConfirm').replace('%s', stLabel).replace('%s', stCeId))) return;

            $grix.addClass('is-busy');
            fetch(contentActionUrl({ act: 'delete', id: stCeId }), { credentials: 'same-origin' })
                .catch(function() {})
                .then(function() {
                    return $.ajax({
                        url: grixUrl('ce-status'),
                        type: 'POST',
                        dataType: 'json',
                        data: { articleId: obCfg.articleId, ids: [stCeId], REQUEST_TOKEN: Contao.request_token }
                    });
                })
                .then(function(data) {
                    if (data && data.data && data.data[stCeId]) throw new Error('delete');

                    // alle Vorkommen (auch Aliase) aus dem Raster entfernen
                    (function strip(arEls) {
                        for (var i = arEls.length - 1; i >= 0; i--) {
                            if (arEls[i].type == 'ce' && String(arEls[i].id) == String(stCeId)) arEls.splice(i, 1);
                            else if (arEls[i].elements) strip(arEls[i].elements);
                        }
                    })(obData);
                    arCEsUsed = arCEsUsed.filter(function(id) { return String(id) != String(stCeId); });
                    $('.grix_celist [data-ceid="' + stCeId + '"], .grix__lb-ce[data-ceid="' + stCeId + '"]').remove();
                    deselect();
                    drawGrix();

                    return $.ajax({
                        url: grixUrl('save'),
                        type: 'POST',
                        dataType: 'json',
                        data: { articleId: obCfg.articleId, grixjs: $('#ctrl_grixJson').val(), REQUEST_TOKEN: Contao.request_token }
                    });
                })
                .then(function() {
                    $grix.removeClass('is-busy');
                }, function() {
                    $grix.removeClass('is-busy');
                    window.alert(t('js_ceDeleteError'));
                });
        }

        function editElement(el) {

            // save the current status
            $.ajax({
                url: grixUrl('save'),
                type: 'POST',
                data: {
                    articleId: obCfg.articleId,
                    grixjs: $('#ctrl_grixJson').val(),
                    REQUEST_TOKEN: Contao.request_token
                },
                success: function(data) {
                    // current status has been saved, now edit the CE
                    window.location.href = 'contao?do=article&table=tl_content&act=edit&id=' + getTarget(el).id + '&grix=edit&pid=' + obCfg.articleId + '&rt=' + obCfg.requTok;
                },
                error: function(xhr, textStatus, errorThrown) {
                    alert('ajax error ' + (errorThrown ? errorThrown : xhr.status));
                }
            });
        }

        function removeElement(el) {
            // remove the element, don't delete it permanently
            deselect();
            var id = el.data('id');
            var obCol = getTarget(id, 1);
            var obEl = getTarget(id);
            obCol.elements.splice(getIndex(id), 1);

            var ix = arCEsUsed.indexOf(obEl.id);
            if (ix > -1) arCEsUsed.splice(ix, 1);

            drawGrix();

            if (debug) updateDebug();
        }

        function adjustRow(obRow, obCfgLb) {
            // add the choosen css classes to the row
            obRow.classes = obCfgLb.arClasses;
            // console.log(obRow);
            var arCols = obRow.elements;
            // console.log('arCols: ',arCols);

            for (var dev in obCfgLb.unitsConf) {
                var stConf = String(obCfgLb.unitsConf[dev] === undefined ? '' : obCfgLb.unitsConf[dev]).trim();
                if (stConf === '') continue;
                obRow.unitsConf[dev] = stConf;

                var arConf = stConf.split('-');

                for (var i = 0; i < arCols.length; i++) {
                    var obCol = arCols[i];
                    if (arConf[i] == undefined) {
                        obCol.width[dev] = arConf[0];
                    } else {
                        obCol.width[dev] = arConf[i];
                    }
                };
            }
            drawGrix();
        }

        function adjustCol(obCol, obLbCfg) {

            // add the choosen css classes to the col
            obCol.classes = obLbCfg.arClasses;

            // add the choosen CEs to the col
            for (var i = 0; i < obLbCfg.arCEs.length; i++) {

                var obCE = new GrixCE();
                obCE.id = String(obLbCfg.arCEs[i]);

                obCol.elements.push(obCE);

                arCEsUsed.push(String(obLbCfg.arCEs[i]));
            };

            if (debug) {
                $('#DbgCEsUsedNr').text(arCEsUsed.length);
                $('#DbgCEsUsedArr').text(arCEsUsed.join(','));
            };

            drawGrix();
        }




        function addUi() {


            for (var i = 0; i < arAct.length; i++) {
                $grix.find("[data-id='" + arAct[i] + "']").addClass('active');

                updateInfo(getTarget(arAct[i]));
            }

            $('.x').click(function(e) {
                // Klick, der das Ziehen am Abstand beendet, ändert die Auswahl nicht
                if (boMbDragged) {
                    e.stopPropagation();
                    return;
                }
                var id = String($(this).data('id'));
                var stType;

                if ($(this).hasClass('c')) {
                    stType = 'col';
                };
                if ($(this).hasClass('r')) {
                    stType = 'row';
                }
                if ($(this).hasClass('ce')) {
                    stType = 'ce';
                }

                // dont add elements with a different type to the selection
                if (arAct.length > 0 && e.shiftKey) {
                    if (getTarget(arAct[0]).type != stType) {
                        return false;
                    };
                };

                var index = $.inArray(id, arAct);

                if (index >= 0) {
                    // the element is already selected, remove it from selection
                    arAct.splice(index, 1);
                } else {
                    // select the element
                    e.shiftKey ? arAct.push(id) : arAct = [id];
                    updateInfo(getTarget($(this)));
                }

                $grix.removeClass('act_row act_col act_ce')
                if (arAct.length > 0) {
                    $grix.addClass('act_' + stType)
                } else {
                    $('.info').text('');
                }

                $('.x').removeClass('active');
                for (var i = 0; i < arAct.length; i++) {
                    $grix.find("[data-id='" + arAct[i] + "']").addClass('active');
                }

                // console.log('arAct: ',arAct);
                e.stopPropagation();
            });




            initMarginDrag();

            $(".c_content").sortable({
                connectWith: ".c_content",
                forcePlaceholderSize: true,
                placeholder: "ui-state-highlight",
                addClasses: false,
                cancel: 'input,textarea,button,select,option,.grix_mb__handle',
                // Platz nach der Mausposition bestimmen (springt weniger als nach Überlappung)
                tolerance: 'pointer',
                cursor: 'grabbing',
                // Platzhalter so groß wie das gezogene Element (Inhaltselement oder Reihe)
                start: function(event, ui) {
                    ui.placeholder.css({
                        width: ui.item.outerWidth(),
                        height: ui.item.outerHeight()
                    });
                },
                // Spalte hervorheben, in die das Element eingefügt würde
                over: function() {
                    $grix.find('.c_inner.is-drop-target').removeClass('is-drop-target');
                    $(this).closest('.c_inner').addClass('is-drop-target');
                },
                out: function() {
                    $(this).closest('.c_inner').removeClass('is-drop-target');
                },
                deactivate: function() {
                    $grix.find('.c_inner.is-drop-target').removeClass('is-drop-target');
                },
                // Nach dem Verschieben (in derselben oder in eine andere Spalte) die Daten
                // anpassen: Ziel-Spalte zuerst ermitteln (Objekt, nicht Pfad – der Pfad kann sich
                // durch das Entfernen verschieben), dann aus der Ausgangsspalte entfernen und an
                // der neuen Position einfügen. Die neue Position im DOM (index()) entspricht dem
                // Index im Ziel-Array, nachdem das Element aus der Ausgangsspalte entfernt wurde.
                stop: function(event, ui) {
                    var $elItem = $(ui.item);

                    // Zielspalte = Spalte, in der das Element jetzt im DOM steht
                    var stTColId = String($elItem.closest('.c_content').siblings('.c_menu').data('id'));

                    var obOCol = getTarget($elItem, 1);
                    var nrIOrig = getIndex($elItem);
                    var obTCol = getTarget(stTColId);
                    var nrITarget = $elItem.index();

                    var obEl = obOCol.elements.splice(nrIOrig, 1)[0];
                    if (obEl) obTCol.elements.splice(nrITarget, 0, obEl);

                    drawGrix();
                }
            });

            $('.c_content').disableSelection();


            // row menu

            $('.ins_col').click(function(e) {
                insertCol($(this).parent());
                e.preventDefault();
                e.stopPropagation();
            })

            $('.add_row').click(function(e) {
                addRow($(this).parent());
                e.preventDefault();
                e.stopPropagation();
            })

            $('.hmi_sc').click(function(e) {
                splitCol($(this).parent().parent().parent(), $(this).data("units"));
                e.preventDefault();
                e.stopPropagation();
            })

            $('.reorder').click(function(e) {
                reorderRow($(this).parent(), $(this).data('dir'));
                e.preventDefault();
                e.stopPropagation();
            })

            $('.del_row').click(function(e) {
                deleteRow($(this).parent());
                e.preventDefault();
                e.stopPropagation();
            })


            // column menu

            $('.add_ce').click(function(e) {
                addCE($(this).parent());
                e.preventDefault();
                e.stopPropagation();
            })

            $('.ins_row').click(function(e) {
                insertRow($(this).parent());
                e.preventDefault();
                e.stopPropagation();
            })

            $('.adj_row').click(function(e) {
                obCfg.grixLightbox.activate({
                    'obTarget': getTarget($(this).parent()),
                    'callBackFunction': adjustRow,
                    'title': t('js_configureRow')
                });
                e.preventDefault();
                e.stopPropagation();
            })

            // Kacheln aus einem anderen Artikel geladen: deren Status zeigen
            $(document).off('grix:lb-ces-loaded.grix').on('grix:lb-ces-loaded.grix', syncLbCeStates);

            $('.adj_col').click(function(e) {
                syncLbCeStates();
                obCfg.grixLightbox.activate({
                    'obTarget': getTarget($(this).parent()),
                    'callBackFunction': adjustCol,
                    'title': t('js_configureCol'),
                    // IDs aller Inhaltselemente, die schon im Raster stehen
                    'arUsedCEs': scanForCEs({ elements: obData }, [])
                });
                e.preventDefault();
                e.stopPropagation();
            })

            $('.del_col').click(function(e) {
                // console.log('del');
                deleteCol($(this).parent());
                e.preventDefault();
                e.stopPropagation();
            })



            // general

            // Menü „Weitere Aktionen“ eines Inhaltselements
            $('.more_ele').click(function(e) {
                e.preventDefault();
                e.stopPropagation();
                hideTip();
                openCeMenu($(this));
            })

            // verzögerter Tooltip für „⋯“ – erscheint nicht, wenn man gleich klickt
            $('[data-grix-tip]')
                .on('mouseenter', function() { showTipLater($(this)); })
                .on('mouseleave pointerdown', hideTip);

            // Inhaltselement ein-/ausblenden (wirkt sofort, wie das Auge in der Contao-Liste)
            $('.tog_ele').click(function(e) {
                e.preventDefault();
                e.stopPropagation();
                toggleCeVisibility(String($(this).closest('.x.ce').data('ceid')), $(this));
            })

            $('.edi_ele').click(function(e) {
                editElement($(this).parent());
                e.preventDefault();
                e.stopPropagation();
            })

            $('.ins_ele').click(function(e) {
                addCE($(this).parent());
                e.preventDefault();
                e.stopPropagation();
            })

            $('.del_ele').click(function(e) {
                removeElement($(this).parent());
                e.preventDefault();
                e.stopPropagation();
            })



        }


        function checkIcon(el) {
            var stConf = el.unitsConf[device];
            if (arConfDefault.indexOf(stConf) < 0) stConf = 'unknown';
            return "bundles/georgpreisslcontaogrix/img/col-icons/col-icon-" + stConf + ".svg";
        }


        // Text für HTML escapen
        function escHtml(st) {
            return String(st).replace(/[&<>"']/g, function(c) {
                return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
            });
        }

        // Beschriftung einer Reihe, z. B. „Reihe · 8-4“ (Aufteilung des aktuellen Ausgabegeräts)
        function rowLabel(obRow) {
            var stConf = getDeviceValue(obRow, 'unitsConf').value;
            return t('js_row') + (stConf ? ' · ' + stConf : '');
        }

        // Beschriftung einer Spalte, z. B. „Spalte · 6“. Die Breite wird wie bei Bootstrap
        // vom kleinsten Gerät nach oben vererbt, solange für ein Gerät nichts gesetzt ist.
        function colLabel(obCol) {
            var stW = '';
            for (var i = 0; i < arDevices.length; i++) {
                if (obCol.width && obCol.width[arDevices[i]]) stW = obCol.width[arDevices[i]];
                if (arDevices[i] == device) break;
            }
            return t('js_col') + (stW ? ' · ' + stW : '');
        }

        function createBeHtmlCode(arEls, level, id) {
            level++;
            var html = "";
            var nrElsY = arEls.length;
            // einzige Reihe der obersten Ebene (level ist hier schon erhöht: oberste Ebene = 1)
            const stRowSingle = (nrElsY == 1 && level == 1 ? " single_row" : "");
            // console.log('arEls:',arEls);

            for (var y = 0; y < nrElsY; y++) {
                var obEl = arEls[y];

                // lets build a row
                if (obEl.type == 'row') {
                    var idx = (id == '' ? y : id + "_" + y);

                    var stRowMenu = "<div class='menu r_menu cf' data-id='" + idx + "' data-type='row' >\
									<span class='grix_lbl grix_lbl--row'>" + escHtml(rowLabel(obEl)) + "</span>\
									<a class='btn ins_col' data-type='row' title='" + escHtml(t('js_insertColRight')) + "' ></a>\
									<a class='btn add_row' data-type='row' title='" + escHtml(t('js_addRowBelow')) + "' ></a>\
									<a class='btn adj_row' title='" + escHtml(t('js_configureRow')) + "' ></a>\
									<div class='btn split_col' style='background-image:url(" + checkIcon(obEl) + ")' >\
										<div class='h_menu h_menu_split_col'>\
											<a class='btn hmi_sc' data-units='12' ></a>\
											<a class='btn hmi_sc' data-units='6-6' ></a>\
											<a class='btn hmi_sc' data-units='3-3-3-3' ></a>\
											<a class='btn hmi_sc' data-units='3-9' ></a>\
											<a class='btn hmi_sc' data-units='9-3' ></a>\
											<a class='btn hmi_sc' data-units='3-3-6' ></a>\
											<a class='btn hmi_sc' data-units='6-3-3' ></a>\
											<a class='btn hmi_sc' data-units='3-6-3' ></a>\
											<a class='btn hmi_sc' data-units='4-4-4' ></a>\
											<a class='btn hmi_sc' data-units='4-8' ></a>\
											<a class='btn hmi_sc' data-units='8-4' ></a>\
										</div>\
									</div>\
									<a class='btn reorder' data-dir='up' title='" + escHtml(t('js_moveRowUp')) + "' ></a>\
									<a class='btn reorder' data-dir='down' title='" + escHtml(t('js_moveRowDown')) + "' ></a>\
									<a class='btn del_row' title='" + escHtml(t('js_deleteRow')) + "' ></a>\
									<span class='db_info db_id'>" + idx + "</span>\
								</div>";

                    var obRowMb = marginBand(obEl);
                    html += "<div class='x r" + stRowSingle + (obRowMb.h ? " has-mb" : "") + "' data-id='" + idx + "'" + (obRowMb.h ? " style='--grix-mb-h:" + obRowMb.h + "px'" : "") + " >" + stRowMenu + "\
								<div class='r_content'>";

                    if (obEl.elements) {
                        // lets build some cols
                        var arCols = obEl.elements;
                        var nrEls = arCols.length;
                        var stColSingle = (nrEls == 1 ? " single_col" : "");

                        for (var x = 0; x < nrEls; x++) {
                            var obCol = arCols[x];
                            var stNewId = (id == '' ? y + "_" + x : id + "_" + y + "_" + x);
                            var stClass = "x c l" + level + stColSingle;

                            // Bootstrap-Klassen (Breite, Versatz, Reihenfolge)
                            stClass += ' ' + grixColClasses(obCol);

                            html += "<div class='" + stClass + "' data-id='" + stNewId + "' >\
										<div class='c_inner'>\
                                            <div class='c_content'>";

                            if (obCol.elements && obCol.elements.length > 0) {
                                html += createBeHtmlCode(obCol.elements, level, stNewId);
                            }

                            html += "</div>\
										<div class='menu c_menu cf' data-id='" + stNewId + "' data-type='col' >\
											<span class='grix_lbl grix_lbl--col'>" + escHtml(colLabel(obCol)) + "</span>\
											<a class='btn ins_row' title='" + escHtml(t('js_insertRowIntoCol')) + "' ></a>\
											<a class='btn add_ce' title='" + escHtml(t('js_addCeToCol')) + "' ></a>\
											<a class='btn adj_col' title='" + escHtml(t('js_configureCol')) + "' ></a>\
											<a class='btn del_col' title='" + escHtml(t('js_deleteCol')) + "' ></a>\
											<span class='db_info db_id'>" + stNewId + "</span>\
											<span class='db_info db_level'>" + level + "</span>\
										</div>\
                                    </div>" + marginBand(obCol).html + "\
                                </div>";
                        }
                    }

                    html += "</div>";
                    html += obRowMb.html;
                    html += "</div>";
                }

                // lets build a content-element
                if (obEl.type == "ce") {
                    var stNewId = (id == '' ? y : id + "_" + y);
                    var stCeHtml = $('#grixce_' + obEl.id).html();
                    var obState = ceState(obEl.id);
                    var stClass = "x ce" + (obState.state != 'visible' ? " is-" + obState.state : "");

                    html += "<div class='" + stClass + "' data-id='" + stNewId + "' data-ceid='" + escHtml(String(obEl.id)) + "' >\
								<div class='ce_content'>\
								<div class='menu ce_menu cf' data-id='" + stNewId + "' >\
									<span class='grix_lbl grix_lbl--ce'>" + escHtml($('#grixce_' + obEl.id).data('label') || '') + "</span>" +
									((obCeCount[String(obEl.id)] || 0) > 1 ? "<span class='grix_ce_alias' title='" + escHtml(t('js_ceAliasCount').replace('%s', obCeCount[String(obEl.id)])) + "'>" + obCeCount[String(obEl.id)] + "×</span>" : "") + "\
									<a class='btn edi_ele' title='" + escHtml(t('js_editCe')) + "' ></a>\
									<a class='btn tog_ele" + (obState.invisible ? " is-off" : "") + "' role='button' aria-pressed='" + (obState.invisible ? "false" : "true") + "' title='" + escHtml(t(obState.invisible ? 'js_ceShow' : 'js_ceHide')) + "' ></a>\
									<button type='button' class='btn more_ele' aria-haspopup='menu' aria-expanded='false' aria-controls='grix_ce_popup' data-grix-tip='" + escHtml(t('js_ceMore')) + "' aria-label='" + escHtml(t('js_ceMore')) + "'></button>\
									<span class='db_info db_id'>" + stNewId + "</span>\
								</div>\
								<div class='ce_content-el'>" + stCeHtml + "</div>" +
								(obState.text ? "<div class='grix_ce_state' title='" + escHtml(obState.text) + "'>" + escHtml(obState.text) + "</div>" : "") + "\
								</div>";
                    html += marginBand(obEl).html;
                    html +=	"</div>";

                }

            }
            return html;
        }


        function createFeHtmlCode(arEls, level, id) {

            level++;
            var html = "";

            for (var y = 0; y < arEls.length; y++) {
                var obEl = arEls[y];
                var stClassCust = obEl.classes ? " " + obEl.classes.join(" ") : "";
                stClassCust = createFeMargin(obEl, stClassCust);

                // lets build a row
                if (obEl.type == "row") {
                    html += "<div class='row" + stClassCust + "' >";

                    // lets build cols
                    if (obEl.elements) {

                        var arCols = obEl.elements;

                        for (var x = 0; x < arCols.length; x++) {
                            var obCol = arCols[x];
                            // console.log(obCol);
                            // var testCol = new GrixCol(obCol);
                            // var emp = new Employee(obCol);
                            // console.log(xCol);
                            var stNewId = (id == "" ? y + "-" + x : id + "-" + y + "-" + x);
                            var stClass = "col";
                            stClass = createFeMargin(obCol, stClass);

                            // Bootstrap-Klassen (Breite, Versatz, Reihenfolge)
                            stClass += ' ' + grixColClasses(obCol);

                            // Add the classes selected by the user
                            stClass = obCol.classes ? stClass + " " + obCol.classes.join(" ") : stClass;

                            html += "<div class='" + stClass + "' id='el-" + stNewId + "' >";
                            if (obCol.elements) {
                                html += createFeHtmlCode(obCol.elements, level, stNewId);
                            }
                            html += "</div>";
                        }
                    }

                    var stNewId = (id == '' ? y : id + "-" + y);

                    html += "</div>";
                }

                // lets build a content-element
                if (obEl.type == "ce") {
                    var stNewId = (id == "" ? y : id + "-" + y);
                    var stClass = "ce";
                    stClass = createFeMargin(obEl, stClass);

                    html += "<div class='"+stClass+"' id='el-"+stNewId+"' >";
                    html += "{{insert_content::" + obEl.id + "}}";
                    html += "</div>";
                }
            }
            return html;
        }



        // ------------------------------------------------------------------
        // Abstand unterhalb (margin-bottom) im Backend
        // ------------------------------------------------------------------

        // Anzeige in der Werkzeugleiste
        function propInfo(prop, v) {
            if (v === '' || v === undefined || v === null) return '';
            if (prop == 'margin') return String(v).toUpperCase();
            if (prop == 'order' && v == 'first') return t('js_orderFirst');
            if (prop == 'order' && v == 'last') return t('js_orderLast');
            return v;
        }

        // Werte des markierten Elements in der Werkzeugleiste (Feld zwischen – und +);
        // ein geerbter Wert erscheint blasser
        function updateInfo(obEl) {
            for (var i = 0; i < arBootProps.length; i++) {
                var prop = arBootProps[i];
                var ob = getDeviceValue(obEl, prop);
                $('.info_' + prop).text(propInfo(prop, ob.value))
                    .closest('.grix_value').toggleClass('is-inherited', ob.inherited);
            }
        }

        // Abstand eines Elements für das aktuelle Gerät; ohne eigenen Wert der des
        // nächstkleineren Geräts (wie im Frontend)
        function getMargin(el) {
            return getDeviceValue(el, 'margin');
        }

        // Wert einer Eigenschaft (width, offset, …, margin) für das aktuelle Gerät,
        // sonst geerbt vom nächstkleineren Gerät (mobile first wie Bootstrap)
        function getDeviceValue(el, prop) {
            var ob = { value: '', from: '', inherited: false };
            if (!el || !el[prop]) return ob;
            for (var z = 0; z < arDevices.length; z++) {
                var v = el[prop][arDevices[z]];
                if (v !== '' && v !== undefined && v !== null) {
                    ob.value = String(v);
                    ob.from = arDevices[z];
                }
                if (arDevices[z] == device) break;
            }
            ob.inherited = ob.value !== '' && ob.from != device;
            return ob;
        }

        // Höhe der Anzeige: wächst mit der Stufe, verkleinert (10 px je rem)
        function mbHeight(stV) {
            return stV === '0' ? 12 : Math.round(12 + (GRIX_MB_REM[stV] || 0) * 10);
        }

        function deviceName(stDev) {
            return t('device' + stDev.charAt(0).toUpperCase() + stDev.slice(1));
        }

        function fmtRem(nr) {
            return nr.toLocaleString(document.documentElement.lang || undefined) + ' rem';
        }

        // schraffierte Fläche unter einem Element; { html, h }
        function marginBand(el) {
            var ob = getMargin(el);
            // nichts gesetzt oder geerbtes 0: keine Anzeige
            if (ob.value === '' || (ob.value === '0' && ob.inherited)) return { html: '', h: 0 };

            var nrH = mbHeight(ob.value);
            var stLabel = '↓ ' + propInfo('margin', ob.value);
            var stTitle = t('js_marginTitle').replace('%s', propInfo('margin', ob.value) + ' (' + fmtRem(GRIX_MB_REM[ob.value] || 0) + ')');
            if (ob.inherited) {
                stLabel += ' · ' + t('js_marginFrom').replace('%s', deviceName(ob.from));
                stTitle += ' – ' + t('js_marginInherited').replace('%s', deviceName(ob.from));
            }
            stTitle += '\n' + t('js_marginDrag');

            var stClass = 'grix_mb' + (ob.inherited ? ' grix_mb--inherited' : '') + (ob.value === '0' ? ' grix_mb--zero' : '');
            return {
                h: nrH,
                html: "<div class='" + stClass + "' style='height:" + nrH + "px' title='" + escHtml(stTitle) + "' data-value='" + escHtml(ob.value) + "'>"
                    + "<span class='grix_mb__lbl'>" + escHtml(stLabel) + "</span>"
                    + "<span class='grix_mb__handle'></span>"
                    + "</div>"
            };
        }

        // Abstand durch Ziehen am unteren Rand ändern; übernommen wird beim Loslassen
        var boMbDragged = false;

        function initMarginDrag() {
            $grix.find('.grix_mb__handle').on('pointerdown', function(e) {
                if (e.button !== undefined && e.button !== 0) return;
                e.preventDefault();
                e.stopPropagation();

                var $band = $(this).closest('.grix_mb');
                var $el = $band.parent('.x');
                var obEl = getTarget($el);
                var $lbl = $band.find('.grix_mb__lbl');
                var nrStartY = e.clientY;
                var stStart = getMargin(obEl).value;
                var nrStartH = mbHeight(stStart);
                var stNew = stStart;

                $band.addClass('is-dragging').removeClass('grix_mb--inherited grix_mb--zero');
                $body.addClass('grix-mb-dragging');

                $(document).on('pointermove.grixmb', function(ev) {
                    var nrH = nrStartH + (ev.clientY - nrStartY);
                    var stBest = GRIX_MB_STEPS[0], nrDiff = Infinity;
                    for (var i = 0; i < GRIX_MB_STEPS.length; i++) {
                        var d = Math.abs(mbHeight(GRIX_MB_STEPS[i]) - nrH);
                        if (d < nrDiff) { nrDiff = d; stBest = GRIX_MB_STEPS[i]; }
                    }
                    if (stBest !== stNew) {
                        stNew = stBest;
                        $band.css('height', mbHeight(stNew) + 'px');
                        $lbl.text('↓ ' + propInfo('margin', stNew));
                        if ($el.hasClass('r')) $el[0].style.setProperty('--grix-mb-h', mbHeight(stNew) + 'px');
                    }
                }).on('pointerup.grixmb pointercancel.grixmb', function(ev) {
                    $(document).off('.grixmb');
                    $body.removeClass('grix-mb-dragging');
                    boMbDragged = true;
                    setTimeout(function() { boMbDragged = false; }, 0);

                    if (ev.type == 'pointerup' && stNew !== stStart) {
                        obEl.margin[device] = stNew;
                    }
                    drawGrix();
                });
            });
        }

        function createFeMargin(el, cl) {
            for (var dev in el.margin) {
                var stV = grixMbValue(el.margin[dev]);
                if (stV !== "") {
                    cl += " mb-" + dev + "-" + stV;
                }
            }
            return cl;
        }

        function drawGrix() {
            // wie oft steht jedes Inhaltselement im Raster (mehrfach = Alias)
            obCeCount = {};
            scanForCEs({ elements: obData }, []).forEach(function(id) {
                obCeCount[String(id)] = (obCeCount[String(id)] || 0) + 1;
            });

            var stHtmlBe = createBeHtmlCode(obData, 0, '');
            var stHtmlFe = createFeHtmlCode(obData, 0, '');
            var stJson = JSON.stringify(obData);

            // show the grid in the backend
            $('.grix_grid').html(stHtmlBe);

            // fill the backend form inputs
            $('#ctrl_grixHtmlFrontend').val(stHtmlFe);
            $('#ctrl_grixJson').val(stJson);

            addUi();

            if (debug) {
                $body.addClass('grix_debug');
                var stJsonBeautyfied = JSON.stringify(obData, null, "\t");
                stJsonBeautyfied = syntaxHighlight(stJsonBeautyfied);
                $('.grix__debuginfo-data').html(stJsonBeautyfied);
            };

        }


        function syntaxHighlight(json) {
            if (typeof json != 'string') {
                json = JSON.stringify(json, undefined, 2);
            }
            json = json.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            return json.replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g, function(match) {
                var cls = 'number';
                if (/^"/.test(match)) {
                    if (/:$/.test(match)) {
                        cls = 'key';
                    } else {
                        cls = 'string';
                    }
                } else if (/true|false/.test(match)) {
                    cls = 'boolean';
                } else if (/null/.test(match)) {
                    cls = 'null';
                }
                return '<span class="' + cls + '">' + match + '</span>';
            });
        }


    }


    // ------------------------------------------------------------------
    // Start (Turbo-kompatibel)
    //
    // Das Contao-Backend wechselt Seiten per Turbo, ohne Neuladen. Dabei
    // gibt es kein DOMContentLoaded, und neue <head>-Skripte laden asynchron.
    // Deshalb startet Grix über einen Handshake:
    //  - Das Template legt window.grixPageConfig an und ruft grixBoot() auf,
    //    falls grix.js schon geladen ist (normaler Aufruf, erneuter Turbo-Besuch).
    //  - Ist grix.js noch nicht geladen (erster Turbo-Besuch), ruft grix.js
    //    grixBoot() am Dateiende selbst auf.
    // grixBoot() verbraucht die Konfiguration, ein doppelter Start ist so ausgeschlossen.
    // ------------------------------------------------------------------

    window.grixBoot = function() {

        // bei normalem Seitenaufruf auf das fertige DOM warten
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', window.grixBoot, { once: true });
            return;
        }

        var obPage = window.grixPageConfig;

        // nur auf einer Grix-Seite mit (noch nicht verbrauchter) Konfiguration starten
        if (!obPage || !document.querySelector('.grix')) return;
        window.grixPageConfig = null;

        // Reste eines vorherigen Grix-Besuchs entfernen
        cleanup();

        // create a GrixLightbox instance
        var grixLightbox = new GrixLightbox();
        grixLightbox.bindEvents();

        // start from scratch if the JSON string is empty
        var stData = obPage.data;
        if (stData == '') {
            var obRow = new GrixRow();
            var obCol = new GrixCol();
            obCol.setDefault();
            obRow.addCol(obCol);
            stData = "[" + JSON.stringify(obRow) + "]";
        }

        // fehlende Eigenschaften ergänzen (repariert auch früher gespeicherte Daten)
        var obData = normalizeGrixData(JSON.parse(stData));

        // assembling the configuration object
        var obCfg = {
            articleId: obPage.articleId,
            data: obData,
            CEsUsed: obPage.CEsUsed,
            grixLightbox: grixLightbox,
            requTok: obPage.requTok,
            lang: obPage.lang || {}
        };

        // create a Grix instance
        var grix = new Grix(obCfg);
        grix.init();

        initFixedMenu();
    };


    // Ergänzt fehlende Eigenschaften von Zeilen, Spalten und Inhaltselementen.
    // Früher wurde die erste Spalte eines leeren Grids ohne setDefault() angelegt;
    // solche Spalten ohne width/offset/push/pull/classes stecken evtl. noch in
    // gespeicherten Artikeln und führen sonst zu Fehlern beim Anklicken.
    function normalizeGrixData(arElements) {
        if (!Array.isArray(arElements)) return [];

        var arDev = GRIX_DEVICES;

        function fillDevices(obEl, prop, obDefault) {
            if (!obEl[prop] || typeof obEl[prop] != 'object' || Array.isArray(obEl[prop])) obEl[prop] = {};
            for (var i = 0; i < arDev.length; i++) {
                if (obEl[prop][arDev[i]] === undefined) obEl[prop][arDev[i]] = obDefault[arDev[i]];
            }
        }

        var obEmpty = { xs: '', sm: '', md: '', lg: '', xl: '', xxl: '' };

        function normalize(obEl) {
            if (!obEl || typeof obEl != 'object') return obEl;

            fillDevices(obEl, 'margin', obEmpty);
            for (var d = 0; d < arDev.length; d++) {
                obEl.margin[arDev[d]] = grixMbValue(obEl.margin[arDev[d]]);
            }

            // classes muss ein Array sein (Lightbox und drawGrix arbeiten damit)
            if (!Array.isArray(obEl.classes)) {
                obEl.classes = typeof obEl.classes == 'string' ? obEl.classes.split(' ').filter(Boolean) : [];
            }

            if (obEl.type == 'row') {
                // neue Geräte (xl, xxl) ohne eigenen Wert: erben vom kleineren Gerät
                fillDevices(obEl, 'unitsConf', { xs: '12', sm: '12', md: '12', lg: '12', xl: '', xxl: '' });
            }

            if (obEl.type == 'col') {
                fillDevices(obEl, 'width', { xs: '12', sm: '', md: '', lg: '', xl: '', xxl: '' });
                fillDevices(obEl, 'offset', obEmpty);
                fillDevices(obEl, 'order', obEmpty);
                // push/pull (Bootstrap 3) werden von der Datenbank-Umstellung in eine
                // Reihenfolge umgerechnet und bleiben bis dahin unverändert erhalten
            }

            if (obEl.type == 'row' || obEl.type == 'col') {
                if (!Array.isArray(obEl.elements)) obEl.elements = [];
                normalizeList(obEl.elements);
            }

            return obEl;
        }

        // Reparatur: Durch einen Fehler beim „Inhaltselement danach einfügen“ konnten
        // Inhaltselemente IN einem anderen Inhaltselement landen (unsichtbar). Solche
        // Elemente werden wieder direkt hinter ihr Inhaltselement geholt.
        function normalizeList(arList) {
            for (var i = 0; i < arList.length; i++) {
                var obEl = arList[i];
                if (obEl && obEl.type == 'ce' && obEl.elements !== undefined) {
                    var arNested = Array.isArray(obEl.elements) ? obEl.elements : [];
                    delete obEl.elements;
                    Array.prototype.splice.apply(arList, [i + 1, 0].concat(arNested));
                }
                normalize(obEl);
            }
        }

        normalizeList(arElements);
        return arElements;
    }


    // fix the Grix menu at the top when scrolling
    function initFixedMenu() {
        var $grixMenu = $('.grix_menu');
        if (!$grixMenu.length) return;

        var nrGxMnSwitch = $grixMenu.offset().top;
        var nrGxMnLeft = $grixMenu.offset().left;
        var nrGxMnWidth = $grixMenu.outerWidth();

        $(window).off('scroll.grix').on('scroll.grix', function() {
            var st = $(window).scrollTop();
            if (st > nrGxMnSwitch) {
                $grixMenu.addClass('fixed');
                $grixMenu.css({
                    left: nrGxMnLeft,
                    width: nrGxMnWidth
                });
            } else {
                $grixMenu.removeClass('fixed');
                $grixMenu.removeAttr('style');
            }
        });
    }


    // globale Handler (document/window) entfernen, damit z.B. die Grix-Tastenkürzel
    // nach dem Verlassen der Grix-Ansicht nicht auf anderen Backend-Seiten weiterlaufen
    function cleanup() {
        $(document).off('.grix');
        $(window).off('.grix').off('.grixmenu');
    }

    // bevor Turbo eine neue Seite rendert, aufräumen
    document.addEventListener('turbo:before-render', cleanup);

    // erster Turbo-Besuch: das Template-Skript lief schon, bevor grix.js geladen war
    window.grixBoot();


})(jQuery);
