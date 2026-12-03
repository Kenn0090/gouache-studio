# Files, saving and export

In **New document**, choose **Portrait (vertical)** or **Landscape (horizontal)** beside Width and Height. Existing dimensions swap without changing units or DPI; a square becomes 2:3 or 3:2. Square 3D Paint and Brush workspaces keep their existing texture workflow.

## .gouache documents
For a Paint or Animation canvas, choose **Custom colour** under Background in **New document**, then use the colour picker or enter a hex colour. The background is filled with that colour without changing your foreground paint colour.

**Save** (Ctrl+S) and **Save as** (Ctrl+Shift+S) write a **.gouache** file. It keeps everything:
- layers, groups, masks, blend modes;
- every map;
- filter layers, live gradients, editable text;
- animation;
- 3D view settings and any imported model.

The first save asks where to put the file; after that, Ctrl+S saves in place. **Open recent** lists recent files, and double-clicking a .gouache file in Explorer opens it.

Material layers are saved as their settings, and Library pictures by name, so files with materials are small and save fast; see [Preferences and performance](Preferences-and-performance.md#material-layers-and-library-pictures-098) for **Keep every picture inside saved files**.

## Opening files
**File › Open** reads **.gouache, PSD** (layers, groups, masks, blend modes), **PNG, JPG, WebP, GIF, BMP, TGA, DDS and TIFF**. Dropping an image onto the canvas places it as a new layer.
- **Place image as layer** adds an image to the current document.
- **Fonts** (TTF, OTF, WOFF) can be opened to add them to the Text tool.

## PSD
**File › Export as PSD…** writes a layered Photoshop file with groups, masks and blend modes.
- **Base colour only:** a PSD holds only the base colour map. Save as .gouache to keep every map.
- **Filter layers** are turned into the pixels they produce.
- **Round-trips:** live gradients, text and animation are stored inside the PSD, so they come back when you reopen it in Gouache Studio.

## Save as (Ctrl+Shift+S)
**File › Save as…** lists every file type Gouache can write: the Gouache document (every layer, mask and map), a layered Photoshop file, or one flat picture as PNG, TGA, DDS, TIFF, EXR, JPG or WebP (the picture types continue to the export options). In 3D Paint it offers the project or textures for a game engine. **Ctrl+S** saves the document as before.

## The Export button
The **Export** button sits at the left of the options bar. Drag it to the viewport or to the shelf if you prefer it there; right-click it to put it back. In 3D Paint it opens the texture export window.

## Export an image
Exports the **visible image** or the **active layer** as:
- **PNG** (8 or 16-bit)
- **TGA**
- **DDS**: BC1/DXT1, BC3/DXT5 or uncompressed, with mipmaps
- **TIFF**
- **EXR** (half-float, for HDR work)
- **JPG**
- **WebP**

## Export textures for a game engine (Ctrl+Shift+E)

![The Export window: preset, name, size, format, model and folder on the left; the texture sets on the right, one with three UV tiles shown as a grid.](images/export-textures.png)
*Settings on the left, your texture sets and the files they write on the right.*

**File › Export textures for a game engine…** opens the Export window. It has two tabs, **Textures** and **Game engine**, and the texture sets stay in view on the right in both.

**On the left (Textures tab):** the **Preset** (how files are named and packed, see the table below), the **Name**, the **Size** (As painted, or 256 to 8K), the **Format**, the **Model** to export with the textures, and in the desktop app the **Folder** (remembered; **Change…** picks another). **More options** holds the rest: normal map direction, padding and dilation, Height at 16 bits, a layered PSD per channel, baked maps and the up axis.

**On the right:** one card for each texture set.

- The **tick** beside a set's name leaves that set out of the export.
- A set without UV tiles has its own size picker (**Same as Size**, or a size just for that set).
- A set with **UV tiles (UDIMs)** shows a badge such as *UV tiles: 3 · 3 files per map* and a **grid of its tiles in their real places**. Each tile has its number, a tick to leave it out, and its own **export size** (**Auto** follows Size). **All tiles…** sets every tile at once. Under the grid is an example of a tile's file name, such as `T_Dragon_BC.1001.png`: every map is written once for each tile. These sizes only change the exported pictures, not your project.
- The small labels at the bottom of a card are the maps it writes; hover one for the full file names.
- The line under the cards says **how many files and about how many megabytes** will be written.

![The Game engine tab with a button for each engine and Unreal chosen.](images/export-engine.png)
*The Game engine tab.*

**Game engine tab (desktop app):** a button each for **Just save to a folder**, **Blender**, **Unity**, **Godot**, **Unreal Engine** and **Roblox Studio**. Choosing one shows only that engine's few settings (its project folder, the Gouache shader, the live link) and the Export button becomes **Export and send**. The tab's name shows the engine you chose. See the sections below for what each engine receives.

The presets write these files:

| Preset | Files |
|---|---|
| Unreal | `T_Name_BC`, `T_Name_N` (DirectX normal), `T_Name_ORM` (R occlusion, G roughness, B metallic), `T_Name_H`, `T_Name_E` |
| Unity URP | `_Albedo`, `_MetallicSmoothness` (R metallic, A smoothness), `_Normal`, `_Occlusion`, `_Height`, `_Emission` |
| Unity HDRP | `_BaseColor`, `_MaskMap` (R metallic, G occlusion, B detail mask, A smoothness), `_Normal`, `_Height`, `_Emissive` |
| Godot | `_albedo`, `_orm`, `_normal`, `_height`, `_emission` |
| Blender | one file per map |

For **Specular/Gloss** documents (see [Maps and PBR](Maps-and-PBR.md)):

| Preset | Files |
|---|---|
| Unity (Standard, specular) | `_Albedo` (diffuse), `_Specular` (RGB specular, A smoothness = glossiness), `_Normal`, `_Occlusion`, `_Height`, `_Emission` |
| Unreal (specular/gloss) | `T_Name_D` (diffuse), `T_Name_S` (specular), `T_Name_G` (glossiness), `T_Name_N` (DirectX), `T_Name_AO`, `T_Name_H`, `T_Name_E`, for a custom material |
| Separate maps | one file per map |

**Your own presets:** **New preset…** opens an editor where you list the files: each is a **colour map** (base colour, with opacity in its alpha if you like; normal; emissive), a **grey map**, or a **packed** image with one map in each of red, green, blue and alpha (for example metallic, roughness and AO in one file). Choose the normal map style (OpenGL or DirectX) and how files are named (`{name}` is the export name, `{s}` each file's suffix). It starts from whichever preset is chosen. Your presets show with a ★ in the list and are kept on this computer; **Edit preset…** changes or deletes one.

**The model too:** in 3D Paint (or with a model in the 3D view), **Model** exports it along with the textures:
- **.glb:** one file with the textures inside, already connected to the materials (one material per texture set). Blender, Godot and Unreal open it as is; Unity needs the free *glTFast* package.
- **.obj + .mtl:** the model and a material file that points at the texture files.

**Send to** (desktop app): after exporting, the files can go straight into another program:
- **Unity, Godot, Unreal:** choose your project's folder once. The files go to `Assets/Gouache/<name>` (Unity), `res://gouache/<name>` (Godot) or `Content/Gouache/<name>` (Unreal). Unity and Godot import them when you switch back to them; in Unreal turn on *Auto Import* (Editor Preferences › Loading & Saving) or drag the .glb into the Content Browser.
- **Blender:** click **Save the Blender add-on…**, then in Blender go to *Edit › Preferences › Add-ons › Install…*, pick the file and tick **Gouache Studio link**. From then on a running Blender receives the model at once, in a collection called *Gouache - <name>*; sending again replaces it. If Blender isn't running, choose the Blender program and it is started with the model.

Other options:
- **Normal map direction:** the engine default, OpenGL or DirectX.
- **Size:** the document size or 256–8192.
- **Format:** PNG or TGA, with **16-bit height**.
- **Opacity:** goes into the base colour's alpha.

In the desktop app you choose a folder; in the browser the files come as a zip.

## Sprite sheets and flipbooks
See [Animation](Animation.md).

## Brushes
**File › Import brushes (.abr)** loads Photoshop brushes. See [Brushes and painting](Brushes-and-painting.md).

## When a model file changes (desktop app)
If a model you opened with **Import model** or **Load…** is saved again in another program (Blender, Maya…), Gouache Studio notices and asks **Update it here?**. After updating it offers to **bake again** with the last settings (3D Paint's *Bake mesh maps*, or the Bake tab), so masks and materials that use the mesh maps follow the new model. Tick **Always update and bake without asking** (also in *Preferences › Models*) to skip the questions. A changed **high-poly** is never updated without asking. The browser version can't watch files on your computer.

## Autosave
Every open document tab has its own recovery copy, not only the one you are working on. Saving or closing a tab removes its copy.


## Artwork fonts offline

The Text tool now includes Anton, Bebas Neue, Patrick Hand, Kalam, Libre Baskerville, Orbitron, Space Grotesk and Cormorant Garamond. These and the eight existing artwork families are bundled for offline desktop use. Each font's SIL Open Font License is shipped beside it; source links are recorded in assets/fonts/manifest.json.

16-bit PNG data maps retain their source sample values on import, including interlaced PNGs. Very large 16-bit colour images are checked against the renderer's allocation limits before decoding.

## The session is saved with the file (0.59)

A .gouache file also keeps your panel layout, the zoom and place of the view and the current tool, and brings them back when you open it. Preferences › Files has two switches: **Keep my panel layout, zoom and tool in the file when I save** and **Bring that layout back when I open a file that has one**.


## Unity HDRP and Godot materials (0.98.26)

- **Unity render pipeline:** the export window reads it from your project (URP, HDRP or Built-in); you can still change it. URP and Built-in get the Gouache looks. **HDRP** gets HDRP's own Lit materials, made by the Gouache script inside Unity: colour, mask map (metal, AO, smoothness), normal and emissive, and **Skin** uses HDRP's subsurface skin when the project has a *Skin* diffusion profile. Toon, Ink and the other drawn looks arrive as plain lit materials in HDRP for now. The materials go onto the model by themselves.
- **Godot:** with the model exported as **.glb** or **.fbx**, the model is set up to use the Gouache materials straight away (its import settings point each material to its `.tres`). An `.obj` keeps its own `.mtl`.
- **Your own presets** can pack every channel: Specular level, Glossiness, Scattering, Translucency, Fuzz, Specular colour, Scatter colour and your own channels are in the channel lists.

## The new looks in Unity, Godot and Unreal

The nine looks added in 0.94.1 (Hologram, Glass, Fur, Iridescent, Car paint, Cloth sheen, Wax / marble glow, Halftone cel and Ink toon) go to the engines with the Gouache shader, like the older looks. Each engine lights its own way, so it is a close match, not identical.

- **Unity (URP):** all nine, in the one `GouacheShaded` shader. Hologram and Glass are see-through materials. **Fur shows without its strand layers in Unity for now**: Unity's URP draws only one extra layer per material, so the ten fur layers in the shader are skipped. The Built-in pipeline gets Standard for these looks.
- **Godot 4:** all nine. Glass bends what is behind it (it reads the screen). Fur is a chain of ten materials (`<Set>_fur1`…`_fur10`). Halftone cel and Ink toon get an inked outline material.
- **Unreal:** all nine as master materials. Car paint uses Unreal's Clear Coat, Cloth sheen and Fur use Cloth shading, Wax uses Subsurface. **Fur is a fuzzy cloth look without strands** (a material can't grow strands in Unreal). Hologram and Glass are translucent.
- **Notes in Unreal's material graph (0.96.4):** every node that feeds the material carries a green note saying where it goes (Base Color, Emissive, World Position Offset…). If the setup script could not make a wire, a red note says exactly what to connect, and a box at the top left lists them all.
- **If something goes wrong in Unreal:** the setup script writes to the Output Log (Window › Output Log, filter *Gouache*). A line saying some wires could not be connected lists them: please send it.
- **The live link sets itself up:** the first send to a project adds the link. Unreal: Gouache also switches on the Python Editor Script Plugin and Editor Scripting Utilities; restart Unreal once. Godot: the link plug-in is switched on; reopen the project once. Unity: nothing to do. After that each send makes the materials and puts them on the model.

All of this was written without being able to run the real engines: please check it in yours and tell me what looks off.

## The File menu
The File menu keeps New, Close, Open, **Open recent ▸** (the last five Paint documents and 3D Paint projects, and All recent files…), Save and Save as on top, and groups the rest: **Import ▸** (models, images as layers, brushes, frames), **Export ▸** (images, PSD, textures for a game engine, the model with its UVs, sprite sheets, video, Turn canvas into a texture, Send to 3D Paint) and **Content and add-ons ▸**. The Welcome and Launch screens are in the **Help** menu.

## Roblox (0.96.4)
Pick **Roblox Studio** under **Send to** in the export window. Gouache writes the four maps of a Roblox *SurfaceAppearance* (`Name_Color` with transparency in its alpha, `Name_Normal`, `Name_Roughness`, `Name_Metalness`, at most 1024 px, which is Roblox's limit) and an FBX for Roblox Studio's 3D Importer.

**Live link:** click **Add the plug-in to Roblox Studio** once (it goes into Roblox Studio's local Plugins folder) and restart Studio. The Plugins tab then has a **Gouache** toolbar:
- **Get now** brings in the last send from Gouache.
- **Live link** brings in each new send by itself.

Each texture set becomes a MeshPart with its SurfaceAppearance, inside a model called `Gouache_<name>`. A new send replaces the old one where it stands. Roblox takes at most 20,000 triangles per part, so a bigger set is split into several parts with the same maps. Roblox asks once whether the plug-in may reach `127.0.0.1` (your own computer): allow it. The parts are made inside Studio, so publish the place (or *File › Save to Roblox*) to keep them.

## Sending things back to Gouache (0.96.4)
The desktop app listens on your own computer (port 47660) for Blender, Unity and Unreal:

| From | Where | What can be sent |
|---|---|---|
| Blender | 3D view sidebar (N) › **Gouache** tab (add-on 1.1: save it again from the export window) | **Send model** (optionally with its textures), **Send as high-poly (Bake)**, **Send textures as a material**, **Match Gouache's view to this one** |
| Unity | menu **Gouache** (added with the Unity link) | the selected model (with or without its material's textures), as a high-poly, or a material's textures |
| Unreal | main menu **Gouache** (added with the Unreal link) | the selected static mesh (Content Browser or level), with or without its textures, as a high-poly, or a material's textures |

- **A model** starts a 3D Paint project if none is open; otherwise it replaces the model and **keeps your painting** (like the model updater). In the Bake tab it becomes the low-poly.
- **A high-poly** goes to the Bake tab.
- **Textures** become a material layer and are kept in **Materials**. Packed maps (ARM/ORM) and Unreal's DirectX normals are handled.
- **The view from Blender** turns Gouache's 3D view to match. It lines up best with a model that was sent from Blender.
