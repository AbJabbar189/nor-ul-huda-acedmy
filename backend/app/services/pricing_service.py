"""
Pricing Service
===============
Server-authoritative tuition and pricing calculation for courses.
Guarantees that client-submitted amounts are never trusted or authoritative.
"""
from typing import Tuple
from app.models.course import Course


def calculate_course_payable_amount(course: Course) -> Tuple[float, bool]:
    """
    Calculate the payable tuition amount in PKR for a given course.
    Returns:
        (payable_amount: float, is_free: bool)
    """
    price = float(course.price_pkr) if course.price_pkr is not None else 0.0
    discount = (
        float(course.discount_price_pkr)
        if course.discount_price_pkr is not None
        else None
    )

    if price <= 0.0:
        return 0.0, True

    if discount is not None and 0.0 <= discount < price:
        return round(discount, 2), discount == 0.0

    return round(price, 2), False
