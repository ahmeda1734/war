using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Threading;
using System.Threading.Tasks;

namespace Naql
{
    /// <summary>
    /// The old PC's side. It answers questions: what is on the drives, and what is inside this file.
    /// Nothing in this class creates, changes, moves or deletes anything on the old PC.
    /// </summary>
    sealed class OldHost : IDisposable
    {
        const int Silence = 60000;
        readonly Identity me;
        readonly CancellationTokenSource stop = new CancellationTokenSource();
        TcpListener tcp; System.Net.Sockets.UdpClient udp;
        int live, asks, lastDial = Environment.TickCount;

        public string[] Drives;
        /// <summary>Shows the other PC's name and the number, waits for the owner. The last argument says the caller gave up.</summary>
        public Func<string, string, Func<bool>, bool> Approve;
        public int Port;
        public volatile string Peer, Current;
        public long SentBytes, SentFiles;
        public bool Connected { get { return live > 0; } }

        public OldHost(Identity me) { this.me = me; Drives = FindDrives(); }

        /// <summary>Every disk that is there, also plugged-in flash drives. Not CDs and not network places. A locked disk stays in the list, so the report can say so.</summary>
        static string[] FindDrives()
        {
            var l = new List<string>();
            foreach (var d in DriveInfo.GetDrives())
                if (d.DriveType == DriveType.Fixed || (d.DriveType == DriveType.Removable && d.IsReady)) l.Add(d.Name.Substring(0, 1).ToUpperInvariant());
            return l.ToArray();
        }

        public void Start(int port)
        {
            try { tcp = new TcpListener(IPAddress.Any, port); tcp.Start(); }
            catch (SocketException) { tcp = new TcpListener(IPAddress.Any, 0); tcp.Start(); }
            Port = ((IPEndPoint)tcp.LocalEndpoint).Port;
            udp = Finder.Listen(port, me.Id, () => Port, Asked);
            Run(() =>
            {
                while (!stop.IsCancellationRequested)
                {
                    Socket s;
                    try { s = tcp.AcceptSocket(); }
                    catch (SocketException) { if (stop.IsCancellationRequested) return; continue; }
                    catch (ObjectDisposedException) { return; }
                    catch (InvalidOperationException) { return; }
                    asks = 0;
                    var c = new Conn(s, Silence);
                    Run(() => Serve(c));
                }
            });
            Log.Add("old: listening on " + Port + ", drives " + string.Join(",", Drives));
        }

        static void Run(ThreadStart a) { var t = new Thread(a); t.IsBackground = true; t.Start(); }

        /// <summary>When the new PC keeps asking but cannot get in (a firewall here), call it back instead.</summary>
        void Asked(IPAddress from, int port)
        {
            if (live > 0 || port <= 0 || ++asks < 4 || Environment.TickCount - lastDial < 5000) return;
            lastDial = Environment.TickCount;
            Run(() =>
            {
                try { var c = Conn.Dial(from, port, Silence, 4000); Log.Add("old: called back " + from); Serve(c); }
                catch (IOException) { }
                catch (SocketException) { }
            });
        }

        void Serve(Conn c)
        {
            Interlocked.Increment(ref live);
            string name = null;
            try
            {
                using (c)
                {
                    if (!Handshake.Server(c, me, (n, num) => Approve(n, num, () => c.Closed), out name)) return;
                    Peer = name;
                    Log.Add("old: connected to " + name + " at " + c.Remote);
                    new Session(this, c).Run();
                }
            }
            catch (IOException e) { Log.Add("old: line to " + name + " ended: " + e.Message); }
            catch (SocketException e) { Log.Add("old: line to " + name + " ended: " + e.Message); }
            catch (ObjectDisposedException) { }
            catch (Exception e) { Log.Add("old: " + e); }
            finally { Interlocked.Decrement(ref live); Current = null; }
        }

        public void Dispose()
        {
            stop.Cancel();
            if (tcp != null) tcp.Stop();
            if (udp != null) udp.Close();
        }

