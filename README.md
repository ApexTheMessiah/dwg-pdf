<div align="center">

# DWG Kat PDF

**Floor-by-floor PDFs, a missing-outlet list and port reports from building data-cabling drawings.**

![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4)
![Python](https://img.shields.io/badge/Python-3.13-3776AB)

![The DWG Kat PDF window](docs/screenshot.png)

</div>

School, hospital, office, warehouse: whatever the building, if its data (network) drawing follows the template below, the program reads it. For each drawing it makes:

- **A PDF per drawing:** the cover sheet, then one A4 page per floor.
- **A missing-outlet list:** the rooms that have no data outlet.
- **A port report:** how many outlets each floor has on each cabinet (A, B, C …), the access points, and a check against the total written on the cover. Plus one Word report covering every drawing of the run.

The window and the reports come in English or Turkish: the **EN | TR** switch at the top. The first start follows the Windows language.

## Installation

The program is a Python script; there is no exe to run.

1. **Install ODA File Converter** (free, once): <https://www.opendesign.com/guestfiles/oda_file_converter>
   The program reads DWG files through it. Install it in its default folder (`C:\Program Files\ODA\...`).
2. **Install Python 3.13** (once): <https://www.python.org/downloads/>. In the installer tick **Add python.exe to PATH**.
   On a company PC, use the company's software center or ask IT if Python is not allowed there.
3. **Download the program:** on <https://github.com/ApexTheMessiah/dwg-pdf> press **Code → Download ZIP** (no GitHub account needed) and extract it to any folder.
4. **Install its libraries** (once): in the extracted folder, right-click an empty spot → **Open in Terminal**, and type

   ```
   python -m pip install -r requirements.txt
   ```
5. **Start it:** double-click `dwg_kat_pdf_app.pyw`. For a desktop icon: right-click it → **Show more options → Send to → Desktop (create shortcut)**.

The window is drawn by Edge WebView2, which comes with Windows 11. The first start can take a few seconds.

## Using it

The button names below are the English ones; in Turkish they read Dosya seç…, Klasör…, Port raporu…, Aç and Çalıştır.

| Button | What it does |
|---|---|
| **Browse…** | Picks one or more DWGs (Ctrl / Shift for several). Starts a new list. |
| **Folder…** | Adds every drawing in a folder and its subfolders. Press again to add another folder. |
| **Port report…** | Makes only the port report, no PDF. Pick DWGs (a PDF printed from AutoCAD works too). |
| **Open** | Opens the PDF folder, the port report folder or the Word report. |
| **EN \| TR** | The language of the window, the log and the reports. File names stay the same. |
| **⚙ Settings** | Keeping the previous Word report under a dated name, opening the PDF folder after a run, log text size. Settings are kept. |
| **Run** | Makes the PDF, the missing-outlet list and the port report for every ticked drawing in the list. |

- An unticked drawing stays in the list but does not run. Next to each drawing are its state from the last run (Done / Failed / Busy) and a **⋯** menu: open its PDF or port report, show the drawing in its folder, remove it from the list.
- The search box finds a drawing in the list or a warning in the log. To clear the list, slide the slider at the bottom to the end (**Undo** in the notification brings it back).
- If two drawings share a file name, Run asks first: the first of each name stays, the others leave the list.
- Warnings in the log are red; the **Warnings** / **Port report** tabs and the find box filter it. **Help** answers the usual questions.

## Outputs

Everything is written under `Downloads\DWG Kat PDF\`:

| File | Holds |
|---|---|
| `pdf\<drawing>\<drawing>.pdf` | The cover sheet, then one page per floor (A4). |
| `pdf\<drawing>\<drawing> - eksik data.txt` | Rooms without a data outlet. |
| `port pdf\<drawing> - port raporu.txt` | Outlet counts floor by floor. |
| `port pdf\Port Raporu.docx` | The Word report of every drawing in the last run. |

The file names are the same in both languages; only what is inside them follows the language. Running a drawing again overwrites its old outputs. The Word report cannot be written while it is open in Word; close it first. With "Keep the previous Word report" on, the old report is renamed with its date and time instead of being overwritten.

### Reading the port report

```
ZEMİN KAT: 19A 11B  (AP 2: B-01 B-02; PD 1)
TOTAL: 54A  (AP 3; PD 1)  = 54 outlets
```

- `19A 11B`: on that floor 19 outlets go to cabinet A and 11 to cabinet B.
- `AP 2: B-01 B-02`: the floor has 2 access points; the ports written next to them are B-01 and B-02. An access point's port counts as 1 outlet and 1 AP.
- `PD`: an outlet outside the project. AP and PD are not in the outlet total.
- `WARNING` (`UYARI`): repeated or skipped numbers, outlet symbols without a label, and a difference between the cover's total and the count.
- `POSSIBLE CAUSE` (`OLASI NEDEN`): when the cover and the count differ, explanations found in the drawing. These are guesses.

Floor names are copied from the drawing as they are written there (`ZEMİN KAT`, `1. KAT`).

## What a drawing must look like

The program does not read every DWG, only data drawings that follow this template. If a layer or block has another name, the count comes out short or empty.

- **One DWG:** the cover table on the `Kapak` layer, and every floor inside a closed frame whose title ends in `KAT`: `BUILDING NAME - ZEMİN KAT`, `1. KAT PLANI`.
- **Layers:** `data` (outlet blocks), `Yazı-Uc` (outlet labels), `Yazı` / `DUVAR` (room names), `Kapı`, `Merdiven`.
- **Outlet labels** are written like `A-12` (`A - 12` and `1A-20` work too). `A12` or `A06` are not counted.
- **Blocks:** `access point` for access points, `planlanan data` for outlets outside the project.

The layer and block names are constants at the top of `dwg_kat_pdf.py`; change them there for another template. Upper or lower case does not matter (`data` = `DATA`).

## Common problems

- **"python" is not recognized** in the terminal: Python was installed without **Add python.exe to PATH**. Run the installer again, choose **Modify**, and tick it.
- **Double-clicking the .pyw does nothing**: run `python -m pip install -r requirements.txt` in its folder (step 4).
- **"ODA File Converter not found"**: the program from step 1 is not installed, or it is in another folder.
- **Port report… says "no outlet labels can be read in this PDF"**: the PDF you picked is one this program made (its text is drawn as lines). Pick the DWG instead.
- **"these drawings have the same name"**: outputs are named after the drawing's file name, so two drawings with the same name (say `plan.dwg` in two subfolders) would overwrite each other. Keep one, or rename one.
- **"no floor title found"**: the drawing uses the standard layers but no floor title could be read. Every floor needs a closed frame with a title ending in `KAT` (`BUILDING NAME - ZEMİN KAT`, `1. KAT PLANI`).
- **A room has an outlet but is listed as having none**: this happens when the room's walls are not closed or the outlet sits outside the wall. If the warning ends with "just outside the wall", the outlet is there.

## Updating

Download the ZIP again (step 3), extract it over the old folder, and run step 4 again (it is quick when nothing changed). Your outputs in `Downloads\DWG Kat PDF\` are not touched.

## Development

`python dwg_kat_pdf.py --test` runs the self-test.

The window is the web page in `ui/dist`, shown by pywebview through Edge WebView2. It is committed already built, so running the app needs no Node.

To change the window (needs Node.js), in the `ui` folder:

```
npm install
npm run dev     # in a browser, without Python (with made-up data)
npm run build   # rebuilds ui/dist; commit it too
```

The glass components are copied unchanged from [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass) (MIT) into `ui/src/components/liquid-glass/`. Do not edit the files in that folder.
