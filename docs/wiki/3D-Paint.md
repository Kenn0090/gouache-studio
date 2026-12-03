# 3D Paint

The **3D Paint** tab (top right, next to Paint) is for painting straight onto a model, in the spirit of Substance Painter. It has its own textures, separate from the Paint tab, and saves as its own project file.

![The 3D Paint tab.](images/p3d-tab.png)
*The model fills the painting area; Colour, Material, Brushes and Materials sit in a column beside it; the 3D Paint panel, Maps and Layers are on the right.*

The column beside the view works like the rest of the dock: drag its tabs out (to float them or put them with other panels), or drag other tabs into it.

## Getting started
In **3D Paint**, choose **File › New** (**Ctrl+N**) to open **New 3D Paint Project**. From Paint, choose **Start in: 3D Paint** in the New document window and press **Create** to open the same project dialog.

![New 3D Paint Project with mesh, project setup, starting material and document resolution controls.](images/new-3d-paint-project.png)

Choose the mesh and document resolution here. Expand **Advanced settings** for UV tiles, up axis, ZBrush polygroups, a high-poly model and baked mesh maps.

The New project window also lets you pick the **Project setup** (Hand-painted, PBR or Specular / Glossiness); a Spec/Gloss project lists Specular and Glossiness instead of Metallic and Roughness everywhere (Maps list, Also paint, the channel drop-down). Once you have chosen your own low-poly mesh, the built-in shape drop-down is disabled. **Ignore polygroups from ZBrush** (on by default) makes a model saved by ZBrush one texture set: ZBrush writes each polygroup as its own group or material, which would otherwise give a texture set per polygroup. It only applies to models saved by ZBrush; models from other apps keep their materials. **Add a high-poly** there to have the Bake tab ready with both models, in case you have no maps to import.

After creating it, **Set up 3D Paint project** lets you import a model, select a texture set and drop mesh-map files onto their channels. Press **Done** to continue; maps can also be assigned later in **Maps**. The viewport badge and texture-size heading show the active set's actual width and height, with 8K and 16K clearly labeled.

1. Click **3D Paint** at the top right.
2. Pick a model in the **3D Paint** panel: one of the shapes, or **Import a model** (OBJ, glTF, GLB or FBX). You can also drop a model file on the view.
3. Paint with a left drag. New texture sets start with a greyish-white, non-metal **Base material** (a fill layer) and an empty **Paint** layer.

Each texture set has the PBR maps **base colour, roughness, metallic, height and normal**. The Layers panel works as in Paint: layers, groups, masks, fill layers, layer styles and a blend mode per map.

### Imported mesh maps

Use **Edit in 2D** beside an assigned map in **Maps**, or in the 3D Paint panel's mesh-map list, to repair bake errors. It opens a separate Paint document at the map's source dimensions and preserves your existing painting. A blue map icon marks the linked layer. Height maps open in the Height channel with 16-bit precision.

After editing, right-click the marked layer and choose **Send to 3D Paint as mesh map**. The original texture set receives the edited map and its materials, masks and generators update. This is one undo step in 3D Paint. The map retains its original dimensions even if you resized the repair document. Save the repair document as `.gouache` and the 3D project as `.gouache3d` to retain their connection; texture-set renames keep the link. Open the original project before returning a saved edit.

The **Maps** panel has slots for Normal, Ambient occlusion, Curvature, curvature edges/creases, Thickness, World normal, Position, ID, Height, Roughness and Metallic. Drop a file into its slot or press **Import…**. Use **Replace…**, **View** or **×** to change, inspect or remove an assigned map. Maps belong to the selected texture set and are saved inside the project. They feed masks, generators and material channels using **Mesh map** as the source; imported tangent normals provide the model's normal detail automatically.

In the **Maps** tab the mesh maps are one quiet line each: a dot (filled when a map is there), its name and size, and small icons to view it on the model, edit it in 2D, replace it or remove it. An empty one just says **Import…**; drop a file on any row.

The **Mesh maps** tab in the Material Library shelf shows the assigned maps as thumbnails. Click a thumbnail to inspect it on the model, or drag it into a Maps slot. **Import mesh maps…** identifies standard map names such as `robot_AO` and `robot_curvature`; unnamed files can be dropped directly into a slot.

Imported maps retain their own dimensions, so a 2K map does not become a separate 16K image just because the document is 16K. Effects sample the map over the texture's UVs. At 16K, import mesh-map images at 8 bits per channel; smaller height images may retain 16-bit precision.

### Projects shelf

**Projects** sits in the Material Library shelf in 3D Paint only. It shows materials from the current layer stack, their source textures, and textures/materials created in the document. **Turn canvas into a texture**, **Turn into material** and **Send to 3D Paint** register their assets here. Filter by **Textures** or **Materials**, search by name, and use **S / M / L** to change thumbnail size. Click an asset or drag it onto the layers to reuse it; a texture dragged onto a mask fills that mask.

Created assets are saved inside the document or texture set, independently of the computer's reusable library. Live layer entries follow the layer stack. Stored project assets remain compressed until used, and browsing only draws small previews.

## Moving around

In the viewport, open **⋯ › Settings**. **Viewport display** is first: choose **Shaded**, **Wireframe** for edges without a material fill, or **Wireframe overlay** for edges over the material. **Shift+W** toggles the overlay. Wireframe set while editing a mask returns to its previous view when you leave mask mode. These choices are saved with the project. Settings scroll within the viewport; scrolling there does not zoom the model or the 2D canvas.

Choose the style under **Navigation**:

| | Substance Painter (default) | 3D-Coat |
|---|---|---|
| Paint | left drag | left drag on the model |
| Turn | Alt + left drag | right drag, or left drag off the model |
| Move | Alt + middle drag, or middle/right drag | middle drag, or Shift + right drag |
| Zoom | Alt + right drag, or the wheel | Ctrl + right drag, or the wheel |

