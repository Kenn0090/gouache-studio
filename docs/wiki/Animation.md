# Animation, flipbooks and sprite sheets

Switch **Paint ▾ / Animation** in the top-right corner. Animation mode shows only frames. Each frame is its own image, and you paint it with the usual tools. Your paint-mode layers wait untouched until you switch back.

## Timeline (under the canvas)

![Animation mode: the timeline under the canvas, with onion skin.](images/animation.png)
*Animation mode: the timeline under the canvas, with onion skin.*

- **Frames:** add, duplicate, delete, and drag to reorder. **,** and **.** step through frames; **Enter** plays.
- **Quick dupli…:** make many copies of the current frame in one go. Pick **4, 8, 12, 16, 24, 32 or 64**, or type any number, and choose whether they go right after this frame or at the end. One undo removes them all.
- **Tools…:** **Reverse**, **Ping-pong** (forward, then back), **Repeat…** and **Set the hold…**. They work on the frames you picked with Shift+click, or on all frames.
- **Seconds ruler:** above the frames, with a mark where each second starts. Click or drag on it to scrub through the animation.
- **Speed:** frame rate buttons for **12, 24, 30 and 60 fps**, or type any rate up to 240. Each frame has a **hold** (how many frames it lasts).
- **Tags:** Shift+click a range of frames and tag it (idle, run, attack…). A tag can **loop**, **play once** or **ping-pong**.
- **Onion skin:** earlier frames in red, later ones in green. Choose how many to show and how faint they are.
- **Preview window:** keeps playing while you paint.

## Importing frames
From the File menu:
- **Frames from a sprite sheet…:** slice it by rows × columns.
- **Frames from an image sequence…**
- **Frames from a GIF…**

## Export (File › Export sprite sheet / flipbook…)
- **Frame rate and in-betweens:** **Export at** another rate (2×, 4×, 24 to 240 fps) and choose **In-between frames**: **Off** repeats the nearest frame, **Blend** cross-fades between frames, **Motion** follows the movement so a swinging sword or a rising flame glides instead of fading. The window shows how many frames you get. GIF files can't play faster than 50 fps.
- **Live preview**, played from the sheet itself.
- **Grid:** presets (Fit, 2×2, 4×4, 8×8, 16×16) or any size, plus what to do with leftover cells.
- **Frames:** frame size (100/50/25%), padding, edge extrusion, power-of-two sizes, and tags as separate rows.
- **Data files:** JSON for Unity, Godot and Unreal, or a Godot **SpriteFrames** resource.
- **Other outputs:** a **PNG sequence** or an animated **GIF**.

Animations are saved in .gouache files. They're also stored inside PSDs exported by Gouache Studio, so they come back when you reopen them here.

Animation mode paints base colour only, so switch to Paint mode for the other maps.

## Copy and paste frames (0.98.27)

- **Pick frames:** click the first one, then **Shift+click** the last one (or right-click › **Pick all frames**).
- **Ctrl+C**, **Ctrl+X** and **Ctrl+V** then copy, cut and paste whole frames. They go straight after the current frame, or after the picked frames. Five frames copied and pasted make ten.
- **Right-click a frame** for the same commands, plus **Paste before** and **Paste into the frames from here on**, which fills frames you already have instead of adding new ones.
- **Shift+D** duplicates all the picked frames and **Delete** removes them.
- With no range picked, Ctrl+C and Ctrl+V copy and paste the picture, as before. Painting on the canvas ends the pick.

## Backgrounds and foregrounds: timeline layers (0.98.27)

A timeline layer is a row of its own under (or over) the frames. Use it for a static background, or for grass, water or clouds that move by themselves.
- **+ Layer… › Background, behind the frames** adds one and picks it: paint, and it shows behind every frame. **Foreground, in front of the frames** goes on top. **Background from the picked layer** uses a layer you already painted.
- **Click a frame** to go back to your character. **Click the row** to paint on the background again.
- **+ Drawing** adds another drawing to the row (**Copy drawing** starts from the one you see). The row then plays its drawings one after the other. **Each stays … frames** sets how slow it goes and **Loop** starts it again after the last one. The faint boxes are the repeats.
- **▲ ▼** change what is in front of what, past the frames too. The eye hides the row, and opacity and blend mode in the Layers panel go for the whole row. **×** deletes it.
- New frames get the background by themselves, and always a layer of their own to draw on. The onion skin leaves the background out, so you see your last drawing on top of it. While you paint on a row, the onion skin shows that row's other drawings.
- Exports include timeline layers. Hide a row with its eye to leave it out.

