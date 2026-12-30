/**
 * SkillSync – Data layer (localStorage-backed)
 * Seeded member database + projects, invitations, shortlists
 */

const SS_KEYS = {
  users: 'ss_users',
  session: 'ss_session',
  projects: 'ss_projects',
  invitations: 'ss_invitations',
  shortlists: 'ss_shortlists',
  teams: 'ss_teams',
  seeded: 'ss_seeded_v2'
};

// ─── Seed members (realistic college profiles) ───────────────────────────────
const SEED_MEMBERS = [
  {
    id: 'm001', role: 'member', name: 'Arun Kumar', email: 'arun.kumar@college.edu',
    password: 'demo123', college: 'NIT Trichy', department: 'Computer Science', year: 3,
    photo: null, github: 'https://github.com/arunkumar', linkedin: 'https://linkedin.com/in/arunkumar',
    skills: [
      { name: 'JavaScript', level: 92, category: 'Frontend' },
      { name: 'React', level: 90, category: 'Frontend' },
      { name: 'HTML/CSS', level: 95, category: 'Frontend' },
      { name: 'TypeScript', level: 78, category: 'Frontend' }
    ],
    assessments: { coding: 92, practical: 90, problemSolving: 88 },
    projects: [
      { title: 'Campus Event Portal', tech: ['React', 'Firebase'], desc: 'Event management SPA for college clubs' },
      { title: 'Portfolio Builder', tech: ['Next.js', 'Tailwind'], desc: 'Dynamic portfolio generator' }
    ],
    experienceLevel: 'Intermediate', availability: true
  },
  {
    id: 'm002', role: 'member', name: 'Priya Sharma', email: 'priya.sharma@college.edu',
    password: 'demo123', college: 'NIT Trichy', department: 'Design', year: 3,
    photo: null, github: 'https://github.com/priyasharma', linkedin: 'https://linkedin.com/in/priyasharma',
    skills: [
      { name: 'Figma', level: 96, category: 'UI/UX' },
      { name: 'UI Design', level: 94, category: 'UI/UX' },
      { name: 'Prototyping', level: 91, category: 'UI/UX' },
      { name: 'User Research', level: 85, category: 'UI/UX' }
    ],
    assessments: { coding: 55, practical: 93, problemSolving: 80 },
    projects: [
      { title: 'Health App Redesign', tech: ['Figma', 'Prototyping'], desc: 'UX overhaul for a healthcare mobile app' },
      { title: 'Design System Kit', tech: ['Figma'], desc: 'Component library for campus products' }
    ],
    experienceLevel: 'Advanced', availability: true
  },
  {
    id: 'm003', role: 'member', name: 'Karthik R', email: 'karthik.r@college.edu',
    password: 'demo123', college: 'NIT Trichy', department: 'Computer Science', year: 4,
    photo: null, github: 'https://github.com/karthikr', linkedin: 'https://linkedin.com/in/karthikr',
    skills: [
      { name: 'Python', level: 94, category: 'Backend' },
      { name: 'Node.js', level: 88, category: 'Backend' },
      { name: 'API Design', level: 90, category: 'Backend' },
      { name: 'MongoDB', level: 86, category: 'Database' },
      { name: 'PostgreSQL', level: 82, category: 'Database' }
    ],
    assessments: { coding: 91, practical: 89, problemSolving: 93 },
    projects: [
      { title: 'REST API for LMS', tech: ['Node.js', 'MongoDB'], desc: 'Learning management backend' },
      { title: 'Chat Service', tech: ['Python', 'FastAPI', 'Redis'], desc: 'Real-time messaging microservice' }
    ],
    experienceLevel: 'Advanced', availability: true
  },
  {
    id: 'm004', role: 'member', name: 'Sneha Patel', email: 'sneha.patel@college.edu',
    password: 'demo123', college: 'Anna University', department: 'AI & Data Science', year: 3,
    photo: null, github: 'https://github.com/snehapatel', linkedin: 'https://linkedin.com/in/snehapatel',
    skills: [
      { name: 'Python', level: 91, category: 'AI/ML' },
      { name: 'Machine Learning', level: 89, category: 'AI/ML' },
      { name: 'TensorFlow', level: 84, category: 'AI/ML' },
      { name: 'Data Analysis', level: 88, category: 'AI/ML' },
      { name: 'NLP', level: 80, category: 'AI/ML' }
    ],
    assessments: { coding: 87, practical: 91, problemSolving: 90 },
    projects: [
      { title: 'Disease Prediction Model', tech: ['Python', 'Scikit-learn'], desc: 'ML model for early disease detection' },
      { title: 'Chatbot for Campus FAQ', tech: ['Python', 'NLP'], desc: 'Intent-based campus assistant' }
    ],
    experienceLevel: 'Intermediate', availability: true
  },
  {
    id: 'm005', role: 'member', name: 'Rahul Menon', email: 'rahul.menon@college.edu',
    password: 'demo123', college: 'NIT Trichy', department: 'Computer Science', year: 2,
    photo: null, github: 'https://github.com/rahulmenon', linkedin: 'https://linkedin.com/in/rahulmenon',
    skills: [
      { name: 'JavaScript', level: 80, category: 'Frontend' },
      { name: 'React', level: 75, category: 'Frontend' },
      { name: 'HTML/CSS', level: 85, category: 'Frontend' },
      { name: 'Node.js', level: 70, category: 'Backend' }
    ],
    assessments: { coding: 78, practical: 74, problemSolving: 80 },
    projects: [
      { title: 'Todo PWA', tech: ['React', 'IndexedDB'], desc: 'Offline-first task manager' }
    ],
    experienceLevel: 'Beginner', availability: true
  },
  {
    id: 'm006', role: 'member', name: 'Ananya Krishnan', email: 'ananya.k@college.edu',
    password: 'demo123', college: 'IIT Madras', department: 'Computer Science', year: 4,
    photo: null, github: 'https://github.com/ananyak', linkedin: 'https://linkedin.com/in/ananyak',
    skills: [
      { name: 'Python', level: 95, category: 'Backend' },
      { name: 'Django', level: 90, category: 'Backend' },
      { name: 'PostgreSQL', level: 88, category: 'Database' },
      { name: 'Docker', level: 82, category: 'DevOps' },
      { name: 'AWS', level: 75, category: 'DevOps' }
    ],
    assessments: { coding: 94, practical: 92, problemSolving: 91 },
    projects: [
      { title: 'E-commerce Backend', tech: ['Django', 'PostgreSQL'], desc: 'Scalable order & inventory API' },
      { title: 'CI/CD Pipeline', tech: ['Docker', 'GitHub Actions'], desc: 'Automated deploy for student projects' }
    ],
    experienceLevel: 'Advanced', availability: true
  },
  {
    id: 'm007', role: 'member', name: 'Vikram Singh', email: 'vikram.singh@college.edu',
    password: 'demo123', college: 'Anna University', department: 'Information Technology', year: 3,
    photo: null, github: 'https://github.com/vikramsingh', linkedin: 'https://linkedin.com/in/vikramsingh',
    skills: [
      { name: 'Java', level: 88, category: 'Backend' },
      { name: 'Spring Boot', level: 85, category: 'Backend' },
      { name: 'MySQL', level: 87, category: 'Database' },
      { name: 'SQL', level: 90, category: 'Database' }
    ],
    assessments: { coding: 86, practical: 84, problemSolving: 85 },
    projects: [
      { title: 'Library Management System', tech: ['Java', 'MySQL'], desc: 'Full-stack library ops system' }
    ],
    experienceLevel: 'Intermediate', availability: true
  },
  {
    id: 'm008', role: 'member', name: 'Meera Iyer', email: 'meera.iyer@college.edu',
    password: 'demo123', college: 'NIT Trichy', department: 'Design', year: 2,
    photo: null, github: 'https://github.com/meeraiyer', linkedin: 'https://linkedin.com/in/meeraiyer',
    skills: [
      { name: 'Figma', level: 88, category: 'UI/UX' },
      { name: 'UI Design', level: 86, category: 'UI/UX' },
      { name: 'Adobe XD', level: 80, category: 'UI/UX' },
      { name: 'HTML/CSS', level: 75, category: 'Frontend' }
    ],
    assessments: { coding: 50, practical: 88, problemSolving: 78 },
    projects: [
      { title: 'Fintech App UI', tech: ['Figma'], desc: 'Mobile banking interface design' }
    ],
    experienceLevel: 'Intermediate', availability: true
  },
  {
    id: 'm009', role: 'member', name: 'Aditya Nair', email: 'aditya.nair@college.edu',
    password: 'demo123', college: 'IIT Madras', department: 'AI & Data Science', year: 4,
    photo: null, github: 'https://github.com/adityanair', linkedin: 'https://linkedin.com/in/adityanair',
    skills: [
      { name: 'Python', level: 93, category: 'AI/ML' },
      { name: 'Machine Learning', level: 92, category: 'AI/ML' },
      { name: 'PyTorch', level: 88, category: 'AI/ML' },
      { name: 'Computer Vision', level: 85, category: 'AI/ML' },
      { name: 'Deep Learning', level: 87, category: 'AI/ML' }
    ],
    assessments: { coding: 90, practical: 93, problemSolving: 94 },
    projects: [
      { title: 'Medical Image Classifier', tech: ['PyTorch', 'OpenCV'], desc: 'CNN for X-ray diagnosis support' },
      { title: 'Recommendation Engine', tech: ['Python', 'ML'], desc: 'Content-based product recommender' }
    ],
    experienceLevel: 'Advanced', availability: true
  },
  {
    id: 'm010', role: 'member', name: 'Divya Reddy', email: 'divya.reddy@college.edu',
    password: 'demo123', college: 'Anna University', department: 'Computer Science', year: 3,
    photo: null, github: 'https://github.com/divyareddy', linkedin: 'https://linkedin.com/in/divyareddy',
    skills: [
      { name: 'JavaScript', level: 86, category: 'Frontend' },
      { name: 'Vue.js', level: 84, category: 'Frontend' },
      { name: 'HTML/CSS', level: 90, category: 'Frontend' },
      { name: 'Node.js', level: 78, category: 'Backend' },
      { name: 'MongoDB', level: 76, category: 'Database' }
    ],
    assessments: { coding: 84, practical: 86, problemSolving: 82 },
    projects: [
      { title: 'Collaborative Notes App', tech: ['Vue.js', 'Node.js'], desc: 'Real-time shared notebooks' }
    ],
    experienceLevel: 'Intermediate', availability: true
  },
  {
    id: 'm011', role: 'member', name: 'Rohan Das', email: 'rohan.das@college.edu',
    password: 'demo123', college: 'NIT Trichy', department: 'Computer Science', year: 4,
    photo: null, github: 'https://github.com/rohandas', linkedin: 'https://linkedin.com/in/rohandas',
    skills: [
      { name: 'SQL', level: 93, category: 'Database' },
      { name: 'PostgreSQL', level: 91, category: 'Database' },
      { name: 'MongoDB', level: 85, category: 'Database' },
      { name: 'Python', level: 80, category: 'Backend' },
      { name: 'Data Modeling', level: 88, category: 'Database' }
    ],
    assessments: { coding: 88, practical: 90, problemSolving: 86 },
    projects: [
      { title: 'Analytics Warehouse', tech: ['PostgreSQL', 'Python'], desc: 'ETL pipeline for campus analytics' }
    ],
    experienceLevel: 'Advanced', availability: true
  },
  {
    id: 'm012', role: 'member', name: 'Lakshmi Venkat', email: 'lakshmi.v@college.edu',
    password: 'demo123', college: 'IIT Madras', department: 'Computer Science', year: 3,
    photo: null, github: 'https://github.com/lakshmiv', linkedin: 'https://linkedin.com/in/lakshmiv',
    skills: [
      { name: 'React', level: 91, category: 'Frontend' },
      { name: 'TypeScript', level: 88, category: 'Frontend' },
      { name: 'JavaScript', level: 90, category: 'Frontend' },
      { name: 'GraphQL', level: 82, category: 'Backend' },
      { name: 'UI Design', level: 70, category: 'UI/UX' }
    ],
    assessments: { coding: 89, practical: 87, problemSolving: 88 },
    projects: [
      { title: 'Dashboard Platform', tech: ['React', 'TypeScript'], desc: 'Admin analytics dashboards' },
      { title: 'GraphQL BFF', tech: ['Node.js', 'GraphQL'], desc: 'Backend-for-frontend layer' }
    ],
    experienceLevel: 'Advanced', availability: true
  }
];

