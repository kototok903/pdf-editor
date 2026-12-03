# TODO List

Remove items from this list when they're done.

- Place dropped images at the exact dropped page position instead of using current-page paste placement.
- Add more fonts.
  - Add Libron (I like it).
- Add bold, italic, and possibly other text settings.
- Override the right-click menu on overlays with contextual configuration actions.
- Add hotkeys for selecting tools.
- Unify hotkey system (maybe).
- Add small screen / mobile support.
- Secondary bar with per-tool actions.
- Add forms tool (add an ability to create inputs, text areas, selects, radios, and checkboxes).
- Add basic form font mapping from PDF field appearance fonts to bundled substitutes.
- Edit existing text in PDF (difficult).
- Add layer actions such as hide, lock, delete, and bulk actions.
- Add app-shell offline mode with service worker/PWA support (offline support).
- Allow selecting and moving/deleting multiple overlays.
- Repeat element on every page (for watermark creation).
- Add workspace and sidebars virtualization.
- Add overlay transparency.
- Add an ability to display one overlay on every page (e.g., useful for watermarks).
- Add operations on PDF file: merge (add pages from another PDF to current project), reorder pages, remove pages, export only certain pages.
- Add Duplicate project button to project menu.
- Performance optimizations (memoization, rendering, splitting big hooks and components).
- Add draw tool (vector drawing, where each line is an object) + eraser that deletes a line object when touches it.
- Add highlighter tool (it should both work with text selection and with free movement highlighting like draw tool). Should be eraseable with the same eraser as draw tool (and maybe should be a type of the draw tool).
- Make PDF renderer replaceable (to an extent), then migrate to PDFium + wasm (maybe, difficult).
- Add PDF annotations support (in some way).
- Add export UI option that finalizes form fields (burns them into PDF contents).
- Update PDF zoom: make the zoom level an input to allow granular zoom levels + a dropdown on the side with the preset zoom level options, Fit to page, Fit to width, maybe Marquee zoom; make touchpad zoom and Cmd+=/- use our internal PDF zoom instead of browser zoom.
- Bug: Pages Edited doesn't account for form field edits.
- Add project viewing modes: viewer mode (no editing tools available, maybe only highlighting), editor mode (all tools available). Purely UI / quality of life thing.
- Add redact tool (works like highlight/whiteout, but it should actually delete the redacted text from the PDF file when exported).
- Add advanced Compress PDF option (let user choose quality, DPIs, greyscale checkbox, etc.).
- Edit filename as a part of metadata.
- Add in-progress toast on export start, dismiss it on export success/failure.
- Add OCR support.
- Add an ability to upload / add pages in image formats (JPG, PNG, etc.), basically convert images to PDF.
