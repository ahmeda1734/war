using System;
using System.Collections.Generic;
using System.Net;
using System.Text;

namespace Naql
{
    /// <summary>Plain Iraqi wording for everything that can go wrong.</summary>
    static class Words
    {
        const int OnNew = 100000;

        /// <summary>Why this file is not on the new PC.</summary>
        public static string Error(int code)
        {
            switch (code)
            {
                case Code.Changed: return "الملف چان يتغير وقت النسخ (برنامج بالحاسبة القديمة يكتب بيه). سد البرامج المفتوحة وجرب مرة ثانية.";
                case Code.Damaged: return "وصل متغير بالطريق ثلاث مرات، فما قبلته.";
                case Code.BadDisk: return "انكتب على القرص الجديد ومن انقرا طلع مختلف، فما قبلته. ممكن القرص الجديد بيه مشكلة.";
                case Code.Breaks: return "كل ما يوصل لهذا الملف ينقطع الاتصال.";
                case Code.Vanished: return "انتسخ، بس بعدين اختفى من الحاسبة الجديدة. غالباً مضاد الفايروس شاله، أو انمسح.";
                case 2: case 3: return "انمسح أو تغير مكانه بالحاسبة القديمة قبل ما يوصله الدور.";
                case 5: case 1314: return "ويندوز القديم رفض فتحه (ممنوع الوصول أو الملف مشفّر).";
                case 32: case 33: return "مفتوح ببرنامج ثاني بالحاسبة القديمة. سد البرنامج وجرب مرة ثانية.";
                case 23: case 1117: case 121: case 483: return "القرص القديم بيه مكان تالف بهذا الملف، وما انقرا حتى بعد عدة محاولات.";
                case 1392: case 1393: return "الملف تالف بالقرص القديم.";
                case 21: case 1167: case 433: return "القرص القديم انفصل أو ما جاوب.";
                case 225: case 226: return "مضاد الفايروس عزله لأن شافه خطر.";
                case 362: case 389: case 395: case 404: return "موجود بـ OneDrive بس، ومو محفوظ على القرص.";
                case 6000: case 6001: case 6002: case 6003: case 6004: return "ملف مشفّر بويندوز القديم، وينفتح هناك بس.";
                case OnNew + 5: return "ويندوز 11 رفض كتابته (ممنوع الوصول).";
                case OnNew + 123: case OnNew + 161: return "ويندوز 11 رفض اسم الملف.";
                case OnNew + 206: return "ويندوز 11 رفضه لأن اسمه ومساره طويلين كلش.";
                case OnNew + 183: return "أكو أكثر من ألف ملف بنفس الاسم بالمكان الجديد.";
                case OnNew + 1920: return "ويندوز 11 رفض الوصول لمكان الملف.";
            }
            if (code >= OnNew) return "ويندوز 11 رفض كتابته. رقم الخطأ: " + (code - OnNew);
            return "ويندوز القديم ما گدر يقراه. رقم الخطأ: " + code;
        }

        /// <summary>Why copying stopped and waits for the owner.</summary>
        public static string Dest(int e)
        {
            if (e == 112 || e == 39) return "المساحة الفارغة بالحاسبة الجديدة ما تكفي. فرّغ مكان أو اختار فولدرات أقل، واضغط «كمّل».";
            if (e == 5) return "ويندوز رفض الكتابة بهذا المكان. إذا «الوصول المتحكم به للمجلدات» شغال بأمان ويندوز، اسمح للبرنامج أو غيّر المكان، واضغط «كمّل».";
            if (e == 3 || e == 21 || e == 1167) return "المكان اللي ننسخ عليه ما موجود أو القرص انفصل. رجعه واضغط «كمّل».";
            return "الكتابة على القرص الجديد دتفشل (رقم الخطأ " + e + "). تأكد من القرص واضغط «كمّل».";
        }

