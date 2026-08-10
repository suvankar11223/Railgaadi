# Offline-First Architecture: Tiered Data Loading

## Research Findings & Implementation Guidance

---

## 1. Service Worker Caching Strategies

### Strategy Comparison for Train Data

| Strategy | Use Case for Train App | Freshness | Offline Support |
|----------|----------------------|-----------|-----------------|
| **Cache-First** | Static assets, app shell, train schedules (rarely change) | Low | Excellent |
| **Network-First** | Live train positions, real-time delays | High | Fallback to cache |
| **Stale-While-Revalidate** | Train search results, station info, seat availability | Medium | Good |
| **Network-Only** | Payment processing, booking submissions | Critical | None |
| **Cache-Only** | Offline form drafts, saved searches | N/A | Excellent |

### Recommended Strategy by Data Type

```javascript
// Static assets (app shell, CSS, JS) → Cache-First
import { CacheFirst } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';

registerRoute(
  ({ request }) => request.destination === 'style' || request.destination === 'script',
  new CacheFirst({
    cacheName: 'app-shell-v1',
    plugins: [
      new ExpirationPlugin({ maxAgeSeconds: 30 * 24 * 60 * 60 }) // 30 days
    ]
  })
);

// Train search results → Stale-While-Revalidate
registerRoute(
  ({ url }) => url.pathname.startsWith('/api/search'),
  new StaleWhileRevalidate({
    cacheName: 'train-search-v1',
    plugins: [
      new ExpirationPlugin({ maxAgeSeconds: 24 * 60 * 60 }) // 24 hours
    ]
  })
);

// Live train positions → Network-First
registerRoute(
  ({ url }) => url.pathname.startsWith('/api/live'),
  new NetworkFirst({
    cacheName: 'live-trains-v1',
    networkTimeoutSeconds: 3, // 3 second timeout
    plugins: [
      new ExpirationPlugin({ maxAgeSeconds: 5 * 60 }) // 5 minutes max
    ]
  })
);
```

### When to Use Each Strategy

- **Cache-First**: Train schedules that update daily, static UI components, fonts, images
- **Network-First**: Live train positions, real-time delay updates, seat availability changes
- **Stale-While-Revalidate**: Search results, station information, fare details
- **Network-Only**: Booking submissions, payment processing, authentication

---

## 2. IndexedDB + Service Worker Sync

### Architecture Pattern

```
┌─────────────────────────────────────────────────────────┐
│                    Service Worker                        │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐ │
│  │   Cache     │    │  Background │    │   Push      │ │
│  │   Storage   │    │   Sync      │    │   Handler   │ │
│  └──────┬──────┘    └──────┬──────┘    └──────┬──────┘ │
│         │                  │                  │         │
└─────────┼──────────────────┼──────────────────┼─────────┘
          │                  │                  │
          ▼                  ▼                  ▼
┌─────────────────────────────────────────────────────────┐
│                      IndexedDB                          │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐ │
│  │   Train     │    │   Search    │    │   User      │ │
│  │   Data      │    │   Cache     │    │   Prefs     │ │
│  └─────────────┘    └─────────────┘    └─────────────┘ │
└─────────────────────────────────────────────────────────┘
```

### IndexedDB Schema Design

```javascript
// Database: RailGaadiDB v1
const dbSchema = {
  // Train schedule data (large dataset)
  trains: {
    keyPath: 'trainNumber',
    indexes: ['route', 'trainType', 'lastUpdated'],
    ttl: 24 * 60 * 60 * 1000 // 24 hours
  },
  
  // Station information
  stations: {
    keyPath: 'stationCode',
    indexes: ['city', 'zone'],
    ttl: 7 * 24 * 60 * 60 * 1000 // 7 days
  },
  
  // Live train positions (small, frequently updated)
  livePositions: {
    keyPath: 'trainNumber',
    ttl: 5 * 60 * 1000 // 5 minutes
  },
  
  // Search results cache
  searchCache: {
    keyPath: 'queryHash',
    indexes: ['timestamp'],
    ttl: 2 * 60 * 60 * 1000 // 2 hours
  },
  
  // User's saved/bookmarked trains
  favorites: {
    keyPath: 'id',
    ttl: null // Never expires
  }
};
```

