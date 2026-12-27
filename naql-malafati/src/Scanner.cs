using System;
using System.Collections.Generic;
using System.Threading;

namespace Naql
{
    /// <summary>Walks the old PC's drives in their own order and describes every folder and file. Only reads.</summary>
    sealed class Scanner
    {
        public const byte RDir = 1, RFile = 2, RNote = 3, RTally = 4;
        public const byte FCloud = 1, FPersonal = 2, FFont = 4;
        public const byte DProgram = 1, DPersonal = 2, DOff = 4;

        sealed class Tally { public string Path; public Why Why; public long Files, Bytes; }
        sealed class Node
        {
            public Node Up; public string Path, Name; public int Id = -1, Depth; public byte Flags; public FindData D; public Mode Mode; public Tally T;
        }

        readonly ScanRules rules;
        readonly Action<byte[]> send;
        readonly CancellationToken stop;
        readonly W w = new W();
        int nextId;
        public volatile string Current;
        public long Files, Bytes, SystemLinks;

        public Scanner(ScanRules rules, Action<byte[]> send, CancellationToken stop) { this.rules = rules; this.send = send; this.stop = stop; }

        public void Run(IEnumerable<string> letters)
        {
            Exception bad = null;
            var t = new Thread(() =>
            {
                try
                {
                    foreach (string l in letters)
                    {
                        // A flash drive can simply be plugged into the new PC, so it starts without a tick.
                        var root = new Node { Path = l + ":", Name = l + ":", Mode = Mode.Normal, Flags = new System.IO.DriveInfo(l).DriveType == System.IO.DriveType.Removable ? DOff : (byte)0 };
                        Emit(root);
                        Walk(root);
                    }
                    if (w.Length > 0) Send();
                }
                catch (Exception e) { bad = e; }
            }, 64 << 20);
            t.IsBackground = true;
            t.Start(); t.Join();
            if (bad is OperationCanceledException) throw new OperationCanceledException();
            if (bad != null) throw new InvalidOperationException(bad.Message, bad);
        }

        void Send() { send(w.Done()); w.Reset(); }

        void Emit(Node n)
        {
            if (n.Id >= 0) return;
            if (n.Up != null) Emit(n.Up);
            n.Id = nextId++;
            w.B(RDir).I(n.Id).I(n.Up == null ? -1 : n.Up.Id).S(n.Name).I((int)n.D.Attrs).L(n.D.C).L(n.D.M).L(n.D.A).B(n.Flags);
        }

        void Note(string path, Why why, int err) { w.B(RNote).S(path).B((byte)why).I(err); }

        void Walk(Node n)
        {
            stop.ThrowIfCancellationRequested();
            Current = n.Path;
            var list = new List<FindData>();
            int err = Fs.List(n.Path, list);
            if (err != 0) Note(n.Path, Why.CannotOpen, err);

            foreach (var f in list)
            {
                if (f.IsDir) continue;
                string path = n.Path + "\\" + f.Name;
                if (f.IsLink) { if (n.Mode == Mode.Personal) n.T.Files++; else Note(path, Why.Link, 0); continue; }
                byte flags = f.IsCloudOnly ? FCloud : (byte)0;
                if (n.Mode == Mode.Fonts) { if (!ScanRules.IsFont(f.Name)) continue; flags |= FFont; }
                else if (n.Mode == Mode.Windows || n.Mode == Mode.OldWindows) continue;
                else if (ScanRules.IsSystemFile(n.Path, f.Name, n.Depth)) continue;
                else if (n.Mode == Mode.Personal)
                {
                    if (!ScanRules.IsPersonal(n.Path + "\\", f.Name, f.Size)) { n.T.Files++; n.T.Bytes += f.Size; continue; }
                    flags |= FPersonal;
                }
                Emit(n);
                w.B(RFile).I(n.Id).S(f.Name).L(f.Size).I((int)f.Attrs).L(f.C).L(f.M).L(f.A).B(flags);
                Files++; Bytes += f.Size;
                if (w.Length > 48 << 10) Send();
            }

            foreach (var d in list)
            {
                if (!d.IsDir) continue;
                string path = n.Path + "\\" + d.Name;
                if (d.IsLink)
                {
                    // Windows' own compatibility links (hidden + system) are only counted.
                    if ((d.Attrs & (Fs.Hidden | Fs.System)) == (Fs.Hidden | Fs.System) || n.Mode == Mode.Personal) SystemLinks++; else Note(path, Why.Link, 0);
                    continue;
                }
                Why why;
                var mode = rules.Classify(path, d.Name, n.Mode, n.Depth + 1, out why);
                if (mode == Mode.Skip)
                {
                    if (n.Mode == Mode.Normal || n.Mode == Mode.Program) Note(path, why, 0);
                    continue;
                }
                var c = new Node { Up = n, Path = path, Name = d.Name, D = d, Mode = mode, T = n.T, Depth = n.Depth + 1 };
                bool own = mode == Mode.Personal && n.Mode != Mode.Personal;
                if (own) c.T = new Tally { Path = path, Why = why };
                if (mode == Mode.Windows || mode == Mode.OldWindows) Note(path, why, 0);
                if (mode == Mode.Program) c.Flags = (byte)(ScanRules.StartsOff(d.Name) ? DProgram | DOff : DProgram);
                if (mode == Mode.Personal) c.Flags = DPersonal;
                if (mode == Mode.Normal || mode == Mode.Program) Emit(c);
                Walk(c);
                if (own && c.T.Files > 0) w.B(RTally).S(c.T.Path).B((byte)c.T.Why).L(c.T.Files).L(c.T.Bytes);
            }
        }
    }
}
