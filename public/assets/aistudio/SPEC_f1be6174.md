# SPEC: Rich Newsletters

Status: Draft v0.1 (2026-12-29) · Prefix: `RN` · Depends on: nothing for the hackathon; [shared-engine](../shared-engine/SPEC.md) afterwards · Concept: [CONCEPT.md](CONCEPT.md) · Working demo: [showpiece](../showpiece/README.md)

## 1. Purpose

Turn one Post article into a visual edition: an animated email holding the full article, and a 3D web version. The words are the article's. The visuals come from a library of reusable scenes, or are made for the story.

## 2. Scope

**In scope (hackathon):** four reusable scenes; an edition file that maps an article to scenes; filming scenes into email animations; email builds for Gmail, Apple Mail and classic Outlook; a web build; automated checks; a second edition from a different story; hosted images; a Sailthru test send to staff.

**Out of scope:** automatic scene selection, an editor's drag-and-drop screen, personalization, ads, automatic builds for every article, animated scenes in the Post's apps.

## 3. Assumptions

| ID | Assumption | Status |
|---|---|---|
| R-A1 | Animated GIFs play in Gmail | **Confirmed on desktop** (2026-12-29, real inbox). Phones not confirmed |
| R-A2 | Gmail keeps text laid over an image using a zero-height box followed by an `<img>` with `object-fit: cover` | **Confirmed on desktop**, same test |
| R-A3 | Gmail drops embedded fonts | **From public documentation.** The Gmail build uses system fonts, so a reader sees Hed Sans only if it's installed on their computer |
| R-A4 | Classic Outlook for Windows needs stills instead of animation | **From documentation.** Simulated only |
| R-A5 | Sailthru leaves the HTML alone if every `{` in the CSS is followed by a space | **From Sailthru's documentation.** No send tested |
| R-A6 | We may show article photos and embedded graphics in an email edition | **Unknown.** Needs a rights check per picture |
| R-A7 | Article text, captions and embeds can be read from the content store (engine A3) | **Unknown.** The demo reads a saved page. Its timeline was copied by hand, and one other embed could not be read |

## 4. Core design

**One scene, two outputs.** A scene is a Three.js module. The web build runs it live. The email build opens it in headless Chrome, steps it through time, captures each frame and encodes a GIF plus a still.

**An edition is data.** `edition.json` lists the article's parts in order and names the scene for each. Scene inputs that state a fact (a place, a number, a date) must point to the article text that supports it.

**The article is read, never retyped.** Text is inserted by paragraph number at build time. Templates contain no story copy.

```
Article ─► edition.json ─► scenes ─┬─► web build ────────────────► S3 + CloudFront
                                   └─► film ─► GIF + still ─► email builds ─► checks ─► review ─► Sailthru
```

**Where it runs.** On a laptop for the hackathon. Later, the film and build steps run as an ECS Fargate task in the engine's AWS account, with output in S3 behind CloudFront. The demo has only been filmed on a Mac, so 3D rendering in a container without a graphics card needs a spike (task 7).

## 5. Requirements

### 5.1 Words (`RN-TXT`)
- **RN-TXT-1** THE SYSTEM SHALL take the headline, paragraphs, captions and byline from the article source, and SHALL include every paragraph once, in the original order.
- **RN-TXT-2** WHEN a build contains any words that are neither the article's nor on the allowed list, THE SYSTEM SHALL fail the build and name them.
- **RN-TXT-3** The allowed list SHALL cover only credits, illustration notes, labels copied from Post graphics, image descriptions, navigation and legally required footer text.
- **RN-TXT-4** THE SYSTEM SHALL re-read the article immediately before a send. WHEN its text has changed since approval, THE SYSTEM SHALL block the send and ask for a rebuild.
- **RN-TXT-5** WHEN an article is withdrawn, THE SYSTEM SHALL block its edition.

### 5.2 Scenes (`RN-SCN`)
- **RN-SCN-1** THE SYSTEM SHALL provide four reusable scenes: `opening`, `route-map`, `timeline` and `big-number`.
- **RN-SCN-2** Each scene SHALL accept typed inputs and SHALL render as live web, GIF and still from the same source.
- **RN-SCN-3** Every factual input SHALL carry a reference to the paragraph, caption or graphic it comes from. WHEN the value doesn't appear there, THE SYSTEM SHALL fail the build.
- **RN-SCN-4** Distances on `route-map` SHALL be drawn to scale. The map SHALL label only places named in the article or its graphics.
- **RN-SCN-5** Editions with illustrated scenes SHALL say so in the email and on the web page.
- **RN-SCN-6** Scenes SHALL NOT flash more than three times a second. The web version SHALL honor `prefers-reduced-motion`.

