## Gouache Studio 0.98.28

- 3D Paint opens much faster and no longer freezes while its shaders load.
- Starting in any other section is lighter too: brushes and masks are prepared only when needed, or quietly in the background.
- Changing a model's shader keeps the picture on screen until the new look is ready, instead of stopping the app.
- The "Getting 3D Paint ready" screen no longer stays for two minutes on slow graphics cards.

## Gouache Studio 0.98.27

- Animation: copy, cut and paste whole frames. Shift+click a range, then Ctrl+C and Ctrl+V; right-click a frame for more.
- Animation: **+ Layer…** adds a background behind (or a foreground in front of) all frames. It can stay still, or loop its own drawings, like swaying grass.
- Animation: **Ctrl+Shift+D** adds a blank frame after the current one.
- Animation: right-click a layer › **Show on all frames**. The onion skin now shows on top of a background.
- Starting in 3D Paint goes straight there; the 2D page no longer shows and freezes first.

## Gouache Studio 0.98.26

- Fixed: roughness, specular, translucency and other grey maps showed red on the model on big textures.
- Export presets can pack Specular level, Scattering, Translucency, Fuzz and your own channels.
- Fixed: zooming in the orthographic view (F6) cut the model away.
- Masks paint in black and white; picked colours turn grey while a mask is edited.
- The 2D side of 3D Paint uses the 3D controls: right drag pans, Alt + right drag zooms, Z + click picks the colour.
- Unity HDRP projects get working HDRP materials instead of pink; Godot puts the Gouache materials on the model.
- Built-in smart masks retuned so edge wear, dirt and scratches show again.

## Gouache Studio 0.98.25

- The Baker now has a Wave scan preview: a downward-moving deformation with a narrow accent-coloured rim highlight while the model rotates through a full orbit. The preview is visual only and does not change the baked maps.

## Gouache Studio 0.98.24

- Animation: **Sweep…** moves an effect's slider from one value to another across the frames, there and back or repeated, at the speed you pick.
- Animation: **Move a layer across frames** moves, turns, sizes and fades a layer over the frames for you.
- Animation: a new **Make loop seamless** window with a preview and a jump meter.
- Animation: **Lit sprites** makes a normal map for every frame so sprites react to lights in game engines.
- The app warns when it is not using your graphics card (everything would be very slow).
- Big brushes paint faster on 3D models.

## Gouache Studio 0.98.23

- Fixed: during a hiccup or with stroke smoothing, paint could land on other parts of the model (across UV borders).
- Fewer hitches on fast pen strokes on big 3D Paint textures.
- The painting report breaks the brush time down further.

## Gouache Studio 0.98.22

- Much faster painting on big textures (8K): brush dabs are no longer redrawn in tiles over the whole picture.
- No more slow dabs near UV seams, and no more periodic stalls from the graphics memory check.

## Gouache Studio 0.98.21

- Fixed: on big textures (4096 and up), moving a Skin slider such as Scatter depth made Standard and the other lit shaders look flat and unlit.

## Gouache Studio 0.98.20

- 3D Paint: the surface brush is the default. One brush size everywhere on the model, measured.
- The brush outline is drawn on the model and matches the paint exactly.
- Strokes go over seams, round edges and onto caps without gaps or blobs; no paint in empty texture.
- Backface culling's angle and edge falloff set how far paint wraps round an edge.

## Gouache Studio 0.98.19

- 3D Paint warms up with a hidden test stroke while it loads, so the first strokes no longer freeze.
- Ctrl + right-drag and Ctrl + left-drag each have their own on/off switch in Preferences.
- New Ray tracing panel: samples, bounces, a denoiser that keeps edges, firefly clamp, and a smaller trace while the view moves.

## Gouache Studio 0.98.18

