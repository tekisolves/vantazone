# VANTA ZONE: NPC spec, the Gatekeeper (Basalt)

Status: approved design (18 Dec 2026). Not built yet. Items marked **PROPOSED** are Claude's ideas and need a yes or no.
This NPC is the template for every NPC after it.

---

## 0. Code check (repo `next-src/src`, read 18 Dec 2026)

- **Name clash, fixed.** `mission.js` already has **THE WARDEN**, HALCYON's boss at Twisted Grove, and it saves to `localStorage.vznNextWarden`. To keep the two apart, the Gatekeeper's title is **"Keeper of the West Gate"**, not "Warden".
- **No classes.** The code is factory functions (`makeX(...)` returning an object). Agreed: stay with that.
- **Already in the code, to reuse:** `makeVitals` (hp + shield), `makePush` (Force Repulse, `PUSH.reach` 13 m), `makeBrain` (sight, hearing, cover, patrol), `safety.js` (`guard`, `report`, `finite`), `hud`, `input`, `audio`, and the mission's pool rule (no new bodies during play).
- **Missing, and needed by players too:** a shared energy bar, strain, a character profile with server save, reputation, faction heat. Each is built **once** and shared by players and NPCs, never as an NPC-only copy.
- **Saves today** are loose `localStorage` keys. The new profile module wraps them behind one adapter, so the server save can come in later without touching NPC code.

---

## 1. Character sheet

| | |
|---|---|
| Name | **Basalt** (PROPOSED), title "Keeper of the West Gate" |
| Species | Sentient tortoise humanoid. Human before Vanta |
| Build | Broad and heavy, slightly stooped, slow and deliberate. Arcane-real proportions, not cute |
| Appearance | Shell worn as armour plating, carved with faded Gate runes. Weathered City Watch coat over it. Moss green and bronze, with no red (red belongs to the hero) and no cold blue (blue belongs to the troopers). One readable silhouette: domed shell + long coat + heavy forearm guards |
| Personality | Gruff old soldier. Says little, dry humour. Tests you before he respects you. Never goofy |
| Voice | Deep, gravelly sergeant. Short sentences, long silences |
| Backstory | Veteran of the first Vanta war (PROPOSED). Saw the new powers turn on each other. Knows how the five divisions formed and why Black is feared. Does **not** know who opened the Gate, and has sworn to find out |
| Hidden layer | Everyone knows him as a gate guard. His tie to the original Gate comes out over the episodes |

---

## 2. NPC template data entry (`npc/defs/gatekeeper.js`, data only)

```js
export const GATEKEEPER = {
  id: 'gatekeeper',
  name: 'Basalt', title: 'Keeper of the West Gate',     // PROPOSED name
  tier: 'Elite',
  paths: { primary: 'Vanguard', secondary: 'Support' },
  energyType: 'TBD_DIVISION',                            // fill when the five divisions are named
  faction: 'city_watch',                                 // PROPOSED faction
  vitals: { hp: 600, shield: 200 },                      // Elite; tune in play
  energy: { max: 100, regen: 8 },                        // same bar as players
  move: { walk: 1.6, turn: 1.4 },                        // slow turner = his main weakness
  skills: ['flash_dash', 'force_repulse', 'shell_guard', 'bulwark_slam', 'iron_ward', 'field_mend'],
  spawn: { anchor: 'west_gate', offset: [12, 0, 0] },    // 12 m east of player spawn, at the entrance
  patrol: ['west_gate_l', 'west_gate_r'],                // paces between the gate pillars
  leash: 25,                                             // never chases past 25 m from his post
  teaches: ['move', 'sprint', 'energy_bar', 'strain', 'flash_dash', 'force_repulse', 'block_and_flank', 'beacons'],
  rewards: { perkPoints: 1, title: 'Recruit of the West Gate', waypoint: 'city_plaza' },   // title PROPOSED
  reactions: { warnHits: 1, hostileSecs: 20, repLossOnHostile: 10, plazaHeatCold: 50 },
  talk: 'gatekeeper',                                    // dialogue tree id
  tutorial: 'gatekeeper_tutorial',
  hooks: ['oath_find_gate_opener', 'shell_runes_match_crown', 'hates_black_energy', 'leaves_post_episode'],
};
```

### Skills (each one is a small def with a counter, shared with players)

