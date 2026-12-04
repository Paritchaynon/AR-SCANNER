# AR-SCANNER
## Developer mode

Run `npm run dev` and open `/AR-SCANNER/?dev` on the local server. Choose a phone width and character, then press **Simulate scan**. Close the card to replay, or reset the preview at any time. The preview uses the scanner's reveal sequence without opening a camera.

## Character content

Each entry in `src/config/character_database.json` links a stable target ID and zero-based index to its portrait, localized information, and optional 3D model. The same ID selects the matching entries in both locale files. When adding a scan image, recompile `public/targets.mind` with the existing images in their original order and update the matching index.

Store portraits under `src/assets` and set the entry's image path. Put a character's GLB under `public/models`, then set its `model` to a path such as `models/botan.glb` and `scale` to a value such as `0.2 0.2 0.2`. The model appears on its scan anchor while tracked and in the character viewer. Use `null` for `model` until the matching GLB is available. Developer Mode reports whether the selected character has a model assigned.

Edit the matching target ID in `src/locales/th/translation.json` and `src/locales/en/translation.json` for localized names, story, concept, inspiration and color meaning. Missing fields fall back to the catalog.