## Frame shortcuts
- **Ctrl+D** deselect (Reselect is in the Select menu here)
- **Ctrl+Shift+D** or **Ctrl+F** new blank frame after this one, **Shift+D** duplicate the frame, **Delete** removes the frame (when nothing is selected)
- **,** and **.** step to the previous and next frame
- **Space** plays and stops (hold Space and drag to pan, as before)
- **Ctrl+Shift+Left/Right** moves the frame earlier or later

## Effects and keyframes

Under the frames is the **Effects** area. Pick **+ Effect ▾** to open the effect picker: the effects are in sections down the left (Animated, Adjust, Blurs, Distort, Artistic, Photo and print, Patterns, Tiling), with a search box on top. Click a section, then the effect (Radial blur, Warp, Distort, Noise, Colour ramp, Halftone, Glass and the rest). The effect sits over every frame. Press the **◆** next to a slider to set a keyframe on the current frame; do it on another frame with a different value and the slider moves by itself in between. Choose how it moves (Linear, Ease in, Ease out, Ease in-out, Hold) with **New keys**. The diamonds on the strip show the keys. Exports use the effects as you see them.

**Erode / Dissolve and Glow** are in the effect list too. Animate Dissolve's Amount from 0 to 100% to make something burn or erode away. **Quick dupli** can step an effect: pick the effect and a slider, and it moves from the first value to the last across the copies.

## Sweep an effect across the frames (0.98.24)

Pick an effect under the frames and press **Sweep…** (next to *New keys*). Choose the **Slider**, the value it goes **From** and **to**, and the **Frames** it runs over (the whole animation to start with).
- **Moves:** **Start to end**, or **There and back** (for example blur in, then out). **Times** repeats it.
- **Speed:** **Steady**, **Slow start**, **Slow end**, **Slow at both ends**, or **My curve**: drag the two dots on the graph.
- The graph shows the value on every frame; click it to see that frame. **▶ Play** plays the animation with the sweep. The canvas shows the sweep while the window is open; **Cancel** puts things back.
- **Make keyframes** writes ordinary keyframes, so you can still change any of them on its own afterwards. Keys outside the chosen frames are kept.

## Move a layer across frames (0.98.24)

**Tools… › Move a layer across frames…** moves, turns, sizes and fades the picked layer over the frames, so you don't have to place it by hand on each one.
- Set the **Start** and **End**: **Move x / y** (pixels), **Turn °**, **Size %** and **Opacity %**. Drag the picture in the preview to set where it ends (or, with *Dragging moves: the start*, where it begins). The dots show its path.
- **Frames**, **Moves** (start to end, or there and back), **Times** and **Speed** work as in the effect sweep. It turns and sizes around **the middle of the layer** or **the middle of the canvas**.
- If the end frame is past the last frame, the missing frames are added as copies of the last one.
- Every frame in the range gets its own copy of the layer, placed for that frame. One **Undo** takes it all back. The layer must sit straight in the frame (not inside a folder).

## Make a loop seamless (0.98.24)

**Tools… › Make loop seamless…** (also in the **VFX…** menu) blends the end of the animation into its start so the loop has no jump. It works on the frames you picked with Shift+click, or all of them.
- **Overlap** (smoothest): the first frames fade in from the last ones, and those last frames are removed, so the animation gets shorter.
- **Fade into the first frame** keeps the number of frames: the last frames fade towards the first.
- **Frames to blend** and **Fade** (steady, or slow at both ends). The meter shows how big the jump from the last frame to the first is now and after the fix, and the window plays the seam over and over.
- Blended frames become one **Loop blend** layer. Tick **Keep the old layers in a hidden folder** to keep a copy of the layers they had.

## Lit sprites: normal maps for every frame (0.98.24)

