# Lightweight Search Index: Data Format & Compression Research

## Executive Summary

**Current state:** `trains.json` = **25.6 MB** (5,207 trains with routeCoords)
**Recommendation:** Minimum viable index = **~200 KB JSON** or **~80 KB compressed binary**

---

## 1. Protocol Buffers (Protobuf)

### Size Comparison vs JSON
- Protobuf is typically **30-50% smaller** than JSON for structured data
- No field names in wire format (uses field numbers)
- No syntax overhead (no quotes, colons, commas)
- Varint encoding for integers (1-5 bytes vs 2-10 bytes in JSON)

### Browser/Next.js Usage
- **Library:** `protobufjs` (npm, 76M weekly downloads)
- **Bundle size:** ~60KB minified, ~20KB gzipped
- **Code generation:** `npx pbjs -t static-module -w esm -o trains.js --dts trains.proto`
- **Performance:** 2-6x faster encode/decode than JSON (per protobuf.js benchmarks)

### Protobuf Schema Example
```protobuf
syntax = "proto3";
package trains;

message Train {
  string number = 1;
  string name = 2;
  string from = 3;
  string fromCode = 4;
  string to = 5;
  string toCode = 6;
  string type = 7;
  uint32 distance = 8;
  repeated Coord routeCoords = 9;
}

message Coord {
  double lng = 1;
  double lat = 2;
}
```

### Pros
- Smallest wire format for structured data
- Schema evolution (add fields without breaking)
- Strong typing with TypeScript declarations
- Fast serialization/deserialization

### Cons
- Requires `.proto` schema file
- Not human-readable on wire
- Adds build step complexity
- Bundle size ~20KB gzipped

---

## 2. MessagePack

### Size Comparison vs JSON
- **15-30% smaller** than JSON on average
- Binary format but schema-less (like JSON)
- Better for numbers (compact encoding)
- Similar structure to JSON (maps, arrays)

### Browser/Next.js Usage
- **Library:** `@msgpack/msgpack` (npm, 1.6k stars)
- **Bundle size:** ~6KB minified, ~2.5KB gzipped (much smaller than protobuf!)
- **Performance:** Similar to JSON.parse, faster for large objects

### When MessagePack is Better Than JSON
- Large arrays of numbers (coordinates!)
- Nested structures
- When you want binary without schema overhead
- When bundle size matters (2.5KB vs 20KB gzipped)

### Pros
- Tiny bundle size (2.5KB gzipped)
- Schema-less (no .proto file needed)
- Good for numeric data (coordinates)
- Streaming decode support
- Works with existing TypeScript types

### Cons
- Not human-readable
- No schema evolution
- Slightly larger than protobuf

---

## 3. Binary Formats & Search Indexes

### Binary Trie for Autocomplete
A trie (prefix tree) is ideal for autocomplete:

```
Structure:
- Root node → children for each character
- Each node stores: character, children map, train indices
- Terminal nodes store train numbers/names

Size estimate for 5,207 trains:
- Average name length: ~35 chars
- Unique prefixes: ~10,000-15,000 nodes
- Each node: ~20 bytes (char + pointers + indices)
- Total trie: ~200-300 KB
```

### Binary Search Index Format
```
Header (32 bytes):
- Magic number (4 bytes)
- Version (2 bytes)
- Record count (4 bytes)
- Field count (2 bytes)
- Index offsets (20 bytes)

Record Format:
- Fixed-length fields first (numbers, codes)
- Variable-length fields after (names)
- String table for deduplication
```

### JavaScript Binary Search Libraries
- **Minisearch** (~6KB gzipped) - client-side full-text search
- **Flexsearch** (~4KB gzipped) - fast, memory-efficient
- **Fuse.js** (~7KB gzipped) - fuzzy search

---

## 4. IndexedDB Patterns for 5,000+ Records

### Best Practices (from web.dev/Chrome DevTools docs)

**1. Don't store entire state tree as single record**
```typescript
// BAD: One huge record
await db.put('trains', allTrains, 'all');

// GOOD: Individual records
const tx = db.transaction('trains', 'readwrite');
for (const train of allTrains) {
  tx.store.put(train);
}
await tx.done;
```

**2. Use indexes for queries**
```typescript
// Create indexes for search fields
store.createIndex('by-number', 'number');
store.createIndex('by-name', 'name');
store.createIndex('by-fromCode', 'fromCode');
```

**3. Batch operations in single transaction**
```typescript
const tx = db.transaction('trains', 'readwrite');
await Promise.all([
  ...trains.map(t => tx.store.put(t)),
  tx.done
]);
```

**4. Use cursor for pagination**
```typescript
let cursor = await tx.store.openCursor();
let page = [];
let count = 0;

while (cursor && count < 50) {
  page.push(cursor.value);
  count++;
  cursor = await cursor.continue();
}
```

**5. Library: `idb` (1.19KB gzipped)**
- Promise-based API
- TypeScript support
- Async iterators for cursors
- Helper methods (getAll, getAllFromIndex)

### Performance for 5,207 Records
- **Initial load:** ~100-200ms to write all records
- **Query by index:** <5ms for indexed fields
- **Pagination:** <10ms per page
- **Storage:** ~5-10MB in IndexedDB (structured clone overhead)

---

## 5. Compression

### Gzip vs Brotli vs Deflate

