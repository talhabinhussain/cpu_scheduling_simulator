from __future__ import annotations


class CircularQueue[T]:
    """Fixed-capacity circular queue using front/rear pointers."""

    def __init__(self, capacity: int) -> None:
        if capacity <= 0:
            raise ValueError("capacity must be a positive integer")
        self._capacity = capacity
        self._data: list[T | None] = [None] * capacity
        self._front = 0
        self._rear = 0
        self._size = 0

    @property
    def capacity(self) -> int:
        return self._capacity

    def enqueue(self, item: T) -> None:
        if self.is_full():
            raise IndexError("enqueue on full circular queue")
        self._data[self._rear] = item
        self._rear = (self._rear + 1) % self._capacity
        self._size += 1

    def dequeue(self) -> T:
        if self.is_empty():
            raise IndexError("dequeue from empty circular queue")
        item = self._data[self._front]
        self._data[self._front] = None
        self._front = (self._front + 1) % self._capacity
        self._size -= 1
        return item  # type: ignore[return-value]

    def peek(self) -> T:
        if self.is_empty():
            raise IndexError("peek from empty circular queue")
        return self._data[self._front]  # type: ignore[return-value]

    def is_empty(self) -> bool:
        return self._size == 0

    def is_full(self) -> bool:
        return self._size == self._capacity

    def size(self) -> int:
        return self._size

    def __len__(self) -> int:
        return self._size
