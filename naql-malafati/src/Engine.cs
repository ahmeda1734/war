using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using Microsoft.Win32.SafeHandles;

namespace Naql
{
    enum Phase { Searching, Pairing, Refused, Scanning, Choosing, Copying, Waiting, Paused, Checking, TrialDone, Antivirus, Rechecking, Done, Broken }

    sealed class DriveRec { public string Letter, Label; public long Total, Free; }
    sealed class PeerInfo { public string Name, Windows, User; public int Build, Sleep; public readonly List<DriveRec> Drives = new List<DriveRec>(); }

    /// <summary>What must survive a power cut: where to copy, from which PC, and how far we are.</summary>
    sealed class Job
    {
        public string Dest, Name = "", Stage = "copy";
        public byte[] Server; public int Gen = 1; public bool Programs;
        public string Dir { get { return Dest + @"\_Naql"; } }
        public string Tmp { get { return Dir + @"\tmp"; } }
        public string Files(int g) { return Dir + "\\files-" + g + ".bin"; }
        public string Marks(int g) { return Dir + "\\done-" + g + ".log"; }
        public string Picks(int g) { return Dir + "\\picks-" + g + ".txt"; }

        public void Save()
        {
            string s = "server=" + Hash.Hex(Server) + "\nname=" + Name + "\ngen=" + Gen + "\nprograms=" + (Programs ? 1 : 0) + "\nstage=" + Stage + "\n";
            int e = Fs.WriteState(Dir + "\\job.txt", Encoding.UTF8.GetBytes(s));
            if (e != 0) throw new DestException(e);
        }

        public static Job Load(string dest)
        {
            var j = new Job { Dest = dest };
            string f = j.Dir + "\\job.txt";
            if (!File.Exists(f)) return null;
            foreach (string line in File.ReadAllLines(f))
            {
                int k = line.IndexOf('=');
                if (k < 0) continue;
                string v = line.Substring(k + 1);
                switch (line.Substring(0, k))
                {
                    case "server": j.Server = Hash.FromHex(v); break;
                    case "name": j.Name = v; break;
                    case "gen": int.TryParse(v, out j.Gen); break;
                    case "programs": j.Programs = v == "1"; break;
                    case "stage": j.Stage = v; break;
                }
            }
            return j.Server == null ? null : j;
        }
    }

    sealed class StopException : Exception { }
    sealed class SkipException : Exception { }
    sealed class PauseException : Exception { }
    sealed class DestException : Exception { public readonly int Win32; public DestException(int e) : base("destination error " + e) { Win32 = e; } }

    /// <summary>The new PC's side: finds the old one, lists it, copies, checks, continues after any interruption.</summary>
    sealed class Engine : IDisposable
    {
        const int Silence = 45000, Window = 24 << 20, KeepFrom = 32 << 20, SaveEvery = 32, Data = 40;
        const uint AttrMask = Fs.ReadOnly | Fs.Hidden | Fs.System | Fs.Archive;

        readonly string home; readonly Identity me; readonly int port;
        readonly BlockingCollection<Action> orders = new BlockingCollection<Action>();
        readonly ManualResetEvent go = new ManualResetEvent(true);
        readonly HashSet<string> fonts = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        volatile bool stop, pause, skipLook, looking, skipVirus; volatile Conn line;
        Journal journal; Thread main; IPAddress lastIp; int lastPort;

        /// <summary>An address typed by the owner, tried together with the search.</summary>
        public volatile string Manual;
        public volatile Phase Phase = Phase.Searching;
        public volatile string Number, PeerName, Current, Problem;
        public volatile PeerInfo Peer; public volatile Manifest M; public volatile Job Job;
        public long FoundFiles, FoundBytes, TotalFiles, TotalBytes, DoneFiles, DoneBytes, FlyBytes, KeptBytes, RecheckBytes;
        public int Failed, Renamed, Quarantined, Edited;
        /// <summary>Copied by an earlier, finished run and since then moved or deleted here by the owner.</summary>
        public int Moved;
        public DirRec Trial;
        public List<App> Apps = new List<App>();
        public List<Threat> Threats = new List<Threat>();
        /// <summary>What came of the antivirus look: null not run yet.</summary>
        public string Virus;
        public string ReportFile;
        public DateTime Started = DateTime.Now;

        public Engine(string home, Identity me, int port)
        {
            this.home = home; this.me = me; this.port = port;
            foreach (string d in new[] { Environment.GetFolderPath(Environment.SpecialFolder.Fonts),
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData) + @"\Microsoft\Windows\Fonts" })
                if (Directory.Exists(d)) foreach (string f in Directory.GetFiles(d)) fonts.Add(Path.GetFileName(f));
            for (int i = 0; i < 4; i++) new Thread(SettleLoop) { IsBackground = true }.Start();
        }

        // ---------------------------------------------------------------- orders from the window

        public void Start() { main = new Thread(Main) { IsBackground = true }; main.Start(); }
        public void Pause() { pause = true; go.Reset(); Cut(); }
        public void Resume() { Problem = null; pause = false; go.Set(); }
        public void Begin(string dest, bool programs) { orders.Add(() => { Setup(dest, programs, "copy"); Work(); }); }
        public void Retry() { orders.Add(() => { Reset(f => f.State == St.Failed || f.State == St.Quarantined); Work(); }); }
        /// <summary>Copies only what is new or changed on the old PC since last time.</summary>
        public void Update() { orders.Add(() => { foreach (var f in M.Files) if (f.State == St.Done) f.Past = true; SetStage("check"); Work(); }); }
        public void Recheck() { orders.Add(RecheckAll); }
        /// <summary>Back to the list with the ticks; what was copied stays copied.</summary>
        public void ChooseAgain() { orders.Add(() => Phase = Phase.Choosing); }
        public void NewScan() { orders.Add(() => { Job = null; LookAtOldPc(); }); }
        public void SkipLastLook() { skipLook = true; Cut(); }
        public void SkipVirus() { skipVirus = true; }
        public void VirusScan() { orders.Add(() => { skipVirus = false; LookForViruses(); Phase = Phase.Done; }); }
        public void TryAgain() { go.Set(); }