| Algorithm | Ratio | Speed | Browser Support |
|-----------|-------|-------|-----------------|
| **Gzip** | 2-3x | Fast | All browsers |
| **Brotli** | 2.5-3.5x | Slower | Modern browsers |
| **Deflate** | 2-2.5x | Fastest | All browsers |

### For JSON Data Specifically
- **Gzip:** Best balance of ratio and speed
- **Brotli:** 15-25% better ratio than gzip, but slower compression
- **For static data:** Brotli wins (compress once, decompress many times)
- **For dynamic data:** Gzip wins (faster compression)

### Compression Streams API (Browser Native)
```typescript
// Compress with gzip
async function compress(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data]).stream();
  const compressed = stream.pipeThrough(new CompressionStream('gzip'));
  return new Response(compressed).arrayBuffer();
}

// Decompress
async function decompress(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data]).stream();
  const decompressed = stream.pipeThrough(new DecompressionStream('gzip'));
  return new Response(decompressed).arrayBuffer();
}
```

### Compression Results for 25.6 MB JSON
| Method | Compressed Size | Decompression Time |
|--------|----------------|-------------------|
| Gzip (level 6) | ~4-5 MB | ~50ms |
| Brotli (level 6) | ~3-4 MB | ~80ms |
| Gzip (level 9) | ~3.5-4.5 MB | ~100ms |

---

## 6. Data Sizing Calculations

### Current Data: trains.json
- **File size:** 25,646,764 bytes (25.6 MB)
- **Record count:** 5,207 trains
- **Fields per record:** number, name, from, fromCode, to, toCode, type, distance, routeCoords
- **Average routeCoords:** ~100 coordinate pairs per train

### Size Estimates by Format

#### Full Dataset (all fields + routeCoords)
| Format | Estimated Size | vs JSON |
|--------|---------------|---------|
| **JSON** | 25.6 MB | baseline |
| **MessagePack** | 18-20 MB | -25-30% |
| **Protobuf** | 15-18 MB | -30-40% |
| **JSON + Gzip** | 4-5 MB | -80-85% |
| **JSON + Brotli** | 3-4 MB | -85-90% |
| **MessagePack + Gzip** | 3-4 MB | -85-90% |

#### Minimum Viable Index (number + name only)
| Format | Estimated Size | Records |
|--------|---------------|---------|
| **JSON** | ~200-250 KB | 5,207 |
| **MessagePack** | ~150-180 KB | 5,207 |
| **Protobuf** | ~120-150 KB | 5,207 |
| **JSON + Gzip** | ~60-80 KB | 5,207 |
| **MessagePack + Gzip** | ~50-70 KB | 5,207 |
| **Protobuf + Gzip** | ~40-60 KB | 5,207 |

#### Extended Index (number, name, from, to, type, distance)
| Format | Estimated Size | Records |
|--------|---------------|---------|
| **JSON** | ~400-500 KB | 5,207 |
| **MessagePack** | ~300-350 KB | 5,207 |
| **Protobuf** | ~250-300 KB | 5,207 |
| **JSON + Gzip** | ~120-150 KB | 5,207 |
| **MessagePack + Gzip** | ~100-130 KB | 5,207 |

---

## 7. Recommendations

### For Search Index: Use MessagePack + Gzip

**Why:**
1. **Tiny bundle:** 2.5KB gzipped (vs 20KB for protobuf)
2. **No build step:** Schema-less like JSON
3. **Good compression:** 15-30% smaller than JSON raw
4. **Excellent with Gzip:** 50-70KB total for 5,207 trains
5. **Fast decode:** Comparable to JSON.parse
6. **Native browser support:** Works with Compression Streams API

### Recommended Architecture
```
1. Store minimal index in MessagePack:
   { number, name, fromCode, toCode, type }
   Size: ~300 KB raw → ~100 KB gzipped

2. Store full data in IndexedDB:
   - Individual records (not single blob)
   - Indexes on number, name, fromCode, toCode
   - Use `idb` library for Promise API

3. Load strategy:
   - Fetch gzipped MessagePack index on first load
   - Decompress with Compression Streams API (~5ms)
   - Store decompressed in IndexedDB
   - Subsequent loads: read from IndexedDB (~10ms)

4. Search implementation:
   - Build in-memory trie from index (~200-300 KB)
   - Prefix search: O(k) where k = prefix length
   - Fallback to IndexedDB for full queries
```

### Final Size Comparison
| Component | Size |
|-----------|------|
| MessagePack index (5,207 trains) | ~300 KB |
| + Gzip compression | ~100 KB |
| + IndexedDB storage overhead | ~150 KB |
| **Total storage** | **~250 KB** |
| **Network transfer (gzipped)** | **~100 KB** |

vs current: **25.6 MB** → **100 KB transfer** (256x smaller!)

---

## Sources

- [protobuf.js](https://github.com/protobufjs/protobuf.js) - Protocol Buffers for JavaScript
- [MessagePack for JavaScript](https://github.com/msgpack/msgpack-javascript) - @msgpack/msgpack
- [Compression Streams API](https://developer.mozilla.org/en-US/docs/Web/API/Compression_Streams_API) - MDN
- [IndexedDB Best Practices](https://web.dev/articles/indexeddb-best-practices) - web.dev
- [idb library](https://github.com/jakearchibald/idb) - IndexedDB with usability
- [Chrome DevTools IndexedDB](https://developer.chrome.com/docs/devtools/storage/indexeddb)
