/**
 * Trie-based search for instant autocomplete.
 * O(k) lookup where k = query length, regardless of dataset size.
 */

export interface TrieNode {
  children: Map<string, TrieNode>;
  indices: number[];
}

export function buildTrie(items: { n: string; nm: string; fc: string; tc: string }[]): TrieNode {
  const root: TrieNode = { children: new Map(), indices: [] };

  items.forEach((item, idx) => {
    // Index by train number
    insert(root, item.n.toLowerCase(), idx);
    // Index by name words
    item.nm.toLowerCase().split(/\s+/).forEach(word => {
      if (word.length >= 2) insert(root, word, idx);
    });
    // Index by station codes
    if (item.fc) insert(root, item.fc.toLowerCase(), idx);
    if (item.tc) insert(root, item.tc.toLowerCase(), idx);
  });

  return root;
}

function insert(root: TrieNode, key: string, idx: number) {
  let node = root;
  for (const ch of key) {
    if (!node.children.has(ch)) {
      node.children.set(ch, { children: new Map(), indices: [] });
    }
    node = node.children.get(ch)!;
    // Limit indices per node to prevent memory bloat
    if (node.indices.length < 20) {
      node.indices.push(idx);
    }
  }
}

export function searchTrie(root: TrieNode, query: string, limit = 15): number[] {
  let node: TrieNode | undefined = root;
  for (const ch of query.toLowerCase()) {
    node = node.children.get(ch);
    if (!node) return [];
  }
  return node.indices.slice(0, limit);
}