const SEED_LEADERS = [
  {
    id: 'l001', role: 'leader', name: 'Dr. Suresh Kumar', email: 'suresh.kumar@college.edu',
    password: 'demo123', college: 'NIT Trichy', department: 'Computer Science',
    photo: null
  },
  {
    id: 'l002', role: 'leader', name: 'Prof. Anita Rao', email: 'anita.rao@college.edu',
    password: 'demo123', college: 'IIT Madras', department: 'AI & Data Science',
    photo: null
  }
];

// ─── Storage helpers ─────────────────────────────────────────────────────────
function ssGet(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function ssSet(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function ensureSeeded() {
  if (localStorage.getItem(SS_KEYS.seeded)) return;
  const users = [...SEED_LEADERS, ...SEED_MEMBERS];
  ssSet(SS_KEYS.users, users);
  ssSet(SS_KEYS.projects, []);
  ssSet(SS_KEYS.invitations, []);
  ssSet(SS_KEYS.shortlists, []);
  ssSet(SS_KEYS.teams, []);
  localStorage.setItem(SS_KEYS.seeded, '1');
}

// ─── User ops ────────────────────────────────────────────────────────────────
function getUsers() {
  ensureSeeded();
  return ssGet(SS_KEYS.users, []);
}

function getMembers() {
  return getUsers().filter(u => u.role === 'member');
}

function getUserById(id) {
  return getUsers().find(u => u.id === id) || null;
}

function getUserByEmail(email) {
  return getUsers().find(u => u.email.toLowerCase() === email.toLowerCase()) || null;
}

function updateUser(id, patch) {
  const users = getUsers();
  const idx = users.findIndex(u => u.id === id);
  if (idx === -1) return null;
  users[idx] = { ...users[idx], ...patch };
  ssSet(SS_KEYS.users, users);
  // Keep the shared server profile current for cross-device team matching.
  syncUserProfile(users[idx]);
  // refresh session if same user
  const session = getSession();
  if (session && session.id === id) {
    setSession({ ...session, ...patch });
  }
  return users[idx];
}

function createUser(user) {
  const users = getUsers();
  if (users.some(u => u.email.toLowerCase() === user.email.toLowerCase())) {
    return { error: 'Email already registered' };
  }
  const id = (user.role === 'leader' ? 'l' : 'm') + Date.now().toString(36);
  const record = {
    id,
    photo: null,
    github: '',
    linkedin: '',
    skills: [],
    assessments: { coding: 0, practical: 0, problemSolving: 0 },
    projects: [],
    experienceLevel: 'Beginner',
    availability: true,
    year: user.year || 1,
    department: user.department || '',
    college: user.college || '',
    ...user
  };
  users.push(record);
  ssSet(SS_KEYS.users, users);
  return { user: record };
}


// Publish a student's latest profile to the shared Python/SQLite backend.
// This is intentionally best-effort: local profile editing still works offline.
async function syncUserProfile(user) {
  const token = localStorage.getItem('ss_token');
  if (!token || !user) return false;
  try {
    const response = await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, profile: user })
    });
    return response.ok;
  } catch (error) {
    console.warn('SkillSync profile sync unavailable:', error);
    return false;
  }
}