### Data Sync Patterns

```javascript
// IndexedDB Manager
class TrainDataStore {
  constructor(dbName = 'RailGaadiDB', version = 1) {
    this.dbName = dbName;
    this.version = version;
  }
  
  async open() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);
      
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        this.createStores(db);
      };
      
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  
  createStores(db) {
    // Train data store
    if (!db.objectStoreNames.contains('trains')) {
      const trainStore = db.createObjectStore('trains', { keyPath: 'trainNumber' });
      trainStore.createIndex('route', 'route', { unique: false });
      trainStore.createIndex('lastUpdated', 'lastUpdated', { unique: false });
    }
    
    // Live positions store
    if (!db.objectStoreNames.contains('livePositions')) {
      db.createObjectStore('livePositions', { keyPath: 'trainNumber' });
    }
  }
  
  async saveTrainData(trains) {
    const db = await this.open();
    const transaction = db.transaction(['trains'], 'readwrite');
    const store = transaction.objectStore('trains');
    
    // Only write changed records (not entire state tree)
    for (const train of trains) {
      store.put({
        ...train,
        lastUpdated: Date.now()
      });
    }
    
    return new Promise((resolve, reject) => {
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
  }
  
  async getTrainData(trainNumber) {
    const db = await this.open();
    const transaction = db.transaction(['trains'], 'readonly');
    const store = transaction.objectStore('trains');
    
    return new Promise((resolve, reject) => {
      const request = store.get(trainNumber);
      request.onsuccess = () => {
        const data = request.result;
        if (data && this.isDataFresh(data)) {
          resolve(data);
        } else {
          resolve(null); // Data stale or missing
        }
      };
      request.onerror = () => reject(request.error);
    });
  }
  
  isDataFresh(data, ttl = 24 * 60 * 60 * 1000) {
    return Date.now() - data.lastUpdated < ttl;
  }
  
  async cleanupStaleData() {
    const db = await this.open();
    const stores = ['trains', 'livePositions', 'searchCache'];
    
    for (const storeName of stores) {
      const transaction = db.transaction([storeName], 'readwrite');
      const store = transaction.objectStore(storeName);
      const index = store.index('lastUpdated');
      
      const cutoffTime = Date.now() - this.getTTL(storeName);
      const range = IDBKeyRange.upperBound(cutoffTime);
      
      index.openCursor(range).onsuccess = (event) => {
        const cursor = event.target.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        }
      };
    }
  }
  
  getTTL(storeName) {
    const ttls = {
      trains: 24 * 60 * 60 * 1000,
      livePositions: 5 * 60 * 1000,
      searchCache: 2 * 60 * 60 * 1000
    };
    return ttls[storeName] || 24 * 60 * 60 * 1000;
  }
}
```

---

## 3. Virtual Scrolling for Large Lists

### react-window Implementation for 5200 Trains

