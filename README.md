# Grix – ein Bootstrap-Sitebuilder für Contao

Grix vereinfacht das Erstellen und Bearbeiten von rasterbasierten Seiteninhalten in Contao. Artikel werden im Backend in einer Raster-Ansicht aus Reihen, Spalten und Inhaltselementen bearbeitet; im Frontend gibt Grix dafür Markup für das Grid von Bootstrap 5.3 aus.

![screen1](https://user-images.githubusercontent.com/4385048/103889062-1336f100-50e6-11eb-8844-925954f57a4e.png)
*Grix im Bearbeitungsmodus*

![screen2](https://user-images.githubusercontent.com/4385048/103889097-23e76700-50e6-11eb-9dbd-29688838b3d2.png)
*Grix in der Vorschau*


## Inhalt

- [Funktionen](#funktionen)
- [Voraussetzungen und Installation](#voraussetzungen-und-installation)
- [Grix für einen Artikel verwenden](#grix-für-einen-artikel-verwenden)
- [Der Grix-Editor](#der-grix-editor)
- [Elemente auswählen und Eigenschaften ändern](#elemente-auswählen-und-eigenschaften-ändern)
- [Ausgabegeräte (Breakpoints)](#ausgabegeräte-breakpoints)
- [Abstand unterhalb](#abstand-unterhalb)
- [Die Menüs von Reihen, Spalten und Inhaltselementen](#die-menüs-von-reihen-spalten-und-inhaltselementen)
- [Konfigurieren: Spaltenaufteilung, CSS-Stile, Inhaltselemente importieren](#konfigurieren-spaltenaufteilung-css-stile-inhaltselemente-importieren)
- [Inhaltselemente anlegen, bearbeiten und verschieben](#inhaltselemente-anlegen-bearbeiten-und-verschieben)
- [Grix-Templates](#grix-templates)
- [Frontend-Vorschau](#frontend-vorschau)
- [Speichern und Zurücksetzen](#speichern-und-zurücksetzen)
- [Tastaturkürzel](#tastaturkürzel)
- [Backend-Bereich „Grix“ und Benutzerrechte](#backend-bereich-grix-und-benutzerrechte)
- [Frontend-Ausgabe und CSS](#frontend-ausgabe-und-css)
- [Update von älteren Versionen](#update-von-älteren-versionen)
- [Technische Hinweise](#technische-hinweise)


## Funktionen

* Inhaltselemente werden auch im Backend in der Raster-Ansicht angezeigt
* Reihen und Spalten lassen sich beliebig ineinander verschachteln
* Breite, Versatz, Reihenfolge und Abstand unterhalb sind mit wenigen Klicks einstellbar – getrennt für die sechs Breakpoints von Bootstrap 5
* Inhaltselemente können per Drag & Drop zwischen Spalten und Reihen verschoben werden
* Bereits erstellte Inhaltselemente des Artikels können in eine Spalte importiert werden
* Reihen und Spalten können eigene CSS-Stile (CSS-Klassen) erhalten
* **Grix-Templates:** Spaltenraster speichern und in andere Artikel einfügen
* **Frontend-Vorschau** direkt im Editor – auch für den noch nicht gespeicherten Stand und in der Breite des gewählten Ausgabegeräts
* Sichtbarer, maßstäblich verkleinerter **Abstand unterhalb** mit fester Abstufung (0 bis 4XL)
* Eigener Backend-Bereich „Grix“ für Templates und CSS-Stile
* Hell- und Dunkelmodus des Contao-Backends werden unterstützt
* Deutsch und Englisch


## Voraussetzungen und Installation

* Contao 5 (entwickelt und getestet mit Contao 5.7)
* PHP 8.1 oder höher

Installation über den Contao Manager oder per Composer:

```bash
composer require georgpreissl/contao-grix-bundle
```

Danach die Datenbank aktualisieren und den Cache leeren:

```bash
vendor/bin/contao-console contao:migrate
vendor/bin/contao-console cache:clear
```

`contao:migrate` legt die Grix-Tabellen und -Felder an und stellt bei einem Update auch bestehende Daten um (siehe [Abstand unterhalb](#abstand-unterhalb)). Nach einem Update ist es daher immer auszuführen.


## Grix für einen Artikel verwenden

1. In den Einstellungen des Artikels die Checkbox **„Grix aktivieren“** setzen.
2. In der Artikelliste ist das Grix-Icon („Artikel mit Grix bearbeiten“) danach aktiv – vorher ist es ausgegraut. Ein Klick darauf öffnet den Grix-Editor.
3. Damit das Raster im Frontend korrekt dargestellt wird, braucht die Seite die passenden Grid-Klassen. Am einfachsten in den Einstellungen des Seitenlayouts unter „Grix Sitebuilder“ die Checkbox **„Grix-Grid-CSS-Datei laden“** aktivieren (siehe [Frontend-Ausgabe und CSS](#frontend-ausgabe-und-css)).

Solange Grix für einen Artikel aktiv ist, gibt der Artikel im Frontend genau die Inhaltselemente aus, die im Raster platziert sind. Inhaltselemente, die zwar zum Artikel gehören, aber nicht im Raster stehen, werden nicht ausgegeben.

Wird Grix in den Artikel-Einstellungen wieder deaktiviert, gibt der Artikel seine Inhaltselemente wieder wie gewohnt aus (in der Reihenfolge der Contao-Elementliste). Das Raster bleibt gespeichert und steht beim erneuten Aktivieren wieder zur Verfügung.


## Der Grix-Editor

Der Editor besteht aus der **Werkzeugleiste** oben und dem **Raster** darunter.

Im Raster sind die drei Ebenen deutlich unterschieden:

* **Reihen** – Fläche mit Kopfzeile, z. B. „Reihe · 6-6“ (Spaltenaufteilung für das gewählte Ausgabegerät)
* **Spalten** – gestrichelter Rahmen mit Fußzeile, z. B. „Spalte · 6“ (Breite für das gewählte Ausgabegerät, ggf. geerbt)
* **Inhaltselemente** – Karten mit dem Elementtyp in der Kopfzeile und einer verkleinerten Darstellung des Inhalts

Fährt man mit der Maus über das Menü eines Elements, wird das zugehörige Element dezent hervorgehoben.

Die Werkzeugleiste enthält (von links nach rechts):

| Gruppe | Funktion |
|---|---|
| Vorschau | Frontend-Vorschau ein- und ausblenden |
| Ausgabegerät | Gerät wählen, für das Änderungen gelten (Pfeile: vorheriges/nächstes Gerät) |
| Breite, Versatz, Reihenfolge | Spalteneigenschaften: **– Wert +** |
| Abstand | Abstand unterhalb von Reihen, Spalten und Inhaltselementen: **– Wert +** |
| Kopieren | Ausgewählte Elemente duplizieren |
| Aufheben | Auswahl aufheben |
| Templates | Raster als Template speichern bzw. ein Template einfügen |

Gruppen, die für die aktuelle Auswahl nicht zur Verfügung stehen, sind ausgegraut.


## Elemente auswählen und Eigenschaften ändern

**Auswählen:** In eine freie Stelle einer Reihe, einer Spalte oder eines Inhaltselements klicken. Das ausgewählte Element erhält einen orangen Rahmen. Mit gedrückter **Shift-Taste** lassen sich mehrere Elemente desselben Typs auswählen und gemeinsam bearbeiten. Ein erneuter Klick auf ein ausgewähltes Element hebt dessen Auswahl auf; „Aufheben“ oder die **Esc**-Taste heben die gesamte Auswahl auf.

**Werte ändern:** Bei Breite, Versatz, Reihenfolge und Abstand steht der aktuelle Wert zwischen den Buttons **–** und **+**. Ein Wert, der für das gewählte Ausgabegerät nicht selbst gesetzt, sondern von einem kleineren Gerät übernommen ist, wird blass angezeigt.

**Wert entfernen:** Ein Klick auf den Wert zwischen den Buttons entfernt ihn für das gewählte Ausgabegerät (beim Darüberfahren erscheint er durchgestrichen). Danach gilt wieder der Wert des nächstkleineren Geräts.

Welche Eigenschaften zur Verfügung stehen:

| Ausgewählt | Breite, Versatz, Reihenfolge | Abstand | Kopieren |
|---|---|---|---|
| Reihe | – | ✓ | ✓ |
| Spalte | ✓ | ✓ | ✓ |
| Inhaltselement | – | ✓ | ✓ |

* **Breite:** in Zwölfteln (1–12). Wird die Breite einer Spalte geändert, passt Grix die Spaltenaufteilung der Reihe (z. B. „4-8“) automatisch an.
* **Versatz:** Abstand links in Zwölfteln (0–11).
* **Reihenfolge:** ändert die sichtbare Reihenfolge der Spalten einer Reihe, ohne sie zu verschieben – z. B. damit auf dem Smartphone das Bild unter dem Text steht, auf dem Desktop aber links davon. Mögliche Werte: **Erste**, 0 bis 5, **Letzte**. Spalten werden aufsteigend angeordnet; Spalten ohne Wert zählen als 0. Im Raster ist die Reihenfolge für das gewählte Ausgabegerät sofort zu sehen.

**Kopieren:** Erstellt eine Kopie des ausgewählten Elements mit allen enthaltenen Reihen, Spalten und Inhaltselementen und fügt sie direkt dahinter ein. Sind mehrere Elemente ausgewählt, wird jedes kopiert. Kopierte Inhaltselemente sind keine neuen Elemente, sondern verweisen auf dasselbe Inhaltselement – es erscheint dann zweimal im Raster. Tastenkürzel: Strg/Cmd + D.


## Ausgabegeräte (Breakpoints)

Änderungen an Breite, Versatz, Reihenfolge und Abstand gelten immer für das unter „Ausgabegerät“ gewählte Gerät. Die sechs Ausgabegeräte entsprechen den Breakpoints von Bootstrap 5:

| Ausgabegerät | Bootstrap | Taste | Gilt ab |
|---|---|---|---|
| Smartphone | xs | 1 | allen Breiten |
| Smartphone quer | sm | 2 | 576 px |
| Tablet | md | 3 | 768 px |
| Laptop | lg | 4 | 992 px |
| Desktop | xl | 5 | 1200 px |
| Großer Bildschirm | xxl | 6 | 1400 px |

Werte werden an größere Geräte **vererbt** („mobile first“): Ein Wert für „Smartphone“ gilt auch für alle größeren Geräte – es sei denn, dort ist ein eigener Wert gesetzt. Im Editor sind geerbte Werte an der blassen bzw. gestrichelten Darstellung erkennbar.

Das Raster im Editor wird für Smartphone, Smartphone quer und Tablet in der jeweiligen Breite gezeigt, ab „Laptop“ in der vollen verfügbaren Breite. Beim Öffnen des Editors ist „Laptop“ gewählt.


## Abstand unterhalb

Reihen, Spalten und Inhaltselemente können einen Abstand nach unten erhalten (CSS `margin-bottom`). Es gibt eine feste Abstufung:

| Stufe | 0 | XS | S | M | L | XL | XXL | 3XL | 4XL |
|---|---|---|---|---|---|---|---|---|---|
| rem | 0 | 0,5 | 1 | 1,5 | 2 | 3 | 4 | 6 | 8 |

**Einstellen:**
* mit **–** und **+** in der Gruppe „Abstand“ (oder den Pfeiltasten **↑** und **↓**) – jeweils eine Stufe
* durch **Ziehen** am unteren Rand der Abstandsfläche im Raster (die Stufe wird beim Loslassen übernommen)
* Ein Klick auf die Abstandsfläche wählt das zugehörige Element aus.

**Darstellung im Raster:** Der Abstand erscheint als schraffierte Fläche unter dem Element, rechts mit der Stufe beschriftet, z. B. „↓ XL“. Die Höhe wächst mit der Stufe, ist aber verkleinert (nicht maßstabsgetreu zum Frontend – dafür gibt es die Vorschau).

* **Geerbter Wert** (von einem kleineren Ausgabegerät): gestrichelt und blass, z. B. „↓ S · von Smartphone quer“
* **Für dieses Gerät ausdrücklich 0:** gepunktete Linie „↓ 0“ – hebt einen geerbten Abstand auf
* Der Tooltip der Fläche zeigt Stufe, Wert in rem und Herkunft.

**Umstellung von älteren Grix-Versionen:** Frühere Versionen verwendeten Zahlenwerte 1–20 (= rem). `contao:migrate` stellt diese in allen Artikeln und Grix-Templates auf die nächstliegende Stufe um (1 → S, 2 → L, 3 → XL, 4 → XXL, 5–6 → 3XL, ab 7 → 4XL), auch im bereits gespeicherten Frontend-HTML.


## Die Menüs von Reihen, Spalten und Inhaltselementen

Die Aktions-Icons der Inhaltselemente sind zurückhaltend dargestellt und erscheinen vollständig, sobald man mit der Maus darüberfährt oder das Element ausgewählt ist.

### Reihe (Kopfzeile, von links nach rechts)
* Spalte rechts anfügen
* Neue Reihe unterhalb einfügen
* Reihe konfigurieren (Spaltenaufteilung und CSS-Stile, siehe unten)
* Vordefinierte Spaltenaufteilung anwenden (Menü beim Darüberfahren, z. B. 6-6, 4-8, 3-3-3-3) – für das gewählte Ausgabegerät
* Reihe nach oben bzw. nach unten verschieben
* Reihe löschen

Die einzige Reihe eines Rasters kann nicht gelöscht oder verschoben werden.

### Spalte (Fußzeile, von links nach rechts)
* Reihe in diese Spalte einfügen (Verschachtelung)
* Neues Inhaltselement in die Spalte einfügen
* Spalte konfigurieren (CSS-Stile und Inhaltselemente importieren, siehe unten)
* Spalte löschen (die einzige Spalte einer Reihe kann nicht gelöscht werden)

### Inhaltselement (Kopfzeile, von links nach rechts)
* Inhaltselement bearbeiten
* Neues Inhaltselement danach einfügen
* Inhaltselement aus dem Raster entfernen – es wird nur aus dem Raster genommen, nicht gelöscht, und kann über „Inhaltselemente importieren“ wieder eingefügt werden


## Konfigurieren: Spaltenaufteilung, CSS-Stile, Inhaltselemente importieren

Über „Reihe konfigurieren“ bzw. „Spalte konfigurieren“ öffnet sich ein Dialog. Die Auswahl wird mit **„Anwenden“** übernommen.

**Spaltenaufteilung (nur Reihen):** Für jedes Ausgabegerät eine Aufteilung anklicken (z. B. 12, 6-6, 4-8, 2-8-2) oder im Feld „Eigene“ eingeben, z. B. `2-10`. Die Summe ergibt die Spaltenbreiten in Zwölfteln.

**CSS-Stile (Reihen und Spalten):** Alle veröffentlichten CSS-Stile aus [„Grix CSS“](#grix-css) stehen als Checkboxen zur Auswahl; mehrere sind möglich. Die gewählten CSS-Klassen werden im Frontend an die Reihe bzw. Spalte angehängt.

**Inhaltselemente importieren (nur Spalten):** Zeigt alle Inhaltselemente des Artikels als Karten. Elemente, die bereits im Raster stehen, sind mit „Bereits im Raster“ gekennzeichnet. Mehrere Elemente können ausgewählt werden; sie werden in die Spalte eingefügt.


## Inhaltselemente anlegen, bearbeiten und verschieben

**Neues Inhaltselement:** Über das Plus-Icon einer Spalte („Neues Inhaltselement in die Spalte einfügen“) oder eines Inhaltselements („Inhaltselement danach einfügen“). Grix speichert dabei zuerst den aktuellen Stand des Rasters und öffnet dann die gewohnte Contao-Eingabemaske. Nach **„Speichern und schließen“** steht das neue Element an der gewählten Stelle im Raster und man kehrt in den Grix-Editor zurück.

**Bearbeiten:** Über das Stift-Icon des Inhaltselements. Auch hier führen „Speichern und schließen“ und der Zurück-Pfeil der Eingabemaske in den Grix-Editor zurück.

**Verschieben:** Ein Inhaltselement mit gedrückter Maustaste an die gewünschte Stelle ziehen – innerhalb einer Spalte, in eine andere Spalte oder in eine andere Reihe. Ein grün gestrichelter Platz in der Größe des Elements zeigt, wo es eingefügt wird; die Spalte, in die es kommt, ist grün umrandet.


## Grix-Templates

Mit Templates lässt sich ein Spaltenraster (Reihen, Spalten und deren Einstellungen) speichern und in beliebigen Artikeln wiederverwenden.

**Raster als Template speichern:** In der Werkzeugleiste unter „Templates“ den ersten Button wählen, einen Titel und optional eine Beschreibung eingeben. Gespeichert wird nur das Gerüst: Reihen, Spalten, Breiten, Versätze, Abstände und CSS-Stile – die Inhaltselemente nicht.

**Template einfügen:** Den zweiten Button wählen, ein Template aus der Liste auswählen (mit Beschreibung und Anzahl der Reihen und Spalten) und festlegen, wie es eingefügt wird:

* **Am Ende des Rasters anfügen** – das bestehende Raster bleibt erhalten
* **Bisheriges Raster ersetzen** – die bisherigen Inhaltselemente bleiben im Artikel erhalten und können über „Inhaltselemente importieren“ wieder in das neue Raster geholt werden

Danach wie gewohnt **„Speichern“**.

**Templates verwalten:** Im Backend-Bereich „Grix“ unter **„Templates“** lassen sich Titel und Beschreibung bearbeiten sowie Templates duplizieren und löschen. Die Liste zeigt den Aufbau jedes Templates, z. B. „Reihen: 2 · Spalten: 5“.

Templates stehen allen Redakteuren zur Verfügung, die mit Grix arbeiten dürfen.


## Frontend-Vorschau

Der Button **„Vorschau“** (oder die **Leertaste**) blendet das Raster aus und zeigt stattdessen die echte Frontend-Seite des Artikels – mit Seitenlayout, Theme-CSS und allen Inhaltselementen. Ein erneuter Klick kehrt zum Raster zurück.

* Die Vorschau zeigt den **aktuellen Stand, auch wenn er noch nicht gespeichert ist**. Die Leiste über der Vorschau nennt den Stand („Aktueller Stand (auch ungespeichert)“ bzw. „Gespeicherter Stand“).
* Die Seite wird in der **Breite des gewählten Ausgabegeräts** dargestellt (Smartphone 390 px, sonst die Breite, ab der das Gerät gilt – z. B. Laptop 992 px, Großer Bildschirm 1400 px) und bei Platzmangel verkleinert. Das Ausgabegerät kann auch bei geöffneter Vorschau gewechselt werden.
* Die Vorschau springt automatisch zum bearbeiteten Artikel.
* Wird die Vorschau ohne Änderung am Raster erneut geöffnet, erscheint sie sofort wieder (ohne Neuladen).
* Die Contao-Vorschauleiste wird in der Grix-Vorschau ausgeblendet.
* Ist eine Frontend-Vorschau nicht möglich, erscheint ein Hinweis.

Die Vorschau verwendet die Contao-Vorschau (`preview.php`). In lokalen Entwicklungsumgebungen muss diese erreichbar sein – siehe [Technische Hinweise](#technische-hinweise).


## Speichern und Zurücksetzen

* **Speichern** (oder Strg/Cmd + S) speichert das Raster. Änderungen im Editor werden erst damit übernommen – beim Verlassen der Seite ohne Speichern gehen sie verloren. Ausnahme: Beim Anlegen eines neuen Inhaltselements speichert Grix den Stand automatisch.
* **Zurücksetzen** ersetzt das Raster durch eine einzelne leere Reihe mit einer Spalte. Die Inhaltselemente bleiben im Artikel erhalten und können importiert werden. Erst mit „Speichern“ wird das Zurücksetzen dauerhaft.


## Tastaturkürzel

Die Kürzel wirken nicht, solange in einem Eingabefeld geschrieben wird oder ein Dialog geöffnet ist.

| Taste | Funktion |
|---|---|
| Leertaste | Vorschau ein-/ausblenden |
| 1 – 6 | Ausgabegerät Smartphone bis Großer Bildschirm |
| ← / → | Breite der ausgewählten Spalten verringern / erhöhen |
| ↑ / ↓ | Abstand unterhalb verringern / erhöhen |
| Esc | Auswahl aufheben |
| Strg/Cmd + D | Ausgewählte Elemente kopieren |
| Strg/Cmd + S | Speichern |


## Backend-Bereich „Grix“ und Benutzerrechte

Grix bringt einen eigenen Bereich **„Grix“** in der Backend-Navigation mit (nach „Layout“):

* **Templates** – die gespeicherten [Grix-Templates](#grix-templates)
* **Grix CSS** – die CSS-Stile für Reihen und Spalten

### Grix CSS

Ein CSS-Stil besteht aus einem Titel, einer oder mehreren CSS-Klassen (durch Leerzeichen getrennt) und einer optionalen Beschreibung, die in Grix als Tooltip erscheint. Nur **veröffentlichte** CSS-Stile werden in Grix angeboten; das Auge-Icon in der Liste schaltet die Veröffentlichung um. Die CSS-Klassen selbst müssen im Theme definiert sein.

### Benutzerrechte

* Mit Grix arbeiten kann, wer das Artikel-Modul verwenden und den jeweiligen Artikel bearbeiten darf. Für die Ansicht genügt das Leserecht; zum Speichern ist das Bearbeitungsrecht nötig.
* Templates speichern und einfügen darf jeder, der mit Grix arbeiten darf.
* Damit Redakteure ohne Administratorrechte die Menüpunkte „Templates“ und „Grix CSS“ sehen, müssen diese in der Benutzergruppe unter **„Backend-Module“** freigegeben werden.


## Frontend-Ausgabe und CSS

Für einen Artikel mit aktivem Grix erzeugt der Editor beim Speichern das Frontend-HTML. Die Inhaltselemente werden über Insert-Tags eingebunden, z. B.:

```html
<div class="row mb-xs-l">
  <div class="col mb-xs-s col-12 col-md-6 order-md-last" id="el-0-0">
    <div class="ce mb-lg-xl" id="el-0-0-0">{{insert_content::42}}</div>
  </div>
  …
</div>
```

Verwendete Klassen:

| Eigenschaft | Klassen |
|---|---|
| Breite | `col-{1–12}` (Smartphone), `col-sm-*`, `col-md-*`, `col-lg-*`, `col-xl-*`, `col-xxl-*` |
| Versatz | `offset-*`, `offset-{gerät}-*` |
| Reihenfolge | `order-first`, `order-{0–5}`, `order-last` bzw. `order-{gerät}-…` |
| Abstand unterhalb | `mb-{gerät}-{stufe}`, z. B. `mb-xs-m`, `mb-lg-3xl` |
| CSS-Stile | die in „Grix CSS“ hinterlegten Klassen |

Die Option **„Grix-Grid-CSS-Datei laden“** im Seitenlayout bindet zwei Dateien ein:

* `bootstrap-5/bootstrap-grid.min.css` – das Grid von Bootstrap 5.3 (inkl. der Bootstrap-Hilfsklassen für Flexbox und Abstände)
* `margin-bottom.css` – die Klassen für den Abstand unterhalb

Wer das Grid lieber im eigenen Theme definiert, lässt die Option aus und stellt die Klassen selbst bereit.

**Abstände anpassen:** Die Werte der Abstandsstufen sind CSS-Variablen und lassen sich im Theme überschreiben, ohne die Klassen zu ändern:

```css
:root {
  --grix-space-xl: 3.5rem;
  --grix-space-4xl: 10rem;
}
```

Verfügbar sind `--grix-space-0`, `-xs`, `-s`, `-m`, `-l`, `-xl`, `-xxl`, `-3xl` und `-4xl`.


## Update von älteren Versionen

Nach dem Update **`vendor/bin/contao-console contao:migrate`** ausführen. Die Datenbank-Umstellung passt alle Artikel und Grix-Templates an; das Frontend-HTML wird dabei neu erzeugt, die Artikel müssen nicht einzeln gespeichert werden.

**Umstellung auf Bootstrap 5.3** (bisher wurden Klassen nach Bootstrap 3 erzeugt, mitgeliefert war das Grid von Bootstrap 4):

* Die gespeicherten Breiten bleiben unverändert. Bootstrap 4 und 5 verwenden für sm, md und lg dieselben Breakpoints, die Spaltenbreiten im Frontend bleiben daher gleich. Die neuen Geräte „Desktop“ (xl) und „Großer Bildschirm“ (xxl) übernehmen zunächst die Werte von „Laptop“.
* **Push und Pull** gibt es in Bootstrap 5 nicht mehr. Sie werden, wo eindeutig möglich, in eine **Reihenfolge** umgerechnet. Ist das nicht eindeutig (z. B. bei umbrechenden oder überlappenden Spalten), werden sie entfernt; die Datenbank-Umstellung nennt die betroffenen Artikel und Templates.
* **Versatz** wird jetzt als `offset-*` ausgegeben. Mit dem bisher mitgelieferten Grid hatte ein Versatz im Frontend keine Wirkung – Seiten mit Versatz sehen danach so aus, wie im Editor vorgesehen.
* Bootstrap 5 hat einen etwas kleineren Spaltenabstand (1,5 rem statt 30 px).
* Wer statt der mitgelieferten CSS-Datei ein eigenes Grid im Theme verwendet, braucht dafür jetzt die Klassen von Bootstrap 5.
* Die Abstände unterhalb (`margin-bottom.css`) verwenden jetzt ebenfalls die Breakpoints von Bootstrap 5.

**Abstand unterhalb:** Die früheren Zahlenwerte werden auf die neue Abstufung umgestellt (siehe [Abstand unterhalb](#abstand-unterhalb)).


## Technische Hinweise

* **Routen:** Der Editor kommuniziert über POST-Routen unter dem Backend-Präfix, z. B. `/contao/grix/save`, `/contao/grix/load`, `/contao/grix/insert`, `/contao/grix/preview`, `/contao/grix/template/list` und `/contao/grix/template/save`. Alle Routen prüfen Anmeldung, Request-Token und die Berechtigung für den jeweiligen Artikel.
* **Turbo:** Der Editor ist mit der Turbo-Navigation des Contao-5-Backends kompatibel (Initialisierung und Aufräumen bei jedem Seitenwechsel).
* **Übersetzungen:** Alle Texte, auch die des JavaScripts, liegen als XLIFF-Dateien in `src/Resources/contao/languages/{de,en}/`.
* **Datenbank:** Das Raster eines Artikels wird als JSON in `tl_article.grixJs` gespeichert, das erzeugte Frontend-HTML in `tl_article.grixHtmlFrontend`, Templates in der Tabelle `tl_grix_template`, CSS-Stile in `tl_grix_css`.
* **Vorschau mit Laravel Valet:** Valet leitet `/preview.php/…` standardmäßig an `index.php` weiter, die Vorschau liefert dann einen 404-Fehler. Abhilfe schafft ein `LocalValetDriver.php` im Projektverzeichnis, der Anfragen auf `/preview.php` an `public/preview.php` weiterreicht.
