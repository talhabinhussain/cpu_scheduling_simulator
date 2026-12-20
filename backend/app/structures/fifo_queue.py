from __future__ import annotations


class FifoQueue[T]:
    """First-In-First-Out queue backed by a list with a moving head index.

    enqueue / dequeue / peek are all O(1) amortized.
    """

    def __init__(self) -> None:
        self._items: list[T] = []
        self._head = 0

    def enqueue(self, item: T) -> None:
        self._items.append(item)

    def dequeue(self) -> T:
        if self.is_empty():
            raise IndexError("dequeue from empty FIFO queue")
        item = self._items[self._head]
        self._head += 1
        if self._head > 64 and self._head * 2 >= len(self._items):
            self._items = self._items[self._head :]
            self._head = 0
        return item

    def peek(self) -> T:
        if self.is_empty():
            raise IndexError("peek from empty FIFO queue")
        return self._items[self._head]

    def is_empty(self) -> bool:
        return self._head >= len(self._items)

    def size(self) -> int:
        return len(self._items) - self._head

    def __len__(self) -> int:
        return self.size()
