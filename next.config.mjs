import createNextIntlPlugin from 'next-intl/plugin';
import { withSerwist } from '@serwist/turbopack';

/** @type {import('next').NextConfig} */
const nextConfig = {
    reactStrictMode: false, // Disable because of trigger several components remounts
    typescript: {
        // !! WARN !!
        // Dangerously allow production builds to successfully complete even if
        // your project has type errors.
        // !! WARN !!
        ignoreBuildErrors: true,
    },
    // Production optimizations for minimal bundle size
    output: 'standalone',
    compress: true,
    productionBrowserSourceMaps: false,
    poweredByHeader: false,
    // Aggressive image optimization
    images: {
        unoptimized: false,
        formats: ['image/avif', 'image/webp'],
        minimumCacheTTL: 31536000, // 1 year
        deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
        imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    },
    // Prevent search engine scraping + reinforce Traefik security headers (defense-in-depth)
    async headers() {
        return [
            {
                source: '/:path*',
                headers: [
                    {
                        key: 'X-Robots-Tag',
                        value: 'noindex, nofollow',
                    },
                    {
                        key: 'X-Content-Type-Options',
                        value: 'nosniff',
                    },
                    {
                        key: 'Referrer-Policy',
                        value: 'strict-origin-when-cross-origin',
                    },
                    {
                        key: 'Cross-Origin-Opener-Policy',
                        value: 'same-origin',
                    },
                    {
                        key: 'Cross-Origin-Resource-Policy',
                        value: 'same-origin',
                    },
                    // Content-Security-Policy: belt-and-braces behind the
                    // front-door. The SPA is self-hosted (no CDN, no external
                    // assets besides the Google Fonts listed) — lock it down
                    // so any residual XSS cannot exfiltrate the localStorage
                    // JWT. NOTE: 'unsafe-inline' in script-src is REQUIRED for
                    // Next.js — it emits inline bootstrap scripts (data-nextjs
                    // / _R_ router) that 'self' alone blocks, which previously
                    // rendered a blank page. img-src data: for inline email
                    // images + connect-src same-origin API.
                    {
                        key: 'Content-Security-Policy',
                        value: [
                            "default-src 'self'",
                            "script-src 'self' 'unsafe-inline'",
                            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
                            "font-src 'self' data: https://fonts.gstatic.com",
                            "img-src 'self' data: blob: https:",
                            "connect-src 'self'",
                            "frame-ancestors 'none'",
                            "base-uri 'self'",
                            "form-action 'self'",
                        ].join('; '),
                    },
                ],
            },
        ];
    },
    // Classic SOGo-style webmail URLs are NOT routes of this SPA (the
    // mailbox surface lives at /<locale> and /<locale>/portal). Map the
    // legacy paths to the real entry so SOGo clients/bookmarks keep working:
    //   /SOGo, /SOGo/so/<user> …     → /            (middleware locale-negotiates ~307 → /ll)
    //   /de/SOGo…, /en/SOGo…         → /de, /en     (locale preserved)
    // Traefik on openedusuite.org mirrors this with the webmail-sogo-redirect
    // file router (dynamic/webmail-sogo-redirect.yml).
    async redirects() {
        return [
            { source: '/SOGo/:path*', destination: '/', permanent: false },
            { source: '/:locale/SOGo/:path*', destination: '/:locale', permanent: false },
        ];
    },
};

const withNextIntl = createNextIntlPlugin('./src/lib/i18n/request.ts');

export default withSerwist(withNextIntl(nextConfig));