| Skill | Cost | What it does | Counter |
|---|---|---|---|
| Flash Dash | base | Short burst dodge | Base kit |
| Force Repulse | base | Uses `makePush` | Base kit |
| Shell Guard | 6/s drain | Frontal block (about 120° arc), shell up | Flank him; Force Repulse breaks the guard |
| Bulwark Slam | 30 | Heavy Force Repulse around him (`makePush` at a higher tier), damages props | Flash Dash out during the 0.5 s wind-up |
| Iron Ward | 40 | Small defensive domain (6 m) that halves damage inside it | Stagger him or drain his energy to 0 and it collapses; Flash Dash out |
| Field Mend | 20 | Repairs an ally or a prop | Interrupt with damage |

**Strengths:** frontal defence, area control, high HP.
**Weaknesses:** slow turning and walking, flanks and back, being kited at range.

---

## 3. Dialogue tree (`talk/gatekeeper.js`)

**First meeting (tutorial not done)**
- "Another one. Stand still, let me look at you." *(pause)* "Hm. You'll do. Maybe."
  - **[Show me]** → tutorial starts
  - **[I know the drill]** → "Prove it, then. Or don't. Your funeral." → skip (see 4)
  - **[Who are you?]** → "Basalt. I keep this gate. That's all you need for now." → back to the options

**Return visits (tutorial done):** pick one line from the saved stats, rarest first.
- Took The Crown: "Heard you took The Crown. Don't let it go to your head."
- 3+ beacons: "Three beacons. Not bad, recruit."
- Many deaths since last visit: "You've been dying a lot. Block more."
- Top skill is Vanguard: "Fighting like a wall now. Good."
- Top skill is Black Arts: *(cold)* "...I know what that is. Keep it away from my gate."
- Default: "Still breathing. Good."
- Options: **[Run me through it again]** (replay) · **[About the war]** (lore drip, one line per visit) · **[Leave]**

**Strain warning** (player strain over 80% near him): "Ease off. Vanta burns the careless first."

**Hostile**
- First hit: "Do that again and see what happens."
- Second hit: "Fine." → Shell Guard up, hostile for 20 s, reputation −10
- After it ends: "We're done. Don't make me remember your face."

**Damage reaction** (area damage to gate props near him): "Mind the stone. It's older than you."
**High City Plaza heat:** "Heard what you did in the Plaza. Talk to me when you've cooled off." (talk options and rewards held back)

---

## 4. Tutorial flow (`tutorial/gatekeeper_tutorial.js`)

Runs **once per character**. Every step works on keyboard, touch and controller, and every prompt shows the binding for the device in use.

| # | Step | Player does | Done when |
|---|---|---|---|
| 1 | Meet | Talks to Basalt | Option picked |
| 2 | Move | Walks to the marker at the gate | Reaches it |
| 3 | Sprint | Sprints down the road | 15 m at sprint |
| 4 | Energy bar | Bar shown and explained in one line | Seen |
| 5 | Flash Dash | Dashes through his slow training bolts | 2 bolts dodged |
| 6 | Force Repulse | Pushes the training crates (props break: shows environment damage) | Crates hit |
| 7 | Block and flank | He raises Shell Guard: "Get round me." | Hits his side or back |
| 8 | Strain | Spams energy; he warns at 80% | Strain warning seen |
| 9 | Beacons | "Nine beacons. Take them. Start at the Plaza." | Waypoint set |
| 10 | End | Rewards given | Flag saved |