Double-click empty space to frame the model again. The same navigation works in Paint's 3D view.

### Painter-style brush and view controls
These follow Substance Painter's own shortcuts (Preferences › Painting › *Substance Painter style mouse controls on the model* turns the Ctrl drags off):
- **Ctrl + right drag**: brush **size** (left/right) and **hardness** (up/down). A ring shows the result and a label gives the numbers.
- **Ctrl + middle drag**: brush **flow** (left/right) and **rotation** (up/down). The same Ctrl drags work on the flat texture. (**Ctrl + left drag** smooths the paint, see below.)
- **Stencil**: **Shift+S + left drag** turns it (**Shift** snaps to 90°), **Shift+S + middle drag** moves it, **Shift+S + right drag** scales it. Hold **N** to paint without the stencil.
- **F1** 3D + 2D · **F2** 3D only · **F3** 2D only · **F4** swaps the two sides · **F5** perspective · **F6** orthographic. (In 3D Paint F1 is not the user guide; use **Help › User guide**.)
- **[** and **]** change the size, **Shift + right drag** turns the sky, **F** frames the model.

## Picking colours and shades
- **Hold Z over the model** and a small swatch beside the pointer shows the colour a click would pick; **click** to pick it. Change **3D Paint: pick colour (hold)** in **Edit › Keyboard shortcuts › Brush and colour** to use another key. On a mask it picks the mask's grey. The **Eyedropper** tool picks on the model too, and **Preferences** has a **sample size** (a point, or an average over 3×3 up to 31×31 pixels).
- **Alt only turns the model.** If you would rather have it pick too, tick **Alt + click picks the colour on the model** in Preferences (off by default; Alt + drag still turns the model, and there is no picker icon).
- **Left / Right arrow keys** step through the shade strip in the Color panel while you paint. Clicking a shade still works, and the strip stays put while you step.

## Which way is up

