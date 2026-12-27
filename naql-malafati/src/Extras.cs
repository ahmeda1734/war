using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Management;
using System.Net;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using Microsoft.Win32;

namespace Naql
{
    sealed class App
    {
        public string Name, Version, Publisher, Folder;
        /// <summary>The name winget knows it by, or null when it must be installed by hand.</summary>
        public string Winget { get { return InstalledApps.WingetId(Name); } }
    }

    /// <summary>Programs installed on the old PC, as Windows lists them for uninstalling.</summary>
    static class InstalledApps
    {
        // Every id here was checked with "winget show" on a real Windows machine (tests/check-winget.ps1).
        static readonly string[] Known = {
            "google chrome|Google.Chrome", "mozilla firefox|Mozilla.Firefox", "mozilla thunderbird|Mozilla.Thunderbird", "brave|Brave.Brave", "opera stable|Opera.Opera",
            "vlc media player|VideoLAN.VLC", "winrar|RARLab.WinRAR", "7-zip|7zip.7zip", "adobe acrobat reader|Adobe.Acrobat.Reader.64-bit", "adobe acrobat (64-bit)|Adobe.Acrobat.Reader.64-bit",
            "adobe reader|Adobe.Acrobat.Reader.64-bit", "foxit|Foxit.FoxitReader", "sumatrapdf|SumatraPDF.SumatraPDF", "pdf24|geeksoftwareGmbH.PDF24Creator",
            "notepad++|Notepad++.Notepad++", "telegram desktop|Telegram.TelegramDesktop", "zoom|Zoom.Zoom", "discord|Discord.Discord", "viber|Rakuten.Viber", "signal|OpenWhisperSystems.Signal",
            "anydesk|AnyDesk.AnyDesk", "teamviewer|TeamViewer.TeamViewer", "ultraviewer|DucFabulous.UltraViewer", "internet download manager|Tonec.InternetDownloadManager",
            "free download manager|SoftDeluxe.FreeDownloadManager", "qbittorrent|qBittorrent.qBittorrent", "k-lite|CodecGuide.K-LiteCodecPack.Standard", "potplayer|Daum.PotPlayer",
            "kmplayer|PandoraTV.KMPlayer", "gom player|GOMLab.GOMPlayer", "mpc-hc|clsid2.mpc-hc", "aimp|AIMP.AIMP", "winamp|Winamp.Winamp", "spotify|Spotify.Spotify", "itunes|Apple.iTunes",
            "google drive|Google.GoogleDrive", "dropbox|Dropbox.Dropbox", "libreoffice|TheDocumentFoundation.LibreOffice", "wps office|Kingsoft.WPSOffice", "apache openoffice|Apache.OpenOffice",
            "gimp|GIMP.GIMP.3", "inkscape|Inkscape.Inkscape", "krita|KDE.Krita", "paint.net|dotPDN.PaintDotNet", "irfanview|IrfanSkiljan.IrfanView", "xnviewmp|XnSoft.XnViewMP",
            "faststone image viewer|FastStone.Viewer", "blender|BlenderFoundation.Blender", "canva|Canva.Canva", "capcut|ByteDance.CapCut", "audacity|Audacity.Audacity", "obs studio|OBSProject.OBSStudio",
            "handbrake|HandBrake.HandBrake", "bandicam|BandicamCompany.Bandicam", "sharex|ShareX.ShareX", "lightshot|Skillbrains.Lightshot", "greenshot|Greenshot.Greenshot",
            "ccleaner|Piriform.CCleaner", "revo uninstaller|RevoUninstaller.RevoUninstaller", "malwarebytes|Malwarebytes.Malwarebytes", "crystaldiskinfo|CrystalDewWorld.CrystalDiskInfo",
            "cpu-z|CPUID.CPU-Z", "cpuid cpu-z|CPUID.CPU-Z", "techpowerup gpu-z|TechPowerUp.GPU-Z", "cpuid hwmonitor|CPUID.HWMonitor", "everything|voidtools.Everything",
            "filezilla|TimKosse.FileZilla.Client", "winscp|WinSCP.WinSCP", "putty|PuTTY.PuTTY", "wireshark|WiresharkFoundation.Wireshark", "oracle vm virtualbox|Oracle.VirtualBox", "oracle virtualbox|Oracle.VirtualBox",
            "python 3|Python.Python.3.13", "git|Git.Git", "microsoft visual studio code|Microsoft.VisualStudioCode", "node.js|OpenJS.NodeJS.LTS", "java 8|Oracle.JavaRuntimeEnvironment",
            "android studio|Google.AndroidStudio", "unity hub|Unity.UnityHub", "arduino ide|ArduinoSA.IDE.stable", "code::blocks|Codeblocks.Codeblocks", "geogebra|GeoGebra.Classic",
            "google earth pro|Google.EarthPro", "calibre|calibre.calibre", "steam|Valve.Steam", "epic games launcher|EpicGames.EpicGamesLauncher", "ubisoft connect|Ubisoft.Connect",
            "ea app|ElectronicArts.EADesktop", "bluestacks|BlueStack.BlueStacks", "ldplayer|XuanZhi.LDPlayer", "dwg trueview|Autodesk.DWGTrueView", "microsoft teams|Microsoft.Teams", "powertoys|Microsoft.PowerToys" };

