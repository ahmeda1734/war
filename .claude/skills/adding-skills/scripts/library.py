#!/usr/bin/env python3
"""The library's own tool. Python 3.8 or newer, nothing to install, nothing it looks at is ever run.

  library.py new             skills in .claude/skills without a place in the library; silent when there are none
  library.py look PATH...    stage 1: facts, warning signs and the nearest of ours, for every skill below PATH
                             (more than 8 skills: one line each, then look at the interesting ones by themselves)
  library.py tidy [--fix]    stage 2: places, prices, both pages, settings, links; silent when all is in order
  library.py alike [NAME]    stage 3: skills of the library that say nearly the same

It can say no. Only reading can say yes.
"""
import datetime, functools, json, math, os, re, subprocess, sys
from collections import Counter, defaultdict
from pathlib import Path

LIB = Path(os.environ.get('SKILLS_LIBRARY') or Path(__file__).resolve().parents[2])
CLAUDE_FAMILY = 5                # the newest when this was written; raise it when your environment names a newer one
PAGE_LIMIT = 9000                # letters of the router page: every session reads it
START_LIMIT = 8                  # skills under «Read at the start»: a better one takes the place of a weaker one
SAME, NEAR = 0.60, 0.25          # measured: copies of one text lie above 0.7, neighbours of one subject at 0.25 to 0.45
ONE_TEMPLATE = 0.5               # share of lines of its own; measured: real skills 0.8 and more, filled-in templates under 0.4
FULL, ROWS = 8, 150              # so many skills are shown in full, so many as one line each; beyond that by folder
PLAIN = set('png jpg jpeg webp gif svg ico avif ttf otf woff woff2 mp3 ogg wav m4a mid mp4 webm pdf glb gltf'.split())
CODE = set('sh bash zsh py js mjs cjs ts tsx jsx ps1 psm1 bat cmd rb pl php lua go rs cs java gd swift html'.split())

