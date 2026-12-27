using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Threading;
using System.Windows.Forms;

namespace Naql
{
    /// <summary>The new PC's window. It only shows what the engine is doing and passes on the owner's choices.</summary>
    sealed class NewWindow : Shell
    {
        readonly Engine e; Phase shown = (Phase)(-1); bool apps;

        public NewWindow(string home, int port) : base("الحاسبة الجديدة", "إليها ننقل الملفات", "old", "هاي مو الجديدة؟ اضغط هنا وخليها «القديمة»")
        {
            e = new Engine(home, new Identity(home, "new"), port) { Job = Engine.LastJob(home) };
            string exe = Application.ExecutablePath;
            if (exe.StartsWith(Path.GetTempPath(), StringComparison.OrdinalIgnoreCase)) Shown += (s, a) => Ui.Say("إنت فتحت البرنامج من داخل الملف المضغوط.\n\nالأحسن: كلك يمين على الملف المضغوط، اختار «استخراج الكل» (Extract All)، وافتح البرنامج من الفولدر الجديد.");
            else Desktop.AddIcon(Ui.Title);
            e.Start();
            FormClosing += (s, a) =>
            {
                bool busy = e.Phase == Phase.Copying || e.Phase == Phase.Waiting || e.Phase == Phase.Checking || e.Phase == Phase.Paused;
                if (busy && a.CloseReason == CloseReason.UserClosing && !Ui.Ask("النقل بعده ما خلص. إذا سديت البرنامج يوگف، ومن تفتحه مرة ثانية يكمل من نفس المكان.\n\nتسده؟")) { a.Cancel = true; return; }
                Hide(); e.Dispose();
            };
        }

        protected override void Pulse()
        {
            var p = e.Phase;
            if (p == shown || apps) return;
            Sys.StayAwake(p != Phase.Done);   // after the end this PC may sleep again
            bool working = p == Phase.Copying || p == Phase.Waiting || p == Phase.Paused || p == Phase.Checking || p == Phase.Antivirus || p == Phase.Rechecking;
            if (working && Now is WorkPage) { shown = p; return; }
            shown = p; MaySwap(p == Phase.Searching || p == Phase.Refused || p == Phase.Broken);
            if (working) Go(new WorkPage(e));
            else if (p == Phase.Searching) Go(new SearchPage(e));
            else if (p == Phase.Pairing) Go(new NumberPage(e));
            else if (p == Phase.Refused) Go(new RefusedPage(e));
            else if (p == Phase.Scanning) Go(new ScanPage(e));
            else if (p == Phase.Choosing) Go(new ChoosePage(e));
            else if (p == Phase.TrialDone) Go(new TrialPage(e));
            else if (p == Phase.Done) Go(new DonePage(e, ShowApps));
            else Go(new BrokenPage(e));
        }

        void ShowApps() { apps = true; Go(new AppsPage(e, () => { apps = false; shown = (Phase)(-1); })); }
    }

    sealed class SearchPage : Page
    {
        readonly Engine e; readonly Label head; readonly Control help; int ticks;
        public SearchPage(Engine engine)
        {
            e = engine;
            head = Put(Ui.Text("ندور على الحاسبة القديمة…", 18, true));
            Put(Ui.Text("١. افتح نفس البرنامج بالحاسبة القديمة، واضغط «نعم» من ويندوز يسأل.\n٢. تأكد إن الحاسبتين على نفس الراوتر.\n٣. ما تحتاج تسوي شي ثاني، راح نلگاها وحدنا.", 12.5f, false, null, 14));
            var p = new Page { AutoSize = true, Padding = new Padding(Ui.S(16), Ui.S(12), Ui.S(16), Ui.S(8)), BackColor = Ui.Back, AutoScroll = false, Visible = false };
            p.Put(Ui.Text("ما طلعت؟ جرب بالترتيب:", 13, true));
            p.Put(Ui.Text("• تأكد إن البرنامج مفتوح بالقديمة ومكتوب عليه «الحاسبة القديمة».\n• إذا الوايفاي بيه شبكة «ضيوف» (Guest)، ارجع للشبكة الأصلية.\n• اكتب العنوان اللي طالع أسفل شاشة القديمة:", 11.5f));
            var box = new TextBox { Font = Ui.F(12), Width = Ui.S(260), RightToLeft = RightToLeft.No, Margin = new Padding(Ui.S(8), Ui.S(7), 0, 0) };
            var go = Ui.Btn("اربط", (s, a) => { e.Manual = box.Text.Trim(); });
            box.KeyDown += (s, a) => { if (a.KeyCode == Keys.Enter) { go.PerformClick(); a.SuppressKeyPress = true; } };
            p.Put(Ui.Row(box, go));
            p.Put(Ui.Text("• آخر حل، بواير LAN: اربط الحاسبتين ببعض مباشرة، من منفذ الشبكة لمنفذ الشبكة، وانتظر دقيقة. ما يحتاج أي إعدادات. (واير USB العادي ما ينقل بين حاسبتين.)", 11.5f));
            help = Put(p); Rest();
        }
        public override void Tick()
        {
            if (++ticks == 100) help.Visible = true;
            if (e.Problem != null) head.Text = e.Problem;
        }
    }

