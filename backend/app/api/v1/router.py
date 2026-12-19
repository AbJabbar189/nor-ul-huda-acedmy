from fastapi import APIRouter
from app.api.v1.endpoints import (
    admin,
    articles,
    auth,
    courses,
    health,
    inquiries,
    lms_admin,
    lms_courses,
    lms_exams,
    lms_payments,
    lms_student,
    students,
    testimonials,
)

api_router = APIRouter()
api_router.include_router(health.router, tags=["Health"])
api_router.include_router(auth.router, tags=["Authentication"])
api_router.include_router(admin.router, tags=["Administration"])
api_router.include_router(articles.router, tags=["Articles & Publications"])
api_router.include_router(testimonials.router, tags=["Student Testimonials"])
api_router.include_router(students.router, tags=["Students"])
api_router.include_router(courses.router, tags=["Courses"])
api_router.include_router(inquiries.router, tags=["Inquiries"])
api_router.include_router(lms_courses.router, tags=["LMS Public Courses"])
api_router.include_router(lms_admin.router, tags=["LMS Administration"])
api_router.include_router(lms_student.router, tags=["LMS Student"])
api_router.include_router(lms_payments.router, tags=["LMS Enrollments & Payments"])
api_router.include_router(lms_exams.router, tags=["LMS Examinations & Assessments"])



