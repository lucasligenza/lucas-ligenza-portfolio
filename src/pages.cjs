// The project pages. Each part becomes a chip on its own board.
const pages = [
  {
    id: 'pondputer', logo: '/media/pondputer-logo.png', name: 'Pondputer', kind: 'Game, 2026',
    intro: 'A quiet night-time koi pond where you build a computer, starting from a single logic gate.',
    links: [{ label: 'Play Pondputer', href: 'https://pondputer.com' }],
    facts: [['51', 'levels'], ['26', 'stones to earn'], ['500+', 'unit tests'], ['5', 'chapters']],
    tags: ['TypeScript', 'Phaser', 'Vite', 'Vitest', 'Playwright'],
    parts: [
      { show: 'gates', title: 'Koi are the electricity', text: ['A channel with koi swimming in it is a 1. An empty one is a 0. You place stones, which are logic gates, dig channels between them and press Test. The koi then carry every case of the truth table through your circuit.', 'A circuit that passes becomes a stone you can use in the next level. The first stones are AND, OR and NOT. The last is a CPU running a program.'], video: { src: '/media/pondputer-adder.mp4', poster: '/media/pondputer.webp', width: 616, height: 312, alt: 'Koi carrying signals through a full adder in Pondputer' } },
      { show: 'counter', title: 'Play a small one', puzzle: true, text: ['Three puzzles in the spirit of the game, made for this page. Tap a stone to swap it, then test every case.'] },
      { show: 'registers', title: 'One simulator judges, another swims', text: ['The judge is instant and gives the same answer every time. It checks every input combination, or plays a scripted sequence when a circuit has memory. If a loop never settles, it notices and stops.', 'The other one is for watching. Each change travels down a channel at swimming speed, so you can see a carry ripple through an adder. The animation never decides whether you passed.'] },
      { show: 'route', title: 'Channels find their own way', text: ['Every channel is routed around the stones with an A* search. Bends cost a little, crossings cost more, and running alongside a different signal costs a lot.', 'The whole pond is routed again after each edit, so the search keeps its queue in flat arrays instead of creating an object for every step.'] },
      { show: 'blocks', title: 'A broken level is a broken lesson', text: ['So the levels are tested like code.'], points: ['Every level has a reference solution that must pass and must route without overlaps.', 'Daily puzzles are made from a formula, so each one can always be solved.', 'Shared links hold the whole circuit and are checked strictly before they open.', 'A browser test plays the finished build on every change.'] },
      { show: 'pixels', title: 'Drawn and played in code', text: ['The game ships no art or audio files apart from its logo. Sprites are arrays of pixels, and the sound is synthesized as you play. It installs on a phone and works offline.', 'What I would improve next: the main script is large and should be split up, and the drawing code is only covered by the browser test.'] }
    ],
    next: { label: 'Kinderverse', href: '/projects/kinderverse/', sign: 'NEXT: KINDERVERSE' }
  },
  {
    id: 'kinderverse', icon: 'kinderverse', name: 'Kinderverse', kind: 'Team prototype, 2023–2024',
    intro: 'An app for children aged four to six, where the reader chooses what happens and AI writes and draws the story.',
    links: [],
    facts: [['4', 'endings in every story'], ['3', 'characters to meet'], ['$2,500', 'prize from Nittany AI']],
    tags: ['React Native', 'Expo', 'Flask', 'GPT-4', 'DALL·E 3', 'Supabase'],
    parts: [
      { show: 'book', title: 'Make reading feel like play', text: ['We were a group of Penn State students in the Nittany AI Challenge. Children land on a map of islands, pick a character and step into a story with them.', 'Fairytale Island had three characters: a princess, a dragon and a unicorn.'] },
      { show: 'story', title: 'Every story forks', text: ['Each story grew from a character, a topic, a moral and one vocabulary word. The model returned the whole tree at once as structured data: an opening, two rounds of choices and four endings. The app could then follow the child’s choices without waiting for more text.'] },
      { show: 'demo', title: 'Try the shape of one', text: ['This short example was written for this page. The app’s stories forked in the same way.'], story: { text: 'Poppy the dragon finds a lantern glowing at the edge of the woods.', choices: [
        { group: 'first', label: 'Explore the woods', text: 'The light leads to a door in an old oak tree.', choices: [
          { group: 'oak', label: 'Knock', text: 'A family of owls opens it. They had lost their lantern, and they share their supper to say thank you.' },
          { group: 'oak', label: 'Peek through the keyhole', text: 'It is dark inside. Poppy holds the lantern up, and a hundred sleepy fireflies wake and light the whole wood.' }] },
        { group: 'first', label: 'Look for its owner', text: 'A small fox is sniffing the path, trying not to cry.', choices: [
          { group: 'fox', label: 'Give the lantern back', text: 'The fox beams. They walk home together, and the path does not seem long at all.' },
          { group: 'fox', label: 'Ask what is wrong', text: 'The fox is afraid of the dark. Poppy breathes a tiny flame into a second lantern, so they each have one.' }] }] } },
      { show: 'search', title: 'Words to keep', text: ['A word bank collected each new word with its picture, and a library kept finished stories to read again. Illustrations were generated to match each scene.'] },
      { show: 'teams', title: 'What came of it', text: ['We had a working prototype by April 2024, pitched it to industry experts and won a $2,500 prize from Nittany AI.'] }
    ],
    next: { label: 'Pondputer', href: '/projects/pondputer/', sign: 'NEXT: PONDPUTER' }
  }
];

module.exports = { pages };
