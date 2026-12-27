using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;

namespace Naql
{
    /// <summary>
    /// Tests of single parts, plus helpers for run-windows.ps1:
    ///   Tests.exe                                    all checks here
    ///   Tests.exe relay IN OUT cut|stall BYTES...    passes a connection on and breaks it after each number of bytes
    ///   Tests.exe big PATH BYTES                     writes a big file with changing content
    ///   Tests.exe grow PATH MS                       keeps adding to a file, like a program that is writing it
    ///   Tests.exe ids | install ID                   winget names, and a real installation through our code
    /// </summary>
    static class Tests
    {
        static int bad, good;
        static void Is(bool ok, string what) { if (ok) good++; else { bad++; Console.WriteLine("FAIL " + what); } }
        static void Eq(object a, object b, string what) { Is(Equals(a, b), what + ": got <" + a + ">, wanted <" + b + ">"); }

        static int Main(string[] a)
        {
            try { Console.OutputEncoding = Encoding.UTF8; } catch (IOException) { }
            if (a.Length > 0 && a[0] == "relay") return Relay(int.Parse(a[1]), int.Parse(a[2]), a[3] == "stall", Array.ConvertAll(Rest(a, 4), long.Parse));
            if (a.Length > 0 && a[0] == "big") return Big(a[1], long.Parse(a[2]));
            if (a.Length > 0 && a[0] == "grow") return Grow(a[1], int.Parse(a[2]));
            if (a.Length > 0 && a[0] == "ids") { foreach (string id in InstalledApps.AllIds()) Console.WriteLine(id); return 0; }
            if (a.Length > 0 && a[0] == "install") { int r = Winget.Install(a[1], null); Console.WriteLine(r); return Winget.IsThere(r) ? 0 : 1; }
            string dir = Path.Combine(Path.GetTempPath(), "naql-tests-" + System.Diagnostics.Process.GetCurrentProcess().Id);
            Directory.CreateDirectory(dir);
            foreach (var t in new Action<string>[] { Bytes, Lines, Wording, Paths, Sorting, FolderRules, Lists, Links, Handshakes, CallBack, Marks, Files, Apps })
                try { t(dir); } catch (Exception e) { bad++; Console.WriteLine("FAIL " + t.Method.Name + ": " + e); }
            Console.WriteLine(good + " passed, " + bad + " failed");
            return bad == 0 ? 0 : 1;
        }

        static string[] Rest(string[] a, int from) { var r = new string[a.Length - from]; Array.Copy(a, from, r, 0, r.Length); return r; }

