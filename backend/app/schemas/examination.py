import json
from datetime import datetime
from typing import Any, List, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator


# ============================================================================
# Question Option Schemas
# ============================================================================

class QuestionOptionCreate(BaseModel):
    option_text: str = Field(..., min_length=1, max_length=1000)
    is_correct: bool = False
    display_order: int = 0


class QuestionOptionReadAdmin(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    question_id: str
    option_text: str
    is_correct: bool  # Teacher & Admin only
    display_order: int


class QuestionOptionReadStudent(BaseModel):
    """
    CRITICAL: Student schema must NEVER expose is_correct!
    """
    model_config = ConfigDict(from_attributes=True)

    id: str
    question_id: str
    option_text: str
    display_order: int


# ============================================================================
# Question Schemas
# ============================================================================

VALID_QUESTION_TYPES = {"SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE", "SHORT_ANSWER", "ESSAY"}
VALID_DIFFICULTIES = {"EASY", "MEDIUM", "HARD"}


class QuestionCreate(BaseModel):
    question_text: str = Field(..., min_length=3)
    question_type: str = "SINGLE_CHOICE"
    difficulty: str = "MEDIUM"
    explanation: Optional[str] = None
    default_marks: float = Field(1.0, ge=0.1, le=100.0)
    options: List[QuestionOptionCreate] = []

    @field_validator("question_type")
    @classmethod
    def validate_type(cls, v: str) -> str:
        upper_v = v.upper().strip()
        if upper_v not in VALID_QUESTION_TYPES:
            raise ValueError(f"question_type must be one of {sorted(VALID_QUESTION_TYPES)}")
        return upper_v

    @field_validator("difficulty")
    @classmethod
    def validate_diff(cls, v: str) -> str:
        upper_v = v.upper().strip()
        if upper_v not in VALID_DIFFICULTIES:
            raise ValueError(f"difficulty must be one of {sorted(VALID_DIFFICULTIES)}")
        return upper_v


class QuestionUpdate(BaseModel):
    question_text: Optional[str] = Field(None, min_length=3)
    question_type: Optional[str] = None
    difficulty: Optional[str] = None
    explanation: Optional[str] = None
    default_marks: Optional[float] = Field(None, ge=0.1, le=100.0)
    options: Optional[List[QuestionOptionCreate]] = None
    status: Optional[str] = None

    @field_validator("question_type")
    @classmethod
    def validate_type(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            upper_v = v.upper().strip()
            if upper_v not in VALID_QUESTION_TYPES:
                raise ValueError(f"question_type must be one of {sorted(VALID_QUESTION_TYPES)}")
            return upper_v
        return v


class QuestionReadAdmin(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    question_bank_id: str
    question_text: str
    question_type: str
    difficulty: str
    explanation: Optional[str] = None  # Teacher & Admin only
    default_marks: float
    status: str
    options: List[QuestionOptionReadAdmin] = []
    created_by_user_id: str
    created_at: datetime
    updated_at: datetime


class QuestionReadStudent(BaseModel):
    """
    CRITICAL: Student schema must NEVER expose explanation or correct answers!
    """
    model_config = ConfigDict(from_attributes=True)

    id: str
    question_text: str
    question_type: str
    default_marks: float
    options: List[QuestionOptionReadStudent] = []


# ============================================================================
# Question Bank Schemas
# ============================================================================

class QuestionBankCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=255)
    description: Optional[str] = None
    course_id: Optional[str] = None


class QuestionBankUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=2, max_length=255)
    description: Optional[str] = None
    status: Optional[str] = None


class QuestionBankRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    description: Optional[str] = None
    course_id: Optional[str] = None
    created_by_user_id: str
    status: str
    questions_count: int = 0
    created_at: datetime
    updated_at: datetime


# ============================================================================
# Exam Schemas
# ============================================================================

VALID_EXAM_STATUSES = {"DRAFT", "PUBLISHED", "UNPUBLISHED", "ARCHIVED"}


class ExamCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=255)
    description: Optional[str] = None
    course_id: str
    module_id: Optional[str] = None
    lesson_id: Optional[str] = None
    duration_minutes: int = Field(30, ge=1, le=360)
    total_marks: float = Field(100.0, ge=1.0)
    passing_percentage: float = Field(50.0, ge=0.0, le=100.0)
    attempt_limit: int = Field(1, ge=0, le=100)  # 0 = unlimited
    start_at: Optional[datetime] = None
    end_at: Optional[datetime] = None
    shuffle_questions: bool = False
    shuffle_options: bool = False


class ExamUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=2, max_length=255)
    description: Optional[str] = None
    module_id: Optional[str] = None
    lesson_id: Optional[str] = None
    duration_minutes: Optional[int] = Field(None, ge=1, le=360)
    total_marks: Optional[float] = Field(None, ge=1.0)
    passing_percentage: Optional[float] = Field(None, ge=0.0, le=100.0)
    attempt_limit: Optional[int] = Field(None, ge=0, le=100)
    start_at: Optional[datetime] = None
    end_at: Optional[datetime] = None
    shuffle_questions: Optional[bool] = None
    shuffle_options: Optional[bool] = None
    status: Optional[str] = None

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            upper_v = v.upper().strip()
            if upper_v not in VALID_EXAM_STATUSES:
                raise ValueError(f"status must be one of {sorted(VALID_EXAM_STATUSES)}")
            return upper_v
        return v


class ExamQuestionAdd(BaseModel):
    question_id: str
    marks: float = Field(1.0, ge=0.1, le=100.0)
    display_order: int = Field(0, ge=0)


class ExamQuestionReorderItem(BaseModel):
    question_id: str
    display_order: int = Field(..., ge=0)
    marks: Optional[float] = Field(None, ge=0.1, le=100.0)


class ExamQuestionReorderRequest(BaseModel):
    items: List[ExamQuestionReorderItem]


