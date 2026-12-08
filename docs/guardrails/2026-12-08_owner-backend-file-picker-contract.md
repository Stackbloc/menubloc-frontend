# Owner Backend File Picker Contract

**Established:** 2026-12-08 (Andre). **Scope:** every file picker under `src/pages/owner` (routes `/owner/*`).
**Status:** mandatory. Changes need Andre's explicit approval.

## Rules

1. **Multiple selection is the default.** Single selection only where the operation takes exactly one file.
2. **A new pick appends.** It never replaces what is already selected.
3. **Each file can be removed** before submission.
4. **Nothing is dropped or overwritten silently.** A file that is not added (same file twice, over a limit, repeated name where the name is the key) or not uploaded is named on screen. A failed file stays selected.
5. **Photos and documents have separate pickers.** Never one `accept` list with both: on phones it opens the Files app instead of the photo library.
6. **Use `src/components/files/OwnerFilePicker.jsx`.** Its rules are in `src/lib/ownerFileSelection.js`.
7. **Servers must not treat two different files as one** (compare content, not only name and size).

## Registered exceptions

Raw inputs are listed with reasons in `test/ownerFilePickerContract.test.js` (`RAW_INPUTS`).

| Screen | Selection | Why |
|---|---|---|
| Menu Manager upload, Photo Bot, Agent 000 attach | multiple | Existing controls that already meet the rules above |
| Knowledge document "New version" | single | A version is one file |
| Hours mini screenshot | single | One reading per screenshot |
| Deal video, billboard graphic, window panel photo, ad creative | single | One slot |
| Video Manager upload, deal video, replace, thumbnail | single | One record, one file. Video upload is also covered by the Video Upload System Protection Contract |

Attach in Agent 000 sends files as soon as they are picked, so there is no pre-submission list.
Menu Manager upload ignores an exact re-pick (same name, size and modified time) without a message.

## Server limits

Menubot 25 MB per file (sent one per request). Knowledge library and Training Lab 50 files per batch.
Agent 000 conversation 10 files. Photo Bot upload 10 MB per photo. Menu upload 100 MB per file.

## Checks

`npm run test:file-picker-contract` (also part of `npm test`). Run it before any change to an Owner page with a file input.