        static void Bytes(string dir)
        {
            string odd = "ملف عربي 😀 \uD83D.txt";
            byte[] b = new W().B(7).I(-5).L(long.MinValue + 3).S(odd).S(null).Raw(new byte[] { 1, 2 }).Done();
            var r = new R(b);
            Eq(r.B(), (byte)7, "byte"); Eq(r.I(), -5, "int"); Eq(r.L(), long.MinValue + 3, "long"); Eq(r.S(), odd, "odd name"); Eq(r.S(), "", "empty");
            Is(Hash.Same(r.Raw(2), 0, new byte[] { 1, 2 }, 0, 2) && !r.More, "raw");
            try { new R(new byte[] { 255, 255, 255, 127 }).S(); Is(false, "too long a name must be refused"); } catch (InvalidDataException) { good++; }
            Eq(Hash.Crc(Encoding.ASCII.GetBytes("123456789"), 0, 9), 0xCBF43926u, "crc");
            Eq(Hash.Hex(Hash.Sha(Encoding.ASCII.GetBytes("abc"), 0, 3)), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", "sha256");
        }

        static void Lines(string dir)
        {
            string f = dir + "\\marks.log";
            int after = 0;
            using (var j = new Journal(f)) { for (int i = 0; i < 1000; i++) j.Add("D " + i, () => Interlocked.Increment(ref after)); j.Drain(); Eq(after, 1000, "told after writing"); }
            File.AppendAllText(f, Journal.Seal("D 5000").Substring(0, 12));   // cut by a power failure
            var seen = new List<string>();
            Journal.Load(f, p => seen.Add(p[1]));
            Eq(seen.Count, 1000, "a torn line is ignored");
            using (var j = new Journal(f)) j.Add("D 7777", null);
            seen.Clear(); Journal.Load(f, p => seen.Add(p[1]));
            Eq(seen.Count, 1001, "goes on after a torn line"); Eq(seen[1000], "7777", "last line");
            string text = File.ReadAllText(f).Replace("D 500\n", "D 501\n");
            File.WriteAllText(f, text);
            seen.Clear(); Journal.Load(f, p => seen.Add(p[1]));
            Eq(seen.Count, 1000, "a changed line is ignored");
        }

        static void Wording(string dir)
        {
            Eq(Fmt.Files(1), "ملف واحد", "1"); Eq(Fmt.Files(2), "ملفين", "2"); Eq(Fmt.Files(5), "5 ملفات", "5"); Eq(Fmt.Files(11), "11 ملف", "11"); Eq(Fmt.Files(1103), "1,103 ملفات", "1103");
            Eq(Fmt.Size(1536), "1.5 كيلو", "size"); Eq(Fmt.Size(5L << 30), "5.0 گيگا", "gb"); Eq(Fmt.Time(30), "أقل من دقيقة", "t"); Eq(Fmt.Time(3 * 3600 + 120), "3 ساعات ودقيقتين", "t2"); Eq(Fmt.Time(86400), "يوم", "day");
            foreach (int c in new[] { 5, 32, 23, 100005, 100123, Code.Changed, 99999 }) Is(Words.Error(c).Length > 10, "words for " + c);
        }

        static void Paths(string dir)
        {
            Eq(Fmt.Shown(@"C:\Users\Ali"), "C:\\\u200EUsers\\\u200EAli", "plain"); Eq(Fmt.Shown(@"D:\صور\2019 رحلة\a صورة.jpg"), "D:\\\u200E\u202Bصور\u202C\\\u200E\u202B2019 رحلة\u202C\\\u200Ea صورة.jpg", "arabic");
            byte[] font; using (var s = typeof(Tests).Assembly.GetManifestResourceStream("font")) { font = new byte[s.Length]; s.Read(font, 0, font.Length); }
            Eq(FontSetup.NameOf(font), "Naql Test Regular", "font name"); Eq(FontSetup.NameOf(new byte[1000]), null, "no font"); Eq(FontSetup.NameOf(new byte[3]), null, "short");
            for (int i = 0; i < font.Length; i += 7) { var b = (byte[])font.Clone(); b[i] ^= 0xFF; FontSetup.NameOf(b); }   // damaged ones must not break it
        }

        static void Sorting(string dir)
        {
            Eq(Kinds.Of("صورة.JPG"), Kind.Photo, "jpg"); Eq(Kinds.Of("a.b.pdf"), Kind.Pdf, "pdf"); Eq(Kinds.Of("setup.EXE"), Kind.Program, "exe"); Eq(Kinds.Of("بدون نوع"), Kind.Other, "none"); Eq(Kinds.Of("x."), Kind.Other, "dot");
            foreach (string x in "exe msi bat scr vbs cmd com".Split(' ')) Eq(Kinds.Of("a." + x), Kind.Program, x);
            Is(ScanRules.IsPersonal(@"C:\Users\a\AppData\Local\Google\Chrome\User Data\Default\", "Bookmarks", 900), "bookmarks");
            Is(ScanRules.IsPersonal(@"C:\ProgramData\x\", "backup.mdb", 10), "database"); Is(!ScanRules.IsPersonal(@"C:\Program Files\x\", "icon.png", 5000), "icon"); Is(ScanRules.IsPersonal(@"C:\Program Files\x\", "دليل.pdf", 5000000), "pdf");
            Is(ScanRules.IsPersonal(@"C:\Program Files\x\", "رسالة.msg", 50000), "mail"); Is(!ScanRules.IsPersonal(@"C:\Program Files\x\", "unins000.msg", 25000), "uninstaller"); Is(!ScanRules.IsPersonal(@"C:\Program Files\x\", "ar.msg", 1500), "tcl");
        }

        static void FolderRules(string dir)
        {
            Directory.CreateDirectory(dir + @"\prog\bin"); File.WriteAllText(dir + @"\prog\bin\a.exe", "x"); Directory.CreateDirectory(dir + @"\notprog");
            var r = new ScanRules(@"C:\Windows", new[] { dir + @"\prog\", "\"" + dir + "\\notprog\"", null, "", @"C:\", @"D:", @"C:\Users\ali" });
            Why w;
            Func<string, Mode, int, Mode> c = (p, up, depth) => r.Classify(p, p.Substring(p.LastIndexOf('\\') + 1), up, depth, out w);
            Eq(c(@"C:\Windows", Mode.Normal, 1), Mode.Windows, "windows"); Eq(c(@"C:\Windows\Fonts", Mode.Windows, 2), Mode.Fonts, "fonts"); Eq(c(@"C:\Windows\System32", Mode.Windows, 2), Mode.Skip, "system32");
            Eq(c(@"C:\Program Files (x86)", Mode.Normal, 1), Mode.Personal, "programs"); Eq(c(@"C:\Users\ali\AppData", Mode.Normal, 3), Mode.Personal, "appdata"); Eq(c(@"C:\Users\ali\Desktop\AppData", Mode.Normal, 4), Mode.Normal, "own folder called AppData");
            Eq(c(@"D:\عمل\Windows", Mode.Normal, 2), Mode.Normal, "own folder called Windows"); Eq(c(@"D:\Program Files\x", Mode.Personal, 2), Mode.Personal, "inside programs");
            Eq(c(@"C:\Users\Default", Mode.Normal, 2), Mode.Skip, "default user"); Eq(c(@"C:\Users\Public", Mode.Normal, 2), Mode.Normal, "public"); Eq(c(@"C:\Windows.old", Mode.Normal, 1), Mode.OldWindows, "windows.old");
            Eq(c(@"C:\Windows.old\Users", Mode.OldWindows, 2), Mode.Normal, "old users"); Eq(c(@"C:\Windows.old\Windows", Mode.OldWindows, 2), Mode.Skip, "old windows");
            Eq(c(@"C:\$Recycle.Bin", Mode.Normal, 1), Mode.Skip, "bin"); Eq(c(@"C:\Users\a\AppData\Local\X\Cache", Mode.Personal, 6), Mode.Skip, "cache"); Eq(c(@"C:\Users\a\AppData\Roaming\Thunderbird\Profiles", Mode.Personal, 6), Mode.Normal, "mail");
            Eq(c(dir + @"\prog", Mode.Normal, 5), Mode.Program, "installed program"); Eq(c(dir + @"\notprog", Mode.Normal, 5), Mode.Normal, "no exe inside"); Eq(c(@"C:\Users\ali", Mode.Normal, 2), Mode.Normal, "a user is never a program"); Eq(c(@"D:\SteamLibrary", Mode.Normal, 1), Mode.Program, "steam");
        }

        static byte[] Batch(params string[] files)
        {
            var w = new W();
            w.B(Scanner.RDir).I(0).I(-1).S("C:").I(16).L(0).L(0).L(0).B(0);
            w.B(Scanner.RDir).I(1).I(0).S("صور").I(16).L(1).L(2).L(3).B(0);
            foreach (string f in files) { string[] p = f.Split('|'); w.B(Scanner.RFile).I(1).S(p[0]).L(long.Parse(p[1])).I(32).L(5).L(long.Parse(p[2])).L(7).B(0); }
            return w.Done();
        }

        static void Lists(string dir)
        {
            string f = dir + "\\list.bin"; byte[] b = Batch("أ.jpg|100|50", "setup.exe|900|60");
            using (var s = new FileStream(f, FileMode.Create)) { Manifest.WriteBatch(s, b, b.Length); Manifest.Seal(s, 4); }
            var m = Manifest.Load(f);
            Eq(m.Files.Count, 2, "files"); Eq(m.Files[0].Source, @"C:\صور\أ.jpg", "source"); Eq(m.Files[0].Rel, @"C\صور\أ.jpg", "place"); Eq(m.SystemLinks, 4L, "links");
            m.Sum(false); Eq(m.Dirs[0].Bytes, 100L, "without programs"); m.Sum(true); Eq(m.Dirs[0].Bytes, 1000L, "with programs");
            byte[] whole = File.ReadAllBytes(f);
            File.WriteAllBytes(f, new ArraySegment<byte>(whole, 0, whole.Length - 5).ToArraySafe()); Is(Manifest.Load(f) == null, "a cut list is refused");
            whole[60] ^= 1; File.WriteAllBytes(f, whole); Is(Manifest.Load(f) == null, "a damaged list is refused");
            m.Files[0].State = St.Done; m.Files[0].Alt = "x"; m.Files[1].State = St.Done; m.Dirs[1].Sel = false;
            var n = new Manifest(); byte[] c = Batch("setup.exe|900|61", "أ.jpg|100|50", "جديد.jpg|1|1"); n.Add(c, c.Length); n.CarryOver(m, true);
            Eq(n.Files[0].State, St.Pending, "changed is copied again"); Eq(n.Files[1].State, St.Done, "same stays done"); Eq(n.Files[1].Alt, "x", "its name"); Eq(n.Files[2].State, St.Pending, "new"); Is(!n.Dirs[1].Sel, "choice kept");
        }

        static byte[] ToArraySafe(this ArraySegment<byte> s) { var r = new byte[s.Count]; Array.Copy(s.Array, s.Offset, r, 0, s.Count); return r; }

        static void Links(string dir)
        {
            var found = new List<int>();
            using (var h = Listener())
            {
                int port = ((IPEndPoint)h.LocalEndPoint).Port;
                var t = new Thread(() =>
                {
                    using (var c = new Conn(h.Accept(), 5000))
                        for (int i = 0; i < 3; i++) { var f = c.Read(); found.Add(f.Len); c.Send(Op.Info, new byte[f.Len]); }
                });
                t.Start();
                using (var c = Conn.Dial(IPAddress.Loopback, port, 5000, 3000))
                    foreach (int n in new[] { 0, 5, Pool.Size }) { c.Send(Op.Scan, new byte[n]); var f = c.Read(); Eq(f.Len, n, "echo " + n); }
                t.Join();
            }
            Eq(found.Count, 3, "messages");
        }

        static Socket Listener() { var s = new Socket(AddressFamily.InterNetwork, SocketType.Stream, ProtocolType.Tcp); s.Bind(new IPEndPoint(IPAddress.Loopback, 0)); s.Listen(5); return s; }

        /// <summary>One meeting of the two sides. Gives both numbers shown, and what each side concluded.</summary>
        static string Meet(Identity old, Identity neu, bool yes, out string numberOld, out string numberNew)
        {
            string no = null, nn = null; bool ok = false; string result = "in";
            using (var h = Listener())
            {
                var t = new Thread(() => { try { using (var c = new Conn(h.Accept(), 5000)) { string who; ok = Handshake.Server(c, old, (n, num) => { no = num; return yes; }, out who); if (ok) c.Send(Op.Info, new byte[1]); Thread.Sleep(200); } } catch (IOException) { } });
                t.Start();
                try
                {
                    using (var c = Conn.Dial(IPAddress.Loopback, ((IPEndPoint)h.LocalEndPoint).Port, 5000, 3000)) { byte[] id; string name; Handshake.Client(c, neu, null, (num, n) => nn = num, out id, out name); Is(Hash.Same(id, 0, old.Id, 0, 16), "right id"); c.Read(); }
                }
                catch (RefusedException e) { result = e.Message; }
                t.Join();
            }
            numberOld = no; numberNew = nn;
            return result + (ok ? " in" : " out");
        }

        static void Handshakes(string dir)
        {
            string a, b;
            var old = new Identity(dir + "\\h", "old"); var neu = new Identity(dir + "\\h", "new");
            Eq(Meet(old, neu, false, out a, out b), "no out", "owner says no");
            Eq(Meet(old, neu, true, out a, out b), "in in", "first meeting"); Is(a == b && a.Length == 6, "same number on both: " + a + " " + b);
            Eq(Meet(new Identity(dir + "\\h", "old"), new Identity(dir + "\\h", "new"), false, out a, out b), "in in", "known after a restart, without asking"); Eq(a, null, "nobody was asked");
            var thief = new Identity(dir + "\\t", "new"); thief.Keep(old.Id, Hash.Random(32));
            Eq(Meet(old, thief, false, out a, out b), "no out", "a wrong key does not get in");
            Is(!File.ReadAllText(dir + "\\h\\old.keys").Contains(Convert.ToBase64String(old.Key(neu.Id))), "key is not kept open");
        }

        /// <summary>The old PC's firewall lets nobody in: it must hear the question and call the new PC itself.</summary>
        static void CallBack(string dir)
        {
            using (var h = new OldHost(new Identity(dir + "\\cb", "old")) { Drives = new string[0], Approve = (n, num, gone) => true })
            using (var e = new Engine(dir + "\\cb", new Identity(dir + "\\cb", "new"), 46999))
            {
                h.Start(46999); h.Port = 1;   // it now tells everyone a door that is shut
                e.Start();
                for (int i = 0; i < 300 && e.Phase != Phase.Choosing; i++) Thread.Sleep(100);
                Eq(e.Phase, Phase.Choosing, "the old PC called back"); Eq(e.PeerName, Environment.MachineName, "its name");
            }
        }

        static void Marks(string dir)
        {
            string json = "{\"roots\":{\"bookmark_bar\":{\"type\":\"folder\",\"name\":\"شريط\",\"date_added\":\"13300000000000000\",\"children\":[{\"type\":\"url\",\"name\":\"موقع <أ> & ب\",\"url\":\"https://example.com/?a=1&b=\\\"2\\\"\",\"date_added\":\"13300000000000000\"},{\"type\":\"folder\",\"name\":\"داخل\",\"children\":[]}]},\"other\":{\"type\":\"folder\",\"name\":\"o\",\"children\":[]}},\"version\":1}";
            string h = Bookmarks.ToHtml(json);
            Is(h.Contains("<A HREF=\"https://example.com/?a=1&amp;b=&quot;2&quot;\" ADD_DATE=\"1655526400\">موقع &lt;أ&gt; &amp; ب</A>"), "link: " + h); Is(h.Contains(">داخل</H3>"), "folder"); Is(Bookmarks.ToHtml("{bad") == null, "bad json"); Is(Bookmarks.ToHtml("{}") == null, "other json");
        }

        static void Files(string dir)
        {
            string deep = dir + "\\طويل"; for (int i = 0; i < 12; i++) deep += "\\" + new string((char)('a' + i), 40);
            Eq(Fs.MakeDir(deep), 0, "deep folder of " + deep.Length); Eq(Fs.MakeDir(deep), 0, "again"); Is(Fs.DirExists(deep), "there");
            int e; string f = deep + "\\ملف. ";
            using (var h = Fs.OpenWrite(f, false, out e)) { Eq(e, 0, "open odd name"); Eq(Fs.Write(h, new byte[1000], 0, 1000), 0, "write"); Eq(Fs.Flush(h), 0, "flush"); }
            using (var h = Fs.OpenVerify(f, out e)) { Eq(e, 0, "open again"); var buf = Pool.Get(); Eq(Fs.ReadAligned(h, buf, out e), 1000, "straight read"); Eq(Fs.ReadAligned(h, buf, out e), 0, "end"); Eq(e, 0, "end is no error"); Eq(Fs.SetTimes(h, 119600064000000000, 119600064000000001, 119600064000000002), 0, "times"); }
            AttrData a; Eq(Fs.Attr(f, out a), 0, "attr"); Eq(a.M, 119600064000000002, "date"); Eq(a.Size, 1000L, "size");
            using (var h = Fs.OpenWrite(deep + "\\b", false, out e)) { }
            Eq(Fs.MoveNew(deep + "\\b", f), 183, "never replaces"); Eq(Fs.Attr(f, out a), 0, "still there"); Eq(a.Size, 1000L, "untouched");
            Eq(Fs.SetAttr(deep + "\\b", Fs.ReadOnly | Fs.Hidden), 0, "read only"); Eq(Fs.MoveNew(deep + "\\b", deep + "\\c"), 0, "read-only files can be renamed"); Fs.DropOwn(deep + "\\c"); Eq(Fs.Attr(deep + "\\c", out a), 2, "dropped");
            foreach (bool keep in new[] { true, false })
            {
                Fs.OpenWrite(dir + "\\half", true, out e).Dispose(); Fs.SetAttr(dir + "\\half", Fs.ReadOnly | Fs.Hidden);
                using (var h = Fs.OpenWrite(dir + "\\half", keep, out e)) Eq(e, 0, "goes on with a half file that is marked read-only, keep " + keep);
            }
            Eq(Fs.WriteState(dir + "\\s", new byte[3]), 0, "state"); Eq(Fs.WriteState(dir + "\\s", new byte[4]), 0, "state again"); Eq(new FileInfo(dir + "\\s").Length, 4L, "newer"); Is(Fs.Free(dir + "\\not\\yet") > 0, "free space of a folder to come");
            Is(Sys.SleepMinutes() >= -1, "sleep"); Is(Sys.AllowReadAll(), "backup right");
        }

        static void Apps(string dir)
        {
            Eq(InstalledApps.WingetId("Google Chrome"), "Google.Chrome", "chrome"); Eq(InstalledApps.WingetId("7-Zip 19.00 (x64)"), "7zip.7zip", "7z"); Eq(InstalledApps.WingetId("Git version 2.40"), "Git.Git", "git"); Eq(InstalledApps.WingetId("GitHub Desktop"), null, "not git"); Eq(InstalledApps.WingetId("Steamship"), null, "not steam"); Eq(InstalledApps.WingetId("برنامج الأمين"), null, "own");
            var l = InstalledApps.Read(); Is(l.Count > 0, "reads the list"); Console.WriteLine("installed here: " + l.Count);
            Eq(InstalledApps.Parse(InstalledApps.Pack(l).Done()).Count, l.Count, "travels");
        }

        // ---------------------------------------------------------------- helpers for run-windows.ps1

        static int Relay(int from, int to, bool stall, long[] cuts)
        {
            var l = new TcpListener(IPAddress.Loopback, from); l.Start();
            for (int n = 0; ; n++)
            {
                var a = l.AcceptSocket(); var b = new Socket(AddressFamily.InterNetwork, SocketType.Stream, ProtocolType.Tcp);
                try { b.Connect(IPAddress.Loopback, to); } catch (SocketException) { a.Close(); n--; continue; }
                long left = n < cuts.Length ? cuts[n] : long.MaxValue; int k = n;
                bool dead = false;
                ParameterizedThreadStart pump = o =>
                {
                    var p = (Socket[])o; var buf = new byte[65536];
                    try
                    {
                        while (true)
                        {
                            int got = p[0].Receive(buf); if (got <= 0) break;
                            if (Interlocked.Add(ref left, -got) < 0)
                            {
                                if (!dead) { dead = true; Console.WriteLine((stall ? "stalled " : "cut ") + k); }
                                if (stall) Thread.Sleep(Timeout.Infinite);
                                break;
                            }
                            p[1].Send(buf, got, SocketFlags.None);
                        }
                    }
                    catch (SocketException) { }
                    catch (ObjectDisposedException) { }
                    // A real lost line gives no goodbye: abort instead of closing politely.
                    foreach (var s in new[] { a, b }) try { s.LingerState = new LingerOption(true, 0); s.Close(); } catch (ObjectDisposedException) { } catch (SocketException) { }
                };
                new Thread(pump) { IsBackground = true }.Start(new[] { a, b }); new Thread(pump) { IsBackground = true }.Start(new[] { b, a });
            }
        }

        static int Big(string path, long size)
        {
            var b = new byte[4 << 20]; long n = 0; uint x = 2463534242;
            using (var s = new FileStream(path, FileMode.Create, FileAccess.Write, FileShare.None, 1 << 20))
                while (n < size)
                {
                    for (int i = 0; i < b.Length; i += 4) { x ^= x << 13; x ^= x >> 17; x ^= x << 5; b[i] = (byte)x; b[i + 1] = (byte)(x >> 8); b[i + 2] = (byte)(x >> 16); b[i + 3] = (byte)(x >> 24); }
                    int k = (int)Math.Min(b.Length, size - n); s.Write(b, 0, k); n += k;
                }
            return 0;
        }

        static int Grow(string path, int ms)
        {
            var end = DateTime.UtcNow.AddMilliseconds(ms);
            using (var s = new FileStream(path, FileMode.OpenOrCreate, FileAccess.Write, FileShare.ReadWrite))
            {
                s.Seek(0, SeekOrigin.End);
                while (DateTime.UtcNow < end) { s.Write(new byte[1000], 0, 1000); s.Flush(); File.SetLastWriteTimeUtc(path, DateTime.UtcNow); Thread.Sleep(5); }
            }
            return 0;
        }
    }
}
