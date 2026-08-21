'use strict';

const fs = require('fs');
const path = require('path');
const PersistentPriorityQueue = require('./module');

const storagePath = path.join(__dirname, 'data', 'demo-queue.json');
if (fs.existsSync(storagePath)) fs.unlinkSync(storagePath);

const queue = new PersistentPriorityQueue(storagePath);

const normal = queue.insert(10, { task: 'Generate report' }, 'report');
queue.insert(1, { task: 'Handle production alert' }, 'production-alert');
queue.insert(5, { task: 'Review pull request' }, 'pull-request');

console.log('Initial minimum:', queue.peek());
console.log('Maximum:', queue.peek('max'));

queue.update(normal.id, 2, { task: 'Generate urgent report' });
console.log('After update:', queue.peek());

console.log('extract_min:', queue.extract_min());
console.log('delete pull-request:', queue.delete('pull-request'));
console.log('extract_max:', queue.extract_max());
console.log('Remaining empty?', queue.is_empty());

// Create a new instance to demonstrate persistence.
const restoredQueue = new PersistentPriorityQueue(storagePath);
console.log('Restored queue size:', restoredQueue.size());
console.log('Restored queue:', restoredQueue.peek());