    sealed class NumberPage : Page
    {
        readonly Engine e; readonly Label n; string had;
        public NumberPage(Engine engine)
        {
            e = engine;
            Put(Ui.Text("لگينا الحاسبة «" + e.PeerName + "»", 18, true, Ui.Good));
            Put(Ui.Text("روح للحاسبة القديمة. إذا مكتوب بيها نفس هذا الرقم، اضغط هناك «موافق».", 12.5f));
            n = Put(Ui.Text(" ", 44, true, Ui.Main, 14)); n.RightToLeft = RightToLeft.No; n.TextAlign = ContentAlignment.MiddleCenter;
            Put(Ui.Text("هاي مرة وحدة بس. بعدها يتذكرون بعض.", 11, false, Ui.Soft)); Rest();
        }
        public override void Tick() { string s = e.Number; if (s != null && s != had) { had = s; n.Text = s.Substring(0, 3) + " " + s.Substring(3); } }
    }

    sealed class RefusedPage : Page
    {
        public RefusedPage(Engine e)
        {
            Put(Ui.Text("انضغط «لا» بالحاسبة القديمة", 18, true, Ui.Warn));
            Put(Ui.Text("إذا چان بالغلط، حاول مرة ثانية واضغط هناك «موافق».", 12.5f));
            Put(Ui.Row(Ui.Btn("حاول مرة ثانية", (s, a) => e.TryAgain(), true))); Rest();
        }
    }

    sealed class BrokenPage : Page
    {
        public BrokenPage(Engine e)
        {
            Put(Ui.Text("صار خطأ ما چان متوقع", 18, true, Ui.Warn));
            Put(Ui.Text("سد البرنامج وافتحه مرة ثانية، وراح يكمل من مكانه. إذا تكرر، دزلي هذا النص:", 12.5f));
            Put(Ui.Text(e.Problem ?? "", 10.5f, false, Ui.Soft)); Rest();
        }
    }

    sealed class ScanPage : Page
    {
        readonly Engine e; readonly Label n, now;
        public ScanPage(Engine engine)
        {
            e = engine;
            Put(Ui.Text("نفحص الحاسبة القديمة «" + e.PeerName + "»", 18, true));
            Put(Ui.Text("ندور بكل الأقراص على ملفاتك. ممكن ياخذ چم دقيقة.", 12.5f, false, null, 16));
            n = Put(Ui.Text(" ", 15, true, Ui.Main)); now = Put(Ui.PathText("")); Rest();
        }
        public override void Tick() { n.Text = "لگينا لحد هسه: " + Fmt.Files(e.FoundFiles) + "، " + Fmt.Size(e.FoundBytes); Ui.SetPath(now, e.Current); }
    }

    /// <summary>Every drive and folder with a tick. All start ticked; without a choice everything goes.</summary>
    sealed class ChoosePage : Page
    {
        const int WaitMinutes = 5;
        readonly Engine e; readonly Manifest m; readonly TreeView tree; readonly Label room, total, count; readonly CheckBox exe; readonly Button start, trial; readonly ListView kinds; readonly LinkLabel where; readonly Page side;
        string dest; byte[] state; DateTime startAt = DateTime.Now.AddMinutes(WaitMinutes); bool started, dialog; Point mouse;

