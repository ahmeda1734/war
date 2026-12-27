using System;
using System.Collections.Concurrent;
using System.IO;
using System.Security.Cryptography;
using System.Text;

namespace Naql
{
    static class Log
    {
        static readonly object Gate = new object();
        static string file;

        public static void Open(string path)
        {
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(path));
                var i = new FileInfo(path);
                if (i.Exists && i.Length > 5 << 20) File.Delete(path);
                file = path;
            }
            catch (Exception) { file = null; }
        }

        public static void Add(string text)
        {
            lock (Gate)
            {
                if (file == null) return;
                try { File.AppendAllText(file, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss.fff ") + text + "\r\n", Encoding.UTF8); }
                catch (IOException) { }
                catch (UnauthorizedAccessException) { }
            }
        }
    }

    /// <summary>Arabic wording for sizes, counts and times.</summary>
    static class Fmt
    {
        public static string Size(long b)
        {
            if (b < 1024) return b + " بايت";
            string[] u = { "كيلو", "ميگا", "گيگا", "تيرا" };
            double v = b; int i = -1;
            do { v /= 1024; i++; } while (v >= 1000 && i < 3);
            return v.ToString(v < 10 ? "0.0" : "0", System.Globalization.CultureInfo.InvariantCulture) + " " + u[i];
        }

        public static string N(long n) { return n.ToString("#,0", System.Globalization.CultureInfo.InvariantCulture); }

        public static string Plural(long n, string one, string two, string few, string many)
        {
            if (n == 1) return one;
            if (n == 2) return two;
            long r = n % 100;
            return N(n) + " " + (r >= 3 && r <= 10 ? few : many);
        }

        public static string Files(long n) { return n == 0 ? "0 ملف" : Plural(n, "ملف واحد", "ملفين", "ملفات", "ملف"); }
        public static string Folders(long n) { return n == 0 ? "0 فولدر" : Plural(n, "فولدر واحد", "فولدرين", "فولدرات", "فولدر"); }

        public static string Time(double sec)
        {
            if (sec < 60) return "أقل من دقيقة";
            long m = (long)Math.Round(sec / 60), h = m / 60, d = h / 24;
            if (d > 0) return Two(Plural(d, "يوم", "يومين", "أيام", "يوم"), h % 24 == 0 ? null : Plural(h % 24, "ساعة", "ساعتين", "ساعات", "ساعة"));
            if (h > 0) return Two(Plural(h, "ساعة", "ساعتين", "ساعات", "ساعة"), m % 60 == 0 ? null : Plural(m % 60, "دقيقة", "دقيقتين", "دقايق", "دقيقة"));
            return Plural(m, "دقيقة", "دقيقتين", "دقايق", "دقيقة");
        }

        static string Two(string a, string b) { return b == null ? a : a + " و" + b; }

        /// <summary>A path for the screen. Without the hidden marks, two Arabic folder names next to each other would swap places.</summary>
        public static string Shown(string path)
        {
            var p = path.Split('\\');
            for (int i = 0; i < p.Length; i++) if (StartsArabic(p[i])) p[i] = "\u202B" + p[i] + "\u202C";
            return string.Join("\\\u200E", p);
        }

        static bool StartsArabic(string s)
        {
            foreach (char c in s)
                if (c >= 0x590 && c <= 0x8FF || c >= 0xFB1D && c <= 0xFEFC) return true;
                else if (char.IsLetter(c)) return false;
            return false;
        }
    }

    static class Hash
    {
        [ThreadStatic] static HashAlgorithm sha;

        public static byte[] Sha(byte[] b, int off, int n)
        {
            if (sha == null) sha = New();
            return sha.ComputeHash(b, off, n);
        }

        static HashAlgorithm New()
        {
            try { return new SHA256CryptoServiceProvider(); }
            catch (PlatformNotSupportedException) { return new SHA256Managed(); }
        }

        public static bool Same(byte[] a, int ao, byte[] b, int bo, int n)
        {
            for (int i = 0; i < n; i++) if (a[ao + i] != b[bo + i]) return false;
            return true;
        }

        public static string Hex(byte[] b)
        {
            var s = new StringBuilder(b.Length * 2);
            foreach (byte x in b) s.Append(x.ToString("x2"));
            return s.ToString();
        }

        public static byte[] FromHex(string s)
        {
            var b = new byte[s.Length / 2];
            for (int i = 0; i < b.Length; i++) b[i] = Convert.ToByte(s.Substring(i * 2, 2), 16);
            return b;
        }

        static readonly uint[] Table = MakeTable();
        static uint[] MakeTable()
        {
            var t = new uint[256];
            for (uint i = 0; i < 256; i++)
            {
                uint c = i;
                for (int k = 0; k < 8; k++) c = (c & 1) != 0 ? 0xEDB88320 ^ (c >> 1) : c >> 1;
                t[i] = c;
            }
            return t;
        }

        public static uint Crc(byte[] b, int off, int n)
        {
            uint c = 0xFFFFFFFF;
            for (int i = off; i < off + n; i++) c = Table[(c ^ b[i]) & 0xFF] ^ (c >> 8);
            return ~c;
        }

        public static byte[] Random(int n)
        {
            var b = new byte[n];
            using (var r = new RNGCryptoServiceProvider()) r.GetBytes(b);
            return b;
        }
    }

    /// <summary>Reusable 1 MB buffers, so a long copy does not keep asking for memory.</summary>
    static class Pool
    {
        public const int Block = 1 << 20;
        public const int Size = Block + 1024;
        static readonly ConcurrentBag<byte[]> Free = new ConcurrentBag<byte[]>();
        public static byte[] Get() { byte[] b; return Free.TryTake(out b) ? b : new byte[Size]; }
        public static void Put(byte[] b) { if (b != null && b.Length == Size && Free.Count < 96) Free.Add(b); }
    }

    /// <summary>Writes numbers and names. Names go out as raw UTF-16, so nothing is ever replaced or lost.</summary>
    sealed class W
    {
        byte[] b = new byte[256];
        int n;
        public int Length { get { return n; } }
        public byte[] Buffer { get { return b; } }
        void Room(int more) { if (n + more > b.Length) Array.Resize(ref b, Math.Max(b.Length * 2, n + more)); }
        public W B(byte v) { Room(1); b[n++] = v; return this; }
        public W I(int v) { Room(4); for (int i = 0; i < 4; i++) b[n++] = (byte)(v >> (8 * i)); return this; }
        public W L(long v) { Room(8); for (int i = 0; i < 8; i++) b[n++] = (byte)(v >> (8 * i)); return this; }
        public W Raw(byte[] v) { Room(v.Length); Array.Copy(v, 0, b, n, v.Length); n += v.Length; return this; }
        public W S(string v)
        {
            v = v ?? "";
            I(v.Length); Room(v.Length * 2);
            for (int i = 0; i < v.Length; i++) { b[n++] = (byte)v[i]; b[n++] = (byte)(v[i] >> 8); }
            return this;
        }
        public byte[] Done() { var r = new byte[n]; Array.Copy(b, r, n); return r; }
        public void Reset() { n = 0; }
    }

    sealed class R
    {
        readonly byte[] b; int p; readonly int end;
        public R(byte[] data, int off, int len) { b = data; p = off; end = off + len; }
        public R(byte[] data) : this(data, 0, data.Length) { }
        public bool More { get { return p < end; } }
        void Need(long n) { if (n < 0 || p + n > end) throw new InvalidDataException("short message"); }
        public byte B() { Need(1); return b[p++]; }
        public int I() { Need(4); int v = b[p] | b[p + 1] << 8 | b[p + 2] << 16 | b[p + 3] << 24; p += 4; return v; }
        public long L() { uint lo = (uint)I(); return (long)I() << 32 | lo; }
        public byte[] Raw(int n) { Need(n); var r = new byte[n]; Array.Copy(b, p, r, 0, n); p += n; return r; }
        public string S()
        {
            int n = I(); Need((long)n * 2);
            var c = new char[n];
            for (int i = 0; i < n; i++, p += 2) c[i] = (char)(b[p] | b[p + 1] << 8);
            return new string(c);
        }
    }
}