### 5.3 Email build (`RN-EML`)
- **RN-EML-1** THE SYSTEM SHALL keep all article text as live text, never as part of an image.
- **RN-EML-2** The HTML SHALL stay under 90 KB. Gmail cuts messages off at 102 KB.
- **RN-EML-3** All images in one email SHALL total 3 MB or less, and the opening scene 1.2 MB or less. *(Proposed. The demo's animations are about 7.3 MB, 2.7 MB of it in the opening.)*
- **RN-EML-4** Text laid over an image SHALL stay inside it at every message width from 500 to 640 px on desktop and from 360 to 430 px on phones, in both the Post fonts and the fallback fonts.
- **RN-EML-5** Every image SHALL be served from a public HTTPS address. No edition sent to readers SHALL use attached images.
- **RN-EML-6** THE SYSTEM SHALL produce a readable result with images turned off, and stills where animation isn't supported.
- **RN-EML-7** Every edition SHALL carry the unsubscribe link and postal address (ENG-SND-5).

### 5.4 Web build (`RN-WEB`)
- **RN-WEB-1** THE SYSTEM SHALL build a web page with the same words in the same order as the email.
- **RN-WEB-2** Scenes SHALL hold 50 frames a second or better on a recent laptop. Phone targets are to be set after the first device test.
- **RN-WEB-3** WHEN WebGL isn't available, THE SYSTEM SHALL show the stills.
- **RN-WEB-4** The page SHALL point search engines to the original article as the canonical version.

### 5.5 Approval and sending (`RN-REV`)
- **RN-REV-1** An editor SHALL approve the exact build that is sent, including its pictures. Any rebuild SHALL need approval again.
- **RN-REV-2** THE SYSTEM SHALL record a rights confirmation for each photo and embedded graphic before approval.
- **RN-REV-3** During the hackathon, sends SHALL go only to the staff allowlist, and the global kill switch SHALL apply (ENG-SAFE).

## 6. Data model

```ts
type Edition = {
  editionId: string; articleId: string;        // <wpId>-<publication>, as in ENG-CNT-6
  articleHash: string;                         // text at build time, for RN-TXT-4
  parts: Part[];
  status: "draft" | "built" | "approved" | "sent" | "blocked";
  approvedBy?: string; approvedBuild?: string;
};
type Part = {
  text: TextRef[];                             // what is shown here, in order
  scene?: { type: "opening" | "route-map" | "timeline" | "big-number" | "custom";
            facts: Record<string, { value: string | number; from: TextRef }>;
            style?: Record<string, string> };  // color, camera, pace: no facts
  image?: { url: string; alt: string; rights: "confirmed" | "unknown" };
};
type TextRef = { kind: "headline" | "paragraph" | "caption" | "graphic"; index: number };
type Build = {
  buildId: string; editionId: string; createdAt: string;
  emailHtml: string; webUrl: string;
  images: { url: string; bytes: number; still: string }[];
  checks: { words: boolean; facts: boolean; size: boolean; fit: boolean; links: boolean };
};
```

## 7. What the demo already provides

Paths are in `showpiece/src/`.

| Need | Demo file | Work left |
|---|---|---|
| Article text and pictures | `article.ts` | Replace the saved page with the content adapter |
| 3D scene | `stage.ts` | Split into separate scenes with inputs |
| Web page | `page.html`, `page-client.ts`, `build.ts` | Build from `edition.json` |
| Web page copy for the proposals site | `web.ts` | None |
| Filming | `film.ts`, `rig.ts` | Run in a container; reduce sizes |
| Email layouts | `email.ts` | Build from `edition.json` |
| Word check | `check.ts` | Works for any article once the text source changes |
| Fit check | `fit.ts` | Fails today at 460 px and at 320 px with Arial Black, outside the range in RN-EML-4 |
| Picture-link check | `links.ts` | None |
| Gmail test delivery | `../email/send/gmail-inbox.gs` | Replace with a Sailthru test send |

## 8. Acceptance criteria

- **AC-RN-1** *Given* an edition with one invented sentence, *when* it is built, *then* the build fails and names the sentence.
- **AC-RN-2** *Given* two editions from different kinds of story, *then* both use the same `route-map` or `timeline` code with only `edition.json` changed.
- **AC-RN-3** *When* an edition is sent through Sailthru to staff, *then* it displays as designed in Gmail (web, iPhone, Android) and Apple Mail (Mac, iPhone), and shows readable stills in classic Outlook.
- **AC-RN-4** *Then* each email's images total 3 MB or less and its HTML is under 90 KB.
- **AC-RN-5** *When* a paragraph of the article changes after approval, *then* the send is blocked.
- **AC-RN-6** *When* images are turned off, *then* the full article can still be read.
- **AC-RN-7** *Then* the word, fact, size, fit and link checks all pass on both editions.

## 9. Tasks

1. Confirm the demo on real phones, in Apple Mail and in Outlook. Record what breaks.
2. Define `edition.json` and rebuild the demo from it.
3. Split the scene into the four reusable pieces, with inputs and fact references.
4. Bring image sizes down to the budget: fewer frames, smaller areas in motion, fewer colors.
5. Choose the second story with an editor, clear its picture rights and build it.
6. Set up public hosting for images and web versions.
7. Spike: film a scene in a container without a graphics card. If the result is too slow or looks different, keep filming on a Mac.
8. Send both editions through Sailthru to staff.
9. Later: connect the content adapter (ENG-CNT) and the review queue (ENG-REV).

## 10. Metrics

Clicks by position in the email; web scroll depth; forwards and replies; open rate on the next edition; unsubscribes; page views given up; hours per edition; share of pieces reused.

## 11. Open questions

1. Who decides that a full article in an email is worth the lost page views, and for which stories?
2. Do our photo agreements (Getty Images, AP, Shutterstock, Adobe Stock) cover email editions, cut-outs and animation?
3. Where can we host public images and a web version: nypost.com, email.nypost.com or a new address?
4. Which newsletter list would this go to, or is it a list of its own?
5. Who in the newsroom approves visuals: the story's editor, the graphics desk or the photo desk?
6. Which story should be the second edition?
