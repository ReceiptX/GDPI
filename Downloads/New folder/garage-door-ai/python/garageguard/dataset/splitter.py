from __future__ import annotations

import random
from typing import Dict, Iterable, List


def assign_splits(
    sources: Iterable[str], val_ratio: float, test_ratio: float, seed: int
) -> Dict[str, str]:
    items: List[str] = sorted(set(sources))
    rnd = random.Random(seed)
    rnd.shuffle(items)
    total = len(items)
    val_count = max(0, int(total * val_ratio))
    test_count = max(0, int(total * test_ratio))
    val_set = set(items[:val_count])
    test_set = set(items[val_count : val_count + test_count])
    mapping: Dict[str, str] = {}
    for s in items:
        if s in val_set:
            mapping[s] = "val"
        elif s in test_set:
            mapping[s] = "test"
        else:
            mapping[s] = "train"
    return mapping