// Combine this browser's demo/sample profiles with registered students from
// the shared backend. Server records replace same-ID local copies.
async function getTeamCandidates() {
  const localMembers = getMembers();
  const token = localStorage.getItem('ss_token');
  if (!token) return localMembers;
  try {
    const response = await fetch('/api/members', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token })
    });
    if (!response.ok) return localMembers;
    const data = await response.json();
    const merged = new Map(localMembers.map(member => [member.id, member]));
    (data.members || []).forEach(member => merged.set(member.id, member));
    return [...merged.values()];
  } catch (error) {
    console.warn('Could not load shared student directory:', error);
    return localMembers;
  }
}

// ─── Session ─────────────────────────────────────────────────────────────────
function getSession() {
  return ssGet(SS_KEYS.session, null);
}

function setSession(user) {
  if (!user) {
    localStorage.removeItem(SS_KEYS.session);
    return;
  }
  const { password, ...safe } = user;
  ssSet(SS_KEYS.session, safe);
}

function requireAuth(role) {
  const session = getSession();
  if (!session) {
    window.location.href = '../login/index.html';
    return null;
  }
  if (role && session.role !== role) {
    window.location.href = session.role === 'leader' ? '../leader/dashboard.html' : '../member/dashboard.html';
    return null;
  }
  return session;
}

