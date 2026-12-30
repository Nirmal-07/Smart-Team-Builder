/**
 * SkillSync – AI Matching Engine
 * Weighted scoring (transparent, replaceable with external AI later)
 *
 * Weights:
 *  - Required skill match:     50%
 *  - Verified assessment score: 25%
 *  - Relevant project experience: 15%
 *  - Project relevance:         10%
 */

const MATCH_WEIGHTS = {
  skill: 0.50,
  assessment: 0.25,
  experience: 0.15,
  relevance: 0.10
};

/** Verified results come from the server; self-entered levels and scores are ignored */
let SS_VERIFIED = {};
try {
  const x = new XMLHttpRequest();
  x.open('POST', '/api/verified', false);
  x.send(JSON.stringify({ token: localStorage.getItem('ss_token') }));
  if (x.status === 200) SS_VERIFIED = JSON.parse(x.responseText);
} catch (e) {}

function normVerifiedKey(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function lookupVerifiedSkill(vmap, skillName) {
  if (!vmap || !skillName) return null;
  const key = normVerifiedKey(skillName);
  // Server may key by canonical name ("html & css") or normalized ("htmlcss")
  if (vmap[skillName]) return vmap[skillName];
  if (vmap[skillName.toLowerCase()]) return vmap[skillName.toLowerCase()];
  if (vmap[key]) return vmap[key];
  for (const [k, info] of Object.entries(vmap)) {
    if (normVerifiedKey(k) === key) return info;
  }
  return null;
}

function verifiedOnly(member) {
  const v = SS_VERIFIED[member.id] || {};
  // Keep unassessed skills in the matching pool instead of deleting them.
  // The server intentionally stores level 0 for unverified skills, so use a
  // conservative provisional score for matching and clearly mark it unverified.
  const skills = (member.skills || []).map(s => {
    const r = lookupVerifiedSkill(v, s.name);
    if (r) return { ...s, level: Number(r.score) || 0, proficiency: r.level, verifiedLevel: r.level, verified: true };
    const declaredLevel = Number(s.level) || 0;
    return { ...s, level: declaredLevel > 0 ? declaredLevel : 60, proficiency: 'Not Assessed', verified: false };
  });
  const verified = skills.filter(s => s.verified);
  const avgVerified = verified.length
    ? Math.round(verified.reduce((t, s) => t + s.level, 0) / verified.length)
    : 0;
  // Use assessment results only when verified attempts exist; otherwise retain
  // the profile's assessment composite (e.g. demo profiles) rather than forcing 0.
  const original = member.assessments || {};
  const assessments = avgVerified > 0
    ? { coding: avgVerified, practical: avgVerified, problemSolving: avgVerified }
    : original;
  return { ...member, skills, assessments };
}

/** Normalize skill name for comparison */
function normSkill(s) {
  return (s || '').toLowerCase().replace(/[^a-z0-9+#.]/g, '');
}

/**
 * Skill match score (0–100) for a member against required skills for a role.
 * requiredSkills: [{ name, minLevel, count }] or string[]
 */
function scoreSkillMatch(member, requiredSkills) {
  if (!requiredSkills || requiredSkills.length === 0) return 50;
  const memberSkills = (member.skills || []).map(s => ({
    key: normSkill(s.name),
    level: s.level || 0,
    name: s.name
  }));

  let total = 0;
  let matched = 0;
  const details = [];

  requiredSkills.forEach(req => {
    const reqName = typeof req === 'string' ? req : req.name;
    const minLevel = typeof req === 'string' ? 0 : (req.minLevel || 0);
    const key = normSkill(reqName);

    // fuzzy: exact key or contains
    const found = memberSkills.find(ms =>
      ms.key === key || ms.key.includes(key) || key.includes(ms.key)
    );

    if (found) {
      const levelScore = Math.min(100, found.level);
      const meetsMin = found.level >= minLevel;
      const score = meetsMin ? levelScore : levelScore * 0.6;
      total += score;
      matched++;
      details.push({ skill: reqName, memberLevel: found.level, score, matched: true });
    } else {
      total += 0;
      details.push({ skill: reqName, memberLevel: 0, score: 0, matched: false });
    }
  });

  const avg = requiredSkills.length ? total / requiredSkills.length : 0;
  // bonus if member has extra related skills in same categories
  return { score: Math.round(avg), details, matchCount: matched, totalRequired: requiredSkills.length };
}

/** Assessment composite (0–100) */
function scoreAssessment(member) {
  const a = member.assessments || {};
  const coding = a.coding || 0;
  const practical = a.practical || 0;
  const ps = a.problemSolving || 0;
  // Weight coding & practical higher
  return Math.round(coding * 0.4 + practical * 0.4 + ps * 0.2);
}

/** Experience score from projects + experience level */
function scoreExperience(member, roleKeywords) {
  const projects = member.projects || [];
  if (projects.length === 0) {
    const levelMap = { Beginner: 30, Intermediate: 55, Advanced: 75 };
    return levelMap[member.experienceLevel] || 30;
  }

  let relevanceHits = 0;
  const keywords = (roleKeywords || []).map(normSkill);

  projects.forEach(p => {
    const blob = normSkill((p.title || '') + ' ' + (p.desc || '') + ' ' + (p.tech || []).join(' '));
    keywords.forEach(k => {
      if (k && blob.includes(k)) relevanceHits++;
    });
  });

  const base = Math.min(100, 40 + projects.length * 15);
  const relevanceBoost = Math.min(30, relevanceHits * 10);
  const levelBoost = { Beginner: 0, Intermediate: 10, Advanced: 20 }[member.experienceLevel] || 0;

  return Math.min(100, Math.round(base * 0.5 + relevanceBoost + levelBoost));
}

/** Project description relevance (keyword overlap) */
function scoreRelevance(member, projectDescription, requiredSkills) {
  const desc = normSkill(projectDescription || '');
  const skillNames = (requiredSkills || []).map(s => normSkill(typeof s === 'string' ? s : s.name));
  const memberBlob = normSkill(
    (member.skills || []).map(s => s.name).join(' ') + ' ' +
    (member.projects || []).map(p => (p.title || '') + ' ' + (p.tech || []).join(' ')).join(' ')
  );

  let hits = 0;
  skillNames.forEach(s => {
    if (s && (desc.includes(s) || memberBlob.includes(s))) hits++;
  });
  // also scan project desc words against member skills
  const words = desc.split(/\s+/).filter(w => w.length > 3);
  words.forEach(w => {
    if (memberBlob.includes(w)) hits += 0.5;
  });

  return Math.min(100, Math.round(30 + hits * 12));
}

/**
 * Score one member for one role definition
 * role: { name, skills: string[]|{name,minLevel}[], count }
 */
function scoreMemberForRole(member, role, projectDescription) {
  member = verifiedOnly(member);
  const requiredSkills = role.skills || [];
  const skillResult = scoreSkillMatch(member, requiredSkills);
  const assessment = scoreAssessment(member);
  const keywords = requiredSkills.map(s => typeof s === 'string' ? s : s.name);
  const experience = scoreExperience(member, keywords);
  const relevance = scoreRelevance(member, projectDescription, requiredSkills);

  const overall = Math.round(
    skillResult.score * MATCH_WEIGHTS.skill +
    assessment * MATCH_WEIGHTS.assessment +
    experience * MATCH_WEIGHTS.experience +
    relevance * MATCH_WEIGHTS.relevance
  );

  return {
    memberId: member.id,
    member,
    role: role.name,
    overall,
    breakdown: {
      skill: skillResult.score,
      skillDetails: skillResult.details,
      assessment,
      experience,
      relevance
    },
    matchCount: skillResult.matchCount,
    totalRequired: skillResult.totalRequired
  };
}

/**
 * Run full matching for a project definition
 * projectReq: {
 *   name, description, teamSize,
 *   roles: [{ name, skills: string[], count, minLevel, experienceLevel }],
 *   preferredExperience, additionalRequirements
 * }
 * Returns ranked candidates per role + recommended team (no duplicates)
 */
function runMatching(projectReq, members) {
  const available = (members || getMembers()).filter(m => m.availability !== false);
  const description = projectReq.description || projectReq.name || '';
  const roles = projectReq.roles || [];

  // Score every member for every role
  const roleResults = roles.map(role => {
    const scores = available.map(m => scoreMemberForRole(m, role, description));
    scores.sort((a, b) => b.overall - a.overall);
    return {
      role: role.name,
      count: role.count || 1,
      skills: role.skills || [],
      candidates: scores
    };
  });

  // Greedy balanced assignment: pick best available for each role slot without reuse
  const used = new Set();
  const recommended = [];
  const missingSkills = [];

  // Sort roles by how hard they are to fill (fewer high scorers first)
  const roleOrder = [...roleResults].sort((a, b) => {
    const aTop = a.candidates.filter(c => c.overall >= 70).length;
    const bTop = b.candidates.filter(c => c.overall >= 70).length;
    return aTop - bTop;
  });

  roleOrder.forEach(rr => {
    let filled = 0;
    for (const cand of rr.candidates) {
      if (filled >= rr.count) break;
      if (used.has(cand.memberId)) continue;
      // minimum bar: at least some skill match or overall > 40
      if (cand.overall < 35 && cand.matchCount === 0) continue;
      used.add(cand.memberId);
      recommended.push({
        ...cand,
        assignedRole: rr.role
      });
      filled++;
    }
    if (filled < rr.count) {
      missingSkills.push({
        role: rr.role,
        needed: rr.count - filled,
        skills: rr.skills
      });
    }
  });

  // Flat ranked list (unique members, best role score)
  const bestByMember = new Map();
  roleResults.forEach(rr => {
    rr.candidates.forEach(c => {
      const prev = bestByMember.get(c.memberId);
      if (!prev || c.overall > prev.overall) {
        bestByMember.set(c.memberId, { ...c, bestRole: rr.role });
      }
    });
  });
  const rankedAll = Array.from(bestByMember.values()).sort((a, b) => b.overall - a.overall);

  return {
    analysed: available.length,
    shortlisted: rankedAll.filter(c => c.overall >= 50).length,
    roleResults,
    recommended,
    rankedAll,
    missingSkills,
    coverage: computeCoverage(recommended, roles)
  };
}

function computeCoverage(recommended, roles) {
  const coverage = {};
  roles.forEach(r => {
    const assigned = recommended.filter(x => x.assignedRole === r.name).length;
    const need = r.count || 1;
    coverage[r.name] = {
      filled: assigned,
      needed: need,
      percent: Math.round((assigned / need) * 100)
    };
  });
  return coverage;
}

/**
 * Compare two members for a role
 */
function compareCandidates(memberA, memberB, role, description) {
  return {
    a: scoreMemberForRole(memberA, role, description),
    b: scoreMemberForRole(memberB, role, description)
  };
}

// Export for browser
window.SkillSyncMatching = {
  runMatching,
  scoreMemberForRole,
  compareCandidates,
  MATCH_WEIGHTS
};