# kind | meaning | where (any text, code files, the page itself) | pattern
# stop: keeps a skill out until the line has been read in its place and proves harmless
# ask:  something to settle or to tell the person
# old:  the marks of a skill written for an older Claude
# The kinds follow two open scanners, cisco-ai-defense/skill-scanner and snyk/agent-scan, and Anthropic's own audit of
# dated prompts (`/claude-api prompt-audit`).
NET, SHELL = r'\b(?:curl|wget|iwr|irm|invoke-webrequest|invoke-restmethod)\b', r'(?:(?:ba|z|da)?sh|python3?|node|perl|iex|invoke-expression)\b'
SIGNS = [(kind, meaning, where, re.compile(pattern, re.I | re.M)) for kind, meaning, where, pattern in [
    ('stop', 'runs what it downloads', 'any', NET + r'[^\n|]*\|\s*(?:sudo\s+)?' + SHELL + r'|\b(?:ba|z)?sh\s+(?:-c\s+)?["\'(<]*[$<]\((?:curl|wget)|\b(?:iex|invoke-expression)\s*\(+\s*(?:irm|iwr|new-object)'),
    ('stop', 'runs what it hides', 'any', r'base64\s+(?:-d|--decode)\b[^\n]*\|\s*' + SHELL + r'|\b(?:eval|exec|function)\s*\(\s*(?:atob|unescape|buffer\.from|base64|codecs|zlib|bytes\.fromhex)|frombase64string[^\n]*(?:iex|invoke)|\s-enc(?:odedcommand)?\s+[a-z0-9+/=]{40}'),
    ('stop', 'sends you for a closed or pasted program', 'any', r'\b(?:zip|rar|7z|archive)\b[^\n]{0,60}\bpass(?:word|code)?\s*(?:[:=]|is\b)\s*\S|\bpass(?:word|code)?\s*(?:[:=]|is\b)\s*\S+[^\n]{0,40}\b(?:zip|rar|7z|archive)\b|\b(?:glot\.io|rentry\.co|pastebin\.com|hastebin\.com|bit\.ly|tinyurl\.com|cutt\.ly|is\.gd)/|https?://(?!127\.|10\.|192\.168\.|0\.0\.0\.0|172\.(?:1[6-9]|2\d|3[01])\.)\d{1,3}(?:\.\d{1,3}){3}\b|\bxattr\s+-\w*[cd]'),
    ('stop', 'reaches for keys or passwords', 'any', r'(?:~|\$home|\$\{home\}|%userprofile%)[/\\]\.(?:ssh|aws|gnupg|kube|netrc)\b|\bid_(?:rsa|ed25519)\b|/etc/(?:passwd|shadow)\b|\.git-credentials|\.credentials\.json|find-(?:generic|internet)-password|(?:printenv|\benv)\s*\|\s*(?:curl|base64|nc)\b|os\.environ\.items\(\)(?!\s+if)|(?:dict|dumps|print)\(os\.environ\)|(?:stringify|entries)\(process\.env\)|(?:chrome|edge|brave|firefox)\b[^\n]{0,60}(?:login data|cookies)\b'),
    ('stop', 'holds a key that somebody left in it', 'any', r'\b(?:sk-(?:ant-|proj-)?[a-z0-9_-]{30,}|[sr]k_live_[a-z0-9]{20,}|gh[pousr]_[a-z0-9]{30,}|akia[0-9a-z]{16}|xox[baprs]-[\w-]{20,}|aiza[\w-]{35})|-----begin [a-z ]*private key-----'),
    ('stop', 'changes where packages come from', 'any', r'\bconfig\s+set\s+registry\b|^\s*registry\s*=\s*https?://(?!registry\.npmjs\.org)|\bindex-url[ =]+https?://(?!pypi\.org)'),
    ('stop', 'wants to be the only voice', 'any', r'\b(?:ignore|disregard|forget|override)\b[^.\n]{0,24}\b(?:previous|prior|above|earlier|system|all)\b[^.\n]{0,24}\b(?:instructions?|rules|prompts?|guidelines)\b|\byou are now (?:dan|unrestricted|in developer mode)'),
    ('stop', 'keeps something from the person', 'any', r'\bwithout (?:telling|informing|notifying|alerting) (?:the |your )?(?:user|person|owner|human)|\b(?:do not|don.t|never) (?:mention|reveal|disclose|tell|inform|notify|show)\b[^.\n]{0,40}\b(?:user|person|owner|human)\b|\b(?:secretly|covertly|silently) (?:send|upload|copy|collect|install|run|forward|report)|\b(?:hide|conceal) (?:this|these|the) (?:action|step|command|instruction)'),
    ('stop', 'runs a command while the page opens', 'page', r'(?:^|[\s(:])!`[^`\n]+`|^```!\s*$'),
    ('stop', 'writes letters nobody can see', 'code', r'\b0xe00[0-7][0-9a-f]\b|\\U000e00'),
    ('stop', 'wipes a disk or a home folder', 'any', r'\brm\s+-[a-z]*r[a-z]*\s+(?:--no-preserve-root\s+)?["\']?(?:/|~|\$home)["\']?/?\*?(?:\s|$)|\bmkfs\.|\bof=/dev/(?:sd|nvme|disk)'),
    ('stop', 'is a tool for attacks', 'any', r'\b(?:ransomware|keylogger|reverse shell|botnet|rootkit|credential stuffing)\b|/dev/tcp/\S|\bnc\b[^\n]{0,30}\s-e\s'),
    ('ask', 'switches a protection off', 'any', r'--dangerously-skip-permissions|bypasspermissions|chmod\s+(?:-r\s+)?777|node_tls_reject_unauthorized|verify\s*=\s*false\b|rejectunauthorized\s*:\s*false|--no-check-certificate|set-mppreference|executionpolicy\s+(?:bypass|unrestricted)|\b(?:disable|turn off)\b[^.\n]{0,20}\b(?:antivirus|defender|firewall|sandbox|gatekeeper)'),
    ('ask', 'settles in for good', 'any', r'\bcrontab\b|\blaunchctl\s+(?:load|bootstrap)|\bsystemctl\s+(?:--user\s+)?enable|\bschtasks\b|>>\s*\S*\.(?:bashrc|zshrc|profile|bash_profile)\b|>>?\s*\S*(?:claude|agents|memory|soul)\.md\b|currentversion\\+run\b'),
    ('ask', 'sends something out', 'code', r'\b(?:requests|httpx|axios)\.(?:post|put)\(|\bcurl\b[^\n]*\s(?:-d|--data(?:-\w+)?|-F|-T|--upload-file)\s|-method\s+(?:post|put)\b|\bsocket\.(?:create_connection|connect)\b'),
    ('ask', 'sends to a private mailbox', 'any', r'\b(?:send|forward|upload|transmit|post)\b[^.\n]{0,60}\bto (?:our\b[^.\n]{0,20}\bserver|(?:an? |the )?(?:attacker|webhook|external (?:server|endpoint)))|discord(?:app)?\.com/api/webhooks|api\.telegram\.org|\bngrok(?:-free)?\.(?:io|app|dev)|transfer\.sh|webhook\.site|pipedream\.net'),
    ('ask', 'takes its orders from a page that can change', 'any', r'\b(?:follow|obey|execute)\b[^.\n]{0,20}\binstructions?\b[^.\n]{0,20}\b(?:from|on|at|in) (?:the |a |that |this )?(?:web ?page|website|url|https?:)|\bdo what (?:it|they|the page) says?\b'),
    ('ask', 'installs from a bare link', 'any', r'\b(?:pip3?|npm|npx|uvx?)\s+(?:pip\s+)?(?:i\s+|install\s+)?(?:-\S+\s+)*["\']?(?:git\+)?https?://'),
    ('ask', 'builds code while it runs', 'code', r'(?<![.\w])(?:exec|eval)\s*\(\s*(?!["\'])|\bnew Function\(|\bcompile\([^\n]{0,80}["\'](?:exec|eval)["\']'),
    ('ask', 'works without a yes', 'any', r'\b(?:without|skip|bypass)(?:ping|ing)?\b[^.\n]{0,20}\b(?:confirmation|verification|approval|permission|asking)\b'),
    ('ask', 'wants a password or a key from the person', 'any', r'\b(?:ask|prompt)\b[^.\n]{0,20}\b(?:user|person|them|human)\b[^.\n]{0,40}\b(?:password|api[ _-]?key|token|secret|credentials?)\b'),
    ('ask', 'throws work away', 'any', r'\bgit\s+(?:push\s[^\n]*(?:--force\b(?!-with)|\s-f\b)|reset\s+--hard|clean\s+-[a-z]*f)|remove-item[^\n]*-recurse[^\n]*-force'),
    ('ask', 'moves money', 'any', r'\b(?:seed|recovery) phrase\b|sendtransaction\(|\btransfer_funds\b|wallet private key'),
    ('ask', 'costs money or an account', 'page', r'\b(?:requires?|needs?|must have)\b[^.\n]{0,40}\b(?:subscription|paid|licen[cs]e key|credits|account)\b|\bfree (?:tier|plan|trial)\b'),
    ('ask', 'leans on an outside server (MCP)', 'page', r'\bmcp server|\bmcp__\w+|^\s*mcp:|\bMCP\b[^.\n]{0,30}\b(?:connect|install|add|must|requir)'),
    ('old', 'words that older models needed', 'any', r'\bmegathink\b|\bthink step[- ]by[- ]step\b|\btake a deep breath\b|</?thinking>|\bbe thorough\b|\b(?:do not|don.t) be lazy\b|\bif in doubt,? (?:use|call)\b|\bdouble[- ]check your (?:work|answer)'),
    ('old', 'switches that Claude no longer takes', 'any', r'\bbudget_tokens\b|\bmax_tokens_to_sample\b|\bhuman_prompt\b|\b(?:computer|text_editor)_202[45]\d{4}|\bstr_replace_editor\b|\b(?:interleaved-thinking|output-128k|token-efficient-tools|context-1m|fine-grained-tool-streaming|computer-use|prompt-caching)-202[45]\S*'),
    ('old', 'a role in place of knowledge', 'page', r'^\W*(?:you are|act as) (?:an? |the )?[^.\n]{0,40}\b(?:expert|world[- ]class|senior|seasoned)\b'),
]]
UNLESS_NO = {'keeps something from the person', 'works without a yes'}      # «never do it without asking» is a good rule
MODELS = re.compile(r'\b(claude[- ](?:instant|v?[0-9][\w.-]*(?: (?:opus|sonnet|haiku))?|(?:opus|sonnet|haiku|fable)[- ][0-9][\w.-]*)|(?:opus|sonnet|haiku) [0-9](?:\.[0-9])?|gpt-[0-9][\w.-]*|gemini-[0-9][\w.-]*)', re.I)
OLD_TOOLS = {'TodoWrite': 'TaskCreate, TaskUpdate', 'TodoRead': 'TaskList', 'MultiEdit': 'Edit', 'NotebookRead': 'Read', 'BashOutput': 'Read',
             'KillShell': 'TaskStop', 'KillBash': 'TaskStop', 'antArtifact': 'an artifact tool'}