        public ChoosePage(Engine engine)
        {
            e = engine; m = e.M; dest = e.Job != null ? e.Job.Dest : @"C:\FromOld";
            Put(Ui.Text("شنو ننقل؟", 18, true, null, 2));
            Put(Ui.Text("كلشي عليه صح. شيل الصح من اللي ما تريده، أو اضغط «ابدأ النقل» وخليه ينقل كلشي.", 11.5f, false, Ui.Soft, 8));
            var two = Put(new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1, Margin = Padding.Empty }, true);
            two.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 56)); two.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 44)); two.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
            tree = new TreeView { Dock = DockStyle.Fill, Font = Ui.F(11), StateImageList = Pictures.Boxes(), ItemHeight = Ui.S(27), RightToLeft = RightToLeft.Yes, RightToLeftLayout = true, ShowLines = false, BorderStyle = BorderStyle.FixedSingle, HideSelection = false, Margin = new Padding(Ui.S(16), 0, 0, 0), ShowNodeToolTips = true };
            two.Controls.Add(tree, 0, 0);

            side = new Page { Padding = Padding.Empty, Margin = Padding.Empty };
            two.Controls.Add(side, 1, 0);
            total = side.Put(Ui.Text(" ", 14, true, Ui.Main, 4));
            kinds = side.Put(new ListView { View = View.Details, HeaderStyle = ColumnHeaderStyle.None, BorderStyle = BorderStyle.None, Dock = DockStyle.Fill, Font = Ui.F(10.5f), RightToLeft = RightToLeft.Yes, RightToLeftLayout = true, FullRowSelect = true, Margin = new Padding(0, 0, 0, Ui.S(4)) }, true);
            kinds.Columns.Add("", Ui.S(140)); kinds.Columns.Add("", Ui.S(90)); kinds.Columns.Add("", Ui.S(90));
            exe = side.Put(new CheckBox { AutoSize = true, Dock = DockStyle.Fill, Font = Ui.F(10.5f), Margin = new Padding(0, 0, 0, Ui.S(2)), Checked = e.Job != null && e.Job.Programs, UseMnemonic = false });
            var needs = Report.CountNeeds(m.Files);
            if (needs.Count > 0) side.Put(Ui.Link("ملفات ممكن تحتاج برنامج حتى تنفتح (" + Fmt.Plural(needs.Count, "نوع واحد", "نوعين", "أنواع", "نوع") + ")", (s, a) => { dialog = true; using (var w = new NeedsWindow(needs)) w.ShowDialog(FindForm()); dialog = false; Touch(); }));
            where = side.Put(Ui.Link(" ", (s, a) => { dialog = true; Change(); dialog = false; Touch(); }));
            room = side.Put(Ui.Text(" ", 10.5f, false, Ui.Soft, 4));
            string sleep = e.Peer != null && e.Peer.Sleep > 0 ? Ui.SleepWords(e.Peer.Sleep, "القديمة") : null; int mine = Sys.SleepMinutes();
            if (sleep != null) side.Put(Ui.Text(sleep, 10, false, Ui.Soft, 2));
            if (mine > 0) side.Put(Ui.Text(Ui.SleepWords(mine, "الجديدة"), 10, false, Ui.Soft, 2));

            start = Ui.Btn("ابدأ النقل", (s, a) => Start(), true); trial = Ui.Btn("جرب فولدر صغير أول", (s, a) => Try());
            count = Ui.Text(" ", 10.5f, false, Ui.Soft, 0); count.Dock = DockStyle.None; count.Margin = new Padding(Ui.S(12), Ui.S(14), 0, 0);
            Put(Ui.Row(start, trial, count));

            foreach (var d in m.Dirs) if (d.Up == null) tree.Nodes.Add(Node(d));
            tree.BeforeExpand += (s, a) => Fill(a.Node);
            tree.NodeMouseClick += (s, a) => { if (tree.HitTest(a.Location).Location == TreeViewHitTestLocations.StateImage) Toggle(a.Node); };
            tree.KeyDown += (s, a) => { if (a.KeyCode == Keys.Space && tree.SelectedNode != null) { Toggle(tree.SelectedNode); a.SuppressKeyPress = true; } };
            exe.CheckedChanged += (s, a) => { Touch(); Count(); };
            Count();
            foreach (TreeNode n in tree.Nodes) n.Expand();
            if (tree.Nodes.Count > 0) tree.Nodes[0].EnsureVisible();
        }

        TreeNode Node(DirRec d)
        {
            var n = new TreeNode { Tag = d };
            if (d.Subs.Count > 0) n.Nodes.Add("");
            if ((d.Flags & Scanner.DPersonal) != 0) n.ToolTipText = "هذا مكان برامج. ناخذ منه بس الملفات الشخصية مثل المفضلة والإيميلات والصور.";
            else if ((d.Flags & Scanner.DOff) != 0) n.ToolTipText = "ألعاب أو ملفات أجهزة، تنزل من جديد من الإنترنت. إذا تريدها خلي عليها صح.";
            else if ((d.Flags & Scanner.DProgram) != 0) n.ToolTipText = "هنا متنصب برنامج. البرنامج نفسه ما يشتغل بالنسخ، بس ننقل ملفاته لأن ممكن بيها بياناتك.";
            return n;
        }

        void Fill(TreeNode n)
        {
            if (n.Nodes.Count != 1 || n.Nodes[0].Tag != null) return;
            tree.BeginUpdate(); n.Nodes.Clear();
            var l = new List<TreeNode>(); foreach (var d in ((DirRec)n.Tag).Subs) l.Add(Node(d));
            n.Nodes.AddRange(l.ToArray()); foreach (TreeNode c in n.Nodes) Dress(c);
            tree.EndUpdate();
        }

        void Touch() { startAt = DateTime.Now.AddMinutes(WaitMinutes); }

        void Toggle(TreeNode n)
        {
            var d = (DirRec)n.Tag; bool on = state[d.Id] != 1;
            var stack = new Stack<DirRec>(); stack.Push(d);
            while (stack.Count > 0) { var x = stack.Pop(); x.Sel = on; foreach (var y in x.Subs) stack.Push(y); }
            Touch(); Count();
        }

        void Dress(TreeNode n)
        {
            var d = (DirRec)n.Tag; string name = d.Name;
            if (d.Up == null)
            {
                string label = ""; if (e.Peer != null) foreach (var x in e.Peer.Drives) if (d.Name.StartsWith(x.Letter, StringComparison.OrdinalIgnoreCase)) label = x.Label;
                name = "القرص " + d.Name[0] + (label == "" ? "" : " (" + label + ")");
            }
            string mark = d.Name.Equals("Windows", StringComparison.OrdinalIgnoreCase) && d.Up != null && d.Up.Up == null ? " – الخطوط بس" : (d.Flags & Scanner.DPersonal) != 0 ? " – ملفات شخصية بمكان برامج" : (d.Flags & Scanner.DProgram) != 0 ? " – برنامج" : "";
            string t = "\u200F" + name + "\u200F" + mark + "   " + (d.Files == 0 ? "فارغ" : Fmt.Size(d.Bytes) + "\u200F، " + Fmt.Files(d.Files));
            if (n.Text != t) n.Text = t;
            if (n.StateImageIndex != state[d.Id]) n.StateImageIndex = state[d.Id];
            foreach (TreeNode c in n.Nodes) if (c.Tag != null) Dress(c);
        }

        /// <summary>Adds up what is ticked and refreshes every number on the screen.</summary>
        void Count()
        {
            bool programs = exe.Checked; m.Sum(programs);
            // 1 all ticked, 2 some, 0 none; from the innermost folder outwards.
            var on = new bool[m.Dirs.Count]; var off = new bool[on.Length]; state = new byte[on.Length];
            for (int i = on.Length - 1; i >= 0; i--)
            {
                var d = m.Dirs[i];
                if (d.Count > 0 || d.Subs.Count == 0) { if (d.Sel) on[i] = true; else off[i] = true; }
                state[i] = (byte)(on[i] ? off[i] ? 2 : 1 : 0);
                if (d.Up != null) { on[d.Up.Id] |= on[i]; off[d.Up.Id] |= off[i]; }
            }
            var n = new long[Kinds.Names.Length]; var b = new long[n.Length]; long files = 0, bytes = 0, pn = 0, pb = 0, done = 0;
            foreach (var f in m.Files)
            {
                if (!f.Dir.Sel || (f.Flags & Scanner.FCloud) != 0) continue;
                if (f.Kind == Kind.Program) { pn++; pb += f.Size; if (!programs) continue; }
                n[(int)f.Kind]++; b[(int)f.Kind] += f.Size; files++; bytes += f.Size; if (f.State == St.Done) done += f.Size;
            }
            total.Text = Fmt.Files(files) + "، " + Fmt.Size(bytes);
            kinds.BeginUpdate(); kinds.Items.Clear();
            for (int i = 0; i < n.Length; i++) if (n[i] > 0) kinds.Items.Add(new ListViewItem(new[] { Kinds.Names[i], Fmt.N(n[i]), Fmt.Size(b[i]) }));
            kinds.EndUpdate();
            exe.Text = "انقل ملفات التشغيل هم (exe, msi, bat)" + (pn > 0 ? "\n" + Fmt.Files(pn) + "، " + Fmt.Size(pb) : "");
            long free = Fs.Free(dest); bool fits = free < 0 || free > bytes - done + (200 << 20);
            where.Text = "المكان: \u202A" + Fmt.Shown(dest) + "\u202C   (غيّره)"; where.LinkArea = new LinkArea(where.Text.IndexOf('('), where.Text.Length - where.Text.IndexOf('('));
            room.Text = free < 0 ? "ما گدرت أعرف المساحة الفارغة بهذا المكان." : fits ? "المساحة الفارغة بيه: " + Fmt.Size(free) + " (تكفي)" : "المساحة الفارغة بيه " + Fmt.Size(free) + " وما تكفي. غيّر المكان أو شيل فولدرات.";
            room.ForeColor = fits ? Ui.Soft : Ui.Warn;
            start.Enabled = fits && files > 0; trial.Enabled = fits && files > 0 && (e.Job == null || e.Job.Stage != "trial");
            tree.BeginUpdate(); foreach (TreeNode x in tree.Nodes) Dress(x); tree.EndUpdate();
        }

        void Change()
        {
            using (var f = new FolderBrowserDialog { Description = "اختار وين تريد ملفات القديمة تنحط. راح أسوي داخله فولدر اسمه FromOld.", ShowNewFolderButton = true })
            {
                if (f.ShowDialog(FindForm()) != DialogResult.OK) return;
                string p = f.SelectedPath.TrimEnd('\\');
                if (p.StartsWith(@"\\", StringComparison.Ordinal)) { Ui.Say("اختار مكان على قرص بهاي الحاسبة، مو مكان على الشبكة."); return; }
                if (!p.EndsWith("\\FromOld", StringComparison.OrdinalIgnoreCase)) p += "\\FromOld";
                string cloud = CloudFolder(p);
                if (cloud != null && !Ui.Ask("هذا المكان داخل OneDrive، فراح ينرفع كلشي للإنترنت وتنترس مساحته.\n\nمتأكد تريده؟")) return;
                if (new DriveInfo(p.Substring(0, 1)).DriveFormat != "NTFS" && !Ui.Ask("هذا القرص مو بنظام NTFS (غالباً فلاش أو هارد خارجي)، وممكن ما يقبل الملفات الكبيرة وبعض التواريخ.\n\nتستعمله؟")) return;
                dest = p;
            }
            Count();
        }

        static string CloudFolder(string path)
        {
            foreach (string v in new[] { "OneDrive", "OneDriveConsumer", "OneDriveCommercial" })
            {
                string c = Environment.GetEnvironmentVariable(v);
                if (!string.IsNullOrEmpty(c) && (path + "\\").StartsWith(c.TrimEnd('\\') + "\\", StringComparison.OrdinalIgnoreCase)) return c;
            }
            return path.IndexOf("\\OneDrive", StringComparison.OrdinalIgnoreCase) >= 0 ? path : null;
        }

        void Start() { if (started) return; started = true; Enabled = false; e.Begin(dest, exe.Checked); }

        void Try()
        {
            m.Sum(exe.Checked);
            var d = e.PickTrial();
            if (d == null) { Ui.Say("ما لگيت فولدر صغير مناسب للتجربة. اضغط «ابدأ النقل»."); return; }
            started = true; Enabled = false; e.BeginTrial(d, dest, exe.Checked);
        }

        public override void Tick()
        {
            side.Unstick();
            if (started && e.Phase == Phase.Choosing && e.Problem != null) { string p = e.Problem; e.Problem = null; started = false; Enabled = true; Touch(); Ui.Say(p.Replace("، واضغط «كمّل»", "").Replace(" واضغط «كمّل»", " وجرب مرة ثانية")); Count(); }
            if (started || state == null) return;
            if (Cursor.Position != mouse) { mouse = Cursor.Position; if (Form.ActiveForm != null) Touch(); }
            var left = startAt - DateTime.Now;
            string t = start.Enabled ? "إذا ما اخترت شي، يبدي وحده بعد " + (left.TotalSeconds > 60 ? Fmt.Time(left.TotalSeconds) : Math.Max(0, (int)left.TotalSeconds) + " ثانية") : "";
            if (count.Text != t) count.Text = t;
            if (left.TotalSeconds <= 0 && start.Enabled && !dialog) Start();
        }
    }

    sealed class NeedsWindow : Form
    {
        public NeedsWindow(List<KeyValuePair<Special, int>> l)
        {
            Text = "ملفات ممكن تحتاج برنامج حتى تنفتح"; RightToLeft = RightToLeft.Yes; RightToLeftLayout = true; AutoScaleMode = AutoScaleMode.None; StartPosition = FormStartPosition.CenterParent; Size = new Size(Ui.S(760), Ui.S(520)); MinimizeBox = MaximizeBox = ShowInTaskbar = false; Font = Ui.F(11); BackColor = Color.White;
            var p = new Page(); Controls.Add(p);
            p.Put(Ui.Text("الملفات تنتقل كاملة بكل الأحوال. هذا بس تنبيه شنو تحتاج حتى تفتحها.", 11, false, Ui.Soft, 12));
            foreach (var x in l) { p.Put(Ui.Text(x.Key.App + "  (" + Fmt.Files(x.Value) + ")", 11.5f, true, null, 0)); p.Put(Ui.Text(x.Key.Note, 11, false, Ui.Soft, 10)); }
            p.Rest();
        }
    }

    /// <summary>Progress, pause, lost line, checking: one screen whose texts change.</summary>
    sealed class WorkPage : Page
    {
        const long PerFile = 64 << 10;   // small files cost time beyond their size
        readonly Engine e; readonly Label head, note, percent, size, files, time, speed, now, failed; readonly Bar bar; readonly Button pause, skip;
        readonly Queue<KeyValuePair<DateTime, double>> past = new Queue<KeyValuePair<DateTime, double>>(); Phase was = (Phase)(-1);

        public WorkPage(Engine engine)
        {
            e = engine;
            head = Put(Ui.Text(" ", 18, true)); note = Put(Ui.Notice(" ", false)); note.Visible = false;
            percent = Put(Ui.Text(" ", 13, true, Ui.Main, 2)); bar = Put(new Bar());
            var g = Put(new TableLayoutPanel { AutoSize = true, Dock = DockStyle.Fill, ColumnCount = 4, RowCount = 2, Margin = new Padding(0, Ui.S(4), 0, Ui.S(10)) });
            Label[] v = new Label[4]; string[] names = { "الحجم", "الملفات", "الوقت الباقي", "السرعة" };
            for (int i = 0; i < 4; i++) { g.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 25)); g.Controls.Add(Ui.Text(names[i], 10.5f, false, Ui.Soft, 0), i, 0); g.Controls.Add(v[i] = Ui.Text(" ", 12, true, null, 0), i, 1); }
            size = v[0]; files = v[1]; time = v[2]; speed = v[3];
            Put(Ui.Text("الملف الحالي:", 10.5f, false, Ui.Soft, 0)); now = Put(Ui.PathText(""));
            failed = Put(Ui.Text(" ", 11, false, Ui.Warn)); Rest();
            pause = Ui.Btn("إيقاف مؤقت", (s, a) => { if (e.Phase == Phase.Paused) e.Resume(); else e.Pause(); }, true);
            skip = Ui.Btn("خلي هاي الخطوة", (s, a) => { if (e.Phase == Phase.Antivirus) e.SkipVirus(); else e.SkipLastLook(); });
            Put(Ui.Row(pause, skip));
            Put(Ui.Text("تگدر تسد البرنامج أو تطفي الحاسبة بأي وقت. من تفتحه مرة ثانية يكمل من نفس المكان.", 10.5f, false, Ui.Soft, 0));
        }

        static void Set(Label l, string t) { if (l.Text != t) l.Text = t; }

        public override void Tick()
        {
            var p = e.Phase;
            long tb = Interlocked.Read(ref e.TotalBytes), db = Interlocked.Read(ref e.DoneBytes) + Interlocked.Read(ref e.KeptBytes) + Math.Max(0, Interlocked.Read(ref e.FlyBytes)), tf = e.TotalFiles, df = e.DoneFiles;
            bool copying = p == Phase.Copying || p == Phase.Waiting || p == Phase.Paused, whole = df >= tf;
            if (p != was) { was = p; past.Clear(); }
            Set(head, p == Phase.Paused ? "موگف مؤقتاً" : p == Phase.Waiting ? (whole ? "نرجع نتصل بالحاسبة القديمة…" : "ننتظر الحاسبة القديمة…") : p == Phase.Checking ? "نفحص النتيجة" : p == Phase.Antivirus ? "Windows Defender ديفحص الملفات المنقولة" : p == Phase.Rechecking ? "نقرا كل ملف من جديد ونقارنه بالأصل" : "دننقل ملفاتك من «" + e.PeerName + "»");
            string n = p == Phase.Paused ? e.Problem : p == Phase.Waiting && past.Count > 25 ? "الحاسبة القديمة مو ظاهرة بالشبكة. تأكد إنها شغالة والبرنامج مفتوح بيها. دنحاول وحدنا كل چم ثانية، ومن ترجع يكمل." : p == Phase.Antivirus ? "ملفاتك كلها وصلت. هذا الفحص ممكن ياخذ وقت طويل، وتگدر تستعمل الحاسبة عادي بهالوقت." : null;
            note.Visible = n != null; if (n != null) Set(note, n);

            double all = tb + (double)PerFile * tf, done = Math.Min(all, db + (double)PerFile * df), part = all <= 0 ? 1 : done / all;
            if (p == Phase.Rechecking) part = tb <= 0 ? 1 : (double)Interlocked.Read(ref e.RecheckBytes) / tb;
            if (part > 0.999 && !whole) part = 0.999;
            bar.Visible = percent.Visible = p != Phase.Antivirus; bar.Value = part;
            string pc = (Math.Floor(part * 1000) / 10).ToString("0.0", System.Globalization.CultureInfo.InvariantCulture), rest = (100 - Math.Floor(part * 1000) / 10).ToString("0.0", System.Globalization.CultureInfo.InvariantCulture);
            Set(percent, "خلص \u202A" + pc + "%\u202C، وباقي \u202A" + rest + "%\u202C");
            Set(size, Fmt.Size(db) + " من " + Fmt.Size(tb)); Set(files, Fmt.N(df) + " من " + Fmt.N(tf));

            var t = DateTime.Now; past.Enqueue(new KeyValuePair<DateTime, double>(t, p == Phase.Rechecking ? e.RecheckBytes : done));
            while (past.Count > 2 && (t - past.Peek().Key).TotalSeconds > 60) past.Dequeue();
            double sec = (t - past.Peek().Key).TotalSeconds, rate = sec < 1 ? 0 : ((p == Phase.Rechecking ? e.RecheckBytes : done) - past.Peek().Value) / sec;
            bool known = (p == Phase.Copying || p == Phase.Rechecking) && sec > 5 && rate > 0;
            Set(time, known ? Fmt.Time((p == Phase.Rechecking ? tb - e.RecheckBytes : all - done) / rate) : p == Phase.Copying ? "نحسب…" : "–"); Set(speed, known ? Fmt.Size((long)rate) + " بالثانية" : "–");
            Ui.SetPath(now, copying && p != Phase.Copying ? "" : e.Current);
            int bad = e.Failed + e.Quarantined; Set(failed, bad == 0 ? " " : "ما انتقل لحد هسه: " + Fmt.Files(bad) + ". الأسباب تطلع بالتقرير.");
            pause.Visible = copying || p == Phase.Checking; Rename(pause, p == Phase.Paused ? "كمّل" : "إيقاف مؤقت");
            skip.Visible = p == Phase.Antivirus || (p == Phase.Waiting && whole && past.Count > 25); Rename(skip, p == Phase.Antivirus ? "وگف الفحص" : "ما أحتاج القديمة بعد، خلص");
        }

        static void Rename(Button b, string t) { if (b.Text != t) b.Text = t; }
    }

    sealed class TrialPage : Page
    {
        public TrialPage(Engine e)
        {
            string at = e.Job.Dest + "\\" + e.Trial.Rel;
            bool ok = e.Failed + e.Quarantined == 0;
            Put(Ui.Text(ok ? "التجربة نجحت" : "التجربة خلصت، بس أكو ملفات ما انتقلت", 18, true, ok ? Ui.Good : Ui.Warn));
            Put(Ui.Text("نقلنا هذا الفولدر: " + Fmt.Files(e.Trial.Files) + "، " + Fmt.Size(e.Trial.Bytes), 12.5f)); Put(Ui.PathText(e.Trial.Path));
            Put(Ui.Text("افتحه وشوف الصور والأسماء والتواريخ. إذا كلشي تمام، انقل الباقي. اللي انتقل هسه ما ينعاد.", 12.5f));
            Put(Ui.Row(Ui.Btn("تمام، انقل الباقي", (s, a) => { Enabled = false; e.Begin(e.Job.Dest, e.Job.Programs); }, true), Ui.Btn("افتح الفولدر", (s, a) => Ui.Open(at)), Ui.Btn("ارجع للاختيار", (s, a) => { Enabled = false; e.ChooseAgain(); })));
            Rest();
        }
    }

    sealed class DonePage : Page
    {
        public DonePage(Engine e, Action apps)
        {
            int bad = e.Failed + e.Quarantined;
            Put(Ui.Text(bad == 0 ? "خلص النقل" : "خلص النقل، بس " + Fmt.Files(bad) + " ما انتقل", 20, true, bad == 0 ? Ui.Good : Ui.Warn));
            Put(Ui.Notice(bad == 0 ? "كل الملفات اللي اخترتها وصلت، وكل ملف انفحص وطلع مطابق للأصل." : "الباقي كله وصل وانفحص. افتح التقرير وشوف أي ملفات ما انتقلت وليش.", bad == 0));
            Put(Ui.Text("بالقديمة: " + Fmt.Files(e.TotalFiles) + "، " + Fmt.Size(e.TotalBytes) + "\nبالجديدة: " + Fmt.Files(e.HereFiles) + "، " + Fmt.Size(e.HereBytes), 12));
            if (e.Virus != null || e.Threats.Count > 0) Put(Ui.Text(Report.VirusWords(e.Virus, e.Threats.Count), 11, false, e.Threats.Count > 0 ? Ui.Warn : Ui.Soft));
            if (e.Edited > 0) Put(Ui.Text(Fmt.Files(e.Edited) + " تغيرت هنا بعد ما انتقلت. التفاصيل بالتقرير.", 11, false, Ui.Soft));
            var r = Ui.Row(Ui.Btn("افتح ملفاتي", (s, a) => Ui.Open(e.Job.Dest), true), Ui.Btn("التقرير", (s, a) => Ui.Open(e.ReportFile ?? e.Job.Dest + "\\" + Report.Folder)));
            if (bad > 0) r.Controls.Add(Ui.Btn("جرب الباقي مرة ثانية", (s, a) => { Enabled = false; e.Retry(); }));
            Put(r);
            var more = Ui.Row(Ui.Btn("برامج القديمة", (s, a) => apps()));
            string marks = e.Job.Dest + "\\" + Bookmarks.Folder; int fonts = FontCount(e);
            if (Directory.Exists(marks)) more.Controls.Add(Ui.Btn("مفضلة المتصفح", (s, a) => { Ui.Say("راح ينفتح فولدر المفضلة.\n\nبكروم أو إيدج: افتح المتصفح، اضغط Ctrl+Shift+O، ومن النقاط الثلاث اختار «استيراد» (Import)، واختار الملف.\nبفايرفوكس: Ctrl+Shift+O، ثم «استيراد ونسخ احتياطي» ثم «استعادة»."); Ui.Open(marks); }));
            if (fonts > 0) more.Controls.Add(Ui.Btn("نصّب الخطوط (" + Fmt.N(fonts) + ")", (s, a) => { ((Button)s).Enabled = false; Ui.Say(FontSetup.Install(e.M, e.Job.Dest).Words()); }));
            Put(more);
            Put(Ui.Text("هسه شتسوي:", 12.5f, true, null, 2));
            Put(Ui.Text("١. افتح ملفاتك وشوف كم صورة وفيديو وملف PDF من أماكن مختلفة.\n٢. سد البرنامج بالحاسبة القديمة. وإذا حولت لواير بين الحاسبتين، شيله.\n٣. لا تمسح القديمة هسه. خليها شهر على الأقل، لحد ما تتأكد ما ناقصك شي.", 11.5f)); Rest();
            Put(Ui.Row(Ui.Btn("انقل الجديد بس", (s, a) => { if (Ui.Ask("راح أفحص القديمة من جديد، وأنقل بس الملفات الجديدة أو اللي تغيرت من بعد آخر نقل.\n\nأبدي؟")) { Enabled = false; e.Update(); } }), Ui.Btn("فحص دقيق مرة ثانية", (s, a) => { Enabled = false; e.Recheck(); }), Ui.Btn("فحص فايروسات", (s, a) => { Enabled = false; e.VirusScan(); }), Ui.Btn("غيّر الاختيار", (s, a) => { Enabled = false; e.ChooseAgain(); })));
        }

        static int FontCount(Engine e) { int n = 0; foreach (var f in e.M.Files) if ((f.Flags & Scanner.FFont) != 0 && f.State == St.Done) n++; return n; }
    }

    /// <summary>Programs of the old PC: the known ones can be installed here with one press.</summary>
    sealed class AppsPage : Page
    {
        readonly ListView list; readonly Button go; readonly Label note; volatile bool stop, busy; volatile string now;

        public AppsPage(Engine e, Action back)
        {
            Put(Ui.Text("برامج الحاسبة القديمة", 18, true, null, 2));
            Put(Ui.Text("البرامج ما تنتقل بالنسخ، لازم تتنصب من جديد. اللي بالقسم الأول ننصبه وحدنا من موقعه الرسمي (يحتاج إنترنت). خلي صح على اللي تريده.", 11.5f, false, Ui.Soft, 8));
            list = Put(new ListView { View = View.Details, CheckBoxes = true, FullRowSelect = true, Dock = DockStyle.Fill, Font = Ui.F(11), RightToLeft = RightToLeft.Yes, RightToLeftLayout = true, HeaderStyle = ColumnHeaderStyle.Nonclickable }, true);
            list.Columns.Add("البرنامج", Ui.S(430)); list.Columns.Add("النسخة القديمة", Ui.S(150)); list.Columns.Add("الحالة", Ui.S(210));
            var a = new ListViewGroup("يتنصب وحده"); var b = new ListViewGroup("تنصبه بنفسك من موقعه أو من ملفه"); list.Groups.Add(a); list.Groups.Add(b);
            foreach (var x in e.Apps) list.Items.Add(new ListViewItem(new[] { "\u202A" + x.Name + "\u202C", "\u202A" + x.Version + "\u202C", x.Winget != null ? "" : "تنصبه إنت" }) { Group = x.Winget != null ? a : b, Tag = x.Winget, ForeColor = x.Winget != null ? Ui.Ink : Ui.Soft });
            list.ItemCheck += (s, v) => { if (list.Items[v.Index].Tag == null || busy) v.NewValue = busy ? v.CurrentValue : CheckState.Unchecked; };
            note = Put(Ui.Text(" ", 11, false, Ui.Soft));
            go = Ui.Btn("نصّب اللي عليها صح", (s, v) => Install(), true);
            Put(Ui.Row(go, Ui.Btn("رجوع", (s, v) => { stop = true; back(); })));
        }

        public override void Tick() { string s = now; if (s != null && note.Text != s) note.Text = s; if (go.Enabled == busy) go.Enabled = !busy; }

        void Install()
        {
            var todo = new List<ListViewItem>(); foreach (ListViewItem i in list.CheckedItems) todo.Add(i);
            if (todo.Count == 0) { Ui.Say("خلي صح على برنامج واحد على الأقل."); return; }
            busy = true; now = "نجهز…";
            new Thread(() =>
            {
                if (!Winget.Here()) now = "أداة winget مو موجودة. افتح Microsoft Store، حدّث «App Installer»، وجرب مرة ثانية.";
                else
                {
                    int ok = 0;
                    foreach (var i in todo)
                    {
                        if (stop) break;
                        string id = null; list.Invoke((Action)(() => { id = (string)i.Tag; i.SubItems[2].Text = "ديتنصب…"; now = "ديتنصب: " + i.Text; }));
                        int r = Winget.Install(id, () => stop); bool there = Winget.IsThere(r); if (there) ok++;
                        if (!stop) list.Invoke((Action)(() => i.SubItems[2].Text = there ? "تنصب" : "ما تنصب (" + r.ToString("X") + ")"));
                    }
                    now = "تنصب " + Fmt.N(ok) + " من " + Fmt.N(todo.Count) + ".";
                }
                busy = false;
            }) { IsBackground = true }.Start();
        }

        protected override void Dispose(bool d) { stop = true; base.Dispose(d); }
    }
}