class ExamQuestionReadAdmin(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    exam_id: str
    question_id: str
    marks: float
    display_order: int
    question: QuestionReadAdmin


class ExamQuestionReadStudent(BaseModel):
    """
    CRITICAL: Student schema must NEVER expose correct answers or explanations!
    """
    model_config = ConfigDict(from_attributes=True)

    id: str
    exam_id: str
    question_id: str
    marks: float
    display_order: int
    question: QuestionReadStudent


class ExamReadAdmin(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    description: Optional[str] = None
    course_id: str
    module_id: Optional[str] = None
    lesson_id: Optional[str] = None
    duration_minutes: int
    total_marks: float
    passing_percentage: float
    attempt_limit: int
    start_at: Optional[datetime] = None
    end_at: Optional[datetime] = None
    shuffle_questions: bool
    shuffle_options: bool
    status: str
    created_by_user_id: str
    questions_count: int = 0
    exam_questions: List[ExamQuestionReadAdmin] = []
    created_at: datetime
    updated_at: datetime


class ExamReadStudent(BaseModel):
    """
    Pre-flight exam information for student.
    """
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    description: Optional[str] = None
    course_id: str
    module_id: Optional[str] = None
    lesson_id: Optional[str] = None
    duration_minutes: int
    total_marks: float
    passing_percentage: float
    attempt_limit: int
    start_at: Optional[datetime] = None
    end_at: Optional[datetime] = None
    questions_count: int = 0
    created_at: datetime


# ============================================================================
# Student Attempt & Answer Schemas
# ============================================================================

class StudentAnswerSaveRequest(BaseModel):
    exam_question_id: str
    selected_option_ids: Optional[List[str]] = None
    answer_text: Optional[str] = None


class StudentAnswerRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    attempt_id: str
    exam_question_id: str
    selected_option_ids: Optional[List[str]] = None
    answer_text: Optional[str] = None
    saved_at: datetime

    @field_validator("selected_option_ids", mode="before")
    @classmethod
    def parse_selected_options(cls, v: Any) -> Optional[List[str]]:
        if isinstance(v, str):
            try:
                parsed = json.loads(v)
                if isinstance(parsed, list):
                    return [str(x) for x in parsed]
            except Exception:
                return [v]
        elif isinstance(v, list):
            return [str(x) for x in v]
        return None


class ExamAttemptStartResponse(BaseModel):
    id: str
    exam_id: str
    attempt_number: int
    status: str
    started_at: datetime
    expires_at: datetime
    duration_minutes: int
    total_marks: float
    questions_count: int


class ExamAttemptDetailStudent(BaseModel):
    id: str
    exam_id: str
    attempt_number: int
    status: str
    started_at: datetime
    expires_at: datetime
    duration_minutes: int
    total_marks: float
    exam: ExamReadStudent
    questions: List[ExamQuestionReadStudent]
    saved_answers: List[StudentAnswerRead] = []


class ExamSubmitResponse(BaseModel):
    id: str
    exam_id: str
    attempt_number: int
    status: str
    submitted_at: datetime
    total_marks: float
    message: str


class StudentAttemptSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    exam_id: str
    attempt_number: int
    status: str
    started_at: datetime
    submitted_at: Optional[datetime] = None
    total_marks: float
    obtained_marks: Optional[float] = None
    percentage: Optional[float] = None
    is_passed: Optional[bool] = None


# ============================================================================
# Teacher Evaluation & Grading Schemas
# ============================================================================

class AttemptEvaluationQueueItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    exam_id: str
    exam_title: str
    course_id: str
    course_title: Optional[str] = None
    student_id: str
    student_name: str
    student_email: Optional[str] = None
    attempt_number: int
    status: str
    started_at: datetime
    submitted_at: Optional[datetime] = None
    evaluated_at: Optional[datetime] = None
    total_marks: float
    obtained_marks: Optional[float] = None
    percentage: Optional[float] = None
    is_passed: Optional[bool] = None
    total_questions: int = 0
    pending_manual_grading_count: int = 0


class QuestionEvaluationOption(BaseModel):
    id: str
    option_text: str
    is_correct: bool
    display_order: int


class StudentAnswerEvaluationDetail(BaseModel):
    id: Optional[str] = None
    selected_option_ids: Optional[List[str]] = None
    answer_text: Optional[str] = None
    saved_at: Optional[datetime] = None
    is_graded: bool = False
    awarded_marks: Optional[float] = None
    teacher_feedback: Optional[str] = None
    evaluated_at: Optional[datetime] = None


class QuestionEvaluationDetail(BaseModel):
    exam_question_id: str
    question_id: str
    question_text: str
    question_type: str
    max_marks: float
    display_order: int
    explanation: Optional[str] = None
    options: List[QuestionEvaluationOption] = []
    student_answer: Optional[StudentAnswerEvaluationDetail] = None


class AttemptEvaluationDetail(BaseModel):
    id: str
    exam_id: str
    exam_title: str
    course_id: str
    course_title: Optional[str] = None
    student_id: str
    student_name: str
    student_email: Optional[str] = None
    attempt_number: int
    status: str
    started_at: datetime
    submitted_at: Optional[datetime] = None
    evaluated_at: Optional[datetime] = None
    duration_minutes: int
    total_marks: float
    obtained_marks: Optional[float] = None
    percentage: Optional[float] = None
    is_passed: Optional[bool] = None
    passing_percentage: float
    pending_manual_grading_count: int
    questions: List[QuestionEvaluationDetail]


class ManualGradeSubmitRequest(BaseModel):
    awarded_marks: float = Field(..., ge=0.0)
    teacher_feedback: Optional[str] = None


class ManualGradeSubmitResponse(BaseModel):
    exam_question_id: str
    awarded_marks: float
    teacher_feedback: Optional[str] = None
    is_graded: bool
    evaluated_at: datetime
    current_obtained_marks: float
    pending_manual_grading_count: int


class EvaluationFinalizeResponse(BaseModel):
    id: str
    status: str
    obtained_marks: float
    total_marks: float
    percentage: float
    is_passed: bool
    evaluated_at: datetime
    message: str

