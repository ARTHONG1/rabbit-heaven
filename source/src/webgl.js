// 그래픽 장치 없이 CPU로 흉내 내는 WebGL은 초당 2~3장이라, 없는 것으로 보고 가벼운 대체 화면을 쓴다.
let software;
export function webgl(canvas, options) {
  if (software === undefined) {
    // 다른 종류의 컨텍스트를 만들 수 있도록 실제 캔버스 대신 임시 캔버스로 확인한다.
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return null;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    software = /swiftshader|llvmpipe|softpipe|basic render|software/i.test(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return software ? null : canvas.getContext('webgl2', options);
}