**Tools… › Lit sprites (normal maps)…** makes a normal map for each frame, so the sprite reacts to lights in the game (Unity's *Sprite-Lit* with a `_NormalMap` secondary texture, Godot's *CanvasTexture* normal, Unreal Paper2D lit sprites).
- **Edge rounding** and **Rounded shape** give the sprite a rounded, pillow-like form from its outline. **Detail from brightness** and **Detail softness** add the small bumps from the picture's light and dark parts; **Dark parts stick out** turns that round.
- **Engine:** **Green up** for Unity and Godot, **Green down** for Unreal.
- The preview lights the frame with a light that follows the mouse. **Show** switches to the normal map or the plain colour, **Ambient** sets how dark the unlit side is, and **▶ Play** plays the frames.
- **Save normal maps (PNG frames)** saves one normal map per frame. Or tick **Normal-map sheet (lit sprites)** in *File › Export sprite sheet*: it saves a matching `_n.png` sheet with the same layout next to the colour sheet.

## VFX menu

The **VFX…** menu on the timeline has generators for **Fire**, **Smoke**, **Sparks**, **Explosion**, **Lightning**, **Magic orb**, **Shockwave**, **Rain**, **Snow**, **Blood splat**, **Ripples**, **Slash**, **Impact burst**, **Dust puff**, **Energy beam**, **Bubbles**, **Portal**, **Sparkles** and **Muzzle flash**. The looping ones make frames that loop exactly; Explosion, Shockwave, Blood splat, Slash, Impact burst, Dust puff and Muzzle flash play once. Choose the number of frames, the colours (or pick your own two), and the sliders for that effect (size, turbulence, strength, speed, width, height, lean or wind, amount, softness, glow, flicker and more), with a live preview. Tick **Shape it with the painted frame** to have fire or smoke rise from your own drawing. **Spin this frame** turns the current picture a full circle over the frames you choose. **Make loop seamless** fades the last frames into the first so there is no jump. **Cut this frame into a grid** slices a sheet into frames.

Keyframes on an effect stay on the frames they belong to when you add, delete, duplicate or move frames.

**Muzzle flash** makes a short burst with irregular flame tongues and moving sparks. Choose **Directional flash**, **Outward burst** (flames and sparks radiate from the centre), or **Front-facing flash** (a compact burst viewed towards the barrel). Start with a **Preset**, then adjust **Reach / Burst radius**, **Flame spread**, **Flame breakup**, **Sparks**, **Flash duration** and **Smoke trail**. Smoke is optional and lingers after the bright gas fades. Rotation changes the direction or turns the radial pattern. The last frame is transparent. Export through the usual sprite sheet or PNG sequence options.

## VFX gallery and larger controls

Use **VFX gallery…** to browse effects, hover over a tile to play its preview, then select it to edit colours, size and animation. Anime and Stylized sections each offer an explosion, impact and smoke. Explosions and impacts end transparent; smoke loops.

Drag the top edge of the timeline to make it taller. Frame thumbnails occupy a separate row above the Effects panel. The effect list and key tracks remain on the left, with amount controls on the right. Drag the divider beside effect settings to make those controls wider. The generator and gallery windows can also be stretched from their bottom-right corner.

The effect keyframe tracks have a horizontal scrollbar beside the settings. Selecting a frame keeps its keys visible, including the last frames of a long animation. Enlarging frame thumbnails also enlarges keyframe spacing. Short timelines can be scrolled vertically to reach every track.

## Layers in a frame (0.58)

Every frame is a stack of layers, shown in the Layers panel. **New frame** copies the layer names, blend modes and order, with empty layers. Right-click a layer › **Show on all frames** (at the top of the menu) to share it: the same layer appears in all frames (a fixed background, a character base) and painting on it changes it everywhere. **Delete from all frames** removes it. **Make separate** gives every frame its own copy again. Pen, Shape and Text tools work in Animation, drawing on layers of the current frame.

## Export a video (0.58)

File › **Export animation video…** makes an MP4 (H.264 or H.265), a MOV (H.264) or a WebM (VP9 or AV1). Choose the size, quality, all frames or one tag, how many times to repeat and a background colour (video cannot be see-through). Every frame keeps its own length. Which formats are available depends on your computer; the window says when one cannot be made at the chosen size.

## Onion skin colours (0.58)

The Animation panel's **Colours** drop-down offers Red/green, Blue/orange (easier for colour-blind people) and Dark/light.

