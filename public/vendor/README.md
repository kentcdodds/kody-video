Kody serves the unmodified browser ESM distributions from the npm packages
[`mediabunny@1.52.1`](https://www.npmjs.com/package/mediabunny/v/1.52.1)
and [`@mediabunny/aac-encoder@1.52.1`](https://www.npmjs.com/package/@mediabunny/aac-encoder/v/1.52.1).
Their default npm entries also include Node.js paths, which Kody disallows in
browser bundles. The import map lets the app use the browser distributions
without an external compilation step or a third-party request at runtime.

When upgrading these dependencies, copy each new `dist/bundles/*.min.mjs`
browser distribution here and update `browserModules` in
`src/server/document.ts`. The npm packages contain the corresponding source.
See `mediabunny-LICENSE` and `mediabunny-aac-encoder-LICENSE`.
