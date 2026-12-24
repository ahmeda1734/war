---
name: building-party-games-for-phones
description: Party games for a group of friends in one room or on a call, each on their own phone through a link - hidden roles, secret words, bluffing, voting, drawing lots, a host, a shared reveal. Covers secrets that never reach the wrong phone, screens that do not betray a role from across the room, fair dealing, a reveal at the same moment on all phones, coming back to the seat after a dark screen, a waking screen for a sleeping free server, and testing with pretend phones. Use when building or fixing a social deduction, word, quiz, drawing or voting game for 3 to 12 players. Not for 3D or action games (shipping-3d-games-by-link), deckbuilders (card-game) or hosting (deploying-web-games-render). Arabic - ألعاب الربع بالموبايلات، تصويت سري، منو برا السالفة.
---

# Party games for phones

People look at each other, not at the phone. The phone deals, keeps secrets, counts and makes the show;
the talking and laughing happen on the sofa.

## Files

| File | What |
|---|---|
| `scripts/rules.js` | who asks whom without repeats, somebody left in the middle, counting votes, the order that keeps a count exciting |
| `scripts/rooms.example.js` | rooms, seats with a secret key, one message per change, sweeping old rooms |
| `scripts/net.example.js` | the phone's side: joining by link, coming back, noticing a dead line |
| `scripts/waking.example.js` | service worker that shows our own page while a free server wakes up |
| `scripts/phones.mjs` | pretend phones for tests; `node phones.mjs URL` checks five phone shapes |

## Rules that keep it working

1. **The server is the judge.** One function `view(id)` makes everything a phone may know. A secret is not hidden
   on the phone, it is never sent.
2. **Same screen for every role:** colour, size, buttons, sound, and how long it takes. The card shows only
   while a thumb holds it.
3. **One clock.** The reveal is a list of beats with times that both sides import; the server waits, the
   phones draw. Send how long the phase has been running, never a clock time: phones disagree.
4. **A seat is an id everybody sees and a key only that phone holds** (`sessionStorage`, so two tabs are two
   players, and `localStorage` for a closed page). A second screen takes the seat over and the first one says so.
5. **Never wait forever.** A dark phone is waited for 20 s, then the round goes on and the seat stays. The
   host's crown passes on after 25 s. The host can always skip and remove somebody.
6. **It starts in a minute:** link, name, face, in. It works with two for a trial. Rules fit three lines.

## The show

Votes fall one by one and stay level (`suspense`), a drum, silence, then the name. After the reveal: who it
was, one joke about it, points. Whoever is out of the round still has something to do (throwing things,
guessing). «وحدة بعد» keeps the room, the settings and the words already used.

## Rounds stay fresh

Words do not come back until the category is empty, also in the next room (the host's phone remembers).
Rare modes have weights and a minimum distance. With five players or more nobody asks the same person two rounds in a row.

## Testing

- Whole games in Node with a pretend clock and a seeded `rng`, and a chaos run: random people press, leave,
  come back and type nonsense for thousands of steps.
- `party(url, 4)` in `phones.mjs`: play a round through the screen. `heard(phone, word)` must be **true** on a
  phone that knows the word and false on the outsider's. Without the first half the test proves nothing.
- `lose(phone, 3500)` in every phase; reload in every phase; the longest names with 12 players; `lint` on each screen.

## Traps

- iPhones kill the line in the background and it looks alive afterwards: after a nap of 3 s ask the
  server something with a 1.6 s limit, and connect again when no answer comes.
- Reading state in the page's first effect can miss a fast server: listen before the first drawing.
- Long presses open the phone's own menu: `user-select: none`, `-webkit-touch-callout: none`.
- Limit how fast a phone may talk, and check everything it sends; names and words are cleaned on the server.

Pairs with `drawing-playful-cartoon-games`, `writing-iraqi-comedy`, `making-funny-sounds-in-code`.
Worked example: `alfasil/` (`server/game.js` for the phases and `view`), live at https://alfasil-3u6y.onrender.com.
