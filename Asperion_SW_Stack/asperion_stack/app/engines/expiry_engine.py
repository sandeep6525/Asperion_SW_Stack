"""
Asperion Enterprise OS - Shared Calendar-Based Expiry Calculation Engine
"""
import calendar
from datetime import date, datetime
from typing import Optional, Dict, Any


def add_calendar_months(base: date, months: int) -> date:
    """Add calendar months accurately, clamping to month-end (handles leap years)."""
    month = base.month - 1 + months
    year = base.year + month // 12
    month = month % 12 + 1
    day = min(base.day, calendar.monthrange(year, month)[1])
    return date(year, month, day)


def parse_expiry_date(val: Any) -> Optional[date]:
    if val is None:
        return None
    if isinstance(val, datetime):
        return val.date()
    if isinstance(val, date):
        return val
    s = str(val).strip()
    if not s:
        return None
    try:
        return date.fromisoformat(s[:10])
    except ValueError:
        return None


def classify_expiry(expiry_val: Any, today: Optional[date] = None) -> Dict[str, Any]:
    """
    Classify an expiry date using exact calendar-month thresholds:
      - expiry < today: EXPIRED
      - today <= expiry <= +1 month: CRITICAL_1M
      - +1 month < expiry <= +3 months: WARNING_3M
      - +3 months < expiry <= +6 months: WARNING_6M
      - > +6 months: OK
    """
    ref = today or date.today()
    exp = parse_expiry_date(expiry_val)
    if exp is None:
        return {"expiry_status": "NOT_SET", "remaining_days": None, "remaining_period_label": "No expiry date"}

    remaining = (exp - ref).days
    if exp < ref:
        status = "EXPIRED"
        days_ago = abs(remaining)
        label = f"Expired {days_ago} day{'s' if days_ago != 1 else ''} ago"
    elif exp == ref:
        status = "CRITICAL_1M"
        label = "Expires today"
    elif exp <= add_calendar_months(ref, 1):
        status = "CRITICAL_1M"
        label = f"{remaining} day{'s' if remaining != 1 else ''} remaining"
    elif exp <= add_calendar_months(ref, 3):
        status = "WARNING_3M"
        months = max(1, round(remaining / 30))
        label = f"{months} month{'s' if months != 1 else ''} remaining"
    elif exp <= add_calendar_months(ref, 6):
        status = "WARNING_6M"
        months = max(3, round(remaining / 30))
        label = f"{months} months remaining"
    else:
        status = "OK"
        months = max(6, round(remaining / 30))
        label = f"{months} months remaining"

    return {"expiry_status": status, "remaining_days": remaining, "remaining_period_label": label}
