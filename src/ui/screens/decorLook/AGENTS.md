# Odo’s curio stands

- `decorLook.ts` owns the village’s `decor` action. Inspect the piece already on the stand. Only **Talk to Odo** calls `askAbout` and starts the walk. Leave the purchase and the stash in the trade window. Close the view if the stand changes stock.
- `decorLookSheet.ts` shares the price tag with the Curios tab. Keep the card and the camera framing together. The bounds must cover the piece alone, since the paper tag sits well below a small piece on a stand. Keep the camera clear of the staged view’s 30 cm near plane.
- `npm run lab -- decor --shop` covers inspection, resizing, leaving and buying. `npm run lab -- ui --states decorLook,decorLookTouch` shows the Silver Snuff Box.
