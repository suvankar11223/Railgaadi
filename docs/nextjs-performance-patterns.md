# Next.js Performance Optimization Patterns — Research

## 1. Route Preloading

### How `<Link>` prefetching works

Next.js automatically prefetches routes when a `<Link>` component enters the viewport. Prefetching runs **only in production**. How much gets prefetched depends on the route type:

| Route Type | Prefetched? | Client Cache TTL |
|------------|-------------|------------------|
| Static     | Full route  | 5 min (default)  |
| Dynamic    | Skipped, unless `loading.tsx` exists | Off by default |

**Static routes**: The entire RSC payload is prefetched. Navigation is instant — no server roundtrip on click.

**Dynamic routes with `loading.tsx`**: Next.js partially prefetches — the layout up to the first `<Suspense>` boundary (the loading shell) is prefetched. When the user clicks, the shell appears instantly while data streams in.

**Dynamic routes without `loading.tsx`**: Prefetching is skipped entirely. The user waits for the server to render before seeing anything.

### Manual prefetch with `router.prefetch()`

```tsx
'use client'
import { useRouter } from 'next/navigation'

export function PricingCard() {
  const router = useRouter()
  return (
    <div onMouseEnter={() => router.prefetch('/pricing')}>
      <CustomLink href="/pricing">View Pricing</CustomLink>
    </div>
  )
}
```

`router.prefetch()` accepts an `onInvalidate` callback to refresh stale prefetches:

```tsx
useEffect(() => {
  let cancelled = false
  const poll = () => {
    if (!cancelled) router.prefetch(href, { onInvalidate: poll })
  }
  poll()
  return () => { cancelled = true }
}, [href, router])
```

### Hover-only prefetch (conservative resource usage)

```tsx
'use client'
import Link from 'next/link'
import { useState } from 'react'

export function HoverPrefetchLink({ href, children }: { href: string; children: React.ReactNode }) {
  const [active, setActive] = useState(false)
  return (
    <Link href={href} prefetch={active ? null : false} onMouseEnter={() => setActive(true)}>
      {children}
    </Link>
  )
}
```

`prefetch={null}` restores default behavior once the user shows intent.

### Can we preload `/train/[id]` when user types in search?

**Yes.** You can programmatically call `router.prefetch('/train/${trainId}')` in an `onChange` handler or debounced search input. Since `/train/[id]` is dynamic, the prefetch will only work if the route has a `loading.tsx` boundary (which enables partial prefetch of the shell). Without `loading.tsx`, dynamic routes skip prefetching.

```tsx
'use client'
import { useRouter } from 'next/navigation'
import { debounce } from 'lodash-es'

export function TrainSearch() {
  const router = useRouter()

  const handleChange = debounce((trainId: string) => {
    if (trainId) {
      router.prefetch(`/train/${trainId}`)
    }
  }, 300)

  return <input onChange={(e) => handleChange(e.target.value)} />
}
```

### Prefetch scheduling priority

Next.js maintains a task queue:
1. Links in viewport (lowest priority)
2. Links showing user intent (hover/touch)
3. Newer links replace older ones
4. Links scrolled off-screen are discarded

### `useLinkStatus` for pending navigation feedback

```tsx
'use client'
import { useLinkStatus } from 'next/link'

export default function LoadingIndicator() {
  const { pending } = useLinkStatus()
  return <span className={`link-hint ${pending ? 'is-pending' : ''}`} />
}
```

---

## 2. Dynamic Import Optimization

### `next/dynamic` = `React.lazy()` + `<Suspense>`

```tsx
'use client'
import dynamic from 'next/dynamic'

// Load immediately in separate bundle
const ComponentA = dynamic(() => import('../components/A'))

// Load on demand
const ComponentB = dynamic(() => import('../components/B'))

// Client-only (skip SSR entirely)
const ComponentC = dynamic(() => import('../components/C'), { ssr: false })
```

### `ssr: false` + preload combination

