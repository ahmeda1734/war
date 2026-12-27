using System;
using System.Collections.Generic;
using System.IO;

namespace Naql
{
    enum Kind : byte { Photo, Video, Pdf, Doc, Audio, Archive, Program, Other }

    /// <summary>How a folder on the old PC is treated.</summary>
    enum Mode : byte { Normal, Personal, Program, Windows, OldWindows, Fonts, Skip }

    /// <summary>Why something was left behind. Kept as numbers on the wire; the report puts them in words.</summary>
    enum Why : byte { None, WindowsFiles, ProgramFiles, AppSettings, Cache, SystemUser, Link, CannotOpen, SystemFile }

    sealed class Special { public string App, Note; public string[] Ext; }

    static class Kinds
    {
        static readonly Dictionary<string, Kind> Map = Make();
        public static readonly string[] Names = { "صور", "فيديو", "PDF", "مستندات", "صوت", "ملفات مضغوطة", "ملفات تشغيل", "ملفات ثانية" };

        static Dictionary<string, Kind> Make()
        {
            var m = new Dictionary<string, Kind>(StringComparer.OrdinalIgnoreCase);
            Action<Kind, string> add = (k, list) => { foreach (string e in list.Split(' ')) m[e] = k; };
            add(Kind.Photo, "jpg jpeg jpe jfif png gif bmp dib tif tiff webp heic heif avif cr2 cr3 crw nef nrw arw srf sr2 dng orf rw2 raf pef srw svg");
            add(Kind.Video, "mp4 m4v mkv avi mov wmv asf flv f4v 3gp 3g2 mpg mpeg mpe m2v ts mts m2ts vob webm rm rmvb divx ogv");
            add(Kind.Pdf, "pdf");
            add(Kind.Doc, "doc docx docm dot dotx rtf odt txt xls xlsx xlsm xlsb xlt csv ods ppt pptx pptm pps ppsx pot odp pub one vsd vsdx mpp mdb accdb wps wri xps oxps epub mobi azw3 djvu html htm mht mhtml md eml msg pst vcf ics srt");
            add(Kind.Audio, "mp3 wav wma m4a aac ogg oga opus flac amr aif aiff mid midi ape wv mka ac3 m4b caf");
            add(Kind.Archive, "zip rar 7z tar gz tgz bz2 xz iso img cab");
            add(Kind.Program, "exe msi msp bat cmd com scr pif vbs vbe wsf wsh hta ps1 msix appx msixbundle appxbundle");
            return m;
        }

        public static string Ext(string name)
        {
            int dot = name.LastIndexOf('.');
            return dot < 0 || dot == name.Length - 1 ? "" : name.Substring(dot + 1).ToLowerInvariant();
        }

        public static Kind Of(string name) { Kind k; return Map.TryGetValue(Ext(name), out k) ? k : Kind.Other; }

        static Special S(string ext, string app, string note) { return new Special { Ext = ext.Split(' '), App = app, Note = note }; }

        /// <summary>Kinds of files that may need a program on Windows 11. Paid ones say so and name a free choice.</summary>
        public static readonly Special[] Needs =
        {
            S("doc docx xls xlsx xlsm ppt pptx pps ppsx", "Word وExcel وPowerPoint", "برنامج Office مدفوع. المجاني: LibreOffice، أو تفتحها بالمتصفح من موقع Office."),
            S("pub", "Publisher", "مايكروسوفت وگفت هذا البرنامج نهاية 2026. المجاني: LibreOffice Draw. الأحسن تحفظها PDF من الحاسبة القديمة."),
            S("mdb accdb", "Access", "مدفوع ضمن Office. إذا هاي بيانات برنامج محاسبة، يفتحها نفس البرنامج."),
            S("pst", "Outlook", "إيميلات محفوظة. يفتحها Outlook الكلاسيكي (مدفوع ضمن Office)."),
            S("one", "OneNote", "مجاني من مايكروسوفت."),
            S("vsd vsdx mpp", "Visio وProject", "مدفوعة. المجاني: LibreOffice Draw وProjectLibre."),
            S("psd psb", "Photoshop", "مدفوع باشتراك. المجاني: موقع Photopea أو برنامج GIMP."),
            S("ai eps cdr", "Illustrator وCorelDRAW", "مدفوعة. المجاني: Inkscape يفتح أغلبها."),
            S("indd prproj aep", "برامج Adobe", "مدفوعة باشتراك، وما إلها بديل مجاني يفتح نفس الملف."),
            S("dwg dxf", "AutoCAD", "مدفوع. للمشاهدة مجاناً: DWG TrueView."),
            S("skp max blend", "برامج 3D", "SketchUp و3ds Max مدفوعة، وBlender مجاني."),
            S("heic heif", "صور الآيفون", "ويندوز 11 غالباً يفتحها. إذا طلب إضافة HEVC فهي مدفوعة بحدود دولار. المجاني: XnView MP."),
            S("cr2 cr3 nef arw dng orf rw2 raf", "صور كاميرات RAW", "إضافة Raw Image Extension مجانية من متجر مايكروسوفت."),
            S("rm rmvb flv f4v vob divx mts m2ts ts mkv 3gp", "فيديو بصيغ قديمة أو خاصة", "برنامج VLC المجاني يفتحها كلها."),
            S("rar 7z", "ملفات مضغوطة", "ويندوز 11 يفتحها وحده. إذا عاندت: 7-Zip مجاني."),
            S("epub mobi azw3 djvu", "كتب إلكترونية", "مجاني: Calibre أو SumatraPDF."),
            S("wps wri wks", "مستندات قديمة (Works)", "المجاني: LibreOffice."),
            S("mdf ldf fdb gdb bak", "قواعد بيانات", "يفتحها نفس البرنامج اللي سواها، مثل برنامج المحاسبة."),
            S("swf hlp", "صيغ ملغية", "ويندوز 11 ما يفتحها. ملفات swf يفتحها Ruffle المجاني."),
        };
    }

