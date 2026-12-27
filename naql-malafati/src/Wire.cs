using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Threading;

namespace Naql
{
    enum Op : byte
    {
        Ping = 1, Hello, HelloAck, Auth, AuthOk, AuthNo, PairReq, PairOk, PairNo,
        Info, Scan, ScanBatch, ScanDone, Get, Begin, Block, End, Apps, Bye
    }

    sealed class Frame
    {
        public Op Op; public byte[] B; public int Len;
        public R Reader() { return new R(B, 0, Len); }
        public void Release() { Pool.Put(B); B = null; }
    }

    /// <summary>One connection. A message is: length (4), kind (1), content. Sends a sign of life when quiet.</summary>
    sealed class Conn : IDisposable
    {
        public const int Head = 5;
        readonly Socket s;
        readonly Stream inp, outp;
        readonly object gate = new object();
        readonly Timer timer;
        readonly byte[] head = new byte[Head];
        int lastSend = Environment.TickCount;
        volatile bool closed;

        public Conn(Socket sock, int silenceMs)
        {
            s = sock; s.NoDelay = true; s.ReceiveTimeout = silenceMs;
            var ns = new NetworkStream(s, true);
            inp = new BufferedStream(ns, 64 << 10); outp = new BufferedStream(ns, 64 << 10);
            timer = new Timer(_ => Ping(), null, 4000, 4000);
        }

        public bool Closed { get { return closed; } }
        public string Remote { get { try { return s.RemoteEndPoint.ToString(); } catch (Exception) { return "?"; } } }

        public static Conn Dial(IPAddress ip, int port, int silenceMs, int waitMs)
        {
            var k = new Socket(ip.AddressFamily, SocketType.Stream, ProtocolType.Tcp);
            try
            {
                var a = k.BeginConnect(ip, port, null, null);
                if (!a.AsyncWaitHandle.WaitOne(waitMs)) throw new IOException("no answer from " + ip);
                k.EndConnect(a);
                return new Conn(k, silenceMs);
            }
            catch (Exception) { k.Close(); throw; }
        }

        void Ping()
        {
            if (closed || !Monitor.TryEnter(gate)) return;
            try { if (Environment.TickCount - lastSend >= 3500) { Put(Op.Ping, null, 0); outp.Flush(); } }
            catch (Exception) { Dispose(); }
            finally { Monitor.Exit(gate); }
        }

        void Put(Op op, byte[] p, int n)
        {
            var h = new byte[Head];
            int len = n + 1;
            h[0] = (byte)len; h[1] = (byte)(len >> 8); h[2] = (byte)(len >> 16); h[3] = (byte)(len >> 24); h[4] = (byte)op;
            outp.Write(h, 0, Head);
            if (n > 0) outp.Write(p, 0, n);
            lastSend = Environment.TickCount;
        }

        public void Send(Op op, byte[] p, bool flush = true)
        {
            lock (gate) { Put(op, p, p == null ? 0 : p.Length); if (flush) outp.Flush(); }
        }

        /// <summary>Sends a message whose first five bytes were already laid out by the caller.</summary>
        public void SendReady(byte[] frame, int len)
        {
            lock (gate) { outp.Write(frame, 0, len); lastSend = Environment.TickCount; }
        }

        public void Flush() { lock (gate) outp.Flush(); }

        void Fill(byte[] b, int n)
        {
            int got = 0;
            while (got < n)
            {
                int k = inp.Read(b, got, n - got);
                if (k <= 0) throw new EndOfStreamException("the other PC closed the line");
                got += k;
            }
        }

        /// <summary>Next message that is not a sign of life.</summary>
        public Frame Read()
        {
            while (true)
            {
                Fill(head, Head);
                int len = (head[0] | head[1] << 8 | head[2] << 16 | head[3] << 24) - 1;
                if (len < 0 || len > 64 << 20) throw new InvalidDataException("bad message length");
                var f = new Frame { Op = (Op)head[4], Len = len, B = len > 32 << 10 && len <= Pool.Size ? Pool.Get() : new byte[len] };
                Fill(f.B, len);
                if (f.Op != Op.Ping) return f;
            }
        }

