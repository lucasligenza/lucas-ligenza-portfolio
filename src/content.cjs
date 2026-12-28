// Everything the page says about work and projects, newest first.
const github = repo => ({ label: 'Source on GitHub', href: `https://github.com/lucasligenza/${repo}` });

const experience = [
  {
    id: 'ibm', icon: 'ibm', place: 'IBM', role: 'Associate AI Engineer, Client Engineering',
    from: ['2026-07', 'Jul 2026'], to: ['', 'Now'],
    text: ['I design and build agentic AI with U.S. federal clients, from the workflow they want to a working demo.'],
    points: [
      'Multi-agent systems on watsonx Orchestrate that answer questions over client documents.',
      'Prototypes built with Bob, IBM’s coding harness, using MCP integrations and plan-first workflows.',
      'Co-built the team’s portal for onboarding, services and sales enablement, and presented it to leadership.'
    ],
    tags: ['Agent orchestration', 'RAG', 'watsonx', 'MCP']
  },
  {
    id: 'penn-state', icon: 'pennstate', place: 'Penn State', role: 'B.S. Computer Science, minor in Mathematics',
    from: null, to: ['2026-05', 'Graduated May 2026'], text: []
  },
  {
    id: 'ibm-coop', icon: 'ibm', place: 'IBM', role: 'AI Engineer Co-op',
    from: ['2025-05', 'May 2025'], to: ['2026-05', 'May 2026'],
    text: ['Built generative AI prototypes for client validation, along with reusable demos and workshop material that technical sellers picked up.'],
    tags: ['watsonx.ai', 'watsonx Orchestrate', 'Open-source LLMs']
  },
  {
    id: 'hackpsu', icon: 'hackpsu', place: 'HackPSU', role: 'Co-Executive Director',
    from: ['2024-11', 'Nov 2024'], to: ['2025-12', 'Dec 2025'],
    text: ['Led Penn State’s largest student-run hackathon: nine teams across sponsorship, marketing and logistics, plus partnerships with sponsors, alumni and campus groups. I joined as an organizer in August 2023.'],
    tags: ['Leadership', 'Events', 'Partnerships']
  },
  {
    id: 'broadcom', anchor: 'project-registers', icon: 'broadcom', place: 'Broadcom', role: 'Software Engineering Intern',
    from: ['2024-05', 'May 2024'], to: ['2024-08', 'Aug 2024'],
    text: ['Built a register-management system from scratch for chip design teams, with an API connecting it to their existing tools. Parsing and changing scripts went from days to minutes.'],
    tags: ['Python', 'MySQL', 'Tkinter']
  },
  {
    id: 'nittany-ai', anchor: 'project-donors', icon: 'nittanyai', place: 'Nittany AI Alliance', role: 'Machine Learning Engineer',
    from: ['2024-02', 'Feb 2024'], to: ['2024-05', 'May 2024'],
    text: ['Built models of blood donor patterns to recommend donation sites for the American Red Cross. The work received the Advance Excellence Award.'],
    tags: ['scikit-learn', 'PyTorch', 'Azure']
  }
];

const projects = [
  {
    id: 'pondputer', play: true, logo: '/media/pondputer-logo.png', name: 'Pondputer', kind: 'Game', status: 'live',
    text: ['A quiet night-time koi pond where you build a computer from a single logic gate. Koi are the electricity: a channel with koi in it is a 1, an empty one is a 0.'],
    image: { src: '/media/pondputer.webp', width: 820, height: 466, alt: 'A full adder in Pondputer: stones joined by water channels, with koi carrying the signal.' },
    more: [
      '51 levels in five chapters, from AND, OR and NOT to a CPU running a program.',
      'Two simulators: an instant, deterministic one decides whether a circuit passes, and another moves the koi.',
      'All in-game art and audio is generated in code. Over 500 unit tests and a browser test run on every change.'
    ],
    tags: ['TypeScript', 'Phaser', 'Vite', 'Playwright'],
    links: [{ label: 'Play Pondputer', href: 'https://pondputer.com' }, { label: 'How I built it', href: '/projects/pondputer/' }]
  },
  {
    id: 'kinderverse', icon: 'kinderverse', name: 'Kinderverse', kind: 'Team prototype, 2023–2024',
    text: ['Choose-your-own-adventure stories for young children, written and illustrated by AI. Our team pitched it to industry experts and won a $2,500 prize from Nittany AI.'],
    tags: ['React Native', 'Flask', 'Generative AI'],
    links: [{ label: 'How it worked', href: '/projects/kinderverse/' }]
  },
  {
    id: 'portfolio', icon: 'monogram', name: 'This portfolio', kind: 'You are here',
    text: ['A circuit board drawn in pixels and ASCII, with no libraries. The page you are reading is plain HTML; the traces, chips and charge are painted behind it.'],
    tags: ['JavaScript', 'Canvas', 'CSS', 'Node.js'],
    links: [github('lucas-ligenza-portfolio')]
  },
  {
    id: 'github', show: 'commits', live: true, name: 'On GitHub', kind: 'Public work',
    text: ['Each light on this chip is a day, and it lights up when I push public code. Most of my work is in private repositories, so this is only part of it.'],
    links: [{ label: 'See my GitHub', href: 'https://github.com/lucasligenza' }]
  }
];

// From the resume.
const toolkit = [
  { name: 'Agentic AI', items: ['Multi-agent systems', 'Agent orchestration', 'Agentic RAG', 'MCP servers and clients', 'Tool calling', 'Context engineering', 'Human-in-the-loop design'] },
  { name: 'Agent platforms', items: ['watsonx Orchestrate and ADK (L4 certified)', 'watsonx.ai (L3)', 'IBM Bob (L3)', 'watsonx.governance', 'Claude Code', 'Codex', 'Cursor', 'Copilot'] },
  { name: 'Languages and frameworks', items: ['Python', 'TypeScript', 'JavaScript', 'Java', 'C', 'SQL', 'React', 'Next.js', 'FastAPI', 'PyTorch'] },
  { name: 'Cloud and DevOps', items: ['Docker', 'Kubernetes', 'OpenShift', 'GitHub Actions', 'PostgreSQL', 'Supabase', 'Vercel', 'IBM Cloud'] }
];

module.exports = { experience, projects, toolkit };
