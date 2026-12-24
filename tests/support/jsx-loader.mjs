// Lets node --test import app modules that pull in .jsx files. Transforms only; changes no behaviour.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { transform } from "esbuild";
export async function load(url, context, nextLoad) {
  if (!url.endsWith(".jsx")) return nextLoad(url, context);
  const { code } = await transform(await readFile(fileURLToPath(url), "utf8"), { loader: "jsx", jsx: "automatic", format: "esm" });
  return { format: "module", source: code, shortCircuit: true };
}
