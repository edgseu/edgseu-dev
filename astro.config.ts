import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import { satteri } from '@astrojs/markdown-satteri';
import { site } from './src/data/site';

const giscusConfigured = Boolean(
  process.env.PUBLIC_GISCUS_REPO_ID && process.env.PUBLIC_GISCUS_CATEGORY_ID,
);

const COPY_ICON_PATH =
  'M384 336l-192 0c-8.8 0-16-7.2-16-16l0-256c0-8.8 7.2-16 16-16l140.1 0L384 95.9 384 320c0 8.8-7.2 16-16 16zM192 0C165.5 0 144 21.5 144 48l0 272c0 26.5 21.5 48 48 48l192 0c26.5 0 48-21.5 48-48l0-224c0-12.7-5.1-24.9-14.1-33.9L385.9 14.1C376.9 5.1 364.7 0 352 0L192 0zM64 128c-35.3 0-64 28.7-64 64L0 448c0 35.3 28.7 64 64 64l192 0c35.3 0 64-28.7 64-64l0-32-48 0 0 32c0 8.8-7.2 16-16 16L64 464c-8.8 0-16-7.2-16-16l0-256c0-8.8 7.2-16 16-16l32 0 0-48-32 0z';

const articleEnhancementsPlugin = {
  name: 'article-enhancements',
  element: [
    {
      filter: ['pre'],
      visit(
        node: { properties?: Record<string, unknown> },
        ctx: {
          wrapNode: (n: unknown, parent: unknown) => void;
          replaceNode: (n: unknown, replacement: unknown) => void;
        },
      ) {
        const lang = String(
          node.properties?.dataLanguage ?? node.properties?.['data-language'] ?? 'code',
        );
        const headerNode = {
          type: 'element',
          tagName: 'div',
          properties: { className: ['code-block-header'] },
          children: [
            {
              type: 'element',
              tagName: 'span',
              properties: { className: ['code-block-title'] },
              children: [{ type: 'text', value: lang }],
            },
            {
              type: 'element',
              tagName: 'button',
              properties: {
                type: 'button',
                className: ['copy-code'],
                'aria-label': 'Copy code to clipboard',
              },
              children: [
                {
                  type: 'element',
                  tagName: 'svg',
                  properties: {
                    xmlns: 'http://www.w3.org/2000/svg',
                    viewBox: '0 0 448 512',
                    width: '13px',
                    height: '13px',
                    fill: 'currentColor',
                    'aria-hidden': 'true',
                    focusable: 'false',
                  },
                  children: [
                    {
                      type: 'element',
                      tagName: 'path',
                      properties: { d: COPY_ICON_PATH },
                      children: [],
                    },
                  ],
                },
                { type: 'text', value: ' ' },
                {
                  type: 'element',
                  tagName: 'span',
                  properties: {},
                  children: [{ type: 'text', value: 'Copy' }],
                },
              ],
            },
          ],
        };
        ctx.replaceNode(node, {
          type: 'element',
          tagName: 'div',
          properties: { className: ['code-block'] },
          children: [headerNode, node],
        });
      },
    },
    {
      filter: ['table'],
      visit(
        node: unknown,
        ctx: { wrapNode: (n: unknown, parent: unknown) => void },
      ) {
        ctx.wrapNode(node, {
          type: 'element',
          tagName: 'div',
          properties: {
            className: ['table-scroll'],
            tabIndex: 0,
            role: 'region',
            ariaLabel: 'Scrollable table',
          },
          children: [],
        });
      },
    },
  ],
};

export default defineConfig({
  site: site.canonicalUrl,
  output: 'static',
  trailingSlash: 'always',
  image: { layout: 'constrained', responsiveStyles: true },
  security: {
    csp: {
      algorithm: 'SHA-256',
      directives: [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "form-action 'self'",
        "img-src 'self' data:",
        "font-src 'self' data:",
        "connect-src 'self'",
        giscusConfigured ? 'frame-src https://giscus.app' : "frame-src 'none'",
      ],
      styleDirective: {
        resources: [
          { resource: "'self'", kind: 'element' },
          { resource: "'unsafe-inline'", kind: 'attribute' },
        ],
      },
      scriptDirective: {
        resources: giscusConfigured ? ["'self'", 'https://giscus.app'] : ["'self'"],
      },
    },
  },
  markdown: {
    processor: satteri({
      hastPlugins: [articleEnhancementsPlugin as never],
      features: { smartPunctuation: false },
    }),
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark-high-contrast' },
      wrap: true,
    },
  },
  vite: { plugins: [tailwindcss()] },
});
