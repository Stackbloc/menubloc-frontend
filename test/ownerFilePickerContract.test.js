/**
 * Owner Backend File Picker Contract.
 * docs/guardrails/2026-12-08_owner-backend-file-picker-contract.md
 *
 * A new or changed file input in src/pages/owner fails this test until it either uses the shared
 * OwnerFilePicker or is registered below with the reason.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { addFiles, splitAccept } from "../src/lib/ownerFileSelection.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OWNER = path.join(ROOT, "src/pages/owner");
// R-049: the Photo Bot workspace moved to a shared component (Owner Control Center and operator panel); it stays covered.
const PHOTO_BOT = path.join(ROOT, "src/components/photoBot");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

// Raw <input type="file"> allowed per page: [multiple, single].
const RAW_INPUTS = {
  "OwnerMenuCreateWorkspace.jsx": [2, 0], // photos + PDF, own append/remove list
  "photoBot/PhotoBotWorkspace.jsx": [1, 0], // own button; appends by file name (moved from OwnerPhotoBot.jsx, R-049)
  "OwnerTeach.jsx": [2, 0], // attach photos / attach files, sent on pick
  "OwnerKnowledgeLibrary.jsx": [0, 1], // new version of one document
  "OwnerHoursMini.jsx": [0, 1], // one screenshot per hours reading
  "OwnerRestaurantDealsPanel.jsx": [0, 1], // one video per deal
  "OwnerProfileBillboardsPanel.jsx": [0, 2], // one graphic per billboard / panel
  "ads/OwnerAdsPage.jsx": [0, 1], // one image per creative slot
  "OwnerVideoCuration.jsx": [0, 4], // one video / deal video / replacement / thumbnail
};

const SHARED_PICKER_PAGES = [
  "OwnerKnowledgeBot.jsx",
  "OwnerKnowledgeLibrary.jsx",
  "OwnerTrainingLab.jsx",
  "OwnerTeach.jsx",
  "OwnerMenuEditorPage.jsx",
];

function pages(dir = OWNER) {
  if (dir === OWNER) return [...scan(OWNER), ...scan(PHOTO_BOT)];
  return scan(dir);
}

function scan(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name === "__tests__") return [];
    const full = path.join(dir, e.name);
    return e.isDirectory() ? scan(full) : /\.jsx?$/.test(e.name) ? [full] : [];
  });
}

const rawInputs = (src) =>
  (src.match(/<input\b[\s\S]*?\/>/g) || []).filter((tag) => /type=(\{\s*)?["']file["']/.test(tag));

test("every Owner Backend file input is the shared picker or a registered exception", () => {
  const found = {};
  for (const full of pages()) {
    const tags = rawInputs(fs.readFileSync(full, "utf8"));
    if (!tags.length) continue;
    const multiple = tags.filter((t) => /\smultiple\b(?!=\{false)/.test(t)).length;
    const key = full.startsWith(PHOTO_BOT) ? `photoBot/${path.basename(full)}` : path.relative(OWNER, full).split(path.sep).join("/");
    found[key] = [multiple, tags.length - multiple];
  }
  assert.deepEqual(found, RAW_INPUTS);
});

test("multi-file screens use the shared picker, never in single mode", () => {
  for (const name of SHARED_PICKER_PAGES) {
    const tags = read(`src/pages/owner/${name}`).match(/<OwnerFilePicker\b[\s\S]*?\/>/g) || [];
    assert.ok(tags.length, `${name} must use OwnerFilePicker`);
    for (const tag of tags) assert.doesNotMatch(tag, /\ssingle\b/, name);
  }
});

test("no page replaces the selection with the latest pick", () => {
  for (const full of pages()) {
    assert.doesNotMatch(
      fs.readFileSync(full, "utf8"),
      /set\w*Files\(\s*(\[\.\.\.|Array\.from\()\s*(e|event)\.target\.files/,
      full
    );
  }
});

test("raw multi-file inputs never mix photos and documents", () => {
  for (const full of pages()) {
    for (const tag of rawInputs(fs.readFileSync(full, "utf8")).filter((t) => /\smultiple\b/.test(t))) {
      const accept = tag.match(/accept="([^"]*)"/)?.[1];
      const { photos, documents } = splitAccept(accept);
      assert.ok(!(photos && documents), `${full}: ${accept}`);
    }
  }
});

test("shared picker keeps multiple on by default and resets the input", () => {
  const src = read("src/components/files/OwnerFilePicker.jsx");
  assert.match(src, /single = false/);
  assert.match(src, /multiple=\{!single\}/);
  assert.match(src, /event\.target\.value = ""/);
  assert.match(src, /aria-label=\{`Remove \$\{f\.name\}`\}/);
});

const f = (name, size = 1, lastModified = 1) => ({ name, size, lastModified });

test("a second pick appends; same name with different content is kept", () => {
  const first = addFiles([], [f("a.jpg"), f("b.jpg")]).files;
  const out = addFiles(first, [f("c.pdf"), f("a.jpg", 2)]);
  assert.deepEqual(out.files.map((x) => x.name), ["a.jpg", "b.jpg", "c.pdf", "a.jpg"]);
  assert.deepEqual(out.duplicates, []);
});

test("anything not added is reported by name", () => {
  const out = addFiles([f("a")], [f("a"), f("b"), f("c")], { maxFiles: 2 });
  assert.deepEqual(out.files.map((x) => x.name), ["a", "b"]);
  assert.deepEqual(out.duplicates, ["a"]);
  assert.deepEqual(out.overLimit, ["c"]);
});

test("mixed accept lists are split into photos and documents", () => {
  assert.deepEqual(splitAccept("image/*,.pdf,.txt"), { photos: "image/*", documents: ".pdf,.txt" });
});

test("a failed or in-flight Menubot upload never drops newer picks", () => {
  assert.match(read("src/pages/owner/OwnerKnowledgeBot.jsx"), /setFiles\(\(prev\) => prev\.filter\(\(f\) => !saved\.has\(f\)\)\)/);
});

/* ── Menu uploads, every role (File Picker Contract, extended 2026-12-11) ───────────────── */

