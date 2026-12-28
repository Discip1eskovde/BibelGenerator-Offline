
---

# Service Manager 📖✨

**Service Manager** är en modern, webbaserad applikation byggd med React, TypeScript och Tailwind CSS. Den är speciellt framtagen för församlingar, predikanter och kreatörer som enkelt vill generera vackra, anpassningsbara bilder av bibelverser (för t.ex. sociala medier eller projektion) samt kasta/presentera verser live på en extern skärm eller projektor – helt offline med lokala XML-dataset.

---

## 🚀 Huvudfunktioner

* **Inbyggda biblar:** 6 svenska, 6 arabiska och 5 engelska översättningar (`bibles/`). Egna XML-filer kan importeras under *Design*.
* **En eller två texter:** knapparna *1+2 / 1 / 2* längst ner (eller tangenten `,`).
* **Snabbsök:** börja skriva `joh 3 16`, `ps 23`, `1 kor 13:4-7` eller `يو ٣ ١٦`.
* **Live:** förhandsgranskning (stäng av *Visa direkt*), kö inför mötet, historik, svart skärm, dölj text.
* **Projektorfönster:** *Kasta till skärm*, klicka i fönstret för helskärm. Klickern fungerar även där.
* **Helt offline:** typsnitt, bakgrunder och biblar ligger i projektet.

## 🎵 Lovsång och körschema

* Fliken **Service**: skapa ett möte, lägg till bibelord och sånger, dra för att ordna. **Exportera** sparar mötet med dess sånger i en fil som kan öppnas på en annan dator.
* Varje sång har sin egen design (panelen **Design** när sången är vald).
* Fliken **Lovsång**: dra och släpp JSON-, PDF-, HTML- eller textfiler var som helst i fönstret. Med en AI-agent: kopiera instruktionen under **ⓘ**, ge den till agenten tillsammans med PDF:en och släpp `sanger.json` i fönstret. Numrerade sånger i en PDF delas upp, refränger känns igen och långa strofer delas i flera bilder. Tips finns under **ⓘ**.
* **Redigera**: text, strofer, ordning, textstorlek, språken sida vid sida, egen bakgrund. Allt sparas automatiskt. En tom rad delar en strof i två bilder.
* **Körschema**: lägg sånger och bibelord i ordning före mötet och tryck sedan bara **Nästa** (eller klickern). Strofer kan väljas för just det mötet.
* Sångerna sparas i webbläsaren på den datorn. Använd alltid samma webbläsare, och tryck **Säkerhetskopiera** då och då.

## 📦 Starta

* **Windows:** dubbelklicka på `START_WINDOWS.bat`
* **Mac:** dubbelklicka på `START_MAC.command`. Om macOS blockerar filen efter nedladdning: högerklicka → *Öppna* (eller *Systeminställningar → Integritet och säkerhet → Öppna ändå*).

## ⌨️ Kortkommandon

| Tangent | Gör |
| --- | --- |
| Mellanslag / PageDown / PageUp (klicker) | Nästa / förra vers på skärmen |
| ← → ↑ ↓ | Bläddra |
| Enter | Visa vald vers |
| `B` eller `.` | Svart skärm |
| Esc | Dölj text |
| `,` | Växla en/två texter |
| Ctrl/⌘ + ↑↓ | Föregående/nästa i kön |

## 🛠️ Utveckling

Efter ändringar i koden: `npm install`, sedan `npm run build` (skapar `dist/`, som ska sparas i git) och `npm test`.

## 📖 Bibeltexterna

Hämtade från https://github.com/Beblia/Holy-Bible-XML-Format med `npm run fetch-bibles`. Många översättningar (t.ex. NKJV, NIV, ESV, NLT, Bibel 2000, Folkbibeln) är upphovsrättsskyddade av sina utgivare – kontrollera församlingens licens innan ni sprider filerna vidare.

## 📄 Licens

Detta projekt är öppen källkod och tillgängligt under [ISC-licensen](https://www.google.com/search?q=LICENSE).
