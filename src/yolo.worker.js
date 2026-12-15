import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm';
import { detections, SIZE } from './yolo.js';

let session, debug;
self.onmessage = async ({ data }) => {
  try {
    if (data.model) {
      debug = data.debug;
      env.wasm.numThreads = 1;
      env.wasm.wasmPaths = { wasm: data.wasm, mjs: data.mjs };
      session = await InferenceSession.create(data.model, { executionProviders: ['wasm'] });
      self.postMessage({ ready: true });
      return;
    }
    const pixels = SIZE * SIZE;
    const input = new Float32Array(3 * pixels);
    for (let i = 0; i < pixels; i++) {
      input[i] = data[i * 4] / 255;
      input[i + pixels] = data[i * 4 + 1] / 255;
      input[i + pixels * 2] = data[i * 4 + 2] / 255;
    }
    const output = await session.run({ images: new Tensor('float32', input, [1, 3, SIZE, SIZE]) });
    const raw = output.output0;
    const boxes = detections(raw);
    const scores = [];
    if (debug) {
      const stride = raw.dims[2];
      for (let i=0; i<raw.dims[1]-4; i++) {
        const start = (4+i)*stride;
        scores.push({index:i,score:Math.max(...raw.data.subarray(start,start+stride))});
      }
      scores.sort((a,b)=>b.score-a.score);
    }
    self.postMessage({ boxes, scores:scores.slice(0,3) });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
