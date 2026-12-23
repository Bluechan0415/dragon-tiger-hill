/** Serves the built page and nothing else, on a free port. */
export const serveBuild = () =>
  Bun.serve({
    port: 0,
    fetch: (request) =>
      new URL(request.url).pathname === '/'
        ? new Response(Bun.file('dist/index.html'))
        : new Response('Not found', { status: 404 }),
  });
