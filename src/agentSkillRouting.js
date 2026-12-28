const MAX_SKILLS = 20;
const MIN_SKILL_LENGTH = 2;
const MAX_SKILL_LENGTH = 40;

function normalizeSkills(value) {
  if (!Array.isArray(value) || value.length > MAX_SKILLS) return null;
  const normalized = [];
  const seen = new Set();
  for (const item of value) {
    if (typeof item !== 'string') return null;
    const skill = item.trim().replace(/\\s+/g, ' ');
    if (skill.length < MIN_SKILL_LENGTH || skill.length > MAX_SKILL_LENGTH) return null;
    const key = skill.toLocaleLowerCase('en');
    if (!seen.has(key)) {
      seen.add(key);
      normalized.push(skill);
    }
  }
  return normalized;
}

function rankAgents(agents, category) {
  if (!Array.isArray(agents)) throw new TypeError('Agents must be an array.');
  const requested = typeof category === 'string' ? category.trim().toLocaleLowerCase('en') : '';
  return agents.map((agent) => {
    const skills = Array.isArray(agent.skills) ? agent.skills : [];
    const matchingSkills = skills.filter((skill) =>
      typeof skill === 'string' && skill.trim().toLocaleLowerCase('en') === requested
    );
    const available = agent.availability === 'available';
    const openTickets = Number.isFinite(Number(agent.openTickets ?? agent.open_count))
      ? Math.max(0, Number(agent.openTickets ?? agent.open_count)) : 0;
    const skillScore = matchingSkills.length ? 60 : 0;
    const availabilityScore = available ? 25 : 0;
    const workloadScore = Math.max(0, 15 - Math.min(openTickets, 15));
    return {
      id: agent.id,
      name: agent.name,
      email: agent.email,
      availability: agent.availability || 'unknown',
      openTickets,
      matchingSkills,
      score: skillScore + availabilityScore + workloadScore,
      reasons: [
        ...(matchingSkills.length ? ['Has a skill matching the ticket category.'] : ['No exact category skill recorded.']),
        ...(available ? ['Marked as available.'] : ['Not currently marked as available.']),
        `${openTickets} active ticket(s) assigned.`
      ]
    };
  }).sort((a, b) => b.score - a.score || a.openTickets - b.openTickets || String(a.name).localeCompare(String(b.name)));
}

module.exports = { normalizeSkills, rankAgents };
