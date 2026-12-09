# recipe-finder

A recipe website for Dan's own recipes. Food.com-style look, plus a pantry finder: tick the ingredients you have and see what you can cook now, or with 1 or 2 more ingredients. Status: brief (see `docs\brief.md`). Run command comes after the build.

## Milestone 1: storage prototype (current page)
Run: `npm run dev` in this folder, open the address it prints (localhost). Also `npm test`, `npm run build`.

Try it with a real photo:
1. Choose a photo (about 5 MB). It is shrunk in the browser to a JPEG at most 1200 px wide.
2. Add 30 recipes. 3. Reload page: the count and photo size are still there.
4. Export (downloads `recipe-finder-backup.json`). 5. Clear (tap twice). 6. Import that file: everything returns.
Try a wrong file in Import (a .txt or other JSON): it shows an error and changes nothing.

Files: `src\storage.ts` (IndexedDB), `src\photos.ts` (shrink), `src\backup.ts` (export/import). The starter's
`logic.ts` and its test are left over and are removed in milestone 8.
