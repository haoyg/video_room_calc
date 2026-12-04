# HTML Structure & CSS Organization

Administration buttons use Momentum accent blue for sign in, form submission
and resource publication. Secondary actions use the existing surface,
outline and accent text tokens. Navigation stays neutral with an accent
selection marker. These overrides are scoped to `.resource-admin` and do
not change the public editor's buttons.

The resource administration page at `admin/index.html` loads the same
Momentum tokens, `style.css` and `js/theme.js` as the editor. Buttons use
the existing `.button` class. Its own stylesheet contains page layout only
and uses existing theme tokens for its panel. Keep this page aligned with
the editor rather than introducing a separate visual theme.
The administration language selector supports Simplified Chinese and English.
It remembers `vrdAdminLanguage` locally and otherwise follows the browser
language. Translation covers form labels, draft summaries, previews and known
API errors. User entered device names, specifications and URLs are preserved.
The editor itself is not translated by this administration module.

The device form supports cameras, video endpoints, microphones, speakers and
displays. A type filter is available in the equipment list. Camera-specific
fields are shown only for cameras and explicitly camera-equipped endpoints.
Type is locked when editing an existing device; IDs and prior records remain
compatible. Device-wide management replaces the separate camera navigation.

The local resource administration shell (`admin/shell.js`) provides six views:
overview, cameras, images, releases, activity and settings. It reuses Momentum
tokens and the editor controls. Camera rows support search, brand and status
filters, sorting, paging, selection and archive/restore. Camera forms are a
separate view with an unsaved change prompt. Previews use a dialog shared by
drafts and historical versions. Images are references on camera revisions,
not a standalone upload library. Replace them through the camera editor.
Settings expose actual local configuration plus a theme preference. No
account roles, billing or public website settings are added by this shell.

The editor has its own language selector, `vrcLanguage`, and optional
presentation module `js/uiLanguage.js`. It translates matching UI text,
tooltips and placeholders without changing input values, device records or
saved data. English and Simplified Chinese share the same controls and
theme. Select values remain stable while option labels are translated.
Options without explicit values receive their original text as the value.
Camera framing captions and common native alerts are translated. Additional
strings are maintained in `js/uiLanguageExtra.js`. Device model names, user
text and unmapped technical help retain their original language. The
catalogue is incremental, not yet a verified complete translation. Language
preference is stored locally and follows the browser on first use.

A reference for the page structure of `RoomCalculator.html` and the
layout / styling conventions in `style.css`.

This file is a **lazy-loaded reference** — it is intentionally NOT in
the always-applied workspace rules. Open it on demand when working on
the dialog/sidebar/canvas layout, adding a new dialog, or changing
responsive behavior.

The HTML and CSS rarely change shape; when you do touch them, prefer
reading the actual source files (`RoomCalculator.html`, `style.css`)
which are always the source of truth — this file is just a quick map.

---

## Main Layout (Three-Column)

```
┌─────────────────────────────────────────────────────────┐
│                    ContainerHeader                       │  <- Fixed top bar
├──────────────┬─────────────────────────┬────────────────┤
│   sidebar    │   ContainerRoomSvg      │                │
│              │   ┌─controlButtons─┐    │                │
│  Room Tab    │   │ [cam][mic][dsp]│    │                │
│  Equipment   │   └────────────────┘    │                │
│  Details     │   ┌─scroll-container─┐  │                │
│              │   │                   │  │                │
│              │   │   Canvas (Konva) │  │                │
│              │   │                   │  │                │
│              │   └───────────────────┘  │                │
└──────────────┴─────────────────────────┴────────────────┘
```

## Key HTML Element IDs

| ID | Purpose |
|----|---------|
| `ContainerHeader` | Top navigation bar |
| `sidebar` | Left panel with tabs |
| `ContainerRoomSvg` | Canvas container |
| `canvasDiv` | Konva stage mount point |
| `scroll-container` | Scrollable canvas wrapper |
| `controlButtons` | Toolbar above canvas (incl. `btnWallBuilder` — Wall Builder toggle, `icon-pen-bold`) |

