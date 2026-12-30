# Words: from speech to the list, and to captions

## Two free models

They run on the computer itself: no account, no cost, and the recording goes nowhere. Tried here on 20 s of speech with four
processors.

| Model | What it is for | Download | Time |
|---|---|---|---|
| Omnilingual 300M (Meta, Apache 2.0), `--model` | hears 1,600 languages and knows the time of every letter: needed | 279 MB | 3 s |
| Whisper Turbo (OpenAI, MIT), `--second` | writes better, without times: a second opinion | 538 MB | 9 s |

```
pip install sherpa-onnx numpy
base=https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models
curl -LO $base/sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-int8-2025-11-12.tar.bz2
curl -LO $base/sherpa-onnx-whisper-turbo.tar.bz2
```

Unpack each into a folder of its own outside the repository (of the second only the files with `int8` and `tokens` in their
names are used) and hand over the folders:

`montage.py words talk.mp4 -o edit.txt --model omni --second turbo --language ar`

## What comes out

```
# said again below: talk.mp4 | 5.80 | 8.31 | | اول شي لا تستعجلون
talk.mp4 | 9.12 | 12.02 | | اول شي لا تستعجلوا
#    or: أول شي لا تستعجلون.
```

One line for each breath, from just before its first sound to just after its last. A line marked `said again below` is an
earlier try of the next one. `or:` is what the second model heard. Beside the video lies `talk.mp4.letters.json` with the
time of every letter; the captions are timed by it, so it stays there.

## Correcting

Both models make spelling mistakes, in dialect more («احتشايلكم» for «أحچيلكم»). So every line that stays is corrected
before captions are made:

1. Read both versions of the whole list first: what the talk is about settles most words.
2. Write as the person speaks. Dialect stays dialect, with its letters (گ چ پ ڤ).
3. Names, numbers, prices, brands and every word the two models hear differently: ask, all of them in one message.
4. What whisper writes where the first model heard nothing was not said. Over silence and music it likes to write thanks for
   watching or «اشتركوا في القناة».

The spelling can change freely: the times come from the letters that still fit. A word that was not said gets a place
between its neighbours and shows up at the wrong moment, so the caption stays with what is said.

## Without a model

- **The person has the text:** put it into lines, take the times from the silences `look` prints, and look at a few moments.
  The words are then spread over each line by their length, which is close enough for short lines.
- **A translation under the voice:** the translated words stand in the line, with `captions = lines` and `caption_words = 7`.

## A file of captions for the app

Every run leaves `.montage/captions.ass` beside the edit. With `captions = lines`,
`ffmpeg -i .montage/captions.ass -c:s text captions.srt` makes the file that YouTube and others take. It helps people who cannot
hear, and search.
