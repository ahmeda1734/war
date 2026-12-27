using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Windows.Forms;

namespace Naql
{
    /// <summary>Shared look and small helpers for all windows. Everything reads from right to left.</summary>
    static class Ui
    {
        public const string Title = "نقل ملفاتي";
        public static readonly Color Ink = Color.FromArgb(27, 36, 48), Soft = Color.FromArgb(90, 102, 117), Back = Color.FromArgb(245, 247, 250), Line = Color.FromArgb(217, 222, 229),
            Main = Color.FromArgb(18, 84, 122), MainHot = Color.FromArgb(13, 66, 98), Good = Color.FromArgb(22, 120, 74), Warn = Color.FromArgb(156, 82, 0), WarnBack = Color.FromArgb(253, 240, 214), GoodBack = Color.FromArgb(224, 243, 231);
        static float scale = 1;
        public static int S(int v) { return (int)Math.Round(v * scale); }

        public static int Run(string role, string home, int port, string[] drives)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            using (var g = Graphics.FromHwnd(IntPtr.Zero)) scale = g.DpiX / 96f;
            Application.ThreadException += (s, e) => Log.Add("window: " + e.Exception);
            Application.Run(role == "old" ? (Form)new OldWindow(home, port, drives) : new NewWindow(home, port));
            return 0;
        }

        public static Font F(float size, bool bold = false) { return new Font("Segoe UI", size, bold ? FontStyle.Bold : FontStyle.Regular); }

        public static Label Text(string s, float size = 11, bool bold = false, Color? color = null, int gap = 6)
        {
            return new Label { Text = s, Font = F(size, bold), ForeColor = color ?? Ink, AutoSize = true, Dock = DockStyle.Fill, TextAlign = ContentAlignment.TopLeft, Margin = new Padding(0, 0, 0, S(gap)), UseMnemonic = false };
        }

        /// <summary>For paths and English names: reads from left to right and shortens long paths in the middle.</summary>
        public static Label PathText(string s, float size = 10)
        {
            return new Label { Text = Fmt.Shown(s), Font = F(size), ForeColor = Soft, AutoSize = false, Height = S(24), Dock = DockStyle.Fill, RightToLeft = RightToLeft.No, TextAlign = ContentAlignment.MiddleRight, AutoEllipsis = false, UseMnemonic = false, Margin = new Padding(0, 0, 0, S(6)) };
        }

        public static void SetPath(Label l, string path)
        {
            path = path ?? "";
            if (path.Equals(l.Tag as string)) return;
            l.Tag = path;
            string t = path;
            using (var g = l.CreateGraphics())
                while (t.Length > 12 && TextRenderer.MeasureText(g, t, l.Font, Size.Empty, TextFormatFlags.NoPrefix).Width > l.Width - S(8))
                {
                    int keep = (t.Length - 4) / 2;
                    t = path.Substring(0, Math.Min(keep, 40)) + "…" + path.Substring(path.Length - (t.Length - 2 - Math.Min(keep, 40)));
                }
            l.Text = Fmt.Shown(t);
        }

        public static Button Btn(string s, EventHandler click, bool main = false)
        {
            var b = new Button
            {
                Text = s, Font = F(main ? 12.5f : 11, main), AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, FlatStyle = FlatStyle.Flat, Cursor = Cursors.Hand, UseMnemonic = false,
                Padding = new Padding(S(main ? 22 : 12), S(main ? 7 : 4), S(main ? 22 : 12), S(main ? 7 : 4)), Margin = new Padding(S(8), S(4), 0, S(4)),
                BackColor = main ? Main : Color.White, ForeColor = main ? Color.White : Main
            };
            b.FlatAppearance.BorderColor = main ? Main : Line;
            b.FlatAppearance.MouseOverBackColor = main ? MainHot : Back;
            b.EnabledChanged += (o, e) => b.BackColor = main && !b.Enabled ? Line : main ? Main : Color.White;
            b.Click += click;
            return b;
        }