## Sidebar Tabs (2026-07 redesign)

Main tabs (`openTab()`): **Room** (`defaultOpenTab` → `#Room`),
**Equipment** (`tabEquipment` → `#Insert`), **Layers** (`tabLayers` →
`#Layers`), **Details** (`tabItem` → `#Item`).

**Room** carries the room-level sub-tabs (`openSubTab2()`, scoped to the
clicked bar's `.tabcontent`):

| Button id | Panel id | Contents |
|-----------|----------|----------|
| `subTabRoomSetup` | `RoomSetup` | name / unit / W×L×H / software / rotate / version / `#quickSetup` |
| `subTabDefaultWalls` | `DefaultWalls` | wall picker, material, acoustic, door location |
| `subTabRoomFloorPlan` | `BackgroundImage` | floor-plan upload, 2-point scale, opacity, move/delete |
| `detailsSettings` | `SettingDetails` | app settings, WD site, Custom Item export, storage |

**Details** (`#Item`) is a pure item inspector — NO sub-tab bar.
`#ItemDetails` keeps class `subtabcontent2` (styling + scroll hints)
and stays permanently `display:block`; `openSubTab2()` is scoped via
`closest('.tabcontent')` so Room sub-tab switching can never hide it.
Programmatic navigation: `tabItem.click()` alone opens the inspector;
room-level panels need `defaultOpenTab.click()` + the sub-tab button's
`.click()`. (`subTabItemDetails` no longer exists — do not reference.)

## Dialog Modals

| ID | Purpose |
|----|---------|
| `newRoomDialog` | New room / templates dialog |
| `dialogSave` | Save/export options |
| `dialogQuestions` | Help and documentation |
| `modalWorkspace` | Workspace Designer preview |
| `dialogQuickAdd` | Quick add search (spacebar) |

---

## Key CSS Classes

| Class | Purpose |
|-------|---------|
| `.ContainerHeader` | Fixed header bar |
| `.ContainerInputsFeedback` | Sidebar panel containers |
| `.tabcontent` | Tab panel content |
| `.subtabcontent` | Nested tab content |
| `.inputField` | Form field wrapper |
| `.button` | Primary button style |
| `.btn` | Icon button in toolbar |
| `.button-group` | Grouped toolbar buttons |
| `.flexItems` | Equipment menu items |
| `.dialog` | Modal dialog base |
| `.tooltip` | Hover tooltip |

## Momentum Design

The main page, FAQ, release notes and both editors use the stable Webex theme
tokens and typography from `assets/momentum-tokens.css`. The header's Theme
selector defaults to System and remembers the user's choice on this browser.
It uses Momentum's select pattern with an in-page listbox below the trigger.
`js/theme.js` applies the saved preference before the page paints and follows
`prefers-color-scheme` changes in System mode. The appearance preference is
stored separately from room files and survives the app's local data reset.
The room canvas, editor canvases and equipment thumbnails use light surfaces
to keep drawing colors and dark equipment artwork readable in either theme.
[Momentum color and theming](https://momentum.design/en/foundations/color/)

The app loads a local copy of Inter and the Momentum icon font. When updating
the icon package, copy the glyph mappings used by the HTML and JavaScript from
the same package version as `MomentumFontIcon.woff2`. Use `currentColor` for
monochrome interface icons so the surrounding control sets their color.
[Momentum icon catalog](https://momentum.design/en/tokens/icons/)

## Responsive Breakpoints

| Breakpoint | Changes |
|------------|---------|
| `max-width: 900px` | Sidebar overlays canvas and main header actions switch to icons |
| `max-width: 783px` | Full-screen dialogs |
| `max-width: 650px` | Hide the header title and compact the Theme and 3D View controls |
| `max-width: 405px` | iPhone SE specific adjustments |
