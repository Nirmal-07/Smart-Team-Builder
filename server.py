"""SkillSync server: serves the site and runs assessments. Run: python server.py"""
import json, os, re, random, secrets, hashlib, sqlite3, time, glob
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
os.chdir(os.path.dirname(os.path.abspath(__file__)))
LIMIT, GRACE, BEAT, COUNT = 1200, 10, 20, 20
PASS = {'Beginner': 50, 'Intermediate': 60, 'Advanced': 70}
LEVEL_RANK = {'Beginner': 1, 'Intermediate': 2, 'Advanced': 3}

def db():
    c = sqlite3.connect('skillsync.db', timeout=30); c.row_factory = sqlite3.Row
    c.execute('PRAGMA journal_mode=WAL')
    c.execute('PRAGMA busy_timeout=30000')
    return c

def hpw(pw, salt): return hashlib.pbkdf2_hmac('sha256', pw.encode(), salt.encode(), 100000).hex()

def add_user(c, uid, email, role, pw):
    salt = secrets.token_hex(8)
    c.execute('INSERT OR IGNORE INTO users VALUES(?,?,?,?,?)', (uid, email.lower(), role, salt, hpw(pw, salt)))

def canonical_skill(value):
    """Map UI labels and bank filenames to one stable assessment skill name."""
    key = re.sub(r'[^a-z0-9]', '', str(value or '').lower())
    aliases = {
        'python': 'python', 'java': 'java', 'javascript': 'javascript',
        'htmlcss': 'html & css', 'react': 'react', 'sql': 'sql',
        'uiux': 'ui/ux', 'machinelearning': 'machine learning',
    }
    return aliases.get(key, '')

def skill_key(value):
    """Normalized key for matching profile skill names to assessment skills."""
    return re.sub(r'[^a-z0-9]', '', str(value or '').lower())

def init():
    with db() as c:
        c.executescript("""CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE,role TEXT,salt TEXT,hash TEXT);
        CREATE TABLE IF NOT EXISTS tokens(token TEXT PRIMARY KEY,uid TEXT);
        CREATE TABLE IF NOT EXISTS profiles(uid TEXT PRIMARY KEY, role TEXT NOT NULL, data TEXT NOT NULL, updated REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS questions(id INTEGER PRIMARY KEY,skill TEXT,level TEXT,text TEXT,options TEXT,answer TEXT,marks INT);
        CREATE TABLE IF NOT EXISTS attempts(id INTEGER PRIMARY KEY,student_id TEXT,skill TEXT,level TEXT,total INT,correct INT,score INT,
          status TEXT,reason TEXT,paper TEXT,started REAL,seen REAL,completed REAL);""")

        # Older releases made question text globally UNIQUE. Questions can be
        # repeated across different banks, so migrate only this table.
        schema = c.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='questions'").fetchone()
        if schema and re.search(r'\btext\s+TEXT\s+UNIQUE\b', schema['sql'] or '', re.I):
            c.execute('ALTER TABLE questions RENAME TO questions_legacy')
            c.execute("""CREATE TABLE questions(
                id INTEGER PRIMARY KEY, skill TEXT NOT NULL, level TEXT NOT NULL,
                text TEXT NOT NULL, options TEXT NOT NULL, answer TEXT NOT NULL, marks INT NOT NULL)""")
            c.execute('DROP TABLE questions_legacy')
        c.execute('CREATE UNIQUE INDEX IF NOT EXISTS uq_questions_bank_text ON questions(skill, level, text)')

        for uid, role, email in re.findall(r"id: '(\w+)', role: '(\w+)',.*?email: '([^']+)'", open('js/data.js').read()):
            add_user(c, uid, email, role, 'demo123')

        # Rebuild only question-bank records; users and attempts are preserved.
        c.execute('DELETE FROM questions')
        loaded = {}
        for f in sorted(glob.glob('banks/*.txt')):
            try:
                raw_skill, raw_level = os.path.basename(f)[:-4].rsplit('_', 1)
            except ValueError:
                print('Skipping bank with invalid filename:', f)
                continue
            skill, level = canonical_skill(raw_skill), raw_level.title()
            if not skill or level not in PASS:
                print('Skipping bank with unsupported skill/level:', f)
                continue

            valid = []
            with open(f, encoding='utf-8') as bank:
                for line_no, line in enumerate(bank, 1):
                    if not line.strip():
                        continue
                    parts = line.rstrip('\r\n').split('|')
                    if len(parts) != 5 or not parts[0].strip():
                        raise ValueError(f'{f}:{line_no}: expected question plus four options')
                    question = parts[0].replace('\\n', '\n').strip()
                    options = [x.strip() for x in parts[1:]]
                    if any(not x for x in options) or len(set(options)) != 4:
                        raise ValueError(f'{f}:{line_no}: options must be four non-empty unique values')
                    valid.append((question, options))

            if len(valid) != COUNT:
                raise ValueError(f'{f}: expected {COUNT} questions, found {len(valid)}')
            for question, options in valid:
                c.execute('INSERT INTO questions(skill,level,text,options,answer,marks) VALUES(?,?,?,?,?,5)',
                          (skill, level, question, json.dumps(options), options[0]))
            loaded[(skill, level)] = len(valid)

        expected = {(canonical_skill(s), level) for s in
                    ['Python', 'Java', 'JavaScript', 'HTML & CSS', 'React', 'SQL', 'UI/UX', 'Machine Learning']
                    for level in PASS}
        missing = expected - set(loaded)
        if missing:
            raise ValueError('Missing assessment banks: ' + ', '.join(f'{s}/{l}' for s, l in sorted(missing)))
        print(f'Loaded {sum(loaded.values())} questions across {len(loaded)} skill-level banks.')