        /// <summary>Copies one small folder first, so the owner can look at the result.</summary>
        public void BeginTrial(DirRec d, string dest, bool programs)
        {
            Trial = d;
            orders.Add(() =>
            {
                Setup(dest, programs, "trial");
                CopyTrial();
            });
        }

        void CopyTrial()
        {
            Func<DirRec, bool> below = x => { while (x != null && x != Trial) x = x.Up; return x != null; };
            CopyPass(f => below(f.Dir));
            FinishDirs(below);
            Phase = Phase.TrialDone;
        }

        void Cut() { var c = line; if (c != null) c.Dispose(); }
        public void Dispose() { stop = true; go.Set(); Cut(); orders.CompleteAdding(); if (main != null) main.Join(15000); if (journal != null) journal.Dispose(); journal = null; }

        void Check()
        {
            if (stop) throw new StopException();
            if (journal != null && journal.Broken != null) throw new DestException(112);
            if (looking && skipLook) throw new SkipException();
            if (pause) throw new PauseException();
        }

        void Nap(int ms) { for (; ms > 0 && !stop && !pause && !(looking && skipLook); ms -= 100) Thread.Sleep(100); }

        // ---------------------------------------------------------------- the main line

        public static Job LastJob(string home)
        {
            string f = Path.Combine(home, "last.txt");
            try { return File.Exists(f) ? Job.Load(File.ReadAllText(f).Trim()) : null; }
            catch (IOException) { return null; }
            catch (UnauthorizedAccessException) { return null; }
        }

        void Main()
        {
            Run(() =>
            {
                bool ready = Job != null && Open(Job);
                if (!ready) { Job = null; LookAtOldPc(); }
                else if (Job.Stage == "trial") Phase = Phase.Choosing;
                else if (Job.Stage == "done") { HereFiles = DoneFiles; HereBytes = DoneBytes; Phase = Phase.Done; }
                else Work();
            });
            foreach (var o in orders.GetConsumingEnumerable()) { if (stop) break; Run(o); }
        }

        void Run(Action a)
        {
            while (!stop)
                try { a(); return; }
                catch (StopException) { return; }
                catch (PauseException) { Phase = Phase.Paused; go.WaitOne(); }
                catch (DestException e)
                {
                    Log.Add("new: " + e.Message);
                    Problem = Words.Dest(e.Win32);
                    if (Phase == Phase.Choosing) return;   // nothing was copied yet: the owner picks another place or less
                    pause = true; go.Reset(); Phase = Phase.Paused; go.WaitOne();
                    a = () => { Mend(); if (Job.Stage == "trial") CopyTrial(); else Work(); };
                }
                catch (Exception e) { Log.Add("new: " + e); Problem = e.Message; Phase = Phase.Broken; return; }
        }

        /// <summary>After the disk came back or got room: make sure our own folder and notes are there again.</summary>
        void Mend()
        {
            int e = Fs.MakeDir(Job.Tmp);
            if (e != 0) throw new DestException(e);
            foreach (var d in M.Dirs) d.Made = false;
            if (journal == null || journal.Broken != null) { StartJournal(); Mark(); }
        }

        static bool IsLost(Exception e)
        {
            return e is IOException || e is SocketException || e is ObjectDisposedException || e is InvalidDataException || e is InvalidOperationException;
        }

        void Work()
        {
            skipLook = false;
            if (Job.Stage != "check") { CopyPass(null); SecondTry(); SetStage("check"); }
            else CopyPass(null);
            LastLook();
            Phase = Phase.Checking;
            FinishDirs(null);
            if (Compare(true) > 0) { CopyPass(null); Phase = Phase.Checking; FinishDirs(null); Compare(false); }
            Current = null;
            var rest = new List<FindData>();
            if (Fs.List(Job.Tmp, rest) == 0) foreach (var x in rest) if (!x.IsDir) Fs.DropOwn(Job.Tmp + "\\" + x.Name);
            Bookmarks.Export(M, Job.Dest);
            MarkThreats();
            ReportFile = Report.Write(this);
            SetStage("done");
            LookForViruses();
            Phase = Phase.Done;
        }

        /// <summary>Windows' own antivirus looks through everything that was copied. The owner may skip it.</summary>
        void LookForViruses()
        {
            if (skipVirus) return;
            Phase = Phase.Antivirus; Current = null;
            Virus = Defender.Scan(Job.Dest, () => skipVirus || stop);
            Log.Add("new: antivirus: " + Virus);
            MarkThreats();
            ReportFile = Report.Write(this);
        }

        /// <summary>Joins what Defender caught with our files: gone ones are quarantined, the rest only get a warning.</summary>
        void MarkThreats()
        {
            Threats = Defender.Threats(Job.Dest);
            if (Threats.Count == 0) return;
            var by = new Dictionary<string, FileRec>(StringComparer.OrdinalIgnoreCase);
            foreach (var f in M.Files) if (f.State == St.Done || f.State == St.Quarantined || f.Code == Code.Vanished) by[Job.Dest + "\\" + f.Rel] = f;
            foreach (var t in Threats)
            {
                FileRec f; AttrData a;
                t.Gone = Fs.Attr(t.Path, out a) != 0;
                if (!t.Gone || !by.TryGetValue(t.Path, out f) || f.State == St.Quarantined) continue;
                if (f.State == St.Done) { Interlocked.Decrement(ref DoneFiles); Interlocked.Add(ref DoneBytes, -f.Size); }
                if (f.State == St.Failed) Interlocked.Decrement(ref Failed);
                Quarantine(f);
            }
        }

        void SetStage(string s) { Job.Stage = s; Job.Save(); }

        // ---------------------------------------------------------------- finding the old PC

