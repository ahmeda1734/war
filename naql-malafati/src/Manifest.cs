using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using System.Threading;

namespace Naql
{
    enum St : byte { Pending, Done, Failed, NotPicked, ProgramOff, CloudOnly, HaveFont, Quarantined }

    sealed class DirRec
    {
        public int Id, First = -1, Count;
        public DirRec Up; public string Name, Path;
        public uint Attrs; public long C, M, A;
        public byte Flags; public bool Sel = true; public volatile bool Made;
        public List<DirRec> Subs = new List<DirRec>(0);
        public long Files, Bytes;
        /// <summary>Where it goes, below the destination: "C:\Users\x" becomes "C\Users\x".</summary>
        public string Rel { get { return Path[0] + Path.Substring(2); } }
    }

    sealed class FileRec
    {
        public DirRec Dir; public string Name, Alt;
        public long Size, C, M, A; public uint Attrs;
        public int Index, Code; public long S1, S2; public byte Flags, Tries; public bool Past; public Kind Kind; public St State;
        public string Source { get { return Dir.Path + "\\" + Name; } }
        public string Rel { get { return Dir.Rel + "\\" + (Alt ?? Name); } }
    }

    sealed class NoteRec { public string Path; public Why Why; public int Err; public long Files, Bytes; }

    /// <summary>Everything the scan found, in the old PC's own order.</summary>
    sealed class Manifest
    {
        public readonly List<DirRec> Dirs = new List<DirRec>();
        public readonly List<FileRec> Files = new List<FileRec>();
        public readonly List<NoteRec> Notes = new List<NoteRec>();
        public long Bytes, SystemLinks;

        public void Add(byte[] batch, int len)
        {
            var r = new R(batch, 0, len);
            while (r.More)
            {
                byte t = r.B();
                if (t == Scanner.RDir)
                {
                    var d = new DirRec { Id = r.I() };
                    int up = r.I();
                    d.Name = r.S(); d.Attrs = (uint)r.I(); d.C = r.L(); d.M = r.L(); d.A = r.L(); d.Flags = r.B();
                    if (d.Id != Dirs.Count || up >= d.Id) throw new InvalidDataException("folder order");
                    if (up >= 0) { d.Up = Dirs[up]; d.Path = d.Up.Path + "\\" + d.Name; d.Up.Subs.Add(d); } else d.Path = d.Name;
                    d.Sel = StartsPicked(d);
                    Dirs.Add(d);
                }
                else if (t == Scanner.RFile)
                {
                    var f = new FileRec { Dir = Dirs[r.I()], Index = Files.Count };
                    f.Name = r.S(); f.Size = r.L(); f.Attrs = (uint)r.I(); f.C = r.L(); f.M = r.L(); f.A = r.L(); f.Flags = r.B();
                    f.Kind = Kinds.Of(f.Name);
                    if (f.Dir.First < 0) f.Dir.First = f.Index;
                    f.Dir.Count++;
                    Bytes += f.Size;
                    Files.Add(f);
                }
                else if (t == Scanner.RNote) Notes.Add(new NoteRec { Path = r.S(), Why = (Why)r.B(), Err = r.I() });
                else if (t == Scanner.RTally) Notes.Add(new NoteRec { Path = r.S(), Why = (Why)r.B(), Files = r.L(), Bytes = r.L() });
                else throw new InvalidDataException("record " + t);
            }
        }

        static bool StartsPicked(DirRec d) { return (d.Up == null || d.Up.Sel) && (d.Flags & Scanner.DOff) == 0; }

        /// <summary>Adds up files and sizes for every folder, with what is below it. Program files count only when wanted.</summary>
        public void Sum(bool withPrograms)
        {
            foreach (var d in Dirs) { d.Files = 0; d.Bytes = 0; }
            foreach (var f in Files)
                if (withPrograms || f.Kind != Kind.Program) { f.Dir.Files++; f.Dir.Bytes += f.Size; }
            for (int i = Dirs.Count - 1; i >= 0; i--)
                if (Dirs[i].Up != null) { Dirs[i].Up.Files += Dirs[i].Files; Dirs[i].Up.Bytes += Dirs[i].Bytes; }
        }

