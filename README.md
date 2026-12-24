# logpassport

The cut end of a tree log works like a fingerprint. Photograph a log in the forest, photograph it again at the port, and the app says **same log**, **no match** or **can't tell**.

**Try it:** https://said-17x.github.io/logpassport/

<img src="readme.png" width="280" alt="The app comparing two photos of an oak log. It says Same log and marks the matching details on both.">

*Real oak log, two phone photos taken with the phone turned. Photos: Longuetaud et al. 2025, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), cropped, with the app's marks added.*

**Status:** first working version. It does well on photos taken the same day. It is not reliable yet for logs that were muddy, cracked or sawn again in between.

```
npm install
node serve.mjs            # http://localhost:5392
node serve.mjs --phone    # also for phones on the same Wi-Fi
```

Everything runs in the browser. Photos are never uploaded. Over HTTPS or on localhost it also works offline after the first visit.

## What was measured

83 real photos of 20 log ends (oak and spruce), taken by researchers and printed in three open papers. Every photo was compared with every other one.

| Pairs of photos | Pairs | Same log | Can't tell | No match |
|---|---|---|---|---|
| Same log, same day (7 logs) | 136 | **131** | 5 | 0 |
| Same log, later or changed (11 logs) | 106 | **32** | 70 | 4 |
| Same log, end sawn off in between (2 logs) | 65 | **0** | 44 | 21 |
| Different logs (20 log ends) | 3096 | **0** | 2680 | 416 |

- **No two different logs were called the same.**
- Of the 11 logs photographed later or after a change, 6 matched. The other 5 had mud, large new cracks, new paint or a sanded end.
- **"No match" is weak evidence.** Once the end is sawn off, the pattern is gone. That is why the app doesn't say "different log".

How far to trust these numbers:

- It is a small set, and many pairs show the same few logs. It is a first check, not an accuracy figure.
- The printed photos are small, 54 to 390 pixels across the circle. This is why most different logs got "can't tell": the app only says "no match" on photos with enough detail. Full-size phone photos have not been tested.
- The circles were placed by hand. Some logs carry tags or paint, which can help a match.
- The pass marks were fixed before any real photo was scored. One rule was added after the first run. It made matching stricter (from 50 to 32 pairs in the second row).
- No tropical wood has been tested yet.

The same researchers tested their own, much larger method on 5,830 oak logs. It recognised over 99.9% of logs that had not been moved, 75% after transport, and about 3% after 5 cm had been sawn off ([paper](https://doi.org/10.1186/s13595-026-01330-0)). An older study matched logs within about 5 cm of the cut, on three trees ([paper](https://globaltimbertrackingnetwork.org/wp-content/uploads/2017/11/Schramletal_2015_Towards-the-applicability-of-biometric-wood-log-traceability-using-digital-log-end-images.pdf)).

## How it works

1. You put a circle on the wood, so that nothing behind the log counts.
2. `app/points.js` finds small details such as crack ends, knots and dark spots, and describes the pattern around each one (SIFT, Lowe 2004).
3. `app/match.js` looks for details that are alike on both logs and also sit in the same arrangement, whichever way the log is turned.
4. The score says how unlikely that is by luck. "Same log" needs less than one in a million, and must still hold with any one spot covered up, so that the same sticker on two logs does not count.

## Test it on your own wood

Open "Collect test photos" at the bottom of the page. Take 5 photos each of about 10 cut branches or logs, then save the set and run:

```
npm run test:photos -- logpassport-photos.zip
```

It says GO or NO-GO by a rule that was written down before any such photos existed.

| Command | What it does |
|---|---|
| `npm run test:papers` | the table above; fetches about 20 MB of pictures from the papers the first time |
| `npm run test:photos` | scores a set you collected |
| `npm test` | checks the code on drawn logs, which says nothing about real wood |
| `npm run test:page` | uses the pages in Chromium and WebKit at phone size, also offline (needs `npx playwright install chromium webkit`) |

## What it will not do

- Prove that a log is legal. It can only compare two pictures.
- Guess on a bad photo. It says "can't tell" and asks for another one.
- Match a log to its own stump. The two faces mirror each other, and that is not handled.

## Credits

Test photos (CC BY 4.0), by Longuetaud, Mothe, Martinetto and others: [Biomtrace](https://doi.org/10.1186/s13595-025-01276-9), [Biomtrace_extension](https://doi.org/10.1186/s13595-026-01330-0). By Longuetaud, Schraml, Mothe and others: [TreeTrace_spruce](https://doi.org/10.1186/s13595-023-01178-8). The photos are not part of this repository, apart from the picture above.

## Licence
MIT