        /// <summary>Keeps trying until the old PC answers and accepts us. Knows it by its id and name, never by address.</summary>
        Conn Connect(Phase waiting)
        {
            // The old PC may be able to call us when we cannot reach it, so we leave a door open too.
            var back = new TcpListener(IPAddress.Any, 0); back.Start();
            int backPort = ((IPEndPoint)back.LocalEndpoint).Port;
            byte[] only = Job != null ? Job.Server : null;
            try
            {
                while (true)
                {
                    Check();
                    Phase = waiting;
                    foreach (var dial in Ways(only, back, backPort))
                    {
                        Check();
                        Conn c = null;
                        try
                        {
                            c = dial(); if (c == null) continue;
                            line = c;
                            byte[] id; string name;
                            Handshake.Client(c, me, only, (num, n) => { Number = num; PeerName = n; Phase = Phase.Pairing; }, out id, out name);
                            Number = null; PeerName = name; server = id;
                            Log.Add("new: connected to " + name + " at " + c.Remote);
                            return c;
                        }
                        catch (RefusedException e)
                        {
                            c.Dispose(); Number = null;
                            Log.Add("new: refused: " + e.Message);
                            if (e.Message == "version") { Problem = "النسختين مو نفس الشي. استعمل نفس ملف البرنامج على الحاسبتين."; Nap(3000); }
                            if (e.Message == "no") { Phase = Phase.Refused; go.Reset(); go.WaitOne(); Phase = waiting; }
                        }
                        catch (Exception e)
                        {
                            if (c != null) c.Dispose();
                            Number = null;
                            if (!IsLost(e)) throw;
                            if (Environment.TickCount - lastTrouble > 15000) { lastTrouble = Environment.TickCount; Log.Add("new: could not get in: " + e.Message); }
                        }
                    }
                    Nap(1500);
                }
            }
            finally { back.Stop(); }
        }

        int searches; byte[] server; int lastTrouble = Environment.TickCount - 60000;

        IEnumerable<Func<Conn>> Ways(byte[] only, TcpListener back, int backPort)
        {
            foreach (var f in Finder.Search(port, 1500, backPort, ++searches % 5 == 0))
                if ((only == null || Hash.Same(only, 0, f.Id, 0, 16)) && !Hash.Same(f.Id, 0, me.Id, 0, 16))
                    yield return () => { var c = Conn.Dial(f.Ip, f.Port, Silence, 3000); lastIp = f.Ip; lastPort = f.Port; return c; };
            if (back.Pending()) yield return () => new Conn(back.AcceptSocket(), Silence);
            string typed = Manual;
            if (!string.IsNullOrEmpty(typed)) yield return () => ByName(typed);
            if (Job != null && Job.Name != "") yield return () => ByName(Job.Name);
            if (lastIp != null) yield return () => Conn.Dial(lastIp, lastPort, Silence, 3000);
        }

        Conn ByName(string address)
        {
            int p = port, k = address.LastIndexOf(':');
            if (k > 0 && int.TryParse(address.Substring(k + 1), out p)) address = address.Substring(0, k);
            foreach (var ip in Dns.GetHostAddresses(address))
                if (ip.AddressFamily == AddressFamily.InterNetwork) return Conn.Dial(ip, p, Silence, 3000);
            return null;
        }

        // ---------------------------------------------------------------- listing the old PC

        void LookAtOldPc()
        {
            while (true)
                try
                {
                    using (var c = Connect(Phase.Searching)) { Phase = Phase.Scanning; M = Scan(c, Path.Combine(home, "scan.bin")); }
                    Phase = Phase.Choosing;
                    return;
                }
                catch (Exception e) { if (!IsLost(e)) throw; Log.Add("new: scan interrupted: " + e.Message); }
        }

        static Frame Want(Conn c, Op op)
        {
            var f = c.Read();
            if (f.Op != op) throw new InvalidDataException("expected " + op + ", got " + f.Op);
            return f;
        }

        Manifest Scan(Conn c, string file)
        {
            c.Send(Op.Info, null);
            var r = Want(c, Op.Info).Reader();
            var p = new PeerInfo { Name = r.S(), Windows = r.S(), Build = r.I(), Sleep = r.I(), User = r.S() };
            for (int n = r.I(); n > 0; n--) p.Drives.Add(new DriveRec { Letter = r.S(), Label = r.S(), Total = r.L(), Free = r.L() });
            Peer = p; FoundFiles = FoundBytes = 0;
            c.Send(Op.Apps, null);
            var list = Want(c, Op.Apps);
            byte[] apps = list.Reader().Raw(list.Len);
            Apps = InstalledApps.Parse(apps);
            File.WriteAllBytes(Path.Combine(home, "apps.bin"), apps);
            c.Send(Op.Scan, null);
            var m = new Manifest();
            using (var s = new FileStream(file, FileMode.Create, FileAccess.Write, FileShare.None, 1 << 16))
                while (true)
                {
                    var f = c.Read();
                    if (f.Op == Op.ScanDone)
                    {
                        r = f.Reader(); r.L(); r.L(); m.SystemLinks = r.L();
                        Manifest.Seal(s, m.SystemLinks);
                        Log.Add("new: scan found " + m.Files.Count + " files, " + m.Bytes + " bytes, " + m.Dirs.Count + " folders, " + m.Notes.Count + " notes");
                        return m;
                    }
                    if (f.Op != Op.ScanBatch) throw new InvalidDataException("scan");
                    Manifest.WriteBatch(s, f.B, f.Len);
                    m.Add(f.B, f.Len);
                    f.Release();
                    FoundFiles = m.Files.Count; FoundBytes = m.Bytes;
                    if (m.Dirs.Count > 0) Current = m.Dirs[m.Dirs.Count - 1].Path;
                }
        }

        // ---------------------------------------------------------------- the job on disk

        void Setup(string dest, bool programs, string stage)
        {
            dest = dest.TrimEnd('\\');
            if (Job == null || !Job.Dest.Equals(dest, StringComparison.OrdinalIgnoreCase))
            {
                foreach (var f in M.Files) { f.State = St.Pending; f.Alt = null; f.Tries = 0; }
                foreach (var d in M.Dirs) d.Made = false;
                var j = new Job { Dest = dest, Server = Job != null ? Job.Server : server, Name = PeerName ?? "", Stage = stage };
                int e = Fs.MakeDir(j.Tmp);
                if (e != 0) throw new DestException(e);
                Fs.SetAttr(j.Dir, Fs.Hidden);
                var old = Job.Load(dest);
                string from = Job != null ? Job.Files(Job.Gen) : Path.Combine(home, "scan.bin");
                if (old != null)
                {
                    j.Gen = old.Gen + 1;
                    if (Hash.Same(old.Server, 0, j.Server, 0, 16)) { var m = Read(old); if (m != null) M.CarryOver(m, false); }
                }
                File.Copy(from, j.Files(j.Gen), true);
                using (var s = new FileStream(j.Files(j.Gen), FileMode.Open, FileAccess.ReadWrite)) s.Flush(true);
                Job = j;
                StartJournal();
                Fs.WriteState(Path.Combine(home, "last.txt"), Encoding.UTF8.GetBytes(dest));
            }
            Job.Programs = programs; Job.Stage = stage;
            SavePicks();
            Job.Save();
            Mark();
            long free = Free();
            if (free >= 0 && free < TotalBytes - DoneBytes) throw new DestException(112);
        }

