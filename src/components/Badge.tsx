const tones = {
  rust: "bg-rust-bg text-rust",
  gold: "bg-gold-bg text-gold",
  sage: "bg-sage-bg text-sage",
  stone: "bg-stone text-stone-ink",
} as const;
export type Tone = keyof typeof tones;

export function Badge({ tone = "stone", children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={`text-xs font-semibold px-2 py-1 whitespace-nowrap ${tones[tone]}`}>{children}</span>;
}

export const cleaningTone: Record<string, Tone> = {
  scheduled: "stone", confirmed: "gold", in_progress: "gold", done: "sage", canceled: "stone",
};
export const priorityTone: Record<string, Tone> = { hitno: "rust", prije_sezone: "gold", moze_cekati: "stone" };
