// The camera model is large, so it is fetched on first use and then kept by sw.js for offline use.
const at = (file) => new URL("./vision/" + file, document.baseURI).href;
const has = async (...files) => {
  try {
    return (await Promise.all(files.map((file) => caches.match(at(file))))).every(Boolean);
  } catch {
    return false;
  }
};
export const hasCamera = () => has("vision.js", "pose.task");
export const hasPack = () => has("vision.js", "pose.task", "embed.tflite");
export async function savePack() {
  if (!navigator.serviceWorker?.controller) throw Error("no worker");
  const { FilesetResolver } = await import("./vision/vision.js");
  const files = await FilesetResolver.forVisionTasks(new URL("./vision", document.baseURI).href);
  for (const url of [at("vision.js"), files.wasmLoaderPath, files.wasmBinaryPath, at("pose.task"), at("embed.tflite")]) {
    const r = await fetch(url);
    if (!r.ok) throw Error(url);
    await r.arrayBuffer();
  }
  if (!(await hasPack())) throw Error("not kept");
}