        public long Free() { return Fs.Free(Job != null ? Job.Dest : @"C:"); }

        void SavePicks()
        {
            var s = new StringBuilder();
            foreach (var d in M.Dirs) if (!d.Sel) s.Append(d.Id).Append('\n');
            int e = Fs.WriteState(Job.Picks(Job.Gen), Encoding.ASCII.GetBytes(s.ToString()));
            if (e != 0) throw new DestException(e);
        }

        static string Pack(string s) { return s == null ? "-" : Convert.ToBase64String(new W().S(s).Done()); }
        static string DoneLine(FileRec f) { return "D " + f.Index + " " + f.Size + " " + f.C + " " + f.M + " " + f.S1 + " " + f.S2 + " " + Pack(f.Alt); }

        /// <summary>A fresh journal for this list, starting with everything already known to be done.</summary>
        void StartJournal()
        {
            if (journal != null) journal.Dispose();
            File.Delete(Job.Marks(Job.Gen));
            journal = new Journal(Job.Marks(Job.Gen));
            foreach (var f in M.Files) if (f.State == St.Done) journal.Add(DoneLine(f), null);
            journal.Drain();
        }

        /// <summary>Reads a saved list together with its journal and choices. Null when it is not whole.</summary>
        static Manifest Read(Job j)
        {
            var m = Manifest.Load(j.Files(j.Gen));
            if (m == null) return null;
            Journal.Load(j.Marks(j.Gen), p =>
            {
                int i;
                if (p.Length < 4 || !int.TryParse(p[1], out i) || i >= m.Files.Count) return;
                var f = m.Files[i];
                if (p[0] == "F") { f.State = p[2] == "Q" ? St.Quarantined : St.Failed; f.Code = int.Parse(p[3]); }
                if (p[0] != "D" || p.Length != 8) return;
                f.Code = 0;
                f.State = St.Done; f.Size = long.Parse(p[2]); f.C = long.Parse(p[3]); f.M = long.Parse(p[4]); f.S1 = long.Parse(p[5]); f.S2 = long.Parse(p[6]);
                if (p[7] != "-") f.Alt = new R(Convert.FromBase64String(p[7])).S();
            });
            if (File.Exists(j.Picks(j.Gen)))
                foreach (string line in File.ReadAllLines(j.Picks(j.Gen))) { int id; if (int.TryParse(line, out id) && id < m.Dirs.Count) m.Dirs[id].Sel = false; }
            return m;
        }

        bool Open(Job j)
        {
            var m = Read(j);
            if (m == null) return false;
            M = m; PeerName = j.Name;
            string apps = Path.Combine(home, "apps.bin");
            if (File.Exists(apps)) try { Apps = InstalledApps.Parse(File.ReadAllBytes(apps)); } catch (InvalidDataException) { }
            Fs.MakeDir(j.Tmp);
            journal = new Journal(j.Marks(j.Gen));
            Mark(j.Stage == "done");
            Log.Add("new: continuing, " + DoneFiles + " of " + TotalFiles + " files are done");
            return true;
        }

        /// <summary>Decides for every file whether it is to be copied, and adds up the totals.</summary>
        void Mark(bool keepFailed = false)
        {
            long tf = 0, tb = 0, df = 0, db = 0;
            Failed = 0; Renamed = 0; Quarantined = 0; Edited = 0;
            foreach (var f in M.Files)
            {
                if (keepFailed && (f.State == St.Failed || f.State == St.Quarantined))
                {
                    if (f.State == St.Failed) Failed++; else Quarantined++;
                    tf++; tb += f.Size;
                    continue;
                }
                if (f.State != St.Done)
                    f.State = !f.Dir.Sel ? St.NotPicked : f.Kind == Kind.Program && !Job.Programs ? St.ProgramOff
                        : (f.Flags & Scanner.FCloud) != 0 ? St.CloudOnly
                        : (f.Flags & Scanner.FFont) != 0 && fonts.Contains(f.Name) ? St.HaveFont : St.Pending;
                if (f.State == St.Done) { df++; db += f.Size; }
                if (f.State == St.Done || f.State == St.Pending) { tf++; tb += f.Size; }
            }
            TotalFiles = tf; TotalBytes = tb; DoneFiles = df; DoneBytes = db; FlyBytes = 0; CountKept();
            foreach (var f in M.Files) if (f.State == St.Done && f.Alt != null) Renamed++;
        }

        readonly Dictionary<int, long> kept = new Dictionary<int, long>();

        /// <summary>What is safe on the disk of an unfinished big file. It counts as progress, so that a pause does not look like a loss.</summary>
        void Keep(int index, long bytes)
        {
            lock (kept)
            {
                long had; kept.TryGetValue(index, out had);
                if (bytes > 0) kept[index] = bytes; else kept.Remove(index);
                Interlocked.Add(ref KeptBytes, bytes - had);
            }
        }

        void CountKept()
        {
            lock (kept) { kept.Clear(); KeptBytes = 0; }
            if (!Directory.Exists(Job.Tmp)) return;
            foreach (string map in Directory.GetFiles(Job.Tmp, "*.map"))
                try
                {
                    int i;
                    if (!int.TryParse(Path.GetFileNameWithoutExtension(map), out i) || i < 0 || i >= M.Files.Count || M.Files[i].State != St.Pending) continue;
                    byte[] b = File.ReadAllBytes(map);
                    if (b.Length < 16) continue;
                    var f = M.Files[i]; var r = new R(b);
                    if (r.L() == f.Size && r.L() == f.M && File.Exists(Part(f, ".part"))) Keep(i, Math.Min(f.Size, (b.Length - 16) / 32 * (long)Pool.Block));
                }
                catch (IOException) { }
                catch (UnauthorizedAccessException) { }
        }

