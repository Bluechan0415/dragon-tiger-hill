/** Serves the built page and nothing else, on a free port. */
export const serveBuild = () =>
  Bun.serve({
    port: 0,
    fetch: (request) =>
      new URL(request.url).pathname === '/'
        ? new Response(Bun.file('dist/index.html'))
        : new Response('Not found', { status: 404 }),
  });
/**
 * The switches for drawing on the processor. On a Windows build server SwiftShader did not finish loading the game in
 * four minutes, so there it is Direct3D's own software renderer, WARP.
 */
export const PROCESSOR =
  process.platform === 'win32'
    ? ['--use-angle=d3d11-warp']
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