// ─── Projects ────────────────────────────────────────────────────────────────
function getProjects() {
  return ssGet(SS_KEYS.projects, []);
}

function getProjectsByLeader(leaderId) {
  return getProjects().filter(p => p.leaderId === leaderId);
}

function saveProject(project) {
  const projects = getProjects();
  if (project.id) {
    const idx = projects.findIndex(p => p.id === project.id);
    if (idx !== -1) {
      projects[idx] = { ...projects[idx], ...project, updatedAt: new Date().toISOString() };
      ssSet(SS_KEYS.projects, projects);
      return projects[idx];
    }
  }
  const record = {
    id: 'p' + Date.now().toString(36),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: 'open',
    ...project
  };
  projects.push(record);
  ssSet(SS_KEYS.projects, projects);
  return record;
}

function getProjectById(id) {
  return getProjects().find(p => p.id === id) || null;
}

// ─── Shortlists ──────────────────────────────────────────────────────────────
function getShortlists() {
  return ssGet(SS_KEYS.shortlists, []);
}

function saveShortlist(entry) {
  const list = getShortlists();
  const record = {
    id: 'sl' + Date.now().toString(36),
    createdAt: new Date().toISOString(),
    ...entry
  };
  list.push(record);
  ssSet(SS_KEYS.shortlists, list);
  return record;
}