        void Reset(Func<FileRec, bool> which)
        {
            foreach (var f in M.Files) if (which(f)) { f.State = St.Pending; f.Tries = 0; }
            Mark();
        }

        /// <summary>Scans the old PC once more, keeps what is done and copies what is new or changed.</summary>
        void LastLook()
        {
            while (true)
                try
                {
                    Manifest m;
                    int gen = Job.Gen + 1;
                    looking = true;
                    Check();
                    using (var c = Connect(Phase.Waiting)) { Phase = Phase.Checking; m = Scan(c, Job.Files(gen)); }
                    looking = false;
                    var failed = new Dictionary<string, FileRec>();
                    foreach (var f in M.Files) if (f.State == St.Failed || f.State == St.Quarantined) failed[f.Source] = f;
                    m.CarryOver(M, true);
                    int before = Job.Gen;
                    M = m; Job.Gen = gen;
                    StartJournal(); SavePicks(); Job.Save();
                    foreach (string old in new[] { Job.Files(before), Job.Marks(before), Job.Picks(before) }) File.Delete(old);
                    Mark();
                    // What just failed is not tried a third time here; the owner can press "try again".
                    if (failed.Count > 0)
                        foreach (var f in M.Files)
                        {
                            FileRec o;
                            if (f.State != St.Pending || !failed.TryGetValue(f.Source, out o) || o.Size != f.Size || o.M != f.M) continue;
                            f.State = o.State; f.Code = o.Code;
                            if (o.State == St.Failed) Failed++; else Quarantined++;
                        }
                    CopyPass(null); SecondTry();
                    return;
                }
                catch (SkipException) { looking = false; return; }
                catch (PauseException) { looking = false; Phase = Phase.Paused; go.WaitOne(); }
                catch (Exception e)
                {
                    looking = false;
                    if (!IsLost(e)) throw;
                    if (skipLook) return;
                    Log.Add("new: last look interrupted: " + e.Message);
                }
        }

        // ---------------------------------------------------------------- copying

        FileRec asking; bool moved;

        void CopyPass(Func<FileRec, bool> only)
        {
            int same = 0; FileRec stuck = null;
            try
            {
                while (true)
                {
                    var todo = M.Files.FindAll(f => f.State == St.Pending && (only == null || only(f)));
                    if (todo.Count == 0) return;
                    asking = null; moved = false;
                    try
                    {
                        Check();
                        using (var c = Connect(Phase.Waiting)) { Phase = Phase.Copying; Copy(c, todo); }
                        Drain();
                    }
                    catch (PauseException) { Drain(); Phase = Phase.Paused; go.WaitOne(); }
                    catch (Exception e)
                    {
                        if (!IsLost(e)) throw;
                        Drain();
                        if (pause || stop) continue;
                        Log.Add("new: line lost: " + e.Message);
                        // The same file breaking the line again and again must not stop everything after it.
                        if (asking == null || moved || asking != stuck) { stuck = asking; same = 0; }
                        else if (++same >= 5) { Fail(asking, Code.Breaks); same = 0; }
                        Phase = Phase.Waiting;
                        Nap(1000);
                    }
                }
            }
            finally { Drain(); }
        }

        /// <summary>Files that were open or changing get one more chance after everything else.</summary>
        void SecondTry()
        {
            int n = 0;
            foreach (var f in M.Files)
                if (f.State == St.Failed && (f.Code == 32 || f.Code == 33 || f.Code == 23 || f.Code == 1117 || f.Code < 0)) { f.State = St.Pending; f.Tries = 1; n++; }
            if (n == 0) return;
            Log.Add("new: second try for " + n);
            Interlocked.Add(ref Failed, -n);
            CopyPass(null);
        }

        sealed class Incoming
        {
            public FileRec F; public long Size, C, M, A; public uint Attrs;
            public byte[] Buf, Sum; public int Len;
            public SafeFileHandle H; public string Tmp; public List<byte[]> Sums; public int Saved;
            public long Got;
        }
        sealed class Asked { public FileRec F; public long Size; }

        void Copy(Conn c, List<FileRec> todo)
        {
            var asked = new Queue<Asked>();
            long bytes = 0; int next = 0;
            Incoming x = null;
            try
            {
                while (true)
                {
                    Check();
                    while (next < todo.Count && asked.Count < 500 && (asked.Count == 0 || bytes + todo[next].Size <= Window))
                    {
                        var f = todo[next++];
                        c.Send(Op.Get, new W().I(f.Index).S(f.Source).L(f.Size).L(f.M).I(SavedPart(f)).Done(), false);
                        asked.Enqueue(new Asked { F = f, Size = f.Size });
                        bytes += f.Size;
                    }
                    c.Flush();
                    if (asked.Count == 0) return;
                    var fr = c.Read();
                    var r = fr.Reader();
                    var a = asked.Peek();
                    asking = a.F;
                    if (r.I() != a.F.Index) throw new InvalidDataException("order");
                    if (fr.Op == Op.Begin) x = StartFile(a.F, r);
                    else if (fr.Op == Op.Block && x != null) Take(x, fr);
                    else if (fr.Op == Op.End)
                    {
                        asked.Dequeue(); bytes -= a.Size;
                        int code = r.I();
                        var y = x; x = null;
                        if (code == 0 && y != null && y.Got == y.Size) Settle(y);
                        else { if (y != null) Forget(y); if (code == 0) code = Code.Changed; Trouble(a.F, code); }
                    }
                    else throw new InvalidDataException("copy");
                }
            }
            finally { if (x != null) KeepPart(x); }
        }

        string Part(FileRec f, string ext) { return Job.Tmp + "\\" + f.Index + ext; }

        /// <summary>How many blocks of this file are already safe from an interrupted copy.</summary>
        int SavedPart(FileRec f) { var s = LoadPart(f); return s == null ? 0 : s.Count; }

