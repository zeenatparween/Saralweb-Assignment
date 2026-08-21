'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

/**
 * Persistent Priority Queue
 *
 * A binary-heap based priority queue whose state is persisted to a JSON file.
 * The queue supports both min-priority and max-priority extraction while
 * maintaining a single canonical collection in memory and on disk.
 */
class PersistentPriorityQueue {
  /**
   * @param {string} [storagePath] Path to the JSON persistence file.
   */
  constructor(storagePath = path.join(__dirname, 'data', 'priority-queue.json')) {
    this.storagePath = path.resolve(storagePath);
    this.items = [];
    this.indexById = new Map();
    this._load();
  }

  /** Insert a new item and persist the updated queue. */
  insert(priority, value, id = crypto.randomUUID()) {
    this._validatePriority(priority);
    this._validateId(id);

    if (this.indexById.has(id)) {
      throw new Error(`An item with id '${id}' already exists`);
    }

    const item = { id, priority: Number(priority), value };
    this.items.push(item);
    this.indexById.set(id, this.items.length - 1);
    this._siftUp(this.items.length - 1);
    this._persist();
    return this._clone(item);
  }

  /** Remove and return the item with the smallest priority. */
  extract_min() {
    return this._extractByPriority('min');
  }

  /** Remove and return the item with the largest priority. */
  extract_max() {
    return this._extractByPriority('max');
  }

  /**
   * Return the highest-priority item without removing it.
   * By default this means the smallest numeric priority. Pass 'max' for the
   * largest numeric priority.
   */
  peek(order = 'min') {
    this._validateOrder(order);
    if (this.items.length === 0) return null;

    let bestIndex = 0;
    for (let i = 1; i < this.items.length; i += 1) {
      if (this._comesBefore(this.items[i], this.items[bestIndex], order)) {
        bestIndex = i;
      }
    }
    return this._clone(this.items[bestIndex]);
  }

  /**
   * Update an existing item's priority and optionally its value.
   * @param {string} id
   * @param {number} newPriority
   * @param {*} [newValue]
   */
  update(id, newPriority, newValue) {
    this._validateId(id);
    this._validatePriority(newPriority);

    const index = this.indexById.get(id);
    if (index === undefined) return null;

    const oldPriority = this.items[index].priority;
    this.items[index].priority = Number(newPriority);

    if (arguments.length >= 3) {
      this.items[index].value = newValue;
    }

    if (this.items[index].priority < oldPriority) {
      this._siftUp(index);
    } else if (this.items[index].priority > oldPriority) {
      this._siftDown(index);
    }

    this._persist();
    return this._clone(this.items[this.indexById.get(id)]);
  }

  /** Delete an item by id and persist the updated queue. */
  delete(id) {
    this._validateId(id);

    const index = this.indexById.get(id);
    if (index === undefined) return null;

    const removed = this._removeAt(index);
    this._persist();
    return this._clone(removed);
  }

  /** Return true when there are no items in the queue. */
  is_empty() {
    return this.items.length === 0;
  }

  /** Return the current number of items. Useful for tests/diagnostics. */
  size() {
    return this.items.length;
  }

  // -----------------------------------------------------------------------
  // Binary min-heap internals
  // -----------------------------------------------------------------------

  _siftUp(index) {
    let current = index;
    while (current > 0) {
      const parent = Math.floor((current - 1) / 2);
      if (this.items[parent].priority <= this.items[current].priority) break;
      this._swap(parent, current);
      current = parent;
    }
  }

  _siftDown(index) {
    let current = index;

    while (true) {
      const left = current * 2 + 1;
      const right = current * 2 + 2;
      let smallest = current;

      if (
        left < this.items.length &&
        this.items[left].priority < this.items[smallest].priority
      ) {
        smallest = left;
      }

      if (
        right < this.items.length &&
        this.items[right].priority < this.items[smallest].priority
      ) {
        smallest = right;
      }

      if (smallest === current) break;
      this._swap(current, smallest);
      current = smallest;
    }
  }

