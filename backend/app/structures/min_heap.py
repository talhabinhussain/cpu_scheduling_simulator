from __future__ import annotations

from collections.abc import Callable, Iterable, Iterator
from typing import Any

HeapEventCallback = Callable[[str, str | None, str, dict[str, Any]], None]


class MinHeap[T]:
    """Binary min-heap with an optional key function and event callback.

    insert / extract_min are O(log n), peek_min is O(1), build is O(n).
    Events are only emitted when an ``on_event`` callback is supplied.
    """

    def __init__(
        self,
        key: Callable[[T], object] | None = None,
        on_event: HeapEventCallback | None = None,
        label: Callable[[T], str] | None = None,
    ) -> None:
        self._data: list[T] = []
        self._key: Callable[[T], object] = key if key is not None else (lambda item: item)
        self._on_event = on_event
        self._label = label

    def _label_of(self, item: T | None) -> str | None:
        if item is None or self._label is None:
            return None
        return self._label(item)

    def _key_repr(self, item: T) -> Any:
        """Return a JSON-friendly representation of an item's current key."""
        value = self._key(item)
        return list(value) if isinstance(value, tuple) else value

    def _emit(
        self,
        event_type: str,
        description: str,
        item: T | None = None,
        **details: Any,
    ) -> None:
        if self._on_event is None:
            return
        payload: dict[str, Any] = {"structure": "min_heap", "heap_size": len(self._data)}
        payload.update(details)
        self._on_event(event_type, self._label_of(item), description, payload)

    def insert(self, item: T) -> None:
        self._data.append(item)
        index = len(self._data) - 1
        label = self._label_of(item) or "item"
        self._emit(
            "heap_insert",
            f"Inserted {label} at index {index}",
            item,
            index=index,
            key=self._key_repr(item),
        )
        self.heapify_up(index)

    def extract_min(self) -> T:
        if self.is_empty():
            raise IndexError("extract_min from empty heap")
        minimum = self._data[0]
        size_before = len(self._data)
        last = self._data.pop()
        label = self._label_of(minimum) or "item"
        self._emit(
            "heap_extract",
            f"Extracted minimum {label} from root (index 0)",
            minimum,
            index=0,
            key=self._key_repr(minimum),
            size_before=size_before,
            last_pid=self._label_of(last),
            last_key=self._key_repr(last),
        )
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
        size = len(self._data)
        self._emit(
            "heap_build_start",
            f"Started building min-heap from {size} item(s)",
            size=size,
        )
        for index in range(size // 2 - 1, -1, -1):
            self.heapify_down(index)
        root = self._data[0] if self._data else None
        self._emit(
            "heap_build_complete",
            f"Completed min-heap build with {size} item(s)",
            root,
            size=size,
            root_key=self._key_repr(root) if root is not None else None,
        )

    def heapify_up(self, index: int) -> None:
        start_index = index
        moved = self._data[index]
        swaps = 0
        self._emit(
            "heapify_up_start",
            f"Heapify-up started at index {index}",
            moved,
            index=index,
            key=self._key_repr(moved),
        )
        while index > 0:
            parent = (index - 1) // 2
            child_item = self._data[index]
            parent_item = self._data[parent]
            child_key = self._key(child_item)
            parent_key = self._key(parent_item)
            child_wins = child_key < parent_key
            self._emit(
                "heap_compare",
                f"Compared child index {index} with parent index {parent}",
                child_item,
                index=index,
                child_index=index,
                parent_index=parent,
                child_key=self._key_repr(child_item),
                parent_key=self._key_repr(parent_item),
                winner="child" if child_wins else "parent",
                operation="heapify_up",
            )
            if not child_wins:
                break
            self._swap(index, parent, operation="heapify_up")
            swaps += 1
            index = parent
        self._emit(
            "heapify_up_complete",
            f"Heapify-up completed at index {index} after {swaps} swap(s)",
            moved,
            start_index=start_index,
            final_index=index,
            swaps=swaps,
        )

    def heapify_down(self, index: int) -> None:
        size = len(self._data)
        if index >= size:
            return
        start_index = index
        moved = self._data[index]
        swaps = 0
        self._emit(
            "heapify_down_start",
            f"Heapify-down started at index {index}",
            moved,
            index=index,
            key=self._key_repr(moved),
        )
        while True:
            left = 2 * index + 1
            right = left + 1
            smallest = index
            if left < size:
                left_item = self._data[left]
                current_item = self._data[smallest]
                left_key = self._key(left_item)
                current_key = self._key(current_item)
                left_wins = left_key < current_key
                self._emit(
                    "heap_compare",
                    f"Compared left child index {left} with index {smallest}",
                    left_item,
                    index=smallest,
                    child_index=left,
                    parent_key=self._key_repr(current_item),
                    child_key=self._key_repr(left_item),
                    winner="child" if left_wins else "parent",
                    operation="heapify_down",
                )
                if left_wins:
                    smallest = left
            if right < size:
                right_item = self._data[right]
                current_item = self._data[smallest]
                right_key = self._key(right_item)
                current_key = self._key(current_item)
                right_wins = right_key < current_key
                self._emit(
                    "heap_compare",
                    f"Compared right child index {right} with index {smallest}",
                    right_item,
                    index=smallest,
                    child_index=right,
                    parent_key=self._key_repr(current_item),
                    child_key=self._key_repr(right_item),
                    winner="child" if right_wins else "parent",
                    operation="heapify_down",
                )
                if right_wins:
                    smallest = right
            if smallest == index:
                break
            self._swap(index, smallest, operation="heapify_down")
            swaps += 1
            index = smallest
        self._emit(
            "heapify_down_complete",
            f"Heapify-down completed at index {index} after {swaps} swap(s)",
            moved,
            start_index=start_index,
            final_index=index,
            swaps=swaps,
        )

    def is_empty(self) -> bool:
        return len(self._data) == 0

    def size(self) -> int:
        return len(self._data)

    def _swap(self, first: int, second: int, *, operation: str) -> None:
        first_item = self._data[first]
        second_item = self._data[second]
        self._data[first], self._data[second] = second_item, first_item
        self._emit(
            "heap_swap",
            f"Swapped index {first} with index {second}",
            first_item,
            first_index=first,
            second_index=second,
            first_pid=self._label_of(first_item),
            second_pid=self._label_of(second_item),
            first_key=self._key_repr(first_item),
            second_key=self._key_repr(second_item),
            operation=operation,
        )

    def __len__(self) -> int:
        return len(self._data)

    def __iter__(self) -> Iterator[T]:
        return iter(self._data)
