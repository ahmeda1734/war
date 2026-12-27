using System;
using System.Collections.Generic;
using System.IO;
using System.Threading;

namespace Naql
{
    static class Program
    {
        /// <summary>Options are for tests and for helping from afar; the owner just double-clicks.</summary>
        sealed class Options
        {
            public readonly Dictionary<string, string> Named = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            public Options(string[] a)
            {
                for (int i = 0; i < a.Length; i++)
                    if (a[i].StartsWith("--", StringComparison.Ordinal)) Named[a[i].Substring(2)] = i + 1 < a.Length && !a[i + 1].StartsWith("--", StringComparison.Ordinal) ? a[++i] : "1";
            }
            public string Get(string k, string or) { string v; return Named.TryGetValue(k, out v) ? v : or; }
            public bool Has(string k) { return Named.ContainsKey(k); }
        }

        [STAThread]
        static int Main(string[] args)
        {
            var o = new Options(args);
            string home = o.Get("state", Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "NaqlMalafati"));
            string role = o.Get("role", WinInfo.Is11 ? "new" : "old");
            Directory.CreateDirectory(home);
            Log.Open(o.Get("log", Path.Combine(home, role + ".log")));
            AppDomain.CurrentDomain.UnhandledException += (s, e) => Log.Add("crash: " + e.ExceptionObject);
            Log.Add("start " + role + ", " + WinInfo.Name + " build " + WinInfo.Build);
            int port = int.Parse(o.Get("port", Finder.DefaultPort.ToString()));
            Sys.AllowReadAll();
            Sys.StayAwake(true);
            if (o.Has("headless")) return role == "old" ? OldOnly(o, home, port) : NewOnly(o, home, port);
            bool first;
            only = new Mutex(true, "Global\\NaqlMalafati-" + role, out first);
            if (!first) { Ui.AlreadyOpen(); return 1; }
            Firewall.Open();
            try { return Ui.Run(role, home, port, o.Has("drives") ? o.Get("drives", "").ToUpperInvariant().Split(',') : null); }
            finally { Firewall.Close(); GC.KeepAlive(only); }
        }

        static Mutex only;
        /// <summary>Before starting again in the other role.</summary>
        public static void Release() { if (only != null) { only.Dispose(); only = null; } }

        static int OldOnly(Options o, string home, int port)
        {
            var h = new OldHost(new Identity(home, "old"));
            if (o.Has("drives")) h.Drives = o.Get("drives", "").ToUpperInvariant().Split(',');
            h.Approve = (name, number, gone) => { Log.Add("old: asked by " + name + ", number " + number); return o.Has("approve"); };
            h.Start(port);
            Thread.Sleep(Timeout.Infinite);
            return 0;
        }

        /// <summary>Writes what the scan found to the log, without copying anything.</summary>
        static void Look(Engine e)
        {
            e.M.Sum(true);
            var n = new long[Kinds.Names.Length]; var b = new long[n.Length]; int cloud = 0, personal = 0; long pb = 0;
            foreach (var f in e.M.Files) { n[(int)f.Kind]++; b[(int)f.Kind] += f.Size; if ((f.Flags & Scanner.FCloud) != 0) cloud++; if ((f.Flags & Scanner.FPersonal) != 0) { personal++; pb += f.Size; } }
            for (int i = 0; i < n.Length; i++) Log.Add("look: " + (Kind)i + " " + n[i] + " files, " + Fmt.Size(b[i]));
            Log.Add("look: from program folders " + personal + " files, " + Fmt.Size(pb) + "; cloud only " + cloud);
            foreach (var d in e.M.Dirs) if (d.Up != null && d.Up.Up == null) Log.Add("look: " + d.Path + " " + d.Files + " files, " + Fmt.Size(d.Bytes) + (d.Sel ? "" : " (off)"));
            foreach (var x in e.M.Notes) if (x.Files > 0 || x.Why == Why.CannotOpen || x.Why == Why.Link) Log.Add("look: note " + x.Path + " " + x.Why + " " + x.Err + " " + x.Files + " files, " + Fmt.Size(x.Bytes));
            foreach (var x in e.M.Files) if ((x.Flags & Scanner.FPersonal) != 0) Log.Add("look: personal " + x.Source + " " + Fmt.Size(x.Size));
        }

        /// <summary>Result: 0 everything came and is the same, 2 some files did not, 3 stopped and waits for the owner, 4 failed.</summary>
        static int NewOnly(Options o, string home, int port)
        {
            using (var e = new Engine(home, new Identity(home, "new"), port))
            {
                e.Job = Engine.LastJob(home);
                e.Manual = o.Get("connect", null);
                if (o.Has("no-virus")) e.SkipVirus();
                e.Start();
                bool asked = false, trial = o.Has("trial");
                var last = Phase.Searching;
                while (true)
                {
                    Thread.Sleep(50);
                    var p = e.Phase;
                    if (p != last) { Log.Add("new: " + p + ", " + e.DoneFiles + "/" + e.TotalFiles); last = p; }
                    if (p == Phase.Choosing && !asked && !o.Has("look"))
                    {
                        asked = true;
                        foreach (string off in o.Get("without", "").Split('|'))
                            foreach (var d in e.M.Dirs) if (off != "" && (d.Path == off || d.Path.StartsWith(off + "\\", StringComparison.Ordinal))) d.Sel = false;
                        e.M.Sum(o.Has("exec"));
                        if (trial) { var t = e.PickTrial(); if (t == null) return 5; Log.Add("new: trial " + t.Path); e.BeginTrial(t, o.Get("dest", @"C:\FromOld"), o.Has("exec")); }
                        else e.Begin(o.Get("dest", @"C:\FromOld"), o.Has("exec"));
                    }
                    if (p == Phase.Choosing && o.Has("look")) { Look(e); return 0; }
                    if (p == Phase.Choosing && asked && e.Problem != null) return 3;
                    if (p == Phase.Done && !asked && (o.Has("again") || o.Has("update"))) { asked = true; if (o.Has("again")) e.Retry(); else e.Update(); while (e.Phase == Phase.Done) Thread.Sleep(20); continue; }
                    if (p == Phase.TrialDone) return 0;
                    if (p == Phase.Done) return e.Failed + e.Quarantined + e.Edited == 0 ? 0 : 2;
                    if (p == Phase.Paused && e.Problem != null) return 3;
                    if (p == Phase.Broken || p == Phase.Refused) return 4;
                }
            }
        }
    }
}
