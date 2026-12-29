"""Build the 3 sections of the embodied robotics course from a single editable source."""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
INPUT = ROOT / "scripts/embodied.txt"
DEST = ROOT / "src/data/questions"
UNITS = ("loop", "vla", "collect", "lake", "train", "sim", "deploy", "value")
LABELS = "ABCDE"


def generate():
    groups = {"ch4-embodied": [], "sc4-embodied": [], "lab4-embodied": []}
    for i, line in enumerate(INPUT.read_text(encoding="utf-8").splitlines(), 1):
        fields = [f.strip() for f in line.split("|")]
        assert len(fields) in (14, 16) and all(fields), f"格式有误：{INPUT}:{i}"
        identifier, unit, focus, key, stem = fields[:5]
        n = (len(fields) - 6) // 2
        choices = fields[5:5 + n]
        analysis, *reasons = fields[5 + n:]
        assert len(set(choices)) == len(set(reasons)) == n, identifier
        assert unit in UNITS and len(key) < n and key == "".join(a for a in LABELS[:n] if a in key), identifier
        assert stem.endswith("？") and "。" in stem and (len(key) == 1 or "哪些" in stem), identifier
        lab = identifier.startswith("lab-")
        scene = identifier.startswith("s")
        section = "lab4-embodied" if lab else "sc4-embodied" if scene else "ch4-embodied"
        groups[section].append({
            "id": identifier, "unit": unit, "focus": focus, "stem": stem,
            "options": [{"label": LABELS[j], "text": opt, "reason": reasons[j]} for j, opt in enumerate(choices)],
            "answer": list(key), "type": "multiple" if len(key) > 1 else "single",
            "chapter": 4, "subChapter": section,
            "tags": [focus, "实操验证" if lab else "业务场景" if scene else "具身智能"],
            "analysis": analysis, "difficulty": 3 if lab else 2 if scene else 1,
            **({"kind": "practical"} if lab else {}),
        })
    base, scenes, labs = groups.values()
    assert [len(group) for group in groups.values()] == [60, 40, 16]
    keys = "\n".join(sorted(q["id"] + ":" + q["subChapter"] + ":" + "".join(q["answer"]) for q in base + scenes))
    assert sha256(keys.encode()).hexdigest() == "35529e90da4e62acd8aafea34ed6e20c55875f2b6ec40226c50b4cd169997563", "旧题号与答案位置不可错位"
    assert Counter(q["unit"] for q in labs) == {key: 2 for key in UNITS}
    for key in ["id", "stem", "focus"]:
        assert len({q[key] for q in base + scenes + labs}) == 116, key
    return base, scenes, labs


def write(path, items):
    path.write_text(json.dumps(items, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def update(check=False):
    base, scenes, labs = generate()
    scenario = json.loads((DEST / "scenario.json").read_text(encoding="utf-8"))
    by_id = {q["id"]: q for q in scenes}
    assert {q["id"] for q in scenario if q["chapter"] == 4} == set(by_id)
    # Other domains remain bit-for-bit unchanged, including manually tweaked items.
    for filename, data in [
        ("chapter4.json", base), ("scenario.json", [by_id.get(q["id"], q) for q in scenario]),
        ("practical.json", labs),
    ]:
        path = DEST / filename
        if check:
            assert json.loads(path.read_text(encoding="utf-8")) == data, f"{filename} 与题源不一致"
        else:
            write(path, data)
    print("具身智能 · 概念 60 / 场景 40 / 实操 16 · 8 单元")


if __name__ == "__main__":
    import sys
    update("--check" in sys.argv)