```jsx
import { FixedSizeList as List } from 'react-window';
import { useMemo, useCallback } from 'react';

// Train list item component
const TrainRow = ({ index, style, data }) => {
  const train = data.trains[index];
  const isStale = Date.now() - train.lastUpdated > 300000; // 5 min
  
  return (
    <div style={style} className={`train-row ${isStale ? 'stale' : ''}`}>
      <div className="train-number">{train.trainNumber}</div>
      <div className="train-name">{train.trainName}</div>
      <div className="route">{train.route}</div>
      <div className="status">
        <span className={`status-badge ${train.status}`}>
          {train.status}
        </span>
      </div>
      {isStale && <div className="stale-indicator">Updating...</div>}
    </div>
  );
};

// Virtualized train list
const VirtualTrainList = ({ trains, onTrainSelect }) => {
  const itemData = useMemo(() => ({ trains, onTrainSelect }), [trains, onTrainSelect]);
  
  const Row = useCallback(({ index, style }) => (
    <TrainRow 
      index={index} 
      style={style} 
      data={itemData}
    />
  ), [itemData]);
  
  return (
    <List
      height={600}
      width="100%"
      itemCount={trains.length}
      itemSize={80} // Fixed height per row
      itemData={itemData}
      overscanCount={10} // Render 10 extra items above/below viewport
    >
      {Row}
    </List>
  );
};

// Search with debounced filtering
const TrainSearch = () => {
  const [query, setQuery] = useState('');
  const [trains, setTrains] = useState([]);
  const [filteredTrains, setFilteredTrains] = useState([]);
  
  // Debounced search
  const debouncedSearch = useMemo(
    () => debounce((searchQuery) => {
      const filtered = trains.filter(train => 
        train.trainNumber.includes(searchQuery) ||
        train.trainName.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredTrains(filtered);
    }, 300),
    [trains]
  );
  
  useEffect(() => {
    debouncedSearch(query);
  }, [query, debouncedSearch]);
  
  return (
    <div className="train-search">
      <input
        type="text"
        placeholder="Search trains..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <VirtualTrainList 
        trains={filteredTrains} 
        onTrainSelect={handleTrainSelect}
      />
    </div>
  );
};
```

### Performance Optimization Tips

1. **Use `React.memo`** for train row components to prevent unnecessary re-renders
2. **Implement `overscanCount`** (5-10 items) for smooth scrolling
3. **Use `itemSize`** as fixed height for consistent scrolling
4. **Debounce search input** (300ms) to avoid filtering on every keystroke
5. **Lazy load train details** only when user clicks on a row
6. **Virtualize search results** as soon as list exceeds 100 items

---

## 4. Progressive Web App Data Architecture

### Optimal Data Loading Order

```
1. App Shell (Cache-First)
   ├── HTML (cached on install)
   ├── CSS (cached on install)
   ├── JavaScript (cached on install)
   └── Icons/Images (cached on install)
   
2. Core Data (Stale-While-Revalidate)
   ├── Train schedules (primary routes)
   ├── Station information
   └── User preferences
   
3. Dynamic Data (Network-First)
   ├── Search results
   ├── Live train positions
   └── Seat availability
   
4. Critical Data (Network-Only)
   ├── Booking submissions
   ├── Payment processing
   └── Authentication
```

### Service Worker Implementation

```javascript
// sw.js - Complete service worker
import { precacheAndRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkFirst, StaleWhileRevalidate } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { BackgroundSyncPlugin } from 'workbox-background-sync';

// Precache app shell on install
precacheAndRoute(self.__WB_MANIFEST);

// Train schedule data - Stale-While-Revalidate
registerRoute(
  ({ url }) => url.pathname.startsWith('/api/schedules'),
  new StaleWhileRevalidate({
    cacheName: 'train-schedules',
    plugins: [
      new ExpirationPlugin({ maxAgeSeconds: 24 * 60 * 60 })
    ]
  })
);

// Live train positions - Network-First with fallback
registerRoute(
  ({ url }) => url.pathname.startsWith('/api/live'),
  new NetworkFirst({
    cacheName: 'live-positions',
    networkTimeoutSeconds: 3,
    plugins: [
      new ExpirationPlugin({ maxAgeSeconds: 5 * 60 })
    ]
  })
);

// Search results - Stale-While-Revalidate
registerRoute(
  ({ url }) => url.pathname.startsWith('/api/search'),
  new StaleWhileRevalidate({
    cacheName: 'search-results',
    plugins: [
      new ExpirationPlugin({ maxAgeSeconds: 2 * 60 * 60 })
    ]
  })
);

// Background sync for failed booking requests
const bgSyncPlugin = new BackgroundSyncPlugin('bookingQueue', {
  maxRetentionTime: 24 * 60 // 24 hours
});

registerRoute(
  ({ url }) => url.pathname.startsWith('/api/book'),
  new NetworkOnly({
    plugins: [bgSyncPlugin]
  }),
  'POST'
);

// Handle push notifications for train updates
self.addEventListener('push', (event) => {
  const data = event.data.json();
  
  if (data.type === 'train-delay') {
    event.waitUntil(
      caches.open('live-positions').then(cache => {
        return fetch('/api/live/' + data.trainNumber).then(response => {
          cache.put('/api/live/' + data.trainNumber, response.clone());
          return response.json();
        });
      }).then(trainData => {
        return self.registration.showNotification('Train Update', {
          body: `Train ${data.trainNumber} delayed by ${data.delay} minutes`,
          icon: '/icons/notification.png',
          tag: 'train-update-' + data.trainNumber
        });
      })
    );
  }
});
```

