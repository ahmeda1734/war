using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using Microsoft.Win32.SafeHandles;

namespace Naql
{
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode, Pack = 4)]
    struct FindData
    {
        public uint Attrs;
        public long C, A, M;
        public uint SizeHigh, SizeLow, Tag, R1;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string Name;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 14)] public string Alt;
        public long Size { get { return ((long)SizeHigh << 32) | SizeLow; } }
        public bool IsDir { get { return (Attrs & Fs.Directory) != 0; } }
        // Junctions and symbolic links carry the "name surrogate" bit; OneDrive and compressed files do not.
        public bool IsLink { get { return (Attrs & Fs.Reparse) != 0 && (Tag & 0x20000000) != 0; } }
        public bool IsCloudOnly
        {
            get
            {
                if ((Attrs & (Fs.RecallOnData | Fs.RecallOnOpen)) != 0) return true;
                if ((Attrs & Fs.Reparse) == 0) return false;
                return Tag == 0x80000015 || ((Tag & 0xFFFF0FFF) == 0x9000001A && (Attrs & Fs.Offline) != 0);
            }
        }
    }

    [StructLayout(LayoutKind.Sequential, Pack = 4)]
    struct HandleInfo
    {
        public uint Attrs;
        public long C, A, M;
        public uint Volume, SizeHigh, SizeLow, Links, IndexHigh, IndexLow;
        public long Size { get { return ((long)SizeHigh << 32) | SizeLow; } }
    }

    [StructLayout(LayoutKind.Sequential, Pack = 4)]
    struct AttrData
    {
        public uint Attrs;
        public long C, A, M;
        public uint SizeHigh, SizeLow;
        public long Size { get { return ((long)SizeHigh << 32) | SizeLow; } }
    }

    /// <summary>Thin layer over the wide Win32 file calls. Every path goes through L(), so long paths and odd names work.</summary>
    static unsafe class Fs
    {
        public const uint ReadOnly = 1, Hidden = 2, System = 4, Directory = 0x10, Archive = 0x20, Normal = 0x80,
            Reparse = 0x400, Offline = 0x1000, Encrypted = 0x4000, RecallOnOpen = 0x40000, RecallOnData = 0x400000;
        const uint GenericRead = 0x80000000, GenericWrite = 0x40000000, WriteAttributes = 0x100;
        const uint BackupSemantics = 0x02000000, Sequential = 0x08000000, NoBuffering = 0x20000000;
        const string K = "kernel32.dll";

        [DllImport(K, CharSet = CharSet.Unicode, SetLastError = true)]
        static extern IntPtr FindFirstFileExW(string name, int level, out FindData data, int op, IntPtr filter, int flags);
        [DllImport(K, CharSet = CharSet.Unicode, SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        static extern bool FindNextFileW(IntPtr h, out FindData data);
        [DllImport(K)] [return: MarshalAs(UnmanagedType.Bool)] static extern bool FindClose(IntPtr h);
        [DllImport(K, CharSet = CharSet.Unicode, SetLastError = true)]
        static extern SafeFileHandle CreateFileW(string name, uint access, uint share, IntPtr sec, uint disp, uint flags, IntPtr template);
        [DllImport(K, SetLastError = true)] [return: MarshalAs(UnmanagedType.Bool)]
        static extern bool ReadFile(SafeFileHandle h, byte* buf, int count, out int got, IntPtr ov);
        [DllImport(K, SetLastError = true)] [return: MarshalAs(UnmanagedType.Bool)]
        static extern bool WriteFile(SafeFileHandle h, byte* buf, int count, out int put, IntPtr ov);
        [DllImport(K, SetLastError = true)] [return: MarshalAs(UnmanagedType.Bool)]
        static extern bool SetFilePointerEx(SafeFileHandle h, long dist, out long pos, uint method);
        [DllImport(K, SetLastError = true)] [return: MarshalAs(UnmanagedType.Bool)] static extern bool SetEndOfFile(SafeFileHandle h);
        [DllImport(K, SetLastError = true)] [return: MarshalAs(UnmanagedType.Bool)] static extern bool FlushFileBuffers(SafeFileHandle h);
        [DllImport(K, SetLastError = true)] [return: MarshalAs(UnmanagedType.Bool)]
        static extern bool GetFileInformationByHandle(SafeFileHandle h, out HandleInfo info);
        [DllImport(K, SetLastError = true)] [return: MarshalAs(UnmanagedType.Bool)]
        static extern bool SetFileTime(SafeFileHandle h, ref long c, ref long a, ref long m);
        [DllImport(K, CharSet = CharSet.Unicode, SetLastError = true)] [return: MarshalAs(UnmanagedType.Bool)]
        static extern bool GetFileAttributesExW(string name, int level, out AttrData data);
        [DllImport(K, CharSet = CharSet.Unicode, SetLastError = true)] [return: MarshalAs(UnmanagedType.Bool)]
        static extern bool SetFileAttributesW(string name, uint attrs);
        [DllImport(K, CharSet = CharSet.Unicode, SetLastError = true)] [return: MarshalAs(UnmanagedType.Bool)]
        static extern bool CreateDirectoryW(string name, IntPtr sec);
        [DllImport(K, CharSet = CharSet.Unicode, SetLastError = true)] [return: MarshalAs(UnmanagedType.Bool)]
        static extern bool MoveFileExW(string from, string to, uint flags);
        [DllImport(K, CharSet = CharSet.Unicode, SetLastError = true)] [return: MarshalAs(UnmanagedType.Bool)]
        static extern bool DeleteFileW(string name);
        [DllImport(K, CharSet = CharSet.Unicode, SetLastError = true)] [return: MarshalAs(UnmanagedType.Bool)]
        static extern bool GetDiskFreeSpaceExW(string dir, out ulong avail, out ulong total, out ulong free);
        [DllImport(K, SetLastError = true)] static extern IntPtr VirtualAlloc(IntPtr at, UIntPtr size, uint type, uint protect);

        static int Err(bool ok) { return ok ? 0 : Marshal.GetLastWin32Error(); }

        public static string L(string p)
        {
            if (p.StartsWith(@"\\?\", StringComparison.Ordinal)) return p;
            return p.StartsWith(@"\\", StringComparison.Ordinal) ? @"\\?\UNC\" + p.Substring(2) : @"\\?\" + p;
        }

        /// <summary>Lists one folder in the disk's own order. Returns a Win32 error, 0 when complete.</summary>
        public static int List(string dir, List<FindData> into)
        {
            into.Clear();
            string q = L(dir);
            q += q.EndsWith("\\", StringComparison.Ordinal) ? "*" : "\\*";
            FindData d;
            IntPtr h = FindFirstFileExW(q, 1, out d, 0, IntPtr.Zero, 2);
            if (h == new IntPtr(-1))
            {
                int e = Marshal.GetLastWin32Error();
                return e == 2 || e == 18 ? 0 : e;
            }
            try
            {
                do { if (d.Name != "." && d.Name != "..") into.Add(d); } while (FindNextFileW(h, out d));
                int e = Marshal.GetLastWin32Error();
                return e == 18 ? 0 : e;
            }
            finally { FindClose(h); }
        }

        /// <summary>Opens for reading only and lets every other program keep using the file.</summary>
        public static SafeFileHandle OpenRead(string path, out int err)
        {
            var h = CreateFileW(L(path), GenericRead, 7, IntPtr.Zero, 3, BackupSemantics | Sequential, IntPtr.Zero);
            err = h.IsInvalid ? Marshal.GetLastWin32Error() : 0;
            return h;
        }

        /// <summary>Opens our own temporary file for reading straight from the disk, not from memory.</summary>
        public static SafeFileHandle OpenVerify(string path, out int err)
        {
            var h = CreateFileW(L(path), GenericRead | WriteAttributes, 7, IntPtr.Zero, 3, NoBuffering | Sequential, IntPtr.Zero);
            if (h.IsInvalid) h = CreateFileW(L(path), GenericRead | WriteAttributes, 7, IntPtr.Zero, 3, Sequential, IntPtr.Zero);
            err = h.IsInvalid ? Marshal.GetLastWin32Error() : 0;
            return h;
        }

        public static SafeFileHandle OpenWrite(string path, bool keep, out int err)
        {
            for (int i = 0; ; i++)
            {
                var h = CreateFileW(L(path), GenericRead | GenericWrite, 1, IntPtr.Zero, keep ? 4u : 2u, Normal, IntPtr.Zero);
                err = h.IsInvalid ? Marshal.GetLastWin32Error() : 0;
                // A power cut can leave our own unfinished file behind already marked read-only or hidden.
                if (err != 5 || i > 0 || !SetFileAttributesW(L(path), Normal)) return h;
                h.Dispose();
            }
        }

        public static int Read(SafeFileHandle h, byte[] buf, int off, int want, out int err)
        {
            int done = 0; err = 0;
            fixed (byte* p = buf)
                while (done < want)
                {
                    int got;
                    if (!ReadFile(h, p + off + done, want - done, out got, IntPtr.Zero)) { err = Marshal.GetLastWin32Error(); break; }
                    if (got == 0) break;
                    done += got;
                }
            return done;
        }

        [ThreadStatic] static IntPtr aligned;

        /// <summary>One read of up to 1 MB through a page-aligned buffer, as unbuffered handles require.</summary>
        public static int ReadAligned(SafeFileHandle h, byte[] buf, out int err)
        {
            const int size = 1 << 20;
            if (aligned == IntPtr.Zero) aligned = VirtualAlloc(IntPtr.Zero, (UIntPtr)size, 0x3000, 4);
            int got; err = 0;
            if (!ReadFile(h, (byte*)aligned, size, out got, IntPtr.Zero))
            {
                err = Marshal.GetLastWin32Error();
                if (err == 38) err = 0;
                return 0;
            }
            Marshal.Copy(aligned, buf, 0, got);
            return got;
        }

        public static int Write(SafeFileHandle h, byte[] buf, int off, int count)
        {
            fixed (byte* p = buf)
                while (count > 0)
                {
                    int put;
                    if (!WriteFile(h, p + off, count, out put, IntPtr.Zero)) return Marshal.GetLastWin32Error();
                    off += put; count -= put;
                }
            return 0;
        }

        public static int Seek(SafeFileHandle h, long pos) { long now; return Err(SetFilePointerEx(h, pos, out now, 0)); }
        public static int Cut(SafeFileHandle h) { return Err(SetEndOfFile(h)); }
        public static int Flush(SafeFileHandle h) { return Err(FlushFileBuffers(h)); }
        public static int Info(SafeFileHandle h, out HandleInfo i) { return Err(GetFileInformationByHandle(h, out i)); }
        public static int SetTimes(SafeFileHandle h, long c, long a, long m) { return Err(SetFileTime(h, ref c, ref a, ref m)); }
        public static int Attr(string path, out AttrData d) { return Err(GetFileAttributesExW(L(path), 0, out d)); }
        public static int SetAttr(string path, uint a) { return Err(SetFileAttributesW(L(path), a == 0 ? Normal : a)); }

        public static int SetTimes(string path, long c, long a, long m)
        {
            using (var h = CreateFileW(L(path), WriteAttributes, 7, IntPtr.Zero, 3, BackupSemantics, IntPtr.Zero))
                return h.IsInvalid ? Marshal.GetLastWin32Error() : SetTimes(h, c, a, m);
        }

        public static bool DirExists(string path)
        {
            AttrData d;
            return Attr(path, out d) == 0 && (d.Attrs & Directory) != 0;
        }

        public static int MakeDir(string path)
        {
            int e = Err(CreateDirectoryW(L(path), IntPtr.Zero));
            if (e == 0) return 0;
            if (e == 183) return DirExists(path) ? 0 : 183;
            if (e != 3) return e;
            int cut = path.LastIndexOf('\\');
            if (cut <= 2) return e;
            e = MakeDir(path.Substring(0, cut));
            if (e != 0) return e;
            e = Err(CreateDirectoryW(L(path), IntPtr.Zero));
            return e == 183 && DirExists(path) ? 0 : e;
        }

        /// <summary>Renames without ever replacing: gives 183 when the name is taken.</summary>
        public static int MoveNew(string from, string to) { return Err(MoveFileExW(L(from), L(to), 8)); }

        /// <summary>Replaces one of our own state files. Never used for the owner's files.</summary>
        static int MoveOwnState(string from, string to) { return Err(MoveFileExW(L(from), L(to), 9)); }

        /// <summary>Deletes a temporary file that this program made.</summary>
        public static void DropOwn(string path)
        {
            if (DeleteFileW(L(path)) || Marshal.GetLastWin32Error() != 5) return;
            SetFileAttributesW(L(path), Normal);
            DeleteFileW(L(path));
        }

        public static int WriteState(string path, byte[] data)
        {
            int e; string tmp = path + ".new";
            using (var h = OpenWrite(tmp, false, out e))
            {
                if (e == 0) e = Write(h, data, 0, data.Length);
                if (e == 0) e = Flush(h);
            }
            return e != 0 ? e : MoveOwnState(tmp, path);
        }

        /// <summary>Whole content of a small file, or null.</summary>
        public static byte[] ReadAll(string path, int max)
        {
            int e; HandleInfo i;
            using (var h = OpenRead(path, out e))
            {
                if (e != 0 || Info(h, out i) != 0 || i.Size > max) return null;
                var b = new byte[(int)i.Size];
                return Read(h, b, 0, b.Length, out e) == b.Length && e == 0 ? b : null;
            }
        }

        public static long Free(string dir)
        {
            ulong avail, total, free;
            while (dir != null)
            {
                if (GetDiskFreeSpaceExW(dir.EndsWith("\\") ? dir : dir + "\\", out avail, out total, out free)) return (long)avail;
                int cut = dir.TrimEnd('\\').LastIndexOf('\\');
                dir = cut < 2 ? null : dir.Substring(0, cut);
            }
            return -1;
        }
    }

    /// <summary>Permissions, sleep and power settings.</summary>
    static class Sys
    {
        [StructLayout(LayoutKind.Sequential, Pack = 4)] struct TokPriv { public int Count; public long Luid; public int Attr; }
        [DllImport("kernel32.dll")] static extern IntPtr GetCurrentProcess();
        [DllImport("kernel32.dll")] static extern uint SetThreadExecutionState(uint s);
        [DllImport("kernel32.dll")] static extern IntPtr LocalFree(IntPtr p);
        [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
        [DllImport("advapi32.dll", SetLastError = true)] static extern bool OpenProcessToken(IntPtr p, int access, out IntPtr tok);
        [DllImport("advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode)] static extern bool LookupPrivilegeValueW(string sys, string name, out long luid);
        [DllImport("advapi32.dll", SetLastError = true)] static extern bool AdjustTokenPrivileges(IntPtr tok, bool off, ref TokPriv np, int len, IntPtr prev, IntPtr ret);
        [DllImport("ntdll.dll")] static extern sbyte RtlSetProcessPlaceholderCompatibilityMode(sbyte mode);
        [DllImport("powrprof.dll")] static extern uint PowerGetActiveScheme(IntPtr root, out IntPtr scheme);
        [DllImport("powrprof.dll")] static extern uint PowerReadACValueIndex(IntPtr root, ref Guid scheme, ref Guid sub, ref Guid setting, out uint value);

        /// <summary>Lets an administrator read every user's folders, as backup programs do. Reading only.</summary>
        public static bool AllowReadAll()
        {
            try { RtlSetProcessPlaceholderCompatibilityMode(2); } catch (EntryPointNotFoundException) { }
            IntPtr tok;
            if (!OpenProcessToken(GetCurrentProcess(), 0x28, out tok)) return false;
            try
            {
                var p = new TokPriv { Count = 1, Attr = 2 };
                return LookupPrivilegeValueW(null, "SeBackupPrivilege", out p.Luid)
                    && AdjustTokenPrivileges(tok, false, ref p, 0, IntPtr.Zero, IntPtr.Zero)
                    && Marshal.GetLastWin32Error() == 0;
            }
            finally { CloseHandle(tok); }
        }

        public static void StayAwake(bool on) { SetThreadExecutionState(on ? 0x80000001u : 0x80000000u); }

        /// <summary>Minutes until this PC sleeps by itself: 0 never, -1 unknown.</summary>
        public static int SleepMinutes()
        {
            IntPtr p;
            if (PowerGetActiveScheme(IntPtr.Zero, out p) != 0) return -1;
            var scheme = (Guid)Marshal.PtrToStructure(p, typeof(Guid));
            LocalFree(p);
            var sub = new Guid("238C9FA8-0AAD-41ED-83F4-97BE242C8F20");
            var idle = new Guid("29F6C1DB-86DA-48C5-9FDB-F2B67B1F44DA");
            uint sec;
            if (PowerReadACValueIndex(IntPtr.Zero, ref scheme, ref sub, ref idle, out sec) != 0) return -1;
            return (int)((sec + 59) / 60);
        }
    }
}
