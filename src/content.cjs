// Everything the two paths say. Order is the order of the stops, newest first.
const github = repo => ({ label: 'Source on GitHub', href: `https://github.com/lucasligenza/${repo}` });

const experience = [
  {
    id: 'ibm', icon: 'terminal', place: 'IBM', role: 'Associate AI Engineer, Client Engineering',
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
    id: 'ibm-coop', icon: 'anvil', place: 'IBM', role: 'AI Engineer Co-op',
    from: ['2025-05', 'May 2025'], to: ['2026-05', 'May 2026'],
    text: ['Built generative AI prototypes for client validation, along with reusable demos and workshop material that technical sellers picked up.'],
    tags: ['watsonx.ai', 'watsonx Orchestrate', 'Open-source LLMs']
  },
  {
    id: 'hackpsu', icon: 'trophy', place: 'HackPSU', role: 'Co-Executive Director',
    from: ['2024-11', 'Nov 2024'], to: ['2025-12', 'Dec 2025'],
    text: ['Led Penn State’s largest student-run hackathon: nine teams across sponsorship, marketing and logistics, plus partnerships with sponsors, alumni and campus groups. I joined as an organizer in August 2023.'],
    tags: ['Leadership', 'Events', 'Partnerships']
  },
  {
    id: 'broadcom', anchor: 'project-registers', icon: 'silicon', place: 'Broadcom', role: 'Software Engineering Intern',
    from: ['2024-05', 'May 2024'], to: ['2024-08', 'Aug 2024'],
    text: ['Built a register-management system from scratch for chip design teams, with an API connecting it to their existing tools. Parsing and changing scripts went from days to minutes.'],
    tags: ['Python', 'MySQL', 'Tkinter']
  },
  {
    id: 'nittany-ai', anchor: 'project-donors', icon: 'drop', place: 'Nittany AI Alliance', role: 'Machine Learning Engineer',
    from: ['2024-02', 'Feb 2024'], to: ['2024-05', 'May 2024'],
    text: ['Built models of blood donor patterns to recommend donation sites for the American Red Cross. The work received the Advance Excellence Award.'],
    tags: ['scikit-learn', 'PyTorch', 'Azure']
  },
  {
    id: 'penn-state', icon: 'cap', place: 'Penn State', role: 'B.S. Computer Science, minor in Mathematics',
    from: null, to: ['2026-05', 'Graduated May 2026'],
    text: ['Where the path starts.'],
    tags: ['Python', 'Java', 'C', 'SQL']
  }
];

