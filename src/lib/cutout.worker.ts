import * as ort from "onnxruntime-web/wasm";

// Model bir dəfə yüklənir (4,6 MB), sonra brauzerin keşindən gəlir. Şəkil heç yerə göndərilmir.
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = { wasm: "/cutout/ort.wasm" };
let session: Promise<ort.InferenceSession> | null = null;
const load = () => (session ??= ort.InferenceSession.create("/cutout/u2netp.onnx", { executionProviders: ["wasm"] }).catch((e) => { session = null; throw e; }));

self.onmessage = async ({ data }: MessageEvent<{ id: number; input: Float32Array }>) => {
  try {
    const s = await load();
    const out = await s.run({ [s.inputNames[0]]: new ort.Tensor("float32", data.input, [1, 3, 320, 320]) });
    self.postMessage({ id: data.id, mask: out[s.outputNames[0]].data });
  } catch (e) { self.postMessage({ id: data.id, error: String(e) }); }
};