        List<byte[]> LoadPart(FileRec f)
        {
            string map = Part(f, ".map"), part = Part(f, ".part");
            if (f.Size < KeepFrom || !File.Exists(map) || !File.Exists(part)) return null;
            byte[] b = File.ReadAllBytes(map);
            if (b.Length < 16) return null;
            var r = new R(b);
            if (r.L() != f.Size || r.L() != f.M) return null;
            int n = (int)Math.Min((b.Length - 16) / 32, new FileInfo(part).Length / Pool.Block);
            if (n == 0) return null;
            var sums = new List<byte[]>(n);
            for (int i = 0; i < n; i++) sums.Add(r.Raw(32));
            // The last few blocks were being written when the power went: read them again before trusting them.
            int e; byte[] buf = Pool.Get();
            using (var h = Fs.OpenVerify(part, out e))
                for (int i = Math.Max(0, n - SaveEvery); i < n && e == 0; i++)
                {
                    if (Fs.Seek(h, (long)i * Pool.Block) != 0 || Fs.ReadAligned(h, buf, out e) != Pool.Block || !Hash.Same(Hash.Sha(buf, 0, Pool.Block), 0, sums[i], 0, 32))
                    { sums.RemoveRange(i, n - i); break; }
                }
            Pool.Put(buf);
            return e != 0 || sums.Count == 0 ? null : sums;
        }

        Incoming StartFile(FileRec f, R r)
        {
            var x = new Incoming { F = f, Size = r.L(), C = r.L(), M = r.L(), A = r.L(), Attrs = (uint)r.I() };
            int start = r.I();
            Current = f.Source;
            if (x.Size != f.Size) Interlocked.Add(ref TotalBytes, x.Size - f.Size);
            f.Size = x.Size; f.C = x.C; f.M = x.M;
            Keep(f.Index, 0);
            if (x.Size <= Pool.Block) return x;
            x.Tmp = Part(f, ".part");
            x.Sums = (start > 0 ? LoadPart(f) : null) ?? new List<byte[]>();
            if (x.Sums.Count != start) throw new InvalidDataException("saved part changed");
            x.Saved = start;
            int e;
            x.H = Fs.OpenWrite(x.Tmp, start > 0, out e);
            if (e == 0 && start > 0) { e = Fs.Seek(x.H, (long)start * Pool.Block); if (e == 0) e = Fs.Cut(x.H); }
            if (e != 0) { x.H.Dispose(); throw new DestException(e); }
            if (start == 0) Fs.DropOwn(Part(f, ".map")); else Log.Add("new: continuing " + f.Source + " from block " + start);
            x.Got = (long)start * Pool.Block;
            Interlocked.Add(ref FlyBytes, x.Got);
            return x;
        }

        void Take(Incoming x, Frame fr)
        {
            var r = fr.Reader(); r.I();
            int block = r.I(), n = fr.Len - Data;
            byte[] sum = r.Raw(32);
            if (block != x.Got / Pool.Block || n <= 0 || x.Got + n > x.Size) throw new InvalidDataException("block order");
            if (x.H == null) { x.Buf = fr.B; x.Len = n; x.Sum = sum; }
            else
            {
                if (!Hash.Same(Hash.Sha(fr.B, Data, n), 0, sum, 0, 32)) throw new InvalidDataException("block damaged on the way");
                int e = Fs.Write(x.H, fr.B, Data, n);
                fr.Release();
                if (e != 0) throw new DestException(e);
                x.Sums.Add(sum);
                if (x.Size >= KeepFrom && x.Sums.Count - x.Saved >= SaveEvery) SaveMap(x);
            }
            x.Got += n; moved = true;
            Interlocked.Add(ref FlyBytes, n);
        }

        /// <summary>First the blocks reach the disk, then the note that says so.</summary>
        void SaveMap(Incoming x)
        {
            int e = Fs.Flush(x.H);
            if (e != 0) throw new DestException(e);
            using (var s = new FileStream(Part(x.F, ".map"), FileMode.OpenOrCreate, FileAccess.Write))
            {
                var w = new W().L(x.Size).L(x.M);
                if (x.Saved == 0) s.Write(w.Done(), 0, 16);
                s.Seek(16 + 32L * x.Saved, SeekOrigin.Begin);
                for (int i = x.Saved; i < x.Sums.Count; i++) s.Write(x.Sums[i], 0, 32);
                s.SetLength(s.Position);
                s.Flush(true);
            }
            x.Saved = x.Sums.Count;
        }

        void KeepPart(Incoming x)
        {
            if (x.Buf != null) Pool.Put(x.Buf);
            try { if (x.H != null && x.Size >= KeepFrom && x.Sums.Count > x.Saved) SaveMap(x); }
            catch (DestException) { }
            catch (IOException) { }
            finally
            {
                if (x.H != null) x.H.Dispose();
                if (x.Size >= KeepFrom) Keep(x.F.Index, (long)x.Saved * Pool.Block);
                Interlocked.Add(ref FlyBytes, -x.Got);
            }
        }

        void Forget(Incoming x)
        {
            Interlocked.Add(ref FlyBytes, -x.Got);
            if (x.Buf != null) Pool.Put(x.Buf);
            if (x.H == null) return;
            x.H.Dispose();
            Fs.DropOwn(x.Tmp); Fs.DropOwn(Part(x.F, ".map"));
        }

        void Fail(FileRec f, int code)
        {
            f.State = St.Failed; f.Code = code;
            Interlocked.Increment(ref Failed);
            journal.Add("F " + f.Index + " F " + code, null);
            Log.Add("new: failed " + code + ": " + f.Source);
        }

        void Quarantine(FileRec f)
        {
            f.State = St.Quarantined; f.Code = 225;
            Interlocked.Increment(ref Quarantined);
            journal.Add("F " + f.Index + " Q 225", null);
            Log.Add("new: taken by the antivirus: " + f.Source);
        }

        /// <summary>The old PC could not give this file. A file that changed under our hands is asked again.</summary>
        void Trouble(FileRec f, int code)
        {
            if ((code == Code.Changed || code == Code.Damaged || code == Code.BadDisk) && ++f.Tries < 3) { f.State = St.Pending; return; }
            Fail(f, code);
        }

        // ---------------------------------------------------------------- making each file safe

        readonly Queue<Incoming> settle = new Queue<Incoming>();
        int settling; long settleBytes; int badWrites;

        void Settle(Incoming x)
        {
            lock (settle)
            {
                while (settleBytes > 64 << 20) Monitor.Wait(settle);
                settle.Enqueue(x); settleBytes += x.Len + 4096;
                Monitor.PulseAll(settle);
            }
        }

