# Persistent Priority Queue — Saralweb SDE Assignment

## Overview

This project implements a **persistent priority queue in JavaScript (Node.js)**.
The queue uses a **binary min-heap** in memory and persists its state to a JSON file.

The implementation exposes all required operations:

- `insert`
- `extract_min`
- `extract_max`
- `peek`
- `update`
- `delete`
- `is_empty`

An additional `size()` method is included for diagnostics and testing.

## Why a binary heap?

A binary heap gives efficient priority-queue insertion and minimum extraction:

| Operation | Complexity |
|---|---:|
| `insert` | O(log n) |
| `extract_min` | O(log n) for heap removal |
| `peek('min')` | O(1) |
| `update` | O(log n) |
| `delete` | O(log n) |
| `is_empty` | O(1) |

`extract_max()` and `peek('max')` scan the heap to locate the largest element, so they are **O(n)** in this implementation. This is a deliberate trade-off: one binary min-heap keeps the implementation simple while supporting both required extraction directions.

An alternative production design could maintain both a min-heap and max-heap, or use a balanced tree, to make both min and max operations logarithmic.

## Persistence design

The queue state is stored in:

```text
data/priority-queue.json
```

Every mutating operation writes the current state to disk. Writes use a temporary file followed by an atomic rename, reducing the chance of leaving a partially written queue file after a failed write.

The persisted file contains the item collection rather than relying on the exact heap layout. When the process starts, the collection is loaded and heapified again.

## API

### Create a queue

```js
const PersistentPriorityQueue = require('./module');

const queue = new PersistentPriorityQueue('./data/priority-queue.json');
```

### Insert

```js
const item = queue.insert(10, { task: 'normal priority' });
const urgent = queue.insert(1, { task: 'urgent task' });
```

The returned object has the shape:

```js
{
  id: 'generated-uuid',
  priority: 1,
  value: { task: 'urgent task' }
}
```

You may also provide your own unique ID:

```js
queue.insert(5, 'send email', 'task-5');
```

### Peek

```js
queue.peek();       // smallest priority
queue.peek('min');  // smallest priority
queue.peek('max');  // largest priority
```

### Extract

```js
queue.extract_min();
queue.extract_max();
```

Both remove and return the selected item. They return `null` when the queue is empty.

### Update

```js
queue.update(item.id, 2);
queue.update(item.id, 2, { task: 'updated task' });
```

The item's priority is changed and the heap is repaired automatically.

### Delete

```js
queue.delete(item.id);
```

Returns the deleted item or `null` if the ID does not exist.

### Check whether empty

```js
queue.is_empty();
```

## Run the demo

Node.js 18+ is recommended.

```bash
node example.js
```

## Run tests

No third-party packages are required.

```bash
node test.js
```

## Real-world use cases

Priority queues are useful when work must be processed according to importance rather than arrival order. Examples include:

1. **Operating systems:** scheduling processes or jobs based on priority.
2. **Network routing:** processing packets or network events according to urgency.
3. **Dijkstra's algorithm:** selecting the next graph node with the smallest known distance.
4. **Customer support:** handling critical incidents before normal requests.
5. **Background job systems:** processing urgent jobs before lower-priority jobs.
6. **Event-driven systems:** processing the next event according to its scheduled time.

## Design notes

- JavaScript/Node.js was selected because the candidate requirements mention NodeJS and web technologies.
- No external npm dependency is required.
- The queue assigns UUIDs by default so individual records can be updated or deleted reliably.
- Equal priorities are resolved using the item ID to make behavior deterministic.
- The module contains the primary implementation as requested by the assignment.
