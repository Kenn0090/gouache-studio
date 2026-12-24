## 0.98.28

Kenn: "is there any way we can stop it from freezing while loading the assets for the 3D paint section".

- **Why it froze:** the time went into the graphics driver preparing the app's drawing programs, not into loading pictures. Three programs held every variant at once: the lit model (21 looks, prepared three times per start), the mixing brush (up to 85 s on the Windows test machine, at every start, even when it was never used) and the mask generators (20 s). Others were made at their first use, and each stopped the page until it was ready.
- **Split programs** (`splitProgram`, `shaderFix` in gpu/shaders.js; `useProg` picks the copy): one program per look (`litProgram`), per mask generator (`msProgs().gen`) and per set of brush features (`mixProg`). One look takes about 0.3 s instead of 12 to 17 s on the test machine. Test prog9828 compares each with the complete program.
- **Asked for early, waited for beside the page:** `p3ProgsStart()` requests what 3D Paint's first seconds use, together; `progDone()` asks without stopping the page. Opened in another section, the app prepares them quietly after a few seconds (`progLater`).
- **A look that is not ready:** the 3D view keeps its last picture until the new look can be drawn (`v3Render(F, flip, ask)`; renders and exports still wait). Test progwait9828 plays a slow driver and fails if anything asks too early.
- **The progress screen ends on slow cards too:** six seconds after everything is loaded, instead of waiting two minutes for smooth frames.
- Measured on a Windows machine without a graphics card (`tests/e2e/launch-probe.cjs`): start to painting in 3D Paint went from not finished after 3 minutes (with one 45 s freeze) to 32 s, with no stop for a program.
- The Windows check for pull requests has 60 minutes instead of 20.

## 0.98.27

From a friend of Kenn's who animates, and Kenn's start-up note.

- **Copy and paste frames** (`anim/anim-clip.js`). With a range picked (Shift+click), Ctrl+C / Ctrl+X / Ctrl+V work on whole frames; pasted frames go after the current one. Right-click a frame for copy, cut, paste after / before / into the frames that are there, duplicate and delete. Shift+D and Delete work on the picked range too.
- **Ctrl+Shift+D adds a blank frame** after the current one in Animation (Ctrl+F still does). Reselect stays in the Select menu there.
- **Timeline layers** (`anim/anim-rows.js`, + Layer… on the timeline): backgrounds behind and foregrounds in front of all frames, with one drawing that stays or several that loop at their own speed. Saved in .gouache files; older versions open such a file with the drawings as shared layers.
- **Show on all frames** is now the first thing in a layer's right-click menu in Animation, next to "Make it a background behind all frames". New, imported and generated frames get the shared layers too, and a frame always has a layer of its own, so painting after + Frame no longer lands on the shared background.
- **The onion skin works over a background.** An opaque background used to cover it.
- **Starting in 3D Paint goes straight there.** The start-up screen stays, says "Opening 3D Paint…", and leaves once 3D Paint is on screen; the 2D page no longer shows and freezes first. Opening the tab later also shows its progress screen before the heavy work. Double-clicking a file opens that file instead of moving on to the usual start section.

## 0.98.26

From Georgian's messages (8192 × 4096 skin project) and Kenn's engine exports and smart-mask question.