### Data Flow Pattern

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   User      │     │   Service   │     │   IndexedDB │
│   Interface │────▶│   Worker    │────▶│   Cache     │
└─────────────┘     └─────────────┘     └─────────────┘
       │                   │                   │
       │                   │                   │
       ▼                   ▼                   ▼
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Render    │     │   Network   │     │   Local     │
│   from      │◀────│   Fetch     │◀────│   Storage   │
│   Cache     │     │   (if       │     │   (backup)  │
│             │     │   online)   │     │             │
└─────────────┘     └─────────────┘     └─────────────┘
```

---

## 5. Cache Invalidation Strategies

### Time-Based Invalidation

```javascript
// Cache entry with TTL
const cacheEntry = {
  data: trainData,
  timestamp: Date.now(),
  ttl: 24 * 60 * 60 * 1000 // 24 hours
};

// Check if cache is stale
function isCacheStale(entry) {
  return Date.now() - entry.timestamp > entry.ttl;
}

// Different TTLs for different data types
const cacheTTLs = {
  trainSchedules: 24 * 60 * 60 * 1000,    // 24 hours
  stationInfo: 7 * 24 * 60 * 60 * 1000,    // 7 days
  livePositions: 5 * 60 * 1000,             // 5 minutes
  searchResults: 2 * 60 * 60 * 1000,        // 2 hours
  seatAvailability: 15 * 60 * 1000          // 15 minutes
};
```

### Version-Based Invalidation

```javascript
// Service Worker version check
const CURRENT_VERSION = '1.2.3';
const CACHE_VERSION = `cache-v${CURRENT_VERSION}`;

// On activate, delete old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames
          .filter(name => name.startsWith('cache-') && name !== CACHE_VERSION)
          .map(name => caches.delete(name))
      );
    })
  );
});
```

### Tag-Based Invalidation (SWR Pattern)

```javascript
// Stale-While-Revalidate implementation
async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cachedResponse = await cache.match(request);
  
  // Fetch fresh data in background
  const fetchPromise = fetch(request).then(async networkResponse => {
    // Update cache with fresh data
    await cache.put(request, networkResponse.clone());
    
    // Broadcast update to all tabs
    if (self.registration.active) {
      self.registration.active.postMessage({
        type: 'CACHE_UPDATED',
        cacheName,
        url: request.url
      });
    }
    
    return networkResponse;
  });
  
  // Return cached version immediately if available
  return cachedResponse || fetchPromise;
}

// Listen for cache updates in main thread
navigator.serviceWorker.addEventListener('message', (event) => {
  if (event.data.type === 'CACHE_UPDATED') {
    // Refresh UI with new data
    refreshTrainData();
  }
});
```

### How to Know When Cached Train Data is Stale

1. **Timestamp comparison**: Store timestamp with each cache entry, compare with current time
2. **Server version check**: Fetch a lightweight version manifest periodically
3. **ETag/Last-Modified**: Use HTTP caching headers for conditional requests
4. **Push notifications**: Server pushes update notifications for critical changes
5. **Periodic sync**: Use Background Sync API to check for updates

---

## 6. Background Sync

### Background Sync for Train Updates

```javascript
// Register background sync
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-train-data') {
    event.waitUntil(syncTrainData());
  }
});

async function syncTrainData() {
  const cache = await caches.open('live-positions');
  const keys = await cache.keys();
  
  for (const request of keys) {
    try {
      const response = await fetch(request);
      await cache.put(request, response);
    } catch (error) {
      console.log('Sync failed for:', request.url);
    }
  }
}

