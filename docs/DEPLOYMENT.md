# Deploy DuxShot to Cloudflare Pages

The production origin is `https://shot.stackdux.com`. Build and publish the static export.

| Pages setting | Value |
| --- | --- |
| Framework preset | Next.js (Static HTML Export) |
| Build command | `npm run build` |
| Build output directory | `out` |
| Root directory | Repository root |
| Node version | 22 |
| Environment variables | `NODE_VERSION=22`, `NEXT_TELEMETRY_DISABLED=1` |

1. Run linting, tests, and a local build. Use `npm run preview` for a local production smoke test.
2. Create a Pages project from the repository using the settings above. An existing Pages project can also accept `out/` through Direct Upload or an authenticated Wrangler deployment. [Cloudflare Pages static Next.js guide](https://developers.cloudflare.com/pages/framework-guides/nextjs/deploy-a-static-nextjs-site/)
3. In the Pages project, open **Custom domains**, add `shot.stackdux.com`, and follow the DNS verification steps. If `stackdux.com` uses external DNS, register the custom domain through Pages and point the subdomain’s CNAME at the Pages hostname. Wait for the certificate to become active. [Cloudflare Pages custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/)
4. Verify HTTPS, the English and Vietnamese routes, the manifest and service worker, and response headers. Confirm that a screenshot can be imported and exported without an upload. The footer and sitemap use the production domain.

`public/_headers` sets content restrictions and cache lifetimes for fingerprinted assets, preview artwork, and the worker script. Next.js static hydration uses inline scripts, and Shiki uses WebAssembly. These capabilities are allowed by the production content security policy. [Cloudflare Pages response headers](https://developers.cloudflare.com/pages/configuration/headers/)

The GitHub Actions workflow verifies the build and publishes the static directory as a workflow artifact. Cloudflare deployment requires a linked repository or an authenticated account and access to the domain’s DNS.
