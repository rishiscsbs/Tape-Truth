let cached: boolean | undefined;

export function hasWebGL(): boolean {
  if (cached === undefined) {
    try {
      const gl = document.createElement("canvas").getContext("webgl2");
      cached = !!gl;
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      cached = false;
    }
  }
  return cached;
}
