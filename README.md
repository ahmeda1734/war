# مسودات رسم «مافيا المحلة»

اثنعش ستايل مرسومة بالكود، وأفكار للعبة. هذا الفرع بس حتى ما تضيع المسودات لحد ما ينختار واحد، وما يدخل باللعبة.

`styles/styles-1.jpg` بيها من ١ إلى ٦، و`styles/styles-2.jpg` من ٧ إلى ١٢.

| رقم | المجلد | |
|---|---|---|
| ١ | `seventies` | سبعينات (هو اللي باللعبة هسه) |
| ٢ | `faceless` | بلا وجه |
| ٣ | `neon` | نيون |
| ٤ | `cut` | مقص |
| ٥ | `court` | ورق لعب |
| ٦ | `sumer` | سومر |
| ٧ | `suits` | بدلات |
| ٨ | `comic` | كوميك |
| ٩ | `beasts` | وحوش |
| ١٠ | `clay` | مجسمات |
| ١١ | `ghosts` | أشباح |
| ١٢ | `mahalla` | المحلة |

For developers: every folder has an `art.js` with the same interface, `face(code, { mood, marks })`, `item(kind)`,
`role(id)`, `logo()`, `PARTS` and `info`. To change the look of the game, put one in place of
`mafia-almahalla/public/js/art/look.js` on the game's branch and set `PARTS` in `shared/face.js` to its counts.
`clay`, `ghosts` and `mahalla` are finished pictures (`img/`), without moods, marks or characters.
The ideas are in `evening.md`, `return.md` and `skills.md`.