        public static LinkLabel Link(string s, EventHandler click)
        {
            var l = new LinkLabel { Text = s, Font = F(10.5f), AutoSize = true, Dock = DockStyle.Fill, LinkColor = Main, ActiveLinkColor = MainHot, TextAlign = ContentAlignment.TopLeft, Margin = new Padding(0, S(2), 0, S(6)), UseMnemonic = false };
            l.LinkClicked += (o, e) => click(o, e);
            return l;
        }

        public static FlowLayoutPanel Row(params Control[] c)
        {
            var p = new FlowLayoutPanel { AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, Dock = DockStyle.Fill, FlowDirection = FlowDirection.LeftToRight, WrapContents = true, Margin = new Padding(0, S(6), 0, S(6)) };
            p.Controls.AddRange(c);
            return p;
        }

        /// <summary>A box with a coloured background for something the owner must notice.</summary>
        public static Label Notice(string s, bool good)
        {
            var l = Text(s, 11.5f, false, good ? Good : Warn, 10);
            l.BackColor = good ? GoodBack : WarnBack; l.Padding = new Padding(S(12), S(9), S(12), S(9));
            return l;
        }

        const MessageBoxOptions Rtl = MessageBoxOptions.RightAlign | MessageBoxOptions.RtlReading;
        public static void Say(string s) { MessageBox.Show(s, Title, MessageBoxButtons.OK, MessageBoxIcon.Information, MessageBoxDefaultButton.Button1, Rtl); }
        public static bool Ask(string s) { return MessageBox.Show(s, Title, MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2, Rtl) == DialogResult.Yes; }
        public static void AlreadyOpen() { Say("البرنامج مفتوح أصلاً. شوفه بشريط المهام جوّه."); }

        public static void Open(string what)
        {
            try { Process.Start(new ProcessStartInfo(what) { UseShellExecute = true }); }
            catch (Exception e) { Log.Add("open " + what + ": " + e.Message); Say("ما گدرت أفتحه:\n" + what); }
        }