        public static string Skipped(NoteRec n)
        {
            switch (n.Why)
            {
                case Why.WindowsFiles: return "ملفات ويندوز القديم نفسه. ويندوز 11 عنده ملفاته، وهاي ما تشتغل عليه.";
                case Why.ProgramFiles: return "ملفات برامج. البرنامج ما يشتغل بالنسخ، لازم يتنصب من جديد. الملفات الشخصية اللي جوّاه انتسخت.";
                case Why.AppSettings: return "إعدادات وملفات برامج. الملفات الشخصية اللي جوّاها (مثل المفضلة والإيميلات) انتسخت.";
                case Why.Cache: return "ملفات مؤقتة للبرامج.";
                case Why.SystemUser: return "حساب داخلي يخص ويندوز، مو حساب شخص.";
                case Why.Link: return "اختصار داخلي (Link) يأشر على مكان ثاني، والمكان الأصلي ينسخ وحده.";
                case Why.CannotOpen: return "الفولدر ما انفتح: " + Error(n.Err);
                case Why.SystemFile: return "فولدر داخلي يخص ويندوز، مثل سلة المهملات.";
            }
            return "";
        }

        public static string State(FileRec f)
        {
            switch (f.State)
            {
                case St.Failed: return Error(f.Code);
                case St.Quarantined: return Error(225);
                case St.NotPicked: return "ما عليها صح بقائمة الاختيار.";
                case St.ProgramOff: return "ملف تشغيل (مثل exe)، وإنت ما اخترت نقل ملفات التشغيل.";
                case St.CloudOnly: return "موجود بـ OneDrive بس، ومو محفوظ على القرص. راح يطلع وحده من تسجل دخول OneDrive بالجديدة.";
                case St.HaveFont: return "الخط موجود أصلاً بويندوز 11.";
                case St.Pending: return "بعده ما وصله الدور.";
            }
            return "";
        }
    }

    /// <summary>The Arabic report: one page to read, and one table with every single file that did not come.</summary>
    static class Report
    {
        public const string Folder = "_تقرير النقل";
        const int Rows = 300;

        static string H(string s) { return WebUtility.HtmlEncode(s ?? ""); }
        /// <summary>Each folder name keeps its own direction, so that two Arabic names do not swap places.</summary>
        static string Path(string s) { return "<td class=p dir=ltr><bdi>" + H(s).Replace("\\", "</bdi>\\<bdi>") + "</bdi></td>"; }

