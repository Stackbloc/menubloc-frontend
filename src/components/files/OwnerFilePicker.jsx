import React, { useState } from "react";
import { addFiles, fileKey, splitAccept } from "../../lib/ownerFileSelection.js";

/**
 * The one file picker for the Owner Backend.
 * docs/guardrails/2026-12-08_owner-backend-file-picker-contract.md
 *
 * Multiple selection is the default. Pass `single` only when the operation takes exactly one file.
 * `files` + `onChange(nextFiles)` hold the selection; each pick appends.
 */

const noteStyle = { fontSize: 12, color: "#6b7280", marginTop: 6 };
const linkStyle = { border: "none", background: "transparent", padding: 0, marginLeft: 8, color: "#b42318", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" };

const sizeText = (bytes) => (bytes > 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

export function SelectedFileList({ files, onRemove, disabled }) {
  if (!files.length) return null;
  return (
    <div style={{ marginTop: 8 }} data-testid="owner-file-list">
      <div style={noteStyle}>{files.length} file{files.length === 1 ? "" : "s"} selected</div>
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {files.map((f, i) => (
          <li key={`${fileKey(f)}-${i}`} style={{ fontSize: 12, marginTop: 4, overflowWrap: "anywhere" }}>
            {f.name} <span style={{ color: "#6b7280" }}>· {sizeText(f.size)}</span>
            <button type="button" aria-label={`Remove ${f.name}`} disabled={disabled} style={linkStyle} onClick={() => onRemove(i)}>
              Remove
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function OwnerFilePicker({ files, onChange, accept, single = false, maxFiles, disabled = false, showList = true, label = "Files" }) {
  const [notice, setNotice] = useState("");
  const { photos, documents } = splitAccept(accept);
  const inputs = photos && documents
    ? [{ kind: "photos", title: "Photos", accept: photos }, { kind: "documents", title: "PDFs and documents", accept: documents }]
    : [{ kind: photos ? "photos" : "documents", title: "", accept }];

  const pick = (event) => {
    const picked = Array.from(event.target.files || []);
    event.target.value = ""; // lets the next pick open fresh, including the same file again
    if (!picked.length) return;
    if (single) {
      setNotice("");
      onChange([picked[0]]);
      return;
    }
    const result = addFiles(files, picked, { maxFiles });
    const notes = [];
    if (result.duplicates.length) notes.push(`Already selected: ${result.duplicates.join(", ")}.`);
    if (result.overLimit.length) notes.push(`Not added (limit ${maxFiles} files): ${result.overLimit.join(", ")}.`);
    setNotice(notes.join(" "));
    onChange(result.files);
  };

  return (
    <div>
      {inputs.map((input) => (
        <div key={input.kind} style={{ marginBottom: inputs.length > 1 ? 6 : 0 }}>
          {input.title ? <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 2 }}>{input.title}</div> : null}
          <input
            type="file"
            multiple={!single}
            accept={input.accept}
            disabled={disabled}
            aria-label={input.title ? `${label}: ${input.title}` : label}
            onChange={pick}
          />
        </div>
      ))}
      {notice ? <div role="status" style={{ ...noteStyle, color: "#9a6700" }}>{notice}</div> : null}
      {showList ? (
        <SelectedFileList files={files} disabled={disabled} onRemove={(i) => { setNotice(""); onChange(files.filter((_, j) => j !== i)); }} />
      ) : null}
    </div>
  );
}