// Register periodic background sync (if supported)
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'periodic-train-update') {
    event.waitUntil(updateTrainPositions());
  }
});

// Request periodic sync
async function requestPeriodicSync() {
  if ('periodicSync' in self.registration) {
    const status = await navigator.permissions.query({
      name: 'periodic-background-sync'
    });
    
    if (status.state === 'granted') {
      await self.registration.periodicSync.register('periodic-train-update', {
        minInterval: 15 * 60 * 1000 // 15 minutes
      });
    }
  }
}
```

### Push Notification Data Sync

```javascript
// Subscribe to push notifications
async function subscribeToPushNotifications() {
  const registration = await navigator.serviceWorker.ready;
  
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
  });
  
  // Send subscription to server
  await fetch('/api/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(subscription)
  });
}

// Handle push messages
self.addEventListener('push', (event) => {
  const data = event.data.json();
  
  const options = {
    body: data.body,
    icon: '/icons/notification.png',
    badge: '/icons/badge.png',
    tag: data.tag,
    data: data
  };
  
  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

// Handle notification click
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  
  const data = event.notification.data;
  
  event.waitUntil(
    clients.openWindow(`/train/${data.trainNumber}`)
  );
});
```

### Offline-First Booking Flow

```javascript
// Queue failed booking requests
class BookingQueue {
  constructor() {
    this.queueName = 'booking-queue';
  }
  
  async addRequest(request) {
    const db = await this.openDB();
    const transaction = db.transaction([this.queueName], 'readwrite');
    const store = transaction.objectStore(this.queueName);
    
    await store.add({
      request: await this.serializeRequest(request),
      timestamp: Date.now(),
      status: 'pending'
    });
  }
  
  async processQueue() {
    const db = await this.openDB();
    const transaction = db.transaction([this.queueName], 'readwrite');
    const store = transaction.objectStore(this.queueName);
    
    const requests = await this.getAllRequests();
    
    for (const item of requests) {
      try {
        const response = await fetch(item.request.url, item.request);
        
        if (response.ok) {
          await this.removeRequest(item.id);
          await this.notifyUser('Booking confirmed!', item.trainNumber);
        }
      } catch (error) {
        console.log('Retry failed:', error);
      }
    }
  }
}
```

---

## Implementation Checklist

### Phase 1: App Shell & Static Assets
- [ ] Implement Workbox precaching for app shell
- [ ] Add Cache-First strategy for static assets
- [ ] Set up IndexedDB schema for train data
- [ ] Implement virtual scrolling for train lists

### Phase 2: Dynamic Data
- [ ] Add Stale-While-Revalidate for search results
- [ ] Implement Network-First for live train positions
- [ ] Add cache expiration and cleanup
- [ ] Implement debounced search with virtual list

### Phase 3: Offline Support
- [ ] Add Background Sync for failed requests
- [ ] Implement push notifications for train updates
- [ ] Add offline form handling for bookings
- [ ] Implement cache versioning and cleanup

### Phase 4: Optimization
- [ ] Add periodic background sync for data refresh
- [ ] Implement data compression for large datasets
- [ ] Add lazy loading for train details
- [ ] Optimize IndexedDB queries with indexes

---

## Key Metrics to Monitor

1. **Cache Hit Rate**: Percentage of requests served from cache
2. **Time to Interactive**: How quickly the app becomes usable
3. **Offline Capability**: Can users complete core tasks offline?
4. **Data Freshness**: How old is the displayed data?
5. **Storage Usage**: How much IndexedDB/Cache storage is used?

---

## References

- [Service Worker Caching Strategies](https://web.dev/articles/service-worker-caching-and-http-caching)
- [Offline Cookbook](https://web.dev/articles/offline-cookbook)
- [Workbox Strategies](https://developer.chrome.com/docs/workbox/modules/workbox-strategies)
- [IndexedDB Best Practices](https://web.dev/articles/indexeddb-best-practices)
- [Background Sync API](https://developer.chrome.com/blog/background-sync)
- [react-window Documentation](https://react-window.vercel.app/)
- [Push Notifications Overview](https://web.dev/articles/push-notifications-overview)