        public static string Write(Engine e)
        {
            var m = e.M; string dir = e.Job.Dest + "\\" + Folder;
            var left = new Dictionary<St, List<FileRec>>();
            foreach (St s in Enum.GetValues(typeof(St))) left[s] = new List<FileRec>();
            var edited = new List<FileRec>(); var renamed = new List<FileRec>();
            foreach (var f in m.Files)
            {
                left[f.State].Add(f);
                if (f.State != St.Done) continue;
                if (f.Code == 1) edited.Add(f);
                if (f.Alt != null) renamed.Add(f);
            }
            long doneBytes = 0; foreach (var f in left[St.Done]) doneBytes += f.Size;
            int bad = left[St.Failed].Count + left[St.Quarantined].Count + left[St.Pending].Count;

            var h = new StringBuilder();
            h.Append("<!DOCTYPE html><html lang=ar dir=rtl><meta charset=utf-8><title>تقرير النقل</title><style>")
             .Append("body{font:16px/1.7 'Segoe UI',Tahoma,sans-serif;max-width:1000px;margin:24px auto;padding:0 16px;color:#1b2430;background:#f6f7f9}")
             .Append("h1{font-size:26px}h2{font-size:19px;margin:28px 0 6px}table{border-collapse:collapse;width:100%;background:#fff}td,th{border:1px solid #d9dee5;padding:6px 10px;text-align:right;vertical-align:top}")
             .Append("th{background:#eef1f5}.p{text-align:left;font-family:Consolas,'Segoe UI',monospace;font-size:14px;word-break:break-all}.ok,.no{padding:12px 16px;font-size:18px;font-weight:600}")
             .Append(".ok{background:#dff3e4;color:#14532d}.no{background:#fdecc8;color:#6b3d00}.s{color:#5a6675}</style>");
            h.Append("<h1>تقرير النقل</h1><p class=s>").Append(DateTime.Now.ToString("yyyy-MM-dd HH:mm")).Append(" — من «").Append(H(e.PeerName)).Append("» إلى «")
             .Append(H(Environment.MachineName)).Append("»، بالمكان <bdi dir=ltr>").Append(H(Fmt.Shown(e.Job.Dest))).Append("</bdi></p>");
            h.Append(bad == 0 ? "<p class=ok>كل الملفات اللي اخترتها انتقلت، وكل ملف انفحص بالبصمة وطلع مطابق للأصل.</p>"
                : "<p class=no>انتقل " + Fmt.Files(left[St.Done].Count) + "، و" + Fmt.Files(bad) + " ما انتقل. القائمة والأسباب جوّه.</p>");

            h.Append("<h2>المقارنة</h2><table><tr><th></th><th>عدد الملفات</th><th>الحجم</th></tr>");
            Row(h, "المطلوب نقله من القديمة", e.TotalFiles, e.TotalBytes);
            Row(h, "الموجود هسه بالجديدة", e.HereFiles, e.HereBytes);
            if (e.Moved > 0) h.Append("<tr><td>انتقلت بمرة سابقة وهسه مو بمكانها (إنت نقلتها أو مسحتها)</td><td>").Append(Fmt.N(e.Moved)).Append("</td><td></td></tr>");
            Row(h, "ما انتقل", bad, Sum(left[St.Failed]) + Sum(left[St.Quarantined]) + Sum(left[St.Pending]));
            h.Append("</table>");

            Files(h, "ملفات ما انتقلت", left[St.Failed], null);
            Files(h, "ملفات عزلها مضاد الفايروس", left[St.Quarantined], null);
            Files(h, "ملفات بعدها ما وصلها الدور", left[St.Pending], null);
            Threats(h, e);
            Files(h, "ملفات تغيرت بالجديدة بعد النقل", edited, "حجمها أو تاريخها مختلف عن الأصل. إذا إنت عدلتها فهذا طبيعي.");
            Files(h, "ملفات صار اسمها مختلف", renamed, "چان أكو ملف ثاني بنفس الاسم بالمكان الجديد، فخليت الاثنين سوه وضفت «من القديمة» للاسم.");

            h.Append("<h2>أشياء ما چانت بالنقل</h2><table><tr><th>شنو</th><th>العدد</th><th>الحجم</th><th>ليش</th></tr>");
            foreach (St s in new[] { St.ProgramOff, St.NotPicked, St.CloudOnly, St.HaveFont })
                if (left[s].Count > 0)
                    h.Append("<tr><td>").Append(s == St.ProgramOff ? "ملفات تشغيل" : s == St.NotPicked ? "فولدرات ما اخترتها" : s == St.CloudOnly ? "ملفات OneDrive" : "خطوط")
                     .Append("</td><td>").Append(Fmt.N(left[s].Count)).Append("</td><td>").Append(Fmt.Size(Sum(left[s]))).Append("</td><td>").Append(H(Words.State(left[s][0]))).Append("</td></tr>");
            foreach (var n in m.Notes)
                if (n.Files > 0) h.Append("<tr>").Append(Path(n.Path)).Append("<td>").Append(Fmt.N(n.Files)).Append("</td><td>").Append(Fmt.Size(n.Bytes)).Append("</td><td>").Append(H(Words.Skipped(n))).Append("</td></tr>");
            h.Append("</table>");

            var closed = m.Notes.FindAll(n => n.Why == Why.CannotOpen);
            Notes(h, "فولدرات ما انفتحت", closed);
            Notes(h, "أماكن تخص ويندوز، انتركت", m.Notes.FindAll(n => n.Files == 0 && n.Why != Why.CannotOpen));
            if (m.SystemLinks > 0) h.Append("<p class=s>وأكو ").Append(Fmt.N(m.SystemLinks)).Append(" اختصار داخلي يسويهن ويندوز نفسه، ما بيهن ملفات.</p>");

            Needs(h, left[St.Done]);
            Programs(h, e.Apps);
            h.Append("<p class=s>القائمة الكاملة، ملف ملف، موجودة بنفس الفولدر باسم ينتهي بـ csv وتنفتح بالإكسل.</p></html>");

            if (Fs.MakeDir(dir) != 0) return null;
            string name = dir + "\\تقرير " + DateTime.Now.ToString("yyyy-MM-dd HH-mm");
            Save(name + ".csv", Table(m));
            return Save(name + ".html", h.ToString()) ? name + ".html" : null;
        }

