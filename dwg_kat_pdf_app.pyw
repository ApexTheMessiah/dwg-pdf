"""Window for dwg_kat_pdf: pick one or more DWGs, Run, read the warnings. Start with pythonw (no console).

The window is the web page in ui/dist (built from ui/src, see README), shown by pywebview in Edge's WebView2.
"""
import os, subprocess, sys, threading
from datetime import datetime
from collections import Counter
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
import dwg_kat_pdf

if sys.argv[1:2] == ["--check"]:  # --check <drawing> <folder>: prove an install works, without the window; result in check.txt
    out = Path(sys.argv[3])
    dwg_kat_pdf.OUT_DIR, dwg_kat_pdf.PORT_DIR = out / "pdf", out / "port pdf"
    try:
        dwg_kat_pdf._selftest()
        ports = dwg_kat_pdf.run(sys.argv[2])[3]
        dwg_kat_pdf.port_docx([ports], out / "Port Raporu.docx")
        (out / "check.txt").write_text("ok\n" + "\n".join(ports["lines"]), encoding="utf-8")
    except BaseException:
        import traceback
        (out / "check.txt").write_text(traceback.format_exc(), encoding="utf-8")
    sys.exit()

import webview

DRAWINGS = ("Drawings (*.dwg;*.dxf)", "All files (*.*)")