`ssr: false` disables server-side prerendering for that component. The component only renders on the client after its JS chunk loads. This is useful for components that depend on browser APIs (`window`, `localStorage`, map libraries).

There is **no built-in `preload` option** on `next/dynamic`. To preload a dynamically imported module, use `React.lazy()` with manual prefetching, or use dynamic `import()` in a `<link>` preload tag.

**Preloading a dynamic import manually:**

```tsx
// Preload the module in a useEffect or on hover
const preloadMap = () => import('../components/Map')

export default function SearchPage() {
  return (
    <div onMouseEnter={preloadMap}>
      <input placeholder="Search trains..." />
    </div>
  )
}

// Later, the actual dynamic import hits cache
const Map = dynamic(() => import('../components/Map'))
```

### Named exports with dynamic import

```tsx
const ClientComponent = dynamic(() =>
  import('../components/hello').then((mod) => mod.Hello)
)
```

### Magic comments for bundler control

```js
// Skip bundling entirely (runtime-only)
const runtime = await import(/* webpackIgnore: true */ 'runtime-module')

// Turbopack variant
const plugin = await import(/* turbopackIgnore: true */ pluginPath)
```

---

## 3. Streaming / Suspense

### How streaming improves perceived performance

Without streaming: the server waits for **all** data before sending **any** HTML. TTFB = slowest query time.

With streaming: the server sends the **static shell** (layouts, nav, Suspense fallbacks) immediately. Dynamic content streams in as each `<Suspense>` boundary resolves independently.

**Web Vitals impact:**
- **TTFB/FCP**: Decoupled from data fetching. Shell paints instantly.
- **LCP**: Keep LCP elements outside Suspense boundaries so they're in the static shell.
- **CLS**: Design skeleton fallbacks that match final content dimensions.
- **INP**: Each Suspense boundary is a hydration unit — React hydrates selectively instead of one blocking pass.

### Page-level streaming with `loading.tsx`

```tsx
// app/train/[id]/loading.tsx
export default function Loading() {
  return (
    <div className="animate-pulse">
      <div className="h-8 w-48 bg-gray-200 rounded mb-4" />
      <div className="h-4 w-full bg-gray-200 rounded mb-2" />
    </div>
  )
}
```

Behind the scenes, Next.js wraps `page.tsx` in `<Suspense fallback={<Loading />}>`. The layout renders instantly, the skeleton appears, and when the page finishes loading, its HTML replaces the skeleton.

### Granular streaming with sibling Suspense boundaries

```tsx
import { Suspense } from 'react'
import { TrainDetails } from './train-details'
import { TrainSchedule } from './train-schedule'
import { StationMap } from './station-map'

export default function TrainPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div>
      <h1>Train Details</h1>
      <div className="grid grid-cols-2 gap-4">
        <Suspense fallback={<p>Loading details...</p>}>
          <TrainDetails params={params} />
        </Suspense>
        <Suspense fallback={<p>Loading map...</p>}>
          <StationMap params={params} />
        </Suspense>
      </div>
      <Suspense fallback={<p>Loading schedule...</p>}>
        <TrainSchedule params={params} />
      </Suspense>
    </div>
  )
}
```

Each boundary resolves **independently** — the map can stream in while details load instantly, or vice versa.

### Push dynamic access down — don't block the shell

```tsx
// BAD: blocks entire layout from prerendering
export default async function Layout({ children }) {
  const user = await getUser() // ← blocks everything below
  return <div>{children}</div>
}

// GOOD: only the component that needs it suspends
export default function Layout({ children }) {
  const userPromise = getUser() // start but don't await
  return (
    <div>
      <Suspense fallback={<p>Loading...</p>}>
        <UserMenu userPromise={userPromise} />
      </Suspense>
      {children}
    </div>
  )
}
```

### Streaming data to Client Components