        void Drain()
        {
            lock (settle) while (settle.Count > 0 || settling > 0) Monitor.Wait(settle);
            if (journal != null) journal.Drain();
        }

        void SettleLoop()
        {
            while (true)
            {
                Incoming x;
                lock (settle)
                {
                    while (settle.Count == 0) Monitor.Wait(settle);
                    x = settle.Dequeue(); settling++;
                }
                int cost = x.Len + 4096;
                try { SettleOne(x); }
                catch (Exception e) { Log.Add("new: " + e); Interlocked.Add(ref FlyBytes, -x.Size); Trouble(x.F, Code.BadDisk); }
                finally { lock (settle) { settling--; settleBytes -= cost; Monitor.PulseAll(settle); } }
            }
        }

        void SettleOne(Incoming x)
        {
            var f = x.F; int e = 0;
            if (x.H == null)
            {
                bool good = x.Len == 0 || Hash.Same(Hash.Sha(x.Buf, Data, x.Len), 0, x.Sum, 0, 32);
                x.Tmp = Part(f, ".new");
                if (good)
                    using (var h = Fs.OpenWrite(x.Tmp, false, out e))
                    {
                        if (e == 0 && x.Len > 0) e = Fs.Write(h, x.Buf, Data, x.Len);
                        if (e == 0) e = Fs.Flush(h);
                    }
                if (x.Buf != null) { Pool.Put(x.Buf); x.Buf = null; }
                if (!good) { Interlocked.Add(ref FlyBytes, -x.Size); Trouble(f, Code.Damaged); return; }
            }
            else { e = Fs.Flush(x.H); x.H.Dispose(); }

            if (e == 0) e = ReadBack(x);
            uint attrs = x.Attrs & AttrMask;
            if (e == 0 && attrs != Fs.Archive) e = Fs.SetAttr(x.Tmp, attrs);
            if (e == 0) e = MakeDir(f.Dir);
            if (e == 0) e = Place(x);
            if (e != 0)
            {
                Interlocked.Add(ref FlyBytes, -x.Size);
                Fs.DropOwn(x.Tmp); if (x.H != null) Fs.DropOwn(Part(f, ".map"));
                WriteTrouble(f, e);
                return;
            }
            if (x.H != null) Fs.DropOwn(Part(f, ".map"));
            badWrites = 0;
            f.Code = 0; f.State = St.Done;
            long size = x.Size;
            journal.Add(DoneLine(f), () =>
            {
                Interlocked.Increment(ref DoneFiles); Interlocked.Add(ref DoneBytes, size); Interlocked.Add(ref FlyBytes, -size);
            });
        }

        /// <summary>Reads the file back from the disk itself and compares it with what the old PC read; then sets the dates.</summary>
        int ReadBack(Incoming x)
        {
            int e; byte[] buf = Pool.Get();
            try
            {
                using (var h = Fs.OpenVerify(x.Tmp, out e))
                {
                    if (e != 0) return e;
                    long total = 0; byte[] all = x.Sums == null ? x.Sum : null;
                    var whole = x.Sums == null ? null : new W();
                    for (int i = 0; ; i++)
                    {
                        int n = Fs.ReadAligned(h, buf, out e);
                        if (e != 0) return e;
                        if (n == 0) break;
                        byte[] want = x.Sums == null ? x.Sum : i < x.Sums.Count ? x.Sums[i] : null;
                        if (want == null || !Hash.Same(Hash.Sha(buf, 0, n), 0, want, 0, 32)) return Code.BadDisk;
                        if (whole != null) whole.Raw(want);
                        total += n;
                    }
                    if (total != x.Size) return Code.BadDisk;
                    if (whole != null) all = Hash.Sha(whole.Buffer, 0, whole.Length);
                    if (all != null) { x.F.S1 = BitConverter.ToInt64(all, 0); x.F.S2 = BitConverter.ToInt64(all, 8); }
                    return Fs.SetTimes(h, x.C, x.A, x.M);
                }
            }
            finally { Pool.Put(buf); }
        }

        int MakeDir(DirRec d)
        {
            if (d.Made) return 0;
            lock (fonts)
            {
                int e = Fs.MakeDir(Job.Dest + "\\" + d.Rel);
                if (e == 0) d.Made = true;
                return e;
            }
        }

        static string AltName(string name, int k)
        {
            string tail = k == 1 ? " (من القديمة)" : " (من القديمة " + k + ")";
            int dot = name.LastIndexOf('.');
            string b = dot > 0 ? name.Substring(0, dot) : name, x = dot > 0 ? name.Substring(dot) : "";
            if (x.Length > 40) { b = name; x = ""; }
            if (b.Length + tail.Length + x.Length > 250) b = b.Substring(0, 250 - tail.Length - x.Length);
            return b + tail + x;
        }

        /// <summary>Gives the finished file its real name. Never replaces: same content is kept, other content stays beside it.</summary>
        int Place(Incoming x)
        {
            string dir = Job.Dest + "\\" + x.F.Dir.Rel + "\\";
            x.F.Alt = null;
            for (int k = 0; k < 1000; k++)
            {
                string name = k == 0 ? x.F.Name : AltName(x.F.Name, k);
                int e = Fs.MoveNew(x.Tmp, dir + name);
                if (e == 183 || e == 80)
                {
                    if (!SameFile(x.Tmp, dir + name, x.Size)) continue;
                    Fs.DropOwn(x.Tmp);
                    Fs.SetTimes(dir + name, x.C, x.A, x.M);
                    e = 0;
                }
                if (e == 0 && k > 0) { x.F.Alt = name; Interlocked.Increment(ref Renamed); }
                return e;
            }
            return 183;
        }

        static bool SameFile(string a, string b, long size)
        {
            AttrData d; int ea, eb;
            if (Fs.Attr(b, out d) != 0 || (d.Attrs & Fs.Directory) != 0 || d.Size != size) return false;
            byte[] p = Pool.Get(), q = Pool.Get();
            try
            {
                using (var x = Fs.OpenRead(a, out ea)) using (var y = Fs.OpenRead(b, out eb))
                {
                    if (ea != 0 || eb != 0) return false;
                    while (true)
                    {
                        int n = Fs.Read(x, p, 0, Pool.Block, out ea), m = Fs.Read(y, q, 0, Pool.Block, out eb);
                        if (ea != 0 || eb != 0 || n != m || !Hash.Same(p, 0, q, 0, n)) return false;
                        if (n == 0) return true;
                    }
                }
            }
            finally { Pool.Put(p); Pool.Put(q); }
        }

