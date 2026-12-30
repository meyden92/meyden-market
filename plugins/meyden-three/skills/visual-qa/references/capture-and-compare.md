# Repeatable captures

For projects that are checked again and again. Numbers from one village game.

- **A file of named cameras.** Every check, bug report and measurement uses the same views. Keep the camera in the URL so that a view can be reopened.
- **Switches in the URL:** one to step frame by frame, one to leave parts out (`?without=trees`).
- **A steady clock for slow machines.** Animation and temporal history then run as if at 60 fps:

```javascript
// before the app starts
let now = performance.now();
performance.now = () => now;
const next = requestAnimationFrame.bind(window);
window.requestAnimationFrame = (cb) => next(() => cb((now += 1000 / 60)));
```

- **Wait for the history.** With `traa` or `taau` capture after 30 frames.
- **Delete old captures first.** Otherwise someone judges yesterday's picture.
- **Compare by pixel** with `pixelmatch` over two folders. Two captures of the same build differed by 0.04 % in one view; find that floor for your scene, everything above it is a real change. Also compare in blocks of 8 × 8 pixels, because an average hides small faults.
- **Software WebGL:** load at 320 × 180 and enlarge the window only for the picture: 3 instead of 9 minutes. One browser at a time, each needs 4 to 8 GB.
- **Start the way a player does** at least once. Tools with their own camera skip parts of the start.
- **Walk at eye level.** From above everything was right; on the ground paths, driveways and fences were missing.
- **A report button in the game** that saves a pin, a picture, world position, nearby objects with their data source, and the camera turns "something is off there" into a case that can be checked.
