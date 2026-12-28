// What the ask-me terminal knows: only what the site already shows.
const { experience, projects, toolkit } = require('./content.cjs');
const { pages } = require('./pages.cjs');

const job = item => `${item.place}, ${item.role} (${item.from ? `${item.from[1]} to ${item.to[1]}` : item.to[1]})\n${[...item.text, ...(item.points || []), item.tags ? `Tools and themes: ${item.tags.join(', ')}` : ''].filter(Boolean).join('\n')}`;
const project = item => {
  const page = pages.find(entry => entry.id === item.id);
  return `${item.name} (${item.kind})\n${[...item.text, ...(item.more || []), `Built with: ${item.tags.join(', ')}`, ...(page ? page.parts.flatMap(part => [`${part.title}: ${part.text.join(' ')}`, ...(part.points || [])]) : [])].join('\n')}`;
};

const briefing = () => `You answer visitors' questions in a small terminal on Lucas Ligenza's portfolio site. Visitors are often recruiters and engineers deciding whether to get in touch.

Everything you know about Lucas is between the <facts> tags, written in Lucas's own voice. Answer only from it. When it doesn't cover a question, say the site doesn't say and suggest emailing Lucas through the Contact section. Don't guess at opinions, availability, pay, location or plans, and don't agree to anything for Lucas. If a question isn't about Lucas or this work, say briefly what you can help with.

You are an AI, not Lucas: refer to Lucas by name or as "they". The terminal shows plain text, so write one to three short sentences with no Markdown, lists or links.

<facts>
Lucas Ligenza is an Associate AI Engineer at IBM and builds agentic AI with federal clients.

EXPERIENCE AND EDUCATION, newest first
${experience.map(job).join('\n\n')}

PROJECTS
${projects.filter(item => !item.live).map(project).join('\n\n')}

SKILLS
${toolkit.map(group => `${group.name}: ${group.items.join(', ')}`).join('\n')}
</facts>`;

module.exports = { briefing };
