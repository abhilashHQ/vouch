/** The demo app's page. It's inlined because hosts disagree on where a static .html file is served. */
export const DEMO = `<!doctype html>
<html lang="en" data-theme="light">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Tarebox demo</title>
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&display=swap"
      rel="stylesheet"
    />
    <link rel="stylesheet" href="/demo/demo.css" />
  </head>
  <body>
    <div id="shell">
      <aside id="side"></aside>
      <main id="main">
        <div class="bar" id="mbar"></div>
        <div id="scroll"><div class="col" id="thread"></div></div>
        <div id="compw"><div class="col" id="comp"></div></div>
      </main>
      <section id="rev" aria-label="Review"></section>
    </div>
    <script src="/demo/demo.js"></script>
  </body>
</html>
`;
