# Mit Overblik

En responsiv og offline-klar webapp til privat økonomi, arbejdsregistrering, timer, overarbejde og lønoverblik.

Projektet er bygget uden eksterne biblioteker og kan udgives direkte fra `main`-branchens `/docs`-mappe via GitHub Pages.

## Det virker allerede

- Samlet økonomisk dashboard med indkomst, faste udgifter, gæld, opsparing, forbrug og rådighedsbeløb.
- Indkomster med ugentligt, 14-dages, månedligt, kvartalsvist, halvårligt og årligt interval.
- Faste og uforudsete udgifter i separate visninger.
- Gældsposter med renter, restgæld, afdrag, fremdrift og estimeret antal betalinger.
- Flere opsparinger og en separat ønskeliste.
- Indkøb og fornøjelser fordelt pr. måned.
- Gaver med produktlink og valgfrit uploadet billede.
- Privat salg med annonce, link, billede, status og salgspris.
- Daglig arbejdsregistrering med start/slut, pause, arbejdsuge, vogn, makker, tømninger og affaldstyper.
- Automatisk beregning af faktiske timer, akkordtimer, ekstra arbejdsdage, overarbejde, bruttoløn og optjent fritvalg.
- Kalender med arbejdsplaner, arbejdsregistreringer og lønudbetalinger.
- Flere jobs med individuelle lønregler, vognlister og lønperioder.
- Personer, butikker, webshops og kategorier, som kan bruges på tværs af appen.
- Redigering og sletning af alle oprettede poster.
- JSON-sikkerhedskopi og import.
- Mørkt og lyst tema samt valg af accentfarve.
- PWA/service worker, så appen kan installeres og bruges offline.

## Start lokalt

Åbn en terminal i projektmappen og kør:

```bash
python -m http.server 8080 --directory docs
```

Åbn derefter:

```text
http://localhost:8080
```

Appen kan også åbnes direkte fra `docs/index.html`, men service worker/offline-installation kræver en lokal webserver eller GitHub Pages.

## Udgiv fra GitHub Pages

1. Opret et nyt GitHub-repository.
2. Upload hele projektet, så mappen `docs` ligger i roden.
3. Push til `main`.
4. Åbn **Settings → Pages**.
5. Vælg **Deploy from a branch**.
6. Vælg branch **main** og mappe **/docs**.
7. Gem. GitHub viser derefter webadressen til appen.

## Lagring og synkronisering

Denne version gemmer data i browserens `localStorage`. Det betyder:

- Den virker uden login og uden server.
- Data bliver på den enkelte enhed/browser.
- Windows og tablet synkroniserer **ikke automatisk endnu**.
- Brug **Indstillinger → Data & backup** til at flytte data mellem enheder.

For ægte automatisk synkronisering kan næste trin være Supabase eller Firebase med brugerlogin. Datamodellen i `app.js` er samlet i ét state-objekt og er gjort klar til at blive flyttet til en database.

## Vigtige filer

```text
/docs/index.html            Appens HTML-skal
/docs/styles.css            Design og responsivt layout
/docs/app.js                Funktioner, beregninger og datamodel
/docs/manifest.webmanifest  PWA-installation
/docs/sw.js                 Offline-cache
/docs/icons/icon.svg        Appikon
```

## Før offentlig brug

- Ret startjobbet under **System → Job**.
- Kontrollér timeløn, overarbejdstillæg, fritvalg, pause og arbejdsuge.
- Ved 14-dages løn vælges en kendt startdato for rytmen.
- Tag en sikkerhedskopi efter den første opsætning.

## Privatliv

Ingen data sendes til en server i denne version. Uploadede billeder gemmes som en del af browserdata og backupfilen. Store billeder kan derfor fylde meget.
