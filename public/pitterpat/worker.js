const asked = new URL(import.meta.url).searchParams;
const ours = /^(\.|\/pitterpat)\/pitterpat-web-[0-9a-f]+(_bg)?\.(js|wasm)$/;
const [js, wasm] = ["js", "wasm"].map((kind) => asked.get(kind));
if (!ours.test(js) || !ours.test(wasm))
  throw new Error("this is not one of Pitterpat's own files");
const { default: start } = await import(js);
await start({ module_or_path: wasm });