        public void Dispose()
        {
            if (closed) return;
            closed = true;
            timer.Dispose();
            try { s.Shutdown(SocketShutdown.Both); } catch (Exception) { }
            s.Close();
        }
    }

    /// <summary>This PC's id and the keys agreed with other PCs, protected by Windows for this user.</summary>
    sealed class Identity
    {
        readonly string file;
        readonly Dictionary<string, byte[]> keys = new Dictionary<string, byte[]>();
        public readonly byte[] Id;

        public Identity(string dir, string role)
        {
            Directory.CreateDirectory(dir);
            file = Path.Combine(dir, role + ".keys");
            if (File.Exists(file))
                foreach (string line in File.ReadAllLines(file))
                {
                    string[] p = line.Split('|');
                    try
                    {
                        if (p[0] == "id") Id = Hash.FromHex(p[1]);
                        else if (p.Length == 2) keys[p[0]] = ProtectedData.Unprotect(Convert.FromBase64String(p[1]), null, DataProtectionScope.CurrentUser);
                    }
                    catch (CryptographicException) { }
                    catch (FormatException) { }
                }
            if (Id == null || Id.Length != 16) { Id = Hash.Random(16); Save(); }
        }

        void Save()
        {
            var s = new StringBuilder("id|" + Hash.Hex(Id) + "\n");
            foreach (var k in keys) s.Append(k.Key + "|" + Convert.ToBase64String(ProtectedData.Protect(k.Value, null, DataProtectionScope.CurrentUser)) + "\n");
            File.WriteAllText(file, s.ToString());
        }

        public byte[] Key(byte[] peer) { lock (keys) { byte[] k; return keys.TryGetValue(Hash.Hex(peer), out k) ? k : null; } }
        public void Keep(byte[] peer, byte[] key) { lock (keys) { keys[Hash.Hex(peer)] = key; Save(); } }
    }

    sealed class RefusedException : Exception { public RefusedException(string m) : base(m) { } }

    /// <summary>First meeting: a key travels under RSA and both screens show the same number. Later: prove the key.</summary>
    static class Handshake
    {
        const int Version = 1;
        static readonly byte[] Magic = { 78, 65, 81, 76 };

        static byte[] Mac(byte[] key, string side, byte[] a, byte[] b)
        {
            using (var h = new HMACSHA256(key)) return h.ComputeHash(new W().S(side).Raw(a).Raw(b).Done());
        }

        static string Number(byte[] a, byte[] b, byte[] c)
        {
            byte[] w = new W().Raw(a).Raw(b).Raw(c).Done();
            byte[] h = Hash.Sha(w, 0, w.Length);
            return ((uint)(h[0] | h[1] << 8 | h[2] << 16 | h[3] << 24) % 1000000).ToString("000000");
        }

        static Frame Want(Conn c, Op op)
        {
            var f = c.Read();
            if (f.Op != op) throw new InvalidDataException("expected " + op + ", got " + f.Op);
            return f;
        }

        /// <summary>New PC's side. Throws RefusedException when the owner said no on the old PC.</summary>
        public static void Client(Conn c, Identity me, byte[] onlyServer, Action<string, string> showNumber, out byte[] server, out string name)
        {
            byte[] nc = Hash.Random(16);
            c.Send(Op.Hello, new W().Raw(Magic).I(Version).Raw(me.Id).Raw(nc).S(Environment.MachineName).Done());
            var r = Want(c, Op.HelloAck).Reader();
            if (r.I() != Version) throw new RefusedException("version");
            server = r.Raw(16);
            byte[] ns = r.Raw(16);
            bool knows = r.B() == 1;
            name = r.S();
            if (onlyServer != null && !Hash.Same(onlyServer, 0, server, 0, 16)) throw new RefusedException("other");
            byte[] key = me.Key(server);
            if (key != null && knows)
            {
                c.Send(Op.Auth, Mac(key, "C", nc, ns));
                var a = c.Read();
                if (a.Op == Op.AuthOk)
                {
                    if (a.Len != 32 || !Hash.Same(a.B, 0, Mac(key, "S", nc, ns), 0, 32)) throw new RefusedException("proof");
                    return;
                }
                if (a.Op != Op.AuthNo) throw new InvalidDataException("auth");
            }
            using (var rsa = new RSACryptoServiceProvider(2048))
            {
                rsa.PersistKeyInCsp = false;
                byte[] pub = rsa.ExportCspBlob(false);
                showNumber(Number(nc, ns, pub), name);
                c.Send(Op.PairReq, pub);
                var f = c.Read();
                if (f.Op != Op.PairOk) throw new RefusedException("no");
                key = rsa.Decrypt(f.Reader().Raw(f.Len), true);
                me.Keep(server, key);
            }
        }

