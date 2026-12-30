# Sixteen changes, ready to build

From motion-effects of motion-graphics-skills (Charlie Hills, MIT), told in our own words; the entrances into a new scene at
the end from HyperFrames (Apache 2.0). Seconds from the start.

All sixteen run on one clock of 8 s: **0–2.2 the change · 2.2–6.6 it stands and something small lives · 6.6–8 back** to
exactly the first picture. Inside a reel take only the change and the standing part and let it run at the length of the
sentence. To make one larger, scale the whole drawing; drawn again at another size, everything shifts.

What nearly all share: one thing changes its shape instead of two that fade; a pale outline stays where it began, so the eye
knows where it came from; the parts follow each other by a beat; real words and numbers instead of grey bars.

## A program shows what it can do

1. **Button becomes player.** The button's own outline stretches to the player by 2.2. Its word is gone in the first
   quarter, the contents come in the second half; the triangle travels to the middle and turns into two bars at 2.6. While
   it stands, the line fills and the seconds count.
2. **Search finds.** The pill opens to its full width, only then the words are typed (0.75–1.2), only then the results
   rise 14 px each (from 1.1). Opening and typing at once fight each other.
3. **Card becomes workplace.** The card grows out of its own corner by 1.4, contents wait until it is more than half open.
   The title is one and the same: it travels, it is never there twice.
4. **Tab slides to tab.** The front edge of the mark leaves first and the back edge follows, so it grows long and short
   again. A word gets brighter as it is covered. Below, title and rows change from 0.9, each 14–16 px sideways, top first.

## Numbers and lists

5. **Bars become a line.** Each bar thins to a hair from one side to the other; from 0.84 the line is drawn through the same
   heights, points jump up as it reaches them, at 1.5 the value stands over the last one. The values never change: that is
   why people believe it.
6. **One number out of many.** Four corners close around it (0–0.9), the rest darkens, from 0.7 it grows out of its true
   place and size to a large card.
7. **A stack fans out.** Every card on its own spring: the back one calm (`damping` 0.9), the front one lively (0.5), 0.05
   apart, still by 1.8.
8. **Icons swell under the hand.** Size follows the distance from the hand like a bell curve, the row stays centred, the name
   stands over the largest. While it stands, the hand goes once left and right.

## Words

9. **A picture rises inside the letters.** The word as an outline; the picture climbs inside it in 1.35, a line marks its
   edge. The second line comes out from behind a straight cut at 0.95 (`clip-path`).
10. **A word stretches.** Its foot never moves. From the middle outwards, the middle highest at 1.3. Latin letters one by
    one; Arabic as a whole word with `transform: scaleY`, or on its long stroke (ـ).
11. **A line becomes a page.** The headline parts in two halves that travel to their places and grow, the second one down
    first and then across, so they never lie on each other. Then picture (1.05), lines (1.1), card (1.2) in reading order.
12. **Shutters open.** Seven dark strips narrow to nothing one after another, the last gone at 1.7. Each has a thin light
    edge, so it is a thing and not a stripe.

## How things hang together

13. **Layers part.** Three layers of one page move apart towards one vanishing point, the back one first. Each holds real
    content, or it is three grey cards.
14. **A lens finds the line.** The page is blurred; the lens steps from row to row, and only in it the words are sharp and
    1.1 times larger.
15. **Light runs along paths.** Three lights leave the source at 0.25, 0.14 apart; each place answers when the light arrives,
    a ring and a brighter dot; from 1.75 on to the result; a second wave at 3.6.
16. **Dots become the logo.** Dots sit in even steps inside the true shape, fly there on a slight bow with a short tail, the
    nearest first, all there by 2.0. `chance(i)` for start and delay.

| Meant | Take |
|---|---|
| «look what it does» | 1, 2, 3, 4 |
| «this number» | 5, 6, or the dots of [kinds](kinds.md) |
| «several offers, choose» | 7, 8 |
| a name, a day, a title | 9, 10, 12, 16 |
| «this is how it works» | 11, 13, 14, 15 |

## From one scene into the next

A change with a cause carries the viewer along. Three to five kinds for a film; of the changes between its parts at most one
third plain cuts.

| Through | How |
|---|---|
| **a button** | the camera goes to it 0.6, it fills the picture in 0.35 with growing speed, and its colour is the ground of the next scene |
| **a thing that becomes the world** | it grows to the whole frame 0.65 while its corners go straight and all around it blurs 15 px and goes in 0.3 |
| **a thing taken along** | it stays in the picture, shrinks from 1 to 0.6 and is part of the next scene |
| **a flood of colour** | from the place that was pressed over everything, 0.4 |
| **a whip to the side** | 0.13–0.3, blur along the way, both scenes in the same direction and at the same speed |
| **speed that goes on** | the old one leaves faster and faster, 230 px in 0.32, gone after the first 30 %; the new one comes from 230 px on the other side and lands softly |
| **depth** | the old one grows to 1.2 in 0.2 and blurs, change at the strongest blur, the new one from 0.75 to 1 in 0.5. For a result that arrives both shrink: 1 to 0.8, then 1.25 to 1. One growing and the other shrinking looks like a mistake |
| **a large pointer** | 7 % of the width. It comes from outside the picture in one glide of 0.4–0.9 and never fades in; its tip lands on the thing, presses (to 0.84 in 0.1, back in 0.22), and the next change begins with that press. Then it moves aside or out. It wakes a scene that would stand still |

**One direction for the whole film.** Every ordinary change goes the same way; in Arabic the next one comes from the left, as
one turns a page. Upwards then means a conclusion, closer «deeper into this», backwards «something bigger». To and fro looks
like a mistake.
