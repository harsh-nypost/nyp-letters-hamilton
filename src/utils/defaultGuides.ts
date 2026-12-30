import type { GlobalGuides } from '../types/newsletter.ts';

export const DEFAULT_GLOBAL_GUIDES: GlobalGuides = {
  styleGuide: `NYP RICH NEWSLETTERS — GLOBAL STYLE GUIDE
1. Core Rule ("We Present, We Don't Report" / RN-TXT):
   - The email IS the full story. There is no "read more" button replacing the reporting.
   - Headline, byline, paragraphs, quotes, and captions come from the source NYP article(s), word for word and in order.
   - Never invent headings, filler summaries, rounded figures, or quotes not present in the source text.
   - Only approved extra words: photo/graphic credits, image labels copied from Post graphics, illustration notes ("Animations are illustrations"), navigation, and required footer/unsubscribe text.

2. Story-Driven Color System (Easy on the Eyes, No Mandated Palette):
   - Colors are NOT mandated to a single fixed template. Each edition uses a calm, desaturated, eye-friendly editorial palette suited to the story's setting and mood.
   - Avoid glaring pure #000000 / #FFFFFF blocks, neon accents, or vibrating text pairings (such as bright orange on blue or yellow on red). Pair deep muted surfaces with warm off-white text (#f4f2ec) and warm paper/sand bands with soft charcoal ink (#1c2026).
   - Maintain clear role separation: backdrop (opening/sequence/footer), primaryBand (lede/big-number/split stat), accentBand (soft tinted pull quotes & highlights), paperBand (spec sheet/story/timeline), and lineColor (muted timeline & sequence markers).

3. Story-Driven Motion & Visuals:
   - Never reuse an unrelated demo's imagery or animation (e.g. ocean/drone scenes are ONLY for maritime or over-water aviation stories).
   - Choose the scene backdrop, carrier motif, and movement mechanic directly from what happens in the reporting (e.g. subway tunnel express rail, arena hardwood scoreboard run, velvet gala flashbulb spotlight, coastal highway corridor, courtroom docket, or broadsheet editorial grid).

4. Typography & Kerning:
   - Display: "Hed Sans Display", "Arial Black", Arial, sans-serif (weight 900, tight tracking -.025em to -.045em, line-height 0.93–1.03, font-kerning: none !important).
   - Body: "Hed Sans Body", "Helvetica Neue", Arial, sans-serif (400/600 weight, 1.45–1.55 line-height).
   - Big Numbers & Odometer: tabular-nums, oversized dominant scale.
   - Hanging Quotes: text-indent: -.42em on blockquotes.

5. Email & Sailthru Safety (RN-EML):
   - Keep ALL article text as live HTML text overlaid on images — never bake prose into images.
   - Never reuse the same image URL in more than one band.
   - Sailthru CSS rule: follow every opening "{" in <style> with a space (e.g. ".open { padding: 0; }").
   - HTML payload strictly under 90 KB (Gmail clips at 102 KB).
   - Always label illustrated animations explicitly and link the canonical original nypost.com article.`,

  layoutGuide: `NYP RICH NEWSLETTERS — 11-BAND STORY-ADAPTIVE LAYOUT SEQUENCE
01. Opening Scene (opening · story backdrop): Full-bleed story-matched scene with stacked nameplate, giant display headline, and "Animations are illustrations" disclosure.
02. Lede Dispatch (lede · story primary band): Reporter byline + bold display first paragraph + two-column supporting paragraphs (stacks to 1 column on mobile).
03. Full-Bleed Photo & Over-Image Deck (rail): Unique documentary photo with caption and credit.
04. Spec Sheet (sheet · story paper band): Side-by-side structured article facts (tabular labels & values) paired with bold display context.
05. Pull Quote Band (fire · story accent band): Oversized hanging-quote pull quote plus optional secondary right-aligned quote.
06. Story Spotlight (craft · story-matched animated scene): Motion unit driven by the story's own setting and mechanic with spec callouts.
07. Big-Number Band (bet · story primary band): Dominant tabular-nums figure from the article paired with context.
08. Photo Reel & Split Stat Band (reel → split): Unused story photography followed by a giant closing line.
09. Vertical Timeline (strike): Centered rail with exact-aligned circular nodes stepping through verbatim chronological beats.
10. Story Sequence / Route Map (crossing): Centered dotted rail with exact-aligned rings, flush horizontal leader bars, boxed labels, and live progress counter.
11. Ending & Legal Footer (end): Stacked nameplate, illustration disclosure, canonical link to nypost.com, and unsubscribe footer.`,

  audienceVoices: {
    'Morning Report':
      'Full verbatim NYP reporting framed with a palette and motion plan matched to the morning lead (transit, policy, markets, or city hall). Zero fluff, exact figures.',
    'Page Six':
      'Full insider reporting using evocative evening/editorial color palettes, dramatic pull quotes, and event spotlight motion derived from the story itself.',
    'California Morning Report':
      'Coastal special edition grounded in exact distances, timeline beats, and corridor-driven palettes and animations matched to each California story.',
    Sports:
      'Back-page special edition anchored by a dominant scoreboard Big-Number band, play-by-play timeline fill, and arena/field motion matched to the sport.',
  },
};