        // Small parts that arrive with other programs or with Windows itself.
        static readonly string[] Parts = { "microsoft visual c++", "microsoft .net", "microsoft windows desktop runtime", "microsoft asp.net", "windows sdk", "microsoft update health", "microsoft edge",
            "microsoft onedrive", "update for", "security update", "vulkan run time", "microsoft xna", "bonjour", "microsoft silverlight", "windows driver package", "microsoft policy platform" };

        public static string WingetId(string name)
        {
            string n = name.ToLowerInvariant();
            foreach (string k in Known)
            {
                int bar = k.IndexOf('|');
                // The name must end there or go on with a space or bracket: "Git 2.4" is Git, "GitHub Desktop" is not.
                if (n.StartsWith(k.Substring(0, bar), StringComparison.Ordinal) && (n.Length == bar || !char.IsLetter(n[bar]))) return k.Substring(bar + 1);
            }
            return null;
        }

        public static IEnumerable<string> AllIds() { foreach (string k in Known) yield return k.Substring(k.IndexOf('|') + 1); }

        public static List<App> Read()
        {
            var by = new SortedDictionary<string, App>(StringComparer.OrdinalIgnoreCase);
            const string path = @"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall";
            foreach (var view in new[] { RegistryView.Registry64, RegistryView.Registry32 })
                using (var root = RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, view)) From(root, path, by);
            using (var users = RegistryKey.OpenBaseKey(RegistryHive.Users, RegistryView.Default))
                foreach (string sid in users.GetSubKeyNames())
                    if (sid.StartsWith("S-1-5-21-", StringComparison.Ordinal) && !sid.EndsWith("_Classes", StringComparison.Ordinal)) From(users, sid + "\\" + path, by);
            return new List<App>(by.Values);
        }

        static void From(RegistryKey root, string path, SortedDictionary<string, App> into)
        {
            try
            {
                using (var list = root.OpenSubKey(path))
                {
                    if (list == null) return;
                    foreach (string id in list.GetSubKeyNames())
                        using (var k = list.OpenSubKey(id))
                        {
                            string name = k == null ? null : k.GetValue("DisplayName") as string;
                            if (string.IsNullOrWhiteSpace(name) || into.ContainsKey(name)) continue;
                            if (k.GetValue("ParentKeyName") != null || k.GetValue("ReleaseType") != null || Convert.ToString(k.GetValue("SystemComponent")) == "1") continue;
                            string low = name.ToLowerInvariant();
                            if (Array.Exists(Parts, x => low.StartsWith(x, StringComparison.Ordinal))) continue;
                            into[name] = new App { Name = name.Trim(), Version = k.GetValue("DisplayVersion") as string, Publisher = k.GetValue("Publisher") as string, Folder = k.GetValue("InstallLocation") as string };
                        }
                }
            }
            catch (System.Security.SecurityException) { }
            catch (UnauthorizedAccessException) { }
            catch (IOException) { }
        }

        public static W Pack(List<App> l) { var w = new W().I(l.Count); foreach (var a in l) w.S(a.Name).S(a.Version).S(a.Publisher); return w; }