def finish(c, a, status, reason=None, answers=None):
    correct = 0
    if status == 'Completed':
        for i, q in enumerate(json.loads(a['paper'])):
            row = c.execute('SELECT answer FROM questions WHERE id=?', (q['id'],)).fetchone()
            pick = (answers or {}).get(str(i))
            if isinstance(pick, int) and 0 <= pick < 4 and q['options'][pick] == row['answer']: correct += 1
    c.execute("UPDATE attempts SET status=?,reason=?,correct=?,score=?,completed=? WHERE id=? AND status='In progress'",
              (status, reason, correct, correct * 5, time.time(), a['id']))

def sweep(c):
    now = time.time()
    for a in c.execute("SELECT * FROM attempts WHERE status='In progress'").fetchall():
        if now - a['started'] > LIMIT + GRACE: finish(c, a, 'Disqualified', 'Time limit passed without a submission')
        elif now - a['seen'] > BEAT: finish(c, a, 'Disqualified', 'Lost contact with the test page (closed or left)')

def history(c, uid):
    rows = c.execute('SELECT id,student_id,skill,level,total,correct,score,status,reason,completed FROM attempts WHERE student_id=? ORDER BY id DESC', (uid,))
    out = [dict(r) for r in rows]
    for r in out: r['verified'] = r['status'] == 'Completed' and r['score'] >= PASS[r['level']]
    return out

def verified_skills_for(c, uid):
    """Derive verified proficiency and best score per skill from passed assessments.
    Higher difficulty is only awarded when that assessment was passed.
    Level (0-100) is the best score among verified (passed) attempts for that skill.
    """
    best = {}
    for r in history(c, uid):
        if not r['verified']:
            continue
        skill = r['skill']
        old = best.get(skill)
        rank = LEVEL_RANK.get(r['level'], 0)
        if not old or rank > LEVEL_RANK.get(old['level'], 0) or (
            rank == LEVEL_RANK.get(old['level'], 0) and r['score'] > old['score']
        ):
            best[skill] = {
                'level': r['level'],  # proficiency label
                'score': r['score'],  # numeric 0-100
                'skill': skill,
            }
    return best