function getShortlistByProject(projectId) {
  return getShortlists().filter(s => s.projectId === projectId);
}

function updateShortlistEntry(id, patch) {
  const list = getShortlists();
  const idx = list.findIndex(s => s.id === id);
  if (idx === -1) return null;
  list[idx] = { ...list[idx], ...patch };
  ssSet(SS_KEYS.shortlists, list);
  return list[idx];
}

// ─── Invitations ─────────────────────────────────────────────────────────────
function getInvitations() {
  return ssGet(SS_KEYS.invitations, []);
}

function getInvitationsForMember(memberId) {
  return getInvitations().filter(i => i.memberId === memberId);
}

function getInvitationsByLeader(leaderId) {
  return getInvitations().filter(i => i.leaderId === leaderId);
}

function createInvitation({ projectId, memberId, leaderId, role, matchScore }) {
  const existing = getInvitations().find(
    i => i.projectId === projectId && i.memberId === memberId && i.status === 'pending'
  );
  if (existing) return { error: 'Invitation already sent', invitation: existing };

  const inv = {
    id: 'inv' + Date.now().toString(36),
    projectId,
    memberId,
    leaderId,
    role,
    matchScore: matchScore || 0,
    status: 'pending',
    createdAt: new Date().toISOString(),
    respondedAt: null
  };
  const list = getInvitations();
  list.push(inv);
  ssSet(SS_KEYS.invitations, list);
  return { invitation: inv };
}

function respondInvitation(id, status) {
  // status: accepted | rejected
  const list = getInvitations();
  const idx = list.findIndex(i => i.id === id);
  if (idx === -1) return null;
  list[idx].status = status;
  list[idx].respondedAt = new Date().toISOString();
  ssSet(SS_KEYS.invitations, list);

  if (status === 'accepted') {
    const inv = list[idx];
    addTeamMember(inv.projectId, inv.memberId, inv.role, inv.leaderId);
  }
  return list[idx];
}

// ─── Teams ───────────────────────────────────────────────────────────────────
function getTeams() {
  return ssGet(SS_KEYS.teams, []);
}

function getTeamByProject(projectId) {
  return getTeams().find(t => t.projectId === projectId) || null;
}

function addTeamMember(projectId, memberId, role, leaderId) {
  let teams = getTeams();
  let team = teams.find(t => t.projectId === projectId);
  if (!team) {
    team = {
      id: 't' + Date.now().toString(36),
      projectId,
      leaderId,
      members: [],
      status: 'forming',
      createdAt: new Date().toISOString()
    };
    teams.push(team);
  }
  if (!team.members.some(m => m.memberId === memberId)) {
    team.members.push({ memberId, role, joinedAt: new Date().toISOString() });
  }
  ssSet(SS_KEYS.teams, teams);
  return team;
}

function getTeamsForMember(memberId) {
  return getTeams().filter(t => t.members.some(m => m.memberId === memberId));
}

function getTeamsForLeader(leaderId) {
  return getTeams().filter(t => t.leaderId === leaderId);
}

// Init on load
ensureSeeded();