        public static List<App> Parse(byte[] b)
        {
            var r = new R(b); var l = new List<App>();
            for (int n = r.I(); n > 0; n--) l.Add(new App { Name = r.S(), Version = r.S(), Publisher = r.S() });
            return l;
        }
    }

    /// <summary>Installs programs on the new PC with winget, the installer that comes with Windows 11.</summary>
    static class Winget
    {
        public static bool Here() { return Run("--version", 20000, null) == 0; }

        /// <summary>0 installed; other values are winget's own numbers.</summary>
        public static int Install(string id, Func<bool> cancel)
        {
            return Run("install --id " + id + " --exact --source winget --silent --accept-package-agreements --accept-source-agreements --disable-interactivity", 45 * 60000, cancel);
        }

        public static bool IsThere(int code) { return code == 0 || code == unchecked((int)0x8A15002B) || code == unchecked((int)0x8A150061); }

        static int Run(string args, int waitMs, Func<bool> cancel) { return Tool.Run("winget.exe", args, waitMs, cancel); }
    }

    static class Tool
    {
        /// <summary>Runs a Windows tool without a window. Gives its result number, or -1 when it could not run or was stopped.</summary>
        public static int Run(string exe, string args, int waitMs, Func<bool> cancel)
        {
            try
            {
                var i = new ProcessStartInfo(exe, args) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true };
                using (var p = Process.Start(i))
                {
                    p.OutputDataReceived += (s, e) => { }; p.ErrorDataReceived += (s, e) => { };
                    p.BeginOutputReadLine(); p.BeginErrorReadLine();
                    for (int t = 0; !p.WaitForExit(500); t += 500)
                        if (t > waitMs || (cancel != null && cancel())) { try { p.Kill(); } catch (InvalidOperationException) { } return -1; }
                    Log.Add(Path.GetFileName(exe) + " " + args + " -> " + p.ExitCode);
                    return p.ExitCode;
                }
            }
            catch (System.ComponentModel.Win32Exception e) { Log.Add(exe + ": " + e.Message); return -1; }
        }
    }

    sealed class Threat { public string Path, Name; public bool Gone; }

    /// <summary>Windows' own antivirus on the new PC.</summary>
    static class Defender
    {
        const string Space = @"\\.\root\Microsoft\Windows\Defender";

        static List<Dictionary<string, object>> Ask(string cls)
        {
            var l = new List<Dictionary<string, object>>();
            try
            {
                using (var s = new ManagementObjectSearcher(Space, "SELECT * FROM " + cls))
                    foreach (ManagementBaseObject o in s.Get())
                    {
                        var d = new Dictionary<string, object>();
                        foreach (PropertyData p in o.Properties) d[p.Name] = p.Value;
                        l.Add(d);
                    }
            }
            catch (ManagementException e) { Log.Add("defender " + cls + ": " + e.Message); }
            catch (UnauthorizedAccessException e) { Log.Add("defender " + cls + ": " + e.Message); }
            catch (System.Runtime.InteropServices.COMException e) { Log.Add("defender " + cls + ": " + e.Message); }
            return l;
        }

        static object Get(Dictionary<string, object> d, string k) { object v; return d.TryGetValue(k, out v) ? v : null; }

        static string MpCmdRun()
        {
            string best = null; Version top = null;
            string p = Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData) + @"\Microsoft\Windows Defender\Platform";
            if (Directory.Exists(p))
                foreach (string d in Directory.GetDirectories(p))
                {
                    Version v; string f = d + @"\MpCmdRun.exe";
                    if (File.Exists(f) && Version.TryParse(System.IO.Path.GetFileName(d).Split('-')[0], out v) && (top == null || v > top)) { top = v; best = f; }
                }
            return best ?? Environment.GetEnvironmentVariable("ProgramW6432") + @"\Windows Defender\MpCmdRun.exe";
        }

        /// <summary>Returns "clean", "found", "off" (another antivirus is in charge), "stopped" or "error N".</summary>
        public static string Scan(string dir, Func<bool> cancel)
        {
            var s = Ask("MSFT_MpComputerStatus");
            if (s.Count == 0 || !true.Equals(Get(s[0], "AntivirusEnabled"))) return "off";
            int e = Tool.Run(MpCmdRun(), "-Scan -ScanType 3 -File \"" + dir + "\"", int.MaxValue, cancel);
            if (e == -1 && cancel()) { Tool.Run(MpCmdRun(), "-Scan -Cancel", 60000, null); return "stopped"; }
            if (Threats(dir).Count > 0) return "found";
            return e == 0 ? "clean" : "error " + e;
        }

        /// <summary>What Defender has caught below this folder, with the names it gives.</summary>
        public static List<Threat> Threats(string dir)
        {
            var names = new Dictionary<string, string>();
            foreach (var t in Ask("MSFT_MpThreat")) names[Convert.ToString(Get(t, "ThreatID"))] = Convert.ToString(Get(t, "ThreatName"));
            var l = new List<Threat>(); var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var d in Ask("MSFT_MpThreatDetection"))
            {
                var res = Get(d, "Resources") as string[];
                if (res == null) continue;
                string name; names.TryGetValue(Convert.ToString(Get(d, "ThreatID")), out name);
                foreach (string r in res)
                {
                    int k = r.IndexOf(":_", StringComparison.Ordinal);
                    string p = k < 0 ? r : r.Substring(k + 2);
                    int inner = p.IndexOf("->", StringComparison.Ordinal);
                    if (inner > 0) p = p.Substring(0, inner);
                    if (p.StartsWith(@"\\?\", StringComparison.Ordinal)) p = p.Substring(4);
                    if (p.StartsWith(dir + "\\", StringComparison.OrdinalIgnoreCase) && !p.StartsWith(dir + "\\_Naql\\", StringComparison.OrdinalIgnoreCase) && seen.Add(p)) l.Add(new Threat { Path = p, Name = name ?? "?" });
                }
            }
            return l;
        }
    }

    /// <summary>Turns saved browser bookmarks into one file that any browser can import.</summary>
    static class Bookmarks
    {
        public const string Folder = "_مفضلة المتصفح";
        static readonly string[,] Browsers = { { @"\Google\Chrome\", "كروم" }, { @"\Microsoft\Edge\", "إيدج" }, { @"\BraveSoftware\", "برايف" }, { @"\Opera Software\", "أوبرا" }, { @"\Vivaldi\", "فيفالدي" }, { @"\Yandex\", "ياندكس" } };

        public static int Export(Manifest m, string dest)
        {
            string to = dest + "\\" + Folder; int made = 0;
            var newest = new Dictionary<DirRec, FileRec>();
            foreach (var f in m.Files)
            {
                if (f.State != St.Done) continue;
                if (f.Name.EndsWith(".jsonlz4", StringComparison.OrdinalIgnoreCase) && f.Dir.Name.Equals("bookmarkbackups", StringComparison.OrdinalIgnoreCase))
                {
                    FileRec had;
                    if (!newest.TryGetValue(f.Dir, out had) || string.CompareOrdinal(f.Name, had.Name) > 0) newest[f.Dir] = f;
                }
                if (!f.Name.Equals("Bookmarks", StringComparison.OrdinalIgnoreCase) || (f.Flags & Scanner.FPersonal) == 0) continue;
                byte[] b = Fs.ReadAll(dest + "\\" + f.Rel, 100 << 20);
                string html = b == null ? null : ToHtml(Encoding.UTF8.GetString(b));
                if (html == null) continue;
                string name = "متصفح";
                for (int i = 0; i < Browsers.GetLength(0); i++) if (f.Dir.Path.IndexOf(Browsers[i, 0], StringComparison.OrdinalIgnoreCase) >= 0) name = Browsers[i, 1];
                if (Fs.MakeDir(to) == 0 && Fs.WriteState(to + "\\" + name + " - " + User(f.Dir) + " - " + f.Dir.Name + ".html", Encoding.UTF8.GetBytes(html)) == 0) made++;
            }
            foreach (var f in newest.Values)
            {
                byte[] b = Fs.ReadAll(dest + "\\" + f.Rel, 100 << 20);
                if (b != null && Fs.MakeDir(to) == 0 && Fs.WriteState(to + "\\فايرفوكس - " + User(f.Dir) + " - " + f.Dir.Up.Name + ".jsonlz4", b) == 0) made++;
            }
            return made;
        }

        static string User(DirRec d)
        {
            string[] p = d.Path.Split('\\');
            for (int i = 0; i + 1 < p.Length; i++) if (p[i].Equals("Users", StringComparison.OrdinalIgnoreCase)) return p[i + 1];
            return "";
        }

        public static string ToHtml(string json)
        {
            try
            {
                var root = new JavaScriptSerializer { MaxJsonLength = int.MaxValue, RecursionLimit = 2000 }.DeserializeObject(json) as Dictionary<string, object>;
                object r;
                if (root == null || !root.TryGetValue("roots", out r) || !(r is Dictionary<string, object>)) return null;
                var s = new StringBuilder("<!DOCTYPE NETSCAPE-Bookmark-file-1>\r\n<META HTTP-EQUIV=\"Content-Type\" CONTENT=\"text/html; charset=UTF-8\">\r\n<TITLE>Bookmarks</TITLE>\r\n<H1>Bookmarks</H1>\r\n<DL><p>\r\n");
                int before = s.Length;
                foreach (var v in ((Dictionary<string, object>)r).Values) Add(s, v as Dictionary<string, object>, true);
                return s.Length == before ? null : s.Append("</DL><p>\r\n").ToString();
            }
            catch (ArgumentException) { return null; }
            catch (InvalidOperationException) { return null; }
        }

        static void Add(StringBuilder s, Dictionary<string, object> n, bool top)
        {
            object type, name, url, kids, added;
            if (n == null || !n.TryGetValue("type", out type)) return;
            n.TryGetValue("name", out name); n.TryGetValue("date_added", out added);
            long t; long.TryParse(added as string, out t);
            string when = " ADD_DATE=\"" + Math.Max(0, t / 1000000 - 11644473600L) + "\"";
            if ("url".Equals(type) && n.TryGetValue("url", out url))
                s.Append("<DT><A HREF=\"" + WebUtility.HtmlEncode(url as string) + "\"" + when + ">" + WebUtility.HtmlEncode(name as string) + "</A>\r\n");
            else if (n.TryGetValue("children", out kids) && kids is IEnumerable)
            {
                var l = new List<object>(); foreach (object k in (IEnumerable)kids) l.Add(k);
                if (top && l.Count == 0) return;
                s.Append("<DT><H3" + when + ">" + WebUtility.HtmlEncode(name as string) + "</H3>\r\n<DL><p>\r\n");
                foreach (object k in l) Add(s, k as Dictionary<string, object>, false);
                s.Append("</DL><p>\r\n");
            }
        }
    }

    static class FontSetup
    {
        /// <summary>Gives the copied fonts to Windows' own font installer. Returns how many it took.</summary>
        public static int Install(Manifest m, string dest)
        {
            int n = 0;
            try
            {
                string fonts = Environment.GetFolderPath(Environment.SpecialFolder.Fonts);
                dynamic folder = ((dynamic)Activator.CreateInstance(Type.GetTypeFromProgID("Shell.Application"))).NameSpace(0x14);
                foreach (var f in m.Files)
                {
                    if ((f.Flags & Scanner.FFont) == 0 || f.State != St.Done) continue;
                    if (!File.Exists(fonts + "\\" + f.Name)) folder.CopyHere(dest + "\\" + f.Rel, 0x614);
                    if (File.Exists(fonts + "\\" + f.Name)) n++;
                }
            }
            catch (Exception e) { Log.Add("fonts: " + e.Message); }
            Log.Add("fonts: " + n + " installed");
            return n;
        }
    }

    /// <summary>Lets this program through Windows' firewall while it runs, for the home network only.</summary>
    static class Firewall
    {
        const string Name = "Naql Malafati";

        static object New(string id) { var t = Type.GetTypeFromProgID(id); return t == null ? null : Activator.CreateInstance(t); }

        public static void Open()
        {
            try
            {
                dynamic policy = New("HNetCfg.FwPolicy2"), rule = New("HNetCfg.FWRule");
                if (policy == null || rule == null) return;
                policy.Rules.Remove(Name);
                rule.Name = Name; rule.ApplicationName = System.Reflection.Assembly.GetExecutingAssembly().Location;
                rule.Direction = 1; rule.Action = 1; rule.Profiles = int.MaxValue; rule.RemoteAddresses = "LocalSubnet"; rule.Enabled = true;
                policy.Rules.Add(rule);
                Log.Add("firewall: opened for this program");
            }
            catch (Exception e) { Log.Add("firewall: " + e.Message); }
        }

        public static void Close()
        {
            try { dynamic policy = New("HNetCfg.FwPolicy2"); if (policy != null) policy.Rules.Remove(Name); }
            catch (Exception e) { Log.Add("firewall: " + e.Message); }
        }
    }

    static class Desktop
    {
        /// <summary>An icon on the new PC's desktop. The old PC gets nothing.</summary>
        public static void AddIcon(string title)
        {
            try
            {
                string at = System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), title + ".lnk");
                if (File.Exists(at)) return;
                dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
                // The scripting host cannot make a name with Arabic letters on every system, so it is made plain and renamed.
                string plain = System.IO.Path.Combine(System.IO.Path.GetTempPath(), "naql-" + Process.GetCurrentProcess().Id + ".lnk");
                dynamic l = shell.CreateShortcut(plain);
                l.TargetPath = System.Reflection.Assembly.GetExecutingAssembly().Location;
                l.WorkingDirectory = AppDomain.CurrentDomain.BaseDirectory;
                l.Save();
                File.Move(plain, at);
            }
            catch (Exception e) { Log.Add("icon: " + e.Message); }
        }
    }
}