// Every screen that uploads a menu, and the shared piece it must use.
const MENU_UPLOAD_SCREENS = {
  "src/pages/MenuCapturePage.jsx": /<MenuPagePicker\b/, // diners
  "src/pages/PdfUploadPage.jsx": /<MenuPagePicker\b[\s\S]*<SelectedFileList\b|<SelectedFileList\b[\s\S]*<MenuPagePicker\b/, // restaurant signup, operator
  "src/pages/SpreadsheetUploadPage.jsx": /<SelectedFileList\b/,
  "src/pages/RestaurantProfile.jsx": /<OwnerFilePicker\b/,
  "src/pages/operator/OperatorMenuCameraUpload.jsx": /<SelectedFileList\b/,
  "src/pages/owner/OwnerMenuCreateWorkspace.jsx": /<SelectedFileList\b/,
  "src/pages/owner/OwnerMenuEditorPage.jsx": /<OwnerFilePicker\b/,
  "src/pages/owner/OwnerKnowledgeBot.jsx": /<OwnerFilePicker\b/, // Menubot
  "src/pages/owner/OwnerRestaurantMenu.jsx": /<OwnerFilePicker\b/, // Restaurant menu screen (2026-12-28)
};

const MENU_UPLOAD_CALL =
  /submitOwnerMenuFilePdf\(|uploadMenuCameraPage\(|\/uploads\/menu-session\/|capture-session\/[^`"']*\/page|\/menu-upload\/(pdf|spreadsheet)|\/menus\/parse-file/;

function sources(dir) {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) return e.name === "__tests__" ? [] : sources(rel);
    return /\.jsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [rel] : [];
  });
}

test("a new menu upload screen must be registered here", () => {
  for (const rel of [...sources("src/pages"), ...sources("src/components")]) {
    if (MENU_UPLOAD_CALL.test(read(rel))) assert.ok(MENU_UPLOAD_SCREENS[rel], `${rel} uploads a menu but is not registered`);
  }
});

test("every menu upload screen uses the shared picker pieces", () => {
  for (const [rel, piece] of Object.entries(MENU_UPLOAD_SCREENS)) assert.match(read(rel), piece, rel);
});

test("no menu upload screen takes a single file or forces the camera", () => {
  for (const rel of Object.keys(MENU_UPLOAD_SCREENS)) {
    const tags = rawInputs(read(rel)).filter((t) => !/onRestaurantInfoChange|setNewFile/.test(t));
    for (const tag of tags) {
      assert.match(tag, /\smultiple\b/, `${rel}: ${tag}`);
      assert.doesNotMatch(tag, /\scapture=/, `${rel}: ${tag}`);
    }
  }
});
