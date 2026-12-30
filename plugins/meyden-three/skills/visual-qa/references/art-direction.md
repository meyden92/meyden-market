# Working toward a good picture

Use this when the user says the scene looks generic, cheap, plastic or not like a real game.

1. **Get references.** Real photographs of the same kind of place, and the last version the user liked. Compare with that one, not only with the previous one.
2. **Fix the views.** Three to five named cameras, same light, same renderer, pixel ratio 2. Half resolution cost points in every comparison.
3. **Name the largest gap** between reference and capture in one sentence. Work on that alone: usually scale, light and albedo first, then variety and wear, detail last.
4. **Compare blind.** Give `visual-critic` two pictures as A and B with the reference and without saying which is new. Check its findings in the picture; it mistakes objects for others.
5. **Set a limit before starting.** After three rounds without a clear step, close this place and move to what helps the whole world.

Scores vary by ±0.3 for the same picture, so a tenth means nothing. Sixteen rounds took one yard from 3 to 7.5 of 10, and the last ones cost the user more patience than they gave quality.

Show the user before and after from the same spot. A beautiful empty world still feels empty: things to do add more life than another round of polish.

*Untested:* a path-traced picture of the same scene (`three-gpu-pathtracer`) as target for the lighting, where no photograph exists.
