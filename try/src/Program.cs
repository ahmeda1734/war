using System;
using System.IO;
using System.Windows.Forms;

/// <summary>Starting point: one Arabic screen that copies a chosen file. Replace the screen, keep the frame.</summary>
sealed class MainWindow : Form
{
    readonly Page page = new Page();
    readonly Timer timer = new Timer { Interval = 200 };
    readonly Label from, note;
    string source;

    MainWindow(string file)
    {
        ArabicUi.Setup(this, "برنامجي", 860, 520);
        page.Put(ArabicUi.Text("انسخ ملف", 18, true));
        page.Put(ArabicUi.Text("اختار الملف، وبعدها اضغط «انسخ». النسخة تروح لفولدر المستندات."));
        from = page.Put(ArabicUi.PathText(" "));
        note = page.Put(ArabicUi.Text(" ", 12, true));
        page.Rest();
        page.Put(ArabicUi.Row(ArabicUi.Btn("انسخ", (s, e) => CopyIt()), ArabicUi.Btn("اختار ملف", (s, e) => Choose()), ArabicUi.Btn("سد البرنامج", (s, e) => Close())));
        Controls.Add(page);
        timer.Tick += (s, e) => page.Unstick();
        Shown += (s, e) => { page.Unstick(); timer.Start(); };
        if (file != null) Take(file);
    }

    void Take(string file) { source = file; from.Text = ArabicUi.Shown(file); note.Text = " "; }

    void Choose() { using (var d = new OpenFileDialog()) if (d.ShowDialog(this) == DialogResult.OK) Take(d.FileName); }

    void CopyIt()
    {
        if (source == null) { ArabicUi.Say("اختار ملف أول.", Text); return; }
        string folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "برنامجي");
        Directory.CreateDirectory(folder);
        string placed;
        int e = SafeCopy.Copy(source, Path.Combine(folder, source.Substring(source.LastIndexOf('\\') + 1)), Path.Combine(folder, "copy.part"), out placed);
        note.Text = e == 0 ? "انتسخ، وانفحص، وطلع مطابق." : e == SafeCopy.Changed ? "الملف ديتغير هسه. سد البرنامج اللي يستعمله وجرب مرة ثانية." : "ما انتسخ. رقم الخطأ: " + e;
    }

    [STAThread]
    static int Main(string[] args)
    {
        // The same work without a window, for tests: MyProgram.exe --copy FROM TO TMP. The exit code tells how it went.
        string placed;
        if (args.Length == 4 && args[0] == "--copy") return SafeCopy.Copy(args[1], args[2], args[3], out placed);
        ArabicUi.Begin();
        Application.Run(new MainWindow(args.Length > 0 ? args[0] : null));
        return 0;
    }
}