const projects = [
  {
    id: 'pondputer', icon: 'koi', name: 'Pondputer', kind: 'Game', status: 'live',
    text: ['A quiet night-time koi pond where you build a computer from a single logic gate. Koi are the electricity: a channel with koi in it is a 1, an empty one is a 0.'],
    image: { src: '/media/pondputer.webp', width: 820, height: 466, alt: 'A full adder in Pondputer: stones joined by water channels, with koi carrying the signal.' },
    more: [
      '51 levels in five chapters, from AND, OR and NOT to a CPU running a program.',
      'Two simulators: an instant, deterministic one decides whether a circuit passes, and another moves the koi.',
      'All in-game art and audio is generated in code. Over 500 unit tests and a browser test run on every change.'
    ],
    tags: ['TypeScript', 'Phaser', 'Vite', 'Playwright'],
    links: [{ label: 'Play Pondputer', href: 'https://pondputer.com' }]
  },
  {
    id: 'orbitcompute', icon: 'satellite', name: 'OrbitCompute', kind: 'Simulation',
    text: ['A 3D simulation of AI data centers in orbit. It models eclipse, solar power, batteries, heat, scheduling and ground links, then explains each decision in plain language.'],
    tags: ['Python', 'FastAPI', 'Next.js', 'Three.js'],
    links: [github('OrbitCompute')]
  },
  {
    id: 'lunaros', icon: 'moon', name: 'LunarOS', kind: 'Mission design',
    text: ['A browser workspace for exploring the Moon with NASA data, screening settlement sites, and simulating missions.'],
    video: { src: '/media/lunaros-demo.mp4', poster: '/media/lunaros-poster.jpg', label: 'LunarOS walkthrough, 2 minutes: exploring the Moon, screening settlement sites, and simulating a mission' },
    more: [
      'LRO terrain and imagery, Diviner temperature, modeled sunlight and USGS geology. Every value carries its source, and missing data stays missing.',
      'Candidate sites are ranked by terrain slope across the whole Moon and drawn on a Three.js globe.',
      'A deterministic energy model runs a mission hour by hour, and rover routes play back in time.'
    ],
    tags: ['TypeScript', 'Next.js', 'Three.js', 'Python', 'FastAPI'],
    links: [github('lunar-infra')]
  },
  {
    id: 'cache', icon: 'notes', name: 'Cache', kind: 'App',
    text: ['A note inbox for catching thoughts quickly and sorting them later, with reminders and a review queue.'],
    more: [
      'Notes go to a local queue before syncing, so nothing is lost when the network drops.',
      'The web app and the React Native app share their note, sign-in and category logic.',
      'Review gathers overdue reminders, flagged and unsorted notes, and older ones worth another look.'
    ],
    tags: ['TypeScript', 'React', 'React Native', 'Supabase'],
    links: [{ label: 'Open Cache', href: 'https://cache-gilt.vercel.app/' }, github('cache')]
  },
  {
    id: 'tap-tap-shrimp', icon: 'shrimp', name: 'Tap Tap Shrimp', kind: 'Game', status: 'live',
    text: ['A cute pixel-art clicker about farming shrimp, from one tiny tank to total chaos.'],
    tags: ['TypeScript', 'Pixel art'],
    links: [{ label: 'Play Tap Tap Shrimp', href: 'https://tap-tap-shrimp.vercel.app' }]
  },
  {
    id: 'zerolab', icon: 'chip', name: 'ZeroLab', kind: 'Learning lab', status: 'building',
    text: ['A hands-on lab in the terminal of a $15 Raspberry Pi: build a language model from scratch, write a web server by hand, and watch each step run.'],
    tags: ['Python', 'Raspberry Pi', 'Machine learning'],
    links: [github('zerolab')]
  },
  {
    id: 'kindling', icon: 'flame', name: 'Kindling', kind: 'Chrome extension', status: 'live',
    text: ['Turns web articles into an e-ink, Kindle-style reading experience. On the Chrome Web Store.'],
    tags: ['JavaScript', 'Chrome'],
    links: [github('Kindling')]
  },
  {
    id: 'usagepixels', icon: 'pixels', name: 'UsagePixels', kind: 'Hardware',
    text: ['A desk display driven by AI coding agents. A pixel pet on a 64×64 LED panel shows live usage, reset countdowns and the weather.'],
    tags: ['Python', 'Claude Code hooks', 'Pixoo64']
  },
  {
    id: 'trueroute', icon: 'pin', name: 'TrueRoute', kind: 'App',
    text: ['A route planner that ranks routes against what each driver prefers and explains why one fits, with zones you choose to avoid.'],
    tags: ['React Native', 'Expo', 'Node.js', 'Mapbox']
  },
  {
    id: 'kinderverse', icon: 'book', name: 'Kinderverse', kind: 'Team prototype, 2023–2024',
    text: ['Choose-your-own-adventure stories for young children, written and illustrated by AI. Our team pitched it to industry experts and won a $2,500 prize from Nittany AI.'],
    tags: ['React', 'Flask', 'Generative AI']
  },
  {
    id: 'portfolio', icon: 'lantern', name: 'This portfolio', kind: 'You are here',
    text: ['A pond drawn in pixels and ASCII, with no libraries. The page you are reading is plain HTML; the water, grass, koi and fire are painted behind it.'],
    tags: ['JavaScript', 'Canvas', 'CSS', 'Node.js'],
    links: [github('lucas-ligenza-portfolio')]
  }
];

const interests = [
  { icon: 'cards', name: 'Collecting cards', text: 'Baseball, hockey, basketball and football, along with Pokémon and One Piece.' },
  { icon: 'pennant', name: 'Philly, across the board', text: 'I follow Philadelphia’s teams in all four sports, so there is almost always a season on.' },
  { icon: 'terminal', name: 'Agentic AI', text: 'How agents work and how to use them well. Outside work I keep learning new topics and designing projects of my own.' },
  { icon: 'satellite', name: 'The space frontier', text: 'Space databases, the return to the Moon, and the industry that could follow.' }
];

module.exports = { experience, projects, interests };
