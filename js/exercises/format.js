// Dosage formatting shared by the programme editor and the patient PDF (OPT-5): the practitioner reads
// exactly the sentence printed for the patient. Pure function, no DOM — testable under Node.

const fmtNum = (n, maxDigits = 2) => (typeof n === 'number' && isFinite(n)
  ? n.toLocaleString('fr-FR', { maximumFractionDigits: maxDigits, useGrouping: false }) : '');

const num = (v) => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : v;
  return typeof n === 'number' && isFinite(n) && n > 0 ? n : null;
};

const plural = (n, one, many) => `${fmtNum(n, 1)} ${n >= 2 ? many : one}`;

function fmtSeconds(s) {
  if (s >= 60 && s % 60 === 0) return `${fmtNum(s / 60)} min`;
  if (s > 60) return `${Math.floor(s / 60)} min ${s % 60} s`;
  return `${fmtNum(s, 1)} s`;
}

function fmtMinutes(m) {
  if (m >= 60 && m % 60 === 0) return plural(m / 60, 'heure', 'heures');
  return `${fmtNum(m, 1)} min`;
}

/**
 * Dosage -> French phrase, ex. « 3 séries de 10 répétitions — tenir 5 s — repos 30 s entre les séries —
 * 2 fois par jour — côté droit ». Returns '' when nothing is set.
 */
export function formatDosage(d) {
  d = d && typeof d === 'object' ? d : {};
  const sets = num(d.sets), reps = num(d.reps), hold = num(d.holdSec), dur = num(d.durationMin);
  const rest = num(d.restSec), perDay = num(d.perDay), perWeek = num(d.perWeek);
  const parts = [];
  const timed = dur && !reps && !hold;
  if (sets && reps) parts.push(`${plural(sets, 'série', 'séries')} de ${plural(reps, 'répétition', 'répétitions')}`);
  else if (sets && timed) parts.push(sets > 1 ? `${plural(sets, 'série', 'séries')} de ${fmtMinutes(dur)}` : fmtMinutes(dur));
  else if (sets) parts.push(plural(sets, 'série', 'séries'));
  else if (reps) parts.push(plural(reps, 'répétition', 'répétitions'));
  if (hold) parts.push(`tenir ${fmtSeconds(hold)}`);
  if (dur && !(sets && timed)) parts.push(parts.length ? `pendant ${fmtMinutes(dur)}` : fmtMinutes(dur));
  if (rest) parts.push(`repos ${fmtSeconds(rest)}${sets > 1 ? ' entre les séries' : reps > 1 ? ' entre les répétitions' : ''}`);
  if (perDay && perWeek) parts.push(`${fmtNum(perDay)} fois par jour, ${fmtNum(perWeek)} jours par semaine`);
  else if (perDay) parts.push(`${fmtNum(perDay)} fois par jour`);
  else if (perWeek) parts.push(`${fmtNum(perWeek)} fois par semaine`);
  const side = { G: 'côté gauche', D: 'côté droit', bilateral: 'des deux côtés' }[d.side];
  if (side) parts.push(side);
  return parts.join(' — ');
}
