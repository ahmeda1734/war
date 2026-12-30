using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using Microsoft.Win32.SafeHandles;

/// <summary>
/// Copies one file so that a stop at any moment (power, crash, unplugged disk) never leaves a half file under its real name,
/// and never replaces a file that is already there. Long paths and odd names work. Needs AllowUnsafeBlocks.
/// </summary>
static unsafe class SafeCopy
{
    public const int Changed = -1, BadDisk = -2;
    const int Block = 1 << 20;
    const uint Read = 0x80000000, Write = 0x40000000, WriteAttributes = 0x100;
    const uint Backup = 0x02000000, Sequential = 0x08000000, NoBuffering = 0x20000000, Normal = 0x80;
    const string K = "kernel32.dll";

    [StructLayout(LayoutKind.Sequential, Pack = 4)]
    struct Info { public uint Attrs; public long C, A, M; public uint Volume, SizeHigh, SizeLow, Links, IndexHigh, IndexLow; public long Size { get { return ((long)SizeHigh << 32) | SizeLow; } } }

    [DllImport(K, CharSet = CharSet.Unicode, SetLastError = true)] static extern SafeFileHandle CreateFileW(string name, uint access, uint share, IntPtr sec, uint how, uint flags, IntPtr template);
    [DllImport(K, SetLastError = true)] static extern bool ReadFile(SafeFileHandle h, byte* b, int n, out int got, IntPtr o);
    [DllImport(K, SetLastError = true)] static extern bool WriteFile(SafeFileHandle h, byte* b, int n, out int put, IntPtr o);
    [DllImport(K, SetLastError = true)] static extern bool FlushFileBuffers(SafeFileHandle h);
    [DllImport(K, SetLastError = true)] static extern bool GetFileInformationByHandle(SafeFileHandle h, out Info i);
    [DllImport(K, SetLastError = true)] static extern bool SetFileTime(SafeFileHandle h, ref long c, ref long a, ref long m);
    [DllImport(K, CharSet = CharSet.Unicode, SetLastError = true)] static extern bool SetFileAttributesW(string name, uint a);
    [DllImport(K, CharSet = CharSet.Unicode, SetLastError = true)] static extern bool MoveFileExW(string from, string to, uint flags);
    [DllImport(K, CharSet = CharSet.Unicode, SetLastError = true)] static extern bool DeleteFileW(string name);
    [DllImport(K, SetLastError = true)] static extern IntPtr VirtualAlloc(IntPtr at, UIntPtr size, uint type, uint protect);
    [DllImport(K)] static extern bool VirtualFree(IntPtr at, UIntPtr size, uint type);

    static int Err(bool ok) { return ok ? 0 : Marshal.GetLastWin32Error(); }

