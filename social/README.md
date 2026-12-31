# Social side files (Social page, groups, chat, leaderboards)

Design decisions: `docs/social/social_design.md`. All data is DEMO until accounts and a server exist.

Load order (in index.html, all before app.js): social-data.js -> social-core.js -> social.js -> boards.js -> season-plan.js -> season.js -> quests.js -> teams.js

| File | What it is | Edit it to... |
|---|---|---|
| `social-data.js` | Config and demo data: plan limits (`TIER_LIMITS`), grace / archive days, showcase size, demo friends and crowd, demo groups and their rules, weekly board rotation (`WEEKLY`), achievement placeholders, chat lines | change limits, add a demo group or a weekly board |
| `social-core.js` | Rules and data, no screens (`window.SOC`): saved state, people, group rules (`ruleMatch`), collections, join/leave/pin/hand over/claim, plan downgrade, showcase, demo chat, leaderboard maths (`METRICS`, `rank`, weekly rotation) | change how a rule or score works |
| `social.js` | Screens: Social page, group popup (Overview / Chat / Collection / Leaderboards tabs), member popup (garage, wishlist, achievements placeholder), showcase picker, keep-groups and report popups | change what a social screen shows |
| `boards.js` | Leaderboard page (weekly, Rarest collection, Category board) and the group Leaderboards tab plus the "New leaderboard" form | change leaderboard screens |
| `season.js` | Board page: Solo and Team ranks, monthly (new cases + boosts) and weekly (themed) boards, points, upkeep, rank drops, wear, team badges, the popup with a player's scoring cars and photo check. All numbers are in `CFG` at the top. Saved under `ember.season.v2` | change season rules |
| `season-plan.js` | **What runs when**: monthly cases and boosts, weekly themes, challenges, by date, plus the rotation used for dates with no plan | schedule future boards. Check it in Board > Season demo tools > Season planner |
| `quests.js` | Solo extras: 2 personal challenges every 3 days, the 1,000-player season quest, and its rewards (boosts and lives for the next season). Numbers are in its own `CFG` | change quest size, bonuses or rewards. Quest themes are in `season-plan.js` |
| `teams.js` | Team screens: card on the Social page, team popup, create, edit, invite, chat. Who is in which team is the `T` object in season.js | change team screens |
| `social.css` | Styles for all of the above | change looks |

Touch points outside this folder: `index.html` (`#socRoot`, `#boardRoot`, the 4 script tags and the stylesheet) and `app.js` (`OVERLAYS` and the render map read `window.EMBER_SOCIAL`).
Saved on this device under `localStorage` key `ember.social.v2`. "Reset Social demo" (Social page, Demo tools) clears it.

Look: every dropdown, text box and number box shares one style defined by the tokens at the top of `ember-app/style.css` (`--ctl-*`, `--r-ctl`, `--r-box`, `--box-*`). Change those to restyle the whole app, Social included.
Showcase: leaders pick 3 to 6 cars (`SHOWCASE_MIN/MAX`); the layout keeps rows even (`.show[data-n]` in social.css). Highlights: the small boxes under each group; the choices live in `HIGHLIGHTS` (social-data.js) and each one is a `case` in `highlight()` (social-core.js).

Rule years: `relMin/relMax` = year Hot Wheels released the diecast; `carMin/carMax` = model year (from `carYear`, built by `database/scripts/car_years.py`).

## Group editor and logos
- Editor screen: `rGEdit` in `social.js` (overlay type `gedit`). Rules and member actions: `editGroup`, `setRole`, `kick`, `invite` in `social-core.js`.
- Logos: pictures in `ember-app/assets/grouplogos/` (read the README.txt there), list in `GROUP_LOGOS` in `social-data.js`.

## Teams and communities
- Team = the one group you compete with (5 to 30 members, ranks). Community = a social group with rules, collection, chat and fun boards, no rank. The code still calls communities `groups`.
- "Featured" (was "Pinned") = the community shown on your profile. The code still calls it `pins`.
- Free plan: 1 team, 1 community, create 1 of either. Numbers: `TIER_LIMITS`, `COMMUNITY_MAX` in social-data.js; `teamMin`, `teamMax`, `waitDays` in season.js.

## Points
- Rank points are a straight line from 1st place to 0 at 4/5 of the board, then negative (`win`, `lose`, `zeroAt` in season.js).
- Bronze to Diamond never reset. Champion, Grand Champion and Ultimate Champion go back to the start of Champion every 2 months (ranks marked `season:true` in season.js), for Solo and Team.