- Ray-traced view: every shader now shows there. Skin has real light under the surface (ears glow against a backlight); Wax too.
- Glass bends and reflects light; car paint has clear coat and flakes; the eye has a glossy cornea and a deep iris; iridescent shifts colour.
- Velvet, cloth and fur get their soft sheen; brushed metal stretches its highlights; toon and the drawn styles keep their look with real shadows.

## Gouache Studio 0.98.17

- 3D Paint shows a progress screen while it loads and waits until it is ready.
- Ctrl + drag smooths the paint again (Smooth or Blend, set in Preferences); flow and opacity moved to Ctrl + Shift + drag.
- Big textures: while painting, only the painted channels refresh on the model; the rest catch up when you let go.
- Switching shaders no longer leaks graphics memory; Skin uses a third less memory at 8K.
- Backface culling has an Edge falloff, so paint fades out near the angle instead of a hard edge.

## Gouache Studio 0.98.16

- Big 3D Paint projects use much less memory: fixes for crashes during autosave and graphics card resets at 8K.
- Autosave saves only what changed and waits when memory is nearly full.
- Texture sets and documents you are not painting free their work pictures; grey maps in the 3D view use a quarter of the memory.

## Gouache Studio 0.98.15

- Tangent | Wrap is the camera projection again; the surface wrap is an optional beta switch under Projection.
- Curvature bake can measure each size band from the model, for real detail.
- Softer brushes in 3D Paint (16-bit stroke picture).
- Autosave waits while a file or project is loading.
- A texture-size change checks graphics memory first and refuses instead of resetting the card.
- New Help › Resize report… for finding out how each layer was brought to a new size.

## Gouache Studio 0.98.14

- Tangent | Wrap now measures the brush on the model's surface: it carries onto hidden walls and across seams.
- Curvature has seven size bands (Sharp to Huge) with a Substance default button, everywhere curvature is used.
- Edge wear has a Painter-style card (Wear Level, Grunge, AO Masking, Micro Details).
- Lights: W shows move arrows, R shows rotation rings; the sun handle is hidden until the Lights panel opens.
- Ctrl + left-drag sets flow and opacity. The brush paints only its own channels.
- A picture dropped on Converted opens in the Convert tab; one Send as layer button.

## Gouache Studio 0.98.13

- Wrap brush stays round on leaning surfaces; smoother edges where paint is hidden.
- A bar shows when the app is compiling shaders or building skies and search trees.
- Lights panel laid out like Marmoset's; lights stay off until turned on; R turns the light gizmo.
- Undo history uses less memory.

## Gouache Studio 0.98.12

- Drop pictures onto a material's Converted or Mesh map channel; send any converted or baked map as a layer.
- Paint on 3D models wraps to the rim at full strength, like Painter.
- Lights: new Orbit / Free switch, with cones and arrows showing where lights point.
- Smoother soft brushes; no Material brush in 3D Paint; smaller undo steps; start-up in 3D Paint waits for the window.

## Gouache Studio 0.98.11

- Lights in the viewport get gizmos: the studio sun can be grabbed and turned, and a selected light shows Reach, Cone and Softness handles.
- Environments: **Get more skies…** browses and downloads Poly Haven's free HDRIs (1K, 2K or 4K).
- New **Eye (iris parallax)** shader with depth, cornea bending, pupil size, dark ring, tints and presets.

## Gouache Studio 0.98.10

- Big pictures are drawn in tiles, so no single job runs long enough to make Windows reset the graphics driver (fewer crashes and black or missing patches on 8K).
- The graphics-memory warning now knows your card: a 24 GB card is no longer treated as 6 GB.
- Hue / Saturation and filter layers take mask rows too; their mask has the full mask menu. Drag a mask row onto another layer to move it.
- Mask Builder curvature blurs go across UV seams. New Perlin volume noise.
- The Export button leads the options bar. Tile sizes are set tile by tile. Paint thins out smoothly near the edge in wrap mode.
- New option: Alt + click picks the colour on the model (off by default).
