/**
 * Owner Backend File Picker Contract — selection rules (pure, no React).
 * docs/guardrails/2026-12-08_owner-backend-file-picker-contract.md
 */

/** Two picks are the same file only when name, size and modified time all match. */
export function fileKey(file) {
  return `${file.name}::${file.size}::${file.lastModified}`;
}

/**
 * Append a new pick to what is already selected. Never replaces. Anything not added is
 * returned by name so the screen can say so.
 */
export function addFiles(existing, incoming, { keyOf = fileKey, maxFiles = Infinity } = {}) {
  const files = [...existing];
  const seen = new Set(files.map(keyOf));
  const duplicates = [];
  const overLimit = [];
  for (const file of Array.from(incoming || [])) {
    const key = keyOf(file);
    if (seen.has(key)) duplicates.push(file.name);
    else if (files.length >= maxFiles) overLimit.push(file.name);
    else {
      seen.add(key);
      files.push(file);
    }
  }
  return { files, duplicates, overLimit };
}

/** Menu page order: move one file from one position to another. Out-of-range moves change nothing. */
export function moveFile(files, from, to) {
  if (from === to || from < 0 || to < 0 || from >= files.length || to >= files.length) return files;
  const next = [...files];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

const IMAGE_ACCEPT = /^(image\/.+|\.(jpe?g|png|webp|gif|heic|heif))$/i;

/**
 * Photos and documents must not share one accept list: on phones a mixed list opens the
 * Files app instead of the photo library (Andre, 2026-09-05).
 */
export function splitAccept(accept) {
  const parts = String(accept || "").split(",").map((p) => p.trim()).filter(Boolean);
  const images = parts.filter((p) => IMAGE_ACCEPT.test(p));
  const documents = parts.filter((p) => !IMAGE_ACCEPT.test(p));
  return { photos: images.join(","), documents: documents.join(",") };
}