**Flags and behaviour**
- `gatekeeper_tutorial_done` (bool) is saved at step 10, **or** on skip.
- `gatekeeper_tutorial_step` (int) is saved after each step, so a dropped connection resumes there, not at the start.
- **Skip** ("I know the drill"): asks to confirm, then sets the flag and **still gives the rewards** (experienced players aren't punished).
- **Replay** ("Run me through it again"): runs the full flow again and **gives no rewards** (`rewardsGiven` stays true).
- **Returning players** with the flag set skip it automatically and get the return greeting.

---

## 5. Module design (factories, small, reused)

**Reused as they are**
- `makeVitals`: NPC hp and shield.
- `makePush`: Force Repulse and Bulwark Slam (higher `tier`).
- `safety.js` `guard` / `report`: every NPC update and talk call is wrapped, so a bad line or missing data never crashes the game.
- `hud`, `input`, `audio`: prompts, talk options, voice barks.
- Mission pool rule: NPC bodies are made at load, never during play.

**Refactored (one system, not two)**
- `makeBrain` is split into `makeSenses` (see, hear, free, reach) and `minds/hostile.js` (patrol → cover → warn → burst). Troopers and the Gatekeeper both run through `makeNPC`.
- Troopers become `npc/defs/trooper.js`.
- This is done as its own step, with the troopers tested unchanged before the Gatekeeper is added.

**New, each small and shared**

| Module | Job | Why new |
|---|---|---|
| `npc/npc.js` `makeNPC(def, deps)` | Composes vitals, energy, skills, senses, mind and talk from a def | The template every NPC uses |
| `core/energy.js` `makeEnergy` | Shared energy bar + strain | Players need it too; it doesn't exist yet |
| `skills/registry.js` + one file per skill | Skill defs with cost, cooldown and `counter` | Same skills for players and NPCs |
| `npc/minds/warden.js` | Friendly mind: post, patrol, leash, warn, timed hostility | Hostile mind doesn't cover a friendly NPC |
| `talk/talk.js` `makeTalk(tree, ctx)` | Runs a dialogue tree with stat-based lines | Every later NPC talks |
| `tutorial/tutorial.js` `makeTutorial(steps, profile)` | Step runner with resume, skip and replay | Reusable for later NPC tutorials |
| `save/profile.js` `makeProfile(adapter)` | Character profile: flags, stats, rep, rewards | Server save is established, but no code exists |
| `save/adapters/local.js` now, `server.js` later | Storage behind one interface | Swap to server with no NPC changes |
| `world/factions.js` | Reputation + City Plaza heat | Needed by reactions and later factions |

---

## 6. Save data changes (character profile)

```js
profile = {
  id, name,
  flags: {
    gatekeeper_tutorial_done: false,
    gatekeeper_tutorial_step: 0,
    gatekeeper_rewards_given: false,
  },
  stats: { beacons: [], deaths: 0, deathsSinceGatekeeper: 0, kills: 0 },
  skills: { vanguard: 0, ranger: 0, mage: 0, tech: 0, support: 0, black_arts: 0, base: 0 },
  perkPoints: 0,
  titles: [],
  rep: { city_watch: 0 },
  heat: { city_plaza: 0 },
  lore: { gatekeeper_war_lines: 0 },     // how many "About the war" lines heard
  version: 1,                            // for migrations
}
```
- The old `vznNextWarden` key is migrated into `flags` on first load.

---

## 7. Test checklist (live site, real clicks, on the low-end Android and on laptop)

- [ ] New character: tutorial starts on first talk.
- [ ] Every step completes on keyboard, touch and controller.
- [ ] Close the tab mid-tutorial: on reload it resumes at the saved step.
- [ ] Skip: confirm shown, flag set, rewards given once.
- [ ] Replay: full flow runs, no second reward.
- [ ] Returning character: no tutorial, correct stat-based greeting.
- [ ] Black Arts top skill: cold line plays.
- [ ] First hit: warning. Second hit: hostile 20 s, rep −10, then calms and returns to post.
- [ ] He never chases past 25 m.
- [ ] Every counter works: flank beats Shell Guard, Repulse breaks it, Dash escapes Slam and Ward, energy at 0 collapses Ward.
- [ ] Bulwark Slam damages props; gate damage line plays.
- [ ] High Plaza heat: cold line, rewards held back.
- [ ] Strain warning at 80%.
- [ ] Troopers behave exactly as before the refactor.
- [ ] No frame drop on the low-end phone with him on screen; no new bodies made during play.
- [ ] Missing or broken dialogue or save data: no crash, `report()` logs it.

---

## 8. Open story questions

1. What are the five divisions called, and which one is Basalt's energy?
2. Is "Basalt" the name? Is "City Watch" the faction?
3. Was he human before Vanta (as written) or always a tortoise?
4. Who fought whom in the first Vanta war, and what ended it?
5. Why is Black feared: what did it do in the war?
6. What do the runes on his shell mean, and do they really link to The Crown?
7. How does he relate to HALCYON and their Warden?
8. Which weekly episode makes him leave his post, and why?
9. Does he ever learn who opened the Gate, and what does he do then?