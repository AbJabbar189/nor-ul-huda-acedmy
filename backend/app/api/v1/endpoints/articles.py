import json
import os
import uuid
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field

from app.core.rbac import RoleEnum, require_role
from app.models.user import User

router = APIRouter()

STORAGE_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))), "storage")
ARTICLES_FILE = os.path.join(STORAGE_DIR, "articles.json")

INITIAL_ARTICLES = [
    {
        "id": "art-1",
        "slug": "five-milestones-classical-arabic",
        "title": "کلاسیکی عربی سیکھنے کے پانچ بنیادی مراحل",
        "category": "تعلیمی منہج",
        "summary": "ابتدائی حروف و صوتیات سے لے کر تفہیمِ قرآن تک کا وہ روڈ میپ جو ہر سنجیدہ طالب علم کو مدنظر رکھنا چاہیے۔",
        "read_time": "5 منٹ",
        "language": "ur",
        "is_draft": False,
        "created_at": "2026-11-20T10:00:00Z",
        "content": [
            "عربی زبان سیکھنا کسی بھی مسلمان کے لیے محض ایک نئی زبان سیکھنے جیسا نہیں، بلکہ یہ کلامِ الٰہی کی روح اور نبوی تعلیمات سے براہِ راست تعلق جوڑنے کا ذریعہ ہے۔",
            "پہلا مرحلہ درست مخارج اور تلفظ پر عبور حاصل کرنا ہے۔ جب تک حروف کے صوتی فرق واضح نہ ہوں، معانی میں التباس کا اندیشہ رہتا ہے۔",
            "دوسرا مرحلہ علم الصرف پر گرفت ہے۔ صرف کو علومِ عربیہ کی ماں کہا جاتا ہے کیونکہ یہ ایک لفظ سے سینکڑوں نئے الفاظ اور صیغے تراشنے کا ہنر سکھاتی ہے۔",
            "تیسرا مرحلہ علم النحو ہے، جو کلمات کے باہمی جوڑ اور اعراب کے احکام کو طے کرتا ہے۔ نحو سے کلام کا درست ڈھانچہ سامنے آتا ہے۔",
            "چوتھا مرحلہ لغت اور روزمرہ تعبیرات کا ذخیرہ بڑھانا ہے۔ جب تک الفاظ کا ذخیرہ نہ ہو، قواعد محض خشک قوانین کی شکل میں رہتے ہیں۔",
            "پانچواں اور آخری مرحلہ مسلسل قرآنی تطبیق ہے۔ جو کچھ پڑھا جائے، اسے تلاوت کے دوران پہچاننے کی کوشش کرنا اس علم کو پختہ بناتا ہے۔"
        ]
    },
    {
        "id": "art-2",
        "slug": "why-sarf-is-the-mother-of-arabic",
        "title": "علم الصرف: عربی علوم کی بنیاد اور اہمیت",
        "category": "علم الصرف",
        "summary": "الفاظ کے مادے، ابواب اور گردانوں کا علم کیوں ہر عربی کے طالب علم کے لیے ناگزیر ہے؟",
        "read_time": "4 منٹ",
        "language": "ur",
        "is_draft": False,
        "created_at": "2026-11-20T11:00:00Z",
        "content": [
            "اہلِ علم کے ہاں ایک معروف مقولہ ہے: 'الصرف أم العلوم، والنحو أبوها' یعنی علمِ صرف تمام علوم کی ماں ہے اور علمِ نحو اس کا باپ ہے۔",
            "اس کی وجہ یہ ہے کہ عربی زبان اشتقاقی زبان ہے۔ اس میں ہر کلمہ کسی بنیادی مادے (Root) سے نکلتا ہے۔ ایک مادہ 'ک ت ب' اپنے اندر لکھائی کا مفہوم رکھتا ہے۔ اس سے کَتَبَ، یَکْتُبُ، کِتَاب، مَکْتَب، کَاتِب، مَکْتُوْب سب بنتے ہیں۔",
            "جب ایک طالب علم صرف کے ابواب اور اوزان کو سمجھ لیتا ہے تو اس کے لیے نامانوس الفاظ کے معانی کا قیاس کرنا نہایت آسان ہو جاتا ہے۔",
            "نور الہدیٰ اکیڈمی کے نصاب میں علم الصرف کو ابتدائی مرحلے ہی میں بنیادی حیثیت دی گئی ہے تاکہ طلبہ الفاظ کی ساخت سے خوفزدہ نہ ہوں۔"
        ]
    },
    {
        "id": "art-3",
        "slug": "common-pitfalls-in-nahw",
        "title": "علم النحو کے ابتدائی طلبہ کی عام غلطیاں اور ان کا علاج",
        "category": "علم النحو",
        "summary": "مبتدا و خبر، فاعل و مفعول اور اعراب کی غلطیوں سے بچنے کے لیے چند عملی تجاویز۔",
        "read_time": "6 منٹ",
        "language": "ur",
        "is_draft": False,
        "created_at": "2026-11-20T12:00:00Z",
        "content": [
            "علم النحو میں مبتدی طلبہ اکثر اعراب لگانے میں الجھن کا شکار ہو جاتے ہیں۔ اس الجھن کی سب سے بڑی وجہ محض قواعد کا رٹا لگانا اور جملے کے سیاق پر غور نہ کرنا ہے۔",
            "پہلی عام غلطی فاعل اور مفعول کی غلط شناخت ہے۔ عربی میں فاعل ہمیشہ پیش (رفع) کے ساتھ اور مفعول زبر (نصب) کے ساتھ آتا ہے۔ لیکن اگر ترتیب بدل جائے تو طالب علم دھوکہ کھا جاتا ہے۔",
            "دوسری غلطی صفت اور موصوف کے درمیان مطابقت کے اصولوں کو نظر انداز کرنا ہے۔",
            "اس کا علاج یہ ہے کہ خشک قوانین یاد کرنے کے بجائے چھوٹے جملوں کی مسلسل ترکیب کی جائے اور روزانہ چند آیات پر اعرابی قواعد کو پرکھا جائے۔"
        ]
    }
]


