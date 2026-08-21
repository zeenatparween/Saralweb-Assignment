'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const PersistentPriorityQueue = require('./module');

const testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saralweb-pq-'));
const storagePath = path.join(testDir, 'queue.json');

try {
  const queue = new PersistentPriorityQueue(storagePath);

  assert.strictEqual(queue.is_empty(), true);

  const low = queue.insert(1, 'urgent', 'urgent');
  queue.insert(10, 'low', 'low');
  queue.insert(5, 'normal', 'normal');

  assert.strictEqual(queue.size(), 3);
  assert.strictEqual(queue.peek().id, 'urgent');
  assert.strictEqual(queue.peek('max').id, 'low');

  const min = queue.extract_min();
  assert.strictEqual(min.id, low.id);
  assert.strictEqual(min.value, 'urgent');

  queue.update('low', 2, 'updated low');
  assert.strictEqual(queue.peek().id, 'low');
  assert.strictEqual(queue.peek().value, 'updated low');

  const deleted = queue.delete('normal');
  assert.strictEqual(deleted.id, 'normal');
  assert.strictEqual(queue.size(), 1);

  // Persistence check: construct a new queue using the same file.
  const restored = new PersistentPriorityQueue(storagePath);
  assert.strictEqual(restored.size(), 1);
  assert.strictEqual(restored.peek().id, 'low');
  assert.strictEqual(restored.peek().priority, 2);

  assert.strictEqual(restored.extract_max().id, 'low');
  assert.strictEqual(restored.is_empty(), true);
  assert.strictEqual(restored.extract_min(), null);

  console.log('All tests passed.');
} finally {
  fs.rmSync(testDir, { recursive: true, force: true });
}
