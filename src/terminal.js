// A small terminal. Commands move the charge around the board; anything else is a question,
// answered by api/ask.js. PLACES is written in by the build.
(() => {
  const open = $('#terminal-open'), panel = $('#terminal'), log = $('#terminal-log'), form = panel.querySelector('form'), input = form.elements.line;
  const past = []; let step = 0, before = '', waiting = false;
  function print(text, kind = '') { const line = document.createElement('p'); line.className = kind; line.textContent = text; log.append(line); log.scrollTop = log.scrollHeight; return line; }
  function offer(names) {
    const line = document.createElement('p'); line.className = 'offers';
    for (const name of names) { const button = document.createElement('button'); button.type = 'button'; button.textContent = name; button.addEventListener('click', () => run(name)); line.append(button); }
    log.append(line); log.scrollTop = log.scrollHeight;
  }
  function show() {
    panel.hidden = false; open.setAttribute('aria-expanded', 'true');
    if (!log.childElementCount) { print('Ask about Lucas’s work, or pick a command. AI writes the answers, so check anything important. Questions go to Anthropic to be answered.'); offer(['help', 'experience', 'projects', 'resume']); }
    input.focus();
  }
  function hide() { panel.hidden = true; open.setAttribute('aria-expanded', 'false'); open.focus(); }
  const leave = href => { location.href = href; };
  function visit(place) {
    const target = document.getElementById(place.id);
    if (!target) { print(`Going to ${place.label}.`); leave(`/#${place.id}`); return; }
    print(`Sending the charge to ${place.label}.`);
    target.scrollIntoView({ block: target.matches('.stop') ? 'center' : 'start' });
    if (place.page) offer([`open ${place.names[0]}`]);
  }
  const COMMANDS = {
    help() { print('Go somewhere, or ask a question in your own words.'); offer(['experience', 'projects', 'skills', 'contact', ...PLACES.filter(place => place.page).map(place => place.names[0]), 'resume', 'github', 'recruiter view', 'sound', 'pause', 'clear', 'exit']); },
    resume() { print('Opening the resume.'); leave('/Lucas-Ligenza-Resume.pdf'); },
    github() { print('Opening GitHub.'); leave('https://github.com/lucasligenza'); },
    'recruiter view'() { leave('/facts/'); },
    sound() { $('#sound').click(); print($('#sound').getAttribute('aria-pressed') === 'true' ? 'Sound is on.' : 'Sound is off.'); },
    pause() { $('#motion').click(); print($('#motion').getAttribute('aria-pressed') === 'true' ? 'Motion is paused.' : 'Motion is playing.'); },
    clear() { log.replaceChildren(); },
    exit: hide
  };
  const ALIASES = { '?': 'help', commands: 'help', ls: 'help', cv: 'resume', facts: 'recruiter view', recruiter: 'recruiter view', play: 'pause', mute: 'sound', close: 'exit', quit: 'exit' };
  const PROBLEMS = { off: 'I can’t answer questions yet, but the commands work. Try help.', busy: 'That’s a lot of questions at once. Try again in a few minutes.', failed: 'I couldn’t get an answer. Try again, or email Lucas from the Contact section.', question: 'That’s too long for me. Try a shorter question.' };
  async function ask(question) {
    if (waiting) return;
    waiting = true; const line = print('...', 'answer'); let problem = 'failed';
    try {
      const response = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, before }) }), body = await response.json().catch(() => ({}));
      if (response.ok && body.answer) { line.textContent = body.answer; before = question; problem = ''; } else problem = body.error || (response.status === 404 || response.status === 405 ? 'off' : 'failed');
    } catch { /* The message below covers it. */ }
    if (problem) line.textContent = PROBLEMS[problem] || PROBLEMS.failed;
    log.scrollTop = log.scrollHeight; waiting = false;
  }
  function run(line) {
    const said = line.trim(); if (!said) return;
    print(said, 'said'); past.push(said); step = past.length; sound.tick();
    const plain = said.toLowerCase().replace(/[.!?]+$/, '') || said, name = plain.replace(/^(?:(?:go|jump|take me) to|go|show me|show|open|cd)\s+(?:the\s+)?/, ''), command = ALIASES[name] || name;
    if (Object.hasOwn(COMMANDS, command)) return COMMANDS[command]();
    const place = PLACES.find(item => item.names.includes(name));
    if (place) return place.page && plain.startsWith('open ') ? leave(place.page) : visit(place);
    return ask(said);
  }
  open.addEventListener('click', () => panel.hidden ? show() : hide());
  $('#terminal-close').addEventListener('click', hide);
  $$('[data-terminal]').forEach(button => button.addEventListener('click', show));
  form.addEventListener('submit', event => { event.preventDefault(); const line = input.value; input.value = ''; run(line); });
  input.addEventListener('keydown', event => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault(); step = clamp(step + (event.key === 'ArrowUp' ? -1 : 1), 0, past.length); input.value = past[step] || '';
  });
  panel.addEventListener('keydown', event => { if (event.key === 'Escape') hide(); });
  addEventListener('keydown', event => { if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !event.target.closest('input, textarea, select')) { event.preventDefault(); show(); } });
})();