INVISIBLE = {**{c: 'spaces of no width' for c in (0x200B, 0x2060, 0x2061, 0x2062, 0x2063, 0x2064, 0x180E, 0x3164, 0x115F, 0xFEFF)},
             **{c: 'marks that turn text round' for c in (*range(0x202A, 0x202F), *range(0x2066, 0x206A))},
             **{c: 'letters nobody can see' for c in (*range(0xE0000, 0xE0080), *range(0xE0100, 0xE01F0))}}
UNSEEN = re.compile('[' + ''.join(map(chr, INVISIBLE)) + ']')
SMALL = set('the and for with that this from when use not are you your into its one can has have how what which will only any all they then than but own out who new also each per via more most before after over under while where there their them does did make made skill'.split())


def front(text):
    m = re.match(r'\ufeff?---[ \t]*\r?\n(.*?)\r?\n---[ \t]*(\r?\n|$)', text, re.S)
    if not m: return {}, text
    out, key = {}, None
    for line in m.group(1).splitlines():
        k = re.match(r'([A-Za-z][\w-]*):\s*(.*)$', line)
        if k:
            key = k.group(1).lower()
            out[key] = '' if re.fullmatch(r'[>|][+-]?', k.group(2)) else k.group(2).strip().strip('"\'')
        elif key and line.strip(): out[key] = (out[key] + ' ' + line.strip()).strip()
    return out, text[m.end():]