    /// <summary>Decides, folder by folder, what is personal and what belongs to Windows or to programs.</summary>
    sealed class ScanRules
    {
        readonly string winDir;
        readonly HashSet<string> programDirs = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        static HashSet<string> Set(string list) { return new HashSet<string>(list.Split('|'), StringComparer.OrdinalIgnoreCase); }

        static readonly HashSet<string> RootSkip = Set("$Recycle.Bin|RECYCLER|System Volume Information|Recovery|$WinREAgent|$Windows.~BT|$Windows.~WS|$WINDOWS.~Q|$INPLACE.~TR|$GetCurrent|$SysReset|Config.Msi|MSOCache|Boot|EFI|PerfLogs|WindowsApps|WpSystem|WUDownloadCache|DeliveryOptimization|OneDriveTemp|$AV_ASW|$AVG");
        static readonly HashSet<string> RootPrograms = Set("Program Files|Program Files (x86)|Program Files (Arm)|ProgramData");
        static readonly HashSet<string> RootFiles = Set("pagefile.sys|hiberfil.sys|swapfile.sys|DumpStack.log|DumpStack.log.tmp|bootmgr|BOOTNXT|BOOTSECT.BAK|bootTel.dat|ntldr|NTDETECT.COM|boot.ini|IO.SYS|MSDOS.SYS");
        static readonly HashSet<string> SystemUsers = Set("All Users|Default User|Default|defaultuser0|WDAGUtilityAccount");
        // Game stores and driver leftovers come again from their makers, so they start without a tick.
        static readonly HashSet<string> Again = Set("SteamLibrary|XboxGames|Epic Games|Riot Games|Intel|AMD|NVIDIA|SWSetup");
        static readonly HashSet<string> Junk = Set("Temp|tmp|Crashpad|CrashDumps|Temporary Internet Files|SoftwareDistribution|Windows Defender|WindowsApps|TempState|AC|Installer|ShaderCache|Service Worker|Crash Reports|Logs");
        // Inside program folders these hold only the owner's things, so everything in them is taken.
        static readonly string[] Whole = { @"\MobileSync", @"\Thunderbird\Profiles", @"\Microsoft\Signatures", @"\Microsoft\Sticky Notes",
            @"\Microsoft.MicrosoftStickyNotes_8wekyb3d8bbwe\LocalState", @"\.minecraft\saves", @"\Microsoft\Office\UnsavedFiles", @"\bookmarkbackups" };
        static readonly HashSet<string> Always = Set("pst|mdb|accdb|doc|docx|xls|xlsx|ppt|pptx|pub|psd|cdr|dwg|mdf|ldf|fdb|gdb|one|eml|vcf|kdbx");
        static readonly HashSet<string> From100K = Set("pdf|jpg|jpeg|heic|tif|tiff|bmp|cr2|nef|arw|dng|rtf|csv");
        static readonly HashSet<string> From1M = Set("mp4|mov|avi|mkv|wmv|3gp|mpg|vob|mp3|m4a|wav|amr|flac|bak|zip|rar|7z|png");

        public ScanRules(string windowsFolder, IEnumerable<string> installFolders)
        {
            winDir = windowsFolder.TrimEnd('\\');
            foreach (string f in installFolders) AddProgram(f);
        }

        /// <summary>Accepts an install folder only when it clearly belongs to a program, never a drive or a user's folder.</summary>
        void AddProgram(string f)
        {
            if (f == null) return;
            f = f.Trim().Trim('"').TrimEnd('\\').Replace('/', '\\');
            if (f.Length < 4 || f[1] != ':' || f[2] != '\\') return;
            string[] p = f.Split('\\');
            if (p[1].Equals("Users", StringComparison.OrdinalIgnoreCase) && p.Length <= 4) return;
            if (HasExe(f)) programDirs.Add(f);
        }