```tsx
// Server Component
export default function Dashboard() {
  const statsPromise = fetch('https://api.example.com/stats').then(r => r.json())
  return (
    <Suspense fallback={<p>Loading chart...</p>}>
      <StatsChart dataPromise={statsPromise} />
    </Suspense>
  )
}

// Client Component
'use client'
import { use } from 'react'
export function StatsChart({ dataPromise }: { dataPromise: Promise<Stats> }) {
  const stats = use(dataPromise)
  return <div>{/* render chart */}</div>
}
```

### Can we stream the map while showing data instantly?

**Yes.** This is exactly what sibling Suspense boundaries enable. Place the map in its own `<Suspense>` boundary and let it load independently:

```tsx
export default function TrainPage({ params }) {
  const trainPromise = getTrainData(params.id)
  const mapPromise = getStationCoords(params.id)

  return (
    <div>
      {/* Data shows instantly */}
      <Suspense fallback={<TrainSkeleton />}>
        <TrainDetails dataPromise={trainPromise} />
      </Suspense>

      {/* Map streams in independently */}
      <Suspense fallback={<MapSkeleton />}>
        <StationMap dataPromise={mapPromise} />
      </Suspense>
    </div>
  )
}
```

---

## 4. Edge Functions

### Two runtimes in Next.js

| Runtime | Use Case | APIs |
|---------|----------|------|
| **Node.js** (default) | Full Node.js access, ISR support | All Node.js APIs |
| **Edge** | Low-latency proxy/middleware | Web Standard APIs only |

### Edge Runtime limitations

- **No native Node.js APIs** (no `fs`, no `child_process`, no native modules)
- **No ISR** (Incremental Static Regeneration)
- **No `require()`** — must use ES modules
- Packages must not use native Node.js bindings

### Supported Edge APIs

Network: `fetch`, `Request`, `Response`, `WebSocket`, `URL`, `FormData`, `Headers`
Crypto: `crypto`, `SubtleCrypto`
Streams: `ReadableStream`, `WritableStream`, `TransformStream`
Encoding: `TextEncoder`, `TextDecoder`, `atob`, `btoa`

### How edge functions reduce latency

Edge functions run on Vercel's edge network (300+ locations), so they execute physically close to the user. For lightweight operations (auth checks, redirects, A/B tests, geolocation), this eliminates the round-trip to a central server.

### Is our API route eligible for edge runtime?

Your train search API route is likely **NOT eligible** for Edge if it:
- Calls external APIs that require Node.js-specific fetch options
- Uses `serverExternalPackages` dependencies
- Needs ISR

It **IS eligible** if it:
- Only does simple data transformation
- Uses Web Standard APIs (fetch, URL, etc.)
- Is a lightweight proxy or redirect

To use edge runtime:
```tsx
export const runtime = 'edge' // at top of route.ts or layout.tsx
```

### When to use Edge vs Node.js

| Scenario | Recommendation |
|----------|---------------|
| Auth middleware, redirects | Edge |
| Geolocation-based routing | Edge |
| Heavy database queries | Node.js |
| ISR / revalidation | Node.js |
| External API proxying (simple) | Edge |
| External API proxying (complex) | Node.js |

---

## 5. Bundle Optimization

### Bundle analyzer

**Turbopack (recommended, Next.js 16.1+):**
```bash
npx next experimental-analyze
```

**Webpack:**
```bash
ANALYZE=true npm run build
```

### `optimizePackageImports`

For libraries with hundreds of named exports (icon libraries, utility libraries):

```js
// next.config.js
module.exports = {
  experimental: {
    optimizePackageImports: ['icon-library'],
  },
}
```

Already optimized by default: `lucide-react`, `date-fns`, `lodash-es`, `ramda`, `antd`, `@mui/material`, `react-icons/*`, `recharts`, etc.

### Tree shaking `maplibre-gl`

`maplibre-gl` is a large library (~500KB+ minified). Strategies:

1. **Dynamic import with `ssr: false`** — only load on client
   ```tsx
   const Map = dynamic(() => import('maplibre-gl'), { ssr: false })
   ```

2. **Import only what you need** — maplibre-gl has modular imports:
   ```tsx
   import { Map } from 'maplibre-gl'
   import 'maplibre-gl/dist/maplibre-gl.css'
   ```