        /// <summary>The new PC could not keep this file.</summary>
        void WriteTrouble(FileRec f, int e)
        {
            Log.Add("new: write error " + e + ": " + f.Source);
            if (e == 3)
            {
                // A folder we had made was taken away meanwhile: make it again next time.
                for (var d = f.Dir; d != null; d = d.Up) d.Made = false;
                Fs.MakeDir(Job.Tmp);
            }
            if (e == 225 || e == 226 || e == 2)
            {
                // Our fresh file was refused or taken away: that is the antivirus.
                Quarantine(f);
                return;
            }
            if (e == 112 || e == 39 || Interlocked.Increment(ref badWrites) >= 12)
            {
                badWrites = 0;
                Problem = Words.Dest(e);
                Pause();
                return;
            }
            Trouble2(f, e);
        }

        void Trouble2(FileRec f, int e) { if (++f.Tries < 3) f.State = St.Pending; else Fail(f, e == Code.BadDisk ? e : 100000 + e); }

        // ---------------------------------------------------------------- closing up

        /// <summary>Makes the empty folders too, then puts every folder's own dates back, inner ones first.</summary>
        void FinishDirs(Func<DirRec, bool> only)
        {
            var need = new bool[M.Dirs.Count];
            foreach (var f in M.Files) if (f.State == St.Done) need[f.Dir.Id] = true;
            for (int i = need.Length - 1; i >= 0; i--)
            {
                var d = M.Dirs[i];
                if (only != null && !only(d)) continue;
                if (d.Sel && (d.Flags & Scanner.DPersonal) == 0) need[i] = true;
                if (!need[i]) continue;
                if (d.Up != null) need[d.Up.Id] = true;
                Current = d.Path;
                int e = MakeDir(d);
                string p = Job.Dest + "\\" + d.Rel;
                if (e == 0 && d.M != 0) e = Fs.SetTimes(p, d.C, d.A, d.M);
                if (e == 0 && (d.Attrs & 7) != 0) e = Fs.SetAttr(p, d.Attrs & 7);
                if (e != 0) Log.Add("new: folder " + d.Path + ": error " + e);
            }
        }

        public long HereFiles, HereBytes;

        /// <summary>Looks at every copied file on the new disk: there, same size, same date. Returns how many must be copied again.</summary>
        int Compare(bool again)
        {
            int redo = 0; Edited = 0; Moved = 0; HereFiles = HereBytes = 0;
            foreach (var f in M.Files)
            {
                if (f.State != St.Done) continue;
                AttrData a;
                int e = Fs.Attr(Job.Dest + "\\" + f.Rel, out a);
                if (e == 0)
                {
                    HereFiles++; HereBytes += a.Size;
                    f.Code = a.Size == f.Size && Math.Abs(a.M - f.M) < 20000001 ? 0 : 1;
                    if (f.Code != 0) Edited++;
                }
                else if (f.Past) Moved++;
                else if (again && f.Code != Code.Vanished) { f.State = St.Pending; f.Code = Code.Vanished; f.Alt = null; redo++; Interlocked.Decrement(ref DoneFiles); Interlocked.Add(ref DoneBytes, -f.Size); }
                else { Interlocked.Decrement(ref DoneFiles); Interlocked.Add(ref DoneBytes, -f.Size); Fail(f, Code.Vanished); }
            }
            return redo;
        }

        /// <summary>Reads every copied file again on the new PC and compares it with the fingerprint taken while copying.</summary>
        void RecheckAll()
        {
            Phase = Phase.Rechecking; RecheckBytes = 0; int bad = 0;
            byte[] buf = Pool.Get();
            foreach (var f in M.Files)
            {
                if (stop) break;
                if (f.State != St.Done || f.Code != 0) continue;
                Current = f.Rel;
                int e; long s1 = 0, s2 = 0; var whole = new W(); byte[] one = null;
                using (var h = Fs.OpenRead(Job.Dest + "\\" + f.Rel, out e))
                    while (e == 0 && !stop)
                    {
                        int n = Fs.Read(h, buf, 0, Pool.Block, out e);
                        if (n == 0) break;
                        one = Hash.Sha(buf, 0, n); whole.Raw(one);
                        Interlocked.Add(ref RecheckBytes, n);
                    }
                if (whole.Length > 32) one = Hash.Sha(whole.Buffer, 0, whole.Length);
                if (one != null) { s1 = BitConverter.ToInt64(one, 0); s2 = BitConverter.ToInt64(one, 8); }
                if (e == 0 && s1 == f.S1 && s2 == f.S2) continue;
                bad++; f.Code = 1; Edited++;
                Log.Add("new: recheck differs: " + f.Rel);
            }
            Pool.Put(buf);
            Log.Add("new: recheck done, " + bad + " differ");
            ReportFile = Report.Write(this);
            Phase = Phase.Done;
        }

        /// <summary>A small folder with a few photos or documents, best with an Arabic name.</summary>
        public DirRec PickTrial()
        {
            DirRec best = null; double top = -1;
            var kinds = new int[M.Dirs.Count]; var arabic = new bool[M.Dirs.Count];
            foreach (var f in M.Files)
            {
                if (f.Kind == Kind.Photo || f.Kind == Kind.Pdf || f.Kind == Kind.Doc) kinds[f.Dir.Id]++;
                foreach (char ch in f.Name) if (ch >= 0x600 && ch < 0x700) { arabic[f.Dir.Id] = true; break; }
            }
            foreach (var d in M.Dirs)
            {
                if (d.Up == null || !d.Sel || (d.Flags & (Scanner.DPersonal | Scanner.DProgram)) != 0 || d.Files < 2 || d.Files > 300 || d.Bytes > 500L << 20) continue;
                double score = Math.Min(kinds[d.Id], 20) + (arabic[d.Id] ? 15 : 0) - Math.Abs(d.Files - 30) / 30.0;
                if (kinds[d.Id] > 0 && score > top) { top = score; best = d; }
            }
            return best;
        }
    }
}