  _swap(a, b) {
    [this.items[a], this.items[b]] = [this.items[b], this.items[a]];
    this.indexById.set(this.items[a].id, a);
    this.indexById.set(this.items[b].id, b);
  }

  _extractByPriority(order) {
    this._validateOrder(order);
    if (this.items.length === 0) return null;

    let bestIndex = 0;
    for (let i = 1; i < this.items.length; i += 1) {
      if (this._comesBefore(this.items[i], this.items[bestIndex], order)) {
        bestIndex = i;
      }
    }

    const removed = this._removeAt(bestIndex);
    this._persist();
    return this._clone(removed);
  }

  _removeAt(index) {
    const lastIndex = this.items.length - 1;
    const removed = this.items[index];
    this.indexById.delete(removed.id);

    if (index !== lastIndex) {
      this.items[index] = this.items[lastIndex];
      this.indexById.set(this.items[index].id, index);
    }
    this.items.pop();

    if (index < this.items.length) {
      const parent = Math.floor((index - 1) / 2);
      if (index > 0 && this.items[index].priority < this.items[parent].priority) {
        this._siftUp(index);
      } else {
        this._siftDown(index);
      }
    }

    return removed;
  }

  _comesBefore(a, b, order) {
    if (a.priority !== b.priority) {
      return order === 'min' ? a.priority < b.priority : a.priority > b.priority;
    }
    // Deterministic tie-breaking makes behavior predictable across runs.
    return a.id < b.id;
  }

  // -----------------------------------------------------------------------
  // Persistence
  // -----------------------------------------------------------------------

  _load() {
    try {
      if (!fs.existsSync(this.storagePath)) return;

      const raw = fs.readFileSync(this.storagePath, 'utf8');
      if (!raw.trim()) return;

      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.items)) {
        throw new Error('Invalid queue file: expected an items array');
      }

      this.items = parsed.items.map((item) => {
        if (!item || typeof item.id !== 'string') {
          throw new Error('Invalid queue file: every item needs a string id');
        }
        this._validatePriority(item.priority);
        return { id: item.id, priority: Number(item.priority), value: item.value };
      });

      this._rebuildIndex();
      // Re-heapify after loading, so the persisted file remains a portable
      // representation of the queue rather than a required heap layout.
      for (let i = Math.floor(this.items.length / 2) - 1; i >= 0; i -= 1) {
        this._siftDown(i);
      }
    } catch (error) {
      throw new Error(`Failed to load priority queue: ${error.message}`);
    }
  }

  _persist() {
    const directory = path.dirname(this.storagePath);
    fs.mkdirSync(directory, { recursive: true });

    const payload = JSON.stringify(
      {
        version: 1,
        updatedAt: new Date().toISOString(),
        items: this.items,
      },
      null,
      2
    );

    // Atomic replace: write a temporary file first, then rename it.
    const temporaryPath = `${this.storagePath}.tmp`;
    fs.writeFileSync(temporaryPath, payload, 'utf8');
    fs.renameSync(temporaryPath, this.storagePath);
  }

  _rebuildIndex() {
    this.indexById.clear();
    for (let i = 0; i < this.items.length; i += 1) {
      if (this.indexById.has(this.items[i].id)) {
        throw new Error(`Invalid queue file: duplicate id '${this.items[i].id}'`);
      }
      this.indexById.set(this.items[i].id, i);
    }
  }

  _validatePriority(priority) {
    if (typeof priority !== 'number' || !Number.isFinite(priority)) {
      throw new TypeError('Priority must be a finite number');
    }
  }

  _validateId(id) {
    if (typeof id !== 'string' || id.trim() === '') {
      throw new TypeError('id must be a non-empty string');
    }
  }

  _validateOrder(order) {
    if (order !== 'min' && order !== 'max') {
      throw new TypeError("order must be either 'min' or 'max'");
    }
  }

  _clone(item) {
    if (item === null || item === undefined) return item;
    return { ...item };
  }
}

module.exports = PersistentPriorityQueue;
module.exports.PersistentPriorityQueue = PersistentPriorityQueue;