        /// <summary>Old PC's side. False: this caller may not read anything.</summary>
        public static bool Server(Conn c, Identity me, Func<string, string, bool> approve, out string name)
        {
            var r = Want(c, Op.Hello).Reader();
            name = null;
            if (!Hash.Same(r.Raw(4), 0, Magic, 0, 4)) return false;
            int version = r.I();
            byte[] client = r.Raw(16), nc = r.Raw(16), ns = Hash.Random(16);
            name = r.S();
            byte[] key = me.Key(client);
            c.Send(Op.HelloAck, new W().I(Version).Raw(me.Id).Raw(ns).B(key != null ? (byte)1 : (byte)0).S(Environment.MachineName).Done());
            if (version != Version) return false;
            var f = c.Read();
            if (f.Op == Op.Auth)
            {
                if (key != null && f.Len == 32 && Hash.Same(f.B, 0, Mac(key, "C", nc, ns), 0, 32))
                {
                    c.Send(Op.AuthOk, Mac(key, "S", nc, ns));
                    return true;
                }
                c.Send(Op.AuthNo, null);
                f = c.Read();
            }
            if (f.Op != Op.PairReq) return false;
            byte[] pub = f.Reader().Raw(f.Len);
            if (!approve(name, Number(nc, ns, pub))) { c.Send(Op.PairNo, null); return false; }
            key = Hash.Random(32);
            using (var rsa = new RSACryptoServiceProvider())
            {
                rsa.PersistKeyInCsp = false;
                rsa.ImportCspBlob(pub);
                byte[] sealedKey = rsa.Encrypt(key, true);
                me.Keep(client, key);
                c.Send(Op.PairOk, sealedKey);
            }
            return true;
        }
    }

    sealed class Found { public byte[] Id; public string Name; public IPAddress Ip; public int Port; }

    /// <summary>Finding each other: the new PC asks on every network it is on, the old PC answers with its name.</summary>
    static class Finder
    {
        public const int DefaultPort = 46871;
        static readonly byte[] Ask = Encoding.ASCII.GetBytes("NAQL1?"), Answer = Encoding.ASCII.GetBytes("NAQL1!");

        static UdpClient Open(IPAddress ip, int port)
        {
            var u = new UdpClient(AddressFamily.InterNetwork);
            u.Client.SetSocketOption(SocketOptionLevel.Socket, SocketOptionName.ReuseAddress, port != 0);
            u.EnableBroadcast = true;
            try { u.Client.IOControl(unchecked((int)0x9800000C), new byte[] { 0 }, null); } catch (SocketException) { }
            u.Client.Bind(new IPEndPoint(ip, port));
            return u;
        }

        public static IEnumerable<UnicastIPAddressInformation> LocalAddresses()
        {
            foreach (var n in NetworkInterface.GetAllNetworkInterfaces())
            {
                if (n.OperationalStatus != OperationalStatus.Up) continue;
                foreach (var a in n.GetIPProperties().UnicastAddresses)
                    if (a.Address.AddressFamily == AddressFamily.InterNetwork) yield return a;
            }
        }