        static long Sum(List<FileRec> l) { long n = 0; foreach (var f in l) n += f.Size; return n; }

        static bool Save(string path, string text)
        {
            byte[] mark = { 0xEF, 0xBB, 0xBF }, body = Encoding.UTF8.GetBytes(text), all = new byte[body.Length + 3];
            mark.CopyTo(all, 0); body.CopyTo(all, 3);
            int e = Fs.WriteState(path, all);
            if (e != 0) Log.Add("report: error " + e);
            return e == 0;
        }

        static void Row(StringBuilder h, string what, long n, long bytes)
        {
            h.Append("<tr><td>").Append(what).Append("</td><td>").Append(Fmt.N(n)).Append("</td><td>").Append(Fmt.Size(bytes)).Append("</td></tr>");
        }

        static void Files(StringBuilder h, string title, List<FileRec> l, string why)
        {
            if (l.Count == 0) return;
            h.Append("<h2>").Append(title).Append(" (").Append(Fmt.N(l.Count)).Append(")</h2>");
            if (why != null) h.Append("<p>").Append(why).Append("</p>");
            h.Append("<table><tr><th>الملف</th>").Append(why == null ? "<th>السبب</th>" : "<th>الاسم الحالي</th>").Append("</tr>");
            for (int i = 0; i < l.Count && i < Rows; i++)
                h.Append("<tr>").Append(Path(l[i].Source)).Append(why == null ? "<td>" + H(Words.State(l[i])) + "</td>" : Path(l[i].Alt ?? l[i].Name)).Append("</tr>");
            h.Append("</table>");
            if (l.Count > Rows) h.Append("<p>وبعد ").Append(Fmt.N(l.Count - Rows)).Append(" بملف csv.</p>");
        }

        static void Notes(StringBuilder h, string title, List<NoteRec> l)
        {
            if (l.Count == 0) return;
            h.Append("<h2>").Append(title).Append(" (").Append(Fmt.N(l.Count)).Append(")</h2><table><tr><th>المكان</th><th>السبب</th></tr>");
            for (int i = 0; i < l.Count && i < Rows; i++) h.Append("<tr>").Append(Path(l[i].Path)).Append("<td>").Append(H(Words.Skipped(l[i]))).Append("</td></tr>");
            h.Append("</table>");
            if (l.Count > Rows) h.Append("<p>وبعد ").Append(Fmt.N(l.Count - Rows)).Append(" بملف csv.</p>");
        }

        static void Threats(StringBuilder h, Engine e)
        {
            h.Append("<h2>فحص مضاد الفايروس</h2><p>").Append(H(VirusWords(e.Virus, e.Threats.Count))).Append("</p>");
            if (e.Threats.Count == 0) return;
            h.Append("<table><tr><th>الملف</th><th>اسم الفايروس</th><th>وضعه</th></tr>");
            foreach (var t in e.Threats) h.Append("<tr>").Append(Path(t.Path)).Append(Path(t.Name)).Append("<td>").Append(t.Gone ? "انعزل" : "بعده موجود، افتح «أمان ويندوز» وشوفه").Append("</td></tr>");
            h.Append("</table>");
        }