        sealed class Out { public Op Op; public byte[] B; public int Len; public Task Sum; }

        sealed class Session
        {
            readonly OldHost host; readonly Conn c;
            readonly BlockingCollection<Frame> work = new BlockingCollection<Frame>();
            readonly BlockingCollection<Out> outq = new BlockingCollection<Out>(16);
            readonly CancellationTokenSource end;
            readonly string win = Environment.GetFolderPath(Environment.SpecialFolder.Windows).TrimEnd('\\');

            public Session(OldHost h, Conn c) { host = h; this.c = c; end = CancellationTokenSource.CreateLinkedTokenSource(h.stop.Token); }

            public void Run()
            {
                var a = new Thread(() => Guard(Work)); var b = new Thread(() => Guard(Push));
                a.IsBackground = b.IsBackground = true; a.Start(); b.Start();
                try
                {
                    while (true)
                    {
                        var f = c.Read();
                        if (f.Op == Op.Bye) return;
                        work.Add(f);
                    }
                }
                finally { end.Cancel(); c.Dispose(); a.Join(); b.Join(); }
            }

            void Guard(Action x)
            {
                try { x(); }
                catch (OperationCanceledException) { }
                catch (IOException) { }
                catch (ObjectDisposedException) { }
                catch (Exception e) { Log.Add("old: " + e); }
                finally { end.Cancel(); c.Dispose(); }
            }

            void Push()
            {
                while (true)
                {
                    Out o;
                    if (!outq.TryTake(out o)) { c.Flush(); o = outq.Take(end.Token); }
                    if (o.Sum == null) { c.Send(o.Op, o.B, false); continue; }
                    o.Sum.Wait();
                    c.SendReady(o.B, o.Len);
                    Interlocked.Add(ref host.SentBytes, o.Len);
                    Pool.Put(o.B);
                }
            }

            void Say(Op op, W w) { outq.Add(new Out { Op = op, B = w.Done() }, end.Token); }

            void Work()
            {
                foreach (var f in work.GetConsumingEnumerable(end.Token))
                {
                    var r = f.Reader();
                    if (f.Op == Op.Get) SendFile(r.I(), r.S(), r.L(), r.L(), r.I());
                    else if (f.Op == Op.Info) Say(Op.Info, Describe());
                    else if (f.Op == Op.Apps) Say(Op.Apps, InstalledApps.Pack(InstalledApps.Read()));
                    else if (f.Op == Op.Scan)
                    {
                        var folders = new List<string>();
                        foreach (var a in InstalledApps.Read()) folders.Add(a.Folder);
                        var s = new Scanner(new ScanRules(win, folders), b => { outq.Add(new Out { Op = Op.ScanBatch, B = b }, end.Token); }, end.Token);
                        using (new Timer(_ => host.Current = s.Current, null, 200, 200)) s.Run(host.Drives);
                        host.Current = null;
                        Say(Op.ScanDone, new W().L(s.Files).L(s.Bytes).L(s.SystemLinks));
                    }
                }
            }

            W Describe()
            {
                var w = new W().S(Environment.MachineName).S(WinInfo.Name).I(WinInfo.Build).I(Sys.SleepMinutes()).S(Environment.UserName).I(host.Drives.Length);
                foreach (string l in host.Drives)
                {
                    string label = ""; long total = 0, free = 0;
                    try { var d = new DriveInfo(l); label = d.VolumeLabel; total = d.TotalSize; free = d.TotalFreeSpace; }
                    catch (IOException) { }
                    catch (UnauthorizedAccessException) { }
                    w.S(l).S(label).L(total).L(free);
                }
                return w;
            }

            bool Allowed(string p)
            {
                if (p.Length < 4 || p[1] != ':' || p[2] != '\\' || (p + "\\").Contains("\\..\\")) return false;
                if (Array.IndexOf(host.Drives, p.Substring(0, 1).ToUpperInvariant()) < 0) return false;
                return !p.StartsWith(win + "\\", StringComparison.OrdinalIgnoreCase) || p.StartsWith(win + "\\Fonts\\", StringComparison.OrdinalIgnoreCase);
            }

