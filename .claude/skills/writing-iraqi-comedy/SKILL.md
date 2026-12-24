---
name: writing-iraqi-comedy
description: Funny Iraqi Arabic for games - 900 ready words in eight categories, helper questions, dares, teasing lines and news headlines, the tone that makes a group of friends laugh, wording for him and for her, and fonts that have گ چ پ. Use when writing any text of an Arabic game, when lines sound formal, translated or like another dialect, when a game needs words, questions, forfeits or jokes, when گ or چ looks broken, or when names and numbers scramble a right-to-left line. Not for branching dialogue (dialogue-systems). Arabic - كلمات وأسئلة وأحكام وجمل عراقية تضحك، ولهجة صحيحة، وخط بيه گ و چ.
---

# Iraqi comedy

The game talks like the friend on the sofa who comments on everything: short, sure of himself, a little
unfair, never cruel. Every place where an app would be polite is a place for a line.

## What is here

| Path | What |
|---|---|
| `words/` | food, animals, places, home, jobs, iraqi, random (100+ each) and adult (over 50) |
| `questions/` | for each category; a row with `*` is a silly one |
| `dares.txt`, `lines.txt` | light forfeits; teasing lines and headlines by moment |
| `scripts/say.js` | `num`, `count`, `bend`, `fill`, `walk`, `clean`, `same` |
| `scripts/check.mjs` | `node check.mjs words FILE...` and `lines FILE...`: doubles, brackets, foreign words, length |
| `fonts/` | `fonts.css`, Lalezar, and Tajawal with the Iraqi letters it lacks (`scripts/extend_tajawal.py`) |

Copy files into the game. New games get new jokes; the lines here show the tone.

## What makes a line funny

1. **A thing from the house in the wrong place.** «النت راح يجيب صمون.» «بيع لنا نعالك چنك صاحب معرض
   سيارات.» Slipper, tea, samoon, generator, the roof, somebody's mother. "Network error" is not funny.
2. **Short, with the surprise last.** Up to eight words on a phone. «ركزوا، هذا الجواب مهم. أو لا.»
3. **About what just happened**, with the name of the person and what they did. The loser is teased, and
   so are the winners: «فازكم الفاصل، إنتو فاصلين أكثر منه 🤣».
4. **Serious voice for nonsense:** a court, a news bar, experts. «لجنة التحقيق تعلن النتيجة: ما ندري.»
5. **It changes.** `walk` starts with the owner's own line and goes through the list before repeating; the
   server counts, so all phones show the same joke at the same time.
6. A silly question can be answered about anything: «إذا ذبيناها من السطح، شيصير؟»

The joke is the situation. Never looks, faith, sect, origin, clothes, or somebody's family honour.
Dares work in a room and over a call, and hurt nobody.

## Words for guessing and bluffing

Everybody knows it, one or two words, up to 24 letters, and it has close neighbours in its category
(كباب، تكة، گص), or bluffing is impossible. No names of living people, no brands somebody has to know.
Adult words: embarrassing, never an act, no pictures, everybody in them grown up, and off until the
host says that all players are adults.

## Dialect

| Say | Not | Say | Not |
|---|---|---|---|
| شنو، منو، شلون، ليش | ماذا، شو، إزاي | أكو / ماكو | يوجد، في، مفيش |
| هسه، بعدين | الآن، دلوقتي، هلق | راح أروح، دا ألعب | سوف، عم بلعب |
| هواي، كلش، شوية | كثير، جداً، كتير | باوع، گول، گعد | انظر، قل، بص |
| مو، ما | ليس، مش | گدام، يم، ويه | أمام، بجانب، مع |
| هاي، هذا، اللي | هذه، الذي | «حلو لو مالح؟» | أم |

Write گ چ پ, not ك ج ب: گهوة، چاي، پردة. Digits ٠-٩ through `num`, counted words through `count`
(صوت واحد، صوتين، ٣ أصوات، ١١ صوت).

## Him, her, names

- Players choose هو or هي; never guess from a name. Write `جاوب[|ي] علي[ك|چ]` and `bend` it; about several people
  `{out} [out:فلت|فلتت]` with `fill`. Read each line in both forms, out loud.
- A Latin name turns a line around: `<bdi>` in HTML, `fill` elsewhere.

## Before shipping

Run `check.mjs` on every file. Try the longest line and word on 320 px. The owner speaks the dialect:
show the ten lines you are least sure of and take their correction as the rule.

Worked example: `alfasil/server/`, `alfasil/public/js/lines.js`.
