#!/usr/bin/env python3
"""Regenerate tickets/LEDGER.md from the ticket files.

Fails when a ticket cites a requirement that docs/REQUIREMENTS.md does not define, when a ticket
cites no requirement, when a state is unknown, or when blocked_by names a ticket that does not exist.
A ledger nobody checks is a wish list.
"""
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
TICKETS = ROOT / "tickets"
REQS = ROOT / "docs" / "REQUIREMENTS.md"
LEDGER = TICKETS / "LEDGER.md"
STATES = ["OPEN", "BLOCKED", "PARKED", "DONE", "CUT"]


def field(text: str, name: str) -> str:
    m = re.search(rf"^{name}:\s*(.+)$", text, re.MULTILINE)
    return m.group(1).strip() if m else ""


def main() -> int:
    defined = set(re.findall(r"R-[A-Z]+-\d+", REQS.read_text(encoding="utf-8")))
    rows, problems = [], []
    counts = {s: 0 for s in STATES}
    ids = {p.stem.split("_")[0] for p in TICKETS.glob("*.md")}

    for path in sorted(TICKETS.glob("*.md")):
        if path.name == "LEDGER.md":
            continue
        text = path.read_text(encoding="utf-8")
        tid = field(text, "id") or path.stem.split("_")[0]
        title = field(text, "title").strip('"')
        state = field(text, "state") or "OPEN"
        reqs = re.findall(r"R-[A-Z]+-\d+", field(text, "requirements"))
        blocked = re.findall(r"[A-Z]{2}-\d+", field(text, "blocked_by"))
        if state not in counts:
            problems.append(f"{tid}: unknown state {state}")
        else:
            counts[state] += 1
        if tid.startswith("BS-"):
            pass  # a human blocker is owned by Temi and cites nothing
        elif not reqs:
            problems.append(f"{tid}: no requirement cited")
        else:
            missing = [r for r in reqs if r not in defined]
            if missing:
                problems.append(f"{tid}: undefined {', '.join(missing)}")
        for b in blocked:
            if b not in ids:
                problems.append(f"{tid}: blocked_by {b} does not exist")
        rows.append((tid, state, field(text, "estimate"), field(text, "gate"),
                     ", ".join(reqs) or "—", title, ", ".join(blocked) or "—"))

    try:
        head = subprocess.run(["git", "-C", str(ROOT), "rev-parse", "--short", "HEAD"],
                              capture_output=True, text=True, check=True).stdout.strip()
    except Exception:
        head = "uncommitted"

    total = len(rows)
    out = ["# back.it ticket ledger", "",
           "**Generated** by `tools/ledger.py` — do not edit by hand.", "",
           f"**Tickets:** {total}  ",
           "  ".join(f"**{s}:** {counts[s]}" for s in STATES if counts[s]) + "  ",
           f"**Requirements:** {len(defined)}  ",
           f"**Code base:** `{head}`  ",
           "**Deadline:** Tuesday 8 December 2026, 16:00 ET", "",
           "| id | state | est | gate | requirements | blocked_by | title |",
           "|---|---|---|---|---|---|---|"]
    for r in rows:
        out.append("| " + " | ".join(r) + " |")
    if problems:
        out += ["", "## Problems (build-breaking)", ""] + [f"- {p}" for p in problems]
    out += ["", "## The two rules", "",
            "1. Nothing is shown as executed without a signature on Solana.",
            "2. Native X unfurling is upside, never a promise."]
    LEDGER.write_text("\n".join(out) + "\n", encoding="utf-8")
    print(f"tickets={total} " + " ".join(f"{s}={counts[s]}" for s in STATES if counts[s]))
    if problems:
        print("PROBLEMS: " + "; ".join(problems))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
