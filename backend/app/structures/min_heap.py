from __future__ import annotations

from collections.abc import Callable, Iterable, Iterator


class MinHeap[T]:
    """Binary min-heap with an optional key function.

    insert / extract_min are O(log n), peek_min is O(1), build is O(n).
    """

    def __init__(self, key: Callable[[T], object] | None = None) -> None:
        self._data: list[T] = []
        self._key: Callable[[T], object] = key if key is not None else (lambda item: item)

    def insert(self, item: T) -> None:
        self._data.append(item)
        self.heapify_up(len(self._data) - 1)

    def extract_min(self) -> T:
        if self.is_empty():
            raise IndexError("extract_min from empty heap")
        minimum = self._data[0]
        last = self._data.pop()
        if self._data:
            self._data[0] = last
            self.heapify_down(0)
        return minimum

    def peek_min(self) -> T:
        if self.is_empty():
            raise IndexError("peek_min from empty heap")
        return self._data[0]

    def build(self, items: Iterable[T]) -> None:
        self._data = list(items)
        for index in range(len(self._data) // 2 - 1, -1, -1):
            self.heapify_down(index)

    def heapify_up(self, index: int) -> None:
        while index > 0:
            parent = (index - 1) // 2
            if self._key(self._data[index]) < self._key(self._data[parent]):
                self._swap(index, parent)
                index = parent
            else:
                break

    def heapify_down(self, index: int) -> None:
        size = len(self._data)
        while True:
            left = 2 * index + 1
            right = left + 1
            smallest = index
            if left < size and self._key(self._data[left]) < self._key(self._data[smallest]):
                smallest = left
            if right < size and self._key(self._data[right]) < self._key(self._data[smallest]):
                smallest = right
            if smallest == index:
                break
            self._swap(index, smallest)
            index = smallest

    def is_empty(self) -> bool:
        return len(self._data) == 0

    def size(self) -> int:
        return len(self._data)

    def _swap(self, first: int, second: int) -> None:
        self._data[first], self._data[second] = self._data[second], self._data[first]

    def __len__(self) -> int:
        return len(self._data)

    def __iter__(self) -> Iterator[T]:
        return iter(self._data)
