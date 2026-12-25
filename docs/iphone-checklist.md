# iPhone checklist

The simulator has no real camera, sensor, heat or battery. Everything here needs a physical iPhone. Note the model and iOS version, then use Settings, Device check, Measure speed, Copy report.

**Install**
- [ ] Follow the in-app steps in Safari. The icon looks right and Grain opens full screen
- [ ] Header is sharp, status bar is black, tabs sit at the bottom, and every bottom button responds where you touch it. Repeat after force-quitting twice
- [ ] Turn on Airplane Mode, force-quit, reopen: it starts, takes a picture and edits it

**Camera**
- [ ] Preview is upright and undistorted, back and front; selfies mirror as set
- [ ] Preview still fills its frame after switching cameras five times (WebKit 330932)
- [ ] 2× and 3×, lenses, and torch: each does what its label says, or is absent
- [ ] Saved photo size with "Use the still sensor" on, then off. Note both
- [ ] Hold the phone in landscape: pictures come out the right way up, and controls stay usable
- [ ] Double, Half, Booth, Wiggle, Burst (hold the shutter), Timer
- [ ] Incoming call, Control Centre, lock and unlock: the camera returns or offers Resume

**Video**
- [ ] 30 seconds with sound on a film camera and on a tape camera. The look is in the file, sound is in sync, picture is upright
- [ ] Note resolution, frame rate and file size. The second clip should be near the chosen bitrate
- [ ] Record 5 minutes. Note heat, dropped frames and battery
- [ ] Lock the phone while recording: the clip up to then is saved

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
