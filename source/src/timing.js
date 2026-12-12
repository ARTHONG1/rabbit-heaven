// GPU 타임스탬프: 그림자 패스 시작 ~ 톤매핑 끝 (ms). 읽기 버퍼 3개를 돌려 씀
export function setupTiming(R, device, hasTs) {
  R.stats = { tris: 0, gpu: 0, gpuHist: new Float32Array(600), gpuN: 0 };
  if (!hasTs) return;
  const qs = device.createQuerySet({ type: 'timestamp', count: 2 });
  const res = device.createBuffer({ size: 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });
  const reads = [0, 1, 2].map(() => ({ b: device.createBuffer({ size: 16, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }), busy: false }));
  R.query = true; R.timing = true;
  R.tsBegin = { querySet: qs, beginningOfPassWriteIndex: 0 };
  R.tsEnd = { querySet: qs, endOfPassWriteIndex: 1 };
  let cur = null;
  R.resolveTiming = (enc) => {
    cur = null;
    for (const r of reads) if (!r.busy) { cur = r; break; }
    enc.resolveQuerySet(qs, 0, 2, res, 0);
    if (cur) enc.copyBufferToBuffer(res, 0, cur.b, 0, 16);
  };
  R.readTiming = () => {
    const r = cur; if (!r) return;
    r.busy = true;
    r.b.mapAsync(GPUMapMode.READ).then(() => {
      const t = new BigUint64Array(r.b.getMappedRange());
      const ms = Number(t[1] - t[0]) / 1e6;
      r.b.unmap(); r.busy = false;
      if (ms > 0 && ms < 1000) {
        R.stats.gpu = R.stats.gpu * 0.9 + ms * 0.1;
        R.stats.gpuHist[R.stats.gpuN++ % 600] = ms;
      }
    }, () => { r.busy = false; });
  };
}