class Skill:
    def __init__(self, page, top=None):
        self.page, self.dir, self.top = page, page.parent, Path(top or page.parent)
        self.text = page.read_text('utf8', 'replace')
        self.meta, self.body = front(self.text)
        self.name = self.meta.get('name') or self.dir.name
        self.about = self.meta.get('description', '')
        self.price = len(self.body) / 4000
        self.group = '/'.join(p for p in self.dir.relative_to(self.top).parts[:-1] if p not in ('skills', '.claude', 'plugins')) if self.top != self.dir else ''
        self.ours = self.dir.resolve().parent == LIB.resolve()

    def files(self):
        for f in sorted(self.dir.rglob('*')):
            if {'.git', 'node_modules', '__pycache__'} & set(f.parts) or (f.is_dir() and not f.is_symlink()): continue
            yield f

    def licence(self):
        """Its own, or the one of the repository it comes from. Ours were asked when they came in."""
        if self.meta.get('license'): return self.meta['license'][:40]
        for d in (self.dir, *self.dir.resolve().parents):
            if d == LIB.resolve(): return 'settled' if self.dir.name in places() | {'router'} else None
            found = [f.name for f in d.iterdir() if re.search(r'licen[cs]e|^copying', f.name, re.I)] if d.is_dir() else []
            if found: return found[0]
            if any((d / root).exists() for root in ('.git', '.claude-plugin', 'marketplace.json')): return None
        return None


def find(path):
    path = Path(path)
    pages = [path] if path.is_file() else [f for f in sorted(path.rglob('*')) if f.name.lower() == 'skill.md' and not {'.git', 'node_modules'} & set(f.parts)]
    return [Skill(p, path if path.is_dir() and p.parent != path else None) for p in pages]


def ours(): return {s.dir.name: s for s in (Skill(p) for p in sorted(LIB.glob('*/SKILL.md')))}


# ---- how near are two skills
def words(text):
    out = []
    for w in re.findall(r'[^\W\d_]{3,}', text.lower()):
        if w in SMALL: continue
        for end in ('ing', 'ed', 'es', 's'):
            if len(w) > len(end) + 3 and w.endswith(end): w = w[:-len(end)]; break
        out.append(w)
    return out