- **One-channel maps no longer show red on the model.** On big textures (4096 px and up) the 3D view keeps grey maps as one-channel copies to save memory. The channel view (Show › Roughness, Specular level, Translucency, Scattering…) read them through `mapSample()`, which the one-channel decoding does not reach, so they came out red. The mesh shader now takes `uBaseMono` and turns them grey. Test mono9825.
- **Export presets can pack every channel.** The packing lists and grey/colour file pickers in the preset editor (`txGreys`, `txMaps` in model-export.js) now offer Specular level, Glossiness, Scattering, Translucency, Fuzz, Fur, Specular colour, Scatter colour and your own channels. Test txp9825.
- **Orthographic view (F6) no longer slices the model.** Zooming in orthographic only moves the camera closer, so it ended up inside the model and the near cut-off cut it away; painting then hit the back. `v3Clip()` gives orthographic cut-offs that reach behind the camera (`v3Clip(true)` for the ray tracer's perspective). Test ortho9825.
- **Masks paint in black and white** (`ui/mask-colours.js`). While a mask is edited the colours become white / black, any colour set or picked becomes its grey, and leaving the mask brings the painting colours back. Preferences › "Masks: paint in black and white". Test maskcol9825.
- **The 2D side of 3D Paint uses the 3D side's controls** (`view3d/split-nav.js`): right or middle drag pans, Alt + left / middle drag pans, Alt + right drag zooms, hold Z and click to pick the colour, Ctrl + right / middle drag set size and hardness / flow and rotation. The 2D Paint tab keeps its own keys. Test splitnav9825.
- **Unity HDRP projects get working materials.** The Gouache Unity shader is URP / Built-in only, so in Kenn's HDRP project the material was pink. The export window now reads the project's render pipeline from Packages/manifest.json (`esDetectUnityRP`, still changeable, now with an HDRP choice). For HDRP each texture set gets a `.gouache-hdrp.json` description and a MaskMap texture; GouacheAssign.cs (master version 6) builds HDRP/Lit materials from them (Skin uses HDRP's subsurface scattering with the project's Skin diffusion profile, through reflection so other pipelines still compile) and puts them on the model. Toon, Ink and the other drawn looks are plain Lit in HDRP for now. Untested in a real Unity HDRP project.
- **Godot puts the Gouache materials on the model.** The model's `.import` file (GLB / FBX) now maps each material to its `.tres` (`use_external`), keeping the uid and settings of an import file Godot already wrote (`eshGodotImportMerge`). OBJ keeps its .mtl. Untested in a real Godot project. Test eng9825.
- **Built-in smart masks retuned** for the curvature reworks of 0.98.2–0.98.14, which had faded most edge masks to almost nothing on the Material Preview. `SM_RETUNE` (smart-more.js) sets each built-in's generator amount (measured coverage, Painter-like: thin edge wear with cavity protection, dirt in cavities) and lowers picture rows that hid the wear; Scratched edges and Scuffed edges use scratch / streak breakup, Blade scratches a scratch pattern. Saved smart masks are not changed. Shelf thumbnails are not re-rendered yet.
- **Mask rows: Curvature edges / creases** fall back to the edge or cavity part of the Curvature map when the set has no separate map (the Material Preview).

## 0.98.25

- **Wave scan bake preview:** the model deforms in a single downward-moving, model-space wave while turning through a full orbit. A narrow Fresnel highlight follows the scan and takes its colour from the app accent. The preview does not change the bake result. Choose it in Bake preview, or turn the preview off.

## 0.98.24

From Kenn's note: animate filters across the frames, grow the Animation tab.

- **Sweep an effect across the frames** (`anim/anim-sweep.js`). The **Sweep…** button in the effect settings opens a window: slider, from/to values, frame range, start to end or there and back, repeat count, speed (steady, slow start, slow end, slow at both ends, or a two-handle curve drawn on a graph of the value per frame). It writes ordinary keyframes (`afxSweepKeys`, merged with `afxSweepMerge`, which keeps keys outside the range); the return parts mirror the speed. Keys can now carry `e:'curve'` with `c:[y1,y2]` (a cubic in time). The canvas shows it live; Cancel restores. Test sweep9824.
- **Move a layer across frames** (`anim/anim-tween.js`, Tools menu). Start and end move/turn/size/opacity, frame range, there and back, repeat, speed, pivot (layer or canvas middle). Each frame in the range gets a new layer drawn with `P.xform` (layer targets have row 0 at the top, like the picture); frames past the end are added as copies of the last. The original layer is kept for undo. The window has its own 2D preview: drag to set the end or start, the path as dots, play and scrub.
- **Seamless loop window** (`anim/anim-loop.js`), replacing the old number prompt: Overlap (removes frames) or Fade into the first frame (keeps the count), frames to blend, fade speed, a jump meter (last vs first frame, before and after), a playing preview of the seam, and an option to keep the old layers in a hidden folder.
- **Lit sprites** (`anim/anim-lit.js`): a normal map per frame from the sprite's outline (blurred alpha as a dome, `FS_SPRA`/`FS_SPRN`) plus detail from brightness, green up or down. The window lights the frame with a light that follows the mouse. Saves PNG frames (zip), and the sprite-sheet export can save a matching `_n.png` sheet (`sheetPaint` now paints the cells for both). Test anim9824 (tween, loop, normal directions, export tick).

Also from Kenn's 0.98.23 painting report:

- **A warning when the graphics card is not in use.** Kenn's report showed "Microsoft Basic Render Driver": the browser part of the app could not use the graphics card (usually after a driver crash), so Windows drew everything with the processor, many times slower. The app now says so when it starts (close and reopen it; if it stays, restart the computer; if it keeps happening, update the graphics driver).
- **Big brushes place their dabs much faster on the model.** With a 130 px brush each dab spent 1.5 ms finding the texels it can reach. The next dab is only a few percent further on, so the lookup is now made for a slightly bigger area and reused while the dabs stay inside it (85 % of dabs reuse it), and big lookups check every second sample. In the test, placing the dabs took about a seventh of the processor time.

## 0.98.23

From Kenn's video and Georgian's 0.98.22 painting report (8192 × 4096: usually 143 refreshes a second now, with a few 0.2–0.47 s hitches on fast pen moves).

- **No more paint landing on other parts of the model during hiccups** (Kenn's video: while painting the chest, bands of paint appeared on the arms and neck). The stroke joined its points with straight lines on the texture; after a hiccup (one long pen move), or with stroke smoothing (an average taken on the texture), that line crossed other islands and painted them. Now the pen is followed on the screen, like Painter: smoothing and the lazy string work on screen positions, a long move is filled in with points along the screen line, each found on the model, and two points are joined only when the texture between them is one piece of the model. Measured with strong smoothing and big pen jumps: no paint away from the stroke, no gaps over seams and edges.
- **Fast flicks no longer pile up hundreds of dabs.** With a fine pen (9 px at 3 % spacing), one quick pen move on the model made up to 175 dabs at once. Dabs that each only raise the paint to the brush's opacity look the same a little further apart, so on the model a long move now spreads them out (never past 12 % of the brush), at most about 48 per move. Brushes that build up paint dab by dab (Build-up, flow by pressure, spray, mixer) keep their exact spacing.
- **The painting report shows more inside the dabs**: "placing dabs on the surface" (the processor) and "drawing dabs" (where a wait for a busy graphics card shows up), to find the remaining hitches.

## 0.98.22

Painting speed on big textures, from Georgian's painting report (8192 × 4096, 1 fps while painting: 3.7 ms per brush dab, single dabs up to 1.2 s).

- **Brush dabs are no longer drawn in tiles over the whole picture.** Since 0.98.10, drawing on a picture over 12.5 million pixels is split into 512-pixel tiles so no job is long enough to reset the graphics card. That rule also caught every brush dab: a 9-pixel dab on an 8192 × 4096 texture was drawn 128 times, with a forced flush after each. Dabs now draw just their own small square (big full-picture jobs are still tiled).
- **A dab across a seam draws small boxes.** With the surface brush, a dab near a UV seam touches patches far apart on the texture; it drew one box spanning everything between them (the 0.4–1.2 s dabs). Each patch now gets its own box (21 times less area in the test).
- **No more stalls from the memory check.** Every 5 seconds the graphics memory check read the driver's name and created a whole new graphics context to do it, a stall in the middle of painting (and one more context towards the browser's limit). The driver details are now read once.

## 0.98.21

- **Fixed: the lit shaders turned flat ("unlit") after moving a Skin slider** (Georgian: Standard, Brushed metal, Velvet looked unlit once he moved Scatter depth; Toon still worked). With textures of 4096 × 4096 and up, grey maps are kept in a compact one-channel form, and the model is drawn by a second copy of its program. The Skin shader's soft-skin effect draws two extra passes (the light alone, the bare skin colour) and then sets the program back to normal, but only the first copy was set back. So every lit shader kept drawing the bare colour until the app was restarted. Toon, Cel and Hologram draw before that point, so they looked fine. Now every copy is set back, and every normal draw sets itself to normal.

## 0.98.20

The 3D Paint brush rebuilt from the causes up (Kenn: "inconsistent brush sizes", "the alignment not matching perfectly", "painting on edges isn't working properly"). Every change below was measured on test models with real UV layouts (a box with its faces packed at four densities, a tube with a seam, a stretched side and two caps).

- **The surface brush is the default** (Projection › Alignment › Tangent | Wrap, like Substance Painter and Marmoset). Projects that were on the old default (UV) move to it; UV and Camera are still there.
- **One brush size on the model.** The brush's size used to come from how densely the texture is packed where a stroke started: the same brush measured 0.97× on one face, 1.31× on the next and up to 5.7× (spilling out of the island) on a sparse one. Now every dab is the brush's size on the model (measured 0.93–1.03× everywhere), and the gaps between dabs follow the packing under the pointer, so strokes stay even.
- **The outline is drawn on the model.** A ring on the surface itself shows exactly where the paint will go and follows the surface, instead of a flat circle on the screen that was 20–28 % smaller than the paint.
- **Seams and edges.** Strokes carry straight over UV seams, round hard edges and over a rim onto a cap without gaps (before: the stroke across a seam could leave nothing, and half of each dab was missing at a seam). Crossing a seam no longer restarts the stroke (no ink blob or taper in the middle of a line, one undo step).
- **How far paint goes round an edge** follows Projection › Backface culling: at 90° it wraps round a square edge, a smaller angle keeps it off the face round the corner, with the Edge falloff fading it instead of cutting.
- **No paint in empty texture.** UV alignment is now kept to the model and to the brush's reach in space (it used to paint into the empty space between islands and onto neighbouring islands).
- Fixed: the first dab of every stroke (a single click) was drawn flat, not on the surface; dabs near the texture's border fell back to a flat stamp; a big brush gave up on the surface; dodge, burn and the material brush now use the surface brush too.

## 0.98.19

From Kenn's painting report and requests.

- **No more freezes in the first strokes.** Kenn's report showed thirteen 0.4-second freezes in the first 20 seconds of painting, outside the app's own work: the graphics driver finishing each drawing program the first time a stroke uses it. The 3D Paint ready screen now paints a faint hidden test stroke (and a smoothing one) so that happens behind it, then undoes both: no paint and no history are left. It gives up after 20 seconds.
- **Separate Ctrl drag switches.** Preferences has one switch for Ctrl + right-drag (size and hardness) and one for Ctrl + left-drag (smoothing, or flow and opacity). A pen tip pressed while the side button is held counts as the tip, so it no longer resizes the brush by mistake.
- **Ray tracing panel** (a button on the 3D view, like Lights and Camera): Samples, Light bounces, a Denoiser that smooths the grain but keeps edges and texture detail (it smooths less as samples add up), a Firefly clamp for bright specks, and the trace size while moving (Full, Half, Quarter) and when still. The denoiser also applies to screenshots and the Render window.

## 0.98.18

Every viewer shader now shows in the ray-traced view.

- **Skin is traced with real light under the surface.** Light goes into the skin, wanders and comes out nearby, redder the deeper it went; thin parts such as ears and nostrils glow against a light behind them. It uses the Skin shader's Scatter, Scatter depth and colour, and the Scattering and Scatter colour channels. Wax works the same way, deeper and warmer.
- **Glass** reflects and bends the light through it (Refraction is the index, Frost blurs it, the colour tints by how far the light travels inside, set by Thickness).
- **Car paint** has its clear coat and metallic flakes; the **Eye** has a glossy cornea over an iris with depth, pupil and limbal ring; **Iridescent** shifts colour with the angle.
- **Velvet, Cloth and Fur** get a soft sheen at the edges (Fur's strands are drawn only in the normal view); **Brushed metal** stretches its highlights along the brushing direction.
- **Toon, Cel, Half-tone, Ink and Hatch** keep their flat drawn look, with real traced shadows. **Hologram** glows and lets the scene show through.
- Standard, Spec/Gloss, Panner, Retro and custom shaders trace as before (plain physically based material).

## 0.98.17

3D Paint waits until it is ready, Ctrl + drag smooths again, and fixes from Georgian's 8K painting report.

- **3D Paint waits until it is ready.** Opening the tab, a project or a new project shows a progress screen (model, mask and material shaders, position maps, textures on the model, smooth drawing). Clicks and keys wait until the view draws smoothly, so the first strokes no longer stutter. "Start now" appears after five seconds; Preferences › "3D Paint: wait until ready" turns it off.
- **Ctrl + drag smooths again.** Ctrl + left-drag on the model smooths the paint; flow and opacity moved to Ctrl + Shift + left-drag. Preferences › "3D Paint: Ctrl + drag" swaps them back, and "Smoothing brush" picks Smooth (a soft blur) or Blend (smears the paint along).
- **Big textures no longer stutter while painting.** New preference "3D Paint: while painting, the model shows": only the painted channels (the default from 4096 × 4096) or every channel. With a filter layer or a large mirrored stroke the model used to rebuild all nine 8K channels about once a second during a stroke (half-second stutters in Georgian's report); now the other channels catch up when you let go.
- **Shader switches no longer leak graphics memory.** Skin, Specular reflectivity, custom shaders and the metallic/specular level pair make packed copies of the texture set for the viewer; these stayed after switching to a shader that does not use them (one set per texture set, about 170 MB each at 8192 × 4096), and the skin's screen-size blur pictures stayed too. They are now freed after the next frame. The skin's thickness/light copy is made at most 4096 × 4096 (it is soft anyway), which cuts Skin's memory at 8K by a third. Shaders looking "unlit" and Skin at 1 fps came from the card running out of memory.
- **Backface culling has an Edge falloff.** Paint fades out as the surface turns towards the culling angle instead of stopping at a hard edge (Projection › Backface culling › Edge falloff; 0 is the old hard edge).

## 0.98.16

Big 3D Paint projects (8192 × 4096 and up) use much less memory, to stop the crashes and graphics card resets Georgian reported.

- **Autosave can no longer push the app over its memory limit.** Each picture leaves the app's memory as soon as it is packed instead of all waiting until the end, texture sets you have not opened since the last save reuse that save's copy instead of being read back again, and autosave waits (and tells you to save and restart) when the app's memory is already nearly full.
- **No more whole-picture read before a stroke at 8K.** Pictures bigger than 4096 × 4096 no longer keep a full copy of themselves for "rebuild from strokes" (a size change scales them instead, which is fine from 8K down). Before, every stroke after a fill, filter or undo read the whole 8K picture back from the card first, and the undo history kept those copies alive. Stroke records also have a size limit now.
- **Documents set aside free their work pictures.** Each document keeps canvas-sized work pictures for painting (about half a gigabyte each at 8192 × 4096, more for 16-bit maps). Texture sets you are not painting, the Paint document while you are in 3D Paint, other document tabs and the Bake and Convert documents no longer keep theirs; they come back when you return.
- **Grey maps in the 3D view take a quarter of the memory** from 4096 × 4096 up (roughness, metal, height and the other grey maps are kept as one channel there).
- **Seam-aware warps and slope blurs run in pieces** on big canvases, so no single job runs long enough for Windows to reset the graphics card.
- **Graphics card report** now also shows pictures that were dropped without being freed, to catch hidden memory use.

## 0.98.15

- **Tangent | Wrap is the camera projection again.** The surface wrap from 0.98.14 is now an off-by-default switch, **Surface wrap (beta)**, under Projection, so painting behaves as it did before unless you turn it on.
- **Multi-scale curvature bake.** When the curvature size bands (Sharp to Huge) are in use, the Bake tab measures curvature again at larger sizes, from the model or from the baked normal, so each band holds real detail and not a blur of one map. A tick, **Measure each size from the model**, turns it on or off.
- **Softer brushes in 3D Paint.** The stroke is built in a 16-bit picture while you paint, so a soft falloff keeps its steps until it is committed.
- **Autosave waits while loading.** No autosave (or countdown) starts while a file, model or project is loading.
- **A resize checks graphics memory first.** Changing a texture size, tile size or canvas size works out the memory it needs at its busiest moment. If it will not fit on the card, it says so and changes nothing, instead of letting the graphics driver reset and scramble the layers. Canvas resizes also swap one map at a time, which lowers the peak.
- **Help › Resize report…** lists the last texture-size changes: the memory used, and for every layer, mask and map how it was brought to the new size (strokes replayed, scaled, re-made from its rows, or filled with one colour). It holds only names, sizes and counts, and has a **Hide layer names** tick.

## 0.98.14

- **Surface wrap.** With Alignment on Tangent | Wrap, the plain brush and eraser are measured on the model's surface instead of projected from the camera. The brush keeps its shape, carries onto walls the camera cannot see and across seams, and no longer leaves a gap. Stencils, UDIM sets, dual brushes and the other tools keep the camera projection.
- **Seven curvature bands.** The curvature controls now have Sharp, Fine, Soft, Medium, Large, Big and Huge, in the Mask Builder, the Bake tab, the Convert tab, the 3D Paint bake window and Mesh maps from a material. A **Substance default** button sets 100, 90, 75, 50, 25, 15 and 10 %, and **All 100%** puts it back. Older three-band settings spread over the seven.
- **Metal edge wear, Painter-style.** Edge wear generators have a card with Painter's names: Wear Level, Wear Contrast, Grunge Amount and Scale, Edges Smoothness, Ambient Occlusion Masking, Curvature Weight and Micro Details, plus a **Painter defaults** button.
- **Light gizmos.** In Free mode **W** shows the move arrows and **R** shows three rotation rings (again hides them). The sun handle stays hidden until the Lights panel is open.
- **Ctrl + left-drag in 3D Paint** sets flow (across) and opacity (up and down). Smoothing is Ctrl + Shift + drag now.
- **The brush paints only its own channels.** The channel lock no longer links channels (it is hidden); only the edited channel and those ticked in the brush's Maps section are painted.
- **Convert.** A picture dropped on a Converted channel opens in the Convert tab. One **Send as layer** button sits under the converted maps. Dropping on Mesh map adds the picture as a map.
- **Get more skies** uses the same wide, resizable window as Get more materials.
- **Wrap brush:** smoother stroke edges where the lean is measured over a wider area.

## 0.98.13

- **The brush stays round on leaning surfaces.** In Tangent | Wrap, where a surface leans away from you the brush is squeezed on screen by the lean, so it is round on the model instead of stretched. Projection has a **Keep the brush round** switch (on by default).
- **Smoother wrap edges.** Where another part hides the paint, the edge is no longer cut in square steps.
- **A bar while the app is busy.** A small bar in the bottom-left corner shows when shaders are compiling, a sky's lighting is building, or a model's search tree is building.
- **Lights panel like Marmoset's.** Each light has Transform, Light, Area / Shape and Spot sections, with Brightness, Distance, Temperature (Kelvin), Cast Shadows, Spot Angle and Spot Sharpness.
- **Lights stay off until you turn them on.** Opening the Lights panel no longer switches them on or adds three lights.
- **R turns the light gizmo.** In Free mode, R switches a sun or spot light between Move (arrows) and Rotate (ring).
- **Less memory for undo.** Undo history stays in memory up to 1.5 GB by default (it was 3 GB); older steps move to disk sooner. Wide strokes keep only the changed parts.

## 0.98.12

- **Drop pictures into Converted and Mesh map.** Drag a picture onto a material channel set to Converted or Mesh map and it becomes that kind of map, named after the file. Every converted or baked map has a **Layer** / **Send as layer** button that puts it in the layer stack as a normal layer.
- **Paint wraps to the rim like Painter.** On a surface seen at a low angle, strokes were fading to grey; paint now stays at full strength right up to the edge, with only a hairline of smoothing.
- **Light movement: Orbit or Free.** The Lights panel has a **Move lights** switch. Free moves a light along X, Y and Z or across the screen, and shows where it points: a cone for spot lights, arrows for sun lights.
- **Smoother soft brushes.** A tiny amount of noise on the soft edges stops visible banding.
- **No Material brush in 3D Paint.** Materials are layers there. The weld, stitch and surface-detail tools still work.
- **Smaller undo in 3D Paint.** A stroke's undo step keeps only the squares that changed, which cuts memory when strokes touch scattered parts of the texture.
- **Start-up waits for the window.** When you start in 3D Paint, Gouache waits for the window to finish resizing, shows "Opening 3D Paint…", then switches.
- **GitHub front page and user guide brought up to date.**

## 0.98.11

- **Gizmos for the lights in the viewport.** The studio sun in the 3D view now has a handle you can grab and turn, like your own lights. Selected lights also get square **size handles**: **Reach** (how far a bulb or spot lights), **Cone** (a spot's opening) and **Softness** (a sun's shadow edge), next to the move arrows and turn ring they already had.
- **Get more skies.** Environments has a new **Get more skies…** button. It lists Poly Haven's free HDRIs (CC0) with pictures and creators; pick 1K, 2K or 4K and one click downloads and uses it. Downloaded skies stay in your list and can be removed there. Desktop app only.
- **Eye shader.** A new look, **Eye (iris parallax)**, for eyeballs: the iris is read at its own depth under a clear cornea, so it shifts as you move round the eye, with cornea bending, a pupil that opens and closes, a dark ring round the iris, iris and white tints, a light crescent and the cornea's own gloss. Presets for human, wide and pin-point pupils, deep iris, doll glass and flat cartoon, and a **Pick centre on model** button.

## 0.98.10

- **Kinder to the graphics card.** Any pass on a picture bigger than about 12 million pixels (roughly 3500 × 3500) is drawn in 512-pixel tiles with a flush between them, whichever program it is, and the seam-aware blur does the same. No single job runs long enough to trip Windows's graphics timeout, which was dropping pieces of 8K pictures and could crash the card.
- **Graphics memory limit by card.** The "memory nearly full" warning no longer assumes 6 GB: the card's name gives its real size (GeForce 10 to 50 series, Radeon RX 6000 and 7000, Arc, RTX A-series; laptop cards capped at 8 GB). Unknown cards still get 6 GB, and Preferences › Memory can set it by hand.
- **Masks on filter layers.** Hue / Saturation and filter layers take mask rows (generators, noise, anything), their mask has the same right-click menu as a fill layer's, and the layer buttons add into a selected mask there too.
- **Drag a mask row onto another layer** to move it (with everything inside it); the target layer lights up.
- **Mask Builder across UV seams.** The Big / Medium / Small curvature blurs follow the model over seams instead of stopping at island edges.
- **Perlin noise** is a new volume noise type.
- **Export button** leads the options bar. **Tile sizes** are set tile by tile (the all-tiles size is gone).
- **Wrap painting** thins out smoothly as the surface turns away instead of ending in a line.
- **Alt + click picks the colour on the model** is a new option in Preferences (off by default; Alt + drag still turns the view).

## 0.98.9

- **Mask stack like Marmoset's.** A mask can now hold **folders**: a folder blends the rows inside it first, then blends that with the rows below by its own blend mode and opacity, and it can have its own mask. Rows go inside the selected folder when you add them; right-click a row for "Put in a new folder", "Take out of the folder" and "Move into…", or drag a row onto a folder. Any row can have **a full mask stack of its own** (the ◌ button; it becomes ◐ once it has one): add as many rows of any kind as you like inside it. **Another layer, by brightness…** reads a whole layer (base colour, roughness, height…) as a mask row. Everything nests as deep as you like and shows indented under the layer, and folders fold with ▾. Files from 0.98.6 and 0.98.7 with a row's single paint mask still open correctly.
- **Volume noise is lighter.** What is switched off (the warps, the macro or micro part) is no longer calculated, and the document's normal map is no longer composited on every slider move.
- **Volume noise scale.** The Scale slider goes from 0.1 to 200, and you can type any number into it (also for Intensity, Macro, Micro and the Detail sliders).

## 0.98.8

- **More volume noise types.** Ridged (sharp mountain ridges), Billow (soft rounded lumps), Cracks (lines where cells meet), Crystal (angular facets), Marble (flowing veins), Wood rings (growth rings that follow the gizmo's axis), Spots (round blotches) and Stripes (warpable bands). All fill 3D space, so none has a seam, and they use the same contrast, warp, sampling and seed controls as Clouds, Cells and Gaussian.
- **Wide blur without a pattern.** The seam-aware wide blur (used by Gaussian and Box blur on the model, and by the curvature Width) now runs its small pass in two half-float passes with plenty of samples and is enlarged in smoothed steps, so no diamond lattice shows. It is still quick.

## 0.98.7

- **Wide blurs are quick and smooth.** A wide Gaussian blur is made on a shrunken copy (in half-float) and brought back up in steps of two with a light smoothing at each size, so its cost no longer grows with the radius and the enlargement leaves no creases (it matches the exact blur to within 0.5 of 255 on average). The seam-safe blur across the model, which the curvature **Width** spread uses, does the same on a smaller copy.
- **Transfer paint from another project.** File › Import › **Transfer paint from another project…** reads another saved 3D Paint project (without opening it) and projects the maps you tick onto this model by surface position, as a new layer in each target set. It also works between UDIM projects (and UDIM to non-UDIM and back); projects with one set per UDIM tile (the older way) are not supported.
- **Re-projection finishes the job.** UDIM sets follow new UVs too. **Replace the model, keep my paint** offers to bake the mesh maps again for exact ones, and the model updater now waits for the paint move to finish before it bakes.
- **A column of its own.** Dropping a tab on the strip beside the viewport makes an independent column there (own width bar), instead of joining the material column. Right-click a tab › **Dock as a column beside the viewport**.
- **Dockable Export button.** Drag the Export button onto the viewport (it stays at that spot of the view) or onto a shelf's bar (it becomes a button there). Right-click puts it back in the options bar.

## 0.98.6

- **Masks of masks.** Every row under a mask has a small ◌ button that adds its own mask (white shows the row everywhere and you paint black to hide it; black hides it until you paint white). Click it again to paint that mask, right-click it to delete it. Right-click a row › **Move to** another layer: the row and its own mask go to the top of that layer's mask or effects as one undo step.
- **Volume noise.** A new mask row (Add › Volume noise, or the Generators list and shelf) that fills 3D space with Clouds, Cells or Gaussian noise. Intensity, Scale, Macro and Micro contrast, Macro and Micro warp (amount and detail), Sampling, Level and Seed, plus the usual move/turn/scale gizmo. It ignores the UVs, so it has no seams.
- **Texture on only some UDIM tiles.** A picture channel in a UDIM set has a **Tiles** row (All, or the tiles you tick); the others stay empty. The strip at the bottom of 3D Paint has one button per tile that frames it in the flat view.
- **Paint follows new UVs.** When the model updater brings in a model with different UVs or different triangles, the paint is moved onto the new layout by surface position. **File › Import › Replace the model, keep my paint…** does the same for another model file. UDIM projects are not moved yet; baked mesh maps are moved approximately, so bake again.
- **Mesh maps from a material** is a wide, resizable window: preview, maps, Strength and Send to up front, a short More options fold, and **Open in Convert tab** for every control.

## 0.98.5

- **No picker icon on Alt in 3D Paint.** Holding Alt over the model (or the flat texture view) no longer changes the pointer to the colour picker; use Z to pick.
- **More texture file formats.** The Export window's Format list now has PNG, TGA, TIFF (8 or 16-bit height), DDS (uncompressed), WebP (lossless), BMP and JPG (lossy, not for normal maps).
- **Draggable Export button.** Drag the Export button in the options bar anywhere; the place is remembered and right-click puts it back.

## 0.98.4

- **Colour picking in 3D Paint.** Hold **Z** (rebindable) over the model: a small swatch shows the colour a click would pick, and clicking picks it. **Alt no longer picks** or shows the picker icon, so Alt+drag only turns the view (Preferences can bring back picking while hovering). The picker has a **sample size** (Point, 3×3, 5×5, 11×11, 31×31, averaged) in Preferences, and on a mask it picks the mask's grey value instead of the base colour.
- **Channel lock.** The lock beside the channel drop-down makes the brush paint every channel at once; unlocked, it paints the channel you are on plus the ones ticked in the brush.
- **Export window.** Each map file chip is a tick box, so single maps can be left out; the options bar has a big **Export** button; the Colour tab can be docked at the side in 3D Paint.
- **Keys.** Convert tab: **C** steps through the maps. Bake tab: **C** and **B** step through the baked maps (the Crop key is gone there). In 3D Paint, C also stops at the layer's mask.
- **Layer buttons follow the mask.** With a mask selected, New layer / Fill / Filter add a paint, fill or filter row to the mask; with the layer selected they make new layers as before.
- **Curvature mask rows reworked.** Width (spreads edges and cavities across seams and UV islands), Big / Medium / Small detail, black and white points and a sharpness curve. The spread of the Mask Builder's edge and cavity curvature now follows the surface across seams.
- **Smaller fixes.** Scanned grunge pictures tile without a seam; paint fades out near the grazing angle instead of cutting off; the skin shader works out the model's size itself (the Model height slider is gone); Save brush in the Brush tab of 3D Paint; graphics card memory setting in Preferences › Memory; colour changes in Preferences › Look no longer lag; the UDIM size heading says it sets all tiles.

## 0.98.3

- **Blurs are smooth and quicker across the model.** The Gaussian and Box blur that follow the surface across UV seams (and UV tiles) no longer leave contour steps when the radius is big: the samples now follow the blur's own curve, with a different turn at each pixel, and big radii use two soft passes in half float. It uses fewer samples than before, so dragging the Radius slider is lighter too. Blurring across seams and UDIM tiles is kept.
- **Flatten effects.** Right-click a layer with effects (the blue effect rows, layer styles, the Array) › **Flatten effects** bakes them into the layer's own pixels in every map they touch, and removes the live effects. A material layer is turned into pixels first. One undo step.
- **Choose which channel a material channel reads from its picture.** On a grey channel (Roughness, Metallic, Height, AO…) with a picture, **Channel** picks Auto, Red, Green, Blue, Alpha or Brightness, for mix maps (for example roughness in green). A picture whose channels differ is kept in colour instead of being turned into one grey channel.

## 0.98.2

- **Smaller normal maps in .gmat files.** With Smaller files on, a saved normal map (materials and smart materials you export) is stored as two small grey pictures (red and green, the blue is rebuilt), about four to six times smaller than before for a difference of 4 to 5 out of 255. Older versions of the app cannot open these particular pictures; turn Smaller files off in Preferences to export the old way.
- **The Painting report window is bigger, can be resized and no longer clips the text**, and the report now lists what the graphics memory is made of.
- **Undo kept in memory is capped at 3 GB by default.** A Painting report from a 6144 px document showed 6 GB of undo in memory and page pauses of about 2 seconds (memory clean-up) while painting; undo beyond the cap now goes to the disk cache sooner.
- **Timelapse export fixed.** A finished video is now written to the "completed TL's" folder first and shown in Explorer, so a full timelapse list can no longer lose it; if the normal video encoder fails (as on a third video in a row), Gouache retries with the software encoder, and the encoder is always released after an error. If the list in the program cannot take another video, the file is still saved and you are told.
- **Cleaner timelapse settings window** with groups (Recording, Video, your timelapses), a tooltip on every control, cards for unfinished and finished timelapses (Show file, Save a copy, Delete) and a close button.

## 0.98.1

- **A new Export window.** It is wide instead of tall: the everyday choices on the left (Preset, Name, Size, Format, Model, Folder), your texture sets on the right, and everything else folded under **More options**. A line at the bottom says how many files and about how many megabytes will be written.
- **Game engine is its own tab**, with a button for Blender, Unity, Godot, Unreal and Roblox. Choosing one shows only that engine's settings; **Just save to a folder** is a plain export.
- **UV tiles (UDIMs) are shown as tiles.** A set with tiles has a badge (for example "UV tiles: 3 · 3 files per map") and a grid of its tiles in their real places. Each tile has its own **export size** and a tick to leave it out, and **All tiles…** sets them together. An example file name shows that every map is written once per tile.
- **Each texture set can be left out or given its own export size**, with a tick and a size picker on its card.
- **The export folder is remembered** in the desktop app (Change… picks another).
- **Drop-down lists are readable.** Some lists (the UV tile size in 3D Paint) opened white with pale text, so the choices looked greyed out. Every list now uses the app's dark colours.

## 0.98.0

- **Much smaller documents and 3D Paint projects.** A material layer is now saved as its settings, and a picture that came from the Library only by the material's name; the pictures come from the Library when the file opens. A test project with three Library materials went from 29 MB to under 0.1 MB, and saving from 7 seconds to a fraction of a second. What you paint yourself (paint layers, masks, baked maps, your own pictures) is still stored in full. If a Library material is not on the computer, the layer shows grey and a message names it.
- **Keep every picture inside saved files** (Preferences › Files, off by default) writes the old self-contained file, for sharing, archiving or an older version of the app.
- **Smaller .gmat files.** Normal and height pictures are stored in a tighter format with exactly the same pixels, about 45% smaller.
- **Faster loading.** The weld, stitch and surface-detail preview cards were redrawn far too often (the weld ones at every panel refresh); they are now drawn once, and only when their panel is open. Library pictures, sky thumbnails and decal previews are decoded without a round trip through the graphics card, which speeds up entering 3D Paint, adding materials and opening projects.
- **Smoother painting.** The small navigator picture no longer makes the app wait for the graphics card after every stroke.
- **Help › Painting report…** measures how smoothly painting runs on your computer: press Start, paint for half a minute, press Stop, and it lists the worst stutters with what the app was doing at each one. Copy it to send with a problem report. It holds no pictures or file names.
- **Timelapse video quality.** Choose **Small file**, **Balanced** (the default, about 40% smaller than before) or **Best picture**; the window shows about how many megabytes a minute takes. **Video format** has a new **Automatic** choice that picks the tightest format your computer can make. If a player cannot open the video, choose MP4 · H.264.
- **Send a timelapse to HandBrake** (desktop app, in the timelapse gear window). **Compress** makes a smaller "-small.mp4" next to the video in the background, with a progress note and Stop; **Open in HandBrake** opens the video in HandBrake's own window. Choose how it compresses (H.265, AV1, H.264, or fast on an NVIDIA card) and how small, and tick **Compress with HandBrake after every timelapse** to do it by itself. HandBrake is a separate free program from handbrake.fr; Compress needs its command-line program, HandBrakeCLI, which is a separate download there.

- Stopping a HandBrake compression or hitting an error keeps any earlier compressed copy.

## 0.97.32

- **UV tiles (UDIMs) bake in the Bake tab.** A low-poly whose UVs reach into several tiles is baked tile by tile, each at the bake size. The model shows every tile's bake at once; a **UV tiles** card lists the tiles: tick which to bake, click a tile to see it flash on the model, and **↻** bakes just that tile again. Painting skew or offset re-bakes the tiles under the paint. **Export** writes one picture per tile (Name_Normal.1001.png …), and **Send to 3D Paint** puts each tile's maps in its place in the texture set (setting up the tiles there if needed).
- **Clicking a UV tile flashes it on the model**, in 3D Paint and in the Bake tab, then fades out.
- **Texture size is at the top of the 3D Paint panel** (no more scrolling), and with UV tiles it says plainly how big each tile is painted. The tile list under a texture set is now a tidy grid: each tile with its size picker, showing the size it is really painted at.
- **Fixed: a pause after every stroke on big textures (8K).** After each stroke the app asked the graphics card whether it had run out of memory, which made everything wait until the card had finished all its work. It now asks only after the texture size changes or a project opens.
- Fixed: a long UV tile list next to a texture set's name made the 3D Paint panel wider than the dock.

## 0.97.31

- **"Hide the bumps below" now starts off** on new materials, so their height and normal add on top of what is below. Turn it on per material as before, or make it start on for every new material in **Preferences › Painting**. Materials in your existing projects keep their own setting.
- **Map names while you flip through them:** pressing **C** or **Shift+C** (channels), **B** (baked mesh maps) in 3D Paint, or **C** in the Bake tab now shows the name of the map on screen, with the one before and after it, then fades away.
- **Each UV tile can have its own texture size** (UDIMs in 3D Paint): pick a size beside each tile in the texture set list, for example an 8K face tile next to 2K body tiles. The tiles are packed onto the set's canvas at their own sizes, so a big tile no longer makes every tile big, which saves graphics memory. A stroke across two tiles stays the same size on the model; changing a tile's size rebuilds the set from your strokes, so nothing gets blurred by scaling. Export writes each tile at its own size, and the sizes are saved in the project.
- **Fixed: changing a texture set's size could repaint an earlier stroke in a later stroke's colour** when the set was rebuilt from its strokes.

## 0.97.30

- **Triplanar normals** preserve the baked surface shading when the material's normal texture is flat, including across mirrored UV islands.
- **Cylindrical projection** respects Backface culling in the roughness, height and normal channels, so excluded caps keep the material detail beneath the wrap.

## 0.97.29

- **Fixed: dragging the Navigator past its edge broke the whole app** (the view jumped away and no click worked until a restart). The navigator now stays put under the pointer while you drag it, and a broken view puts itself back on screen.
- **Curvature detail in Mesh maps from a material and in Edge wear:** the Big shapes / Medium shapes / Small details sliders now also shape the curvature these make, so edges and cavities can follow the broad forms or the fine detail.

## 0.97.28

- **Curvature detail everywhere curvature is made or used:** the **Big shapes / Medium shapes / Small details** sliders are now also in the **Mask Builder** (right under its curvature inputs), the **Bake mesh maps** window in 3D Paint (also when curvature comes from a normal map), the **Convert** tab's curvature, and the **Curvature from normal** converter.

## 0.97.27

- **Normal mixing, Ambient occlusion mixing and UV padding** in Texture Set Settings, like Painter. Normal mixing **Combine** blends each layer's normal detail with the detail below it; **Replace** covers it (as before). AO mixing **Multiply** darkens with every layer's occlusion. UV padding sets how far colour grows past the UV islands' edges in exported textures.
- **Real skin blur, like Marmoset:** the light under the skin now spreads across the surface (red furthest), while painted detail, shine and fuzz stay sharp. **Skin blur** and **Model height (cm)** are in the skin settings; Scatter Depth is now measured in real millimetres on a model of that height.
- **Skin in Unreal, Unity and Godot:** exporting a Skin set now brings its scatter, translucency and fuzz along, with a **SkinMask** picture (red scattering, green translucency, blue fuzz) and the Scatter colour map wired into each engine's skin material. **Specular reflectivity** is turned into Metallic and Base colour on export, so engines and presets that read Metallic look the same.
- **Lights, Camera and Post FX buttons on the 3D view.** Each opens its own panel beside the button; drag its tab into the dock to keep it there. **Lights**: your lights (sun, point, spot, sky) and the studio lighting. **Camera**: focal length and view angle, **depth of field** and **sticky focus** (pick a point on the model and it stays sharp as the camera moves, like Marmoset). **Post FX**: bloom, occlusion, colour grade, vignette, grain and the rest. They moved out of the Settings drop-down and the Shader panel.
- **Lights are easier to move:** bigger handles on the light gizmo, easier to grab, and it shows whenever the Lights panel is open.
- **Alignment in each brush's settings** (3D Paint): an "On the model" choice at the top of the brush settings, saved with the brush, so a brush that needs Tangent | Wrap or Camera switches to it when you pick it.
- **The stroke preview stays pinned** while you scroll the brush settings, on every window size.
- **The material editor** shows only the channels the material has switched on (the buttons above turn the others on), follows the Shader's **Reflectivity** (Specular colour instead of Metallic), and **Recolour** now sits with Tint & adjust. **Alt+click** a channel button (on a material or the brush) keeps only that one on; Alt+click it again brings the others back. Removing a channel in Texture Set Settings updates the material editor at once.
- **Heal and clone on the model copy from what you see**, not from the flat texture shifted: near seams and open borders (a neck, a sleeve) they no longer pull in colour from unrelated UV pieces. Alt+click a source on the model and turn the camera freely before painting; spot healing picks a clean spot beside the stroke on the model by itself.
- **Curvature detail, like Substance:** **Big shapes**, **Medium shapes** and **Small details** sliders (plus **Shape size**) on every generator that reads curvature (a "Curvature detail" card) and on the Bake tab's curvature map. Turn pores and scratches down, push the broad forms up, or the other way round. At 100% each the map is exactly as before.
- **Drag a picture from the Projects shelf** onto a channel card in the material editor.
- **Zoom** has no hard limit any more: right up to a pore or far out, without the model being cut off.
- **The export window** says plainly that sets with UV tiles are written one file per tile (Name_BaseColor.1001.png…).
- Fixed: **clone stamp and healing brush** did nothing on the model with UV alignment (the default): they now paint with Tangent | Wrap by themselves. The **Ray traced** view showed the textures from before a stroke while painting. Deleting a layer while viewing its mask could leave the mask view's wireframe on. A warning now says when the graphics card runs out of memory while updating the model's textures (very large texture sets), instead of the model quietly showing an old picture. The degree sign in the shadow floor sliders.

## 0.97.26

- **Paint skin like in Painter:** three new channels, **Scattering** (where light sinks in and glows under the surface), **Scatter colour** (the colour it takes, e.g. red for skin, green for leaves) and **Translucency** (where light shines through thin parts like ears). Picking the **Skin** shader adds them to the texture set by itself. Unpainted areas use the Skin settings in the Shader panel, as before.
- **Material slots like Marmoset's**, under each shader's settings in the Shader panel: for every input (Roughness, Metallic, Scattering, Translucency, Emissive, Opacity…) choose **Value**, **Painted** or **Picture**. Picture puts an image into that channel of the selected material (a layered PSD comes in as a folder).
- **Specular level** channel for Metal/Rough: how strong the shine of non-metals is (mid-grey is the usual 4%).
- **Channels of your own** (up to 8, like Painter's user channels): add one in **Document maps** or with **+ Channel of your own** under Material slots, give it a name (e.g. Wetness), make it grey or colour. They paint, save and export like any channel.
- **Export:** the new channels come out as their own files with every preset. New tick **Also each channel as a layered PSD**: one PSD per channel (e.g. Helmet_Roughness.psd) with all its layers and folders.
- **Import PSD into a channel** (File › Import, or drop a .psd on 3D Paint): its layers arrive as a folder that paints only that channel.
- **Custom shader maker:** in the Shader panel pick **Custom (mix your own)** and stack ingredients from the other shaders. **Lighting styles** (Skin scattering, Wax glow, Toon bands, Cel, Halftone dots, Ink shadows), **Shine** (Brushed metal, Clear coat and flakes, Cloth sheen, Iridescent colour) and **Extras** (Rim light, Hologram lines, Glass, Retro pixels, Outline, Moving textures). Each one has on/off, an amount, its own settings and a **mask**: any channel of the set, or **New mask channel** to paint one. Move rows up and down; they apply in order.
- **Shaders library** on the 3D Paint shelf: **Save to library** keeps a custom shader for every project. Click a tile to use it on the active texture set, drag it onto a texture set, or pick it (★) in the Shader drop-down. Export and import shaders as .gshader files. The project keeps the shader of each set. Game engines get the textures with a Standard material.
- **Pictures in a set with UV tiles** (1001, 1002…) no longer stretch over all the tiles. Tile pictures (a tile number in the name, like Body_1001_D.png) each go into their own tile. Picking one finds the others beside it in the same folder (desktop app), or pick or drop them all together. A plain picture (from a file, the Library, Textures or a smart material) repeats once in each tile instead of stretching across them. **Materials › From textures** puts tile files of each map together the same way. **Procedurals and mask pictures** (noise, grunge, generators, Picture rows) keep their proportions and repeat per tile instead of stretching on the wide tile canvas. **Triplanar** covers the whole model, every tile. The same goes for **mesh maps** (the input maps: normal, AO, curvature… imported, replaced or dropped on their slots, or several dropped at once).
- **Texture Set Settings** panel in 3D Paint (like Painter's): texture size, workflow, and the set's channels with **+ Add a channel** and **−** to remove one, a **format** per channel (8-bit or 16-bit), and names for your own channels.
- **Channel buttons on materials and the brush** (like Painter's color · height · rough · metal · nrm · scatt · s lvl · user1): every channel of the set is an input in every material, switched on or off with its button. The brush has the same buttons, each with its own value, so one stroke can paint colour, roughness, scattering and more. The Shader panel's **Paint** now lights that channel's button on the brush.
- **Skin like Marmoset's Subsurface Scatter:** the Skin shader's settings now follow Marmoset Toolbag: **Scatter Map** + Scatter Depth (mm) + scatter colour, **Translucency Map** + Translucency + colour, Translucency Depth (mm) and Translucency Scatter, **Fuzz Map** + Fuzz + colour, Fuzz Scale and Fuzz Occlusion. Each map slot can be painted or given a picture.
- **Reflectivity: Metalness or Specular** in the Standard and Skin shaders. Specular reads a **Specular colour** channel instead of Metallic (roughness stays roughness), like Marmoset's Specular setting, so skin can be done the specular way.
- **Focal length** in mm next to the view angle in the 3D settings, linked both ways, with 18, 24, 35, 50, 85 and 135 mm buttons. The view angle now goes down to 5° (long lenses).

## 0.97.25

- **Generator settings in cards, like Marmoset's layer settings:** Mask, Edges, Cavities, Top and flat surfaces, Breakup and Projection. Each card opens with its picture slot, and the controls that belong to it come right after: the Edges grunge with the edge sliders, the Breakup grunge with Breakup and Noise size, and so on. A card folds by its title and stays folded.
- **More edge controls** on Edge wear, Chipped paint, Scratches and Sun-bleached: Edge strength, Edge growth, Edge sharpness, Sharp edges only, Corners wear more, Edge distortion and its scale, and Cavity protection. At their defaults the presets look as before.
- **Invert** is now a clear button under the Preset on every generator, lit when it's on.

## 0.97.24

- **Wood Edge Wear** follows raised edges and breaks up along the wood grain. Find it under **3D Paint → Generators → Wear and weather**.
- Start with **Rubbed Finish**, **Chipped Finish**, or **Splintered Timber**. Adjust edge growth and distortion, protect recesses, and choose between wear, splinters, or both. Use a bundled wood scan or drop in a custom grain image.

## 0.97.23

- **Grunge slot like Marmoset's.** Every grunge input is now a small square: drop a picture or a Textures tile on it, or click it to open a little gallery of the program's grunges (with search and Browse files…). Name, Choose…, Clear and Tri-planar sit beside it, and Tiling / Rotation / Contrast / Level are two to a row. The three zone grunges (edges, cavities, flat) are folded into one **Grunge by zone** group that opens when you use one.
- **Scratches pulled out of real scans.** The wear generators' default scratch type is now **From a scan (best)**: the scratches are extracted from a scan picture (default: scored steel; pick any scratched scan or grunge, with its own Tri-planar tick), so they look like real scratches instead of drawn lines. The older drawn types stay in the list.
- **Fill black / Fill white act like Clear mask.** They replace the whole mask, effect rows included, with plain black or white (one undo step).
- **New material and Reset to default** buttons at the top of the material editor. Reset puts the material back to a plain grey with default settings (undo brings it back).
- **Other scratch types** for the wear generators: Fine, Curved, Dirty and broken, Deep gouges, Cross-hatch, Swirl (circular) and Hairline, with **Scratch length** and **Scratch thickness** sliders. Scratch frequency now goes up to 400 (and you can type a higher number).
- **A stray "null" under Breakup** in the wear generators' settings is gone.
- **Reset view button in the 3D view.** In the 3D bar (under **⋯** in 3D Paint) **Reset view** throws away everything the 3D view keeps for itself (its copies of the maps, the sky, its render targets, the model's buffers) and builds it again from your painting. Your painting is not touched. Use it if the model shows blocky or wrong shading.

## 0.97.22

- **Choose where Gouache keeps its data.** Preferences › Speed › **Data folder**: pick a folder on another drive to keep saved materials, the Library, skies, grunge, AI add-ons, settings, autosave copies and the Exports folder off the C drive. When you change it, Gouache restarts, copies everything to the new folder, checks the copy, then removes the old one (a big library can take a few minutes). **Default** moves it back. Your own .gouache files stay where you saved them.
- **Smoother diffuse sky light.** The soft light from a sky picture with a bright sun is now averaged over a wider area, so the sun no longer lights a model in lumps.
- **After switching the texture size (4K) the model's maps are rebuilt again a few moments later**, in case the first rebuild came out blocky or empty.

## 0.97.21

- **Show in Explorer from the shelf.** Right-click a Material, Smart material, Smart mask, Texture, Alpha, Environment, Generator, Brush or Decal in the shelf and choose **Show in Explorer**. The item is saved as a file in the app's Exports folder (one folder per category) and shown there, ready to edit or share. In the browser version it is **Save a copy…** instead.

## 0.97.20

- **Shelf icon row (3D Paint).** A row of icons along the top of the shelf switches between Brushes, Materials, Smart materials, Generators, Filters and the rest in one click.
- **Filter and effect pop-ups are a gallery.** Find a filter… and Effects… show picture tiles in folders, and the window can be resized by dragging its corner.
- **Grunge for each zone of a wear generator.** Use wear now has a Contact wear grunge (instead of the built-in clouds) and a Scan influence grunge: choose Contact wear, Scan influence or any picture from Textures. They follow the row's projection (World = triplanar).
- **Grunge by zone on every generator, Mask builder included.** Edge wear, Dirt, Dust, Moss, Rust, Chipped paint and the rest now have three optional grunges: one for the **edges**, one for the **cavities** and one for **top and flat surfaces**, each with its own strength, tiling, turn and Triplanar tick (built-in, scans or your own pictures).
- **Redo preview works again** for smart materials (it was asking for a preview picture that no longer exists).
- **Saved materials load even if one record is bad.** One unreadable saved material used to make every handmade smart material and material vanish from the lists; now only the broken one is skipped, you are told how many, and nothing is deleted.
- **Every grunge has a Triplanar tick.** The Breakup grunge, Contact wear, Scan influence and Peeling paint's Paint scan can each be set to triplanar on its own. Peeling paint can use any grunge as its paint scan.
- **A left-hand panel stops above the shelf.** The brush panel (or any left column) ends where the shelf begins, and the shelf runs under it.
- **Sliders show their full name when there is room.** Labels grow as you stretch the panel instead of staying cut off.
- **Invert and Levels are back in the layer right-click menu.**

## 0.97.19

- **Heat halo goes into the layer.** A weld painted on a paint layer now paints its heat halo into that same layer, under the bead, so there is no extra layer and one undo removes both.
- **Smear, Smudge and Ctrl-smooth are lighter on the model.** Their dabs are spaced further apart and only the dab's own area is cleared each time, so painting with them lags much less.

## 0.97.18

- **Filters and Layer Styles in the shelf.** Browse 60 filter previews rendered in Gouache. Drag a filter onto a layer or its mask, or between layers to create an editable filter layer. Drag a layer style onto a layer to open its settings.
- **Searchable layer effects.** Right-click a layer and choose **Effects** to find filters for the layer, its mask, or a new filter layer.
- **Brush settings stay in reach.** Brush search stays at the top, and the left dock extends below the viewport when the shelf is open.
- **World Space Normal Brush.** Choose it from the **Layer** menu in 3D Paint. Aim from the camera or set azimuth and elevation, adjust direction strength, and preview in World Normals. Strokes keep a consistent direction across UV seams and export through the Normal channel.

## 0.97.17

- **Non-destructive texture resizing in 3D Paint.** Switch each texture set between 1K, 2K and 4K. Gouache rebuilds supported UV and projected brush strokes, painted masks, and material channels at the chosen size. The source survives saving and reopening a 3D Paint project.
- **Preserved raster detail.** Lowering the working size keeps the original texture pixels. Local raster edits retain the original detail outside the edited area. Specialist effects such as welds and stitches retain their painted pixels.
- **Export at the output size.** Export supported strokes and masks at 4K while working at 1K. Height-derived normal shading keeps its strength across resolutions.
- **Cancellable rebuilds.** Press Stop to keep the current size. A completed size change clears undo history for the selected texture set.

## 0.97.16

- **Arcane-inspired paint** adds an editable Stylize layer with broad and fine directional strokes, dry bristles, and separate shadow and light tints.
- **World Direction normal brush** paints a shared direction across UV seams in 3D Paint. Preview the result in Material Lit or World normals and export it through the Normal channel.
- **Comic Crosshatch** adds animated ink and a moving key light. Pick a built-in pattern or import a hatch image, then set outline width, colour, opacity, and wobble independently.
- **3D Paint projects** restore each texture set's shader settings and custom hatch texture when reopened.

## 0.97.15

- **Masks paint live on the model.** Painting a mask that has generator or filter rows now shows on the 3D model while you paint, not only when you let go of the mouse.
- **High pass has an Invert tick** (filter dialog, filter layers and mask rows): it swaps light and dark detail.
- **Weld paths keep their settings in the Brush settings** (like stitch paths), including Use as Brush and Draw weld path.
- **Known gap:** a weld painted straight onto a paint layer has no separate heat-halo layer any more (it used to add one). Painting the halo into the picked layer is next.

## 0.97.14

- **Export baked maps.** The export window has an **Export baked maps** tick (also when you send to a game engine): the set's baked maps (Normal, AO, Curvature, Thickness, Position, World normal, ID, Height) are saved beside the textures with a Mesh_ prefix, each with its own tick so you can leave one out. A set without baked maps says so.
- **Save As like Photoshop.** Ctrl+Shift+S opens the standard file window with a **Save as type** list (Gouache, Photoshop, PNG, JPEG, Targa, TIFF, DDS, OpenEXR, WebP), then a small window with that format's options (PNG bit depth, JPEG quality…). In a browser one window holds the name, the type and the options. 3D Paint keeps its project / textures choice.
- **Navigator pip.** When you are zoomed into the canvas, a small picture of the whole canvas appears in the corner with a frame showing what is on screen. Drag the frame, or click the picture, to move around. **View › Navigator** turns it off.
- **No more hidden brush settings.** The 3D Brush tab always shows every setting (the **Show all settings** tick and the hiding are gone), grouped with Simple / Advanced and search, also for the weld, stitch and surface detail brushes. Reset brush and the stroke preview no longer stay pinned over the settings on a short window.
- **A grey base material in 3D Paint.** Where the layers leave the model see-through (for example a black mask on the bottom layer) a plain grey material shows instead of the mesh disappearing. Only an Opacity map cuts holes.
- **Faster painting.** Painting on a mask with several generator or filter rows redraws the picture less often while you paint (the result when you lift is exact), and the brush outline on the model no longer reads the graphics card back on every move.
- **Mac.** A macOS build (universal, Apple silicon and Intel) is made after each Windows release and put on the same release page as a .dmg. Menus show ⌘ ⌥ ⇧ on a Mac and the memory settings read the Mac's RAM. The app is not notarised: the first time, right-click it and choose Open.
- **Fewer flashes when you pick a tool brush.** Choosing a weld, stitch or surface detail no longer rebuilds the side panels when the Brush tab is already showing.

## 0.97.13

- **Brushes library in Paint like the 3D Paint shelf.** The Brushes panel has a **search box** (finds a brush in any folder), **favourites** (a star on each brush, a Favourites section on top and a ★ button to show only those), tile size **S / M / L**, and a **list view** with the brush names.
- **Grouped settings for the other tools.** Smudge/Blend, Dodge, Burn, Heal and Clone settings use the same folding groups, **Simple / Advanced** switch and search as Brush and Eraser.

## 0.97.12

- **Smoothing groups.** A **Smoothing groups** row in the Bake tab (Geometry) and in 3D Paint's Model section: **File's own**, **Smooth all** (removes the smoothing groups, so the whole model shades smooth) or **Auto by angle** (edges sharper than the angle stay hard, the rest shade smooth), with an Angle slider. Only the normals change; UVs and triangles stay, so painted textures and baked maps still fit, and File's own brings the original back.
- **Real pictures for the Generators.** Every tile in the shelf's Generators category now shows the generator as a black-and-white mask on the Material preview model, instead of a drawn stand-in.
- **Updated Material preview model.** The preview low-poly and its baked maps are your updated ones. **Load preview material and mesh maps** now brings in Normal, Ambient occlusion, Curvature, Height, Thickness, Position, World normal and ID, with a plain grey material.

## 0.97.11

- **Shorter 3D Paint bar.** The bar above the 3D view keeps shading and **Mirror X Y Z**; **Show** (Metal view and the channel list) and **View** (snap to a side, Perspective / Orthographic) are small buttons that open a pop-up, and the radial choice moved into the Mirror ▾ pop-up.
- **Tools shelf is thumbnails only.** Welds, Stitches and Surface details show just their pictures. Pick one and its settings (sliders, colour, draw path) appear in the **Brush settings** panel, which comes forward by itself.
- **Generators in the shelf.** A new **Generators** category lists the mask generators (baked maps, wear and weather, gradients, noise and grunge) as tiles. Click one to add it to the selected layer's mask, or drag it onto a layer or onto the rows under a mask. A layer without a mask gets one.
- **Fill white / Fill black on a mask** fill the mask itself (or the selection) instead of adding a Fill row, so a black fill clears the mask.

## 0.97.10

- **Creative weathering tools.** **Ghost Decal** (Filter › Edges and relief, or Stylize in the Filter Gallery) ages a sticker layer with torn paper, adhesive residue and protected paint. **Rust & Runoff** and **Mineral Buildup** are new mask generators (rust, corrosion pits, rain streaks, waterlines, crust and leaks, following the mesh maps and UV islands). **Sealant Bead** draws an editable surface path with a round, tooled or flat profile.
- **Tools group.** Welds, Stitches and Surface details are one **Tools** category in the 3D Paint shelf, with three foldable groups.
- **Welds, stitches and surface details no longer add a layer.** They paint onto the paint layer you picked, or its mask. On a material layer they ask you to pick a paint layer.
- **Shorter top bar.** Size, Opacity, Flow and Hardness stay; **Stroke**, **Dynamics**, **Texture** and **Symmetry** are small buttons that open a pop-up with just those settings. **More** still opens the second row.
- **Brush panel.** Settings sit in folding groups, with a **Simple / Advanced** switch and a **search box** that finds any setting, even a hidden one.
- **Brush folders by medium.** The library is grouped as Pencil and charcoal, Ink and pen, Paint, Airbrush and spray, Blend and smudge, Texture and grunge, Effects, Retouch and erase, Stamps and shapes, and Welds. **By set** brings back the old list. The folder of the selected brush opens first.
- **Border lock.** Moving or scaling a layer snaps its edges and centre to the canvas edges and centre. Hold Alt to turn it off for one drag, or switch it off under View.
- **Convert** no longer makes a flat normal map after 3D Paint has been used, and rebuilds a flat one with a fresh shader if it ever happens again.
- **Reset brush** stays in view at the foot of the 3D Brush panel.

## 0.97.9

- **Stitches** adds 19 presets in the 3D Paint shelf, including baseball lacing, garment seams, piping, bar tacks, buttonholes and darning. Paint freehand or draw editable paths with the seam brushes. Adjust needle holes, thread relief, puckering, damage, fray and variation. Editable paths save their settings and random seed with the project.
- **Surface Details** adds seven material brushes for hammer dents, scored gouges, paint chips, corrosion pits, grime, rust and cast-metal grain. Adjust spacing, relief, color and roughness independently.
- **Welds** offers Standard, Narrow and Sharp presets, with bead fusion and edge blend controls. Paint freehand, draw an editable weld path, or load a regular brush tip. Bare-metal welds can add a heat halo that responds to pen pressure.
- **Embroidery Patch** adds Tatami, Satin and Woven Twill fills, clearer thread relief, and a wrapped Merrow border.
- **3D Paint** samples height at UV island edges without pulling in empty texture space when computing the surface normals.

## 0.97.8

- **The 3D Paint shelf is like Substance Painter's.** The list on the left has a category with an icon for each: **Brushes · Materials · Smart materials · Smart masks · Alphas · Textures · Decals · Environments · Mesh maps · Tools · Projects**. Smart materials and Smart masks are categories of their own now (they were chips inside Materials).
- **Quick bar on every category:** search, **★ favourites** (a star on each tile), **🕒 recent**, tile size **S / M / L**, **tiles or list**, and each category's own buttons (New material…, Import…, Save brush…).
- **Brushes for 3D.** The new **Brushes** category lists the brushes that work on the model with the current alignment (with UV alignment, the default, every brush but Line blend); **All brushes** shows the rest, and a brush that brings its own alignment keeps its **3D** badge. **Alphas** lists the brush tips.
- **Condensed brush settings in 3D Paint.** The Brush tab keeps the stroke preview and the stencil switch at the top and folds the settings into groups (Stroke, Texture, Pressure, Paint feel, Tip shape & dynamics). Settings that do nothing with the current alignment are hidden; **Show all settings** brings them back. The Brushes panel left the right dock in 3D Paint, because the shelf has it now (an older saved layout loses it once; Window › Brushes brings it back).
- **Pressure without a pen** (Speed, Taper, Fixed) and, with UV alignment, **Smoothing** and **Lazy mouse** now work when painting on the model; they did nothing there before.

## 0.97.7

- **Textures** has 171 built-in grunges. The 50-map collection includes concrete fractures, rust, steel scratches and dents, fabric and leather grain, weathered wood, and ground textures. Browse the new **Metal** and **Dents** categories or use the existing **Scratches** and **Fabric** categories.
- **Photo to Grunge** in 2D Paint turns a photo layer into a grayscale texture. Pick Cracks, Stains, Fabric, or Tonal, adjust the live preview, and turn on **Make seamless** for tiling. **Save to Textures** adds the result to **Yours** for use in masks and generators. **Apply** updates the layer.
- **Metal Edge Wear** has **Edge growth** to spread wear beyond exposed edges. **Use Wear** adds directional scuffs to exposed areas and comes with four concrete and steel scan options.
- **Save to Materials** keeps overall and per-channel layer opacity when a material is reapplied, shared as a `.gmat`, or reused from Projects. Re-save a material from the original layer to capture opacity missing from an older saved copy.

## 0.97.6

- **Smart Materials** keep separate opacity values for each channel on layers and groups when saved, exported, and applied. Re-save older presets from the original layer stack to capture values those presets omitted.
- **Height on blank materials** works when you turn on Height, assign a texture from the shelf, or drop in an image. Gouache adds the Height map if the document needs it, so textured height can show as bump detail.
- **Saved materials** keep their **Hide the bumps below** setting when applied. Leave it off to build up Height over the layers underneath.
- **Paint and metal scans** now have small previews in the Textures shelf.

## 0.97.5

- **Metal Edge Wear** follows exposed edges with independent Edge Strength, Edge Distortion, and Edge Distortion Scale controls. Scratched Iron, Pitted Steel, and Chipped Steel add seamless photo detail. Adjust scan influence, tiling, and rotation, or use the scans separately from the Textures panel.
- **Peeling Paint** has Cracked Coat, Fine Crazing, Heavy Peeling, and Directional Cracks presets. Use the damage mask, lifted edges, or coating relief output, and add seamless detail from scans of cracked wall paint and peeling painted wood.
- **Paint Bubbles** makes clusters of raised paint blisters with adjustable size variation and clumping. **Paint Emboss** gives paint edges a raised, directional bevel.
- **Gradient and Gradient Map** use Gouache’s color picker, which stays anchored to the swatch while you edit.
- **Baked Lighting** stays available as a mesh map in 3D Paint. Enable **Add baked Lighting as a layer** to put it on the layer stack as a Multiply layer.

## 0.97.4

- **Type past the slider range** for settings such as Slope Blur intensity, Warp amount, Motion Blur distance, tiling, and Mask Builder input strength. Click the number to type a value. Controls such as opacity and sample count keep their limits.
- **Mask Builder** has Edge Wear, Cavity Dirt, Top Dust, and Low Buildup presets. Tune each input with its own strength, balance, contrast, and invert controls, then combine them with Add, Lightest, or Intersect.
- **Facing direction and position gradients** can use separate axes in Mask Builder. The grunge can use world or UV projection, and painted mesh-map inputs refresh when the document changes.

## 0.97.3

- **Slope Blur has an Influence image** in 2D Paint, 3D Paint, and mask rows. White applies the full effect, black leaves the area alone, and gray applies part of the effect. Drop in a picture or choose one from Textures.
- **Slope Blur mask rows now accept a picture as the slope guide.** The guide steers the blur, while the Influence image controls where it appears.
- **Slope Blur presets** include Soft Smear, Fine Erosion, Chipped Edges, and Edge Spread. Switching presets keeps the chosen Influence image.

## 0.97.2

- **Custom smart materials apply again:** saved materials with embedded images or masks can be added without the “Invalid string length” error.
- **Saving and applying smart materials is more responsive:** saving reads textures in the background, and applying skips duplicate texture copies and fill-layer renders.
- **Smart material thumbnails render on the Material Preview mesh** in Paint and 3D Paint. New thumbnails appear when the preview is ready. Click **↻** on an older thumbnail to replace it.

## 0.97.1

- **Layer rows like Painter:** only the selected layer shows rows under it. Click its picture to see its own effects (fx rows), click its mask to see only the mask's rows, and click the same picture again to hide them. Adding an effect or a mask row shows the rows again.
- **Hover previews:** pause over a Textures tile, a layer or mask thumbnail, a document tab, a mask row with a picture, a brush tip, or the name of a chosen picture (a generator's grunge, a guide picture, a material channel's image) and a bigger picture shows beside it, with its name and size.
- **Right-click a mask › Adjust:** every mask adjustment in one list, with **Slope blur**, **Warp** and **Grow / shrink** first, then tone, blur and edge adjustments, and All filters….
- **Right-click a layer: Add white mask and Add black mask** are the first two entries.
- **Generators use the baked world-space normal:** when a texture set has a baked **World normal** mesh map, the Light generator, Dust and Snow on top, the Direction mask row and the Hand-painted look's lighting follow it (with the high-poly's detail) instead of the low-poly's smooth shape.

## 0.97.0

- **The Bake panel without tabs, laid out like Marmoset with a bit of Painter:** the Quick loader and the bake group tree at the top (Low and High stacked on the left, the clicked group's settings beside them), then foldable sections: **Geometry** (cage, up axis, **Show high** / **Hide low**, Front, Back), **Output** (size, anti-aliasing, padding, sending), **Maps**, **Fix the bake** and **Bake log**. Folded sections stay folded next time.
- **Maps** is a ticked list: **⚙** unfolds that map's settings right under it (open as many as you like), **🔍** shows that map on the model (press again for the lit material).
- **Bake log** (like Painter's): what each group matched by name, groups whose low-poly or high-poly has no partner, and a line per bake with its maps, size and how long it took.

## 0.96.9

- **Smart material pictures like Substance Painter:** saving (or updating) a smart material now shows it on the Material preview model, over a grey base, from the same angle as the built-in ones, instead of a screenshot of your 3D view. Your project is not touched. The ↻ button under one of your smart materials makes its picture again (for ones saved before).
- **Bake groups like Marmoset:** the Bake tab has a **Quick loader** (Low and High slots: drop a file, Load…, ↻ load it again after changing it, ×) and a **tree of bake groups**, each with its Low and High parts. Parts named alike (crate_low / crate_high) get a group of their own; the rest go in **Default**. Drag parts between groups, **+ Group**, double-click to rename, × to delete, **Auto** to group by name again. Each group has an **eye** (hide it in the view), a **Bake** tick (leave it out) and its **own colour**: **Group colours** shows each part of the low-poly in its group's colour. Inside each group are a **Low** and a **High** folder (fold arrow, count, their own eye; drop parts on them). Click a group to see its own settings beside the list, like Marmoset's inspector: **Own cage** (its own Front / Back distance) and **Skew** (lower makes the whole group's rays shoot straighter out of the surface; painted skew still applies on top). The Quick loader and the group list now run across the whole Bake panel, with Explode, Match size and Move under the group settings, and the UVs card stays on one line until you press Review….
- **Skew and offset painting in the Bake tab ignore symmetry** (the 2D mirror and the 3D mirror); the symmetry controls are hidden there.

## 0.96.8

- **Save as fits its window again:** in 3D Paint the choices no longer spill off the side, and the Continue button is fully shown.

## 0.96.7

- **3D Paint: the brush preview is back at the top of the Brush settings**, and stays in view while you scroll them.
- **Blending, Ctrl smoothing and Liquify on the model now follow mirror and radial symmetry**, like painting does.
- **Square brush, redone:** a full square tip (edge to edge), 0 spacing for a solid stroke, and its size follows pen pressure.

## 0.96.6

- **Smart materials:** double-click a smart material (or smart mask) to add it; dragging one onto a spot where it can't go now tells you where to drop it.
- **Bake tab, fitting the high-poly:** **Match size** scales a high-poly exported in other units (tiny or huge) to the low-poly's size, with a hint when they differ a lot. **Move low / Move high** show arrows in the view to move either model; **Reset** puts them back.
- **Bake groups, like Marmoset:** each part of the low-poly is baked only from its own high-poly parts. Group by name (_low / _high), by material, or by hand (a group number per part). **Explode** spreads the groups apart in the view to check them; the bake is the same either way.
- **Outline tick on the Standard (PBR) and Skin looks**, with width and colour.
- **New painting defaults in 3D Paint:** UV alignment, backface culling on at 90°, Object size space. Ctrl + drag smoothing now always works: it switches to Tangent | Wrap by itself while you smooth.
- **Importing mesh maps:** pictures that are not a baked map (Albedo, Roughness…) are no longer skipped; they come into the project (Textures › Yours and the Project shelf).
- **Mirror and radial symmetry work with UV alignment.** Before, symmetry was switched off for every brush with UV alignment (that is why graffiti brushes didn't mirror). Each mirrored dab now finds its own spot on the model, and its angle follows the texture there. The material brush also paints all its channels with UV alignment now.
- **Brushes with their own alignment in 3D Paint:** graffiti brushes paint with Tangent | Wrap (so drips run down the view), and so do blending, liquify, healing and clone brushes. They carry a small **3D** badge in the brush list in 3D Paint; picking one switches the Projection setting for you, and picking a plain brush puts your own setting back.

## 0.96.5

- **3D Paint keeps only tools that work on the model.** Move, Fill bucket / Gradient, Marquee, Lasso, Magic wand and Pen are gone from 3D Paint, and their keys do nothing there (Polygon fill, the mask tools bar's Box and Lasso, and the Surface Path do those jobs). Paint is unchanged.
- **Hand, Zoom and Eyedropper work on the model:** Hand drag moves the view, Zoom drag zooms, the Eyedropper picks the colour where you click (keep the button down and move to keep picking).
- **Pick a colour from anywhere on the screen**, also outside the app: choose the Eyedropper again when it is already chosen (its button or I), drag off the app window while picking, or use the eyedropper button in the Colour panel.
- **Gradients from the screen, like Substance Designer:** Pick from screen in the Gradient tool and in Gradient map. The app steps aside, shows a copy of your screen, and the colours along the line you drag become the gradient in that order. Esc cancels.
- **Polygon fill's highlight is plain orange** again (no checkerboard).

## 0.96.4

- **Pixels beyond the canvas are kept:** moving or transforming a layer partly off the canvas no longer cuts it off. Move it back and the hidden part comes back (undo works as usual), and the hidden pixels are saved in the .gouache file.
- **Crop › Delete cropped pixels** (on by default, as before). Turn it off and what the crop box leaves out stays hidden: pick Crop again and drag the box out over the dashed outline (or press **Reveal all**) to bring it back. Tilted crops can keep it too. Cropping larger than the canvas also brings hidden pixels back.
- **Smart materials made from Library materials are much smaller**: they remember which Library material each layer uses instead of copying its pictures, and fetch it again when added. This also works after reopening a project. To shrink a smart material you already saved, add the Library materials again and save it again.
- **Smart materials that cannot be added now say why** (for example, not enough graphics memory) instead of silently adding nothing.
- **Polygon fill's hover highlight is now a dithered golden yellow checkerboard laid out by the model's UVs**, like a UV checker, so you can see the faces and how the UVs run. Select part keeps its blue.
- **Save as… (Ctrl+Shift+S) now lets you pick any file type** Gouache can write: the Gouache document, a layered Photoshop file, or one flat picture as PNG, TGA, DDS, TIFF, EXR, JPG or WebP. In 3D Paint it offers the project or textures for a game engine. Ctrl+S still saves the document.
- **Ctrl+Shift+E opens Export textures for a game engine.** (The picture export is in File › Export… and in Save as.)
- **Unreal materials explain themselves:** each node that feeds the material carries a green note saying where it goes (Base Color, Emissive, World Position Offset…). If the setup script cannot make a wire, a red note says exactly what to connect, and a summary box lists them all. Master materials from older versions are rebuilt once with the notes.
- **Roblox:** Send to › Roblox Studio writes the SurfaceAppearance maps (Color, Normal, Roughness, Metalness, up to 1024 px) and an FBX. The new Gouache plug-in for Roblox Studio (Plugins tab › Gouache › Live link / Get now) builds MeshParts with their SurfaceAppearance straight from Gouache.
- **Two-way links:** Blender (sidebar › Gouache tab), Unity and Unreal (a Gouache menu) can now send to Gouache: a changed model (your painting is kept), a high-poly for the Bake tab, a material's textures (they become a material layer and stay in Materials), and from Blender the 3D view itself. Update the Blender add-on and the Unity/Unreal links from the export window to get them.

## 0.96.3

- **De-light filter in Paint** (Filter › Adjust › De-light…, also in the Filter Gallery and as a filter layer): removes lighting baked into a photo, with Even out lighting, Lighting size, Lift shadows, Tame highlights and Saturation, previewed live like the other filters.

## 0.96.2

- **No more herringbone on shiny baked models:** baked normal maps are kept with fine (16-bit) steps inside the app, exported from the Bake tab as 16-bit PNGs, and the model's final normal is built with fine steps too. Normal maps exported as ordinary 8-bit pictures get a very fine grain instead of the stepped contour lines that bent at every triangle (the zig-zag on chrome).
- **No more swirls at full roughness:** the blurriest environment reflections were tiny pictures mixed from too few samples, so smooth, very rough surfaces showed blocky swirls. They are now larger and mixed from more samples.
- **Height depth with several texture sets:** each set is now displaced by its own height map, not the selected set's.

## 0.96.1

- **No more breaks at UV seams in generated masks:** on a model, Warp rows (and the Warp filter) now push the picture along the model's surface, so both sides of a UV seam move together, and a generator's Distort roughens edges and cavities on the surface instead of reading from a shifted spot of the texture. Smart masks and smart materials that use them are seamless again.
- **Drop a texture tile on a generator's Grunge box** (from the Textures panel or shelf): it becomes the grunge. This works for every generator including the Mask builder, Slope blur's picture box, the Fur pattern, and a mask's Picture row (its picture is replaced).
- **Grunge contrast and level** sliders for a generator's grunge.
- **Slope blur is seamless on a model too** (the mask row and the Slope blur filter): the smear follows the model's surface across UV seams. The filter has an "Across mesh seams" tick to turn it off.
- **Baked normal maps match other apps:** the baker now works out the surface directions of the model the standard way (MikkTSpace, used by Blender, Marmoset, Substance, Unity, Unreal and Godot). FBX low-polys used to get these directions polygon by polygon, which left a zig-zag, triangle-by-triangle pattern on shiny, smooth surfaces when the map was used anywhere else. Re-bake normal maps made with earlier versions.
- **Gradient map, rebuilt:** a grid of small gradient previews to pick from (click one, the picture updates live); an editor for the colour stops (click under the strip to add one, drag to move, drag away to remove, colour and position boxes, Spread evenly, Flip); **Save as new / Update** your own gradients (shared with the Gradient tool, kept for future projects; right-click one to rename, duplicate or delete; Import / Export to share); **Pick from picture** (drag a line across the canvas or the model and its colours become the gradient, dark to light); blending **Smooth / Linear / Hard**, a **Steps** slider for toon-like bands, **Input dark / light** and **Strength**.
- **Levels is smaller and sharp:** drawn at the screen's real resolution, shorter, the histogram tinted per channel with the cut-off parts dimmed, and number boxes for every handle.
- **Baked maps under Generators:** right-click a mask › Generators now starts with Ambient occlusion, Curvature (both, edges or cavities), Thickness and Height. Each row has **Balance**, **Contrast** and **Invert**, like Painter's.
- **A short menu for the mask:** right-clicking a mask thumbnail now shows only mask things: make it (Paint, Fill white, Fill black, Generators with the baked maps first, Noise and grunge, Picture, ID colour, anchors), change it (Levels, Invert, Blur, More filters) and its own commands (copy, paste, clear, flatten, save as smart mask, delete). The layer's commands stay on the layer's name. Works in Paint and 3D Paint.
- **L is the Lasso again in the 2D canvas** (Shift+X still turns symmetry on and off). In 3D Paint, L stays Mirror X.
- **The fill layer button uses a highlighted material once:** after it adds that material the highlight clears, so the next press adds a plain base material.

## 0.96.0

- **Scripting:** Window › Scripts… lets you write, run, save and share scripts that drive the app (layers, materials, masks, filters, brushes and strokes, selections, 3D Paint texture sets, any menu command). A whole run is one undo step, Stop stops it, mistakes are explained in plain words, and examples are included.
- **Record:** press Record, use the app, and what you did becomes a script you can run again.

## 0.95.9

- **3D gradient points on the flat canvas:** each point shows on the texture where the model's surface is nearest to it; drag it to slide it over the surface, and Add point works with a click on the canvas too. Delete removes the selected point there as well.
- **Quick mask is switched off for now** (Q, the Select menu item and the button are gone); an old one that is still on can be left as before.

## 0.95.8

- **Tidier menus:** the File menu keeps New, Close, Open, **Open recent ▸**, Save and Save as on top, with **Import ▸**, **Export ▸** and **Content and add-ons ▸** for the rest (the Welcome and Launch screens moved to Help). The layer right-click menu keeps Add mask, New fill layer, Group, Duplicate, Clear, Merge down and Delete on top, with **Mask ▸**, **Layer style ▸**, **Filters and effects ▸**, **Convert ▸**, **Smart material ▸** and **Send to ▸**.
- **3D gradient:** coloured points placed around the model, blended by distance, as a **mask generator** (✦ › 3D gradient) and a **layer** (Layer › New › 3D gradient layer; any material channel can use it). Drag the dots and their X/Y/Z arrows in the 3D view, Add point then click the model, Delete removes a point; each point has a colour and reach, and Softness sets how smoothly they blend.
- **Lights:** the lighting preview is instant: while you change lights the model is lit live, and the shadowed bake follows after a short pause (it no longer restarts all the time). Lights glow in the view and stay at its edge when they are off-screen; the selected light has move arrows and a turn ring (spots can now point anywhere, **Aim at the model** resets them), and **Delete** removes it.
- **M** goes back to the lit material view in 3D Paint and the Bake tab, like Painter.
- **Convolution kernel** filter (3 × 3 or 5 × 5 grid with presets: sharpen, edges, emboss, outline, blur…), as a filter, filter layer, layer effect and mask filter.
- **Mesh maps from your normal map:** in Bake mesh maps, Curvature (with edges and creases), AO and Height can come from the set's normal map (imported or baked) instead of being baked from the model.
- **Transform on a material** moves what was painted (its mask), keeping the rest hidden; with a lasso or polygon selection only the painted part inside it moves.
- **Wireframe colour** in the 3D settings (Viewport display); the UV lines use it too.

## 0.95.7

- **Generators take your own grunge:** every mask generator (Edge wear, Dirt in cavities, the Mask builder and the rest) has a **Grunge** input in Properties. Pick any texture from the Textures panel (photo grunges, mixed, generated or your own) or drop a picture on it, and it breaks up the mask instead of the built-in noise. Grunge tiling, rotation and Invert are there too; Breakup sets how strongly it eats in. With the World projection it is laid over the model from three sides, so there are no seams.
- **Grunge maps at 4K:** File › Content… can now fetch the 4K originals of the 76 photo grunges (scratches, fingerprints, smears, stains, dust, leaks, cracks, rust…). They are free (CC0, from ambientCG) and are used in place of the 1K ones from then on. **Back to 1K grunge** removes them.
- **New photo grunge:** Swirled smears.
- **Polygon fill follows symmetry:** with mirror X/Y/Z or radial symmetry on, the matching polygons on the other sides fill in the same click.

## 0.95.6

- **21 new smart materials:** weapons and armour (Handled Gunmetal, Blued Steel, Battle-Worn Plate), sci-fi (Sci-fi Hull Paint, Anodised Aluminium, Glowing Trim), fantasy and characters (Ornate Gold, Enchanted Iron, Weathered Skin), stylised hand-painted (Wood, Stone, Steel, Gold, Leather) and the everyday staples (Painted Steel Worn, Smudged Chrome, Dusty Rubber, Matte Plastic, Forged Iron, Tarnished Silver, Stained Aluminium).
- **24 new smart masks:** battle damage, blade scratches, bullet nicks, grip wear, scorch marks, torn coating, gashed paint, moss in cavities, water streaks, sun-bleached top, snow on top, sand in crevices, mud splash, ground dirt, surface leaks, dust in occlusion, painterly edge highlight, top light, hand-painted cavity shade, colour variation, and technical ones (height, ambient occlusion, curvature edges, thin parts).
- **The older smart materials and masks are updated:** wear, dirt and dust break up unevenly now (no more even bands), and wear and dirt layers have a little height so they catch the light.
- **12 mixed grunges** (Textures › Mixed), blended from the photo grunges with the Grunge Mixer's own blend modes, and used across the new smart materials and masks.
- **Delete every layer:** you can now delete all the layers. A fresh default takes their place in the same undo step: a plain grey **Base material** in 3D Paint, the plain **canvas** (in the document's background colour) in Paint.
- **Smoothing moved to Ctrl + drag** in 3D Paint, so it never gets in the way of straight lines: **Shift + click** only draws straight lines again. The Painter-style flow and rotation drag moved from Ctrl + left-drag to **Ctrl + middle-drag** (Ctrl + right-drag still sets size and hardness).

## 0.95.5

- **Projection section in 3D Paint** (like Substance Painter): Alignment (Tangent | Wrap, Camera, UV), Backface culling with an angle, and Size Space (Object, Viewport, Texture).
- **Polygon fill tool** in 3D Paint: click or drag over the model to fill a whole Face, Triangle, Loop or UV island with the brush colour (white on a mask, Alt+click black).
- **Shift + drag smooths** the paint in 3D Paint, like 3D-Coat. Shift + click still draws a straight line.
- **Instant colour picking** on the model: the colour changes as soon as you press the pick key and follows the pointer without a pause.
- **[ and ] resize the brush** with the outline showing at the new size straight away, even without moving the mouse; holding the key resizes faster and faster.
- **Tool tooltips show the right key** for the tab you are in (Brush is B in Paint and 1 in 3D Paint), including keys you changed.
- **Wireframe opacity** slider (3D view settings and Preferences › Look).
- **Edge and cavity masks reach further, like Painter's:** generators such as Worn edges, Dirt in cavities and Chipped paint now spread away from edges and grooves (more with Width), and faint curvature maps are read more strongly, so wear shows on models whose curvature bake is subtle.
- **Smart material and smart mask thumbnails** now show them on the Material preview model, from an angle; smart masks in black and white, like Painter.
- **Fixed:** turning Quick mask on and off left an orange tint over the whole model.

## 0.95.4

- **See your lights before you bake.** On the Bake tab's **Lighting** page the model now shows a quick bake of your light rig by itself, with its shadows. Add a light, drag it, change its colour or strength and the model updates within a moment (a rough preview first, then a sharper one). Press **Bake** for the full-quality result. The switch **Live preview on the model** turns it off.
- **Paint stays where you paint on the model.** With the brush set to Surface wrap (the default), a stroke could also land on a part of the model hidden behind the one you were painting, for example on the neck under the chin while painting the corner of the mouth. Hidden parts no longer take paint; paint still reaches just behind a raised edge such as a lip.
- **L turns left–right symmetry on and off.** In 3D Paint it switches Mirror X. Shift+X still works too. The Lasso no longer has a key of its own (Shift+L still switches freehand / polygon while it is chosen); give it one in Edit › Keyboard shortcuts if you like.

## 0.95.3

- **FBX import:** text (ASCII) FBX meshes can now be imported, including the Dragon model.
- **Cancel mesh imports:** use Stop on the loading bar to cancel a large model import.

## 0.95.2

- **Smaller 4K materials.** New switch (on by default, in Preferences › Memory and disk and File › Content…): in 4K materials, roughness, AO, metal and height are kept at 2K while colour and normal stay 4K. Those maps take a quarter of the memory and disk and look almost the same.
- **Less graphics memory for materials.** Grey material pictures (roughness, metal, AO, height) are now kept in one channel on the graphics card instead of four: a quarter of the memory, with no loss. Together with the 2K switch, a 4K material's pictures use well under half the graphics memory they did.

## 0.95.1

- **Which way is up.** The New 3D Paint Project window and the Bake tab have an **Up axis** choice: **Auto** reads it from the file (FBX and glTF say which way is up; OBJ counts as Y up), or pick **Y up** / **Z up**. It is remembered, and changing it after picking a model turns that model straight away. A Z-up model, such as one from Unreal, no longer comes in lying on its back.
- **Turn 90° buttons** (X, Y, Z; Shift turns the other way) under the Model list and in the 3D view's ⋯ menu. Painted textures stay on the model; in the Bake tab both models turn together.
- **Export up axis.** OBJ and FBX models follow the engine: Z up for Unreal and Blender, Y up for Unity and Godot. You can change it in the export window. A .glb is always Y up.

## 0.95.0

- **UV tiles (UDIMs), the Substance way.** A UDIM project now has **one texture set per material**, with its tiles listed under it. The tiles share one canvas and one layer stack, so a brush stroke, a fill or a blur carries straight across a tile border with no seam. Click a tile in the list to see it on the flat canvas. Texture size is per tile. Exporting writes one picture per tile (`Name_BaseColor.1001.png`, `.1002`…) and the model keeps its UDIM UVs; a .glb gets the tiles as one picture with matching UVs. Bake mesh maps bakes into the tiles too. Older projects with one set per tile still open as before.
- Tile rows above the first (1011 and up) are now found in the right place (the old tile code read them upside down).
- **Instance to sets.** Right-click a material › **Instance to sets…** to put linked copies in other texture sets: change it in one and the others follow. **Unlink instance** makes a copy its own again. Triplanar and planar projections are placed on the whole model, so patterns line up across sets and tiles.

## 0.94.10

- **Dense models feel much lighter.** The brush outline under the mouse was rebuilt on almost every move over a curved model, and each rebuild made the graphics card wait. It is now made once per brush, so hovering and painting no longer stall (about 7 seconds saved over 40 mouse moves in our tests).
- **Big models turn smoothly.** Models of 300,000 triangles or more are drawn a little lighter while you turn, move or zoom them, and sharp again the moment you stop (Preferences › Speed to switch it off).
- **Less work during a stroke:** the shadow is redrawn when you lift the brush instead of several times a second while painting, and the mirror cursor no longer redraws the whole model for every dab.
- Fixed a stray word "null" under the Model list in 3D Paint.

## 0.94.9

- **Add layer makes a regular paint layer again** in 3D Paint (no grey fill with a white mask). The Material button still makes a plain grey material.
- **Ignore polygroups from ZBrush.** The New 3D Paint project window has a tick, on by default: a model saved by ZBrush becomes one texture set instead of one set per polygroup. Models from other apps keep their materials.
- **The save question is tidier.** When closing a document with changes, **Don't save** sits in the bottom row on the left, with **Cancel** and **Save** on the right, instead of in the middle of the window.
- **Ray traced view is gentler on the graphics card.** It draws in tiles, one sample at a time, so a big 3D view on a fast card no longer gets the app shut down by Windows (a friend's RTX 3090 crashed when switching it on).
- **Smoother 3D view on some cards.** The Fur look's texture reads were rewritten so Windows' graphics layer doesn't run them for every look, which could slow the whole 3D view down.

## 0.94.8

- **Stumpy G**, a new blending stump next to Stump blend: gentler, and it blurs smoothly. The soft blend used to average only a few points across the brush, so a big blend brush left ghost circles and steps; Stumpy G uses many more points, weighted so the far ones count less, and a hair of grain so slow blends don't settle into bands. The same **Smoother blur** switch is in the Blend panel for any soft blend.

## 0.94.7

- **The new viewer is set aside for a future update.** Its button and its settings are gone for now; the normal 3D view does everything as before. Its work is kept, so it can come back later.
- **Drop several pictures at once.** Drop many pictures on the canvas and each becomes its own layer. Drop several texture files on a material in the Material panel and each goes to the channel its name says (BaseColor, Roughness, Metallic, Normal…).
- **Hand-painted materials show their settings straight away** when you add or select one. **Material channels** switches to roughness, metal and the rest; **Hand-painted look settings…** comes back.

## 0.94.6

- **Hand-painted is now a full material.** Materials has a **Hand-painted** section with every preset (Old wood, Steel, Gold, skin and more). Click one, or drag it onto the layers or the model, and you get an ordinary material layer: the hand-painted look gives its colour, and its Roughness, Metallic and Height channels are there as usual, filled in from the preset. Masks, smart materials and exporting work like any material. Its settings are in Properties. **Paint over the layers below** turns it into the classic Hand-painted layer that lights what is underneath, and the right-click menu turns that back into a material.
- **New layers in 3D Paint are plain grey.** The Add layer button makes a 50% grey material with a white mask (paint black to hide it); the Material button makes the same grey with nothing else switched on. An empty paint layer is in the right-click menu.

## 0.94.5

- **Fur you can control.** The Fur look has new settings. **Uneven fur:** random placement, random length, random direction, and patches of thick and thin fur (with a patch size), so it no longer looks like an even grid. **Fur mask:** paint where fur grows (white) and where it doesn't (black), or use a black-and-white picture; it is a map of its own (Fur mask) that you can paint like any other, and a material can set it too. **Fur pattern:** pick or drop a picture that gives the fur its general look (light grows long and thick, dark short and sparse), with sliders to make it stronger and to repeat it. Works in the 3D view and in the new viewer; the game engines get it next.
- **Ctrl+D duplicates the layer in 3D Paint** (in Paint it still clears the selection).

## 0.94.4

- **Models sent as FBX now open in Unreal and Unity.** Our FBX files left out a few records that Autodesk's FBX reader (used by Unreal and Unity) insists on: the file's ID and creation time at the top, which the code at the end of the file is checked against, and an end marker after empty sections. Both FBX writers (Export textures with a model, and Export model with UVs) now write them. Checked with three other FBX readers, including Godot's; Unreal and Unity themselves still need a try.
- **Fewer steps when sending to a game engine.** The first send to a project adds the live link by itself. For Unreal it also switches on the Python Editor Script Plugin and Editor Scripting Utilities in the project; restart Unreal once. For Godot it switches the link plug-in on; reopen the project once. After that, every send sets itself up: materials made and put on the model. In Unreal, a send made while the editor was closed is set up the next time you open it.
- **Unreal: the model gets its materials** even when the import brings in extra materials and textures, and for skeletal meshes too. The Output Log says how many material slots were set, which ones had no match, and the full reason when a material could not be made.
- **Unity: the model gets its materials** in Unity's newer material import mode too, and the model is imported again if its materials arrive after it.

- **Painting in the new viewer shows the stroke at once.** Before, each bit of a stroke was painted in the main app, read back and sent to the window, so lines showed up late and in jumps (Kenn's video). Now the window draws the brush mark itself the moment you move, only on the model, in your brush colour, opacity and softness. When the stroke is finished the real paint from the main app replaces it (so special brush tips, mirror copies and lighting come in then). Turning the view clears the mark. Switch: Preferences › Speed › Show the brush mark at once in the new viewer.
- **Turning the model in the new viewer is lighter:** the main 3D view behind it no longer redraws on every move while you turn the window; it catches up a moment after you stop (and every 0.3 s during a long turn).

## 0.94.3

- **Unity, Godot and Unreal: the exported shaders now work.** Kenn tried all three and each had errors. Fixed: in **Unity** a comment in the shader file was split over two lines (Unity read half of it as code and refused the whole shader) and the script that gives the model its materials had lost a backslash, a C# error that stops every script in the project, the live link too. In **Godot** the Panner and Retro material files wrote their settings in shader spelling (vec2/vec3) and would not load, and the live link plug-in did not start (one of its function names clashed with Godot's own). In **Unreal** the setup script left wires unconnected (the colour of a Vector Parameter and the texture coordinates never connected, so the Custom nodes showed ERROR) and the ORM texture node started with a colour texture where Unreal wants a mask texture; Velvet, Fur and Cloth sheen now feed their sheen into Unreal's Cloth input.
- **Old broken files are replaced:** the next send replaces the shared Unity shader and script written by 0.94.2 or older, and the Unreal script rebuilds the master materials it made before. Each asset keeps its own textures and settings.
- **Checked for real this time:** the Godot files were run in Godot 4.3 and 4.5 (both renderers), the Unity shaders were compiled with Unity's own shader library, and the Unreal script was run against a strict stand-in that checks every wire. Unity and Unreal themselves still need a try on your computer.
- Unity shows Fur without its strand layers for now (URP draws only one extra layer per material).

## 0.94.2

- **Brow** is rebuilt from your videos: a wide loaf-shaped brush (flat back, curved ragged front) of fine vertical fibres that stays in one position, each fibre with its own soft pastel tint (pink, mint, cream) that drifts as you drag. Drag down for a sheet of fibres, sideways for wavy streaks. Two new colour lane modes (Pastel tint and Smooth pastel) make the tints, whatever your colour is.
- **New viewer reflections:** what a reflection lands on now uses the material's normal map (its bumps) and its roughness and metal pictures, not one average for the whole material.
- **New viewer reopens:** closing the window and opening it again works now (the window library only allows one window system per run of the app, so the first one is kept and reused).
- **Painting in the new viewer is lighter:** the page's own 3D view no longer redraws on every move of the pen (the camera sync added in 0.94.1 caused that), and it waits until the stroke ends.
- **Faster start:** the app no longer reads every installed AI model and sky file into memory at start just to check they are there (a tiny marker is kept beside each file).

## 0.94.1

- **Brow** is rebuilt like Heavy Paint: a wide loaf-shaped brush (flat back, curved ragged front) made of fine vertical fibres that stays in one position, each fibre with its own soft pastel tint (pink, mint, cream) that drifts as you drag. Drag down for a sheet of fibres, sideways for wavy streaks.
- **Oil bristle** is rebuilt like Heavy Paint: the tip is a round cloud of small angular flakes, each leaving its own streak of a slightly different shade along the stroke, flat colour with ragged edges. The shaded version stays as **Oil bristle 3D**.
- **Fried fluff** is rebuilt from Heavy Paint: a ragged-sided square painted with a damascus (contour-map) marble of reds and purples that smears along the stroke and softens when you lift the pen (new brush setting "Soften at end"). **Boxes** have sharp corners and a flat colour per box. The Heavy Paint style brushes now paint at near-zero spacing so the dabs overlap themselves, which gives the stacked 3D look.
- **Charcoal** is now a long, thin, horizontal bar that sweeps a band of pixel-fine speckle, fading out at the edges by thinning the dots. Brushes have a new Grain size setting; size 1 gives single-pixel noise.
- **New viewer:** turning, zooming or moving in the window now always moves the main 3D view too (before, only while painting). Screenshots and turntables with a see-through background use the window, and the Timelapse in 3D Paint takes its pictures from it while it is open.
- **New viewer ray tracing:** reflections now show the other looks (Hologram glow, Glass mirror, Iridescent rainbow, Car paint coat, Cloth and Velvet sheen, Toon and Cel steps) and use each material's roughness and metal, and a denoiser clears grain faster while keeping texture edges sharp.
- **Line** now works like the line tool in MS Paint: press where the line starts, drag, and a straight line with round ends stretches to the pointer, then stays when you let go. Each line gets a slightly different shade.
- **Blur ice** is rebuilt as a sharp-cornered square that drags the paint under it into long, crisp bands. Smudge brushes have a new Pull setting (how far the paint travels compared to the brush), and smudging with very close spacing now pulls properly.
- **Oil** is rebuilt like Heavy Paint: a very thin, very long line that stays horizontal, made of hundreds of fibres of uneven strength, with tinted lanes and pixel-fine speckle. Drag up or down to sweep a wide sheet of fibres.
- **Fan and Fan fade now fill like a lasso made of paint**: the spot you press stays as a pivot and the shape out to your path is filled solid, ray by ray, with streaky colour (as in Heavy Paint). Brushes can also take real photo textures for their tips, and some have colour lanes.
- **Two stylised looks.** **Halftone cel**: flat colour steps with comic-print dots where light fades into shadow, shadows that turn warmer and more saturated (with a tint colour), a white highlight, a rim light and an optional outline. The dots sit on the model's surface, and **Dots follow the colour** makes dark parts of the picture get bigger dots. **Ink toon**: hard-edged shadow shapes in a cool colour, a coloured rim light along the edges (Fresnel, with a control for how much it follows the light), and a coloured outline: a darker version of each surface colour or one colour you pick, with a hand-drawn wobble. Both have presets and work in the 3D view and the new viewer.
- **A friend's picks (13 new brushes, Heavy Paint style).** A new brush set with our own versions of Heavy Paint's Blur ice, Boxes, Brow, Charcoal, Dither, Fan, Fan fade, Fried fluff, Line, Line blend, Oil, Oil bristle and Worm, rebuilt after looking at their preview strokes (Line is an even round-ended line, Worm a smooth ribbon pointed at both ends, Fan a solid fan stamp, Fan fade a dotted fan, Brow/Charcoal/Oil/Dither speckle strokes, Boxes an angular band of rectangles, Line blend the gradient strip). Some may still differ from the originals: tell us which.
- **Mixing brush upgrades.** In the Mixing brush's panel: **Mix ratio** (one slider from all canvas colour to all colour-panel colour), **Dry / Moist / Wet / Very wet / Oil** presets, **Keep paint between strokes** with **Clean brush** and **Reload** buttons and a preview of the paint on the brush, and a **Mixing palette…**: a small floating canvas to lay paint down on, stir it around, and **Pick** the mixed colour into the colour panel (Alt picks in any mode).
- **A better Blend brush.** The Blend tool (S) now has two modes in its panel. **Soft blend** (the new default) melts the colours under the brush into smooth gradients in place, with nothing dragged along. **Wet smear** is the old pull-the-paint behaviour, now with **Bristle streaks**. New *Soft blend* and *Wet smear* brushes; brushes made before keep smearing, and the ones named after blending (Blender, Soft blender, Stump blend) are soft.
- **Line blend brush** (new brush, from Heavypaint's idea). Press where the first colour is and drag to the second: a straight strip, as wide as the brush, fills in between, as a gradient from the colour under the press point to the colour under the pen, shown live and laid down when you lift. Samples this layer, or all visible layers with **Sample all visible layers**. Opacity, flow, hardness, selections, lock alpha and undo work as for other brushes. Colour maps only.
- **Switch a brush's tip.** A **Tip…** button in the options bar (brush, eraser, blend) and **Change tip…** in the Brush panel open a picker with every tip the app has (basic shapes, art media, brush packs, the ones you made or imported), with a search box. Picking one changes only the tip: size, flow and the other settings stay. **Round (no tip)** and **Original tip** put it back.
- **Line smoothness where you can see it.** The options bar now shows **Smoothing** and a new **Correction** slider for the brush and eraser. Smoothing makes the brush follow the pen a little behind it. Correction irons the wobble out of the line from the points around each spot (without rounding off corners), and the line still ends exactly where you lift the pen. A shaky test line was about five times smoother with Correction at 100%.
- **The brush list can be resized.** Drag the bar under the brush list to make it taller or shorter (double-click puts it back; the size is remembered). The Brushes group in the Paint layout also starts taller, the bars between panel groups are easier to grab, and a panel's ⋯ menu has **Make this panel taller** and **Share the height evenly**.
- **The nine new looks in Unity, Godot and Unreal.** Hologram, Glass, Fur, Iridescent, Car paint, Cloth sheen, Wax / marble glow, Halftone cel and Ink toon now go to the game engines with their own shader or material, with their settings as parameters (Unity URP: one shader with ten fur layers; Godot: a shader per look and a chain of fur layers; Unreal: master materials, with Fur as a fuzzy cloth look). They have not been run in the real engines yet.
- **Seven new looks for the model.** The Shader drop-down (3D view and the new viewer) now has **Hologram** (see-through glow, moving scan lines, a travelling sweep band, glitch slices, pulsing edge and flicker), **Glass** (bends the sky, shows the model's own back parts, tint, frost, colour split), **Fur** (grown in layers, with strands, clumping, wind and droop), **Iridescent** (colour that shifts with the viewing angle), **Car paint** (clear coat, orange peel and metallic flakes: tiny mirrors at random angles that flash as you or the light move, and melt into glitter at a distance), **Cloth sheen** (soft or satin-streaked sheen with a weave pattern) and **Wax / marble glow** (light travelling through the surface). Each has its own settings and one-click presets (for example Soap bubble, Beetle shell and Oil slick for Iridescent; Satin, Silk and Denim for Cloth; Candle wax, Jade and Marble for Wax), and keeps them per texture set. 

- **More examples on the welcome screen.** A seamless wood-plank tile and a brush sampler (ten brush looks on their own layers) in Paint, and three 3D Paint models dressed with smart materials: rusty painted metal, mossy stone and weathered bronze.

- **Physical size.** For a picture, text or decal projected on the model, a new **Real size** choice (off, millimetres, centimetres, metres, inches) shows and sets its size in real units, worked out from the model's file units (the **Model file units** setting in the Bevel settings; centimetres if you have not changed it).

- **UV filtering.** Pictures projected on the model (material pictures and mask pictures, in every projection) have a new **UV filtering** choice: **Smooth** blends between the picture's pixels, **Nearest** keeps them crisp, for pixel-art looks.
- **Custom tangents on paths.** With path points selected, **Handle length** sets how long their handles are compared with the automatic smooth ones, and **Break handles** lets each handle of a point move on its own (**Join handles** puts them back as a pair).

- **More of imported brushes comes across.** A Procreate brush's second (sub) brush becomes the app's **Dual brush** (its tip, size, spacing, scatter and count), and a Photoshop **bristle tip** becomes the **Mixing brush with bristles** (its density sets how many bristles; flat shapes give a flatter tip). The import message says what was converted.

- **Smaller installer.** Each release now also offers a smaller Windows installer (about 180 MB lighter). It fetches the Library files, skies and grunge maps when first used and keeps a copy; File › Content… can download them all for offline work.
- **Content window (File › Content…).** One place to choose the bigger Library pictures (2K or 4K), 2K skies and the AI add-ons, with the real download sizes. It opens by itself once after the update (the first start of the desktop app), and again only when new downloads are added. "Not now" is fine: nothing is downloaded until you press Download.
- **New viewer: Bevel preview on the high-poly.** With Show high-poly set to Only, the rounded-edge preview shows on the high-poly in the window too.
- **New viewer: Unfold slider.** The Bake tab's Unfold (the model sliding flat onto its UV layout) shows in the window, with each material's piece laid side by side.
- **New viewer: UDIM tiles.** A material with several UDIM tiles shows each tile's own texture set in the window, on the part of the model whose UVs fall in that tile.
- **New viewer: stays up to date.** The window follows edits made while it is open: changes to the maps (filters, layer colours, material swaps), a changed shader, and a new model, texture sets or Detail.
- **New viewer: Bevel preview.** The rounded-edge preview of the Bevel shader (3D Paint and Bake) shows in the window. The app makes the rounded normals for the window's own view once the view has been still a moment; while you turn the model the window shows the normal map, then the rounded edges return.
- **New viewer: high-poly in the Bake tab, and painting in the Bake and Paint tabs.** Show high-poly (See-through / Only) works in the window, and when a tab's paint-on-model switch is on you can paint in the window there too (skew and offset fixes in Bake, normal painting in Paint). The New viewer button is in every tab's 3D bar.
- **New viewer: decal landing ring.** The glowing ring and grid that show where a decal will land (when you arm a decal or drag one over the model) are drawn in the new viewer window too, lying on the surface.
- **New viewer: mirror copy cursors.** With Show copy cursors on, the brush ring's mirrored copies are drawn on the surface in the new viewer window, hidden where the copy lands out of sight.
- **New viewer: closer to the 3D view.** The Skin shader has its second surface highlight and takes the baked thickness map; orthographic views are lit from the eye like the 3D view; the ray tracing (shadows, reflections) follows the displaced surface when Height depth is on. The stencil in the window is exact (the wiki no longer calls it slightly stretched).
- **New viewer: Bake and Convert tabs.** The 3D bar of the Bake and Convert tabs has a New viewer button now. The window shows the model with the baked or converted maps (colour, normal, AO, roughness, metal, and the single-map views) and follows when they change. (Viewing only: painting in the window stays in 3D Paint.)
- **New viewer: selection hover.** With a selection tool armed (object, material, UV island, face, loop), the part under the pointer lights up in the new viewer window, as it does in the 3D view.
- **New viewer: shadow floor.** The 3D view's transparent shadow floor (Studio lighting › Shadow floor) now shows in the new viewer window: the model's ray-traced shadow lands on it, with the floor's height, colour and opacity. Ray tracing is switched on in the window while the floor is on.
- **New viewer: post processing.** The Shader panel's post effects (bloom, depth of field, sharpen, colour grade, vignette, chromatic aberration, film grain and filter looks) now work in the new viewer window, and in its screenshots, renders and turntables. The "Cut out transparent areas" switch is respected too.
- **New viewer: height depth.** The height depth (displacement) setting of the 3D view now moves the surface in the new viewer window too. It uses the same detail (subdivision) as the 3D view, and the surface keeps its shading from the normal map.
- **New viewer: stencil.** The stencil you set up for projection painting shows over the model in the new viewer window, in the same place, size and turn.
- **New viewer: cut-out parts.** Parts of a material with less than half opacity are cut out in the new viewer window, like in the normal 3D view.
- **New viewer: mirror guides.** The mirror planes and radial rays (when Show guides is on) are drawn in the new viewer window too.
- **New viewer: selection tint.** A selection made in 3D Paint shows orange on the model in the new viewer window.
- **New viewer: wireframe.** Wireframe and Wireframe overlay (and your wire colour) now show in the new viewer window.
- **New viewer: map views.** The C key (channels), the B key (baked maps) and the mask view now show in the new viewer window too, as a flat picture without lighting.

- **New viewer, built up:** a **New viewer** button in the 3D Paint bar opens or closes the window. **F** in the window brings the whole model back into view, **R** turns ray tracing on or off and **P** takes a picture, turning the 3D view in the app turns the window too (and the other way round), the app notices when you close the window, and the window opens where you left it.
- **Painting in the new viewer is lighter:** only the base colour travels while you drag, the picture is read back without making the app wait for the graphics card, mouse moves are applied once per screen refresh, and Preferences › Speed shows what your last stroke cost. **Paint inside the new viewer window** can be turned off (the window then only shows the model while you paint in the normal 3D view), and a message tells you once if painting through the window is slow.
- **New viewer matches the 3D view more closely:** normal maps now light the way the 3D view lights them (bumps were lit from the wrong side), the background colour, your light rig lights, the studio fill and rim lights, the Unlit and Metal views, orthographic view, and hidden texture sets all carry over; edges against the background are smoothed. Compared on the same model, material and camera, the picture matches the 3D view's within about 2 to 5 percent in brightness.
- **Ray tracing:** reflections now show the textures of what they hit, the picture is smoothed while it settles, big models are prepared in the background, and Preferences › Speed has sliders for sun shadows, darker corners, reflections, shadow softness and quality.
- **Pictures from the new viewer:** screenshots, turntables and the Render window (**Render in the new viewer**) use it while its window is open.
- **Timelapse in 3D Paint** records the 3D view, camera turns included.
- **Unreal:** the project record and setup data use the ending `.gdata`, so Unreal no longer offers to import them as data tables. Choosing the Content folder uses the project folder above it, a folder without a `.uproject` file is taken with a warning in the window, and Gouache can add the single `import gouache_link` line to an existing `init_unreal.py`. The export window no longer shows a stray "null".

## 0.94.0

- **Engine projects, variants and Update all assets.** Sending to Unity, Godot or Unreal now keeps a small `gouache_project.json` in the game's folder: the engine, your export settings, every asset sent, the shader looks and how old each master shader is. Assets using the same look share one master shader and only add their own textures and settings; sending again updates files in place. If an asset uses a look with different settings, Gouache asks: **only this asset**, **save as a variant** (a named look other assets can share) or **change the look for everyone**. Master shaders are only updated after asking. **Update all assets…** sends every asset again from its saved file, with a progress list.
- **Live link plug-ins for Unity, Godot and Unreal.** The export window can add a small plug-in to your project (Unity: `GouacheLink.cs`; Godot: an addon; Unreal: `gouache_link.py`) so sending sets everything up in the editor straight away, with the model's materials assigned. Godot builds a ready scene next to the model.
- **Soften normals, skew painting and the cage** (0.93.4 follow-ups) are in the Bake tab as before.
- **New viewer (test).** Preferences › Speed › New viewer (test) opens the model in a new window drawn straight on the graphics card: one material per texture set (base colour, normal, roughness / metal / occlusion, emissive) lit by the environment you chose and a sun, with the environment behind it, and an orbit camera. The Background blur setting is used, **Shift + right-drag** turns the sky in the window, and changes you make to the lighting in the 3D view (environment, strength, turn, blur, tone mapping, exposure, sun) follow into the open window without opening it again. Reflections use the environment blurred exactly the way the 3D view blurs it for each roughness. Each texture set uses its own shader from the 3D view: Standard, Skin, Brushed metal, Velvet, Toon and Cel (with outline), Spec/Gloss, Panner and Retro. It runs on the software adapter when there is no usable graphics card. **In 3D Paint you can paint right in the window:** a plain left-drag paints with your current brush, Alt + drag turns the view, and when you lift the brush the window gets the changed pictures. The window also draws a brush outline. **Ray-traced shadows and ambient occlusion** (Preferences › Speed): soft sun shadows, darker corners, and shiny surfaces that reflect the rest of the model (its colours, lit by the sun and sky), all worked out with rays on any graphics card; the picture settles after a second or two when you stop moving. This is an early step of the new viewer.
- **Alt+click adds a point to an open path.** With a finished, open path, Alt+click on the surface adds a point at the end nearer the click (a click, not a drag: Alt+drag still turns the model in 3D).
- **Paths light up under the pointer.** Hovering over a path's segment highlights it, so you can see where a click will add a point; points and other paths light up too.
- **Colours in Preferences.** Preferences › Look has **Colours in the views**: the wireframe colour and the selected and unselected path colours.
- **Carry on from an open end of a path.** Finish a path with Enter (it is left open), click its first or last point to select it, then click where the path should go: it carries on from there, and more clicks add more points. Press Esc first (nothing selected) to start a new path instead. Continuing from the first point works too, and the path keeps its direction.

## 0.93.4

- **Skew painting is faster and smoother (Bake tab).** After a skew or offset stroke only the painted patch is padded and finished, so the fix shows up much sooner. It first appears quickly at lower quality, then about a second after your last stroke every map (AO and thickness included) is re-baked there at full quality. New **Edge softness** slider under Fix the bake blends the edge of your paint so it never makes a hard jump.
- **The cage is off by default.** Moving the **Front** or **Back** slider fades the cage in to show its scale, holds it a moment, then fades it out. The "Show the cage" tick still keeps it on.
- **Soften normals (Bake tab, Normal map).** A slider that smooths the low-poly's hard edges while baking, like Marmoset's, so a hard edge bakes as a soft gradient. Smooth the model the same way in your engine.
- **Gouache shaders in Unity, Godot and Unreal.** When you send an export into an engine, a new tick **Bring the Gouache shader over** adds a material per texture set with its textures hooked up, using the set's shader (Standard, Skin, Brushed metal, Velvet, Toon, Cel, Spec/Gloss, Panner, Retro).
  - **Godot 4:** a `.gdshader` and a `.tres` material per set; Toon and Cel get an outline material.
  - **Unity:** choose **URP** or **Built-in**; one shared shader plus a `.mat` per set (and texture settings, with normal maps set up).
  - **Unreal:** run `gouache_unreal_setup.py` (Tools › Execute Python Script, with the Python Editor Script Plugin on) to import the textures and build a material per set. Toon and Cel follow your level's Directional Light and draw their outline inside the same material.
  - The look is close, not identical: each engine lights differently. I could not run these engines here, so tell me about any errors.
- Fixed: the Bake tab test for skew painting used the wrong mouse positions.

## 0.93.3

- **Straight line like Substance Painter.** Hold **Shift** with any painting tool and a dotted line shows from where your last stroke ended to the pointer; click to draw it. Hold **Shift+Ctrl** to snap the line to 5 degree steps. Works on the canvas and on the 3D model.
- **Paths work like Substance Painter's.** One path layer now holds several paths. Clicking empty surface after Enter starts a new path in the same layer, and the new **Paths** panel lists them: click to select, the eye to hide, double-click to rename, plus Duplicate, Copy, Paste (Ctrl+C / Ctrl+V) and Delete (also the Delete key). Click another path's line to select it. Saved projects keep all their paths; older ones open as one path.
- **Editing paths like Substance Painter.** Click along a path's line to add a point there; double-click a point to switch it between smooth and corner; drag a rectangle on empty surface to select several points (Shift adds), and Delete removes them; **Reverse direction** flips the way a path paints; hold Ctrl while dragging a handle to scale both handles of a point together. Each path now has its **own opacity**, and where two paths cross the stronger one shows.
- **Surface path settings like Substance Painter's.** Each surface path now has **Projection depth** (how far from the surface the paint reaches), **Follow path** with an **Up axis** for when it is off, and **Symmetry** on X, Y or Z (mirrored across the 3D mirror plane). A **Display** section sets handle size, path width, path and unselected colours, and shows or hides normals, tangents and the path direction arrow.
- **Filled path (3D).** Close a surface path (click its first point) and choose **Filled path**: the inside of the outline is filled on the model's surface with the layer's colour or material, with its own opacity. Symmetry and Projection depth apply to it too.
- **Live text on the model (3D Paint).** The **Text tool (T)** is now in 3D Paint. Click the model and the words land as a live layer facing the surface, like a decal. Edit the words, font, bold/italic, alignment, line height, letter spacing and outline any time in the Text panel; click the model again to move it (Shift+click or New text adds another); move, turn and scale it with the gizmo. The text is a material layer, so colour, roughness, metal, height, normal and library materials all apply to the letters. It is fixed to the surface where you put it, and saved with the project.
- Fixed: a picture row in a mask lost the translation of its projection when a project was saved.
- **Ribbon path (3D).** Choose **Ribbon path** for a surface path and a picture bends along its curve: type text (so words follow the path), or use a picture or a texture. Settings follow Substance Painter's: image orientation, flip, stretch along path or keep aspect ratio, stretch between start and end offsets, tiling (none, auto, custom), mirror every 2nd tile, ratio, alignment, remove clipped tiles, aspect ratio factor, and how overlaps blend (normal, max, add). In the **Text tool**, **Put on a path** bends the words along a path. The picture is the shape and the layer's material fills it. **Corner: Round** fills the outer side of every bend with a disc (the picture carries straight on past the end of the segment); **Bevel** leaves the bend cut.
- **Text behaves differently.** New **Letter behaviour** controls for 3D text and Ribbon text: **Disorder** shakes every letter (position, turn and size) with a **Shuffle** button for a new roll, **Wave** runs the baseline up and down, **Slant** leans the letters, **Stretch** makes them wider or narrower, and **Letter turn** rotates each letter by the same angle (left or right, up to 180°) round its own middle, **Letters turned** sets what share of the letters turn (the others stay put), and **Case** forces UPPERCASE or lowercase.
- **Cylindrical projection** (with Planar, Triplanar and Spherical) for material pictures and mask pictures: it wraps the picture around the model like a label round a bottle. Settings follow Substance Painter's: **Angle** (how much of the cylinder's perimeter is covered), **Backface culling** with its **hardness**, plus **UV wrap** (repeat, none, repeat horizontally or vertically), **Project cropped to shape**, **Mirror** X/Y/Z and Reset for every 3D projection. The usual move, turn and scale gizmo works on it.
- **Warp projection.** A planar projection bent by a grid of points, for fitting a picture or text around dents, folds and curved parts. Choose **Warp** in the projection list, turn on **Edit vertices**, and drag a point over the model (it sticks to the surface; Shift+click adds to the selection). Set **Rows** and **Columns**, use **Split crosswise / horizontally / vertically** to add points, **Reset all vertices**, **Projection depth** and **Depth culling hardness**. The usual gizmo moves, turns and scales the whole grid, and UV wrap, Project cropped to shape and Mirror apply too. The points make a smooth curved surface. Drag a box round points to select them (Shift adds), and with one point selected drag its round handles to bend the surface there (each point has a handle along the columns and one along the rows).
- **P is the Path tool in 3D Paint**, as in Painter. The Pen moves to **Shift+P** there. In Paint, P is still the Pen.

## 0.93.2

- **Procreate wet brushes come in as mixing brushes.** Wet mix (mixing, load, wetness) and wet edges are mapped onto the app's mixing brush (pick-up from the canvas, paint load, wetness and watercolour edges), so imported watercolour, wash and blender brushes behave like wet paint. It is an approximation: the paint maths differs between apps.

## 0.93.1

- **Imported brushes keep their texture pictures, tapering and pressure curves.** A brush can now carry a texture picture that tiles over the canvas (Brush panel: **Texture depth** and **Texture size**). Photoshop patterns, Clip Studio paper textures and Procreate grain pictures come across as that texture (Procreate's own built-in grains are not in the file, so those still use the Grain setting). Procreate pressure curves become the Curve setting, and tapering (Procreate, Clip Studio) becomes a start and end taper length. Still not applied: Procreate wet mix, wet edges and sub-brushes, and Clip Studio's ink and water colour mixing.
- **Clip Studio brushes (.sut and .sutg) now come in properly.** They are read as the databases they are: the real tip pictures are found (before, only some could be), and the settings come across: size, hardness, opacity, flow, spacing, roundness, rotation and random rotation, spray, pen pressure on or off, and texture (approximated with Grain). Brush groups (.sutg) can be opened too. Not applied: start and end tapering, pressure curves, and ink and water colour mixing.
- **Imported Photoshop brushes keep more of their settings.** Color dynamics (hue, saturation and brightness jitter), Dual brush (second tip with its size, spacing, scatter, count and blend) and Texture (approximated with Grain) now come across; the import message says what was applied. Procreate brushes now read their real settings (spacing, count, scatter, size jitter, hue/saturation/brightness jitter, smoothing, size and grain), brushes that use Procreate's built-in shapes import with a round tip instead of being skipped, and Procreate's hidden Reset and sub-brush folders no longer cause errors.
- **Delete a single brush.** Right-click any imported or saved brush in the Brushes panel and choose Delete. (A whole imported set can still be removed with the Remove button on its header.) Built-in brushes cannot be deleted.

## 0.93.0

- **Texture studio.** 21 new brushes of our own. **Texture · Patterns** fills the stroke with a pattern that stays put on the canvas and starts sparse, getting denser along the stroke: sprinkles, tiny sprinkles, noise, static, wavy lines, zig zag lines, brush hatch, brush grid, sneaker crackle, swirly, and light and bold pointillism. **Texture · Salt and speckle** gives salt dust, fine and coarse salt, a snow flurry, speckle, a powder trail and splatters. They paint in your current colour.
- **A second column in Paint.** Drag a tab (for example Brushes) to the right edge of the canvas and it gets a column of its own next to the dock; drop it anywhere else over the canvas to make it a floating panel.

## 0.92.0

- **Customise the top bar.** Click the ⚙ at the top right, or right-click either bar, to choose what shows: Tile mode, the panel layout list, the document name and every setting in the tool options row. Three presets: **Minimal** (size, opacity, flow), **Balanced** (what Photoshop, Procreate and Clip Studio Paint keep in reach) and **All**. Your choice is remembered.
- **Timelapse recorder is off until you turn it on.** Switch it on in the same window and put it at the top of the window or at the bottom of the canvas.
- **Canvas tab** next to Brushes and Textures: click a paper to put it on the canvas, open the paper settings, or start a new document from a size preset.
- **Brush is B** in Paint (3D Paint keeps 1, because B steps through the mesh maps there).
- **Paint bucket** is the default for the fill tool (G).
- **Cut-off text:** a label that ends in "…" shows everything it says when you hover it.

## 0.91.0

- **Sketch studio.** A new drawing kit of 47 brushes in seven groups, all made from scratch: **Sketch · Pencils** (HB, 2B, 4B, 6B soft, mechanical, carpenter, hatching, cross-hatch, soft coloured and charcoal pencils), **Sketch · Graphite shading** (soft, grainy and smooth shaders, scribble and hatch shading, a stipple shader, a stump blend and a kneaded eraser), **Sketch · Crayons** (wax, chunky, soft, rough paper, oil pastel, fill, hatch and dry crayons), **Sketch · Magic markers** (alcohol, chisel, brush, fine tip, highlighter, dry, fade streak and blender markers), **Sketch · Pens** (ballpoint, soft ballpoint, scribble, three fineliners and a hatching pen), **Sketch · Ink** (G-pen, dip pen, brush pen and textured ink) and **Sketch · Combo** (a clean inker and a pencil line). The markers are see-through: a stroke never darkens itself, but a second stroke over the first does, and the dry markers streak out as the ink runs out.
- **Paper tooth for every brush.** A new **Paper tooth** setting on the normal brushes: the paint only catches on the peaks of the paper, so pencils and crayons come out grainy. It uses the grain of your paper layer, or sketch paper when you have none.
- **Unique brush names.** Several of the new Watercolour studio brushes shared a name with older ones; they are now **Wash sponge**, **Aqua dry brush**, **Aqua dry ink brush**, **Aqua brush pen** and **Wax resist crayon**.

## 0.90.0

- **Timelapse recorder.** A recorder bar in the top row, next to the menus: **Record** (turns into a **Pause** button while recording, and a red dot blinks), **Replay** with a list of your finished timelapses, **Stop and save**, **folder** and **settings (⚙)**. While it records, a picture of the **whole canvas** is taken every so often, but only when something has changed, so waiting around doesn't fill the recording with the same picture. In the settings you choose how many pictures per **second, minute or hour** (1 to 60), the **compression**, the picture size, the video speed and the video format (MP4 H.264 or H.265, WebM VP9 or AV1). **Stop and save** makes the video with the app's own encoder (no extra download is needed) and offers it to be saved; on the desktop it is also put in a **completed TL's** folder, and the folder button opens it. **Replay** plays the selected timelapse on top of the canvas.
- **Nothing is lost in a crash.** The pictures are kept as you work. If the app closes or crashes, the unfinished recording is offered again (in the ⚙ window), and it **resumes by itself** when the document is recovered. A recording only ends when you press Stop and save.
- **Folder size limit.** **Preferences › Files › Largest timelapse folder** (2000 MB to start with): when a recording reaches it, the oldest pictures are replaced, so a recording never fills the disk.

## 0.89.1

- **Fixed: ghost shapes showing while painting.** After using a watercolour brush (wash, splatter, wet-in-wet or any brush with Watercolour edges), the leftover of an earlier stroke could show up as grey patches over the layer you were painting on while you drew with any other brush, and it did not go away when layers were deleted. The watercolour brushes now clear the shared stroke buffer first, like every other brush.

## 0.89.0

- **Watercolour studio.** A new toolkit of 36 brushes in seven groups (each folds shut in the Brushes panel), all made from scratch: **Aqua · Inkers** (Fine ink pen, Dip pen, Aqua brush pen, Technical pen, Wobbly liner, Aqua dry ink brush), **Aqua · Colouring** (Round brush, Flat brush, Aqua dry brush, Watercolour pencil, Wax resist crayon, Wash sponge), **Aqua · Ink washes** (Flat wash, Graded wash, Dark-edge wash, Bloom (backrun), Granulating wash, Ink glaze), **Aqua · Embellishments** (Fine splatter, Coarse splatter, Salt, Droplets, Pooling edge line, Watery drip), **Aqua · Stamps** (six irregular blobs, splashes, a bloom, a leaf, a petal and a ragged wash, each with pigment pooled along its edge), **Aqua · Blenders** (Water brush, Soft blender, Smudger) and **Aqua · Erasers and lifters** (Lift-off (damp brush), Wet eraser, Hard eraser). The set's brushes pick their own tool, so choosing one switches between pen, wash and eraser for you. The inkers use speed for pressure when you use a mouse.
- **Bloom (backrun).** A new **Bloom (backrun)** setting on the watercolour brushes: a lighter patch with a dark, lobed edge, like water pushed into drying paint. **Salt** (an eraser with salt crystals) leaves light starbursts in a wet wash, and the **Lift-off** eraser picks paint up like a damp brush. Blooms and granulation work on any paper.
- **Colour palettes.** **Watercolour pans** (24 colours) and **Ink set** (12) in the Swatches palette list.

## 0.88.2

- **Fold brush sets.** In the Brushes panel every brush set now has a fold arrow on its header (click the arrow or the title to fold it shut or open it), and **Fold all** and **Unfold all** buttons at the top. What you fold is remembered. Before, sets could only be folded in the right-click brush picker on the canvas.

## 0.88.1

- **Pressure without a pen.** The mouse has no pressure, so the Brush panel now has **Pressure without a pen**: **Speed** (moving fast gives a light thin line, slow gives a heavy one, like a real can), **Taper** (the stroke eases in from thin and fades out when you let go) and **Fixed** (one pressure you choose). A real pen is never changed. The spray caps use Taper by default.
- **Flecks follow the pressure.** The outer splatter around a spray stroke grows and thins with the pressure, so a heavy line throws a big cloud of flecks and a light one almost none. New **Hardcore fat cap** brush.
- **Spray cap levels.** A new set of six brushes that spray like real aerosol caps, **Cap level 1 · Skinny cream** up to **Cap level 6 · Hardcore fat**. One pass makes a grainy, see-through stipple that builds up slowly (there is no solid core), and a pen pressing harder gives a bigger, denser cloud while easing off leaves a fine mist, so a stroke ends in a long hairline tail. The fatter caps have a hollow cone: each dab is a bright, uneven ring at the rim with a dim, blotchy middle, faint ripples and a wobbly outline, different on every dab, so strokes come out with darker edges and a lighter middle. New settings **Solid core** and **Density follows pressure**. The Graffiti spray caps now also go down to a hairline with light pressure.
- **Hollow cone and spinning nozzle.** A real can spins the paint into a hollow cone, so the spray is denser in a ring than in the middle, with swirling arms that turn on every dab. New settings **Hollow cone (ring)** and **Swirl (spinning nozzle)**, and new brushes **Hollow cone cap** and **Spinning nozzle cap**; the Hardcore fat cap uses both.
- **Wildstyle chisel brushes.** **Wildstyle chisel (fringed)** is a broad flat nib held at a fixed angle, so strokes swing from thick to thin like a calligraphy tag, with a comb-like fringe of fine streaks along the ragged edges and ends. **Wildstyle chisel (clean)** is the same with crisp edges.
- **Import Procreate and Clip Studio brushes.** **Import brushes** (Brush panel) and drag and drop now open Procreate **.brush** and **.brushset** files (the tip picture and the main settings: spacing, roundness, angle, count, scatter, opacity and the pressure settings) and Clip Studio Paint **.sut** files (the tip pictures only). The brushes look close to the originals, not identical, because each program's brush engine is different; grain textures, dynamics curves and other settings are not applied, and a message lists what was left out.

## 0.88.0

- **Graffiti brushes.** A new **Graffiti** set of 17 brushes that behave like aerosol paint: a solid core that fades out through a fine stipple, with **flecks** thrown out around the stroke and pressure for fat and skinny lines. Spray caps: **Fat cap**, **Medium cap**, **Skinny cap**, **Outline cap**, **Calligraphy cap**, **Soft fade cap**, **Stipple blob**, **Spray dot (dab)**, **Dry streak spray**, **Spit cap** and **Clogged cap**. Markers: **Chisel paint marker**, **Paint marker** and **Drippy mop marker**. Plus **Splatter flick** (droplets of very different sizes) and **Stencil edge**. The paint lies on top and is opaque; it does not mix.
- **Drips.** Paint runs down in thin, straight drips that end in a small bead. Hold the brush still with the button down and drips run from under it, and strokes also drip while you paint. When you let go, the drips still running finish most of their run. Settings **Drips when held still**, **Drips while painting** and **Drip width**.
- **Spray settings** on any normal brush: **Spray dot size**, **Spray density**, **Overspray mist**, **Droplet variety** and **Flecks around the stroke** (set the dot size to 0 for a normal brush).
- **Wall papers.** Four new surfaces in **Layer › New › Paper…**: **Brick wall**, **Concrete**, **Rough plaster** and **Corrugated metal**.

## 0.87.0

- **Ctrl+click picks a layer.** Hold **Ctrl** and click the canvas to select the layer that owns that pixel (the top-most visible layer with paint there). The cursor changes to a move-cross while Ctrl is held. A guide under the pointer still gets dragged as before.
- **Ctrl+Alt+click duplicates a layer.** Hold **Ctrl+Alt** and click to copy the top-most layer under the pointer. With a selection, only the selected part is copied, into a layer named "(selection)". The cursor shows two crosses.
- **Stamp visible (Ctrl+Alt+Shift+E).** Makes a new layer on top with everything visible merged into it and keeps all the layers below, like Photoshop. Also in the Layer menu as **Stamp visible (new layer)**. (Merge visible, which combines the layers into one, is still there.)

## 0.86.1

- **Calmer papers.** The papers now read as neutral backgrounds: far less grain and gentler colour variation in every paper (the wood, kraft and parchment are much plainer). **Tooth strength** still goes up to 150% if you want the surface to show more. The Mixing brushes still feel the paper's tooth, which is set by the brush's Paper tooth slider.

## 0.86.0

- **Paper.** New **Layer › New › Paper…** adds a paper to your document, as its own layer at the bottom, so you can hide it, change it later or delete it. Twelve papers: **Smooth white**, **Notebook** (lined with a red margin, grid, or dots), **Sketch paper**, **Watercolour cold-press** and **rough**, **Oak wood**, **Canvas**, **Kraft paper**, **Parchment** and **Newsprint**. Each is drawn from scratch with a lit surface, so you see the tooth. Choose **Texture size**, **Tooth strength** and whether to print the notebook lines. Painting goes on a new layer above the paper, and a plain Background layer above it is hidden so the paper shows. To change the paper, open Paper… again.
- **Paper tooth.** The Mixing brushes feel the paper under them: paint settles into the dips and skips the peaks, most when the brush is dry. New slider **Paper tooth** (on in the watercolour brushes).
- **Watercolour strokes** now glaze over each other like thin transparent paint: colours multiply (yellow over blue gives green), layers darken, and white paper shows the colour as it is. A single stroke covers each spot once, so blot edges no longer step.

## 0.85.1

- **No more stepping in watercolour edges.** The watercolour brushes now cover each spot once per stroke, with the strongest value any dab reached, instead of stacking dab on dab. That removes the contour-line steps along the edges of a blot. A stroke laid over an earlier one glazes it like thin transparent paint: colours multiply (yellow over blue gives green) and layers darken, while white paper shows the colour as it is. The pooled rim is also softer, and the wash and wet-in-wet brushes lay down a little more paint.

## 0.85.0

- **Watercolour set.** Three new watercolour brushes in the Mixing (real paint) set, made to look like wet watercolour: **Watercolour wash** (big wet blots with hard, uneven outlines, pigment pooled along the rim, layered see-through pools and paper grain), **Watercolour splatter** (drops of every size with dark rims; flick it near a blot) and **Watercolour wet-in-wet** (pulls colour into wet paint and bleeds). Their shape is not a repeating picture: it is made from noise that stays fixed to the canvas, so no stamp ever repeats and overlapping strokes build up naturally. New sliders for any Mixing brush: **Watercolour edges**, **Edge pooling**, **Layered pools** and **Paper grain**. These replace the old Watercolour mixer.

## 0.84.1

- **Keep paint even.** New Mixing brush option **Keep paint even at any spacing**: the paint laid down stays the same however far apart the dabs are, so wide spacing no longer makes strokes thin and see-through. On in all the Mixing brushes.

## 0.84.0

- **Smooth curves.** A new brush option, **Smooth curves (round off corners)**, makes the brush follow a smooth curve through your movement instead of straight lines between the points the mouse or pen reports. Corners round off and long strokes flow, like the smooth strokes in painting apps. It works for the Brush, Eraser and Blend tools, and is on in all the Mixing brushes.
- **Big mixing brushes.** New **Big oil (350 px)**, **Big gouache wash (250 px)** and **Big smear (300 px)** brushes in the Mixing (real paint) set. The Mixing brushes also smooth your strokes more by default.

## 0.83.0

- **Thick paint (impasto).** The Mixing brush can now paint raised, lit paint. Each bristle makes a round ridge, and the edge of the stroke makes a lip; light from the top left shades them, so strokes look thick and catch the light, like in real oil paint. New slider **Paint thickness** (0 is flat paint, so you can switch it off). The Oil, Gouache and Palette knife mixers have it on. The shading is painted into the colour as you go, so it stays with the stroke.

## 0.82.0

- **Bristle brush.** The Mixing brush now paints with bristles. Each bristle carries its own paint, so a stroke is made of streaks that follow the direction you move, with softly broken edges as the paint runs low. New settings **Bristles** (how many; 0 is the smooth brush) and **Dry brush** (how soon bristles run dry and leave gaps). The Oil, Gouache, Smear and Palette knife mixers use bristles.
- **Better colour mixing in the Mixing brush.** The brush now picks up paint from the canvas as it was when the stroke began, so a stroke drags colour from the paint ahead of it, not its own fresh paint. Dry paper is hardly picked up at all, so colours no longer fade to white. Picking up and running out now depend on how far you move, not on how many dabs the brush makes. Mixers use a finer dab spacing, so strokes are smooth.

## 0.81.0

- **Mixing brush (real paint mixing).** A new way to paint where colours really mix, like wet paint. Turn on **Mixing brush** in the Brush panel, or pick one from the new **Mixing (real paint)** brush set: Oil mixer, Gouache mixer, Watercolour mixer, Smear (empty brush) and Palette knife mixer. The brush carries paint on its bristles and picks up more from the canvas as it goes, so a blue stroke dragged through red takes red along with it and runs out of paint as you go. Each layer also remembers where the paint is **wet**: wet paint mixes and smears, dry paint is covered. Settings: **Paint on the brush**, **Pick up from canvas**, **Wetness added**, **Paint runs out**, **Dry after** (a few seconds, or by hand) and **Pick up from all visible layers**. **Dry paint now** dries everything at once. It works on a layer's colour in the Paint tab, with selections, symmetry, Lock alpha and undo; masks, other maps and 3D painting still use the normal brushes.
- Fixed a stray word "null" next to the mask buttons in the Layers panel.

## 0.80.4

- **Layer-aware Blend brush.** Sample visible layers while blending on a separate layer, with the picked-up colours refreshed as the stroke moves. Choose Pigment or Lab mixing and adjust Hue blending. Soft and textured tips keep their edge character while mixing.

## 0.80.3

- **Tool shortcuts take priority.** Available tool shortcuts switch out of Zoom and canvas editing states immediately, including focused tool menus. Current strokes and transforms finish cleanly; leaving an untouched Zoom drag does not apply an extra zoom. Typing fields and modal dialogs keep their normal keyboard input.
- **Temporary tools.** Tap a tool shortcut to select it permanently. Hold its key (about a quarter second, or use it while held) to use it temporarily, then release to return to the previous tool. Reassigned shortcuts, independent brush settings, nested holds, key repeat and out-of-order releases are supported. Clicking another tool takes over permanently; losing focus clears held keys.
- **The same keys in every window.** Tool switching and temporary tools also work in popped-out panels, documents and 3D views, including releasing a held key after focusing a text field.
- **3D Paint shortcut conflicts fixed.** M selects Marquee and S selects Smudge. Esc or the Lit button returns from channel inspection to the material; Shift+S moves a stencil. C still cycles viewport channels because Crop is a 2D tool.

## 0.80.2

- **Padding on export.** Export textures has **Padding** (None, Dilation, Dilation + fill the rest, Dilation + transparent, Fill everything) and a **Dilation** width in pixels of the exported size. It grows each UV island's colours outward so mip-maps in an engine show no seams. It uses the model's UVs (3D Paint, or the 3D view with your model) and applies to every exported map, the mesh maps and the textures inside an exported model.
- **Easier layer settings.** The Hand-painted and Stylize settings are now a wider window: the groups are listed down the left and the chosen group's settings fill the right side, so there is no more long scrolling list. It remembers the group you were on.
- Fixed: the viewport's Lit, Unlit and Ray traced (and the C, B and M keys) did nothing while a layer's settings window was open.

## 0.80.1

- **Undo while you edit.** A layer's settings (Hand-painted, Stylize, any filter layer) and the light rig (Lights window, Bake tab › Lighting) have **↶ Undo** and **↷ Redo**. Ctrl+Z and Ctrl+Shift+Z step through your changes one at a time while they are open. After Done, Edit › Undo still takes the whole edit back.
- **A default button on each slider.** A small **↺** next to a slider puts just that slider back to its default (filter settings, the painted-look layers, the lights).
- **The Gouache-style Stylize layer is gone** from the menus. The Stylize layer is now the one with strokes, lighting and edges. Files that already use the old one still open.
- Fixed: the Lights window could undo the Auto rig away.

## 0.80.0

- **Lighting bake with a light rig, like Marmoset.** Bake tab > tick **Lighting** > the **Lighting** tab. Suns, point lights, spots and the sky (the 3D view's HDRI), each with colour, strength, soft shadows and its own number of rays. The model's own shadows come from the baker's ray tracing.
- **Auto rig:** key, fill, rim and sky placed around the model in one click (three-point lighting).
- **Light list** with an eye per light, and **Materials to bake** eyes for the model's parts. Parts left out still cast shadows.
- **Lights in the 3D view:** drag a sun to turn it around the model, drag a point light or spot to move it (Shift: nearer or further).
- **Both results:** in 3D Paint the bake is the texture set's **Lighting** mesh map *and* a **Baked lighting** Multiply layer you can paint on. Send to Paint and Export work too.
- **The painted-look layers use it:** Hand-painted, Stylize and Stylize (Painter style) light the model with the baked Lighting map when there is one. **Light from** chooses between the map and the layer's own direction.
- The 3D Paint **Bake mesh maps** window can bake Lighting with the same rig.
- **Your lights in the 3D Paint view.** Lighting settings › **Light the view with my light rig**, and **Lights…** opens the rig in a window: up to four lights light the view live while you paint (without shadows there; bake Lighting for those). The lights can be dragged in the view there too.
- **Exact numbers:** type a point light's or spot's position (X, Y, Z).
- **Rig presets:** built-in Three-point, Soft studio, Top light, Dramatic rim and Sunset. **Save rig…** keeps yours, and **Export** and **Import** share it as a file. Rigs are kept relative to the model's size, so they fit any model.
- Fixed: a new point light could start outside the view.

## 0.79.0

- **Stylize layer, Painter style.** Layer > New > **Stylize layer, Painter style** works like the stylization filter of Substance Painter, in our own version. Master sliders on top (Stylization, Brush strokes, Smoothness, Colorize, Gradient, Baked lighting, Edges and cavities, Random seed), each with its own folding group below, a **Helpers** view and **Restore defaults**. It repaints every map below at once.
- **Brush strokes:** stamped with any brush from your Brushes panel (or an imported stroke picture), with Strokes amount, Strokes scale, Scale random, Stroke length, Strokes follow surface, Rotation, Rotation random, Projection hardness, **Normal threshold** (a stroke stays on the side of the model it started on) and colour per stroke. The same strokes land in every map, so colour, roughness, height and normal agree.
- **Brush strokes effects:** relief in the height and the normal, darker stroke edges, roughness variation.
- **Smoothness** per map (colour, height, normal, roughness or glossiness, metallic or specular).
- **Colorize:** hue, saturation, brightness, contrast and flat tones.
- **Gradient:** one or two colours, each with its own opacity and blend mode, horizontal and vertical rotation, invert, offset and contrast, across the model.
- **Baked lighting** and **Edges and cavities** come from the mesh maps (world normal, position, AO, curvature), with diffuse and specular colour, radius and contrast, and how much of the lighting the strokes carry.
- **Better looks on real models.** Tested on the preview model with its baked maps and a brick material:
  - Hand-painted edges are now soft bands, not thin rings.
  - The Painter-style strokes use a soft paint dab that keeps some detail under it.
  - The Gouache Stylize bristles are smooth.
  - Gouache strokes now grow with the texture size (set for 512 px), so they keep their size on the model. A 1K texture gets strokes twice as big as before.
- Fixed: real baked curvature maps are subtle (edges near 60% grey), so edges hardly showed in the Hand-painted and Stylize layers. Baked curvature is now boosted before use. Tested on the 3D Paint preview model with its real baked maps.
- Presets: Painterly, Smudges, Thick strokes, Soft paint, Sketchy, Comic. Works in Spec/Gloss, and saves as a smart material like the other painted-look layers.

## 0.78.0

- **Hand-painted layer.** Layer > New > **Hand-painted layer** paints a stylized, hand-painted look from the shape of the model, the way game artists fake lighting: a shadow side and a lit side, top and bottom colours, crevices, edges and cavities, glowing thin parts and a glow from below, painted highlights and colour variation. It reads the baked mesh maps (world normal, position, AO, curvature, thickness), else the model, else the picture, so it works in 3D Paint and in Paint. No real light is used, so it stays put when you turn the model.
- **Pick the light direction:** Top (the green of the world-space normal), Front, Left, Right, Back, Bottom or any angle. **Show the directions** shows the normals in colour.
- **Brush strokes from your Brushes panel.** The layer stamps strokes with any brush tip you pick, turned along the forms. **Import a stroke picture…** adds your own.
- **Roughness and metallic** can be made from the colour.
- **Presets:** game materials (Old wood, Steel, Gold, Bronze, Copper, Oxidized copper, Bone, Rock, Marble, Ice, Moss, Jade, Obsidian) and skin and character (Fair, Warm, Dark and Orc skin, Painted skin, Cloth, Leather). **Painted skin** paints softly over a polypaint below.
- **Driven by the mesh maps.** The Hand-painted layer reads the baked world normal, position, AO, curvature and thickness of the texture set first, adds the fine detail of the baked normal map and of normals painted below (**Detail from normal maps**), and only falls back to the model or the picture for maps that are not baked. Its settings say which maps it is reading.
- **Stylize strokes follow the model.** A new **Strokes follow** setting: the model's shape (from the mesh maps), the colour below, or both (the default when there is a model or mesh maps).
- **Stylize paints in the mesh maps.** New **Baked lighting** (from the world normal, with its own light height and turn) and **Edges and cavities** (from AO and curvature) sliders paint the shape of the model into the colour before the strokes smear it.
- **Spec/Gloss.** Both layers work in Spec/Gloss projects: the Hand-painted layer makes glossiness, and metal parts get a coloured specular and a dark diffuse, as when converting.
- **Saved as materials.** Right-click a Hand-painted or Stylize layer › **Save as smart material…** (3D Paint). Added again, it comes back as the same layer on top, so it still reaches the layers below. All 20 Hand-painted presets are also in Materials › Smart materials.
- Fixed: the Stylize layer could turn some pixels black where the strokes made a strong ridge.
- New guide page: Painted looks.

## 0.77.0

- **Stylize layer (painted strokes).** Layer menu > **Stylize layer (painted strokes, all maps)** adds one layer that repaints everything below it as brush strokes, in the colour, the roughness, the height and the normal map together. Strokes follow the shapes in the picture, so a face or a stone is painted around its form.
- **Nine looks to start from:** Gouache, Oil, Thick paint, Soft wash, Watercolour, Comic, Pastel, Chalk and Charcoal. Sliders set stroke size, flow, sharpness, length, bristles, colour variation, raised relief, bend of the light and grain.
- **Every channel agrees.** The strokes raise ridges in the height, bend the normal map along them (staying correct), and even out the roughness so a painted surface does not shimmer. Each can be turned off. Amount 0 leaves the picture as it was.

## 0.76.2

- **What's taking space.** Help > **What's taking space in this project…** (also a button in the Graphics card report) lists the saved size of every picture in the project: each layer's maps, masks, mask rows, material pictures, baked maps and the 3D model, grouped by kind with the biggest first. It measures the same way a save does, without writing anything, and has a Copy button. It takes about as long as a save.
- **The Graphics card report** now also says how many triangles the model has and how much memory the page is using at that moment.

## 0.76.1

- **Big projects save without running out of memory.** A 3D Paint project (or a document) is now written to disk in 16 MB pieces, instead of being joined into one block of hundreds of MB first. The saved file is exactly the same. Autosave does the same.
- **Select part gives its memory back.** Picking model parts builds large edge maps of the model, hundreds of MB on a model with many triangles. They are now let go when you finish selecting (and before any save), and rebuilt only if you select again.
- **Fewer big pictures read at once** while saving a 4096 px project.
- The graphics card report's save trail now also says how many triangles the model had when the app stopped.

## 0.76.0

- **Poly Haven as a second source.** In **Get more…** a **Source** switch chooses between ambientCG and Poly Haven (about 870 CC0 textures: bricks, wood, rock, fabric, leather, metal and more). Search, category chips, Popular or Newest, 1K / 2K / 4K, ticking several, **Add as grunge map**, and the **In Library** marks all work the same. Each material keeps its creator's name and a link to its Poly Haven page. The window shows "Powered by Poly Haven" while it is selected. Desktop app only.

## 0.75.1

- **See-through materials can show what is under them.** A material whose picture has see-through parts (or an Opacity map) now has **Cut out by the material's transparency** in the Material panel. Tick it and a mask made from that transparency is added, so the layers under show through in every map (colour, roughness, metallic, height, normal), not only the colour. Untick it to take it away again. It appears as a **Material transparency** row in the mask, which you can invert, and a mask made only for this goes away when you untick it.

## 0.75.0

- **Get more materials (online library).** Materials › Library › **Get more…** opens a window inside the app where you can browse ambientCG (free, CC0), search, pick a category, tick several materials, choose **1K, 2K or 4K**, and add them to your Library in one go. Each one is built into a normal material (colour, roughness, metallic, normal, height) and keeps its credit. Desktop app only; it needs the internet only while downloading.
- **Grunge maps from ambientCG.** A **Grunge maps** category lists scratches, smears, surface imperfections, fingerprints, chips, rust and asphalt. **Add as grunge map** puts the grey map of any ticked material into Textures.
- **Downloaded materials, mixed or separate.** They are mixed into the Library categories and also listed under a **Downloaded** chip. A tick box keeps them in their own group only. Hover a downloaded tile and click × to delete it.
- **Upgrade the whole Library to 2K or 4K.** File › **Add-ons…** (formerly AI add-ons) has a new Library section. It shows the download and disk size, asks first, runs one material at a time, and can be stopped and continued. **Back to 1K** removes the upgrades. Upgraded materials replace their 1K originals in the Library.
- Big downloaded pictures are loaded only when you use a material, and let go afterwards, so a large Library does not fill memory.

## 0.74.4

- **Lighter project saving.** Saving a 3D Paint project no longer makes a second full copy of each texture set in memory. The saved file is exactly the same. This should help big 4096 px projects that spiked memory while saving.
- **The app now remembers where a save stopped.** If the app dies during a save, the next Help > Graphics card report says which step it reached (for example which picture, and how much memory the page was using), so the cause can be found.

## 0.74.3

- **Saving can no longer hang the app.** If the graphics card does not return a picture within a minute, or a packing worker stops answering for two minutes, the save stops with a clear message and the window works again (before, the window stayed covered and had to be closed from Task Manager).
- **Faster saving of big projects.** Empty and flat maps skip the WebP trial, which saves seconds per map at 4096 px.
- **Drag-selecting model parts no longer freezes.** A fast drag over the model asks the graphics card for at most about 20 ms of lookups per mouse move, and catches up on the next move.
- **Graphics card report** now shows the last save's timings (graphics read, packing, finding edges) and the 3D view's buffer size.

## 0.74.2

- **Copy and paste masks.** Right-click a layer (or use the buttons under the layer list) and choose **Copy mask**, then **Paste mask** on any other layer or folder of the same picture size. The whole mask comes across, including its rows. One Undo removes it.
- **Sliders can move in steps all the time (option, off by default).** In Edit > Preferences > Painting, tick **Sliders always move in steps** and every slider snaps to your increment without holding Ctrl. Hold Ctrl to move smoothly instead. Unticked, nothing changes.
- **Large 3D projects stay smoother.** At 4096 px or more, the other maps update on the model at most every 150 ms while you paint, even on Ultra. Before, Ultra refreshed all maps about 12 times a second.
- **Graphics card report:** choose how much memory your card has (the memory warning used a guess of 6 GB), and **Record 10 seconds of painting** adds what the app was doing while you painted (frame time split into composite, view and thumbnails) to the report.

## 0.74.1

- **Faster textured brushes.** The empty parts of a brush tip (most of a bristle or sponge tip) no longer cost grain and dual-brush work per pixel. Painted results are identical.
- **Graphics memory warning is no longer too early.** The speed test stops at 3 GB, and the app took that as the card's size, so the "memory nearly full" warning could appear at about 2.9 GB on an 8 GB card. The warning now assumes 6 GB unless the test finds the card's real limit, and the report says "at least" when the test is cut short.

## 0.74.0

- **Graphics card resets are handled.** If Windows resets the graphics card, a clear message offers to restart the app, and autosave no longer runs afterwards (so a black picture can't replace your last good recovery copy). The welcome screen offers the autosave back.
- **Fastest graphics card.** The app asks Windows for the high-performance card. You can change this in Help > Graphics card report.
- **Graphics memory warning.** A message appears before graphics memory fills up, which is the usual cause of a black screen at 4096 px.
- **Help > Graphics card report.** Shows the card, driver, memory and WebGPU support, runs a short 4096 px speed test, keeps a small log of card resets, and has a Copy button for sending to us.
- **Faster dual brush.** Build-up and flow strokes now use the batched path too.
- **Faster 3D painting at large sizes.** While you paint on the model, only the part of the texture the stroke can reach is cleared and updated, including with mirror painting. This cuts the work per frame a lot at 4096 px.

## 0.73.3

- **Drag-select multiple model parts in Mask mode.** With Select part active, drag across the model to include each Object, Material, UV island, Face or Loop you pass over in one mask edit. Ctrl-drag hides them; one Undo restores the previous mask.

## 0.73.2

- **Clear mask hides all.** Clear mask now resets the mask to black instead of revealing the whole layer. Undo restores the old mask and its rows; paint white to reveal areas again.

## 0.73.1

- **Dual brush picker.** Choose the second alpha from searchable thumbnails of every brush in the main library. Saved and imported brushes appear immediately; removed brushes disappear without restarting.
- **Reliable dual-brush toggle.** Turning dual brush off, switching to a plain brush, or removing its second tip restores normal painting immediately.
- **Dense dual-brush strokes.** Compatible strokes submit dabs together to reduce graphics calls at low spacing while retaining pressure, scatter, symmetry, random masks and Undo. Build-up, colour jitter and smudge keep their ordered painting paths.
- **Status-bar FPS.** The redraw rate appears beside the document dimensions. It reports Idle when the canvas needs no redraw and supports display rates above 60 Hz. Actual speed depends on the document, display and graphics hardware.

## 0.73.0

- **Slider controls.** Hold Ctrl while dragging to snap to increments of 5, and keep Ctrl held while using the mouse wheel to change the snap increment (5, 10, 15...). A small indicator shows the active increment; releasing Ctrl restores the starting increment. Hold Shift while dragging for one-tenth speed. Change the Ctrl increment in Edit > Preferences > Painting. Percent sliders use percentage points; mapped sliders use their displayed values.

- **Textures as mask layers.** Drop image files or library textures onto a black mask thumbnail or its mask rows to add separate editable picture layers. Multiple files add one row each; existing mask contents are preserved and each drop can be undone.
- **Mask texture contrast.** Every picture row has a live Contrast slider in the Material editor, alongside tiling, rotation and projection controls.
- **Backface painting is easier to find.** Paint back faces is available in viewport Settings, Brush Tool settings and the 3D Paint panel, with all controls synchronized. It starts off to protect back-facing surfaces.
- **Paint brush shortcut: 1.** Existing custom key bindings are preserved. The Photoshop shortcut preset still uses B.
- **Reliable 3D smudge.** Smudge and Smear sample current paint across distant UV islands instead of partially initialized copies. Normal maps stay normalized and one Undo restores all affected maps.

## 0.72.1

- Added a draggable **Rotation** slider for the whole material in UV projection, plus **X/Y/Z rotation sliders** for Triplanar, Planar and Spherical projections. Exact angle entry, viewport handles, Reset and Undo stay synchronized.

## 0.72.0

- **Smoother bevels.** Connected edges now blend continuously across face diagonals and curved rims, using the model's smooth normals. Separate-object intersections retain scene-aware rounding. Added preview-only **Metalness** and **Roughness** controls.
- **Viewport Settings.** Settings is directly visible in Paint, 3D Paint, Bake and Convert, including detached 3D views. Starting a new 3D project refreshes the controls for that project.
- **Sharper shadows.** Choose **Automatic, 1K, 2K, 4K, 8K or 16K** shadow resolution in Settings, within the graphics card's limit. Shadow coverage fits the model more closely and filtered comparisons soften pixel steps.
- **Safer tabs.** Document and panel tabs close from their right-click menus. Document save confirmations and Ctrl+W remain available.
- **Material image drops.** Drop an image file onto any material channel, including an inactive one. Dragging a texture from the library onto a channel also assigns it there, with Undo.
- **Selection hover.** Select part previews the faces under the pointer before changing the mask. The highlight leaves mask pixels untouched.
- **Separate mesh IDs.** Disconnected pieces receive distinct ID colours even when an exporter combines them into one object. UV and normal seams do not split a connected piece.
- **Exit texture inspection.** The viewport's **Material** button clears bake-map and UV previews. Active UV inspection buttons toggle off; Escape returns from bake inspection and 3D Paint channel inspection.

## 0.71.0

- **Viewport shadows.** Increased shadow-map resolution for sharper shadows, up to the graphics card's supported texture size.
- **Bevel shader.** Raised the default sample count from 24 to 48 and made hard-edge detection less sensitive to tiny normal differences. Older saved defaults receive the updated sample count.
- **Material inputs.** Image, baked and converted textures now have a per-channel Contrast control. The material's projection rotation also rotates tangent-space normal maps correctly.
- **Mask editing.** The mask toolbar sits below the viewport controls and settings. Leaving mask or live-mask mode restores the wireframe mode that was active before editing.
- **Layers.** Press F2 to rename the selected layer. Clear mask replaces the mask with white, and Undo restores its previous contents.
- **Bake IDs.** Separate meshes now receive distinct ID colors, including separately loaded meshes with matching names. Added UV-island IDs.
- **Wireframe.** Shift+W toggles the wireframe overlay and opens the 3D view when needed.
- **Suggestions.** Help › Send a suggestion opens a message box and prepares a GitHub issue form. Submitting the form requires a GitHub account.

## 0.70.1

- **Retro layer.** **Layer › New › Retro layer (N64 / PSX)** puts a Retro effect on top of the stack, changing everything below it; **Retro layer (this layer only)** (also in a layer's right-click menu) clips it to the selected layer. Both open with the console presets and work in Paint and 3D Paint.
- **Bevel shader, smoother preview.** Moving the 3D view no longer fills the bevel in patch by patch: the whole picture is rounded at once with a few rays, then refined to full quality off-screen and swapped in when it is complete, so no rectangular patches show.
- **Reset bevel to default** button in the Bevel shader settings (Shader panel, Bake mesh maps window and Bake tab). It resets every setting except whether the bevel is on.
- **Metal view.** A **Metal** button in the 3D view shows the model as polished steel whatever its own material, so shape and bevel read clearly. A **Metal view roughness** slider is in the viewport settings.
- **Retro viewport shader.** Fixed a washed-out, nearly white picture on light models; there is a new **Brightness** control and a lower default.
- **Viewport settings panel.** Fixed the settings panel opening on top of the ⋯ button after a project reopened; it now sits under the toolbar and follows it when the toolbar resizes.

## 0.70.0

- **Textures in the Material editor.** Each channel set to **Image** now has a **Textures…** button next to Choose image…. It opens the Textures library (generated, photo grunge and yours) with a search and categories; click one to use it as that channel, with its Tile and Turn controls. Choosing **Image** no longer forces the file picker open first.
- **Retro pixelate (N64 / PSX)** filter (Filter › Print, Filter Gallery, filter layers). Pick Nintendo 64, PlayStation, Saturn, Dreamcast, Game Boy Colour or Chunky 8-colour, then adjust: the texel grid size, filtering (none, N64 3-point, bilinear), average or sharp shrinking, separate red/green/blue colour bits, 4×4 pattern or noise dither (per screen pixel or per texel), saturation, contrast, brightness, gamma, texel edge lines, 1-bit see-through cut-out and black and white.
- **Retro (N64 / PSX) viewport shader.** A new choice in the Shader panel for each texture set: the textures become a small grid of texels with console filtering, colour cut to 15/16 bits with a dither, a plain light with optional light bands, fog and a vertex wobble. Presets for Nintendo 64, PlayStation, Saturn, Dreamcast and Chunky 3-bit.
- **Bevel shader in 3D Paint.** The Marmoset-style rounded edges (from Bake › Normal) are now also in the Shader panel and the **Bake mesh maps** window. Switch on **Round the edges** to see sharp low-poly edges rounded live on the model, and bake them with the Normal map, with no high-poly needed. Width, minimum edge angle, samples, hard edges and same-surface settings are shared with the Bake tab.
- **More Bevel shader options.** New **Edge profile** (Round, Smooth, Chamfer, Tight), **Softness**, and separate amounts for **Outer edges**, **Inner corners** and **Where meshes meet** (0% leaves intersections sharp). **Width per material**: on a model with several materials, each gets a share of the width, so hard parts can have a wider bevel than soft ones. All of them work in the Bake tab, the Shader panel and the Bake mesh maps window, and bake with the Normal map.
- **Viewport settings stay open.** The 3D view's settings panel now remembers whether it was open, so it stays in view until you close it.
- **Wireframe toggles off.** Clicking Wireframe or Wireframe overlay a second time turns it off again.

## 0.69.0

- **Color Range.** **Select › Color Range…** selects matching colours throughout an image, with sampled colours, fuzziness, live image/selection previews, invert, and New/Add/Subtract/Intersect. Sample the visible image or active layer; Shift-click adds a colour and Alt-click removes one. Transparency and 16-bit colour precision are retained. Apply is one undo step; Cancel restores the previous selection.
- **Normal painting in the viewport.** Adding a Normal layer in 3D Paint opens the final Normal map view and shows live Raise/Dent height detail and Direction painting. Use **M**, **Lit**, or the viewport channel menu to return to shaded painting.
- **Channel and baked-map shortcuts.** In 3D Paint, **C / Shift+C** cycles channel views, including unlit Base colour, and **B / Shift+B** cycles baked maps. Inspection keeps your brush and edited channel unchanged, uses each texture set's own data, and excludes lighting and colour grading. B/C retain their existing 2D Paint actions.
- Fixed a cursor error when returning from a rebuilt 3D viewport.

## 0.68.4

- **Imported stencil colours.** In 3D Paint, **Brushes › Use a stencil › Colour** now paints the imported texture's own colours, including with colour jitter off. The live stroke and released paint match; image transparency and brush opacity both apply. **Mask** mode still paints your selected brush colour through the picture, and holding **N** bypasses the stencil.

## 0.68.3

- **Pen: let go of Alt to zoom, like Painter.** Hold Alt and press the pen's side button and drag to pan; let go of Alt while the button is still down and the same drag zooms (drag up or right to zoom in, down or left to zoom out); press Alt again to pan. It works in 3D Paint and on the flat canvas.

## 0.68.2

- **Pen: Ctrl + Alt + the pen's side button zooms.** Alt + the pen's button pans (0.68.1), and holding Ctrl as well now zooms: drag up or right to zoom in, down or left to zoom out. It works in 3D Paint and on the flat canvas.

## 0.68.1

- **Pen: Alt + the pen's side button pans in 3D Paint.** As in Substance Painter (Alt + the tablet's second button), holding Alt and pressing the pen's side button now moves the view, in the 3D view and on the flat canvas. Before, Alt turned it into a zoom in 3D.

## 0.68.0

- **Normal layers.** **Layer › New › Normal layer** (or the wavy-line button under the layer list) makes a layer you paint bumps, dents and tilts into. In the Brush panel, **Normal paint** has **Raise** and **Dent** (the brush shape is the profile, so a soft brush makes hills and a textured tip makes a textured bump), **Direction** (tilts the surface toward an angle) and a **Strength**. It works in Paint and on the model in 3D Paint. **Smudge** keeps normals the right length, the **marquee and lasso** limit where you paint, the **gradient tool** makes slopes (drag from the low side to the high side) and **Levels** changes the depth. One undo per stroke, and it saves with the file.
- **Convert to…** Right-click a layer that has a height or a normal › **Convert to** › Ambient occlusion (AO), Curvature, Edges or Creases. A window opens with the settings and a live preview; **Make** adds each map as a new layer and to the mesh maps (converted maps for masks, generators and the Materials panel).
- **Paint mixing in the brush.** New brush settings **Paint mixing** and **Pick up paint**: the new colour mixes with the paint it goes over like wet pigment (blue over yellow gives green, not grey), and Pick up paint carries colour along like a loaded brush on wet paint. **Mix colours like** chooses **Pigment** or a perceptual **Lab** mix. Oil filbert, Gouache filbert and Palette knife have some by default. The Blend brush gets **Paint mixing** too. Mixes keep the lightness of the two colours, so red over blue no longer goes black.
- **Watercolour.** **Thin pigment** makes a stroke behave like a thin layer of pigment (bright, the paper shows through, strokes show through each other like glazes), **Pigment amount** sets how much, and **Edge colour** makes the faint edges of a stroke richer. The watercolour brushes have them on.
- **Bristle brushes.** **Bristle flat**, **Bristle dry brush** and **Bristle thin pigment** in Drawing and painting: hair-fine bristles that run along the stroke and leave long streaks. A brush that follows the stroke now waits for the first couple of pixels, so its first dab already points the right way.
- Fixed: Mesh maps from a material could throw an error when the viewed map was not the base colour.

## 0.67.0

- **Right-click brush picker.** Right-click on the canvas or on the 3D model (without dragging) opens a small picker next to the cursor with **Size**, **Opacity** and **Hardness** sliders, your brush collections with a search box, and textures you can use as the brush tip. Hold the button and drag as before and no picker opens. Turn it off in Preferences.
- **Tear-off menus.** Every menu starts with a dotted **tear off** row. Click it and the menu stays open in a small window you can move; its items and fly-outs work as usual. Drag one torn-off menu's grip onto another to **fuse** them into one column, or drag it out to make its own window again. Click a name to fold it, **×** to close it. They come back next time you start the app; **Window › Close all torn-off menus** clears them.
- **The brush preview stays in view.** In the brush settings, the stroke preview now stays at the top while the settings scroll under it. **⧉** pops it out into a window you can move and resize over the canvas, and **↗** in that window sends it to a window of its own (second monitor).
- **Exact window scale.** **View › Window scale › Exact percentage…** and a number box in Preferences › Look take any value from 50% to 300%.
- **Pen and tablet test** now also shows older mouse, wheel and key events, to find out what a tablet really sends.

## 0.66.0

- **Dual Brush.** In the brush settings, tick **Dual brush** to let a second brush tip shape the first, like Photoshop's Dual Brush. Pick the second tip (built in, drawing and painting tips, or your own) and set its **Size, Spacing, Scatter, Count and Amount**. **Multiply** shows the brush only where the second tip is; **Knock out** cuts holes in it. The pattern stays fixed on the canvas, or tick **Random for every dab** for a stippled look. It saves with your brushes, and **Dual sponge wash** is a ready-made one.
- **Watercolour glaze now has its cursor outline.** Faint and soft brush tips (like the Watercolour pool) show an outline too.
- **Pen pressure.** **Flow** is now its own pressure choice next to Size, Opacity and Build-up, and a **pressure curve graph** lets you drag the middle of the curve for a softer or firmer pen (double-click for a straight line).
- **Colour harmony and three-colour mixing** under the Colour panel's shade strip. Harmony shows Complementary, Split complementary, Triadic, Tetradic, Analogous or Monochrome colours for your colour (click to paint with one, Shift+click for the background colour); Mix three colours has a triangle that blends three corner colours in OKLab.
- **Close the tabs you don't use.** Every work tab except 2D Paint (Photo, 3D Paint, Animation, Bake, Convert, Brush) and every panel tab has a small **×**. **Window › Sections…** and **Window › Panels…** bring them back, and a closed work tab opens again by itself when something sends you there (for example Send to Bake).
- **Window scale.** View › Window scale (Larger, Smaller, 75% to 200%) and Preferences › Look make the whole window bigger or smaller; it is remembered. In a browser use the browser's zoom.
- **Skip back faces** is also a button in the 3D view's **⋯** menu.

## 0.65.0

- **Smudge, Smear and Liquify on the 3D model.** In 3D Paint the **Blend (smudge)** tool and **Liquify** now work on the model. **Smudge** drags paint along your stroke and blends it; **Smear** (a switch next to Smudge in the options bar) drags a longer streak. **Liquify** pushes, pinches, bloats and twirls the paint (Pinch, Bloat and Twirl keep working while you hold the button). They move paint across the surface and over UV seams, and **every map of the layer moves together** (colour, roughness, height and the rest), with one undo step per stroke. A selection limits them. They work in a plain texture set (not UDIM tiles) and not yet with the 3D mirror; Liquify's Restore mode stays on the flat canvas.
- **Hue / Saturation layer.** A new layer button (a small dial) and **Layer › New › Hue / Saturation layer** add an empty layer that changes the colour of everything under it. Its **Hue, Saturation and Lightness** sliders (and **Colorize**) are in the Properties panel and change the model live; it takes a mask, opacity and blend mode, and undo covers it. A **Pass through** folder lets it reach the layers below the folder. Any filter layer now shows its settings in the Properties panel with an **Edit filters…** button.
- **Skip back faces (3D Paint).** New switch under *Brush alignment*, on by default: paint no longer goes through a thin part to its far side or lands on a face seen from behind. Turn it off for models whose faces point the wrong way, or to paint the inside of a part.
- **Pen and tablet.** The pen's side button now moves the view like the middle mouse button, in 2D and in 3D, also while the pen hovers (a tablet pen never reports a middle click). Preferences › Painting has a switch, and **Help › Pen and tablet test…** shows what your pen and its buttons send.
- Fixes to older tests only (no change for you): the 3D Paint layer-list and Shift+F checks.

## 0.64.2

- 3D Paint viewport Settings now starts with Shaded, Wireframe and Wireframe overlay display choices. Wireframe-only draws hidden-line edges without a material fill; overlay keeps the shaded material beneath the edges. The display choice is saved in the project and stays consistent with the mask toolbar.
- Viewport Settings scrolls within short viewports without zooming the model or 2D canvas. Opening Settings closes the More menu, keeps the panel on screen, and places it above viewport overlays.
- Replaced the tiny text-based mask/effect fold marker between the layer eye and folder with a clear SVG chevron, a separate click target and an expanded/collapsed accessibility state.

## 0.64.1

- 3D Paint: the temporary colour-picker hold key can be changed in Edit › Keyboard shortcuts › Brush and colour. Supports letters, combinations and modifier-only keys, keeps the current brush, and cancels pending samples on release. Alt navigation and 2D colour picking retain their controls.
- Black-mask painting no longer copies the whole mask on press for regular brush, eraser and dodge/burn strokes. Smaller plain-mask strokes, including projected and group masks, update only their painted material region on release, with exact undo/redo. Complex mask stacks, filters, wrapping and alternate views retain the full update when required for correctness. Projected strokes do not repeat an already-synchronized projection on release.
- 3D Paint: double-clicking the mesh no longer creates a selection or fills a mask. Object, material, UV-island, face and loop selection use the explicit Select part control followed by a click. Done selecting or Escape returns to painting; double-clicking empty space still frames the model.

## 0.64.0

- Bake › Normal: scene-aware bevel shading now probes surrounding geometry, rounding convex/concave corners and intersections between separate meshes. Preview and normal baking share the calculation.
- Added millimeter width with model-file units, Samples, Bevel hard edges, Same surface only, and vertex-color width masking. Existing percentage widths remain compatible.
- Bevel preview refines in tiles, reports when it is ready, retains normal detail, and avoids applying a previous bevel bake twice. High-poly preview uses material lighting. Large-mesh hard edges prepare in a worker without duplicating every triangle corner for preview.

## 0.63.0

- Mask mode: added a Wireframe toggle to the mask toolbar.
- Object selection respects imported object boundaries, including meshes that touch; the fallback separates pieces that only meet at a corner.
- UV island selection grows across connected faces despite small UV precision differences, and selection caches refresh when UVs change.
- Texture sets can be deleted without returning on the next refresh. Deletion survives saving and reopening, including deletion of the last set. Restore deleted sets explicitly when needed; empty projects retain their pipeline settings.
- Shared Square asks whether to combine the texture sets or keep them separate. Combining transfers each set’s visible material into one group in a single set, including normal-map orientation after UV packing. The confirmation explains that the old layer stacks are flattened.
- 3D Paint layer opacity is independent for each channel and is preserved by duplication, undo and project save/reopen.
- Bake › Normal: added a Bevel shader with width, minimum edge angle, preview and Bake bevel normal controls. The preview shows the high-poly when supplied, otherwise the low-poly. Preview and baking share the same connected-edge calculation, including edges crossing texture-set boundaries. The silhouette stays unchanged; intersections between separate meshes are not part of this version.

## 0.62.0

- **AI upscaler (new optional download, 134 MB).** Make a picture **2×, 4× or 8× bigger** with believable extra detail (Real-ESRGAN, free for any use; it runs on your computer and nothing is sent anywhere). Get it in **File › AI add-ons**. Where to use it: in the **Photo tab**, **Export…** has *Make it bigger (AI)*; in the **Paint tab**, **Image › Upscale (AI)…** opens a bigger copy in a new tab and leaves your document alone; in the **Convert tab**, **Upscale (AI)…** swaps the source for a bigger picture so every map is made at the bigger size. 8× is two passes (4× then 2×). **AI detail** mixes in a plain smooth enlargement (100% is full AI, lower is more natural). **Preview** shows a before/after of the middle of the picture at its real size. Big pictures are done in tiles, the window shows the new size first and warns when it is over the app's limit, and Stop ends the job.
- **Relight has many more options.** Up to **four lights**, each a **point light**, a **spotlight** (a cone you aim with its small square, with Cone angle and Soft edge) or the **sun** (parallel light; a low sun gives long shadows), each with its own colour. New **Shadows** (things in the picture shade what is behind them), **Shine** with Tightness, **Rim light** on the edges that face the light, and a colour for the dark side. **Ready-made lighting…** sets everything in one click: Golden hour, Window light, Studio (two lights), Spotlight, Moonlight, Sunset rim light, Neon, Candle and Overhead. The Height slider now has the right range (older files still open correctly).
- **Preset pictures with no photo.** The little pictures in the Photo tab's Presets show a sample scene when no photo is open, instead of empty boxes.
- Fixed and tidied tests only (no change for you): the 3D Paint layer-list and Shift+F checks follow the current layout.

## 0.61.1

- **Photo – Relight is smooth.** The stepping (banding) when you move the light is gone: the depth guess is now stored with finer detail and smoothed, and the light always sits above the surface.
- **Photo – presets swap, they no longer pile up.** Clicking another preset replaces the last one instead of adding to it. A new **Amount** slider dials a preset up or down.
- **Photo – more presets.** 68 in total, in the groups Look, Film, Portrait, Landscape, Street & night, Black & white and Game art. Toning now comes after the Black & white step, so a tinted black-and-white look works as expected.
- **Speed pass for 2D and 3D Paint.** No graphics-card stalls or memory churn on every frame of a stroke; shaders compile in the background instead of freezing the app; brush tips and the 3D Paint material, decal and environment lists load only when first needed, so the app starts faster (about twice as fast in our tests).

## 0.61.0

- **AI add-ons (optional downloads).** Some features use small AI models that run on your own computer (on the graphics card when possible, otherwise the processor). Nothing is sent anywhere. Open **File › AI add-ons…** to download only the parts you want (about 370 MB in all), see their size, licence and credit, and remove them again. The app also offers it once after updating. Downloads are checked, and models not used for a few minutes are unloaded to free memory.
- **Photo tab – AI tools.** **Select subject…** (click an object; click more to add, Alt+click to take an area away) and **Select sky** make masks with the usual sliders, Invert and range. **Remove…**: paint over something and it is filled from what is around it; each removal can be undone, and it is also applied when you export. **Lens blur** blurs by distance from a focus you pick (with a depth map you can look at), and **Relight** puts a light on the photo that you can drag around; both use a depth map that is saved with the photo.
- **Paint tab.** **Select › Select subject (AI)…** and **Select › Select sky (AI)** make a selection from what you see, and **Edit › Remove selection (AI)** takes the selected thing out of the current layer and fills it from its surroundings (Undo works).
- **Convert tab.** Tick **Height from AI depth** to make the height map from the photo's depth instead of its brightness.
- Models used (all free for any use, credited in the wiki and in the add-ons window): ONNX Runtime (MIT), SlimSAM (Apache 2.0), Depth Anything V2 Small (Apache 2.0) and LaMa (Apache 2.0).

## 0.60.0

- **New Photo tab (next to 2D Paint): a Lightroom-style photo editor.** Open JPEG, PNG, WebP, TIFF and **RAW** photos (Canon, Nikon, Sony, Fujifilm, Panasonic, Olympus, Pentax, DNG and more; developed with the camera's white balance at full 16-bit quality). Your original file is never changed: the edits are kept beside it (a `.gphoto` file in the desktop app) and can always be changed or reset. It has its own layout: the Develop panel, a strip of your photos, presets and a history.
- **Develop panel.** Basic (Auto tone, Temperature, Tint, Exposure, Contrast, Highlights, Shadows, Whites, Blacks, Texture, Clarity, Dehaze, Vibrance, Saturation, Black & white), Tone curve (all channels or red, green, blue), Colour mixer (eight colour bands), **Point colour** (click a colour on the photo and change just that colour), Colour grading, Detail (sharpening and an edge-keeping noise reduction for brightness and colour), Effects (vignette, grain) and Geometry (crop with shapes, Straighten, vertical and horizontal keystone, lens distortion, colour fringing, flips).
- **Masks (local adjustments).** Linear gradient, Radial gradient and Brush masks, each with its own light and colour sliders, Invert, Amount, a Luminance range or Colour range, and Show the mask. Masks follow your crop and tilt.
- **Spot removal.** Click a blemish: it is copied from a clean place nearby (picked for you, or drag the dashed circle) and either healed to the light around it or cloned.
- **Auto level and Auto upright** find the horizon and the walls and straighten the picture (Full also fixes sideways slopes). **Auto tone** sets the Basic sliders from the picture. Press **J** to see clipped highlights (red) and shadows (blue).
- **Presets, History and Snapshots,** hold the **Backslash** key to see the photo before your edits, **Copy and Paste** edits between photos (choose which groups), star ratings (1–5), pick and reject (P, X) with a filter in the strip, and **Export** to JPEG, PNG or WebP at the original size, a chosen long side or a percentage (several photos make a zip). **To Paint** puts the edited photo on a layer in 2D Paint.
- File › **Open photos…** and **Export photo…** appear in the Photo tab. The welcome screen has a Photo start card.
- Coming later for this tab: panoramas, HDR merge, AVIF and JPEG XL export, and optional AI features (subject and sky selection, Remove, Relight, Lens Blur) as an add-on. RAW reading uses LibRaw.

## 0.59.0

- **8K in 3D Paint.** The texture size choice in 3D Paint (and the Bake mesh maps window) now offers 8K, on computers that can edit textures that large.
- **Perspective guides.** View › **Perspective guides…** puts one, two or three vanishing points with a horizon over your canvas, with lines fanning out from each point. Drag a point on the canvas (the horizon between the first two stays level) or type its place, and change how many lines are drawn. With **Strokes snap to the guide lines** on, a stroke you start towards a vanishing point runs exactly along the line to it; hold Shift for the usual straight horizontal and vertical lines instead. The guides are saved with the document and Undo covers them. (Free Transform already has Perspective and Distort for correcting a picture.)
- **Saved documents remember the session.** A .gouache file now keeps the panel layout, the zoom and place of the view, and the tool, and brings them back when you open it (a toast says so). Two switches in Preferences › Files turn this off: one for saving the layout, one for restoring it.

## 0.58.0

- **Layers in Animation.** Every frame is now a stack of layers, shown in the normal Layers panel (blend modes, opacity, masks, locks, styles, groups). A new frame has the same layers as the one before it, empty. Pick **Show in every frame** in a layer's right-click menu to share a layer (a fixed background, a character base): painting on it changes it in every frame; **Delete from every frame** removes it. Frames are saved and reopened with their layers (a shared layer is stored once), and old animations open as one layer per frame. Pen, Shape and Text tools work in Animation now.
- **Video export for animations.** File › **Export animation video…** (and a **Video…** button in the sprite-sheet export): MP4 (H.264 or H.265), MOV (H.264) and WebM (VP9 or AV1). Pick the size, quality, all frames or one tag, how many times to repeat, and a background colour. Every frame keeps its own length (holds), so the timing is exact. Which formats work depends on your computer.
- **Faster smart masks and smart materials.** The grunge picture behind most smart masks was read back from the graphics card and sent again each time one was added. It now stays on the card (a mask that took about 4 s took about 0.2 s in our test), and the mask shaders are prepared while the app is idle.
- **New fill layers in 3D Paint start as a blank base**: mid-grey, 20% roughness, not metal (80% glossiness in Spec/Gloss projects).
- **Ctrl+N opens New document** (Ctrl+Alt+N still works), also in Animation.
- **Gasa Pen is the starting brush** for the app and for every new document.
- **The zoom tool drags**: drag right to zoom in, left to zoom out. A click still zooms in.
- **Marquee and lasso in the tool menu.** Click the corner arrow (or hold the button) to pick the rectangle or ellipse marquee, the freehand or polygonal lasso.
- **Colour-blind friendly onion skin.** Choose Red/green, Blue/orange or Dark/light in the Animation panel.
- **No Maps panel for a document that only has its base colour.** It shows up again for PBR and other multi-map documents.
- **One running copy.** Opening a document from Explorer while Gouache Studio is already open now opens it as another tab in that window instead of starting a second copy.
- **Faster saving (continued).** Smart-material pictures and masks stay on the graphics card too.

## 0.57.0

- **Undo can cover layer actions.** A new Preferences choice makes hiding or showing a layer, changing its opacity or blend mode, renaming it and its locks into Undo steps (Ctrl+Z / Ctrl+Shift+Z). It is off by default.
- **Radial symmetry: set the number of rays.** Type the number in the options bar next to the symmetry choice. A ↺ button next to it puts the symmetry back to its start.
- **The symmetry centre is easy to find and reset.** Hover the blue centre point: the brush circle hides, the point lights up with a ring and the cursor becomes a hand. A small pop-out beside it has **Reset centre**, the rays (− / number / +) and **Reset all symmetry**. The brush panel has a **Reset all symmetry** button too.
- **The unwrap Style list stays available.** After choosing a style, relaxing or fixing overlaps, you can pick another style and try again. A model that came with its own UVs asks first, since a style replaces them (the Original UVs button brings them back).
- **Bake and Convert have no tool column.** The left tools are gone in those two tabs, so the work area is wider.
- **New document window, clearer order.** Same layout, now with strong section headings (Start in, Size, Canvas) and labelled groups inside them: Preset, Dimensions, Template, Bit depth, Background. The size buttons are larger and Portrait and Landscape sit on one line.
- **Storyboard template.** A new **Storyboard** template (and a Storyboard group in the Preset list: Letter, A4, single panels 16:9, 2.39:1, 4:3, 9:16). Pick the panels per page (1 to 8), the panel shape, caption lines and a title strip; a small preview shows the page. You get a locked **Storyboard frames** layer and an empty **Sketch** layer on top.
- **Faster saving.** Pictures are packed by several workers at once while the next layer is read back, and each layer's content edges are found with one wait on the graphics card instead of two. Saving a 10-layer 2K document took about half the time in our test. On Windows the backup of the previous file is now made instantly instead of copying the whole file.
- **Weapons pass for the Artist style.** Very small pieces (screws, little plates, trims) join the neighbour they share the most border with when the result still lies flat and does not overlap: the sample pistol went from 116 to about 78 pieces, the sword from 45 to 36, the backpack from 81 to 60. Long bent strips are cut across so each part lies straight, instead of becoming huge diagonal slivers. Unwrapping takes a few seconds longer (rolls are limited).

## 0.56.0

- **Clothing (pattern) style.** A new choice in the UVs card's Style list that unwraps clothes like sewing patterns. It looks for the closed loops around the model: the sharp edge chains that outline cuffs, pockets, zipper tapes and collars become seams, and where a sleeve (or a leg) joins the body it finds the shortest closed loop around the sleeve's root and cuts there, so the seam is a clean ring rather than a crooked staircase. Each tube then gets one seam along its length, running along hard edges where there are some, and every piece is flattened; a piece that is folded over is relaxed flat. On the sample jacket it makes a torso, two sleeves that unroll into clean panels, the collar, cuffs, pocket and small parts (44 pieces) instead of 180, with the same low stretch. It is slower than the other styles on big models (a few seconds, up to ten for a 27,000-triangle skirt, with the progress bar and Stop).
- **Cleaner seams in every style.** The border between two pieces no longer follows the triangles in a saw-tooth: a triangle with two sides in the neighbouring piece joins it, so teeth and thin fingers are shaved off. Artist style also cleans up after joining pieces.
- **Relax.** A **Relax** button (with a Strength slider and **Keep outlines**) evens out the stretching inside each piece without moving the seams. With *Keep outlines* off, the pieces may change shape (they keep their size and place, and are packed again if they now overlap). It says so when there is nothing to relax.
- **Check overlaps.** A **Check overlaps** button finds faces that share space with another piece or fold over inside their own piece, shows how many, and paints them red on the layout and on the model (**On the model › Overlaps**). **Fix overlaps** relaxes folded pieces and packs the pieces apart.
- **LSCM no longer throws a piece away when the result comes out mirrored.** A flattened piece that came out as a mirror image of the first guess was counted as all flipped and replaced by a straight projection; it is now turned back.

- **The torso no longer lies on itself.** A garment shaped like a bucket (a tube with a flat shoulder on top) used to come out of the flattening fanned around the neck, with a fifth of it on top of itself and no folded triangle to give it away. Now, when a piece overlaps itself, the cloth is laid flat triangle by triangle (from three different starting points; the flattest wins) and smoothed. On the sample jacket the torso is one wide sheet like a hand-made unwrap, with shoulders and armhole notches, its stretch drops from 2.6 to 1.2 and the overlap from 21% to about 3%.
- **Fewer fragments.** A small piece that hugs one neighbour along most of its outline (for example the patch under a sleeve) joins that neighbour instead of getting its own seams. Pieces divided by a real crease or a material change are left alone.
- **Check overlaps** now also finds a piece that covers itself, and Fix overlaps relaxes it.

- **Pieces are packed by their real outline.** Until now every piece was packed as a rectangle, so the empty corners of a bent piece (a torso with armhole notches) stayed empty. Now each outline is drawn on a fine grid and small pieces tuck into the corners of big ones, which lets the pieces grow. On the sample models the picture is covered 3 to 12 points more (Backpack 37% to 49%); a wide torso that fills the picture's width cannot grow, so the jacket changes little.
- **Cloth bunched under an armpit gets a side seam.** Where the surface is a saddle (the armpit between arm and body) it cannot lie flat, so the cut now runs from the middle of the saddle out to the edge of the piece, like a side seam. The cut is taken back if it makes the layout worse. On the sample jacket the leftover overlap fell from 3.4% to 2.3%.

- **No overlap inside a piece.** When a piece still lies on itself after flattening, the Clothing style now keeps cutting until it does not. First choice is a **side seam** the way a tailor opens an armhole: from the point of the armhole opposite to the shoulder cut down toward the hem, so a sweater becomes a front panel and a back panel (a jacket also gets a side panel under the arm). If that is not enough, it cuts out the smallest sheet of the overlap along the shortest seam around it. Every cut is kept only when the pieces lie clearly flatter, and taken back otherwise. Overlap across the whole model on the sample garments: jacket 1.5% to 0.03% of the covered pixels, sweater 0%, coats and the other jackets 0.1 to 0.3%.

- **Thin plates are cut front from back.** A sword guard or a badge has a front and a back; in the Clothing style they are now cut in two before the rest of the work, so they no longer lie on each other.

## 0.55.2

- **Artist style unwrap.** A new **Artist style** choice in the UVs card's Style list, tuned on 20 hand-made unwraps (a backpack, jackets, a helmet, swords, shoes, a face…). It cuts into fewer, bigger pieces, joins small neighbours while they can still lie flat (so the seams that are left follow the hard edges), stands each piece upright so the model's up is the texture's up (when that costs little space), shrinks a very long piece a little so it stops limiting everyone else's size, and cuts a piece that would stretch too much with a straight seam through the middle. On the 20 models it makes about 3 times fewer pieces than Balanced with the same low stretch.
- **Seam angle goes up to 89° for it.** Artist style starts at 89° (big pieces); lower it for more, smaller pieces.

## 0.55.1

- **Re-rolling no longer freezes the app.** Rolling the dice, Re-roll and unwrapping now show a real progress bar (which layout, which step) with a **Stop** button, and the app stays responsive while they work. The long steps give way many times a second, the pictures in the gallery are drawn about 30 times faster, and packing the pieces is several times faster. On a 69,000-triangle helmet, rolling the dice took 24 s with a 3 s freeze before; it now takes 9 s with no freeze longer than a fifth of a second.
- **A bigger look at the UVs.** Hover the small UV picture in the Bake tab's UVs card and a large one (up to 640 px) appears beside it, with the island count and how much of the square is used. It follows the chosen view (layout, checker, stretch or texel size).
- **Spec/Gloss projects no longer get Roughness or Metallic.** Smart materials, Library materials, decals and plain material layers made for Metal/Rough are now converted to Specular and Glossiness as they are added (and the other way round in a Metal/Rough project), so the Material editor and the maps stay clean.
- **Each document keeps its own brushes.** A new document starts with the starting brush for every tool, and each tab remembers the brushes of all its tools (size, opacity, tip and the rest) while you switch between tabs.
- **Symmetry belongs to the document.** A new or opened document starts with symmetry off, and each tab keeps its own mode, centre and rays instead of carrying them across.
- **Radial symmetry: any number of rays** (2 to 128): type it in the new box under the Rays slider. **Reset centre** is a clearer button, and **Liquify now follows symmetry** (mirrored and radial) like the brush.
- **Undo can cover settings.** Preferences › Painting › *Undo also covers settings* makes a change of symmetry (mode, rays, alignment, centre), of the brush (size, opacity and the rest) or of the colour an undo step (off by default). Brush and colour changes count once you stop adjusting for a moment.
- **Drag over the eyes** in the Layers panel: press an eye and drag down the list to hide or show every layer you pass.
- **Closing the desktop window asks to save.** Unsaved documents (and an unsaved 3D Paint project) get a Save / Don’t save / Cancel question before the app quits.
- **Tidier windows.** New document is grouped into **Start in**, **Size** and **Canvas**. Recent files no longer has overlapping buttons.

## 0.55.0

- **Stretch colours.** In the UVs card, **On the model** has Off, Checker, **Stretch** and **Texel size**. Stretch tints the model and the flat layout from green (a perfect fit) through yellow to red (very stretched); Texel size from blue (small) through green to red (big). The seams show as white lines on the model.
- **Live seam angle.** Dragging the Seam angle slider re-cuts the model while you drag, so the seams and colours follow your hand.
- **Dice gallery.** **Roll the dice** cuts and packs 12 different layouts at once and shows them as tiles with their score (how much of the square is used) and number of pieces. The tightest one is marked **best**. Click a tile to use it; the star pins a layout so it stays when you roll again.
- **Unfold.** An **Unfold** slider and a **Play** button slide the model open along its seams into the flat layout and back (each material side by side). The cage and high-poly are hidden while it is unfolded.

## 0.54.0

- **UV check on import.** A low-poly you load (in the New 3D Paint Project window, the Bake tab, or dropped on the 3D view) is checked. No UVs: a window says so and offers **Auto unwrap** or **Continue without UVs**. Overlapping islands, parts outside the 0–1 square or very uneven texel size: a window lists them and offers **Optimize layout**, **Auto unwrap instead** or **Keep as they are**.
- **Auto unwrap.** Cuts the model into pieces where the surface turns, flattens them (a straight projection when nearly flat, LSCM otherwise), gives every piece the same texel size and packs them into the 0–1 square with a gap that follows the texture size. One square per material or one shared square.
- **Review in the Bake tab.** A new **UVs** card shows the layout (overlaps in red), a numbered **checker on the model**, **Style** and **Seam angle**, **Padding**, a **Seed** with **Re-roll** and **Best of 24** (repacks the same pieces 24 ways and keeps the tightest), **Optimize layout** for a model's own islands, and **Original UVs** to go back.
- **Export model with UVs…** (File menu and the UVs card): OBJ, glTF binary and binary FBX, with UVs, normals and a material group per material.

## 0.53.1

- **Spec/Gloss now really works in 3D Paint.** The Glossiness did nothing on the model: 3D Paint was reading a leftover Roughness instead. Now Glossiness sets how sharp the reflection is, and the Specular colour is the colour of the reflection, so a blue shine on a green jade or a gold shine on a brown body show up. The ten Spec/Gloss Library materials have new preview pictures that show it.
- **Switching to Spec/Gloss updates the Material editor.** After choosing Spec/Gloss in the Shader panel (or undoing it, or switching texture sets), the editor still listed Roughness and Metallic. It now lists only Diffuse, Specular and Glossiness in a Spec/Gloss project, and only the PBR channels in a PBR one. The Recolour note and new texture sets follow too.
- **A quieter Maps tab.** Each mesh map is one slim line: dot, name, size and small icons (view, edit in 2D, replace, remove). Empty ones just say Import…

## 0.53.0

- **Panels dock to any side.** Drag a tab to the left, top or right edge of the viewport (a strip shows where it will land) and it docks there; the bottom edge is still the shelf. **⋯ › Dock to the left / top / right** does the same without dragging. A dock goes away when it is empty, and each workspace remembers its docks.
- **Vertical or side by side.** On any dock, **⋯ › Put the panel groups side by side** (or **Stack the panel groups vertically**) switches how its groups are laid out. The new left and top docks resize from their inner edge (double-click for the usual size).
- **Substance Painter style controls in 3D Paint.** **Ctrl + right drag** sets the brush size (left/right) and hardness (up/down), with a ring showing the result; **Ctrl + left drag** sets flow and rotation (it works on the flat texture too). Stencils: **S + left drag** turns (Shift snaps to 90°), **S + middle drag** moves, **S + right drag** scales, and holding **N** paints without the stencil. **F1** 3D + 2D, **F2** 3D only, **F3** 2D only, **F4** swaps the two sides, **F5** perspective, **F6** orthographic. A Preferences switch turns the Ctrl drags off.
- **Spec/Gloss lists are right.** A new Spec/Gloss project (or switching a set) now shows Specular and Glossiness in the Maps list, the channel drop-down and Also paint, and the Metallic and Roughness entries are gone. Glossiness can be adjusted like any other channel.
- **New 3D Paint Project window:** once you choose your own low-poly mesh, the built-in shape drop-down is disabled. A new **Optional high-poly** row sets up the Bake window with both models when the project is created, for when you have no maps to import.

## 0.52.2

- **The real fix for the stuck loading screen.** The 3D viewer's shader had grown to 17 textures when the Specular map was added in 0.51.31. Many Windows graphics cards allow only 16 in one shader, so the shader failed to build while the app was starting and the loading screen never ended. The Specular map now comes in through the Metallic slot (a Spec/Gloss set has no Metallic map), so the shader is back to 16. A new test checks that no shader goes above 16 textures.
- The Maps tab is shorter and tidier: an empty mesh-map slot is one line (name and Import…) instead of a tall box, and a filled one shows its file and the View / Edit buttons.

## 0.52.1

- **Start-up fix.** Some computers could get stuck on the loading screen after updating to 0.52.0. The eight new wrinkle textures had been added into the same graphics program as the older generated textures, which made that program much slower to prepare on some graphics drivers. Each wrinkle texture is now its own small program, prepared only when it is shown, and the older textures are back to how they were.
- **Safer start-up.** Every step of starting the app is now guarded: if one fails the rest still starts, and a short notice says what went wrong. If the loading screen is still up after 15 seconds it now says where it stopped and offers **Reset the saved panel layouts and restart** instead of loading forever.
- The bundled brush tip files B2 to B10 have the same capital letters everywhere, so all 64 bundled brush tips load.

## 0.52.0

- **Spec/Gloss is redone.** Switching a document or a 3D Paint texture set between Metal/Rough and Spec/Gloss now converts every layer where it sits. Before, the converted look was stacked on top as frozen groups, so editing the material underneath changed nothing and the Specular stayed grey. Now a material keeps its Specular colour and Glossiness, editing them changes the map and the model, and undo covers the whole switch.
- The ray-traced render now follows the Specular colour and Glossiness of a Spec/Gloss set.
- **Ten Spec/Gloss materials** in the Library (Gold, Rose gold, Copper, Bronze, Jade with blue shine, Purple lacquer, Pearl car paint, Red velvet, Teal satin, Beetle shell). They are made the traditional way, with a body colour and a different shine colour. They have their own **Spec/Gloss** tag and a small S/G icon on the tile.
- A Metal/Rough Library material added to a Spec/Gloss project is converted (values and pictures) as it is added, and a Spec/Gloss material in a Metal/Rough project likewise.
- **Baker:** 16× anti-aliasing is the default; flat surfaces bake to exactly flat instead of flipping between two values in patches; normals are renormalised after averaging; the high-poly's normals keep full precision; rays no longer slip between touching triangles.
- **Compare with a normal map** in the Bake tab: pick a map made in Marmoset (or anywhere) and see the average angle difference plus a difference picture.
- The Bake button is now big, orange and has a flame on it, at the top of the Bake panel, and stays in view. While baking it turns into Cancel and fills with the progress. Send to Paint, Send to 3D Paint and Export sit right under it.
- The Bake panel is one wide panel in two columns (models, maps and sending on the left, the settings on the right), so everything fits without scrolling. History is now a tab beside it instead of a pane taking half the height. Old saved Bake layouts are reset once.
- **Wrinkle textures:** eight seamless wrinkle maps in the Textures panel (category Wrinkles) for shirts, sleeves, skin and leather.
- **42 new texture brushes**, angular and abstract: shard drips, jagged edges, torn zigzags, fractures, grunge scratches, shard sprays, shards, cut streaks, faceted blobs and shattered glass.

## 0.51.31

- The mesh-map import rows in the Maps tab show their labels above the buttons instead of under them.
- A Spec/Gloss 3D Paint set shows its Specular colour in the 3D viewport as the reflection colour, so a coloured Specular now appears on the model. The ray-traced render is not updated yet.

## 0.51.30

- A 3D Paint texture set can now be converted between Metal/Roughness and Specular/Glossiness. Choosing Specular / Glossiness in the Shader panel converts the set's maps and switches the viewer to the Spec/Gloss shader. Undo and redo cover the switch, and switching back restores the set aside.
- Choosing Spec/Gloss in the Shader panel no longer leaves the viewer on the Spec/Gloss shader while the maps are still Metal/Roughness.
- Material preview and sliders follow Specular and Glossiness on Spec/Gloss sets.

## 0.51.29

- The material preview in the Material editor now follows Specular colour and Glossiness on Spec/Gloss 3D Paint projects, so edits show on screen straight away.
- The glossiness slider is labelled Glossiness instead of Level.
- The Properties panel is now called Material editor, in the panel tab and in messages that point to it.

## 0.51.28

- Choosing Specular / Glossiness when creating a 3D Paint project now starts it with the Spec/Gloss viewer shader. PBR projects start with the Standard shader. The shader can still be changed per texture set.

## 0.51.27

- Fix first-time 3D Paint project creation so a mesh selected in the new-project dialog becomes the active viewport mesh; do not leave the default plane loaded.

## 0.51.26

- Hide the startup primitive dropdown once an imported mesh is active in 3D Paint. Show a Replace mesh button instead, so the viewport stays focused on the imported asset.

## 0.51.25

- Disable built-in startup primitives after importing a mesh in 3D Paint, keep the imported mesh selected, and retain the Import option for replacing it.

## 0.51.24

- Bundle the supplied B1–B10 and Stroke_01–10 alpha images, plus CHIP and Poly_01, as built-in brush presets.
- Remove the recently added denim and cloth-fold smart materials.
- Add original polygon, angular-chip, dry-rake and painterly alpha brushes based on the supplied visual references.
- Add adjustable colour-stop counts and per-stop colour input to gradient ramps.
- Ensure an imported mesh is active and visible when the first 3D Paint project opens.

## 0.51.21

- Keep projected brush opacity consistent across visible steep bevels and hard edges in 3D Paint, instead of fading coverage based on shading normals.
- Retain depth checks to protect hidden surfaces, UV seam padding, and exact paint undo/redo. Existing unpainted pixels in saved strokes need to be repainted.

## 0.51.20

- Fix thin bright UV seams on ordinary painted layers in 3D Paint, including layers with Box Blur or Gaussian Blur attached.
- Extend texture edge pixels into a small UV border so texture sampling stays continuous at full resolution and in the first two smaller previews. Original layer pixels remain editable and unchanged.

## 0.51.19

- Preserve smooth detail through seam-aware Gaussian and box blur instead of shifting samples at every triangle edge.
- Follow the first surface edge crossed by each blur sample and support longer walks through densely triangulated models.
- Keep empty UV gutters and separate texture sets out of connected surface blur.

## 0.51.18

- Type values beyond the normal slider range for spacing, scatter, lazy mouse distance, angle, weld width/spacing, tiling, bump strength, stencil scale and supported 3D lighting/height and filter strengths.
- Keep typed values visible while the slider thumb stays within its normal range; retain valid limits for opacity and hardness.
- Synchronise precise numeric values between the brush panel and top bar.

## 0.51.17

- Preview mirrored and radial brush copies directly on visible mesh surfaces.
- Hide symmetry planes and radial guides while keeping copy cursors visible with separate display controls.

## 0.51.16

- Restore weld brush painting to one shared mask that reveals the material across its channels.
- Reduce pauses at stroke start and release with partial undo capture, prepared mask shaders and regional 3D preview refreshes.
- Preserve undo, redo, saved projects and existing editable weld paths.

## 0.51.15

- Choose Canvas or Screen alignment for 2D mirror symmetry, including rotated and flipped canvas views.
- Drag the on-canvas symmetry centre or reset it with Centre.
- Show radial symmetry rays and an axis-centred ring in 3D, with a highlighted copy count and axis.

# What's new in Gouache Studio

## 0.51.14

- Reduce repeated-stroke pauses in large layered documents by reusing released GPU layer-cache buffers. Idle memory trimming can still reclaim these buffers.

## 0.51.13

- Copy brush-tip alpha correctly into editable paths instead of reading the screen framebuffer.
- Reduce weld painting preview work by refreshing the changed colour, roughness, metal and normal regions instead of whole textures. Use a lighter weld shader prepared when the tool is selected.
- Keep the 3D brush footprint independent of viewport zoom, with the cursor following the projected brush size.

## 0.51.12

- **Weld pixel painting:** the weld brush paints enabled channels directly onto a plain pixel layer, without creating a fill layer or coverage mask. Editable weld paths retain their route and controls while regenerating ordinary pixel channels.
- **Independent workspaces:** Paint and 3D Paint remember panel arrangements separately, even when using the same preset. The workspace menu shows layouts relevant to the current mode and keeps the Paint canvas in place.
- **Texture masks:** clicking a texture adds it to the selected mask; clicking with a colour thumbnail selected still creates a layer.
- **Lazy mouse:** releasing a stroke no longer draws an abrupt tail from the tether to the cursor.
- **Mesh-connected blur:** Gaussian and box blur can follow adjacent mesh triangles across separated UV islands within the current texture set. Single-tile UV layouts are supported; atlas-edge wrapping remains a separate option.

## 0.51.11

- **Weld tools shelf:** put weld controls in a dedicated Tools tab after Materials, Textures, Decals, Environments, Projects and Mesh Maps.
- **Live weld editing:** weld profile sliders update selected paths as you adjust them; the bead uses a round halo-like profile and spaced overlapping stamps.
- **Surface seam coverage:** weld paths continue over adjacent faces at hard mesh splits.


## 0.51.10

- **Weld tools in Materials Library:** bead profiles now live in a Tools view with controls for width, raised height, ripple spacing, irregularity and heat tint. The Projects shelf is reserved for document assets.
- **More weld profiles:** TIG, MIG, Walking the Cup, Convex, Concave, Angular, Double Weld and Tack.


## 0.51.9

- **Weld bead normal detail:** weld strokes now carry a generated, rippled surface normal alongside their metallic colour, roughness and raised height.

## 0.51.8

- **High-resolution 3D painting:** on documents of 16 megapixels or more with at least four layers, the viewport automatically limits redraws to about 30 fps while painting. Every pointer sample still paints; choose Best in Painting speed for full-rate viewport redraws.
- **Weld bead height:** the control now starts at the displayed default and keeps each preset in sync.

## 0.51.7

- **Weld brush:** the Projects shelf has a Weld brush tab with TIG, MIG and tack bead presets. Strokes paint metallic colour, roughness and raised height together; bead height is adjustable.
- **Magnifying glass:** press Z, click to zoom in around the pointer, or Shift-click to zoom out. The toolbar button and Keyboard shortcuts list include the tool.
- **Pen pressure:** 2D and 3D painting now keep the parent pen event's pressure when coalesced samples omit pen metadata, improving compatibility with Windows Ink tablets.

## 0.51.6

- **Sharper material previews:** all 200 bundled material thumbnails now render at 768 × 768. Library hover previews render at 768 pixels or higher; editor and saved-material preview balls render at least 256 pixels, keeping the same compact panel layout.
- **More visible surface detail:** material preview balls now include normal, roughness and metallic texture maps alongside colour and height. GPU shading samples the original maps without copying them into CPU preview buffers.

## 0.51.5

- **Animation shortcuts:** Shift+D duplicates the current frame. Ctrl+D deselects and Ctrl+Shift+D reselects, including in Animation. Holding Shift+D creates only one copy per press. The Duplicate button shows its shortcut.

## 0.51.4

- **Rotated text:** creating, typing and reopening text now follows the canvas rotation and mirror instead of resetting the view. The editor and caret stay aligned with the artwork.
- **Smoother gradients:** higher-precision colour lookup and interpolation remove lookup steps, including Gradient map. Stable dithering works across large coordinates, transparent gradients and low opacity; display dithering also reduces banding when viewing high-precision or zoomed-out gradients.
- **Gasa brushes:** the existing pen is now Gasa Pen. Gasa Manga Pen adds a substantially thinner nib, sharper pressure taper and less smoothing for sketchy manga linework, retaining slight ink bleed. Existing built-in pen favorites keep working under the new name.

## 0.51.3

- **Favorites:** open Window > Favorites, then drag toolbar tools, brushes, textures, materials and smart masks into the panel. Float or dock it, search and filter its contents. 2D canvas and 3D Paint have separate saved collections.
- **Brush switching:** Shift+B swaps the last two presets and recalls their individual session sizes. The shortcut can be changed in Keyboard shortcuts.
- **2D texture layers and masks:** drag a texture onto the canvas or layer stack to add a layer, into a folder to group it, or onto a mask thumbnail to add an editable picture row. Mask Properties are now available in 2D Paint.
- **Canvas compass:** see the rotation angle, drag its dial to rotate freely, hold Shift for 15-degree steps, or click the angle/double-click the dial to straighten the view.

## 0.51.2

- **Liquify:** fixed the second Twirl direction and Restore. Restore paints back the latest deformation after release and remains undoable. Bracket keys now change Liquify Size and synchronize its controls.
- **Gasa Gaya Pen:** Ink bleed keeps the narrow nib shape and gradually wets its edges while held. Pressure controls buildup; no round blob is added when lifting.
- **Alt eyedropper:** holding Alt shows the eyedropper cursor; releasing restores the brush.
- **Canvas-only view:** F hides panels to fill the app window with the canvas; F, Tab or Escape restores them. Flat cage view and framing the 3D model move to Shift+F.

## 0.51.1

- **Gasa Gaya Pen:** sharp pressure taper and lightly rough ink edges. Single clicks keep the nib shape; End ink pooling is reserved for drawn strokes and responds to pressure.
- **New canvas colour:** choose Custom colour with a picker or precise hex value.
- **Recent brushes:** the last twelve presets are available at the top of the brush library.
- **Brush sizes:** each preset remembers its size per tool during the session. Default size restores only its original size.
- **Liquify:** Size and Strength retain edits and precise input; the top bar and Tool settings stay synchronized.

## 0.51.0

- Hold R and drag to rotate the canvas freely. Shift constrains rotation to 15-degree steps; the angle dialog accepts tenths of a degree. Painting returns keyboard focus to the canvas so Space pans after using dropdowns.
- Hidden layers show a clear Hidden badge and highlighted crossed-out eye. Children in hidden folders explain that they are Hidden by group.
- New documents have Portrait (vertical) and Landscape (horizontal) buttons that preserve dimensions, units and DPI. Square texture and brush workspaces keep their existing workflow.
- Added Help > Search commands (Ctrl+Shift+P) for tools, filters and menu actions, with current shortcuts and keyboard navigation.
- Horizontal and vertical flip buttons are available above the canvas with selection tools and Move. Flipped selected artwork becomes the active pixel selection and switches to Move, ready to drag. Undo restores the original selection and artwork.
- Added Clear layer contents to the layer right-click and Layer menus, with Ctrl+Q. Clears all painted channels while keeping the layer and respecting locks, with Undo; an active selection does not limit it.
- Refined Gasa Gaya Pen with a soft asymmetric tapered nib, sharp pressure-sensitive ink lines and a modest rounded deposit at lift-off. The new End ink brush control adjusts or disables the deposit and saves with brush presets.
- Verified these interactions in the native Windows desktop app, including pixel selection parity, dragging flipped artwork, clear/undo across channels and marker ink undo.

## 0.50.1

- Fixed blocky strokes and checkerboard rectangles in the zoomed-out canvas while painting at high resolution. Regional preview updates now expose all mip levels while reading them, then restore the texture's sampling mode. Painted layer pixels remain unchanged; full-image regeneration is still avoided during continuing strokes.
- Added Gasa Gaya Pen to Basic media: an original fine pen/marker preset with a crisp nib, solid ink and pressure taper, based on Kenn's visual references.
- Verified colour/alpha mip parity and actual brush preview/pixel preservation in the native desktop app at 8K and 16K.

## 0.50.0

Liquify: push, pinch, bloat and twirl the paint with a brush, like Clip Studio Paint.

- **Liquify tool** (toolbar button after Clone stamp, or Ctrl+Shift+X). Modes: **Push** (drag the paint along), **Pinch** and **Bloat** (hold to pull in or swell out), **Twirl** clockwise or counter-clockwise (hold to swirl) and **Restore** (softly undoes the change you made in this stroke). Size and Strength are in the bar above the canvas.
- Every map of the layer moves together, so a material stays in step. A selection limits the effect, and each stroke is one undo step.

## 0.49.0

Big PSD files open, the picture can be turned and flipped, and Transform warp has its own key. This release also carries the three dry-ink brushes from 0.45.2, which never went out because the version number had slipped back.

- **Big PSDs open.** A PSD with hundreds of megapixels of layers (like a sketchbook file with 120 layers) no longer stops with "exceeds memory limit". Layers are unpacked one at a time, and any part of a layer hanging outside the page is left out.
- **Turn the view** (View menu): Alt+, and Alt+. turn it 15°, hold R and drag (or Shift+Space and drag) to turn it freely, Rotate view… for an exact angle, Alt+0 straightens it. Every tool keeps working through the turned view.
- **Flip the view left-right** (Alt+H) to check a drawing with fresh eyes. The picture itself is not changed.
- **Flip a layer** left-right or top-bottom (Edit menu, Ctrl+Alt+H and Ctrl+Alt+V), with undo.
- **Turn or flip the whole canvas** (Image menu): 90° either way, 180°, flip left-right (Ctrl+Alt+Shift+H) and top-bottom (Ctrl+Alt+Shift+V). Undo history is cleared, like Canvas size.
- **Transform warp** is now its own command (Edit menu, Ctrl+Alt+T), so you can give it any key in Edit › Keyboard shortcuts.
- Rulers and guides hide while the view is turned.

## 0.45.2

Three dry-ink brushes in Basic media, in the scratchy style of a scanned ink brush.

- **Dry ink pen**, **Dry ink brush** and **Scratchy liner**: strokes break up into fine streaks and ragged edges, thin at the ends when you press lightly. All are our own, drawn in the app.

## 0.48.0

- Paint a library material’s colour, roughness, metallic, height, normal and other enabled channels together. Material strokes share one compact coverage mask and retain the editable material recipe, with one undo per stroke.
- Add the Pen tool: editable Bézier points and handles, open/closed paths, brush strokes, fills, selections, point pressure and saved path layers.
- Add Surface Path in 3D Paint: editable curves attached to the mesh, width/hardness/opacity and point-pressure controls, and colour or library material along the path. Strokes cross UV seams and remain fixed when the camera rotates. This release supports Paint along path.
- Fix black flashes while rotating the model during baking by restoring the shared graphics state at each bake pause.
- Keep 8K canvas detail stable while painting. Dirty regions update their mip levels without switching the canvas to a blurrier filter during strokes.
- Add Clear layer for painted channels, material coverage and path strokes, with undo. Preferences can be resized from its corner and remembers its size.

## 0.47.3

- Show toolbar arrows only on tools with multiple alternatives: Spot/Source Healing, Dodge/Burn and Gradient/Fill. Each menu contains its own group; Brush, Eraser, Blend and Clone keep plain icons and normal clicks.
- Healing menu choices switch and remember the actual Spot/Source mode in Paint and 3D Paint. Hold, drag-to-select, keyboard access and saved brush settings continue to work.

## 0.47.2

- Add corner arrows to the painting tools. Click an arrow or hold the left mouse button on a tool to open a compact menu with tool icons, names and shortcuts. Switch by clicking, or hold, drag and release; each tool keeps its own brush settings.
- Give Gradient/Paint bucket the same menu. Quick clicks and existing shortcuts keep working, with keyboard access and menus that fit either side of the toolbar in Paint and 3D Paint.

## 0.47.1

- Reuse studio shadow depth during colour strokes over opaque materials, skip inactive key-light shadows, and limit alpha/displacement shadow refreshes while painting. Final shadows refresh when the stroke ends.
- Maps gains **Edit in 2D**. The source-size Paint document has a marked mesh-map layer and a **Send to 3D Paint as mesh map** context action. Return links persist through saves and texture-set renames; updates refresh generators/materials, support undo/redo, and preserve source dimensions and 16-bit height precision.
- Heal samples visible layers by default, allowing repairs on a blank layer above a material. Spot and Alt-click source healing retain coverage outside the repair, respect opacity, and support undo/redo.
- Remove the centre crosshair from Paint and 3D Paint brush cursors while retaining the brush outline.

## 0.47.0

- Twenty new Drawing and painting brushes: graphite pencils, charcoal, pastel, watercolour, gouache, acrylic, oil, palette knife, fan, ink, marker and crayon.
- Eight new artwork fonts, with all sixteen artwork families bundled for offline desktop use.
- Shift-click connects brush endpoints; Shift-drag draws horizontal or vertical lines in Paint and 3D Paint.
- Studio lighting presets, fill and rim lights, balanced PBR reflections and real mesh shadows.
- Improved Skin shader with thickness-driven transmission, surface roughness, scatter depth, broad highlights and oily sheen.
- Transparent shadow floor placed under the mesh, with height, direction, light height, softness, opacity and colour controls.
- Rename texture sets without losing their mesh material connections. Names are saved in projects and used in exports.
- Static FBX export with UVs, normals, material slots and texture-file links. Engine exports can include each set's assigned mesh maps.
- Material preview model from Kenn's supplied mesh, framed for viewing, with optional preview material and normal, curvature, height, thickness and AO maps.
- Preserve 16-bit PNG data-map samples during import, including interlaced PNGs. Preview copies are 2K; original supplied files are unchanged.


## 0.46.13

The Projects tab appears only in 3D Paint's Material Library shelf. It no longer appears on the 2D Paint canvas, including saved layouts and after switching between workspaces.

## 0.46.12

3D Paint now displays its actual texture-set resolution, including 8K and 16K. File New offers a model and mesh-map setup window; Maps has labeled import/drop slots for replacing maps later. The Library shelf gains Mesh maps and Projects tabs. Project assets include live layers, source textures and created/converted assets, with compressed records saved inside the document. Imported mesh maps retain their source dimensions and work with normal shading, masks and live material channels.

PSD placement and canvas drops preserve layer folders, names, visibility, opacity, supported blend modes and pixel masks, with one undo step. File Open remains layered; unsupported Photoshop features are reported. Desktop 8K/16K checks and material-memory, shelf and project round-trip regressions passed.

## 0.46.11

Lower memory use when adding textured materials in large 3D Paint documents. Material layers keep their source textures and settings, sharing temporary full-size images when needed. At 8K and 16K, scalar viewport channels use one channel at full resolution, and large brush buffers wait until an edit needs them. The desktop 16K height path keeps half-float precision with compact value and transparency storage.

Tested six library materials, projected painting, camera navigation and undo at 8K and 16K in the Windows desktop renderer on an RTX 4080. Material settings, masks, effects, duplication and project compatibility also have regression checks. 16K still needs substantial graphics memory: use 8-bit colour and UV projection there. Oversized 16-bit colour and 3D projection allocations now show a message instead of attempting unsupported graphics images.

## 0.46.10

Less graphics-memory pressure from uniform material channels and flat bumps. Opaque material stacks skip covered rows, and supported model brush strokes composite only the affected texture area. Height brush buffers are created when height is edited. Files, masks, undo and duplicates preserve the material data.

## 0.45.3

More believable muzzle flashes, with new burst styles and smoke.

- Choose Directional flash, Outward burst or Front-facing flash.
- Start from five presets and adjust the flame, moving sparks, glow and flash duration.
- Add an optional smoke trail that lingers after the flash.
- Larger live preview beside the controls, with Make frames kept visible.

## 0.45.2

A new muzzle flash generator for game-ready sprite effects.

- **Animation › VFX › Muzzle flash:** generates a short one-shot flash with a hot core, directional flame, side flare, sparks and glow. Controls include size, strength, width, reach, rotation, softness, glow, spark amount, spikes, turbulence and brightness, with the existing colour presets or your own colours.
- **Rotation:** point the flash in any direction to match side-view, angled or top-down weapon sprites.

## 0.45.1

The layer controls now work together, as in Kenn's mock-up.

- **Layers panel:** the blend mode and the channel drop-down sit side by side, the **opacity slider runs the full width** with a filled track you can see, then the layer buttons, then Clip and Lock, then the mask buttons. Before, the slider was squeezed to a dot.

## 0.45.0

Tidier panels, a new effect picker, 8 more VFX generators and 93 more brushes.

- **Layers panel:** blend mode, opacity, Clip, Lock and the mask buttons now sit at the top, above the layer list, and take less room (blend and opacity side by side).
- **Paint tab:** the Properties, Shader and Materials panels are gone (they live in 3D Paint). The brush library and the brush settings are now **one Brushes panel**.
- **Preferences** fits its window: nothing is cut off at the right any more, and there is no sideways scrollbar.
- **Animation › + Effect ▾** is a proper picker: sections down the left (Animated, Adjust, Blurs, Distort, Artistic, Photo and print, Patterns, Tiling), the effects on the right, and a search box.
- **8 new VFX generators:** Ripples, Slash, Impact burst, Dust puff, Energy beam, Bubbles, Portal and Sparkles. The looping ones loop exactly.
- **93 new brushes:** 12 Basic media brushes (pencils, charcoal, pastel, dry brush, stipple, hatching, fur, oil, wash, marker, fine liner) and 81 free particle and mark tips (dirt, smoke, lightning, glints, swooshes, cracks, fire) from Kenney's CC0 packs, credited in the wiki.

## 0.44.1

Every filter is now an effect on the Animation timeline.

- **+ Effect…** lists the whole Filter gallery in groups (Adjust, Blur and sharpen, Distort, Artistic, Photo and print, Patterns, Tiling), with the animation favourites on top. Anything you can do as a filter you can now keyframe over the frames.
- Each effect shows all of its settings: the sliders (with a ◆ to keyframe them) and its other controls (modes, ticks, colour pickers).

## 0.44.0

More VFX generators, many more controls, and keyframes that follow their frames.

- **Six new generators** in the VFX… menu: **Explosion**, **Lightning**, **Magic orb**, **Shockwave**, **Rain** and **Snow**, and a **Blood splat** (a burst with spikes, flying droplets and drips that run down; also green ooze, black oil and more through the colour list). Fire, Smoke and Sparks stay.
- **Far more sliders** on every generator, each kind with the ones that make sense for it: Size, Turbulence, Strength, Speed (how many times it cycles per loop), Width, Height / reach, Lean / wind, Amount, Softness, Glow, Flicker, Density contrast, Brightness and Spikes. **Your colours** lets you pick a dark and a bright colour. **Reset sliders** puts them back.
- Looping generators loop exactly; Explosion, Shockwave and Blood splat play once from start to finish.
- **Keyframes follow their frames**: add a frame, delete one, duplicate or move frames and the keyframes on an effect stay on the frames they belong to. A key on a deleted frame is removed, and undo brings it back.

## 0.43.1

Keyframing is quicker.

- Move a slider that has keyframes on any frame and a keyframe is added there at once. The ◆ and the key strip update straight away, with no stepping forward and back.
- Erode / Dissolve now eats the picture away more evenly as Amount goes from 0 to 100%.

## 0.43.0

VFX helpers on the Animation tab.

- **VFX… menu** on the timeline with **Fire**, **Smoke** and **Sparks** generators. Pick how many frames (it loops exactly), the colours (orange fire, blue flame, toxic green, magic purple), the size of the detail, turbulence and strength, and watch the live preview. Tick **Shape it with the painted frame** and the fire or smoke rises from what you painted.
- **Spin this frame**: makes a full turn of the current picture over as many frames as you like.
- **Make loop seamless**: fades the last frames into the first ones so the loop has no jump.
- **Cut this frame into a grid**: slice a sprite sheet you drew or generated (8×8 and so on) into frames.

## 0.42.0

Effects on the animation timeline.

- **Effects under the frames**: add Radial blur, Warp, Distort, Noise, Colour ramp, Blur and more with **+ Effect…**. They sit over every frame and show live.
- **Keyframes**: press the ◆ next to any slider to set a key on the current frame. Between keys the value moves by itself (Linear, Ease in, Ease out, Ease in-out or Hold), so things can blur, warp or fade as the animation plays.
- Diamonds on each effect's strip show where its keys are; click the strip to jump to that frame.
- Effects are saved in the file, are undoable, and **export as rendered** (sprite sheets, GIFs, sequences).
- **Erode / Dissolve** effect: eats the picture away with noise and an optional glowing burn edge. Animate Amount from 0 to 100% to make things erode over time. Also in the Filter gallery and as a filter layer.
- **Glow** effect: a soft bloom around the bright parts.
- **Film grain** effect for the animation: fine grain that changes on every frame so it moves when played (switch off "Change every frame" for still grain). Also available as a filter.
- **Quick dupli can step an effect**: pick an effect and a slider, and it goes from one value to another across the copies. Keyframes after the copies move along with their frames.
- **Filter look** (3D view post processing, in the Shader panel): live Greyscale, Sepia, Invert, Black and white, Duotone, Posterize, Night vision, Thermal, CRT scanlines and Blueprint.

## 0.41.1

ACES and other tone mapping, and better ambient occlusion and film grain.

- **Tone mapping list** in the 3D settings: Filmic, **ACES**, **AgX**, **PBR Neutral**, Soft and None (linear). It applies to the 3D view, screenshots, renders and turntables.
- **Better ambient occlusion** (Post processing): smooth contact shadows that follow the surface, without the speckle, edge halos or dirty grey. New **Smoothness** slider.
- **Better film grain** (Post processing): finer, strongest in the mid-tones, with **Grain size** (the same look at any render size) and **Colour noise** sliders. Turntable frames get different grain each frame.

## 0.41.0

Animation: Quick dupli, frame tools, a seconds ruler, and export at any frame rate with in-between frames.

- **Quick dupli…** makes copies of the current frame in one go: pick 4, 8, 12, 16, 24, 32 or 64, or type a number, and put them right after the frame or at the end. One undo removes them all.
- **Tools…** in the timeline: Reverse, Ping-pong, Repeat and Set the hold, for the frames you Shift+click, or all frames.
- **Seconds ruler** above the frames: click or drag it to scrub through the animation. The frame rate goes up to 240, with a 60 button.
- **Export at any frame rate** (2×, 4×, 24 to 240 fps) with **In-between frames**: Blend (soft cross-fade) or Motion (follows the movement). It works for the sprite sheet, the PNG sequence and the GIF.

## 0.40.1

Windows open in the middle of the screen, and colours can be picked from anywhere on your screen.

- **Every pop-up window** opens in the centre of the screen, every time. You can still drag one by its title bar while it is open.
- **Eyedropper for colour pickers:** a dropper button beside the hex box in the Colour panel and in the pop-up picker. Click it, then click any pixel on your screen, even outside Gouache Studio. Esc cancels.

## 0.40.0

Panels out of the way, a lit flat view, post effects, a Panner shader and a channel drop-down.

- **Tab** hides every panel so the canvas or the 3D view fills the window (in every tab). Tab again brings them back.
- **Lit UV view** (3D Paint): the flat view shows the model laid out flat and lit like the 3D view, as in Substance Painter. The **Lit** button sits next to UV in the viewport strip.
- **Post processing** in the Shader panel: Bloom, Ambient occlusion, Depth of field, Sharpen, Colour grade, Vignette, Chromatic aberration and Film grain, each with a switch, its own sliders and a Reset. They also go into screenshots, renders and turntables.
- **Panner (PBR)** shader: slides the textures over the model in the 3D view (water, belts, glowing energy). Pick the speed, which maps slide, and whether the whole material slides or just one layer. Viewer only, nothing in your painting or exports changes.
- **Channel drop-down** on the layer stack in 3D Paint: pick the channel you see and paint; the blend mode and opacity shown are for that channel.

## 0.39.2

The colour picker opens out into a full picker.

- **Colour buttons** (tint, shader colours, shapes) now open a full picker from the swatch: a colour square, a hue bar, Hue / Saturation / Lightness sliders, a hex box, and the starting colour beside the new one so you can go back. The system picker is still one click away.

## 0.39.1

Slope blur can follow a picture.

- **Slope blur** has a new "A picture" choice. Drop a picture on the box, click it to browse, or use **Choose from Textures…** to pick from the library. The blur then flows along that picture's slope. Flip the slope reverses it, and Picture repeat tiles it.

## 0.39.0

Launch screen, Classic/Modern look, Beginner/Full level, and a Substance-style shelf.

- **Launch screen:** the first time you start, pick your **Look**, your **Level** and where to **Start in**. File › Launch screen… shows it again, and Preferences › Look has the same choices.
- **Classic / Modern:** Classic has square corners and a compact feel; Modern is rounded and roomier.
- **Beginner / Full:** Beginner shows only the main tools (move, brush, eraser, fill, select, picker, hand) and hides the less-used panels, with a short Getting started card. Full shows everything. People who already use the app stay on Full.
- **The bottom shelf** now sits under the 3D view only, so the panels on the right run all the way down, like Substance Painter.
- **Ctrl + drop a material on the model** now leaves the material selected, so its settings show right away.

## 0.38.1

A small fix for material drops.

- **Ctrl + drop a material on the model:** the material itself is now selected afterwards, so its settings show right away. It used to select the ID colour mask.

## 0.38.0

Turn the canvas into a texture, plus layer menu tidy-up.

- **Turn canvas into a texture** (File menu, the Textures panel's From canvas button, and right-click a layer › Turn layer into a texture): pick Grunge, Decal, Material, Brush tip or Stencil. Transparency is kept, and only the selected area is used when there is a selection.
- **Decal and Material** open the Convert tab with your picture. Make the maps, then press Turn into material. A decal keeps its cut-out and sits on the model like a sticker.
- **Flatten image** is now in the layer right-click menu in Paint.
- **Smart material** entries are gone from the layer menu in the Paint tab (they stay in 3D Paint).

## 0.37.2

Neater Preferences, reset buttons and a better colour picker.

- **Preferences** now has tabs (Look, Painting, Speed, Files) so the window is short. Each tab except Look has a **Reset this tab** button.
- **Reset buttons:** Reset lighting (environment, sun and exposure), Reset this shader, Reset brush, and Reset in the material Adjust section.
- **Brushes in the shelf:** the tips fill the left side, with a small stroke preview and the stencil switch on the right.
- **Colour picker:** colour buttons (tint, shader colours, shapes) open a small picker with Hue, Saturation and Lightness sliders and a hex box. The system picker is still one click away.
- **Ctrl + drag a material over the model** shows the ID map so you can see which colour it lands on. The whole drop is one undo step.

## 0.37.1

Fixes and a tidier 3D Paint.

- **Brush tips on other tools:** picking a brush texture while the eraser, blend, dodge, burn, heal or clone tool is on now applies it to that tool. It used to jump back to the paintbrush and ignore it.
- **Material editor:** new Tint & adjust section at the top (tint colour with Multiply, Colorize, Overlay or Gradient, plus contrast, brightness, saturation and hue shift). The channels are folding cards with an on/off switch.
- **Tiling lock:** with the chain on, a number you type goes into every axis.
- **F** brings the model back to the middle in 3D Paint.
- **Layers** start right under their buttons. **Bake Maps** and **Shader** are tabs beside the texture sets. **3D · Split · 2D · UV** moved to the lower right.
- **Stencils** are now a "Use a stencil" switch in Brushes: drop a picture on it or click to choose one. The Brushes panel no longer repeats size, opacity, flow and hardness from the top bar.
- **Material shelf:** round previews, a search box, taller by default. You can still drag its tabs around to make your own layout.
- **Drop a material on the model** to add it as a layer. Hold Ctrl while dropping to use only the ID colour under the pointer.
- No rulers in 3D Paint. A material's frame no longer shows on the flat texture unless you tick it. Messages no longer cover the 3D bar.
- Alt+click on a tick box that was clicked directly now works (for example the material channels).
- Your saved 3D Paint layout is adjusted once: Bake Maps and Shader move next to the texture sets, and Stencils goes.

## 0.37.0

3D Paint has a new, calmer layout, closer to the mock-up.

- **Less to look at:** the material editor has its own column (Properties, Brush, Color and Shader as tabs). Texture sets and Layers sit together on the right (Layers, Maps, Channels, History and Bake Maps as tabs). Assets stay on the bottom shelf.
- **3D on the left, flat texture on the right,** side by side by default. Drag the divider to change the split.
- **Slim top bar:** only size, opacity, flow, hardness and what the brush paints. Everything else about the brush (spacing, smoothing, lazy mouse, jitter, symmetry for the flat canvas) is in the Brush tab. The 3D view's own bar shows shading, mirror, view and perspective; wireframe, spin, screenshot, render, turntable, settings and pop out are behind the ⋯ button.
- **Layer buttons at the top** of the layer list in 3D Paint.
- **Fewer tools and no key hints** in 3D Paint: crop, text, shape, array and cage tools are hidden there, and the shortcut card on the canvas is off.
- Click the colour swatch on the toolbar to bring the Colour tab forward.
- Your saved 3D Paint layout is reset once to this one. Everything else works as before.

## 0.36.3

Environments in the shelf, and an eyeball for each material in the Bake tab.

- **Environments category:** the 3D Paint shelf now has an **Environments** category with a thumbnail for each HDRI. Click one to light the model with it. **Load your own…** reads a .hdr or .exr, and **Simple sky** turns the HDRI off. Turn, brightness and the background are still in the Shader panel.
- **Bake tab eyeball:** when a model has more than one material, a **Materials to bake** list shows an eyeball for each. Close an eye and that material is left out of the bake, so a big model can be baked in groups. The eyeball does not hide the material in the 3D view of the Bake tab yet.

## 0.36.2

Two small fixes you asked for.

- **Alt colour picking can be turned off:** Preferences has a new tick, "Alt picks a colour". Untick it and Alt+click on the canvas, or holding Alt over the model, no longer picks a colour. Alt still turns the 3D view.
- **Chain link and the 3D scale boxes:** with the chain on, dragging one scale box on the 3D handles now scales X, Y and Z together. Turn the chain off to scale one direction at a time.

## 0.36.1

Double-click "Object" now picks separate pieces.

- **Object selection:** in 3D Paint, double-clicking with the Object selection now picks just the pieces that are connected together. Parts of a model that do not touch each other are separate objects, even when the file calls them all one object.

## 0.36.0

The 3D Paint bottom shelf, like Substance Painter's.

- **Bottom shelf:** in 3D Paint the asset panels now sit along the bottom in one wide shelf, with a **category list** down the left: **Materials**, **Textures** (grunges), **Decals**, **Stencils** and **Brushes**. Click a category to see its tiles. Drag the bar above the shelf to make it taller, or use the fold arrow to hide it.
- **Thumbnail size:** the S / M / L buttons in the Materials category make the tiles smaller or bigger.
- **Materials view:** chips at the top of Materials show All, Yours, Library, Smart materials or Smart masks, so you only see what you are looking for.
- **More room on the sides:** the right-hand columns give the layer list more height now that the assets have moved down. If you saved your own 3D Paint layout, it is reset once to the new one.
- Not in this round: an Environments category (HDRIs) and the eyeball in the Bake tab. Both come next.

## 0.35.0

The 3D Paint viewport gets a layout strip, and texture sets get an eyeball.

- **Viewport strip:** a small pill at the bottom of the 3D Paint area switches between **3D**, **Split** and **2D**, and turns the **UV** layout on and off. In Split the two views start the same size, and you can drag the divider. The flat texture keeps its own zoom.
- **UV layout on by default** over the flat texture in 3D Paint, so you can see where things land.
- **Eyeball on each texture set:** hide a set and the parts of the model that use it disappear from the 3D view. It is saved with the project. The Bake mesh maps window leaves hidden sets unticked, so you can bake in groups.
- **File menu in 3D Paint** now has **Import a model** and **Bake mesh maps** in it.
- **Update a saved smart material or smart mask:** right-click a folder that came from your saved smart material (or a layer whose mask came from your saved smart mask) and choose **Update smart material “name” in Materials** (or the mask one). It asks first, then puts your changes back into the library. The built-in ones can't be overwritten: use Save as to keep your own version.

## 0.34.0

Swap a layer's material by double-clicking, a Tiling slider, tidier mask rows, 50 calm base materials and lots of new smart materials and masks.

- **Double-click to swap the material:** with a material layer selected (not its mask), double-click a tile in Materials and it replaces that layer's material. The layer keeps its mask, blend and place in the stack. One undo brings the old one back.
- **Tiling slider:** the Tiling numbers now have a slider (from 0.1 to 30 repeats). With the chain lock on it moves every axis together. The lock button sits under the label so the number boxes have room.
- **Mask rows only when the mask is selected:** the rows under a layer that belong to its mask now show only while that mask is the one selected. Click the mask thumbnail to see them.
- **50 calm base materials (200 in the Library now):** plain, even leathers, fabrics and metals, dusty dirts and fine sands, made to sit under smart masks. Dirt, dust and sand are in Ground & nature.
- **19 new smart materials:** Worn Steel, Rusty Painted Metal, Chipped Yellow Paint, Aged Bronze, Copper Patina, Battle Leather, Old Black Leather, Dirty Canvas, Worn Khaki Cloth, Weathered Wood, Old Planks, Cracked Stone, Snowy Rock, Muddy Ground, Stained Concrete, Scuffed Plastic, Cracked Porcelain, Worn Carbon and Molten Rock. They are built from the library materials and the grunge maps, and stay live.
- **12 new smart masks:** Scratched edges, Scuffed edges, Rust streaks, Rust pits, Heavy grime, Paint chips, Cracks, Water stains, Settled dust, Frost, Fingerprints and Dripping grime.

## 0.33.1

The library is now 150 materials and 75 photo grunge maps.

- **75 new materials** (all free to use, from ambientCG): more metals (nickel, cobalt, platinum, copper, aluminium, rusty and dented iron, sci-fi panels, diamond plate, corrugated steel), leathers, cloths and tartans, plastics, woods, ground and nature, and two new Library buttons: **Stone & tile** and **Paint & ceramic**.
- **35 new grunge maps:** scratches, smears and stains, drips, cracks, rust pits, worn paint and frost veins. Find them in the Textures panel.
- Credits for every new one are on the Textures and decals wiki page.

## 0.33.0

Turn to a side view with Shift, no more jumping layer list, and a scale lock.

- **Shift snaps the turn:** while turning the model, hold Shift and it snaps to the nearest side view (front, back, left, right, top or bottom). Let go of Shift and it carries on turning freely.
- **Fixed: the layer list jumping.** Clicking a mask row or effect row (which brings the Properties panel forward) sent the layer list back to the top. Panels now keep their scroll place.
- **Tiling like Painter, with a lock:** a material's or pattern's scale is now called Tiling, and a bigger number repeats it more (before, a smaller number did). Older files look exactly the same. Decals keep a Size number. The chain button next to it (on by default) keeps the proportions: change one number and the others follow. Unlock it to set each one alone.

## 0.32.1

Decals show where they will land, sit on the right side, and the 3D view snaps to sides.

- **Placement halo for decals:** when you drag a decal (or click one and move over the model), a glowing ring with a grid follows the cursor on the surface, tilted with it, so you see exactly where and how big the decal will be.
- **Fixed: decals landing behind the model.** On models whose surface directions point inwards, a decal could appear on the far side. A decal now only covers the surface right under it, whichever way the model's directions point, and it no longer reaches through to the back.
- **Snap the view:** a new View… menu in the 3D view snaps to Front, Back, Left, Right, Top or Bottom. Numpad 1, 3 and 7 do Front, Right and Top over the model; hold Ctrl for the opposite side.
- **Perspective or Orthographic:** a button in the 3D view switches between them (Numpad 5 too). Orthographic has no depth shrinking, good for lining things up. Painting, picking and decals work in both. Ray traced mode still uses a perspective camera.
- **Alt+click clears the mask:** with a mask tool on (ID colour, Box, Lasso, Polygon or Paint), an Alt+click on the model, without dragging, clears the mask: the picked ID colours, the selection, or the mask itself. Alt+drag still turns the model.

## 0.32.0

Decals like Substance Painter, an ID map view for ID colour masks, and brush tips the right way up.

- **Drag a decal onto the model:** drag a decal from the Decals panel over the model. It sits on the surface under the cursor, facing out, and follows you so you see exactly where it will land. Let go to place it. Let go off the model, or press Esc, and it goes away again. Clicking a decal and then the model still works.
- **Add a decal as a layer:** pick a decal and use Add as a layer with Sticker, Tri-planar or UV projection. It is a normal decal layer you can move, turn and scale in Properties.
- **ID colour masks show the ID map:** while you pick ID colours, the model shows the ID map itself, and the colours you have picked turn white. Click a swatch to remove a colour and it goes back to its own colour.
- **Fixed: brush tips painted upside down on the model.** A brush with a tip shape came out flipped top to bottom on the 3D model. It now lands the right way up, and rotating the tip or making it follow the stroke direction turns it the right way too.

## 0.31.3

Brush tips land the right way up on the 3D model.

- **Fixed: brush tips painted upside down on the model.** A brush with a tip shape (an arrow, a leaf, a letter) came out flipped top to bottom when you painted on the 3D model. It now lands the right way up, and rotating the tip or making it follow the stroke direction turns it the right way too.

## 0.31.2

Quicker blend modes, and a middle step for slower computers.

- **Change a blend mode right on the row:** on the rows under a layer's mask (and the effect rows on the layer), click the blend name to pick another one from a list. It is one undo step.
- **"Model while painting" has Three quarters** between Full size and Half size. It is in Preferences and in the 3D view's settings.

## 0.31.1

A middle step for painting on slower computers.

- **"Model while painting" now has Three quarters** between Full size and Half size. Three quarters is sharper than Half and still lighter than Full. It is in Preferences and in the 3D view's settings.

## 0.31.0

Paint starts to look like Photoshop.

- **Layer is a menu of its own again**, in the same order as Photoshop: New, Duplicate, Delete, Layer style, Layer mask (Reveal all, Hide all, Apply, Delete), Group, Merge and Flatten.
- **Chain link on layers with a mask:** a small chain sits between the layer's picture and its mask. Linked (the default), moving or transforming the layer moves the mask too. Click the chain to unlink, and the mask stays where it is. It is saved in your file.

## 0.30.2

Low power painting for slower computers.

- **New "Model while painting" setting:** Half size draws the 3D model at half the size, without smoothing, while you paint, then sharp again when you lift the brush. It is in Preferences and in the 3D view's settings, next to Painting speed. It is off by default.

## 0.30.1

Faster painting on masks.

- **Painting on a mask is much lighter:** while you paint on a mask, the app used to redraw the whole picture on every brush move. It now redraws only the area you just painted. The result is the same.
- **Fast painting speed also holds back the 3D map updates:** with Painting speed on Fast, the model's other maps (roughness, normal and so on) update when you lift the brush instead of during the stroke. Balanced updates them less often.

## 0.30.0

Fold arrows, a bottom shelf, sharper material previews and a painting speed setting.

- **Fold arrows:** the toolbar, the tool options bar and the panel columns each have a small arrow that folds them into a thin strip. Click it again to bring them back. Folding gives the canvas the room.
- **Bottom shelf:** drag any panel tab to the bottom of the canvas, or use the panel's … menu › Move to the bottom shelf. Drag its top edge to make it taller, or fold it.
- **Sharper material previews:** the library pictures and the hover preview are drawn from the full images at higher detail.
- **Painting speed:** Best, Balanced or Fast, in Preferences and in the 3D view's Settings. Balanced and Fast redraw the picture less often while you paint, which helps slower computers and big documents. The paint itself is the same. It is saved per computer.

## 0.29.2

3D Paint gets a Bake Maps tab, and the skin shader looks better.

- **Bake Maps tab:** baking mesh maps now has its own tab in 3D Paint, next to Maps, instead of sitting in the long 3D Paint panel.
- **Skin shader:** light now bleeds past the shadow edge red first, like real skin, and there is a new Oily sheen slider.

## 0.29.1

Fixes for lag, blurry material previews and moving panel tabs.

- **Less lag with grunge masks and filters:** the effects on a layer are now remembered while you paint, so a stroke no longer redoes them every time.
- **Sharper material previews:** the little spheres and the hover preview are drawn in higher detail and smoothed, so you can tell what the material is.
- **Panel tabs:** drag a tab to any spot among the others in its group; a bar shows where it will land.

## 0.29.0

Filters in categories, drag and drop for textures and materials, and a closer look at materials.

- **Filter menu in categories:** Blur, Sharpen, Distort, Paint and sketch, Photo looks, Print, Edges and relief, Noise and render, Tiling. Point at a category and its filters open beside it.
- **Textures:** drag a texture onto a layer to put it in that layer's mask, or to the edge of a layer to make a new layer there. Click adds a new layer. Right-click still offers all the other uses.
- **Materials:** a click now only highlights a material. Drag it onto the layer stack, or press the fill layer button to add the highlighted one. The same goes for smart materials, and the mask button applies a highlighted smart mask.
- **A closer look at materials:** point at a material and a larger preview opens beside it with its channels, size and source.
- **Thumbnail size:** S, M and L buttons at the top of the Materials tab.

## 0.28.2

Quick fixes and a cleaner 3D Paint panel.

- **Document tabs move freely:** one drag now carries a tab left or right past as many others as you like.
- **Colours start black and white**, like Photoshop, instead of yellow.
- **Colour picker drags stop when you let go**, even if the release was missed (a stuck drag could keep changing the colour).
- **Layer buttons can sit at the top or bottom** of the layer list: use the small arrow beside "Layers".
- **Less lag painting on a mask** that has rows under your paint row: they are worked out once per stroke instead of every frame.
- **Recolour for materials:** a new section in the Material panel changes a material's base colour and keeps its detail, like Marmoset's Recolor. Modes: One colour, Main colour (finds the dominant colour), Several colours, and Custom (pick from and to colours), plus Contrast, Brightness and Saturation sliders. Roughness, metal and the normal map are untouched.
- **File menu follows the section:** 3D Paint, Bake, Convert, Brush, Animation and Paint each show only the File items that fit (for example no PSD export or sprite sheets in 3D Paint).
- **Submenus:** the layer right-click menu nests Layer style and Mask from mesh map, and the Image menu holds Layer and Maps as fly-outs.
- **Cleaner menu bar:** the Maps and Layer menus are gone from the top; their items are at the end of the Image menu.
- **3D Paint panel:** Export textures and Selection to mask buttons removed (Export textures stays in the File menu).

## 0.28.1

More materials and grunge, and materials that cover what's under them.

- **75 materials in the Library**, mostly for characters and weapons, in categories (Metal, Leather, Fabric, Plastic & rubber, Wood, Ground & nature): gunmetal, blued gun metal, titanium, brushed aluminium, polished and scratched steel, chrome, polished gold, copper, bronze, chainmail, a carbon-look weave, knurled grip, snakeskin, tufted and padded leather, tartan, plaid, velvet, knit, felt, gun polymer, grip rubber, walnut, and a few for nature like grass and moss. All from ambientCG (CC0).
- **40 photo grunge maps** in the Textures panel: new hand print, fingerprints, smudges, oily marks, chips, grime, speckle, micro scratches, wipes, swipes and more leak streaks.
- **Materials cover the bumps below:** a smooth material on top now hides the height and normal detail of the layers under it. Untick **Hide the bumps below** in the Material panel to let the bumps add up instead.

## 0.28.0

Textures, decals, a material library, embroidery patches, much smaller files, and a lot of your requests.

- **Materials Library:** 23 ready-made materials from ambientCG (free, CC0): red, brown, black and quilted leather, worn steel, dark iron, brass, blued steel, brushed metal, rusty painted metal, rust, dirt, dry mud, gravel, linen, wool, check fabric, canvas, dark and pale wood, concrete, rubber and plastic. Click one (or drag it onto the layers) to use it. Any .gmat file placed in the app's materials folder becomes a built-in too.
- **Textures panel:** 13 photo grunge maps (streaks, water rings, specks, stains, drips, splotches, spatter, scratches, dirt, dust, fingerprints, smears, leak streaks), 12 generated seamless textures, and your own pictures. Share yours as a .gtex pack. Click one to use it: in a mask, in a material channel, as a new layer, as a stencil, or as a brush tip.
- **Decals panel (3D Paint):** bolts, rivets, screws, vents, a warning label, hazard stripes, a serial plate, a crack, a bullet hole and scratches. Click one, then click the model: it lands facing the surface with colour, height, roughness and metal, as its own layer you can move, turn and scale. Import your own logos and labels too.
- **Filter › Embroidery patch:** turns a picture into a stitched patch, with thread colours taken from the picture, satin edges, fill stitches, a merrow border, thread shine and height.
- **Smaller files:** every document, project, autosave and material is packed much tighter without losing anything. With **Smaller files** (Preferences, on by default), colour and grey maps are also kept as high-quality WebP. Normal maps, height and masks always stay exact. .gmat files are compressed too.
- **Engine quality** (Preferences): Low, Medium, High or Ultra, for slower or faster computers.
- **Height depth works on your models:** hard edges and seams no longer tear open, and models with several texture sets keep their textures when you raise Detail.
- **Help menu:** the user guide (F1), what's new, keyboard shortcuts, reporting a problem, and About.
- **The workspace follows the tab:** each top tab remembers its own workspace.
- **Animation shortcuts:** Ctrl+F new frame, Ctrl+D duplicate, Delete removes the frame, `,` and `.` step between frames, Space plays and stops, Ctrl+Shift+Left/Right moves the frame.
- **Alt+click a tick box** in a list (maps to bake, Material channels and more) to keep only that one; Alt+click it again for everything else.
- **C in 3D Paint** steps through the baked mesh maps on the model; Esc goes back to the material.
- **ID colour mask** from the right-click menu, and baked ID maps reach 3D Paint.
- **Material layers without a mask:** painting on one now does nothing (add a mask to paint where it shows).
- **Fixed:** selections and lassos made in the mask view no longer stay after you leave it.

## 0.27.0

Export straight into your engine, models that update themselves, new filters, and a lot of your requests.

- **Your own export presets:** pack any maps into the red, green, blue and alpha of one image (for example metallic, roughness and AO), choose the normal style and the file names. Sizes now go up to 8K.
- **The model comes too:** export a **.glb** with every texture inside and connected (one material per texture set), or an **.obj + .mtl**.
- **Send to Blender, Unity, Godot or Unreal** (desktop): the files go straight into your project's folder. For Blender there's a small add-on (Export window › Save the Blender add-on…): a running Blender receives the model at once, and each send replaces the last one.
- **Models that update:** when a model file you imported is saved again in another program, the app asks to update it and to bake again with the last settings (or does both without asking, if you like). A changed high-poly always asks first. Desktop only.
- **New filters:** Warp, Slope blur (Blur, Min, Max, like Substance) and Distort (waves, ripple, twirl, pinch). They're also in the Filter Gallery, filter layers and masks, and generators have a new **Distort** setting for irregular wear.
- **Stretch every panel:** a wider dock, the 3D Paint column, the toolbar (one or two columns) and a taller Animation timeline.
- **Stickers from Paint:** a layer sent to 3D Paint lands on the model as a see-through sticker, projected from your view, and you can move, turn and scale it on the model.
- **Materials from downloads:** Materials › From textures… turns a download from ambientCG, Poly Haven, ShareTextures and similar sites (folder, images or .zip) into a material.
- **Convert tab › Turn into material:** the converted maps become a material for 3D Paint.
- **Drag onto the layers:** drag materials and smart materials between layers, or a smart mask onto a layer.
- **Autosave** keeps every open document tab, not only the one on screen.
- **New document › Start in:** Paint, 3D Paint, Animation or Brush.
- **Materials** start without a mask; painting on one adds a black mask to paint white into. Sent bakes stay out of the layer stack (the baked normal shades the model by itself).
- **Environment** settings are in the Shader panel, and **Shift + right-drag** turns the lighting, like Substance Painter.
- **Filters on masks:** every filter can go on a mask, and the right-click menu has Filter this layer and Filter its mask.
- **Fixed:** layer styles now work on materials and masked layers; the Material panel's sliders drag smoothly back and forth; the Mesh map list in materials no longer closes by itself.

## 0.26.2

Document tabs, and documents in windows of their own

## 0.26.1

Polish from testers: no accidental reloads, rulers and guides, layer locks, New document presets, colour wheel/sliders/swatches, shortcut helper, sharp theme, faster big canvases, autosave countdown

## 0.26

HDRI lighting, shaders per texture set, ray-traced view and renders, screenshots, turntables, high-poly in the Bake tab

## 0.25

Welcome screen, autosave, recent files, per-tool brushes, shape corner bevels, shortcut categories

## 0.24

Smart materials and smart masks, anchor points, baking inside 3D Paint, healing brushes, clone stamp

## 0.23.1

Planar and spherical projections, projection gizmo and UV frame

## 0.23

Masks and effects: rows under a layer (paint, mesh maps, ID colours, direction, gradients, noise, generators, filters), content effects, Properties panel, live mask, mesh maps from a material

## 0.22

Material layers and the Materials tab, triplanar, mask mode, bake to 3D Paint per material, ID from vertex colours/polypaint, floating dialogs, History, lazy mouse; Material panel, mesh maps in materials and masks, mask tools and ID colour masks, Substance-style Levels (0.22.2)

## 0.21

3D Paint tab (texture sets, Substance-style layers, mirror, stencils, selections)

## 0.20

Fill layers, own canvas for Bake and Convert, bake export, right-click layer menu, resizable dock

## 0.19

Shapes with bevels, Array tool, layer styles

## 0.18

Faster baking, memory and disk settings, bake tabs, reworked curvature, bakes as layers

## 0.17

15 new filters (glass, print, photo and artistic looks), Y2K gradient maps

## 0.16

New layout: options bar, tabbed dock, floating panels, workspaces, Filter Gallery

## 0.15

Specular/Gloss workflow

## 0.14.1

Brush tab

## 0.14

Colour jitter, keyboard shortcuts, themes, brush tips, pictures into masks, Tile filter

## 0.13

Convert tab (CrazyBump-style map converter)

## 0.12

Bake tab, painting on the model, skew and offset painting

## 0.11

Cage painting and symmetry

## 0.10

Baker

## 0.9

3D view

## 0.8

Filter layers

## 0.7

Converters and filters

## 0.6

Maps in documents, engine texture export, .gouache files

## 0.2–0.5

Selections, transforms, crop, fills, gradients, dodge/burn, flipbooks

## 0.1

Desktop app, self-updates
## 0.51.22

- Add multi-tile UDIM painting, baking, project persistence, UV-channel selection and UDIM-named texture exports.
- Add a sprite-focused Animate new-document setup, 16-colour indie palettes, swatch-first color controls and pixel brushes.
- Add square, scratch, grunge-wear, abstract-shard and running-stitch brush presets, five denim smart materials and ten cloth-fold variants.
- Consolidate recent local improvements to seam-aware painting and blur, angled surface coverage, weld responsiveness, symmetry cursors, numeric slider values and pipeline-aware 3D project setup.

## 0.51.23

- Add five original procedural smart masks: chunky paint wear, poster pigment breakup, stylized edge chips, denim abrasion and cloth crease breakup.

