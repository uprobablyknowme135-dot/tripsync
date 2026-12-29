// AI assistant kit: the word-by-word reveal of a received answer (the proxy has no streaming, so the whole answer
// arrives at once and is revealed on the phone). Pure logic, unit tested.

/** Tick length in milliseconds. */
export const REVEAL_TICK_MS = 30;
/** A long answer never takes longer than this to reveal. */
export const REVEAL_MAX_MS = 2600;

/**
 * The cut positions for each tick: the text shown after tick n is text.slice(0, cuts[n]). One word per tick for short
 * answers, more per tick for long ones so the whole reveal stays under REVEAL_MAX_MS. The last cut is the full length.
 */
export function revealCuts(text: string, tickMs = REVEAL_TICK_MS, maxMs = REVEAL_MAX_MS): number[] {
  const s = String(text || '');
  if (!s) return [0];
  const ends: number[] = [];
  const re = /\S+\s*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) ends.push(m.index + m[0].length);
  if (!ends.length) return [s.length];
  const maxTicks = Math.max(1, Math.floor(maxMs / tickMs));
  const perTick = Math.max(1, Math.ceil(ends.length / maxTicks));
  const cuts: number[] = [];
  for (let i = perTick - 1; i < ends.length; i += perTick) cuts.push(ends[i]);
  if (cuts[cuts.length - 1] !== s.length) cuts.push(s.length);
  return cuts;
}

/**
 * Close Markdown markers left open by a cut ("**bol" shows as bold, an open code fence stays a code block), so the
 * partial answer never flashes raw asterisks or backticks.
 */
export function tidyPartial(text: string): string {
  let t = String(text || '');
  const fences = (t.match(/^\s*```/gm) || []).length;
  if (fences % 2 === 1) return t; // inside a code block: the parser treats it as code to the end
  const outside = t.replace(/```[\s\S]*?```/g, '');
  const ticks = (outside.match(/`/g) || []).length;
  if (ticks % 2 === 1) t += '`';
  const bold = (outside.match(/\*\*/g) || []).length;
  if (bold % 2 === 1) t = /\*\*\s*$/.test(t) ? t.replace(/\*\*\s*$/, '') : `${t}**`;
  // A link cut before its closing parenthesis shows as its label only.
  t = t.replace(/\[([^\]]*)\]\([^)]*$/, '$1').replace(/\[([^\]]*)$/, '$1');
  return t;
}
