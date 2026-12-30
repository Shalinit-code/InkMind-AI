from typing import Any, Dict, List


def clamp_box(box: List[int]) -> List[int]:
    ymin = max(0, min(1000, int(box[0])))
    xmin = max(0, min(1000, int(box[1])))
    ymax = max(ymin + 1, min(1000, int(box[2])))
    xmax = max(xmin + 1, min(1000, int(box[3])))
    return [ymin, xmin, ymax, xmax]


def find_matches(tokens: List[Dict[str, Any]], query: str, case_sensitive: bool = False) -> List[Dict[str, Any]]:
    target = (query or "").strip()
    if not target:
        return []

    cmp_target = target if case_sensitive else target.lower()
    matches: List[Dict[str, Any]] = []

    for idx, token in enumerate(tokens):
        text = str(token.get("text", ""))
        haystack = text if case_sensitive else text.lower()
        box = token.get("box_2d", [0, 0, 100, 100])
        if len(box) != 4:
            continue

        start = 0
        occ = 0
        while start <= len(haystack) - len(cmp_target):
            found = haystack.find(cmp_target, start)
            if found == -1:
                break
            width = box[3] - box[1]
            sub_x1 = box[1] + (found / max(1, len(text))) * width
            sub_x2 = box[1] + ((found + len(cmp_target)) / max(1, len(text))) * width
            matches.append({
                "id": f"m-{idx}-{occ}",
                "matchedText": text[found : found + len(cmp_target)],
                "tokenText": text,
                "lineIndex": int(token.get("lineIndex", 0)),
                "box_2d": clamp_box([box[0], sub_x1, box[2], sub_x2]),
                "confidence": token.get("confidence"),
                "matchType": "exact-token" if haystack == cmp_target else "substring",
            })
            start = found + len(cmp_target)
            occ += 1

    return matches