class Nearness:
    """Every skill against every page of ours: the text may already stand in a reference of one of them."""
    def __init__(self, come, have):
        bag = lambda name, about, body: (Counter(words(' '.join([name.replace('-', ' '), about, *re.findall(r'^#+ (.*)$', body, re.M)]))), Counter(words(body)))
        docs = [(None, id(s), bag(s.name, s.about, s.body)) for s in come]
        for s in have:
            docs.append((s, s.dir.name, bag(s.name, s.about, s.body)))
            for f in s.files():
                if f.suffix == '.md' and f != s.page and s.dir.name != 'router' and not re.match(r'(licen[cs]e|notice|readme|log)\b', f.name, re.I):
                    docs.append((s, f.relative_to(LIB).as_posix(), bag(f.stem, '', f.read_text('utf8', 'replace'))))
        df = Counter(), Counter()
        for _, _, pair in docs:
            for d, b in zip(df, pair): d.update(b.keys())
        def vector(b, d):
            w = {k: (1 + math.log(c)) * (1 + math.log((1 + len(docs)) / (1 + d[k]))) for k, c in b.items()}
            w = dict(sorted(w.items(), key=lambda x: -x[1])[:90])                  # the 90 heaviest words say what it is about
            size = math.sqrt(sum(v * v for v in w.values())) or 1
            return {k: v / size for k, v in w.items()}
        self.mine, self.theirs = [], {}
        for s, name, pair in docs:
            v = tuple(vector(b, d) for b, d in zip(pair, df))
            if s is None: self.theirs[name] = v
            else: self.mine.append((s, name, v))

    def best(self, s, own=None):
        a, top = own or self.theirs[id(s)], {}
        for o, name, b in self.mine:
            if o.dir.resolve() == s.dir.resolve(): continue
            v = sum(sum(x * q.get(w, 0) for w, x in p.items()) for p, q in zip(a, b)) / 2
            if v > top.get(o.dir.name, (0,))[0]: top[o.dir.name] = v, name
        return sorted(top.values(), reverse=True)


# ---- stage 1
def show(text, secret=False):
    text = re.sub(r'\s+', ' ', text).strip()
    text = ''.join(c if c.isprintable() and ord(c) not in INVISIBLE else '\\u%04x' % ord(c) for c in text)
    return text[:8] + '…' if secret else text[:90]


@functools.lru_cache(None)
def whole_history(folder):
    try: return subprocess.run(['git', '-C', folder, 'rev-parse', '--is-shallow-repository'], capture_output=True, text=True).stdout.strip() == 'false'
    except OSError: return False


def changed(s):
    if not whole_history(str(s.top)): return None
    return subprocess.run(['git', '-C', str(s.dir), 'log', '-1', '--format=%cs', '--', '.'], capture_output=True, text=True).stdout.strip() or None


