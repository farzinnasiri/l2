import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';
import { browserAppearanceBootstrap } from '@/theme/browser-appearance';

const title = 'L2 | Your language teacher who remembers';
const description = 'Meet L2: a language teacher who connects what you read, save, practise, and say—then picks up where you left off.';

export default function RootHTML({ children, pathname }: PropsWithChildren<{ pathname: string }>) {
  const { headNodes, bodyNodes } = useServerDocumentContext();
  const publicPage = pathname === '/';
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#fbfeff" />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0b0e11" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="L2" />
        <meta name="application-name" content="L2" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <link rel="icon" type="image/png" href="/icons/icon-192.png" />
        <title>{publicPage ? title : 'L2'}</title>
        {publicPage ? <>
          <meta name="description" content={description} />
          <link rel="canonical" href="https://myl2.app/" />
          <meta property="og:type" content="website" />
          <meta property="og:url" content="https://myl2.app/" />
          <meta property="og:site_name" content="L2" />
          <meta property="og:title" content={title} />
          <meta property="og:description" content={description} />
          <meta name="twitter:card" content="summary" />
        </> : <meta name="robots" content="noindex" />}
        <ScrollViewStyleReset />
        <style>{`body { font-family: Inter, system-ui, sans-serif; }
          ::highlight(l2-coach-text) { background-color: color-mix(in srgb, currentColor 21%, transparent); }
          [data-l2-dock-tab] { transition: transform 160ms ease-out, background-color 160ms ease-out; }
          [data-l2-dock-tab]:hover:not([aria-current=page]) { background-color: color-mix(in srgb, currentColor 8%, transparent); }
          @media (prefers-reduced-motion: no-preference) { [data-l2-dock-tab]:active { transform: scale(.96); } }
          @media (prefers-reduced-motion: reduce) { [data-l2-dock-tab] { transition: none; } }
        `}</style>
        <script dangerouslySetInnerHTML={{ __html: browserAppearanceBootstrap }} />
        {headNodes}
      </head>
      <body>{children}{bodyNodes}</body>
    </html>
  );
}
