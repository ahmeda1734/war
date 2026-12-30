---
name: threejs-audio
description: Use when sound in a three.js scene should come from a place and fade with distance, overlap (shots, steps), stream long music or drive a picture, or when it stays silent until a tap. Not for making the sounds (`making-funny-sounds-in-code`, `composing-game-music`) or mixing them (`audio-design`). Arabic - صوت من مكانه، قريب وبعيد، يمين ويسار.
---

# three.js sound

From `threejs-audio` of CloudAI-X/threejs-skills at 9dd1234, 2026-12-23, MIT licence
(`../THREEJS-SKILLS-LICENSE`). Changed here: description, the start-up lines that repeat
`threejs-scene-setup`, and the WebGPU part, which is a page of its own.

The examples go on from the `renderer`, `scene`, `camera` and loop of `threejs-scene-setup`.
Sound does not depend on the renderer. A spectrum drawn with TSL is in [`webgpu.md`](webgpu.md).

## Quick Start

```js
const listener = new THREE.AudioListener();  // the ears: one per scene, on the camera
camera.add(listener);

const buffer = await new THREE.AudioLoader().loadAsync('sounds/engine.mp3');
const engine = new THREE.PositionalAudio(listener);
engine.setBuffer(buffer);
engine.setLoop(true);
engine.setRefDistance(2);                    // full volume up to 2 units away, then it falls off
mesh.add(engine);                            // it moves with the mesh

// Browsers keep sound off until the person touches the page
startButton.addEventListener('click', async () => {
  await listener.context.resume();
  engine.play();
});
```

Rendering updates the places of the listener and the sources, so the ordinary loop is enough.

## Global and Positional Sound

`Audio` plays at the same volume everywhere (music, interface sounds). `PositionalAudio` pans and fades with its position relative to the listener. Both share one `AudioContext`, reachable as `listener.context`.

An AudioBuffer holds the fully decoded file, so a long track costs a lot of memory. Stream music from a media element instead, and control that element rather than the Audio object: `music.setMediaElementSource(track)`, then `track.play()` (a file from another origin also needs `track.crossOrigin = "anonymous"`, or it stays silent).

## Distance and Direction

With the default inverse model the volume is `ref / (ref + rolloff * (distance - ref))`: at `refDistance` 1, a sound 10 units away plays at a tenth of its volume. Set `refDistance` to the size of the source in your scene, or sounds in a large world are barely audible.

## Overlapping Sound Effects

One Audio object plays one instance: `play()` on a sound that is already playing logs a warning and does nothing. For shots, steps or impacts, share the buffer between several objects.

## Pausing and Cleanup

Rendering stops in a hidden tab, sound does not: on `visibilitychange`, call `listener.context.suspend()` and `listener.context.resume()`.

## Common Mistakes

- `shot.play(); shot.play();` → `pool.find((sound) => !sound.isPlaying)?.play()`: a playing Audio ignores a second play(), so overlapping effects need several objects that share one buffer.
- `scene.remove(mesh)` → `engine.stop(); scene.remove(mesh)`: an attached sound keeps playing after its object is removed.
- `positional.setMaxDistance(20)` → `positional.setDistanceModel("linear"); positional.setMaxDistance(20)`: the default inverse model ignores maxDistance and never becomes silent.