def apply_verified_to_skills(skills, verified):
    """Override level and proficiency on skill list using server-side assessment results.
    Manual values from the client are ignored.
    """
    by_key = {skill_key(k): v for k, v in verified.items()}
    out = []
    for s in skills or []:
        if not isinstance(s, dict):
            continue
        name = str(s.get('name') or '').strip()
        if not name:
            continue
        entry = {
            'name': name,
            'category': str(s.get('category') or '').strip(),
            'level': 0,
            'proficiency': 'Not Assessed',
        }
        canon = canonical_skill(name)
        v = verified.get(canon) if canon else None
        if not v:
            v = by_key.get(skill_key(name))
        if v:
            entry['level'] = int(v['score'])
            entry['proficiency'] = v['level']  # Beginner / Intermediate / Advanced
        out.append(entry)
    return out

def api(path, b):
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        if path == '/api/login':
            email, pw = str(b.get('email', '')).lower(), str(b.get('password', ''))
            u = c.execute('SELECT * FROM users WHERE email=?', (email,)).fetchone()
            if not u:
                add_user(c, str(b.get('id')), email, 'leader' if b.get('role') == 'leader' else 'member', pw)
                u = c.execute('SELECT * FROM users WHERE email=?', (email,)).fetchone()
            if not u or u['hash'] != hpw(pw, u['salt']): return 401, {'error': 'Sign-in rejected'}
            t = secrets.token_urlsafe(32)
            c.execute('INSERT INTO tokens VALUES(?,?)', (t, u['id']))
            return 200, {'token': t}
        u = c.execute('SELECT u.* FROM users u JOIN tokens t ON t.uid=u.id WHERE t.token=?', (b.get('token'),)).fetchone()
        if not u: return 401, {'error': 'Sign out and sign in again'}
        sweep(c)
        # Shared profile directory: students publish their profile to SQLite so
        # team leaders on other browsers/devices can discover them.
        if path == '/api/profile':
            profile = b.get('profile')
            if not isinstance(profile, dict): return 400, {'error': 'Profile data is required'}
            profile = {k: profile.get(k) for k in (
                'name', 'email', 'college', 'department', 'year', 'photo', 'github',
                'linkedin', 'skills', 'assessments', 'projects', 'experienceLevel', 'availability',
                'completedProjects', 'knowledge', 'leaderSkills'
            ) if k in profile}
            profile['id'] = u['id']; profile['role'] = u['role']
            # Source of truth: assessment results. Strip any client-sent level/proficiency.
            verified = verified_skills_for(c, u['id'])
            if 'skills' in profile:
                profile['skills'] = apply_verified_to_skills(profile.get('skills'), verified)
            c.execute('INSERT INTO profiles(uid,role,data,updated) VALUES(?,?,?,?) '
                      'ON CONFLICT(uid) DO UPDATE SET role=excluded.role,data=excluded.data,updated=excluded.updated',
                      (u['id'], u['role'], json.dumps(profile), time.time()))
            return 200, {'ok': True, 'skills': profile.get('skills', []), 'verified': verified}
        if path == '/api/members':
            if u['role'] != 'leader': return 403, {'error': 'Team leaders only'}
            rows = c.execute("SELECT data FROM profiles WHERE role='member' ORDER BY updated DESC").fetchall()
            members = []
            for row in rows:
                m = json.loads(row['data'])
                # Re-apply verified skills so leaders always see assessment-based data
                uid = m.get('id')
                if uid:
                    verified = verified_skills_for(c, uid)
                    m['skills'] = apply_verified_to_skills(m.get('skills'), verified)
                members.append(m)
            return 200, {'members': members}
        if path == '/api/verified':
            if u['role'] != 'leader': return 403, {'error': 'Team leaders only'}
            out = {}
            for s in c.execute('SELECT id FROM users').fetchall():
                best = verified_skills_for(c, s['id'])
                if best:
                    # Keys by canonical skill name and by normalized key for robust matching
                    mapped = {}
                    for skill_name, info in best.items():
                        mapped[skill_name] = {'level': info['level'], 'score': info['score']}
                        mapped[skill_key(skill_name)] = {'level': info['level'], 'score': info['score']}
                    out[s['id']] = mapped
            return 200, out
        if path == '/api/my-verified':
            # Students can fetch their own verified skill summary
            verified = verified_skills_for(c, u['id'])
            return 200, {'verified': verified}
        if u['role'] != 'member': return 403, {'error': 'Students only'}
        if path == '/api/history': return 200, {'attempts': history(c, u['id'])}
        if path == '/api/start':
            skill, level = canonical_skill(b.get('skill')), str(b.get('level', '')).strip().title()
            if not skill: return 400, {'error': 'Choose a supported skill'}
            if level not in PASS: return 400, {'error': 'Choose a proficiency level (Beginner, Intermediate, or Advanced)'}
            for a in c.execute("SELECT * FROM attempts WHERE student_id=? AND status='In progress'", (u['id'],)).fetchall():
                finish(c, a, 'Disqualified', 'Page was reloaded or a second test was opened')
            pool = c.execute('SELECT * FROM questions WHERE skill=? AND level=?', (skill, level)).fetchall()
            if len(pool) < COUNT: return 400, {'error': 'The question bank for this skill and level is not ready'}
            paper = [{'id': q['id'], 'options': random.sample(json.loads(q['options']), 4), 'text': q['text']}
                     for q in random.sample(pool, COUNT)]
            now = time.time()
            n = c.execute("INSERT INTO attempts(student_id,skill,level,total,status,paper,started,seen) VALUES(?,?,?,?,'In progress',?,?,?)",
                          (u['id'], skill, level, COUNT, json.dumps(paper), now, now)).lastrowid
            return 200, {'attempt': n, 'seconds': LIMIT, 'questions': paper}
        a = c.execute('SELECT * FROM attempts WHERE id=? AND student_id=?', (b.get('attempt'), u['id'])).fetchone()
        if not a: return 404, {'error': 'Attempt not found'}
        if a['status'] == 'In progress':
            if path == '/api/beat': c.execute('UPDATE attempts SET seen=? WHERE id=?', (time.time(), a['id']))
            elif path == '/api/submit': finish(c, a, 'Completed', answers=b.get('answers'))
            elif path == '/api/disqualify': finish(c, a, 'Disqualified', str(b.get('reason'))[:200])
        result = dict(next(r for r in history(c, u['id']) if r['id'] == a['id']))
        # After completion/disqualification, return verified skills so the client can refresh the profile
        if path in ('/api/submit', '/api/disqualify', '/api/beat'):
            result['verified_skills'] = verified_skills_for(c, u['id'])
        return 200, result

class Handler(SimpleHTTPRequestHandler):
    def send_head(self):
        p = self.translate_path(self.path)
        if os.path.isdir(p): p = os.path.join(p, 'index.html')
        if not p.lower().endswith(('.html', '.css', '.js', '.png', '.jpg', '.jpeg', '.svg', '.ico', '.webp')):
            return self.send_error(404)
        return super().send_head()
    def do_POST(self):
        try:
            b = json.loads(self.rfile.read(min(int(self.headers.get('Content-Length', 0)), 100000)))
            code, out = api(self.path, b)
        except Exception as e:
            import traceback; traceback.print_exc()
            print('API error:', e); code, out = 400, {'error': 'Bad request'}
        data = json.dumps(out).encode()
        self.send_response(code); self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(data))); self.end_headers(); self.wfile.write(data)

if __name__ == '__main__':
    init()
    port = int(os.environ.get("PORT", 8000))
    print(f"Starting SkillSync on port {port}")
    ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()
