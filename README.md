# SkillSync – Complete Platform

Smart Skill-Based Team Formation Platform

## Demo accounts

| Role | Email | Password |
|------|-------|----------|
| Team Leader | suresh.kumar@college.edu | demo123 |
| Team Leader | anita.rao@college.edu | demo123 |
| Student | arun.kumar@college.edu | demo123 |
| Student | priya.sharma@college.edu | demo123 |
| Student | karthik.r@college.edu | demo123 |
| Student | sneha.patel@college.edu | demo123 |

12 seeded student profiles with skills, assessments, and projects.

## How to run

```bash
cd SkillSync-Website
python server.py
```

Open http://localhost:8000

1. Landing page → Sign In
2. Pull the lamp cord → enter credentials
3. Redirects to Leader or Member dashboard

## Structure

```
SkillSync-Website/
├── index.html                 # Landing (unchanged design)
├── login/                     # Lamp login + roles
├── css/app.css                # Dashboard design system
├── js/
│   ├── data.js                # DB (localStorage) + seed data
│   └── matching.js            # Weighted AI matching engine
├── leader/
│   ├── dashboard.html
│   ├── projects.html
│   ├── team-builder.html      # AI Team Builder + results
│   ├── shortlist.html
│   ├── teams.html
│   └── profile.html
└── member/
    ├── dashboard.html
    ├── profile.html           # Editable skills / assessments / projects
    ├── opportunities.html
    ├── invitations.html       # Accept / decline
    └── teams.html
```

## AI Matching weights

- Required skill match: **50%**
- Verified assessment score: **25%**
- Relevant project experience: **15%**
- Project relevance: **10%**

Balanced assignment avoids duplicate people across roles and prioritizes hard-to-fill roles first.

## Features implemented

- Role-based auth & access control
- Leader: stats, projects, AI team builder, shortlist, invitations, teams
- Member: profile editing, skills, assessments, projects, invitations, teams
- Functional matching on real seeded database (not random)
- Invite flow with accept/reject → team membership
- Duplicate invitation prevention
- Filters on shortlist results
- Manual override (add/remove candidates)

Landing page and login lamp UI were not redesigned.

---
© 2026 SkillSync


## Assessment question banks
The `banks/` folder now contains 20 multiple-choice questions for each of these
8 skills at Beginner, Intermediate, and Advanced levels (24 banks / 480 questions):
Python, Java, JavaScript, HTML & CSS, React, SQL, UI/UX, and Machine Learning.

Each question line uses this format:
`question|correct option|wrong option|wrong option|wrong option`

The server reloads the question table from these bank files every time it
starts, so updated questions replace stale question rows without deleting user
accounts or assessment history. Stop and restart `python server.py` after
extracting the updated project. Any assessment that was in progress during a
restart should be started again.


## Assessment bank loading fix

The assessment loader now:
- Normalizes skill labels so `HTML/CSS`, `HTML & CSS`, and `html/css` use the same bank; it also handles `UI/UX` and `ui-ux`.
- Allows the same question text to exist in different skill/level banks. The old database-wide `UNIQUE(text)` rule silently discarded a repeated question, which caused Python Intermediate to load only 19 questions.
- Validates each bank at server startup: exactly 20 questions, four non-empty unique options per question, and a valid correct answer.
- Loads and checks all 24 banks (480 questions) and reports the total in the terminal.

The migration changes only the assessment `questions` table. Student accounts and saved assessment attempts/history are preserved. Stop the old server and start the updated project with `python server.py`. Do not delete `skillsync.db`.


## Shared student directory for AI Team Builder

Student accounts keep their existing local sign-in/profile experience, and now publish their profile to the Python server after sign-in and whenever profile details, skills, or projects are saved. The Team Leader AI Team Builder merges the 13 local demonstration profiles with registered student profiles stored in `skillsync.db`, so students using other browsers/devices can be considered too.

For cross-device discovery, students must sign in at least once after this update and save their profile/skills. Keep `skillsync.db` in the project folder; it stores assessment history and the shared profile directory.
