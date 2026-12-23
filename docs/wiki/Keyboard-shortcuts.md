# Keyboard shortcuts

**Help › Search commands** (**Ctrl+Shift+P**) searches tools, filters and menu actions. Choose a result, or use the arrow keys and Enter. Results show your current shortcuts. **Ctrl+Q** clears the active layer's contents without deleting the layer.

**Shift+B** swaps the last two brush presets used, including their individual session sizes.

To change temporary colour picking in **3D Paint**, find **3D Paint: pick colour (hold)** under **Brush and colour**. The default is **Alt**; a letter, combination, or modifier on its own can be assigned. Hold it over the model to sample, then release to resume painting. Alt navigation and 2D Alt-click picking keep their usual controls. Remove the binding with **×** to disable the hold key.

All of these can be changed in **Edit › Keyboard shortcuts…**. The commands are sorted into **categories** (Painting tools, Selection tools, Other tools, Brush and colour, Files, Edit and history, Layers, Selections, Adjustments, Filters, View and 3D, Panels and workspaces…): pick one on the left, or **search** all of them. Click a command's key, then press the new one (Esc cancels). **×** removes a key and **↺** puts the default back. Keys you changed are highlighted. If the key is already used by another command, you're asked first: **Use it here** moves it (the other command is left without a key). Keys used twice are marked ⚠. **Photoshop keys** sets the keys that differ from Photoshop's (for example Hue/Saturation on Ctrl+U), **Save to file…** and **Load from file…** keep and share your key sets, and **Reset all** goes back to the defaults. The menus and the hint line at the bottom of the canvas always show your keys; **View › Shortcut hints** hides that line.

![Keyboard shortcuts.](images/keyboard-shortcuts.png)
*Edit › Keyboard shortcuts.*

## Tools

**Tap a tool shortcut** to select it. **Hold its shortcut** (about a quarter second, or use the tool while its key is down) to use it temporarily; releasing the key returns to the previous tool. Another tapped tool or a toolbar choice takes over permanently. This also works with reassigned keys and popped-out windows. Switching tools finishes a current stroke or transform without losing its pixels. Text fields and modal dialogs retain their normal input.

In 3D Paint, **M** returns to Material Lit, **S** selects Smudge, and **C** cycles viewport channels. Hold **Ctrl** and left-drag with the Paint brush over painted areas to smooth them. Hold **Shift+S** to move a stencil. Use Polygon fill or the mask toolbar’s Box and Lasso for selections on the model.
| Key | Tool |
|---|---|
| Shift+B | Swap the last two brush presets, including their session sizes |
| 1 | Paint brush |
| E | Eraser |
| S | Blend (smudge) |
| J | Healing brush (Spot or Healing; Alt+click sets the source) |
| Y | Clone stamp (Alt+click sets the source) |
| C (Bake tab) | Step through the baked maps on the model (Shift+C backwards) |
| O | Dodge / Burn (Shift+O switches between them) |
| G | Fill tools: gradient, paint bucket, gradient bucket (Shift+G cycles) |
| V | Move |
| M | Paint: Marquee (Shift+M switches rectangle / ellipse). 3D Paint and Bake: Material Lit. |
| Shift+L | Lasso: switch freehand / polygon (the Lasso has no key of its own now; give it one in Edit › Keyboard shortcuts) |
| W | Magic wand |
| C | Crop |
| K | Cage |
| T | Text |
| U | Shape |
| I, or hold Alt | Eyedropper |
| H, or hold Space | Hand (pan) |

## Brush and colour
| Key | Action |
|---|---|
| [ and ] | Smaller / larger brush |
| X | Swap foreground and background colours |
| D | Default colours (black and white) |
| L (or Shift+X) | Left–right symmetry on / off (in 3D Paint: Mirror X) |
| [ / ] (hold) | Brush smaller / bigger; holding resizes faster and faster |
| Ctrl + drag (3D Paint) | Smooth and blend the paint under the brush |
| Shift (while painting inside a cage) | Follow the cage's lines |
| Alt+Backspace (Alt+Del) | Fill with foreground colour (on the active layer or inside the selection) |
| Backspace / Del | Delete the selected layers; with a selection active, clear the selection's contents. In Animation and the Brush tab it clears the frame or sketch |

## Edit and file
| Key | Action |
|---|---|
| Ctrl+Z / Ctrl+Shift+Z (or Ctrl+Y) | Undo / redo |
| Ctrl+X, Ctrl+C, Ctrl+V | Cut, copy, paste |
| Ctrl+Shift+C | Copy merged (everything visible) |
| Ctrl+T | Free transform (Enter applies, Esc cancels) |
| Ctrl+K | Preferences |
| Ctrl+N (or Ctrl+Alt+N) | New document |
| Ctrl+O | Open |
| Ctrl+S / Ctrl+Shift+S | Save / Save as (.gouache) |
| Ctrl+Shift+E | Export an image |
| Ctrl+Shift+R | Reload the app (asks first if something is unsaved) |
| Ctrl+Tab / Ctrl+Shift+Tab | Next / previous document tab |
| Ctrl+W | Close the document (asks to save first) |