        /// <param name="everyone">Also asks every address of small networks one by one, for routers that swallow broadcasts.</param>
        public static List<Found> Search(int port, int waitMs, int myTcpPort, bool everyone)
        {
            var found = new List<Found>();
            var socks = new List<UdpClient>();
            byte[] msg = new W().Raw(Ask).I(myTcpPort).Done();
            try
            {
                foreach (var a in LocalAddresses())
                {
                    try
                    {
                        var u = Open(a.Address, 0);
                        socks.Add(u);
                        if (IPAddress.IsLoopback(a.Address)) { u.Send(msg, msg.Length, new IPEndPoint(IPAddress.Loopback, port)); continue; }
                        u.Send(msg, msg.Length, new IPEndPoint(IPAddress.Broadcast, port));
                        byte[] ip = a.Address.GetAddressBytes(), mask = a.IPv4Mask.GetAddressBytes();
                        for (int i = 0; i < 4; i++) ip[i] |= (byte)~mask[i];
                        u.Send(msg, msg.Length, new IPEndPoint(new IPAddress(ip), port));
                        if (everyone) AskEach(u, msg, a, port);
                    }
                    catch (SocketException) { }
                }
                int end = Environment.TickCount + waitMs;
                while (Environment.TickCount - end < 0)
                {
                    foreach (var u in socks)
                        while (u.Available > 0)
                            try
                            {
                                var from = new IPEndPoint(IPAddress.Any, 0);
                                byte[] b = u.Receive(ref from);
                                if (b.Length < 30 || !Hash.Same(b, 0, Answer, 0, 6)) continue;
                                var r = new R(b, 6, b.Length - 6);
                                var f = new Found { Id = r.Raw(16), Port = r.I(), Name = r.S(), Ip = from.Address };
                                if (!found.Exists(x => Hash.Same(x.Id, 0, f.Id, 0, 16) && x.Ip.Equals(f.Ip))) found.Add(f);
                            }
                            catch (SocketException) { }
                            catch (InvalidDataException) { }
                    if (found.Count > 0 && Environment.TickCount - (end - waitMs + 400) > 0) break;
                    Thread.Sleep(25);
                }
            }
            finally { foreach (var u in socks) u.Close(); }
            return found;
        }

        static void AskEach(UdpClient u, byte[] msg, UnicastIPAddressInformation a, int port)
        {
            byte[] m = a.IPv4Mask.GetAddressBytes(), me = a.Address.GetAddressBytes();
            uint mask = (uint)(m[0] << 24 | m[1] << 16 | m[2] << 8 | m[3]), ip = (uint)(me[0] << 24 | me[1] << 16 | me[2] << 8 | me[3]), hosts = ~mask;
            if (hosts < 2 || hosts > 1023) return;
            for (uint h = 1; h < hosts; h++)
            {
                uint x = (ip & mask) | h;
                if (x == ip) continue;
                u.Send(msg, msg.Length, new IPEndPoint(new IPAddress(new[] { (byte)(x >> 24), (byte)(x >> 16), (byte)(x >> 8), (byte)x }), port));
                if (h % 32 == 0) Thread.Sleep(5);
            }
        }

        /// <summary>Old PC: answers questions until the socket is closed. Tells the caller who asked.</summary>
        public static UdpClient Listen(int port, byte[] id, Func<int> tcpPort, Action<IPAddress, int> asked)
        {
            var u = Open(IPAddress.Any, port);
            var t = new Thread(() =>
            {
                while (true)
                    try
                    {
                        var from = new IPEndPoint(IPAddress.Any, 0);
                        byte[] b = u.Receive(ref from);
                        if (b.Length < 10 || !Hash.Same(b, 0, Ask, 0, 6)) continue;
                        byte[] a = new W().Raw(Answer).Raw(id).I(tcpPort()).S(Environment.MachineName).Done();
                        u.Send(a, a.Length, from);
                        asked(from.Address, new R(b, 6, 4).I());
                    }
                    catch (ObjectDisposedException) { return; }
                    catch (SocketException e) { if (e.SocketErrorCode == SocketError.Interrupted || u.Client == null) return; Thread.Sleep(50); }
            });
            t.IsBackground = true; t.Start();
            return u;
        }
    }
}
