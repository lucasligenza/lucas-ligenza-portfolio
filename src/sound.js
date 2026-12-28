// Quiet sounds, made as they play. Off until someone turns them on.
const sound = (() => {
  const button = $('#sound'), SCALE = [0, 3, 5, 7, 10, 12, 15]; let audio = null, out, on = false, next = 0;
  function tone(shape, from, to, level, length, wait = 0) {
    const at = audio.currentTime + wait, voice = audio.createOscillator(), gain = audio.createGain();
    voice.type = shape; voice.frequency.setValueAtTime(from, at); voice.frequency.exponentialRampToValueAtTime(to, at + length * .4);
    gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(level, at + .006); gain.gain.exponentialRampToValueAtTime(.0001, at + length);
    voice.connect(gain).connect(out); voice.start(at); voice.stop(at + length + .02);
  }
  // Several chips can wake at once on a long jump, so sounds keep a little apart and extras are dropped.
  const spaced = (gap, play) => { if (!on || audio.state !== 'running' || audio.currentTime < next) return; next = audio.currentTime + gap; play(); };
  function toggle() {
    if (!audio) { audio = new AudioContext(); out = audio.createGain(); out.gain.value = .5; const soft = audio.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 2600; out.connect(soft).connect(audio.destination); }
    on = !on; button.setAttribute('aria-pressed', String(on)); button.title = on ? 'Turn sound off' : 'Turn sound on';
    if (on) audio.resume().then(() => { next = 0; api.chip(0); }).catch(() => {}); else audio.suspend();
  }
  const api = {
    chip: i => spaced(.09, () => { const f = 110 * 2 ** (SCALE[i % SCALE.length] / 12); tone('square', 1500, 700, .05, .03); tone('triangle', f * .7, f, .3, .8, .02); tone('sine', f * 2, f * 3, .07, .55, .08); }),
    tick: () => spaced(.05, () => tone('square', 1900, 900, .035, .025)),
    lamp: lit => spaced(0, () => { tone('square', 1300, 600, .05, .03); if (lit) [440, 659, 880].forEach((f, i) => tone('triangle', f, f, .12, .5, .03 + i * .07)); }),
    sign: () => spaced(.2, () => [220, 330, 440, 660].forEach((f, i) => tone('triangle', f, f, .13, .9, i * .09)))
  };
  button.addEventListener('click', toggle);
  return api;
})();