## Layers
| Key | Action |
|---|---|
| Ctrl+Shift+N | New layer |
| Ctrl+J | Duplicate the layer (with a selection: layer via copy) |
| Ctrl+Shift+J | Layer via cut (with a selection) |
| Ctrl+G / Ctrl+Shift+G | Group / ungroup |
| Ctrl+E | Merge down (or merge the selected layers) |
| Ctrl+click a thumbnail | Select that layer's pixels |

## Selections
| Key | Action |
|---|---|
| Ctrl+A | Select all |
| Ctrl+D / Ctrl+Shift+D | Deselect / reselect |
| Ctrl+Shift+I | Invert the selection |
| Q | (Quick mask is switched off for now) |
| Shift / Alt / Shift+Alt as you start selecting | Add / subtract / intersect |
| Arrow keys (selection tools) | Nudge the selection 1 px (Shift: 10 px) |

## Adjustments
| Key | Action |
|---|---|
| Ctrl+U | Color adjustments |
| Ctrl+L | Levels |
| Ctrl+M | Curves |
| Ctrl+I | Invert |
| Ctrl+Shift+U | Desaturate |

## View
| Key | Action |
|---|---|
| Ctrl+0 / Ctrl+1 | Fit on screen / actual pixels |
| Ctrl+R | Rulers |
| Ctrl+; / Alt+Ctrl+; | Show guides / lock guides |
| Hold Ctrl, Alt or Shift | Shortcut helper: shows what that key does |
| Shift+T | Tile mode |
| F3 | 3D view |
| F | Flat cage view (F or Esc to go back) |
| Shift+Alt+1…9 | Switch maps (Maps panel order) |
| Alt+2…6 | Channels: RGB, red, green, blue, alpha |

## Move tool and transforms
| Key | Action |
|---|---|
| Arrow keys | Nudge 1 px (Shift: 10 px) |
| Enter / Esc | Apply / cancel a transform or crop |

## Animation mode
| Key | Action |
|---|---|
| , and . | Previous / next frame |
| Enter | Play / stop |

## Added in 0.28
- **F1**: the user guide (Help menu)
- **C / Shift+C** in 3D Paint: next/previous channel view, including unlit Base colour and the final Normal map; the brush's edited channel stays unchanged.
- **B / Shift+B** in 3D Paint: next/previous baked mesh map; **Esc** goes back to the material. In 2D Paint, B is still Brush and Shift+B swaps the last two presets.
- **M** in 3D Paint: return to Lit material shading from channel, baked-map or mask inspection.
- Animation: **Ctrl+Shift+D** or **Ctrl+F** (new blank frame), **Ctrl+C / X / V** on frames picked with Shift+click, **Shift+D**, **Delete**, **,** and **.**, **Space**, **Ctrl+Shift+Left/Right** (see [Animation](Animation.md#frame-shortcuts))
- **Alt+click** a tick box in a list: only that one; Alt+click it again: everything else

- **F:** toggle canvas-only view; **Escape** or **Tab** restores panels. **Shift+F** toggles Flat cage view, or frames the model in 3D Paint.
- **Alt:** show the eyedropper cursor temporarily; release it to return to the brush.
- **[ / ]:** shrink/grow the active brush, including Liquify.

## Added in 0.53 (3D Paint, like Substance Painter)
- **Ctrl + right drag** on the model: brush size and hardness. **Ctrl + middle drag**: flow and rotation. **Ctrl + left drag**: smooth the paint.
- **S + drag** (left turns, middle moves, right scales) the stencil; **Shift+S** snaps the turn; **N** (held) ignores the stencil.
- **F1** 3D + 2D, **F2** 3D only, **F3** 2D only, **F4** swap sides, **F5** perspective, **F6** orthographic (in 3D Paint; the user guide stays in the Help menu there).
- **Shift+W** toggles wireframe overlay in the 3D view. **F2** renames the selected layer; in 3D Paint, focus its row in Layers first so F2 keeps its 3D-only layout shortcut elsewhere.

**Zoom tool (0.58).** Click to zoom in (Shift: out), or drag right to zoom in and left to zoom out.

## Slider controls

Hold **Ctrl** while dragging a slider to snap to increments of **5**. Keep Ctrl held and use the **mouse wheel** to change the snapping increment by 5 (**5 → 10 → 15**), including while you are still dragging. An indicator shows the active increment. The slider value stays in place until you move it; releasing Ctrl restores your saved starting increment. Hold **Shift** while dragging for one-tenth speed and finer adjustments. You can change modifiers during a drag. Set the Ctrl increment in **Edit > Preferences > Painting > Slider controls**. Increments use displayed units: five percentage points, five degrees or five pixels.

- **M** (3D Paint and Bake tab): back to the lit material view (out of channel, mesh-map and mask views), like Substance Painter.
- **Delete** (3D view): removes the selected light of the light rig, or the selected point of a 3D gradient.