    /// <summary>The form of a path without the 260 letter limit; also opens names such as "NUL.txt" or "ends with a dot.".</summary>
    public static string L(string p) { return p.StartsWith(@"\\?\") ? p : p.StartsWith(@"\\") ? @"\\?\UNC\" + p.Substring(2) : @"\\?\" + p; }

    /// <param name="tmp">A name for the unfinished file, on the same drive as the result and in a folder of our own.</param>
    /// <param name="placed">Where it ended up: the wanted name, or a name beside it when a different file already has that name.</param>
    /// <returns>0 done, a Windows error number, Changed (the source was being written) or BadDisk (it does not read back the same).</returns>
    public static int Copy(string from, string to, string tmp, out string placed)
    {
        placed = null;
        IntPtr mem = VirtualAlloc(IntPtr.Zero, (UIntPtr)Block, 0x3000, 4);   // page aligned: unbuffered reading insists on it
        try
        {
            Info was, now; var sums = new List<byte[]>();
            int e = Pull(from, tmp, (byte*)mem, sums, out was, out now);
            if (e == 0 && (was.Size != now.Size || was.M != now.M)) e = Changed;
            if (e == 0) e = Prove(tmp, (byte*)mem, sums, was);
            if (e == 0 && (was.Attrs & 7) != 0) e = Err(SetFileAttributesW(L(tmp), was.Attrs & 7));
            if (e == 0) e = Place(tmp, to, out placed);
            if (e != 0) Drop(tmp);
            return e;
        }
        finally { VirtualFree(mem, UIntPtr.Zero, 0x8000); }
    }

    static int Pull(string from, string tmp, byte* b, List<byte[]> sums, out Info was, out Info now)
    {
        was = now = new Info(); int e;
        // Share everything: the owner's other programs keep working with the file.
        using (var r = CreateFileW(L(from), Read, 7, IntPtr.Zero, 3, Backup | Sequential, IntPtr.Zero))
        {
            if (r.IsInvalid) return Marshal.GetLastWin32Error();
            if ((e = Err(GetFileInformationByHandle(r, out was))) != 0) return e;
            using (var w = OpenTmp(tmp, out e))
            {
                if (e != 0) return e;
                while (true)
                {
                    int n = 0, got;
                    do { if (!ReadFile(r, b + n, Block - n, out got, IntPtr.Zero)) return Marshal.GetLastWin32Error(); n += got; } while (got > 0 && n < Block);
                    if (n == 0) break;
                    sums.Add(Sha(b, n));
                    for (int at = 0, put; at < n; at += put) if (!WriteFile(w, b + at, n - at, out put, IntPtr.Zero)) return Marshal.GetLastWin32Error();
                }
                if ((e = Err(FlushFileBuffers(w))) != 0) return e;   // now it is on the disk, not only in memory
            }
            return Err(GetFileInformationByHandle(r, out now));
        }
    }

    static SafeFileHandle OpenTmp(string tmp, out int e)
    {
        for (int i = 0; ; i++)
        {
            var h = CreateFileW(L(tmp), Write, 0, IntPtr.Zero, 2, Normal, IntPtr.Zero);
            e = h.IsInvalid ? Marshal.GetLastWin32Error() : 0;
            // A power cut can leave our own unfinished file behind already marked read-only; without this it blocks every later try.
            if (e != 5 || i > 0 || !SetFileAttributesW(L(tmp), Normal)) return h;
            h.Dispose();
        }
    }

    /// <summary>Reads the new file back from the disk itself, past Windows' memory, compares it, then sets the dates.</summary>
    static int Prove(string tmp, byte* b, List<byte[]> sums, Info was)
    {
        // Some drives do not offer unbuffered reading; then the ordinary way.
        var h = CreateFileW(L(tmp), Read | WriteAttributes, 7, IntPtr.Zero, 3, NoBuffering | Sequential, IntPtr.Zero);
        if (h.IsInvalid) h = CreateFileW(L(tmp), Read | WriteAttributes, 7, IntPtr.Zero, 3, Sequential, IntPtr.Zero);
        using (h)
        {
            if (h.IsInvalid) return Marshal.GetLastWin32Error();
            long total = 0;
            for (int i = 0, n; ; i++)
            {
                if (!ReadFile(h, b, Block, out n, IntPtr.Zero)) { int e = Marshal.GetLastWin32Error(); if (e != 38) return e; n = 0; }   // 38: end of file
                if (n == 0) break;
                if (i >= sums.Count || !Same(Sha(b, n), sums[i])) return BadDisk;
                total += n;
            }
            if (total != was.Size) return BadDisk;
            return Err(SetFileTime(h, ref was.C, ref was.A, ref was.M));
        }
    }

    /// <summary>Gives the finished file its name. 8 = write through; the flag for replacing (1) is left out on purpose.</summary>
    static int Place(string tmp, string to, out string placed)
    {
        for (int k = 0; k < 1000; k++)
        {
            placed = k == 0 ? to : Beside(to, k);
            int e = Err(MoveFileExW(L(tmp), L(placed), 8));
            if (e != 183 && e != 80) return e;
            if (SameContent(tmp, placed)) { Drop(tmp); return 0; }
        }
        placed = null;
        return 183;
    }

    static string Beside(string path, int k)
    {
        int cut = path.LastIndexOf('\\') + 1, dot = path.LastIndexOf('.');
        string end = dot > cut && path.Length - dot <= 40 ? path.Substring(dot) : "", name = path.Substring(cut, path.Length - cut - end.Length), tail = " (" + (k + 1) + ")";
        if (name.Length + tail.Length + end.Length > 250) name = name.Substring(0, 250 - tail.Length - end.Length);
        return path.Substring(0, cut) + name + tail + end;
    }

    static bool SameContent(string x, string y)
    {
        using (var a = CreateFileW(L(x), Read, 7, IntPtr.Zero, 3, Sequential, IntPtr.Zero))
        using (var b = CreateFileW(L(y), Read, 7, IntPtr.Zero, 3, Sequential, IntPtr.Zero))
        {
            Info i, j;
            if (a.IsInvalid || b.IsInvalid || !GetFileInformationByHandle(a, out i) || !GetFileInformationByHandle(b, out j) || i.Size != j.Size) return false;
            byte[] p = new byte[Block], q = new byte[Block];
            fixed (byte* pp = p, qq = q)
                while (true)
                {
                    int n, m;
                    if (!ReadFile(a, pp, Block, out n, IntPtr.Zero) || !ReadFile(b, qq, Block, out m, IntPtr.Zero) || n != m) return false;
                    if (n == 0) return true;
                    for (int k = 0; k < n; k++) if (p[k] != q[k]) return false;
                }
        }
    }

    static void Drop(string tmp) { if (!DeleteFileW(L(tmp)) && Marshal.GetLastWin32Error() == 5) { SetFileAttributesW(L(tmp), Normal); DeleteFileW(L(tmp)); } }

    static byte[] Sha(byte* b, int n) { using (var s = new SHA256Cng()) using (var m = new System.IO.UnmanagedMemoryStream(b, n)) return s.ComputeHash(m); }
    static bool Same(byte[] a, byte[] b) { for (int i = 0; i < 32; i++) if (a[i] != b[i]) return false; return true; }
}