        public static string SleepWords(int minutes, string which)
        {
            if (minutes < 0) return null;
            return minutes == 0 ? which + " مضبوطة ما تنام وحدها." : which + " مضبوطة تنام بعد " + Fmt.Time(minutes * 60) + ". البرنامج يمنعها تنام طول ما هو مفتوح.";
        }
    }

    /// <summary>One screen: things stacked from top to bottom.</summary>
    class Page : TableLayoutPanel
    {
        public Page()
        {
            Dock = DockStyle.Fill; ColumnCount = 1; AutoScroll = true; DoubleBuffered = true; BackColor = Color.White;
            Padding = new Padding(Ui.S(28), Ui.S(20), Ui.S(28), Ui.S(16));
            ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        }
        public T Put<T>(T c, bool fill = false) where T : Control
        {
            RowStyles.Add(fill ? new RowStyle(SizeType.Percent, 100) : new RowStyle(SizeType.AutoSize));
            RowCount = RowStyles.Count;
            Controls.Add(c, 0, RowCount - 1);
            if (fill) stretchy = c;
            return c;
        }

        Control stretchy; Size seen; int tries;

        /// <summary>A stretching row keeps Windows Forms' scroll bar alive after it is no longer needed. Then the page is measured anew.</summary>
        public void Unstick()
        {
            if (Size != seen) { seen = Size; tries = 0; }
            if (stretchy == null || !VerticalScroll.Visible || stretchy.Height <= Math.Max(1, stretchy.MinimumSize.Height) || ++tries > 3) return;
            AutoScroll = false; PerformLayout(); AutoScroll = true; PerformLayout();
        }
        public void Rest() { Put(new Panel { Height = 1, Dock = DockStyle.Fill, Margin = Padding.Empty }, true); }
        public virtual void Tick() { }
    }

    /// <summary>The frame around the screens: a coloured head, the screen, and a quiet line below.</summary>
    abstract class Shell : Form
    {
        readonly Panel place = new Panel { Dock = DockStyle.Fill, BackColor = Color.White };
        readonly Timer timer = new Timer { Interval = 200 };
        protected Page Now;
        readonly Control low;

        protected Shell(string head, string sub, string otherRole, string swap)
        {
            Text = Ui.Title; Font = Ui.F(11); BackColor = Color.White; ForeColor = Ui.Ink;
            RightToLeft = RightToLeft.Yes; RightToLeftLayout = true; AutoScaleMode = AutoScaleMode.None; StartPosition = FormStartPosition.CenterScreen;
            var area = Screen.PrimaryScreen.WorkingArea;
            Size = new Size(Math.Min(Ui.S(980), area.Width), Math.Min(Ui.S(690), area.Height)); MinimumSize = new Size(Math.Min(Ui.S(760), area.Width), Math.Min(Ui.S(560), area.Height));
            Icon = Pictures.AppIcon();
            var top = new TableLayoutPanel { Dock = DockStyle.Top, AutoSize = true, BackColor = Ui.Main, Padding = new Padding(Ui.S(28), Ui.S(12), Ui.S(28), Ui.S(12)), ColumnCount = 1 };
            top.Controls.Add(Ui.Text(head, 16, true, Color.White, 0)); top.Controls.Add(Ui.Text(sub, 10.5f, false, Color.FromArgb(205, 224, 236), 0));
            low = new FlowLayoutPanel { Dock = DockStyle.Bottom, AutoSize = true, BackColor = Ui.Back, Padding = new Padding(Ui.S(22), Ui.S(4), Ui.S(22), Ui.S(4)) };
            var l = Ui.Link(swap, (s, e) => Restart(otherRole)); l.Dock = DockStyle.None; low.Controls.Add(l);
            Controls.Add(place); Controls.Add(top); Controls.Add(low);
            timer.Tick += (s, e) => { Pulse(); if (Now != null) { Now.Unstick(); Now.Tick(); } };
            Shown += (s, e) => timer.Start();
        }

        protected abstract void Pulse();

        /// <summary>The line for changing sides is only of use before the two PCs have met.</summary>
        protected void MaySwap(bool on) { if (low.Visible != on) low.Visible = on; }

        protected void Go(Page p)
        {
            var was = Now; Now = p;
            place.SuspendLayout(); place.Controls.Add(p); if (was != null) { place.Controls.Remove(was); was.Dispose(); }
            place.ResumeLayout(true);
            p.Unstick(); p.Tick();
        }

        void Restart(string role)
        {
            var i = new ProcessStartInfo(Application.ExecutablePath, "--role " + role) { UseShellExecute = true };
            Close();
            if (IsDisposed || !Visible) { Firewall.Close(); Program.Release(); Process.Start(i); }
        }
    }

    /// <summary>A plain progress bar that fills from the right, like Arabic text.</summary>
    sealed class Bar : Control
    {
        double v;
        public double Value { get { return v; } set { value = Math.Max(0, Math.Min(1, value)); if (Math.Abs(value - v) > 0.0002) { v = value; Invalidate(); } } }
        public Bar() { DoubleBuffered = true; Dock = DockStyle.Fill; Height = Ui.S(30); Margin = new Padding(0, Ui.S(4), 0, Ui.S(10)); SetStyle(ControlStyles.ResizeRedraw, true); }
        protected override void OnPaint(PaintEventArgs e)
        {
            int w = (int)(Width * v);
            using (var b = new SolidBrush(Ui.Line)) e.Graphics.FillRectangle(b, ClientRectangle);
            using (var b = new SolidBrush(Ui.Main)) e.Graphics.FillRectangle(b, Width - w, 0, w, Height);
        }
    }

    static class Pictures
    {
        public static Icon AppIcon() { try { return Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch (Exception) { return SystemIcons.Application; } }

        /// <summary>Empty, ticked and half boxes for the folder tree. Windows keeps them in few colours and mirrors them, so: plain colours, drawn mirrored.</summary>
        public static ImageList Boxes()
        {
            int n = Ui.S(16); var l = new ImageList { ImageSize = new Size(n, n), ColorDepth = ColorDepth.Depth32Bit };
            for (int k = 0; k < 3; k++)
            {
                var b = new Bitmap(n, n);
                using (var g = Graphics.FromImage(b))
                {
                    float u = n / 16f; var blue = Color.FromArgb(0, 102, 153);
                    using (var fill = new SolidBrush(k == 0 ? Color.White : blue)) g.FillRectangle(fill, u, u, 13 * u, 13 * u);
                    using (var pen = new Pen(k == 0 ? Color.FromArgb(102, 102, 102) : blue, 1)) g.DrawRectangle(pen, u, u, 13 * u, 13 * u);
                    using (var pen = new Pen(Color.White, 2.2f * u))
                        if (k == 1) g.DrawLines(pen, new[] { new PointF(4 * u, 8.2f * u), new PointF(7 * u, 11.2f * u), new PointF(12.2f * u, 5 * u) });
                        else if (k == 2) g.DrawLine(pen, 4.5f * u, 8 * u, 11.5f * u, 8 * u);
                }
                b.RotateFlip(RotateFlipType.RotateNoneFlipX); l.Images.Add(b);
            }
            return l;
        }
    }

    // ==================================================================== the old PC

    sealed class OldWindow : Shell
    {
        readonly OldHost host;
        sealed class Request { public string Name, Number; public Func<bool> Gone; public bool? Answer; }
        readonly List<Request> waiting = new List<Request>();
        Request shown; string state = "";

        public OldWindow(string home, int port, string[] drives) : base("الحاسبة القديمة", "منها ننقل الملفات. هذا البرنامج يقرا بس، وما يمسح ولا يغير أي شي هنا.", "new", "هاي مو القديمة؟ اضغط هنا وخليها «الجديدة»")
        {
            host = new OldHost(new Identity(home, "old"));
            if (drives != null) host.Drives = drives;
            host.Approve = Ask;
            host.Start(port);
            FormClosing += (s, e) => { if (host.Connected && e.CloseReason == CloseReason.UserClosing && !Ui.Ask("النقل بعده ما خلص. إذا سديت البرنامج هنا يوگف النقل، ومن تفتحه يكمل من مكانه.\n\nتسده؟")) e.Cancel = true; };
            FormClosed += (s, e) => host.Dispose();
        }

        /// <summary>Called by the network side; waits until the owner answers or the other PC goes away.</summary>
        bool Ask(string name, string number, Func<bool> gone)
        {
            var r = new Request { Name = name, Number = number, Gone = gone };
            lock (waiting) waiting.Add(r);
            while (r.Answer == null && !gone() && !IsDisposed) System.Threading.Thread.Sleep(100);
            lock (waiting) waiting.Remove(r);
            return r.Answer == true && !gone();
        }

        protected override void Pulse()
        {
            Request r; lock (waiting) r = waiting.Count > 0 ? waiting[waiting.Count - 1] : null;
            string want = r != null ? "ask" + r.Number : host.Connected ? "on" : "wait";
            if (want == state) return;
            state = want; shown = r; MaySwap(want == "wait" && host.Peer == null);
            if (r != null) { Go(new AskPage(r.Name, r.Number, yes => shown.Answer = yes)); if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal; Activate(); }
            else if (host.Connected) Go(new BusyPage(host));
            else Go(new WaitPage(host));
        }

        sealed class WaitPage : Page
        {
            public WaitPage(OldHost h)
            {
                if (h.Peer == null)
                {
                    Put(Ui.Text("ننتظر الحاسبة الجديدة…", 18, true));
                    Put(Ui.Text("١. خلي هذا البرنامج مفتوح هنا.\n٢. افتح نفس البرنامج بالحاسبة الجديدة.\n٣. من تلگى هاي الحاسبة، راح يطلع هنا رقم وتضغط «موافق».", 12.5f, false, null, 14));
                }
                else
                {
                    Put(Ui.Text("الجديدة مو متصلة هسه", 18, true));
                    Put(Ui.Text("شوف شاشة الحاسبة الجديدة:\n• إذا مكتوب بيها «خلص النقل»، تگدر تسد هذا البرنامج.\n• إذا بعدها ما خلصت، خليه مفتوح. يرجعون يتصلون وحدهم ويكمل النقل.", 12.5f, false, null, 14));
                }
                string s = Ui.SleepWords(Sys.SleepMinutes(), "هاي الحاسبة");
                if (s != null) Put(Ui.Text(s, 11, false, Ui.Soft));
                Put(Ui.Link("افتح إعدادات النوم مال ويندوز", (o, e) => Ui.Open(WinInfo.Build >= 10240 ? "ms-settings:powersleep" : "control.exe")));
                Rest();
                Put(Ui.Text("إذا الجديدة ما لگتها، اكتب هناك هذا العنوان:", 11, false, Ui.Soft, 2));
                var l = Put(Ui.PathText("", 13)); l.ForeColor = Ui.Ink; l.Height = Ui.S(30); l.RightToLeft = RightToLeft.No;
                var a = new List<string>();
                foreach (var x in Finder.LocalAddresses()) if (!System.Net.IPAddress.IsLoopback(x.Address)) a.Add(x.Address + (h.Port == Finder.DefaultPort ? "" : ":" + h.Port));
                l.Text = Environment.MachineName + (a.Count > 0 ? "   |   " + string.Join("   |   ", a.ToArray()) : "");
            }
        }

        sealed class AskPage : Page
        {
            public AskPage(string name, string number, Action<bool> answer)
            {
                Put(Ui.Text("الحاسبة «" + name + "» تريد تنسخ ملفاتك", 18, true));
                Put(Ui.Text("شوف شاشة الحاسبة الجديدة. إذا مكتوب بيها نفس هذا الرقم، اضغط «موافق».", 12.5f));
                var n = Put(Ui.Text(number.Substring(0, 3) + " " + number.Substring(3), 44, true, Ui.Main, 14)); n.RightToLeft = RightToLeft.No; n.TextAlign = ContentAlignment.MiddleCenter;
                Put(Ui.Row(Ui.Btn("موافق، نفس الرقم", (s, e) => answer(true), true), Ui.Btn("لا", (s, e) => answer(false))));
                Rest();
            }
        }

        sealed class BusyPage : Page
        {
            readonly OldHost h; readonly Label now, sum;
            public BusyPage(OldHost host)
            {
                h = host;
                Put(Ui.Text("متصلة بالحاسبة الجديدة «" + h.Peer + "»", 18, true, Ui.Good));
                Put(Ui.Text("خلي هذا البرنامج مفتوح لحد ما يخلص النقل. التقدم كله يطلع بشاشة الحاسبة الجديدة.", 12.5f, false, null, 16));
                sum = Put(Ui.Text(" ", 12)); Put(Ui.Text("هسه يقرا:", 10.5f, false, Ui.Soft, 0)); now = Put(Ui.PathText(""));
                Rest();
                Put(Ui.Text("تگدر تطفي الشاشة، بس لا تطفي الحاسبة.", 11, false, Ui.Soft));
            }
            public override void Tick() { sum.Text = "اندز لحد هسه: " + Fmt.Size(h.SentBytes) + "، " + Fmt.Files(h.SentFiles); Ui.SetPath(now, h.Current); }
        }
    }
}
