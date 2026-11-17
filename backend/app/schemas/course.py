from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict


class CourseTranslationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    language_code: str
    title: str
    short_description: Optional[str] = None
    full_description: Optional[str] = None
    highlights: Optional[str] = None


class CourseRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    slug: str
    category_id: Optional[str] = None
    price_pkr: Optional[float] = None
    discount_price_pkr: Optional[float] = None
    duration_weeks: Optional[int] = None
    level: str
    is_published: bool
    is_draft: bool
    translations: List[CourseTranslationRead] = []