- **Up axis** in the New 3D Paint Project window (and in the Bake tab's Models list): **Auto** reads it from the file (FBX and glTF say which way is up) and treats OBJ files as Y up; **Y up** or **Z up** set it yourself. The choice is remembered for the next import, and changing it after picking a model turns that model straight away.
- **Turn 90°** buttons (**X**, **Y**, **Z**; Shift turns the other way) sit under the Model list and in the 3D view's **⋯** menu. Painted textures stay on the model. In the Bake tab they turn the low- and high-poly together.
- **Exporting** an OBJ or FBX model: **Up axis** in the export window. *Follow the engine* writes Z up for Unreal and Blender, Y up for Unity, Godot or no engine. A .glb is always Y up (glTF's rule).

## UV tiles (UDIMs)

Tick **Use UV tile workflow** in the New 3D Paint Project window for a model whose UVs spread over several tiles (1001, 1002, 1011…).

- **One texture set per material, its tiles inside.** The texture set list shows each set's tiles under its name; click a tile to see it on the flat canvas.
- The tiles of a material sit side by side on **one canvas** in their grid places, so **one layer stack** covers them all: a brush stroke, a fill or a blur carries across a tile border with no seam.
- **Texture size** is per tile: a material on two tiles across at 2048 gets a 4096 × 2048 canvas (kept under what the graphics card can hold).
- **Tile buttons.** The strip at the bottom of the viewport (3D · Split · 2D) has one button per tile; click one to frame that tile in the flat view.
- **Texture on one tile.** A picture channel in a material has a **Tiles** row: **All**, or tick the tiles it covers; the others stay empty.
- **Tile sizes** are set tile by tile in the tile list.
- **Exporting** writes one picture per tile, named the usual way (`Name_BaseColor.1001.png`, `.1002`…), and an OBJ/FBX model keeps the file's UDIM UVs. A **.glb** model has no tiles, so it gets the tiles' canvas as one picture per map, with matching UVs.
- **Bake mesh maps** bakes into the tiles' canvas too.
- Projects made with an older version, with one texture set per tile, still open and work as before.

### Pictures in a material with UV tiles
In a texture set with several UV tiles, a picture chosen for a material channel (**Choose image…** or dropped on the channel) is not stretched over the whole canvas:
- **Tile pictures** have the tile number in their name (Body_1001_D.png, Body_1002_D.png, Body.1001.png). Each goes into its own tile. In the desktop app, picking one also brings in the others from the same folder; in the browser, pick or drop them all together. A tile with no picture is left as it is.
- **A plain picture** (no tile number), including Library materials, Textures and smart materials, repeats once in every tile, like UV tiling in Painter.
- **Procedurals** (noise, grunge, generators and pictures in mask rows) in UV projection measure against one tile, so they keep their proportions instead of stretching across the wide canvas. **Triplanar** and the other 3D projections cover the whole model, every tile.
- **Materials › From textures** with tile files (Body_1001_BaseColor.png, Body_1002_BaseColor.png…): each map's tiles are put together, so the new material fits the set.
- The same goes for **mesh maps** brought in on their slots (Import…, Replace…, or dropped on the slot). Dropping several maps at once sorts them by name, and each map's tile files go in together.

## Instances (linked materials across sets)

Right-click a material layer › **Instance to sets…** and tick the other texture sets. Each gets a linked copy: change the material in any set (colour, sliders, pictures, projection, look) and the copies follow after a moment. **Unlink instance** makes a copy its own again. A **triplanar** or **planar** projection is placed on the whole model, so the pattern continues across sets and tiles without breaks.

## Layouts
**3D** shows only the model, **3D + 2D** shows the flat texture beside it, and **2D** shows only the flat texture. You can paint in all of them.

Use the strip at the bottom of the painting area to switch between **3D**, **Split** and **2D**. The flat texture uses the same mouse controls as the model (0.98.26): right or middle drag moves it, **Alt** + left or middle drag moves it, **Alt** + right drag zooms, hold **Z** and click to pick a colour, and **Ctrl** + right / middle drag sets the brush size and hardness / flow and rotation. (With 3D-Coat navigation the flat texture keeps its old controls.) **UV** overlays the model's UV layout on the flat texture, and **Lit** shows the flat texture with material lighting. In Split, drag the divider to resize the views. The flat texture keeps its own zoom.

![Viewport strip with 3D, Split, 2D, UV and Lit controls.](images/viewport-controls.png)

## Texture sets
A model with several materials gets one **texture set** per material, each with its own maps and layers, like Substance Painter. Click a set in the list to paint it. Only the active set takes paint; the others keep showing their own textures on the model.

The **eyeball** on a set hides the parts of the model that use it (saved with the project); the Bake mesh maps window leaves hidden sets unticked, so you can bake in groups.

If you switch to a model that doesn't have a set's material, the set is kept (greyed out) so your work isn't lost.

The **×** on a set deletes it, after asking. If its material is still on the model, that part starts again with a new, empty set.

Entering 3D Paint switches to the **Texturing** workspace; going back to Paint brings your previous workspace back.

## Smudge, Smear and Liquify on the model
The **Blend (smudge)** tool (S) and **Liquify** (Ctrl+Shift+X) work on the model in 3D Paint, on the layer you are editing:
- **Smudge** drags paint along your stroke and blends it into what is there; **Smear** drags a longer streak (pick one at the top of the tool's settings or in the options bar).
- **Liquify** pushes, pinches, bloats or twirls the paint (Push, Pinch, Bloat, Twirl ↻ ↺; Restore works on the flat canvas only). Pinch, Bloat and Twirl keep working while you hold the button.
- They move paint across the surface and over UV seams, and **every map of the layer moves together** (colour, roughness, height…, like Heal and Clone). One undo step per stroke. A selection limits them, and *Paint back faces* applies. They work in a plain texture set (no UDIM tiles), and not yet with the 3D mirror.

## Hue / Saturation layer
The layer button with the little dial (or **Layer › New › Hue / Saturation layer**) adds an **empty layer** that changes the colour of everything under it. Its **Hue, Saturation and Lightness** sliders (and **Colorize**) are in the **Properties** panel and change the model live; it takes a mask, opacity and blend mode like any layer, and undo covers it. A **Pass through** folder lets it reach the layers below the folder; a Normal folder keeps the effect inside. It is a filter layer with one Hue / Saturation filter, so any such layer gets these sliders. On a grey surface, Hue and Saturation change nothing (there is no colour to change): use Colorize.

## Projection (how the brush lands on the model)
The **Projection** section of the 3D Paint panel works like Substance Painter's (↺ puts it back to the defaults):
- **Alignment:** *Tangent | Wrap* (the default) is the **surface brush**: each dab lies on the model where you point and follows its surface, over UV seams, round edges and onto walls the camera cannot see, at one size everywhere on the model whatever the UV layout. The brush outline is drawn on the model itself as a ring, exactly where the paint ends. (Its **Surface brush** switch turns it off for the older projection from the camera.) *Camera* projects the stroke flat from the view and only paints what you can see. *UV* stamps the brush straight onto the texture where you point, at the same size on the model, kept to the model (never in empty texture); seams cut its dabs.
- **Backface culling** (On/Off) with an **Angle**: surfaces turned away from you by more than the angle take no paint. 90° only stops faces that point away; a smaller angle also keeps paint off surfaces seen at a slant, so it does not smear round edges. Off paints faces seen from behind (models whose faces point the wrong way, or the inside of a part). **Edge falloff** fades the paint out as the surface turns towards the angle instead of stopping at a hard edge (0 is a hard edge).
- **Size Space:** *Object* keeps the brush the same size on the model as you zoom; *Viewport* measures it in screen pixels; *Texture* measures it in texture pixels.

## Smooth with Ctrl
Hold **Ctrl and drag** over painted areas to smooth and blend the paint under the brush (like 3D-Coat's smoothing; it works across UV seams and on every map of the layer). **Ctrl + Shift + drag** sets the brush **flow** (left/right) and **opacity** (up/down). In Preferences, *3D Paint: Ctrl + drag* swaps the two, and *Smoothing brush* picks **Smooth** (a soft blur) or **Blend** (smears the paint along). **Shift + click** is only for straight lines from the last point, so the two never get in each other's way.

## Getting ready, and painting on big textures
Opening the 3D Paint tab or a project shows **Getting 3D Paint ready** with a progress bar: the model, the shaders, the position maps and the textures are prepared first, and clicks and keys wait until the view draws smoothly. **Start now** appears after a few seconds if you do not want to wait. Preferences › *3D Paint: wait until ready* turns it off.

Preferences › *3D Paint: while painting, the model shows* is set to **only the painted channels** from 4096 × 4096 up: during a stroke the model refreshes the channels you paint, and the others catch up when you let go. This keeps 8K textures from stuttering.

## Deleting every layer
You can delete all the layers of a texture set. A plain grey **Base material** is left in their place, so the model is never bare (Undo brings the deleted layers back). In the Paint tab the same leaves the plain canvas.

## Polygon fill
The **Polygon fill** tool (3D Paint only, under Blend in the toolbar) fills whole parts of the model at once. Choose **Face**, **Triangle**, **Loop** or **UV island** in its options, then click the model (or drag over it to fill several). The part under the pointer lights up before you click. It fills the selected layer with the brush colour; on a mask it fills white, and **Alt + click** fills black. Each click or drag is one undo step.

With **mirror** (X, Y, Z) or **radial** symmetry on in the 3D view's top bar, the matching polygons on the other sides fill in the same click.

## Mirror and radial painting
The mirror sits in the **3D view's top bar**: **X**, **Y** and **Z** turn the mirror planes on, the menu next to them sets **radial** copies, and **▾** opens the plane positions, the radial axis, snapping and showing the planes.

![The mirror in the 3D view's top bar, with ▾ open.](images/mirror-bar.png)

- **X / Y / Z** paints the other side at the same time. The **plane** sliders move a mirror off centre. With **Snap planes** on, they snap to the centre and to small steps. **Show planes** draws them on the model.
- **Radial copies** repeats every stroke around an axis (for example 6 copies around Y). It works together with the mirrors.

Mirror painting also works in Paint's 3D view (Settings in the 3D view).

## Stencils (projection painting)
In **Brushes**, turn on **Use a stencil**, then drop a picture on the box or choose **Load image…**. A stencil is a picture laid over the view:
- **Mask**: paints your selected brush colour only where the picture is light.
- **Colour**: paints the picture's own colours onto the model's Base colour channel. Choose this to transfer an imported texture; colour jitter is not required. The image's transparency and your brush opacity both apply. Layer masks remain greyscale.

Pick one of the built-in stencils (Grunge, Scratches, Dots, Stripes) or **Load image…**. **Show** sets how visible it is, **Repeat** tiles it.

To place it, hold **Shift+S** over the view:
- **Shift+S + left drag** turns it.
- **Shift+S + right drag** scales it.
- **Shift+S + middle drag** moves it.

**Invert** (or **X** over the model) swaps black and white.

## Selecting parts of the model
Under **Select on the model**, choose **Object**, **Material**, **UV island**, **Face** or **Loop**, press **Select part**, then click the model:
- **Shift-click** adds to the selection.
- **Ctrl-click** removes from it.
- **Done selecting** or **Escape** returns to painting. Double-clicking the model does not create a selection or fill a mask in 3D Paint.
- **Ctrl + D** deselects.

The selection is tinted on the model and shows on the flat texture too. Painting stays inside it. **Selection to mask** gives the active layer a mask made from it.

A **loop** is the ring of quads crossing the edge you click nearest to. Faces and loops follow the model as you imported it, even when the view shows it subdivided.

## Materials
The **Materials** tab sits beside Brushes. Click a material (Steel, Gold, Copper, Rust, Rubber, Plastic, your own…) to add it as a **material layer** on top of the selected layer, or **drag it onto the Layers panel** and drop it between two layers to put it exactly there (a line shows where it will land). Smart materials drag the same way, and a **smart mask dropped onto a layer** becomes that layer's mask.

A new material covers the whole model and has **no mask**. If a selection is active, the selection becomes its mask. The first time you paint, fill or draw a gradient on it, a **black mask** is added for you: paint white to show the material where you want it, like Substance Painter.

**From textures…** turns a material you downloaded (ambientCG, Poly Haven, ShareTextures, cgbookcase, 3DTextures.me, TextureCan…) into one of yours in one step: pick its **folder**, its **images** or the **.zip**. The images are sorted by their names (Color, Roughness, Metalness, NormalGL, Displacement, AO, and packed ARM files), a DirectX normal is turned the right way, and the pictures are scaled to 1K, 2K, 4K or kept full size.

**New material…** makes a material layer and shows it in the **Properties** panel (the tab beside Colour), which edits whichever material layer (or mask row) is selected. Double-clicking a material layer's thumbnail brings it forward.

![The Material panel beside Colour, and the Materials tab.](images/material-panel.png)

- **Channels:** base colour, roughness, metallic, height, normal, emissive and opacity. Each one is a colour or value, an **Image** (with **Tile**, **Turn** and **Contrast**), or a **Mesh map**: one of the texture set's baked maps (AO, curvature, thickness…), laid over the model as baked. Contrast is available for every image-backed input, including baked and converted maps.
- **Height** makes bump detail on the model (the normal follows it), with a **Bump strength** slider.
- **Projection:**
  - *UV* follows the model's UVs.
  - *Triplanar* projects images from three sides and blends them, so there are no seams. **Blend** sets how soft the joins are.
  - *Planar* projects straight from one direction, like a slide projector: good for decals and logos. **Repeat** tiles it; **Front faces only** keeps it off the parts facing away.
  - *Spherical* wraps it around from a centre point.
- **Moving, turning and scaling a projection:** with the layer selected, a **gizmo** sits on the model for Triplanar, Planar and Spherical. The arrows move it, the rings turn it, the small boxes scale it along one axis and the middle box scales it evenly. For *UV*, a frame shows on the flat canvas: drag a corner to scale (Shift keeps the proportions), the round handle to turn, and inside with the Move tool (or Ctrl) to move. **Offset**, **Rotation** and **Scale** are also in Properties, with **Reset**. This rotates the material projection; each image channel can also have its own **Turn**. Each drag is one undo step.

  ![The projection gizmo.](images/proj-gizmo.png)
- **Save to Materials** keeps the material, with its images, on this computer for other layers and projects. In the Materials tab, **⤓** exports one as a **.gmat** file and **Import…** brings one in.

The layer stays live: every change shows straight away on the model, and becomes one undo step when you pause.

**Smart materials** (a whole folder of layers with generated masks, such as Gun metal, Moss or Dust) and **smart masks** are in the Materials tab too: see [Smart materials, smart masks and anchor points](Smart-materials-and-anchors.md).

## Retro shader and Bevel shader
- **Shader panel › Retro (N64 / PSX):** shows the set as an old console would: a small grid of texels with no, N64 3-point or bilinear filtering, colour cut to a few bits with a dither, a plain light (optionally in bands), fog and a vertex wobble. Pick a console preset, then adjust.
- **Shader panel › Bevel shader (Round the edges):** like Marmoset Toolbag's. Sharp edges of a low-poly are rounded in the normals, live on the model, so a high-poly is not needed for them. The same settings are in **Bake mesh maps**, where the Normal map bakes the rounded edges. Width, minimum edge angle, samples, hard edges and same-surface-only are shared with the Bake tab.
- **Reset bevel to default** puts every Bevel shader setting back to how it starts. The **Metal** button in the 3D bar shows any model as polished steel, with a roughness slider in the settings.
- **Layer › New › Retro layer (N64 / PSX)** adds the Retro effect to the whole stack (or only the selected layer) as a filter layer.
- The 3D view's **settings** panel (gear) remembers whether it was open. Click Wireframe or Wireframe overlay again to turn it off.

## Skin channels, Material slots and channels of your own (0.97.26)
- **Skin channels.** Picking **Skin** in the Shader panel adds three channels to the texture set: **Scattering** (white = the full amount set in the Skin settings, black = none), **Scatter colour** (the colour light takes under the surface; unpainted areas use the Skin colour) and **Translucency** (where light shines through thin parts such as ears and nostrils; it works with the baked Thickness map). Paint them like any channel, or put a material on them.
![Material slots in the Shader panel](images/material-slots.png)

- **Material slots** (under each shader's settings, like Marmoset's material editor): every input of the shader is listed with where it comes from:
  - **Value**: the channel is not in the set; one number is used (the slider beside it, or the look's own setting).
  - **Painted**: the channel is in the set. **Paint** picks it for painting.
  - **Picture**: **Picture…** puts an image into that channel of the selected material (as Choose image… on its card does); with no material selected, a new material carrying just that channel is made. A layered PSD comes in as a folder of layers.
  Switching a painted channel back to Value takes it out of the set (Undo brings it back).
- **Specular level** (Metal/Rough sets): how strong the shine of non-metals is. Mid-grey is the usual 4%, white doubles it, black takes it away.
- **Channels of your own:** **+ Channel of your own…** (or **Document maps**) adds up to eight channels with your own names (Wetness, Dirt mask…), grey or colour. The 3D view does not use them; they paint, save and export like any channel.
- **Exporting:** the new channels are exported as their own files with every preset (for example Helmet_Scattering.png, Helmet_Wetness.png). Tick **Also each channel as a layered PSD** in the export window to get one PSD per channel with its layers and folders.
- **PSD into a channel:** **File › Import › Import PSD into a channel…**, or drop a .psd on 3D Paint (it goes into the channel you are painting).
- **Focal length:** the 3D settings show the camera's **Focal length** in mm next to the **View angle** (they move together), with buttons for 18, 24, 35, 50, 85 and 135 mm. The numbers match a full-frame camera, so 50 mm looks like a normal lens.

## Texture Set Settings and channel buttons (0.97.26)
Like Substance Painter:

![Texture Set Settings](images/texset-settings.png) ![Channel buttons in the material editor](images/material-channels.png)

- **Texture Set Settings** (a panel next to Texture sets) shows the set's size, workflow and **channels**. **+ Add a channel…** adds one (Scattering, Translucency, Specular level, Fuzz, a channel of your own…); **−** removes one (Undo brings it back). Each channel has a **format**: 8-bit, or 16-bit for smoother values (height, soft gradients), which uses twice the memory.
- Every channel is an input in every **material**: the row of buttons at the top of the material editor (color · rough · metal · height · nrm · scatt …) turns each input on or off. Its card below sets the value, image or mesh map.
- The **brush** has the same buttons. The channel you're viewing gets the brush colour; every lit button is painted by the same stroke with its own value (e.g. colour, roughness and scattering at once).

## Skin like Marmoset's, and Specular reflectivity (0.97.26)

![Skin settings like Marmoset's](images/skin-marmoset.png)

- **Skin** shader settings follow Marmoset Toolbag's *Diffusion: Subsurface Scatter*:
  - **Scatter Map** (the Scatter colour channel), **Scatter Depth (mm)** and the scatter colour: how far light spreads under the skin.
  - **Translucency Map** (the Translucency channel), **Translucency** and its colour, **Translucency Depth (mm)** and **Translucency Scatter**: light coming through thin parts, with the baked Thickness map.
  - **Fuzz Map** (the Fuzz channel), **Fuzz** and its colour, **Fuzz Scale**, **Fuzz Occlusion**: a soft sheen at the edges (peach fuzz).
  - Each map slot has **Paint** (lights that channel on the brush), **Picture…** and **×** (take the channel out).
- **Reflectivity** (Standard and Skin): **Metalness** reads the Metallic channel; **Specular** reads a **Specular colour** channel instead (added for you), like Marmoset's Specular setting. Roughness stays roughness. Unpainted areas use the colour beside the drop-down (dark grey, about 4% shine, suits skin).

## Custom shader maker (0.97.26)
Mix your own look from pieces of the other shaders, per texture set:

![The custom shader maker](images/custom-shader.png)

1. In the **Shader** panel pick **Custom (mix your own)**. On its own it looks like Standard.
2. **+ Add an ingredient…** adds a row. Rows apply from top to bottom (↑ ↓ to move them):
   - **Lighting styles** replace the shading by their amount: Skin scattering, Wax glow, Toon bands, Cel shading, Halftone dots, Ink shadows.
   - **Shine** adds on top: Brushed metal, Clear coat and flakes, Cloth sheen, Iridescent colour.
   - **Extras**: Rim light, Hologram lines, Glass, Retro pixels, Outline, Moving textures.
3. Each row has a tick (on/off), **Amount**, its own settings (▸ opens them) and a **Mask**: *Whole set*, or *Where (a channel) is light*, with **Invert**. **New mask channel** adds a channel of your own named after the ingredient (black to start): paint white where the ingredient should show. Up to four different mask channels per shader; Outline and Moving textures always cover the whole set.
4. **Save to library** keeps it for every project (the **Shaders** category on the shelf). **Update in library** saves changes back; **Save as new** makes a copy; **Export… / Import…** share .gshader files.

Using a saved shader: click its tile on the shelf (active texture set), drag the tile onto a texture set in the list, or pick it (★) in the Shader drop-down. The project file keeps each set's shader, so it opens the same elsewhere. Game engine exports use a Standard material with the textures.

## Baking mesh maps here
**Bake mesh maps…** (3D Paint panel, under *Mesh maps*) bakes without leaving 3D Paint, like Substance Painter's window:
- **Maps:** Normal, Ambient occlusion, Curvature, Height, Thickness, World-space normal, Position and ID colours.
- **Size:** the texture set's, or 512 to 4K.
- **High-poly:** optional. Load one to bake its detail into the normal and height; without one, the maps come from the model itself (normal and height are skipped).
- **Texture sets:** each is baked on its own part of the model; untick the ones to leave alone.
- **Quality** (the number of rays) and *also add them as layers*.
- **Source** (when the set has a normal map, imported or baked): Curvature, AO and Height can each be **From the normal map** instead of baked from the model. Tick *The normal map is DirectX* for green-down normals. The results are regular mesh maps (Curvature also gives Edges and Creases).

![Bake mesh maps dialog with map choices, bake size, optional high-poly model, bevel shader and quality.](images/p3-bake.png)

The results become each set's mesh maps, and everything that reads them (mask rows, generators, material channels) updates straight away. The bake also waits in the **Bake tab**: **Fine-tune in the Bake tab** opens it there to change settings, add a cage or paint skew and offset fixes, then **Send to 3D Paint** again. **Send to the Paint canvas** puts the active set's bake in the painting as layers, to clean up intersections by hand.

## Mesh maps (from the Bake tab)
In the Bake tab, tick **Bake each material separately**, then press **Send to 3D Paint**. The model comes over, and each material's baked maps land in its own texture set as that set's **mesh maps** (listed in the 3D Paint panel), like Substance Painter's. Masks, generators and [smart materials](Smart-materials-and-anchors.md) read them.
- The bakes are **not** added to the layer stack. The baked normal shades the model by itself (your painted normal and height sit on top of it, and it goes into exported normal maps), so the high-poly detail shows straight away.
- **Add as layer** puts any mesh map in the layer stack.
- Tick *also add them as layers* before sending to get AO (Multiply) and curvature (Overlay) layers automatically.
- Material channels can use them (**Mesh map** in the Properties panel), and **right-click a layer › Mask from mesh map** makes its mask from AO, curvature, thickness or height.

## Mask mode
Masks can hold rows (generators, noise, mesh maps, ID colours, filters…) and layers without a mask can have a live mask: see [Masks and effects](Masks-and-effects.md).

**Alt + click a layer's mask** to see it on the model in black and white, without lighting. A bar appears at the top:

![Mask mode with ID colour.](images/mask-tools.png)

- **Paint:** nothing paints the mask until this is on (white shows the layer, black hides it).
- **Box**, **Lasso** and **Polygon** select what you can see of the model under the shape you draw. Drag inside the shape to move it; the selection follows when you let go. **Shift** adds, **Ctrl** takes away. For the polygon, click the corners, then double-click, click the first point or press **Enter**. On the flat texture they are the usual selection tools.
- **ID colour** (like Substance Painter's colour selection): click the model (or the flat texture) to pick colours of the texture set's baked **ID** map. Those colours turn white in the mask, the rest black. **Tolerance** sets how close a colour counts, **Softness** the edge, **Invert** swaps them; click a colour swatch to remove it. It stays with the layer, so you can come back and change it.
- **Fill white** / **Fill black** (inside the selection, if there is one) and **Invert**.
- **Select part:** choose Object, Material, UV island, Face or Loop, activate **Select part**, then click one part or drag across the model to include several. The parts turn white in the mask; **Ctrl-click** or **Ctrl-drag** turns them black. Use **Done selecting** or **Escape** to return to painting.
- **Done**, **Esc**, Alt + click again, or clicking the layer's own thumbnail goes back to the material.

## From Paint
In the Paint tab, **right-click a layer › Send layer to 3D Paint** sends just that layer (or group), flattened with its effects. **File › Send to 3D Paint** sends the whole painting (every map it shares with 3D Paint). Hide the background first to keep transparency.

It arrives as a **sticker**: a material layer whose pictures are projected onto the model from **where you are looking**, only on the faces turned towards you, and see-through wherever the painting was empty. Its gizmo sits on the model: the arrows move it, the rings turn it, the boxes scale it. It stays movable until you choose **right-click › Convert to pixels**.

## Editing a layer in the Paint canvas
Right-click a layer › **Edit in the Paint canvas** sends its content (every map) to the Paint tab as a linked layer, so you can use every Paint tool on it. When you're done, right-click it there › **Send back to 3D Paint**: it replaces the original layer's content and keeps its name, mask, opacity and blend mode. Its effects and styles become part of the pixels, and a material layer becomes a plain paint layer. One undo step in 3D Paint takes it back.

## When the model changes
- **The model file changed on disk** (you saved it again in Blender or ZBrush): Gouache asks to update it. If the UVs or the triangles changed, your **paint is moved onto the new layout** by surface position, so nothing is lost; the mesh maps are moved too, and you are offered a fresh bake for exact ones.
- **File › Import › Replace the model, keep my paint…** swaps in another model file the same way, for example a retopologised version.
- **File › Import › Transfer paint from another project…** reads another saved 3D Paint project, without opening it, and projects the maps you tick onto the current model as a new layer in each texture set you choose. Works for UDIM projects too (not for the older one-set-per-tile projects).
- Re-projection clears the undo history of the sets it touches. It cannot move paint that is not on the surface (for example, a fill layer's UV-projected picture is redrawn from its own settings).

## Saving and exporting
- **Ctrl + S** in the 3D Paint tab (or **Save project**) saves a **.gouache3d** project: the model with its materials, every texture set with its layers, the camera and the mirror settings. Open it with **File › Open** or **Open project…**.
- **Export textures…** exports **every texture set** at once (untick it for just the active one), each named after its set. A baked AO fills the ORM or occlusion file (see [Files, saving and export](Files-and-export.md)).
- Your Paint document is saved separately, as before.

## Seeing the mesh maps (C)
Press **C** in 3D Paint to cycle through channel maps, starting with **Base colour (unlit)**. **Shift+C** goes back one. The viewport channel menu provides the same choices. Viewing a channel does not change the channel your brush edits.

Press **B** to see the texture set's baked mesh maps on the model one by one (ambient occlusion, curvature, ID, thickness…), unlit. **Shift+B** goes back one; **Esc** or the label in the corner returns to the material.

Adding a **Normal layer** opens the **Normal** viewport view, including live normal detail generated from Raise/Dent height strokes and Direction painting. Use **M**, **Lit** in the shading controls, or **Lit** in the viewport channel menu to return to the shaded material and keep painting the normal layer.

Press **M** to return to the **Lit** material view from a mesh map, mask, Unlit or Ray traced view. Your paint channel, tool and camera stay where they were. This shortcut does not run while typing in a field or while a dialog is open.

## Mask right-click menu and layer deletion

Right-click a layer's **mask thumbnail** to open **Generators** or **Anchor points**, or add **Levels** or **Invert**. Each effect is an editable mask row above the existing mask pixels and rows, with settings in Properties. Levels adjusts the mask's tonal range; Invert swaps light and dark. Anchor points offers **Add anchor point to this layer**, or **From “name”** to add an existing anchor as a mask input. The anchor input defaults to Height; Properties can switch it to Shape or Colour. Folder masks can use generators, filters and existing anchors; create anchor points on a layer.

In 3D Paint, **Delete** and **Backspace** remove selected layers, including when a mask or a model selection is active. **Undo** restores the layers and their masks. Text fields keep their normal editing keys; **Alt+Delete** keeps its fill shortcut. At least one layer remains in a texture set.

## Decals, textures and the material library
See [Textures, decals and the material library](Textures-and-decals.md): click a decal and then the model to place bolts, vents, labels and more; use grunge maps in masks and materials; start from ready-made leathers, metals, fabrics and more.


## The bottom shelf (like Substance Painter's, 0.96)

In 3D Paint the things you paint with live in a shelf along the bottom. The list on the left has a category for each, with an icon:

**Brushes** · **Materials** · **Smart materials** · **Smart masks** · **Alphas** · **Textures** · **Decals** · **Environments** · **Mesh maps** · **Welds** · **Stitches** · **Surface Details** · **Projects**

The tiles of the chosen category fill the rest. Drag the bar above the shelf to make it taller, or fold it with the arrow.

**The quick bar** (on every category with tiles):
- **Search** narrows the tiles by name.
- **★** shows only your favourites. Hover a tile and click its star to add or remove it.
- **🕒** shows what you used recently (clicking or dragging a tile counts).
- **S / M / L** change the tile size; the two buttons next to them switch between **tiles** and a compact **list**.
- Each category adds its own buttons at the right (New material…, Import…, Save brush…).

**Brushes.** This category lists the brushes that work on the model with the current **Projection › Alignment**. With **UV** alignment the stroke is stamped straight onto the texture like on the flat canvas, so every brush works except **Line blend**. With **Tangent | Wrap** or **Camera** the stroke is drawn on the screen and projected, which cannot read the paint underneath, so mixing and wet brushes, drips, fans and colour lanes are left out. **All brushes** shows every brush. A brush with a small **3D** badge brings its own alignment (graffiti, blending…) and switches it for you. Click a tile to paint with it; **Save brush**, **Import…** and **Make tip** are in the bar. The brush's settings are in the **Brush** tab (see below).

**Alphas.** The brush tips (basic shapes, art media, brush packs, your own). Click one to give the current brush that tip; its other settings stay.

**Smart materials** and **Smart masks** are categories of their own (they used to be chips inside Materials). Materials has **All**, **Yours**, **Library** and **Hand-painted**.

The shelf also has an **Environments** category: a thumbnail for each HDRI (click to light the model), **Load your own…** for a .hdr or .exr, and **Simple sky** to turn the HDRI off. In the Bake tab, a model with several materials gets a **Materials to bake** list with an eyeball for each; a closed eye leaves that material out of the bake.

### The Brush tab in 3D Paint

The brush settings are condensed. The stroke preview and the **stencil** switch sit at the top, then the settings in folding groups: **Stroke** (spacing, smoothing, lazy mouse, smooth curves), **Texture** (paper tooth, grain), **Pressure**, **Paint feel**, **Tip shape & dynamics**, dual brush and the normal brush. Settings that do nothing with the current alignment are hidden (Line blend; and with Tangent | Wrap or Camera also the mixing brush, drips and ink bleed), and so is the canvas **Symmetry**: the 3D view has its own **Mirror**. Tick **Show all settings** at the bottom to bring everything back.

Two things now work on the model that did nothing there before: **Pressure without a pen** (Speed, Taper, Fixed) and, with UV alignment, **Smoothing** and **Lazy mouse**.

The Brushes panel left the right-hand dock in 3D Paint, because its brushes are the shelf's first category. A layout you saved earlier loses it once; **Window › Brushes** brings it back.


## The 3D Paint layout (0.37)

3D view on the left, flat texture on the right (drag the divider). The material editor has a column of its own: **Properties**, **Brush**, **Color** and **Shader** are tabs there. On the far right, **Texture sets** sit over **Layers** (with Maps, Channels, History and Bake Maps as tabs), with the layer buttons at the top of the list. The slim bar at the top has size, opacity, flow, hardness and what the brush paints; the rest of the brush settings are in the **Brush** tab. The 3D view's bar has shading, mirror, view and perspective; the **⋯** button opens wireframe, spin, screenshot, render, turntable, settings and pop out.


## Small changes in 0.37.1

- **F** frames the model in the middle. **Ctrl + drag a material onto the model** adds it only where the ID colour under the pointer is.
- **Stencils:** tick *Use a stencil* in the Brushes panel, then drop a picture on the box.
- The material editor starts with **Tint & adjust**; each channel folds open.
- Bake Maps and Shader are tabs next to the texture sets.

## Small changes in 0.37.2

- Preferences has tabs; Reset buttons for lighting, shader, brush and material adjustments.
- Colour buttons open a picker with Hue, Saturation and Lightness sliders.
- Ctrl + dragging a material over the model shows the ID map.

## Small changes in 0.40

- **Tab** hides all the panels so the view fills the window; Tab again brings them back (this works in every tab).
- The flat view can show the model **lit**, laid out flat like Substance Painter's UV view. The **Lit** button is next to **UV** at the bottom of the viewport.
- The **Layers** panel has a **channel drop-down**: choose which channel you see and paint. The blend mode and opacity shown are for that channel.
- New viewer options in the Shader panel: the **Panner** shader and **Post processing** (see 3D view).

Tile controls now reach **1000**, including material image tiling and projection settings. Layer names stay beside their thumbnails, and mask buttons keep their normal height as the Layers panel is resized.

## Precise values

Click a slider's displayed value to type an exact number. Press Enter or move focus to apply; Escape cancels. Percentages use 0–100 values, and brush size uses pixels. The value is limited to that control's supported range.

With the tiling chain locked, typing either U or V sets both axes to the same number and updates both displayed fields immediately. Unlock the chain to edit each axis independently.

## Large material stacks

Uniform material channel values and flat bump channels use compact storage. Image materials keep their original source textures and editable settings, sharing temporary full-size channel images when needed. Opaque materials can skip the rows they cover while compositing, and supported projected brush strokes composite their affected UV area. Masks, transparency and effects retain the necessary layers underneath. At 8K and 16K, scalar viewport maps keep full resolution while using less storage; large brush buffers are created when editing needs them. See [Preferences and performance](Preferences-and-performance.md#material-stacks-at-high-resolution).

The Windows desktop renderer supports 16K UV textures with 8-bit colour and 16-bit height. Full 16-bit colour at 16K square exceeds its image allocation limit. The position maps needed for triplanar and other 3D material projections also exceed that limit at 16K, so use UV projection at that size; images fall back to UVs with a message. These limits are checked before attempting those allocations. 16K still uses substantial graphics memory and full material refreshes take longer than at 8K.


## Material preview and texture-set names

New 3D Paint sessions start with **Material preview**, the supplied UV mesh framed at an angle for viewing materials. Existing projects keep their model. **Load preview maps** adds its base material and normal, curvature, height, thickness and AO maps; the supplied ORM is separated into AO, roughness and metallic. Bundled maps are 2K copies, with 16-bit height preserved. The original source files are unchanged. Mesh maps remain assigned to their texture set for masks and generators.

Double-click a texture-set name, or use **Rename**, to change its displayed name and exported texture names. Renaming preserves its connection to the original mesh material slot and is saved in the project.

With the brush, **Shift-click** connects the previous stroke endpoint to the new point through the visible mesh projection. **Shift-drag** constrains a stroke horizontally or vertically in the view. Lines use the normal brush and one undo step. Changing the camera, model, layer, channel or mask starts a new endpoint, avoiding a connection from a different painting context.


## Painting and blur across UV seams

A brush stroke projects onto the visible surface of the selected texture set, including separate or mirrored UV islands and hard-normal joins. The empty space between islands on the flat texture stays clear. Separate texture sets remain independent; select a set to edit its layers.

Gaussian and Box blur have an **Across mesh seams** option. In 3D Paint, with a single 0-1 UV tile and UV tiling set to 1, their samples follow connected triangles across island boundaries and folded surfaces. Internal triangle edges keep their original sample positions, so dense triangulation no longer distorts smooth detail. Surface boundaries clamp samples and UV gutters are excluded. Turn the option off for ordinary image-space blur. UDIM layouts and cross-texture-set filtering are not supported by this option.

Projected painting keeps brush opacity on visible bevels and hard edges; shading normals no longer fade those pixels. Depth visibility still prevents painting through hidden surfaces. If an older saved stroke contains an unpainted strip, repaint that strip after updating: the original stroke’s missing pixels cannot be recovered automatically.

When **Select part** is active, hovering highlights the faces that the chosen Object, Material, UV island, Face or Loop mode would select. The preview does not alter the mask.

Drop an image file or a texture-library tile onto a channel in **Material editor** to assign that image; an inactive channel turns on automatically. Undo restores the previous input.

Drag image files or library textures onto a mask thumbnail or one of its mask rows to add separate picture layers. Existing mask contents stay below them. Select a picture row to adjust **Contrast**, tiling, rotation, projection, blend mode and opacity in the Material editor. Each drop is undoable; multiple image files create one row each. Press **1** to return to the Paint brush. Custom shortcuts are preserved.

## New layers (0.94.6)

The **Add layer** button in 3D Paint makes an ordinary empty paint layer. The **Material** button makes a plain **50% grey material** (no mask: add one to hide parts of it). **Ctrl+D** duplicates the selected layer.