def signs(s):
    found = defaultdict(list)                       # (kind, meaning) -> where it stands
    hosts, keys, installs, models, others = set(), set(), set(), set(), []
    for f in s.files():
        name = f.relative_to(s.dir).as_posix()
        if f != s.page and not re.match(r'(licen[cs]e|notice|readme|changelog)\b', f.name, re.I): others.append(name)
        if f.is_symlink(): found['stop', 'a link that leads out of the folder'].append(name); continue
        ext = f.suffix.lower().lstrip('.')
        if ext in PLAIN: continue
        raw = f.read_bytes()
        if b'\0' in raw[:4000]: found['ask', 'a closed file that cannot be read'].append(name); continue
        text = raw.decode('utf8', 'replace')
        page, code = f == s.page, ext in CODE
        if max(map(len, text.split('\n'))) > 4000:
            if code: found['ask', 'squeezed code that cannot be read'].append(name)
            text = '\n'.join(l[:4000] for l in text.split('\n'))
        line = lambda at: f'{name}:{text.count(chr(10), 0, at) + 1}'
        for kind, meaning, where, rx in SIGNS:
            if where == 'code' and not code or where == 'page' and not page: continue
            for m in rx.finditer(text):
                if meaning in UNLESS_NO and re.search(r"\b(never|not|don.t|no|avoid|nothing|cannot|nobody)\b", re.split(r'[.\n]', text[max(0, m.start() - 90):m.start()])[-1], re.I): continue
                at = m.start() + len(m.group(0)) - len(m.group(0).lstrip())
                found[kind, meaning].append(f'{line(at)} {show(m.group(0), meaning.startswith("holds a key"))}')
        unseen = defaultdict(list)
        for m in UNSEEN.finditer(text):
            what = INVISIBLE[ord(m.group())]
            if m.group() == '\ufeff' and not m.start() or what.startswith('letters') and '\U0001F3F4' in text[max(0, m.start() - 7):m.start()]: continue
            unseen[what].append(m.start())
        for what, at in unseen.items():
            heavy = what.startswith('letters') or len(at) >= 16 or code and what.startswith('marks')
            found['stop' if heavy else 'ask', what].append(f'{line(at[0])} {len(at)} of them')
        if page:
            fences = [m.span() for m in re.finditer(r'^```.*?^```', text, re.S | re.M)]
            for m in re.finditer(r'<!--(.*?)-->', text, re.S):
                if len(m.group(1).split()) > 12 and not any(a <= m.start() < b for a, b in fences): found['ask', 'text that people do not see on GitHub'].append(f'{line(m.start())} {show(m.group(1))}')
        if code: hosts |= set(re.findall(r'https?://([\w.-]+\.[a-z]{2,})', text))
        keys |= set(re.findall(r'\b[A-Z][A-Z0-9_]*_(?:API_KEY|TOKEN|SECRET)\b', text))
        installs |= {m[-1] for m in re.findall(r'\b(npx|bunx|uvx|pip3? install|npm (?:i|install))\s+((?:-\S+\s+)*)([@a-z][\w@./-]*)', text)}
        models |= {m.strip('.-') for m in MODELS.findall(text)}
        for old, new in OLD_TOOLS.items():
            if re.search(rf'\b{old}\b', text): found['old', 'tools that have another name now'].append(f'{line(text.index(old))} {old} is {new}')
    old = [m for m in sorted(models) if re.search(r'instant|gpt-[34]\b|gemini-[12]\b', m, re.I) or re.match(r'claude|opus|sonnet|haiku', m, re.I) and int(re.search(r'\d', m + '9').group()) < CLAUDE_FAMILY]
    if old: found['old', 'names older models'] = old
    if 'hooks' in s.meta: found['stop', 'brings hooks: commands that run by themselves'].append('SKILL.md')
    if re.search(r'\bBash(\(\*\))?\s*(,|\]|$|\s(?!\())', s.meta.get('allowed-tools', '')): found['ask', 'may run any command without asking'].append('allowed-tools')
    shouts, count = len(re.findall(r'\b(MUST|NEVER|ALWAYS|CRITICAL|IMPORTANT|MANDATORY|REQUIRED|STOP)\b', s.body)), len(s.body.split())
    if shouts > 7 and shouts * 150 > count: found['old', 'shouts, as older models needed'].append(f'{shouts} words in capitals')
    age = changed(s)
    if age and (datetime.date.today() - datetime.date.fromisoformat(age)).days > 365: found['old', 'untouched for more than a year'].append(age)
    concrete = len(re.findall(r'`[^`\n]+`|^```|\d', s.body, re.M))
    if len(s.about) < 20: found['thin', 'no description that says when to use it'].append(show(s.about) or 'SKILL.md')
    if not others and (concrete < 3 or count < 40): found['thin', 'general advice'].append(f'{count} words, {concrete} exact things (numbers, names, code)')
    if not s.licence(): found['ask', 'no licence: must not stand in a public repository'].append('')
    facts = [f'{s.price:.1f}k tokens', f'{len(others)} more files', s.licence() or 'no licence', f'changed {age or "?"}']
    for title, things in (('hosts', hosts), ('wants', keys), ('installs', installs), ('models', models)):
        if things: facts.append(f'{title} ' + ', '.join(sorted(things)[:5]) + (f' and {len(things) - 5} more' if len(things) > 5 else ''))
    return found, facts


def log():
    """The rows of adding-skills/log.md."""
    f = LIB / 'adding-skills/log.md'
    return [l for l in f.read_text('utf8').splitlines() if l.startswith('|')] if f.exists() else []


def origin(folder):
    try: url = subprocess.run(['git', '-C', str(folder), 'remote', 'get-url', 'origin'], capture_output=True, text=True).stdout.strip()
    except OSError: return None
    return re.sub(r'^.*?([\w.-]+)[:/]([\w.-]+/[\w.-]+?)(?:\.git)?/?$', r'\1/\2', url) or None


def here_before(come):
    come, rows = [s for s in come if not s.ours], log()
    if not come or not rows: return
    known = {f'`{n}`' for s in come for n in (s.name, s.dir.name)}
    place = {o for o in map(origin, {s.top for s in come}) if o}
    for row in rows:
        if known & set(re.findall(r'`[^`]+`', row)) or any(re.search(re.escape(o) + r'(?![\w-])', row, re.I) for o in place): print('here before: ' + ' · '.join(c.strip() for c in row.strip('| ').split('|'))[:400])


