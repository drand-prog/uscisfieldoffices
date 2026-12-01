#!/usr/bin/env python3
"""
Ingest USCIS's monthly national N-400 performance workbook into the
dashboard's monthly dataset (data/n400_monthly.json).

Usage:
    python3 scripts/ingest_n400_monthly.py [data/raw/n400_monthly_national_*.xlsx]

This is a *different* report family from scripts/ingest_quarterly.py's
field-office quarterly reports: USCIS also publishes a single national
(not broken out by field office) monthly workbook with one row per month
and one sheet per form. This script reads only that workbook's "N-400"
sheet. Re-running replaces data/n400_monthly.json in full (the whole
month range lives in one workbook, unlike the quarterly reports which
arrive one file per quarter and get merged in place).

The dashboard only ever shows these monthly figures as a trailing
extension past the last quarter in data/n400_quarterly.json, and only
when "All Field Offices" is selected there (this report has no office
breakdown) -- see monthlyExtensionRows() in assets/app.js.
"""
import calendar
import datetime
import json
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = REPO_ROOT / "data" / "raw"
OUTPUT_PATH = REPO_ROOT / "data" / "n400_monthly.json"
SHEET_NAME = "N-400"

EXPECTED_HEADER = [
    "Forms Received",
    "Approvals",
    "Denials",
    "Completions",
    "Pending",
]


def fiscal_year_of(d: datetime.date) -> int:
    # USCIS fiscal years run October-September: Oct/Nov/Dec fall in the
    # *next* calendar year's fiscal year (e.g. Nov 2022 -> FY2023).
    return d.year + 1 if d.month >= 10 else d.year


def fiscal_quarter_of(d: datetime.date) -> int:
    return ((d.month - 10) % 12) // 3 + 1


def ingest_file(path: Path):
    import openpyxl

    wb = openpyxl.load_workbook(path, data_only=True)
    if SHEET_NAME not in wb.sheetnames:
        raise SystemExit(f"{path}: no '{SHEET_NAME}' sheet (found: {wb.sheetnames})")
    ws = wb[SHEET_NAME]

    rows = list(ws.iter_rows(values_only=True))
    header = [str(c).strip() if c is not None else None for c in rows[0]]
    for i, expected in enumerate(EXPECTED_HEADER, start=1):
        if header[i] != expected:
            raise SystemExit(
                f"{path}: unexpected column {i} header {header[i]!r} "
                f"(expected {expected!r}) -- sheet layout may have changed"
            )

    months = []
    for row in rows[1:]:
        if row[0] is None:
            continue
        date = row[0]
        if isinstance(date, datetime.datetime):
            date = date.date()
        if date.day != 1:
            raise SystemExit(f"{path}: expected a month-start date, got {date}")
        received, approved, denied, completions, pending = row[1:6]
        if completions is not None and completions != approved + denied:
            raise SystemExit(
                f"{path}: {date}: Completions ({completions}) != "
                f"Approvals + Denials ({approved}+{denied})"
            )
        period_end = date.replace(day=calendar.monthrange(date.year, date.month)[1])
        fy = fiscal_year_of(date)
        no_counts = {"received": False, "approved": False, "denied": False, "pending": False}
        months.append(
            {
                "periodStart": date.isoformat(),
                "periodEnd": period_end.isoformat(),
                "label": f"{date.strftime('%b')} {date.year}",
                "fy": fy,
                "fiscalQuarter": fiscal_quarter_of(date),
                "offices": {
                    "TOTAL": {
                        "code": "TOTAL",
                        "name": "All Field Offices (National)",
                        "state": None,
                        # This report isn't broken out by Naturalization vs.
                        # Military Naturalization the way the quarterly
                        # field-office reports are, so "nat" reuses the
                        # combined total as the best available proxy for the
                        # non-military-only rate the dashboard's Denial rate
                        # chart otherwise uses -- see the chart note this
                        # produces a caveat for in assets/app.js.
                        "nat": {
                            "received": received,
                            "approved": approved,
                            "denied": denied,
                            "pending": pending,
                        },
                        "mil": {
                            "received": None,
                            "approved": None,
                            "denied": None,
                            "pending": None,
                        },
                        "total": {
                            "received": received,
                            "approved": approved,
                            "denied": denied,
                            "pending": pending,
                        },
                        "suppressed": {"nat": no_counts, "mil": no_counts, "total": no_counts},
                    }
                },
            }
        )

    months.sort(key=lambda m: m["periodStart"])
    return months


def main(argv):
    if argv:
        path = Path(argv[0])
    else:
        candidates = sorted(RAW_DIR.glob("n400_monthly_national_*.xlsx"))
        if not candidates:
            print(__doc__)
            return 1
        path = candidates[-1]

    if not path.exists():
        print(f"not found: {path}", file=sys.stderr)
        return 1

    months = ingest_file(path)

    dataset = {
        "months": months,
        "sourceFile": path.name,
        "generatedNote": (
            "Generated by scripts/ingest_n400_monthly.py from USCIS's monthly "
            "national (not field-office-level) N-400 workbook. Do not hand-edit; "
            "re-run the script against the source workbook instead."
        ),
    }
    OUTPUT_PATH.write_text(json.dumps(dataset, indent=2, sort_keys=False) + "\n")
    print(f"wrote {OUTPUT_PATH} ({len(months)} months, {months[0]['label']}..{months[-1]['label']})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
