using System;
using System.Drawing;
using System.Windows.Forms;

/// <summary>Arabic WinForms screens: sharp on every display, right to left, paths that stay in order.</summary>
static class ArabicUi
{
    static float scale = 1;

    /// <summary>Call once at the start. The manifest must say dpiAware, else Windows blurs the window.</summary>
    public static void Begin()
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        using (var g = Graphics.FromHwnd(IntPtr.Zero)) scale = g.DpiX / 96f;
    }

    /// <summary>Every width, height, margin and padding goes through this. Font sizes do not: points already grow.</summary>
    public static int S(int n) { return (int)Math.Round(n * scale); }

    public static Font F(float size, bool bold = false) { return new Font("Segoe UI", size, bold ? FontStyle.Bold : FontStyle.Regular); }

    public static void Setup(Form f, string title, int width, int height)
    {
        f.Text = title; f.Font = F(11); f.BackColor = Color.White;
        f.RightToLeft = RightToLeft.Yes; f.RightToLeftLayout = true;
        f.AutoScaleMode = AutoScaleMode.None; f.StartPosition = FormStartPosition.CenterScreen;
        var area = Screen.PrimaryScreen.WorkingArea;
        f.Size = new Size(Math.Min(S(width), area.Width), Math.Min(S(height), area.Height));
    }

    public static Label Text(string s, float size = 11, bool bold = false, int gap = 6)
    {
        // With RightToLeft on, "TopLeft" is the right side.
        return new Label { Text = s, Font = F(size, bold), AutoSize = true, Dock = DockStyle.Fill, TextAlign = ContentAlignment.TopLeft, Margin = new Padding(0, 0, 0, S(gap)), UseMnemonic = false };
    }

    /// <summary>One line for a path or an English name.</summary>
    public static Label PathText(string path, float size = 10)
    {
        return new Label { Text = Shown(path), Font = F(size), AutoSize = false, Height = S(24), Dock = DockStyle.Fill, RightToLeft = RightToLeft.No, TextAlign = ContentAlignment.MiddleRight, UseMnemonic = false };
    }

    public static Button Btn(string s, EventHandler click)
    {
        var b = new Button { Text = s, Font = F(11), AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, UseMnemonic = false, Padding = new Padding(S(12), S(4), S(12), S(4)), Margin = new Padding(S(8), S(4), 0, S(4)) };
        b.Click += click;
        return b;
    }

    /// <summary>Buttons beside each other, the first one on the right.</summary>
    public static FlowLayoutPanel Row(params Control[] c)
    {
        var p = new FlowLayoutPanel { AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, Dock = DockStyle.Fill, FlowDirection = FlowDirection.LeftToRight, WrapContents = true, Margin = new Padding(0, S(6), 0, S(6)) };
        p.Controls.AddRange(c);
        return p;
    }

    public static void Say(string s, string title)
    {
        MessageBox.Show(s, title, MessageBoxButtons.OK, MessageBoxIcon.Information, MessageBoxDefaultButton.Button1, MessageBoxOptions.RightAlign | MessageBoxOptions.RtlReading);
    }

    /// <summary>A path for the screen only, never for opening. Without the hidden marks two Arabic folders next to each other swap places.</summary>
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

/// <summary>One screen: things stacked from top to bottom, with a scroll bar only when it is really needed.</summary>
class Page : TableLayoutPanel
{
    Control stretchy; Size seen; int tries;

    public Page()
    {
        Dock = DockStyle.Fill; ColumnCount = 1; AutoScroll = true; DoubleBuffered = true; BackColor = Color.White;
        Padding = new Padding(ArabicUi.S(28), ArabicUi.S(20), ArabicUi.S(28), ArabicUi.S(16));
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

    /// <summary>Empty space that pushes what follows to the bottom. Dock is needed: without it the panel keeps reporting height 1.</summary>
    public void Rest() { Put(new Panel { Height = 1, Dock = DockStyle.Fill, Margin = Padding.Empty }, true); }

    /// <summary>
    /// A stretching row keeps Windows Forms' scroll bar alive after it is no longer needed, and the last buttons stay below the edge.
    /// Call it after showing the page and from the window's timer.
    /// </summary>
    public void Unstick()
    {
        if (Size != seen) { seen = Size; tries = 0; }
        if (stretchy == null || !VerticalScroll.Visible || stretchy.Height <= Math.Max(1, stretchy.MinimumSize.Height) || ++tries > 3) return;
        AutoScroll = false; PerformLayout(); AutoScroll = true; PerformLayout();
    }
}