        public static string VirusWords(string v, int n)
        {
            if (n > 0) return "Windows Defender لگى " + Fmt.Files(n) + " بيها مشكلة.";
            if (v == null) return "الفحص الكامل بعده ما خلص.";
            if (v == "clean") return "Windows Defender فحص كل الملفات المنقولة وما لگى شي.";
            if (v == "off") return "Windows Defender مو شغال على هاي الحاسبة (ممكن عندك مضاد فايروس ثاني)، فما انفحصت الملفات. افحص الفولدر بالبرنامج اللي عندك.";
            if (v == "stopped") return "وگفت الفحص قبل ما يخلص.";
            return "Windows Defender ما گدر يكمل الفحص (" + v + "). تگدر تفحص الفولدر بنفسك: كلك يمين عليه ثم Scan with Microsoft Defender.";
        }

        static void Needs(StringBuilder h, List<FileRec> done)
        {
            var l = CountNeeds(done);
            if (l.Count == 0) return;
            h.Append("<h2>ملفات ممكن تحتاج برنامج حتى تنفتح</h2><table><tr><th>النوع</th><th>العدد</th><th>شتحتاج</th></tr>");
            foreach (var x in l) h.Append("<tr><td>").Append(H(x.Key.App)).Append("</td><td>").Append(Fmt.N(x.Value)).Append("</td><td>").Append(H(x.Key.Note)).Append("</td></tr>");
            h.Append("</table>");
        }

        /// <summary>Which kinds that may need a program are there, and how many of each.</summary>
        public static List<KeyValuePair<Special, int>> CountNeeds(IEnumerable<FileRec> files)
        {
            var by = new Dictionary<string, Special>(); var n = new Dictionary<Special, int>();
            foreach (var s in Kinds.Needs) { n[s] = 0; foreach (string x in s.Ext) by[x] = s; }
            foreach (var f in files) { Special s; if (by.TryGetValue(Kinds.Ext(f.Name), out s)) n[s]++; }
            var l = new List<KeyValuePair<Special, int>>();
            foreach (var x in n) if (x.Value > 0) l.Add(x);
            return l;
        }

        static void Programs(StringBuilder h, List<App> apps)
        {
            if (apps.Count == 0) return;
            h.Append("<h2>البرامج اللي چانت بالقديمة (").Append(Fmt.N(apps.Count)).Append(")</h2><table><tr><th>البرنامج</th><th>النسخة</th><th>شلون يتنصب</th></tr>");
            foreach (var a in apps)
                h.Append("<tr><td dir=auto>").Append(H(a.Name)).Append("</td><td dir=ltr>").Append(H(a.Version)).Append("</td><td>").Append(a.Winget != null ? "من صفحة «البرامج» بهذا البرنامج" : "تنصبه بنفسك من موقعه").Append("</td></tr>");
            h.Append("</table>");
        }

        static string Cell(string s) { return "\"" + (s ?? "").Replace("\"", "\"\"") + "\""; }

        static string Table(Manifest m)
        {
            var s = new StringBuilder("المكان بالقديمة,الحجم,ليش ما انتقل\r\n");
            foreach (var f in m.Files) if (f.State != St.Done) s.Append(Cell(f.Source)).Append(',').Append(f.Size).Append(',').Append(Cell(Words.State(f))).Append("\r\n");
            foreach (var n in m.Notes) s.Append(Cell(n.Files > 0 ? n.Path + " (" + n.Files + ")" : n.Path)).Append(',').Append(n.Bytes).Append(',').Append(Cell(Words.Skipped(n))).Append("\r\n");
            foreach (var f in m.Files) if (f.State == St.Done && f.Alt != null) s.Append(Cell(f.Source)).Append(',').Append(f.Size).Append(',').Append(Cell("انتقل باسم: " + f.Alt)).Append("\r\n");
            return s.ToString();
        }
    }
}
