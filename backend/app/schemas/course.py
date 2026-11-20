from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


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


# ──────────────────────────────────────────────────────────────────────────────
# Stage 6.4.5.1: Public Course Catalog & Detail Response Schemas
# ──────────────────────────────────────────────────────────────────────────────

class CategoryPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    slug: str
    title_ur: str
    title_ar: str
    title_en: str
    title: Optional[str] = None


class CourseListItemPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    slug: str
    title: str
    title_ur: Optional[str] = None
    title_ar: Optional[str] = None
    title_en: Optional[str] = None
    short_description: Optional[str] = None
    category: Optional[CategoryPublic] = None
    level: str
    duration_weeks: Optional[int] = None
    price_pkr: Optional[float] = None
    discount_price_pkr: Optional[float] = None
    currency: str = "PKR"
    instructor_name: Optional[str] = None
    modules_count: int = 0
    lessons_count: int = 0
    has_free_preview: bool = False
    unlock_mode: str = "FLEXIBLE"
    available_locales: List[str] = []
    created_at: Optional[datetime] = None


class CourseListResponse(BaseModel):
    items: List[CourseListItemPublic]
    total: int
    page: int
    page_size: int
    total_pages: int


class LessonOutlinePublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    order_index: int
    title: str
    title_ur: str
    title_ar: str
    title_en: str
    lesson_type: str
    duration_seconds: int = 0
    is_free_preview: bool = False


class ModuleOutlinePublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    order_index: int
    title: str
    title_ur: str
    title_ar: str
    title_en: str
    lessons: List[LessonOutlinePublic] = []


class CourseDetailPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    slug: str
    title: str
    title_ur: Optional[str] = None
    title_ar: Optional[str] = None
    title_en: Optional[str] = None
    short_description: Optional[str] = None
    full_description: Optional[str] = None
    highlights: List[str] = []
    category: Optional[CategoryPublic] = None
    level: str
    duration_weeks: Optional[int] = None
    price_pkr: Optional[float] = None
    discount_price_pkr: Optional[float] = None
    currency: str = "PKR"
    instructor_name: Optional[str] = None
    unlock_mode: str = "FLEXIBLE"
    total_modules: int = 0
    total_lessons: int = 0
    has_free_preview: bool = False
    available_locales: List[str] = []
    created_at: Optional[datetime] = None
    modules: List[ModuleOutlinePublic] = []