class Api:
    """Called from the page (window.pywebview.api); each call runs on its own thread and its return value goes back to it.
    pywebview hands the page every public attribute, so state and helpers start with _ (a Lock there stalls the page)."""

    def __init__(self):
        self._lines, self._busy, self._lock = [], False, threading.Lock()

    def initial(self):  # DWGs dropped on the icon
        return [str(Path(a)) for a in sys.argv[1:]]

    def pick_files(self):
        return list(window.create_file_dialog(webview.FileDialog.OPEN, allow_multiple=True, file_types=DRAWINGS) or [])

    def pick_folder(self, current):
        """Every drawing in a folder and its subfolders, added to the list; "added" is None when the dialog was cancelled."""
        d = window.create_file_dialog(webview.FileDialog.FOLDER)
        if not d:
            return {"files": current, "added": None}
        d = d[0] if isinstance(d, (list, tuple)) else d
        ps = sorted(str(p) for p in Path(d).rglob("*") if p.suffix.lower() in (".dwg", ".dxf") and p.is_file())
        # added to what is already picked: the Windows folder dialog takes one folder at a time
        files = list(dict.fromkeys(current + ps))
        return {"files": files, "added": len(files) - len(current)}

    def status(self):
        return {"lines": self._lines, "busy": self._busy}

    def open(self, place):  # the Open menu: "pdf", "ports" or "word"
        d = dwg_kat_pdf.OUT_DIR if place == "pdf" else dwg_kat_pdf.PORT_DIR
        d.mkdir(parents=True, exist_ok=True)
        word = dwg_kat_pdf.PORT_DIR / "Port Raporu.docx"
        os.startfile(word if place == "word" and word.is_file() else d)

    def open_output(self, path, kind):
        """A drawing's row menu: its PDF ("pdf"), its port report ("ports"), or the drawing in its folder ("folder").
        False when that output was not made yet."""
        path = Path(path)
        if kind == "folder":
            subprocess.Popen(["explorer", "/select,", str(path)])
            return True
        out = (dwg_kat_pdf.OUT_DIR / path.stem / f"{path.stem}.pdf" if kind == "pdf"
               else dwg_kat_pdf.PORT_DIR / f"{path.stem} - port raporu.txt")
        if out.is_file():
            os.startfile(out)
        return out.is_file()

    def port_report(self, options=None):
        ps = window.create_file_dialog(webview.FileDialog.OPEN, allow_multiple=True,
                                       file_types=("Drawings, plotted PDFs (*.dwg;*.dxf;*.pdf)", "All files (*.*)"))
        return self.run(ps, options, ports_only=True) if ps else {"ok": True}

    def run(self, paths, options=None, ports_only=False):
        """Run: the picked drawings; Port report…: its own files, only the port report. Returns when the job ends."""
        fs = [Path(p) for p in paths]
        lang = "en" if (options or {}).get("lang") == "en" else "tr"
        t = lambda tr, en: en if lang == "en" else tr  # a job may still hold dwg_kat_pdf.LANG: set it only under the lock
        missing = [f.name for f in fs if not f.is_file()]
        if not fs or missing:
            self._lines = ([t("Önce bir ya da birkaç .dwg / .dxf dosyası seçin.", "Pick one or more .dwg / .dxf files first.")]
                           + [t(f"Bulunamadı: {m}", f"Not found: {m}") for m in missing])
            return {"ok": False, "reason": "nothing to run"}
        # outputs are named after the file only, so a second "plan.dwg" (another subfolder, or a .dxf) would overwrite the first
        stems = Counter(f.stem.upper() for f in fs)
        if same := [f for f in fs if stems[f.stem.upper()] > 1]:
            self._lines = [t("UYARI: bu çizimlerin adı aynı, çıktıları birbirinin üstüne yazılırdı. Her addan yalnızca "
                             "birini seçin ya da yeniden adlandırın:",
                             "WARNING: these drawings have the same name and would overwrite each other's outputs. "
                             "Pick only one of each, or rename them:")] + [f"   {f}" for f in same]
            return {"ok": False, "reason": "same names"}
        if not self._lock.acquire(blocking=False):  # one job at a time: both write to the same log and Word report
            return {"ok": False, "reason": "busy"}
        dwg_kat_pdf.LANG = lang
        self._lines, self._busy, result = [], True, {}
        # not a daemon: closing the window lets the drawing in progress finish, so no half-written PDF replaces the old one
        t = threading.Thread(target=self._work, args=(fs, ports_only, bool((options or {}).get("keepWord")), result))
        t.start()
        t.join()
        return result

    def _work(self, fs, ports_only, keep_word, result):
        progress, reports, failed, t = self._lines, [], 0, dwg_kat_pdf.t
        try:
            for i, f in enumerate(fs, 1):
                progress.append(f"[{i}/{len(fs)}] {f.name}")
                try:
                    if ports_only:
                        ports = dwg_kat_pdf.ports_of(f)
                        progress.append(t("Kaydedildi: ", "Saved: ") + str(dwg_kat_pdf.PORT_DIR / (ports['name'] + ' - port raporu.txt')))
                    else:
                        names, lines, folder, ports = dwg_kat_pdf.run(f)
                        progress.extend([t("Klasör: ", "Folder: ") + str(folder)] + ["   " + n for n in names]
                                        + (lines or [t("Her odada data ucu var.", "Every room has a data outlet.")]))
                    if ports:
                        reports.append(ports)
                        progress.extend([t("Port raporu:", "Port report:")] + ports["lines"])
                except Exception as e:
                    progress.append(t("Hata: ", "Error: ") + str(e))
                    failed += 1
                progress.append("")
            if failed:
                progress.append(t(f"Hata: {len(fs)} çizimden {failed} tanesi yapılamadı, yukarıya bakın.",
                                  f"Error: {failed} of {len(fs)} drawings failed, see above."))
            if reports:
                word = dwg_kat_pdf.PORT_DIR / "Port Raporu.docx"
                try:
                    if keep_word and word.is_file():  # Settings: the old report stays, named after when it was written
                        when = datetime.fromtimestamp(word.stat().st_mtime).strftime("%Y-%m-%d %H.%M")
                        word.rename(word.with_name(f"Port Raporu {when}.docx"))
                    dwg_kat_pdf.port_docx(reports, word)
                    progress.append(t("Word raporu: ", "Word report: ") + str(word))
                except Exception as e:  # most often: the file is open in Word
                    progress.append(t(f"Hata: Word raporu yazılamadı ({e})", f"Error: Word report not written ({e})"))
                    result["reason"] = t("Word raporu yazılamadı (Word'de açık mı?)", "Word report not written (is it open in Word?)")
            result.update(ok=not failed and "reason" not in result, done=len(fs) - failed)
            if failed:
                result["reason"] = t(f"{len(fs)} çizimden {failed} tanesi yapılamadı", f"{failed} of {len(fs)} drawings failed")
        finally:
            self._busy = False
            self._lock.release()


page = HERE / "ui" / "dist" / "index.html"
if not page.is_file():
    sys.exit(f"{page} is missing: build it with `npm install` and `npm run build` in the ui folder (see README).")
window = webview.create_window("DWG → Kat PDF", str(page), js_api=Api(), width=1180, height=720, min_size=(900, 560), maximized=True,
                               background_color="#0c0d10")
webview.start(private_mode=False)  # not private: the page keeps its Settings (localStorage) between runs