        static bool HasExe(string dir)
        {
            var l = new List<FindData>();
            if (Fs.List(dir, l) != 0) return false;
            foreach (var d in l) if (!d.IsDir && Kinds.Ext(d.Name) == "exe") return true;
            var inner = new List<FindData>(); int tries = 0;
            foreach (var d in l)
                if (d.IsDir && !d.IsLink && tries++ < 30 && Fs.List(dir + "\\" + d.Name, inner) == 0)
                    foreach (var x in inner) if (!x.IsDir && Kinds.Ext(x.Name) == "exe") return true;
            return false;
        }

        static string Last(string path) { return path.Substring(path.LastIndexOf('\\') + 1); }
        static string Up(string path) { int c = path.LastIndexOf('\\'); return c < 0 ? "" : path.Substring(0, c); }
        static bool Is(string a, string b) { return a.Equals(b, StringComparison.OrdinalIgnoreCase); }

        /// <param name="depth">1 for folders directly in the drive.</param>
        public Mode Classify(string path, string name, Mode parent, int depth, out Why why)
        {
            why = Why.None;
            string up = Up(path);
            if (depth == 1)
            {
                if (RootSkip.Contains(name)) { why = Why.SystemFile; return Mode.Skip; }
                if (Is(path, winDir) || ((Is(name, "Windows") || Is(name, "WINNT")) && Fs.DirExists(path + @"\System32"))) { why = Why.WindowsFiles; return Mode.Windows; }
                if (Is(name, "Windows.old") || name.StartsWith("Windows.old", StringComparison.OrdinalIgnoreCase)) { why = Why.WindowsFiles; return Mode.OldWindows; }
                if (RootPrograms.Contains(name)) { why = Why.ProgramFiles; return Mode.Personal; }
            }
            if (parent == Mode.Windows) { why = Why.WindowsFiles; return Is(name, "Fonts") ? Mode.Fonts : Mode.Skip; }
            if (parent == Mode.Fonts) { why = Why.WindowsFiles; return Mode.Skip; }
            if (parent == Mode.OldWindows) { why = Why.WindowsFiles; return Is(name, "Users") ? Mode.Normal : Mode.Skip; }
            if (Is(Last(up), "Users") && (depth == 2 || depth == 3) && SystemUsers.Contains(name)) { why = Why.SystemUser; return Mode.Skip; }
            if (Is(name, "AppData") && Is(Last(Up(up)), "Users")) { why = Why.AppSettings; return Mode.Personal; }
            if (parent == Mode.Personal)
            {
                if (path.EndsWith(@"\Local\Microsoft\Windows\Fonts", StringComparison.OrdinalIgnoreCase)) return Mode.Fonts;
                foreach (string w in Whole) if (path.EndsWith(w, StringComparison.OrdinalIgnoreCase)) return Mode.Normal;
                if (Junk.Contains(name) || name.IndexOf("cache", StringComparison.OrdinalIgnoreCase) >= 0) { why = Why.Cache; return Mode.Skip; }
                return Mode.Personal;
            }
            if (programDirs.Contains(path) || (depth <= 2 && StartsOff(name))) return Mode.Program;
            return parent;
        }

        public static bool StartsOff(string name) { return Again.Contains(name); }

        /// <summary>Files that are Windows' own, whatever folder rules say.</summary>
        public static bool IsSystemFile(string folder, string name, int depth)
        {
            if (depth == 0) return RootFiles.Contains(name);
            return name.StartsWith("ntuser.", StringComparison.OrdinalIgnoreCase) && Is(Last(Up(folder)), "Users");
        }

        /// <summary>Inside program folders: is this file of a kind people make themselves?</summary>
        public static bool IsPersonal(string folder, string name, long size)
        {
            string e = Kinds.Ext(name);
            if (Always.Contains(e)) return size > 0;
            // Outlook mail; programs keep tiny text files and uninstaller texts with this ending.
            if (e == "msg") return size >= 10 * 1024 && !name.StartsWith("unins", StringComparison.OrdinalIgnoreCase);
            if (From100K.Contains(e)) return size >= 100 * 1024;
            if (From1M.Contains(e)) return size >= 1 << 20;
            return Is(name, "Bookmarks") && folder.IndexOf(@"\User Data\", StringComparison.OrdinalIgnoreCase) >= 0
                || Is(name, "Bookmarks") && folder.IndexOf(@"\Opera Software\", StringComparison.OrdinalIgnoreCase) >= 0;
        }

        public static bool IsFont(string name)
        {
            string e = Kinds.Ext(name);
            return e == "ttf" || e == "otf" || e == "ttc";
        }
    }
}
