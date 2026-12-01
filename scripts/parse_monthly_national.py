"""
Shared helpers for ingesting USCIS's monthly national (not field-office-
level) performance workbook -- see ingest_n400_monthly.py and
ingest_i485_monthly.py, which each read one or more of its sheets. Every
sheet in that workbook shares the same layout: one row per month, columns
Forms Received / Approvals / Denials / Completions / Pending (plus Pending
Over 6 Months / Avg. Processing Time / Denial Rate, which none of the
ingest scripts currently use).
"""
import calendar
import datetime

EXPECTED_HEADER = ["Forms Received", "Approvals", "Denials", "Completions", "Pending"]


def fiscal_year_of(d: datetime.date) -> int:
    # USCIS fiscal years run October-September: Oct/Nov/Dec fall in the
    # *next* calendar year's fiscal year (e.g. Nov 2022 -> FY2023).
    return d.year + 1 if d.month >= 10 else d.year


def fiscal_quarter_of(d: datetime.date) -> int:
    return ((d.month - 10) % 12) // 3 + 1


def read_sheet_rows(wb, sheet_name, path):
    """{date, received, approved, denied, pending} per month, sorted
    chronologically, validating the header and that Completions ==
    Approvals + Denials."""
    if sheet_name not in wb.sheetnames:
        raise SystemExit(f"{path}: no {sheet_name!r} sheet (found: {wb.sheetnames})")
    ws = wb[sheet_name]
    rows = list(ws.iter_rows(values_only=True))
    header = [str(c).strip() if c is not None else None for c in rows[0]]
    for i, expected in enumerate(EXPECTED_HEADER, start=1):
        if header[i] != expected:
            raise SystemExit(
                f"{path} [{sheet_name}]: unexpected column {i} header {header[i]!r} "
                f"(expected {expected!r}) -- sheet layout may have changed"
            )
    out = []
    for row in rows[1:]:
        if row[0] is None:
            continue
        date = row[0]
        if isinstance(date, datetime.datetime):
            date = date.date()
        if date.day != 1:
            raise SystemExit(f"{path} [{sheet_name}]: expected a month-start date, got {date}")
        received, approved, denied, completions, pending = row[1:6]
        if completions is not None and completions != approved + denied:
            raise SystemExit(
                f"{path} [{sheet_name}]: {date}: Completions ({completions}) != "
                f"Approvals + Denials ({approved}+{denied})"
            )
        out.append(
            {"date": date, "received": received, "approved": approved, "denied": denied, "pending": pending}
        )
    out.sort(key=lambda r: r["date"])
    return out


def month_period(date: datetime.date) -> dict:
    """{periodStart, periodEnd, label, fy, fiscalQuarter} for a month-start date."""
    period_end = date.replace(day=calendar.monthrange(date.year, date.month)[1])
    return {
        "periodStart": date.isoformat(),
        "periodEnd": period_end.isoformat(),
        "label": f"{date.strftime('%b')} {date.year}",
        "fy": fiscal_year_of(date),
        "fiscalQuarter": fiscal_quarter_of(date),
    }


def no_counts_suppressed(buckets):
    return {bucket: {"received": False, "approved": False, "denied": False, "pending": False} for bucket in buckets}
