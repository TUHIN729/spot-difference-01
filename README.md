# 🏮 Twin Lanterns — Spot the Difference

[![make.fun](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/TUHIN729/spot-difference-01/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/TUHIN729/spot-difference-01/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard)

A night-market spot-the-difference hunt. Two near-identical hand-painted
pictures sit side by side — **ORIGINAL** and **ALTERED** — and somewhere
between them a handful of details quietly changed: a lantern turned teal, a
cat wandered off, a sign lost a letter. Find every change before the
lanterns burn down. Wrong guesses cost 5 seconds.

## The six scenes

| # | Scene | Differences | Difficulty |
|---|-------|-------------|------------|
| 1 | Lantern Market | 7 | ★☆☆☆☆ |
| 2 | River Ferry | 8 | ★★☆☆☆ |
| 3 | Rooftop Garden | 8 | ★★☆☆☆ |
| 4 | Monsoon Street | 9 | ★★★☆☆ |
| 5 | Train Platform | 9 | ★★★★☆ |
| 6 | Observatory Hill | 10 | ★★★★★ |

Every scene is painted procedurally on canvas from the same drawing code for
both panels; the altered panel applies exactly the catalogued mutations
(colour swaps, vanished objects, sign-letter changes, a comet that was not
there before), so the pictures can never differ by anything else. All
randomness is seeded — stars, rain and lit windows are identical on both
sides and on every replay.

## How to play

- Click or tap a difference on **either** picture. A gold ring and a check
  badge mark it on both panels, and a chip at the bottom names what changed
  ("the big red lantern turned teal").
- The HUD always shows **Found X / Y**, how many are still hiding, the
  countdown with a timer bar, your score and your streak.
- Finds score 100 points, multiplied by your streak (up to ×3). A wrong
  guess flashes a red ✗, shakes the panel, resets the streak and costs
  **5 seconds**.
- **Hints:** 3 per scene. A hint pulses a ring near an unfound difference
  and costs 150 points.
- Finish a scene to earn 1–3 stars (speed + accuracy), a time bonus of
  10 points per second left, and unlock the next scene. Run out of time and
  the missed differences are revealed so you can learn the scene.
- Hovering a picture shows a 1.9× **magnifier lens** for the subtle ones.

## Controls

| Input | Action |
|-------|--------|
| Mouse / touch | Click a difference on either panel; hover for the magnifier |
| Arrow keys / WASD | Move the keyboard reticle |
| Enter / Space | Mark at the reticle |
| Tab | Switch reticle between panels |
| H | Use a hint |
| P / Esc | Pause |
| R | Restart scene |
| M | Scene select |
| 1–6 | Pick a scene |

Sound is synthesized with WebAudio (find chimes that rise with your streak,
a wrong-guess buzz, win/lose jingles) and can be muted from the HUD. No
audio or image files, no network requests — everything is drawn in code.

## Run it

```sh
node serve.ts        # then open the printed local address
```

…or serve the `game/` folder with any static file server. No build step and
no dependencies: `game/index.html` plus the ES modules under `game/src/`
(`scenes.js` painters + difference data, `render.js`, `input.js`,
`state.js`, `audio.js`, `differences.js`, `main.js`).

Campaign progress (unlocked scenes, best stars and scores) is kept in
`localStorage`.

## License

MIT — see [LICENSE](LICENSE).