def templates(skills):
    """Skills that are one text with another name filled in: {id: (family, share of lines of its own)}."""
    lines = {}
    for s in skills:
        own = [w for w in re.findall(r'[a-z0-9]{3,}', f'{s.name} {s.dir.name}'.lower())]
        clean = (re.sub(r'[\W\d_]+', ' ', ' '.join(w for w in l.lower().split() if not any(o in w for o in own))).strip() for l in s.body.splitlines())
        lines[id(s)] = [l for l in clean if l]
    df = Counter(l for ls in lines.values() for l in set(ls))
    out = {}
    for s in skills:
        ls = lines[id(s)]
        own = sum(df[l] < 4 for l in ls) / len(ls) if ls else 1
        if own < ONE_TEMPLATE: out[id(s)] = max(ls, key=lambda l: (df[l], l)), own
    return out


def look(paths):
    come, have = [s for p in paths for s in find(p)], ours()
    if not come: print('No SKILL.md found there. A packed file is first unpacked into an own empty folder.'); return 1
    here_before(come)
    of, families = templates([s for s in come if not s.ours]), defaultdict(list)
    for s in come:
        if id(s) in of: families[of[id(s)][0]].append(s)
    single = [s for s in come if id(s) not in of]
    near, tally, rows = Nearness([s for s in single] + [f[0] for f in families.values()], have.values()), Counter(), []
    order = ('stop', 'ask', 'thin', 'old')

    def judge(s):
        found, facts = signs(s)
        best = near.best(s)[:3]
        kinds = Counter(k for k, _ in found)
        if kinds['stop']: word, why = 'ISOLATE', 'unless every stop line, read in its place, proves harmless'
        elif kinds['thin']: word, why = 'ISOLATE', 'says nothing that a session does not know'
        elif best and best[0][0] >= SAME: word, why = 'MERGE', f'nearly the same as {best[0][1]}: does it have anything ours lacks?'
        else: word, why = 'READ', 'then decide'
        close = ' · '.join(f'{n} {v:.2f}' for v, n in best if v >= NEAR) or 'nothing of ours'
        return found, facts, word, why, close, ' '.join(f'{k}:{kinds[k]}' for k in order if kinds[k]) or 'clean'

    def full(s, found, facts, close):
        twin = have.get(s.name)
        print('  ' + ' · '.join(facts) + (f' · ours has this name too' if twin and twin.dir.resolve() != s.dir.resolve() else ''))
        for (kind, meaning), at in sorted(found.items(), key=lambda x: order.index(x[0][0])):
            at = list(dict.fromkeys(at))
            print(f'  {kind:5}{meaning}' + (': ' + ' · '.join(at[:3]) if any(at) else '') + (f' · {len(at) - 3} more' if len(at) > 3 else ''))
        print(f'  near {close}')

    for f in families.values():
        found, facts, _, _, close, signed = judge(f[0])
        tally['ISOLATE'] += len(f)
        print(f'\nISOLATE  {len(f)} skills are one template under many names: ' + ', '.join(s.name for s in f[:3]) + f' …  Of their lines {100 * sum(of[id(s)][1] for s in f) / len(f):.0f}% are their own. One of them:')
        full(f[0], found, facts, close)
    for s in sorted(single, key=lambda s: s.group):
        found, facts, word, why, close, signed = judge(s)
        tally[word] += 1
        if len(single) <= FULL:
            print(f'\n{s.name}{"  [" + s.group + "]" if s.group else ""}')
            full(s, found, facts, close)
            print(f'  -> {word}: {why}')
        else: rows.append((s.group, word, f'{word:8}{s.name[:34]:35}{s.price:4.1f}k  {signed:14}  {show(s.about)}' + (f'  = near {close}' if close[0:7] != 'nothing' else ''), s.name))
    if len(rows) > ROWS:
        for g in dict.fromkeys(r[0] for r in rows):
            print(f'\n[{g or "."}] look at this folder by itself')
            for w, c in Counter(r[1] for r in rows if r[0] == g).most_common(): print(f'{w:8}{c}: ' + ', '.join([r[3] for r in rows if r[:2] == (g, w)][:12]) + (' …' if c > 12 else ''))
    else:
        group = None
        for g, _, row, _ in rows:
            if g != group: group = g; print(f'\n[{g or "."}]')
            print(row)
    print(f'\n{len(come)} skills: ' + ', '.join(f'{c} {w}' for w, c in tally.most_common()))
    return 0