        /// <summary>Takes over from an earlier scan what is already copied and which folders the owner picked.</summary>
        public void CarryOver(Manifest old, bool picks)
        {
            var match = new DirRec[Dirs.Count];
            var tops = new Dictionary<string, DirRec>();
            foreach (var d in old.Dirs) if (d.Up == null) tops[d.Name] = d;
            foreach (var d in Dirs)
            {
                DirRec o = null;
                if (d.Up == null) tops.TryGetValue(d.Name, out o);
                else if (match[d.Up.Id] != null) o = match[d.Up.Id].Subs.Find(x => x.Name == d.Name);
                match[d.Id] = o;
                if (picks) d.Sel = o != null ? o.Sel : StartsPicked(d);
                if (o == null || d.Count == 0 || o.Count == 0) continue;
                var names = new Dictionary<string, FileRec>(o.Count);
                for (int i = o.First; i < o.First + o.Count; i++) names[old.Files[i].Name] = old.Files[i];
                for (int i = d.First; i < d.First + d.Count; i++)
                {
                    FileRec f = Files[i], p;
                    if (!names.TryGetValue(f.Name, out p)) continue;
                    if (p.State != St.Done || p.Size != f.Size || p.M != f.M) continue;
                    f.State = St.Done; f.Alt = p.Alt; f.S1 = p.S1; f.S2 = p.S2; f.Past = p.Past;
                }
            }
        }

        public static void WriteBatch(Stream s, byte[] b, int n)
        {
            s.Write(new W().I(n).I((int)Hash.Crc(b, 0, n)).Done(), 0, 8);
            s.Write(b, 0, n);
        }

        public static void Seal(FileStream s, long systemLinks)
        {
            s.Write(new W().I(-1).L(systemLinks).Done(), 0, 12);
            s.Flush(true);
        }

        /// <summary>Null when the file is missing, cut short or damaged: the scan is then made again.</summary>
        public static Manifest Load(string path)
        {
            if (!File.Exists(path)) return null;
            var m = new Manifest();
            using (var s = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read, 1 << 16))
            using (var r = new BinaryReader(s))
                try
                {
                    while (true)
                    {
                        int n = r.ReadInt32();
                        if (n == -1) { m.SystemLinks = r.ReadInt64(); return m; }
                        uint crc = r.ReadUInt32();
                        byte[] b = r.ReadBytes(n);
                        if (b.Length != n || Hash.Crc(b, 0, n) != crc) return null;
                        m.Add(b, n);
                    }
                }
                catch (EndOfStreamException) { return null; }
                catch (InvalidDataException) { return null; }
        }
    }

    /// <summary>One line per finished file, written and flushed after the file itself is safe on the disk.</summary>
    sealed class Journal : IDisposable
    {
        sealed class Item { public string Line; public Action After; }
        readonly FileStream file;
        readonly Queue<Item> q = new Queue<Item>();
        readonly Thread t;
        bool stop, busy;
        public volatile Exception Broken;

        public Journal(string path)
        {
            file = new FileStream(path, FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.Read);
            if (file.Length > 0)
            {
                file.Seek(-1, SeekOrigin.End);
                int last = file.ReadByte();
                if (last != '\n') file.WriteByte((byte)'\n');
            }
            t = new Thread(Run) { IsBackground = true };
            t.Start();
        }

        public void Add(string line, Action after) { lock (q) { q.Enqueue(new Item { Line = line, After = after }); Monitor.PulseAll(q); } }

        void Run()
        {
            while (true)
            {
                Item[] some;
                lock (q)
                {
                    while (q.Count == 0) { if (stop) return; Monitor.Wait(q); }
                    some = q.ToArray(); q.Clear(); busy = true;
                }
                try
                {
                    var s = new StringBuilder();
                    foreach (var i in some) s.Append(Seal(i.Line)).Append('\n');
                    byte[] b = Encoding.ASCII.GetBytes(s.ToString());
                    file.Write(b, 0, b.Length);
                    file.Flush(true);
                    foreach (var i in some) if (i.After != null) i.After();
                }
                catch (Exception e) { Broken = e; Log.Add("journal: " + e); }
                lock (q) { busy = false; Monitor.PulseAll(q); }
            }
        }

        public static string Seal(string line)
        {
            byte[] b = Encoding.ASCII.GetBytes(line);
            return Hash.Crc(b, 0, b.Length).ToString("x8") + " " + line;
        }

        public void Drain() { lock (q) while (q.Count > 0 || busy) Monitor.Wait(q); }

        public static void Load(string path, Action<string[]> each)
        {
            if (!File.Exists(path)) return;
            foreach (string raw in Encoding.ASCII.GetString(File.ReadAllBytes(path)).Split('\n'))
                if (raw.Length > 9 && Seal(raw.Substring(9)) == raw) each(raw.Substring(9).Split(' '));
        }

        public void Dispose()
        {
            Drain();
            lock (q) { stop = true; Monitor.PulseAll(q); }
            t.Join();
            file.Dispose();
        }
    }
}
