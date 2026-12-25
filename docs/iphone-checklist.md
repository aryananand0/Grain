# iPhone checklist

Written for an iPhone 15 Pro on iOS 26.6. The simulator has no real camera, sensor, heat or battery, and no iOS 26 simulator was available, so none of this has been confirmed yet. Use Settings, Device check, Measure speed, Copy report.

**Install**
- [ ] Follow the in-app steps in Safari. The icon looks right and Grain opens full screen
- [ ] It opens from black, with no white flash
- [ ] The finder touches both sides of the screen and does not move when you open light, accessories or cameras
- [ ] Header is sharp and clear of the Dynamic Island, the shutter row is clear of the home indicator, and every bottom button responds where you touch it. Repeat after force-quitting twice
- [ ] Turn on Airplane Mode, force-quit, reopen: it starts, takes a picture and edits it

**Camera**
- [ ] Preview is upright and undistorted, back and front; selfies mirror as set
- [ ] Preview still fills its frame after switching cameras five times (WebKit 330932)
- [ ] 2× and 3×, lenses, and torch: each does what its label says, or is absent
- [ ] Saved photo size with "Use the still sensor" on, then off. Note both
- [ ] Hold the phone in landscape: pictures come out the right way up, and controls stay usable
- [ ] Double, Half, Action, Booth, Wiggle, Burst (hold the shutter), Timer
- [ ] Incoming call, Control Centre, lock and unlock: the camera returns or offers Resume

**Video**
- [ ] 30 seconds with sound on a film camera and on a tape camera. The look is in the file, sound is in sync, picture is upright
- [ ] Note resolution, frame rate and file size. The second clip should be near the chosen bitrate
- [ ] Record 5 minutes. Note heat, dropped frames and battery
- [ ] Lock the phone while recording: the clip up to then is saved
- [ ] Export an imported one-minute clip while the phone is warm. It saves whole, or says it could not; it must never save a short one

**Looks**
- [ ] Portraits of two people with different skin tones, a night street, direct flash and a bright sky, each on Porto 400, Neon 800, Weekender, Festa 27 and Overdue 400. Skin looks like skin, skies keep their colour, and the saved picture matches the finder

- [ ] The same photo through D Exp (KD400, leaks and date off) in Dazz Cam and Overdue 400 on Ember 400. Repeat for FQS with Festa 27 and D FunS with Weekender
- [ ] Import an iPhone photo with strong reds and greens. With Strength at 0 it looks the same as in Photos

**Updates**
- [ ] With the older version installed and pictures in it, open the app after a new deployment. It offers Restart, and every picture, setting and made camera is still there

**Pictures**
- [ ] Import 20 photos including HEIC and a 48 MP one, plus a 4K HDR clip
- [ ] Save one, then ten together, through the share sheet into Photos
- [ ] Import a `.cube` file from Files

**Speed targets** (from the brief)
- [ ] Cached start under 1 s
- [ ] Preview at least 30 fps
- [ ] Camera switch under 100 ms
- [ ] 12 MP develop under 2 s
- [ ] 1080p recording at 30 fps
