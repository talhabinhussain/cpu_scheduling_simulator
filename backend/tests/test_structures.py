from __future__ import annotations

import pytest

from app.structures.circular_queue import CircularQueue
from app.structures.fifo_queue import FifoQueue
from app.structures.min_heap import MinHeap


class TestFifoQueue:
    def test_empty_queue(self) -> None:
        queue: FifoQueue[int] = FifoQueue()
        assert queue.is_empty()
        assert queue.size() == 0
        assert len(queue) == 0
        with pytest.raises(IndexError):
            queue.dequeue()
        with pytest.raises(IndexError):
            queue.peek()

    def test_fifo_order(self) -> None:
        queue: FifoQueue[str] = FifoQueue()
        queue.enqueue("a")
        queue.enqueue("b")
        queue.enqueue("c")
        assert queue.peek() == "a"
        assert queue.size() == 3
        assert queue.dequeue() == "a"
        assert queue.dequeue() == "b"
        assert queue.peek() == "c"
        assert queue.dequeue() == "c"
        assert queue.is_empty()

    def test_interleaved_operations(self) -> None:
        queue: FifoQueue[int] = FifoQueue()
        for value in range(5):
            queue.enqueue(value)
        assert queue.dequeue() == 0
        queue.enqueue(5)
        assert queue.dequeue() == 1
        assert queue.dequeue() == 2
        assert queue.dequeue() == 3
        assert queue.dequeue() == 4
        assert queue.dequeue() == 5
        assert queue.is_empty()

    def test_compaction_keeps_order(self) -> None:
        queue: FifoQueue[int] = FifoQueue()
        for value in range(200):
            queue.enqueue(value)
        for value in range(150):
            assert queue.dequeue() == value
        assert queue.size() == 50
        assert queue.peek() == 150


class TestCircularQueue:
    def test_invalid_capacity(self) -> None:
        with pytest.raises(ValueError):
            CircularQueue(0)
        with pytest.raises(ValueError):
            CircularQueue(-1)

    def test_empty_queue(self) -> None:
        queue: CircularQueue[int] = CircularQueue(3)
        assert queue.is_empty()
        assert not queue.is_full()
        assert queue.size() == 0
        with pytest.raises(IndexError):
            queue.dequeue()
        with pytest.raises(IndexError):
            queue.peek()

    def test_fill_and_overflow(self) -> None:
        queue: CircularQueue[int] = CircularQueue(3)
        queue.enqueue(1)
        queue.enqueue(2)
        queue.enqueue(3)
        assert queue.is_full()
        assert queue.size() == 3
        assert queue.peek() == 1
        with pytest.raises(IndexError):
            queue.enqueue(4)

    def test_wraparound_order(self) -> None:
        queue: CircularQueue[int] = CircularQueue(3)
        queue.enqueue(1)
        queue.enqueue(2)
        assert queue.dequeue() == 1
        queue.enqueue(3)
        queue.enqueue(4)
        assert queue.is_full()
        assert queue.dequeue() == 2
        assert queue.dequeue() == 3
        queue.enqueue(5)
        assert queue.dequeue() == 4
        assert queue.dequeue() == 5
        assert queue.is_empty()

    def test_capacity_one(self) -> None:
        queue: CircularQueue[str] = CircularQueue(1)
        queue.enqueue("x")
        assert queue.is_full()
        with pytest.raises(IndexError):
            queue.enqueue("y")
        assert queue.dequeue() == "x"
        assert queue.is_empty()
        queue.enqueue("z")
        assert queue.dequeue() == "z"


class TestMinHeap:
    def test_empty_heap(self) -> None:
        heap: MinHeap[int] = MinHeap()
        assert heap.is_empty()
        assert heap.size() == 0
        with pytest.raises(IndexError):
            heap.extract_min()
        with pytest.raises(IndexError):
            heap.peek_min()

    def test_insert_and_extract_sorted(self) -> None:
        heap: MinHeap[int] = MinHeap()
        for value in [5, 3, 8, 1, 9, 2, 7]:
            heap.insert(value)
        assert heap.peek_min() == 1
        assert heap.size() == 7
        extracted = [heap.extract_min() for _ in range(7)]
        assert extracted == [1, 2, 3, 5, 7, 8, 9]
        assert heap.is_empty()

    def test_duplicates(self) -> None:
        heap: MinHeap[int] = MinHeap()
        for value in [4, 1, 4, 1, 2]:
            heap.insert(value)
        extracted = [heap.extract_min() for _ in range(5)]
        assert extracted == [1, 1, 2, 4, 4]

    def test_custom_key(self) -> None:
        heap: MinHeap[tuple[str, int]] = MinHeap(key=lambda item: (item[1], item[0]))
        heap.insert(("b", 2))
        heap.insert(("a", 2))
        heap.insert(("c", 1))
        assert heap.extract_min() == ("c", 1)
        assert heap.extract_min() == ("a", 2)
        assert heap.extract_min() == ("b", 2)

    def test_build_is_valid_heap(self) -> None:
        heap: MinHeap[int] = MinHeap()
        heap.build([9, 4, 7, 1, 8, 2, 6])
        assert heap.size() == 7
        assert heap.peek_min() == 1
        extracted = [heap.extract_min() for _ in range(7)]
        assert extracted == [1, 2, 4, 6, 7, 8, 9]

    def test_build_empty_and_single(self) -> None:
        heap: MinHeap[int] = MinHeap()
        heap.build([])
        assert heap.is_empty()
        heap.build([42])
        assert heap.peek_min() == 42

    def test_single_element(self) -> None:
        heap: MinHeap[int] = MinHeap()
        heap.insert(10)
        assert heap.peek_min() == 10
        assert heap.extract_min() == 10
        assert heap.is_empty()