3. **Move heavy rendering to Server Components** — if the map doesn't need client interactivity, render it server-side

4. **Use `serverExternalPackages`** if maplibre-gl causes bundling issues on the server

### Heavy Client Components → Server Components

```tsx
// BAD: Entire prism library ships to client
'use client'
import Highlight from 'prism-react-renderer'

// GOOD: Run on server, ship only HTML
import { codeToHtml } from 'shiki'
export default async function Page() {
  const html = await codeToHtml(code, { lang: 'tsx', theme: 'github-dark' })
  return <pre><code dangerouslySetInnerHTML={{ __html: html }} /></pre>
}
```

### Key principle

Every `'use client'` directive creates a boundary. Everything in that module graph ships to the browser. Push `'use client'` as deep as possible — keep layouts, data fetching, and static UI as Server Components.

---

## 6. Image / Asset Optimization

### `next/image` preload

The `preload` prop injects a `<link rel="preload">` into `<head>`, starting the image fetch before the `<img>` tag even appears:

```tsx
import Image from 'next/image'

<Image
  src="/hero-train.jpg"
  width={1200}
  height={600}
  alt="Train overview"
  preload={true} // ← Preload this image
/>
```

**When to use preload:**
- LCP (Largest Contentful Paint) element
- Above-the-fold hero images
- Critical images the user sees immediately

**When NOT to use preload:**
- Multiple images that could be LCP (only one can be preloaded)
- Images with `loading="lazy"`
- Below-the-fold images

### `font-display: swap` performance

For custom fonts, use `next/font` which handles optimization automatically:

```tsx
import { Inter } from 'next/font/google'

const inter = Inter({ subsets: ['latin'] })

export default function Layout({ children }) {
  return <html className={inter.className}>{children}</html>
}
```

`next/font`:
- Automatically inlines font CSS
- Self-hosts fonts (no external requests to Google)
- Generates `size-adjust` metrics to prevent layout shift
- Supports `display: swap` by default

### Preloading critical assets

```tsx
// next.config.js
module.exports = {
  experimental: {
    optimizeCss: true, // enables CSS optimization
  },
}
```

For manual preloading in layout:
```tsx
export default function RootLayout({ children }) {
  return (
    <html>
      <head>
        <link rel="preload" href="/fonts/inter.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/hero.jpg" as="image" />
      </head>
      <body>{children}</body>
    </html>
  )
}
```

### `getImageProps()` for non-React usage

```tsx
import { getImageProps } from 'next/image'

const { props: { srcSet } } = getImageProps({
  src: '/train.jpg',
  width: 1200,
  height: 600,
  alt: 'Train',
})

// Use in CSS image-set()
const backgroundImage = `image-set(${srcSet.split(', ').map(s => {
  const [url, dpi] = s.split(' ')
  return `url("${url}") ${dpi}`
}).join(', ')})`
```

### Image optimization config

```js
// next.config.js
module.exports = {
  images: {
    formats: ['image/avif', 'image/webp'], // AVIF preferred, WebP fallback
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    minimumCacheTTL: 2678400, // 31 days
    remotePatterns: [
      { protocol: 'https', hostname: 'assets.example.com' }
    ],
  },
}
```

---

## Summary: Applicable Patterns for RailGaadi

| Pattern | Impact | Difficulty |
|---------|--------|------------|
| `loading.tsx` on `/train/[id]` | High — instant navigation feel | Easy |
| `router.prefetch()` on search input | Medium — pre-warms route data | Easy |
| Streaming with sibling Suspense | High — map + data load independently | Medium |
| `next/dynamic` with `ssr: false` for map | High — reduces initial bundle | Easy |
| `next/image` preload for hero | Medium — faster LCP | Easy |
| Bundle analyzer audit | High — identify and remove bloat | Medium |
| Edge runtime for search API | Low-Medium — depends on API complexity | Medium |
| `serverExternalPackages` for maplibre-gl | Medium — avoids bundling issues | Easy |
