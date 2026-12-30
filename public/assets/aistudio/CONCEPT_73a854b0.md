# CONCEPT: Rich Newsletters

> One big story, told in full and in pictures, inside the email. The words are the article's own. Everything around them moves.

## The assumption we're challenging

A newsletter is flat: a headline, a photo, two lines of text and a button to go and read the story somewhere else. We design for the button, so the email itself is never the thing worth opening.

A rich newsletter is the story. The whole article is in the email, and each part of it gets the visual it deserves: an animated opening scene, an object you can see from every side, a map you travel down as you scroll. There is no "read more", because there is nothing left to click through to.

This isn't a new look for the daily digest. It's a special edition for a story that has something to show.

## The experience

**[Open the 3D web version](demo/index.html)** and scroll. Then compare it with [the original article on nypost.com](https://nypost.com/2026/12/29/us-news/ai-weapons-expert-palmer-luckey-says-cubas-deadly-drones-could-easily-reach-us-in-withering-putdown-of-nyt-article/).

*(This is the demo we built. It uses a real Post story by Chris Bradford, published on December 29, 2026: "Cuba's deadly drones could easily reach US in withering putdown of NYT article, AI weapons expert Palmer Luckey says.")*

In the email version:

1. The email opens on a drone banking over the sea with Cuba behind it. The Post logo sits in the sky and the headline sits on the water.
2. The story starts straight away, in Post type on Post red. The article's photos run the full width.
3. When the article describes the drone, a model of it turns on a plain background.
4. When Luckey offers the bet, "$1,000,000" fills the screen behind him.
5. The Post's timeline of the strike runs down the page, with its six pictures.
6. Then a map. Havana is at the top, Key West at the bottom, and the 90 miles between them are drawn to scale. The last paragraphs of the article sit over open water, and drones fly the route beside them.
7. The article ends at Key West, and so does the email.

![An orange drone banks over blue sea with a green coastline behind it.](img/opening.webp "The opening scene, as it moves in the email. The headline is real text laid over the water.")

![An orange drone turns slowly on a teal background.](img/turntable.webp "The drone from the article, turning. It is our illustration, based on the Post's own graphic.")

![A sea map with Havana marked at the top, a dotted route running down, and article text beside it.](img/map.jpg "The start of the map. Readers scroll 90 miles, to scale, while they read the end of the article.")

The [web version](demo/index.html) of the same story goes further. The scenes are live 3D there, and the reader's scrolling flies the drone.

## The rule: we present, we don't report

The article belongs to the reporter. A rich newsletter adds pictures and movement, and no words.

- The headline, every paragraph and every caption are taken from the article, word for word and in order.
- We write no headings, summaries or rounded figures of our own.
- The only other words are credits, image labels, notes that say "this is an illustration", and the footer.
- A check runs on every build. It fails if any of the article is missing, repeated or out of order, or if there are any words that aren't the article's or on a short approved list.

**Pictures make claims too, and code can't check those.** In the demo, drones fly from Havana to Key West. The article quotes experts who disagree about how real that threat is, and a reader could take the animation as siding with one of them. An editor has to approve the visuals as well as the text.

## Three levels of rich

Not every story needs a 3D scene. The same system can work at three levels.

| Level | What the reader sees | What it takes |
|---|---|---|
| **Dressed** | The full story in Post type and color, with full-width photos and large quotes | A template. Could be automatic for any article |
| **Animated** | Ready-made moving pieces: a map route, a timeline, a big number, a turning object | An editor or designer picks pieces and fills in the facts from the article |
| **Showpiece** | A custom scene made for one story, plus a 3D web version | A designer and a developer. Reserved for the biggest stories |

The demo is a showpiece. Its pieces are what we would turn into the Animated level.

## Which stories suit it

- There's a place, an object, a sequence or a number at the center of the story.
- We own or have licensed the pictures, or can draw our own.
- It will still be worth reading a day later.
- An editor is comfortable seeing it dramatized. Stories about victims, minors or fresh tragedy are out.

## Why it matters

1. **The email becomes the product.** Readers get a finished piece of work in their inbox, not a list of links.
2. **It's something to sell.** A single-story edition has room for one sponsor, and it's a reason to subscribe.
3. **It's something to share.** People forward things they haven't seen before, and the web version gives them a link.
4. **It uses what we already pay for.** The reporting, photos, graphics and timelines exist. Today most of that work never reaches the newsletter.
5. **It lifts the other proposals.** The map, timeline and number pieces could be dropped into [Hamilton's Draft](../hamiltons-draft/CONCEPT.md) or [Follow This Story](../follow-this-story/CONCEPT.md).

These are our expectations. None of them has been tested with readers.

**What we give up:** clicks. An email that contains the whole story sends fewer people to nypost.com, so page views and the ads on them will fall for that story. That's a business decision, and it needs an owner before a real send.

## What the demo proves

The demo exists and works. The [web version](demo/index.html) is part of this site, with slightly smaller pictures and an animated picture in place of its one video. The email version isn't here, apart from the three pictures above. It lives in [`showpiece/`](../showpiece/README.md).

| Question | What we found |
|---|---|
| Can an email look like this in Gmail? | Yes, on desktop. We put it in a real work Gmail inbox. The animations played, all the pictures loaded, and nothing was cut off |
| Can the whole article fit? | Yes. All 18 paragraphs, 6 captions and the 6-part timeline are there. The code is about 30 KB, and Gmail cuts messages off at 102 KB |
| Is it fast to make? | By file timestamps, the first scene files to a working message in Gmail took a little over two hours, on the day the story ran. That was one person working with Claude Code, with no reusable parts to start from |
| Do we need new vendors? | No. It uses open-source tools and the Post's own fonts, logo and graphics |
| Can we keep our own words out of it? | Yes. The check passes on every version, and it failed as it should when we planted a made-up sentence |

**Not proven yet:**

- **Phones.** The phone layout has been checked in a simulator, not confirmed on a real device.
- **Apple Mail and Outlook.** These were simulated too. Older Outlook for Windows gets still pictures instead of animation, and plain blue sea instead of the map.
- **A real send.** Nothing has gone through Sailthru.
- **Weight.** The animations add up to about 7 MB. That's too heavy for a reader on a poor connection, and it needs to come down.
- **Reuse.** We've made one. We don't know how much of it carries over to a different kind of story.

## The technical capability

How it's made, in order:

```
Saved article: text, captions, pictures, timeline
    ▼
Beats: each part of the story is matched to a visual
    ▼
Scenes: one 3D model of the drone, sea and coastline
    ├──► Web version: the scene runs live and follows the reader's scrolling
    └──► Email version: a browser films the scene, frame by frame, into animations
    ▼
Email build: article text laid over the animations, with a fallback for each mail app
    ▼
Checks: words · size · text fits on every screen width · every picture loads
    ▼
An editor approves the pictures and the words
    ▼
Sailthru sends it
```

Four ideas make it work:

- **Film the 3D.** Mail apps won't run 3D or any other code, but they do play animated images. So we build the scene once, run it live on the web, and film it for email.
- **Keep the words as text.** The headline and paragraphs are laid over the animation as real text. They stay sharp, screen readers can read them, and they still make sense with images turned off.
- **Give each mail app the best version it can show.** Apple Mail should get the Post's fonts. Gmail gets a version with system fonts and a layout it won't break. Older Outlook gets stills.
- **Move only what moves.** On the map, each frame stores just the drones, not the whole sea. That's how a 2,150-pixel-tall animation stays under 1 MB.

### What we have and what's missing

| Capability | Status |
|---|---|
| 3D scene, live in the browser at about 60 frames a second on a laptop | Working |
| Filming scenes into email animations | Working, run by hand on a Mac |
| Email layouts for Gmail, Apple Mail and Outlook | Working for one story |
| Word check, fit check, picture-link check | Working |
| Reading an article automatically | **Missing.** The demo reads a saved copy of the page. The [shared engine](../shared-engine/SPEC.md) can supply this |
| Reusable pieces an editor can fill in | **Missing.** This is the main thing to build |
| A public home for our animations and the web version | **Missing.** The demo attaches its animations to the message, which is no good for a real send |
| Editor preview and approval | **Missing.** The shared engine's review queue can be reused |
| Sailthru test send | **Missing.** The build already writes a version meant for Sailthru's template rules |

The engineering requirements are in [SPEC.md](SPEC.md).

## Risks and how we handle them

| Risk | Guardrail |
|---|---|
| Visuals overstate or take sides | An editor approves every visual. Illustrations are labeled. Maps and charts show only facts in the article |
| Our words creep into the reporter's story | The word check blocks the build |
| The article is corrected after we build | Rebuild from the current article just before sending, and hold the send if the text has changed |
| Photo rights don't cover email or animation | Rights are checked per picture before the build. When in doubt, use our own illustration |
| Slow to load | A size budget for the whole email and a tighter one for the opening scene |
| Breaks in some mail apps | A fallback for each, and test sends to real devices before every edition |
| Motion bothers some readers | Slow movement and no flashing. The web version respects the reader's reduced-motion setting |
| Too much work per edition | Build the reusable pieces first, and keep custom scenes rare |

## How we'll measure success

- How far readers get: link clicks by position in the email, and scroll depth on the web version
- Forwards, shares and replies
- Open rate on the *next* rich edition, which shows whether people want another
- Unsubscribes compared with a normal send
- Page views given up on nypost.com compared with a normal send of a similar story
- Hours to make each edition, and how many pieces were reused

## Hackathon scope

- Turn the demo into **four reusable pieces**: opening scene, route map, timeline and big number.
- Use them to make a **second edition from a different kind of story**, such as sports or real estate. This is the real test of the idea.
- Bring the animations down to **3 MB or less**.
- Send both editions through Sailthru to staff, and check them on real phones, in Apple Mail and in Outlook.
- Staff only, with an editor approving both editions.

It doesn't need the shared engine to start, so a small team can begin at any time: one developer, one designer and part of an editor's time.

## Demo script (5 min)

1. Open a typical newsletter and the original article side by side. "This is what we send, and this is what we have."
2. Open the rich edition in Gmail on a laptop. Scroll from the opening scene to Key West without talking over it.
3. Hand round a phone with the same email.
4. Open the [web version](demo/index.html) and fly the drone by scrolling.
5. Add one made-up sentence and run the build. The word check stops it.
6. Swap in the second story and show the same map and timeline pieces filled with different facts.

Steps 1, 2, 4 and 5 can be shown today. Step 3 needs the phone check, and step 6 needs the hackathon work.

## Future

- The Dressed level, automatic, for any article a newsletter leads with
- Hamilton suggesting which parts of a story deserve a visual, and never writing the words
- A shared library of pieces that the web, app and social teams can use too
- Sponsored editions with one advertiser and matching design
- Personal touches, such as a map that starts from the reader's own city