            void Finish(int idx, int code) { Say(Op.End, new W().I(idx).I(code)); }

            void SendFile(int idx, string path, long size, long time, int start)
            {
                host.Current = path;
                int err;
                if (!Allowed(path)) { Finish(idx, 5); return; }
                using (var h = Fs.OpenRead(path, out err))
                {
                    HandleInfo a;
                    if (err == 0) err = Fs.Info(h, out a); else a = new HandleInfo();
                    if (err != 0) { Finish(idx, err); return; }
                    if (a.Size != size || a.M != time) start = 0;
                    Say(Op.Begin, new W().I(idx).L(a.Size).L(a.C).L(a.M).L(a.A).I((int)a.Attrs).I(start));
                    long pos = (long)start * Pool.Block;
                    if (start > 0 && (err = Fs.Seek(h, pos)) != 0) { Finish(idx, err); return; }
                    for (int k = start; pos < a.Size; k++)
                    {
                        int want = (int)Math.Min(Pool.Block, a.Size - pos);
                        byte[] b = Pool.Get();
                        int got = ReadPatiently(h, b, pos, want, out err);
                        if (err != 0 || got != want) { Pool.Put(b); Finish(idx, err != 0 ? err : Code.Changed); return; }
                        int len = 1 + 40 + got;
                        b[0] = (byte)len; b[1] = (byte)(len >> 8); b[2] = (byte)(len >> 16); b[3] = (byte)(len >> 24); b[4] = (byte)Op.Block;
                        for (int i = 0; i < 4; i++) { b[5 + i] = (byte)(idx >> (8 * i)); b[9 + i] = (byte)(k >> (8 * i)); }
                        int n = got;
                        outq.Add(new Out { B = b, Len = 45 + got, Sum = Task.Run(() => Buffer.BlockCopy(Hash.Sha(b, 45, n), 0, b, 13, 32)) }, end.Token);
                        pos += got;
                    }
                    HandleInfo z;
                    err = Fs.Info(h, out z);
                    Finish(idx, err != 0 ? err : z.Size != a.Size || z.M != a.M ? Code.Changed : 0);
                    Interlocked.Increment(ref host.SentFiles);
                }
            }

            /// <summary>Old disks sometimes fail once and then read well, so a bad read is tried three more times.</summary>
            static int ReadPatiently(Microsoft.Win32.SafeHandles.SafeFileHandle h, byte[] b, long pos, int want, out int err)
            {
                int got = Fs.Read(h, b, 45, want, out err);
                for (int t = 0; t < 3 && (err == 23 || err == 1117 || err == 121 || err == 483); t++)
                {
                    Thread.Sleep(300);
                    if (Fs.Seek(h, pos) != 0) return got;
                    got = Fs.Read(h, b, 45, want, out err);
                }
                return got;
            }
        }
    }

    /// <summary>Our own result numbers, next to Windows' positive ones.</summary>
    static class Code
    {
        public const int Changed = -1, Damaged = -2, BadDisk = -3, Breaks = -4, Vanished = -5;
    }

    static class WinInfo
    {
        const string Key = @"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Windows NT\CurrentVersion";
        static string Get(string n) { var v = Microsoft.Win32.Registry.GetValue(Key, n, null); return v == null ? "" : v.ToString(); }
        public static int Build { get { int b; return int.TryParse(Get("CurrentBuildNumber"), out b) ? b : 0; } }
        /// <summary>Windows 11 still calls itself 10 in the registry; the build number tells.</summary>
        public static bool Is11 { get { return Build >= 22000; } }
        public static string Name { get { return Is11 ? Get("ProductName").Replace("Windows 10", "Windows 11") : Get("ProductName"); } }
    }
}