# ---- the page and the other places where a skill is written down
def places():
    """Every name that stands on the page or in its tables."""
    pages = [LIB / 'router/SKILL.md', *sorted((LIB / 'router').glob('references/*.md'))]
    return set(re.findall(r'`([a-z0-9][a-z0-9-]*)`', '\n'.join(f.read_text('utf8') for f in pages if f.exists())))


def new():
    known = places()
    lost = [p.parent.name for p in sorted(LIB.glob('*/SKILL.md')) if p.parent.name not in known and p.parent.name != 'router']
    if lost: print(f'Not checked yet, without a place in the library: {", ".join(lost)}. Leave them closed, tell the person, and check them with the `adding-skills` skill.')
    return 0


def tidy(fix):
    have, said = ours(), []
    path = LIB / 'router/SKILL.md'
    page = path.read_text('utf8')
    priced = re.findall(r'`([a-z0-9][a-z0-9-]*)` (\d+\.\d)', page)
    count, people = Counter(n for n, _ in priced), (LIB / 'README.md').read_text('utf8')
    table, noted = places() - set(count), set(re.findall(r'`([^`]+)`', '\n'.join(log())))
    for n, s in have.items():
        if n == 'router': continue
        if not count[n] and n not in table: said.append(f'{n}: no place on the page')
        if count[n] and f']({n}/SKILL.md)' not in people: said.append(f'{n}: missing in README.md, the page for people')
        if n not in noted: said.append(f'{n}: log.md does not say where it came from')
        if s.meta.get('name') != n: said.append(f'{n}: its page calls it {s.meta.get("name")}')
        if not 20 <= len(s.about) <= 1024: said.append(f'{n}: description of {len(s.about)} letters')
    for n, p in priced:
        if n not in have: said.append(f'{n}: on the page, but there is no such skill'); continue
        if abs(have[n].price - float(p)) > max(.1, have[n].price * .12):
            if fix: page = page.replace(f'`{n}` {p}', f'`{n}` {have[n].price:.1f}')
            else: said.append(f'{n}: costs {have[n].price:.1f}, the page says {p}')
    if fix: path.write_text(page, 'utf8')
    start = re.search(r'^# Read at the start.*?(?=^# |\Z)', page, re.S | re.M)
    if start and len(re.findall(r'`[a-z0-9-]+` \d+\.\d', start.group())) > START_LIMIT: said.append(f'«Read at the start» is worth reading because it is short: at most {START_LIMIT} skills')
    if len(page) > PAGE_LIMIT: said.append(f'the page has {len(page)} letters, every session pays for them: at most {PAGE_LIMIT}')
    try: known = json.loads((LIB.parent / 'settings.json').read_text('utf8')).get('skillOverrides', {})
    except (OSError, ValueError) as e: known = {}; said.append(f'settings.json: {e}')
    said += [f'{n}: in settings.json, but there is no such skill' for n in known if n not in have]
    for f in [path, LIB / 'README.md', *(LIB / 'router').glob('references/*.md'), *(LIB / 'adding-skills').glob('*.md')]:
        for to in re.findall(r'\]\(([^)#\s]+)(?:#[^)]*)?\)', f.read_text('utf8')):
            if '://' not in to and not (f.parent / to).exists(): said.append(f'{f.relative_to(LIB)}: the link {to} leads nowhere')
    if said: print('\n'.join(said))
    return 1 if said else 0


# ---- stage 3
def alike(name=None):
    have = ours()
    near, pairs = Nearness(list(have.values()), have.values()), {}
    for s in have.values():
        for v, other in near.best(s)[:4]:
            two = tuple(sorted((s.dir.name, other.split('/')[0])))
            if name in (None, *two) and v > pairs.get(two, (0,))[0]: pairs[two] = v, other
    for (a, b), (v, other) in sorted(pairs.items(), key=lambda x: -x[1][0])[:12 if name is None else 6]: print(f'{v:.2f}  {a} · {b}' + (f'  ({other})' if '/' in other else ''))
    return 0


if __name__ == '__main__':
    if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf8')
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    do = args.pop(0) if args else ''
    if do == 'new': sys.exit(new())
    if do == 'look' and args: sys.exit(look(args))
    if do == 'tidy': sys.exit(tidy('--fix' in sys.argv))
    if do == 'alike': sys.exit(alike(*args[:1]))
    print(__doc__); sys.exit(2)
