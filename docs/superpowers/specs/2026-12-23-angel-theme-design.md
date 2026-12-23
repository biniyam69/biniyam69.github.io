# Angel theme + more music — design (addendum to the personal universe spec)

Approved by the owner in conversation on 2026-12-23 ("lets goooo").

## Intent
The owner wants seven more tracks on the Archive shelf. He also wants Massive Attack's **Angel** to play "the whole
time" as the site's theme song, with the site's animations "rhyming" with it.

## What gets built
1. **New tracks** (content/music.json). Each needs a verified YouTube id: the oEmbed title matches and the video
   allows embedding. If a track can't be verified, it falls back to a YouTube search link.
   - Yarab, Malouma: African music
   - Dream of Arrakis, Hans Zimmer: Soundtracks
   - Odysseus, Ludwig Göransson: Soundtracks
   - Cuban Links, bashfortheworld: Hip-hop
   - No Flockin, Kodak Black: Hip-hop
   - Fade Your Heart, Joy Crookes: R&B & soul
   - Angel, Massive Attack: Electronic, the theme track
   - "This Is Why" by Sara Gray isn't findable. It's left out and logged in docs/owner-questions.md.
   - New categories: **Hip-hop**, **R&B & soul**, **African music**.
   - No invented years, countries or notes.
2. **Theme playback.**
   - Browsers block sound before a user interaction, and the player's YouTube rules require the video to stay visible
     (at least 200×200) while it plays. So Angel starts on the visitor's **first tap, click or keypress anywhere**,
     including the sound toggle.
   - It **loops forever** across every world.
   - If the visitor plays another track, that track plays, and Angel comes back when it ends.
   - A visitor who has **muted** stays muted, including on later visits (persisted). Nothing ever auto-starts for them.
   - This replaces the old "sound only after a deliberate play tap" rule. It's the owner's explicit call.
3. **Beat sync ("rhyme").**
   - YouTube audio is cross-origin and can't be analysed, so sync comes from a **tempo grid**. Angel runs at
     **107.3 BPM**: Mixmeister and Traktor both measure 107.3, other sources say 107–108.
   - The grid is driven by the player's current playback time plus a per-track `beat: { bpm, offset }` in
     music.json, which the owner can tune.
   - A lazily loaded pulse engine sets `--beat` (0–1, peaks on each beat, then decays) and `--spb` (seconds per beat)
     on `:root`, and mirrors `--beat` to `window.__beat`.
   - Worlds react:
     - Entrance particles breathe
     - Lab grid glows
     - Archive record spins one turn per bar
     - Playground stickers bounce
     - Backroom bulb flickers
     - dock disc pulses
   - It runs only while a beat-tagged track plays, the tab is visible and motion is allowed. Under reduced motion,
     nothing pulses.
   - Section timings (e.g. the guitar climax) aren't reliably sourced, so the pulse is beat-only.
   - A console helper, `universe.tap()`, lets the owner tap along and print a calibrated offset.

## Constraints kept
- Zero dependencies.
- Cold load (shell + Entrance) ≤ 80,000 B. Make room by trimming comments and whitespace, not behaviour.
- Each world ≤ 40,960 B.
- The pulse engine and theme logic load lazily, after the first gesture or play.
- Lime and blue palette; no pink.
- Every loop stops when the page is hidden, the world unmounts, or it's offscreen.
- Owner-tunable data lives in content JSON.
