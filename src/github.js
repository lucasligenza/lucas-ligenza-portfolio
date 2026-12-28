// The GitHub chip: one light for each day with public commits. GitHub is asked from the
// visitor's browser without signing in, so private work can't appear.
const DAYS = 49; let commits = null; // Newest day first.
(async () => {
  const says = $('#commits'); if (!says) return;
  const day = date => { const d = new Date(date); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
  let dates; try { dates = JSON.parse(sessionStorage.commits); } catch { /* Not saved yet. */ }
  try {
    if (!Array.isArray(dates)) {
      const since = new Date(Date.now() - DAYS * 864e5).toISOString().slice(0, 10);
      const response = await fetch(`https://api.github.com/search/commits?q=author:lucasligenza+is:public+author-date:>${since}&sort=author-date&order=desc&per_page=100`);
      if (!response.ok) return;
      dates = (await response.json()).items.map(item => item.commit.author.date);
      try { sessionStorage.commits = JSON.stringify(dates); } catch { /* Storage is optional. */ }
    }
    const counts = Array(DAYS).fill(0), today = day(Date.now()); for (const date of dates) { const ago = today - day(date); if (ago >= 0 && ago < DAYS) counts[ago] += 1; }
    const total = counts.reduce((a, b) => a + b, 0), last = counts.findIndex(Boolean); if (!total) return;
    commits = counts; redraw();
    says.textContent = `${dates.length === 100 ? 'At least 100' : total} public ${total === 1 ? 'commit' : 'commits'} in the last seven weeks. The latest was ${last === 0 ? 'today' : last === 1 ? 'yesterday' : `${last} days ago`}.`;
  } catch { /* The card reads fine without the live line. */ }
})();
