/**
 * Binary min-heap supporting custom comparator.
 * Defaults to numeric ascending order.
 */
export class MinHeap {
  constructor(compare = (a, b) => a - b) {
    this._heap = [];
    this._compare = compare;
  }

  get size() {
    return this._heap.length;
  }

  push(item) {
    this._heap.push(item);
    this._siftUp(this._heap.length - 1);
  }

  pop() {
    if (this._heap.length === 0) {
      return undefined;
    }

    const top = this._heap[0];
    const last = this._heap.pop();

    if (this._heap.length > 0) {
      this._heap[0] = last;
      this._siftDown(0);
    }

    return top;
  }

  _siftUp(index) {
    let i = index;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this._compare(this._heap[i], this._heap[parent]) < 0) {
        [this._heap[i], this._heap[parent]] = [this._heap[parent], this._heap[i]];
        i = parent;
      } else {
        break;
      }
    }
  }

  _siftDown(index) {
    let i = index;
    const n = this._heap.length;

    while (true) {
      const left = 2 * i + 1;
      const right = 2 * i + 2;
      let smallest = i;

      if (left < n && this._compare(this._heap[left], this._heap[smallest]) < 0) {
        smallest = left;
      }
      if (right < n && this._compare(this._heap[right], this._heap[smallest]) < 0) {
        smallest = right;
      }

      if (smallest !== i) {
        [this._heap[i], this._heap[smallest]] = [this._heap[smallest], this._heap[i]];
        i = smallest;
      } else {
        break;
      }
    }
  }
}