def _load_articles() -> List[dict]:
    os.makedirs(STORAGE_DIR, exist_ok=True)
    if not os.path.exists(ARTICLES_FILE):
        with open(ARTICLES_FILE, "w", encoding="utf-8") as f:
            json.dump(INITIAL_ARTICLES, f, ensure_ascii=False, indent=2)
        return INITIAL_ARTICLES
    try:
        with open(ARTICLES_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return INITIAL_ARTICLES


def _save_articles(articles: List[dict]):
    os.makedirs(STORAGE_DIR, exist_ok=True)
    with open(ARTICLES_FILE, "w", encoding="utf-8") as f:
        json.dump(articles, f, ensure_ascii=False, indent=2)


class ArticlePayload(BaseModel):
    title: str = Field(..., min_length=3)
    slug: str = Field(..., min_length=2)
    category: str = Field(..., min_length=2)
    summary: str = Field(..., min_length=5)
    content: List[str] = Field(..., min_length=1)
    read_time: str = Field(default="5 منٹ")
    language: str = Field(default="ur")
    is_draft: bool = Field(default=False)


# --- Public Endpoints ---

@router.get("/articles", summary="List published articles")
async def list_public_articles(
    locale: Optional[str] = Query(None, description="Language filter (ur, ar, en)"),
    category: Optional[str] = Query(None, description="Category filter"),
):
    articles = _load_articles()
    # Filter only published articles for public
    res = [a for a in articles if not a.get("is_draft", False)]
    if locale:
        res = [a for a in res if a.get("language", "ur") == locale or not a.get("language")]
    if category and category != "ALL":
        res = [a for a in res if a.get("category") == category]
    return res


@router.get("/articles/{slug}", summary="Get single article by slug")
async def get_public_article(slug: str):
    articles = _load_articles()
    for a in articles:
        if a.get("slug") == slug:
            return a
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Article not found")


# --- Admin Endpoints ---

@router.get("/admin/articles", summary="Admin: List all articles (including drafts)")
async def admin_list_articles(
    current_admin: User = Depends(
        require_role(RoleEnum.ADMIN, RoleEnum.SUPER_ADMIN, RoleEnum.ACADEMIC_MANAGER, RoleEnum.CONTENT_MANAGER)
    ),
):
    return _load_articles()


@router.post("/admin/articles", status_code=status.HTTP_201_CREATED, summary="Admin: Create new article")
async def admin_create_article(
    payload: ArticlePayload,
    current_admin: User = Depends(
        require_role(RoleEnum.ADMIN, RoleEnum.SUPER_ADMIN, RoleEnum.ACADEMIC_MANAGER, RoleEnum.CONTENT_MANAGER)
    ),
):
    articles = _load_articles()
    clean_slug = payload.slug.strip().lower().replace(" ", "-")

    # Check for slug collision
    if any(a.get("slug") == clean_slug for a in articles):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An article with this URL slug already exists. Please choose a different slug.",
        )

    new_article = {
        "id": str(uuid.uuid4()),
        "slug": clean_slug,
        "title": payload.title.strip(),
        "category": payload.category.strip(),
        "summary": payload.summary.strip(),
        "content": [p.strip() for p in payload.content if p.strip()],
        "read_time": payload.read_time.strip() or "5 منٹ",
        "language": payload.language.strip() or "ur",
        "is_draft": payload.is_draft,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "author": current_admin.full_name or "نور الہدیٰ اکیڈمی",
    }

    articles.insert(0, new_article)
    _save_articles(articles)
    return new_article


@router.delete("/admin/articles/{article_id}", summary="Admin: Delete article")
async def admin_delete_article(
    article_id: str,
    current_admin: User = Depends(
        require_role(RoleEnum.ADMIN, RoleEnum.SUPER_ADMIN, RoleEnum.ACADEMIC_MANAGER)
    ),
):
    articles = _load_articles()
    original_len = len(articles)
    articles = [a for a in articles if a.get("id") != article_id and a.get("slug") != article_id]
    if len(articles) == original_len:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Article not found")
    _save_articles(articles)
    return {"message": "Article deleted successfully"}
