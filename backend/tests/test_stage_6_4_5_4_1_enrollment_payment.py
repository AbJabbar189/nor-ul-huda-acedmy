"""
Stage 6.4.5.4.1: Backend Enrollment & Manual Payment API Test Suite
===================================================================
Comprehensive verification of student enrollment, manual payment submission,
receipt streaming with IDOR guards, server-authoritative pricing, classroom gating,
admin verification/rejection workflow, and payment account configuration.
"""
import io
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.rbac import RoleEnum
from app.main import app
from app.models.course import Course
from app.models.enrollment import Enrollment, EnrollmentStatus
from app.models.payment import Payment, PaymentAccountConfig, PaymentStatus
from tests.test_lms_engine import _create_test_course_hierarchy, _create_test_user


# Helpers for test receipt generation
PNG_HEADER = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc\x00\x01\x00\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
JPEG_HEADER = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x01\x00`\x00`\x00\x00\xff\xdb\x00C\x00\xff\xd9"
PDF_HEADER = b"%PDF-1.4\n%test pdf stream content\n%%EOF"


@pytest.mark.asyncio
async def test_free_course_enrollment_activates_immediately_and_unlocks_classroom(
    db_session: AsyncSession,
):
    """
    1. Free course enrollment activates immediately (status=ACTIVE, is_free=True).
    2. Classroom is unlocked immediately without payment submission.
    """
    student, student_token = await _create_test_user(
        db_session, "free_student@test.com", RoleEnum.STUDENT, full_name="Talib Ilm"
    )

    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "free-fiqh-course", status="PUBLISHED"
    )
    course.price_pkr = 0.0
    course.discount_price_pkr = 0.0
    l1.is_free_preview = False
    l1.is_published = True
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Before enrollment, accessing protected lesson yields 403
        pre_res = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert pre_res.status_code == 403

        # Enroll in free course
        res = await client.post(
            "/api/v1/lms/enrollments",
            json={"course_id": course.id},
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert res.status_code == 201
        data = res.json()
        assert data["status"] == "ACTIVE"
        assert data["is_free"] is True
        assert data["payable_amount"] == 0.0
        assert data["enrolled_at"] is not None

        # Verify DB enrollment
        enr_q = await db_session.execute(
            select(Enrollment).where(
                Enrollment.user_id == student.id,
                Enrollment.course_id == course.id,
            )
        )
        enr = enr_q.scalar_one_or_none()
        assert enr is not None
        assert enr.status == EnrollmentStatus.ACTIVE.value

        # Protected lesson is now 200 OK!
        post_res = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert post_res.status_code == 200


@pytest.mark.asyncio
async def test_paid_course_enrollment_starts_pending_payment_and_locks_classroom(
    db_session: AsyncSession,
):
    """
    Paid course enters PENDING_PAYMENT, computes discount price, and keeps classroom locked.
    """
    student, student_token = await _create_test_user(
        db_session, "paid_student@test.com", RoleEnum.STUDENT, full_name="Paid Student"
    )

    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "paid-nahw-course", status="PUBLISHED"
    )
    course.price_pkr = 6000.0
    course.discount_price_pkr = 4500.0
    l1.is_free_preview = False
    l1.is_published = True
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.post(
            "/api/v1/lms/enrollments",
            json={"course_id": course.id},
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert res.status_code == 201
        data = res.json()
        assert data["status"] == "PENDING_PAYMENT"
        assert data["is_free"] is False
        assert data["payable_amount"] == 4500.0
        assert data["enrolled_at"] is None

        # Classroom access remains 403 Forbidden
        lesson_res = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert lesson_res.status_code == 403
        assert "PENDING_PAYMENT" in lesson_res.json()["detail"]


@pytest.mark.asyncio
async def test_unpublished_course_enrollment_rejected(db_session: AsyncSession):
    """Unpublished courses (DRAFT, PENDING_REVIEW, UNPUBLISHED) reject enrollment with 400."""
    student, student_token = await _create_test_user(
        db_session, "unpub_student@test.com", RoleEnum.STUDENT
    )

    course, _, _, _ = await _create_test_course_hierarchy(
        db_session, "draft-course-123", status="DRAFT"
    )
    course.price_pkr = 5000.0
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.post(
            "/api/v1/lms/enrollments",
            json={"course_id": course.id},
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert res.status_code == 400
        assert "not published" in res.json()["detail"].lower()


@pytest.mark.asyncio
async def test_server_authoritative_pricing_ignores_client_tampered_amount(
    db_session: AsyncSession,
):
    """Financial integrity: client submitting tampered amount_pkr is completely ignored."""
    student, student_token = await _create_test_user(
        db_session, "tamper_student@test.com", RoleEnum.STUDENT
    )

    course, _, _, _ = await _create_test_course_hierarchy(
        db_session, "hadith-usul-course", status="PUBLISHED"
    )
    course.price_pkr = 12000.00
    course.discount_price_pkr = 8500.00
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Submit payment proof claiming amount is 100 PKR
        files = {"receipt_file": ("receipt.png", io.BytesIO(PNG_HEADER), "image/png")}
        data = {
            "course_id": course.id,
            "payment_method": "JAZZCASH",
            "transaction_reference": "TXN_TAMPER_999",
            "amount_pkr": "100.00",  # Attacker attempts 100 PKR instead of 8500 PKR
        }
        res = await client.post(
            "/api/v1/lms/payments",
            data=data,
            files=files,
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert res.status_code == 201
        res_data = res.json()

        # Database amount_pkr must be 8500.00, NOT 100.00
        assert res_data["amount_pkr"] == 8500.00

        # Query database to confirm
        p_q = await db_session.execute(
            select(Payment).where(Payment.transaction_reference == "TXN_TAMPER_999")
        )
        payment = p_q.scalar_one()
        assert float(payment.amount_pkr) == 8500.00


@pytest.mark.asyncio
async def test_receipt_validation_security(db_session: AsyncSession):
    """
    Receipt upload security:
      - Validates MIME, extension, magic bytes.
      - Rejects spoofed MIME type.
      - Rejects oversized files (> 5MB).
    """
    student, student_token = await _create_test_user(
        db_session, "receipt_sec_student@test.com", RoleEnum.STUDENT
    )

    course, _, _, _ = await _create_test_course_hierarchy(
        db_session, "sec-course-test", status="PUBLISHED"
    )
    course.price_pkr = 3000.00
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Spoofed MIME: file name .png but content is plain text
        fake_files = {
            "receipt_file": ("receipt.png", io.BytesIO(b"Hello world this is text"), "image/png")
        }
        data1 = {
            "course_id": course.id,
            "payment_method": "EASYPAISA",
            "transaction_reference": "TXN_SPOOF_1",
        }
        res1 = await client.post(
            "/api/v1/lms/payments",
            data=data1,
            files=fake_files,
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert res1.status_code == 422
        assert "magic" in res1.json()["detail"].lower() or "header" in res1.json()["detail"].lower()

        # 2. Blocked extension (e.g. .exe)
        exe_files = {
            "receipt_file": ("receipt.exe", io.BytesIO(PNG_HEADER), "image/png")
        }
        data2 = {
            "course_id": course.id,
            "payment_method": "EASYPAISA",
            "transaction_reference": "TXN_EXE_1",
        }
        res2 = await client.post(
            "/api/v1/lms/payments",
            data=data2,
            files=exe_files,
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert res2.status_code == 422

        # 3. Oversized file (> 5 MB)
        oversized = b"\x89PNG\r\n\x1a\n" + (b"0" * (5 * 1024 * 1024 + 100))
        big_files = {
            "receipt_file": ("big_receipt.png", io.BytesIO(oversized), "image/png")
        }
        data3 = {
            "course_id": course.id,
            "payment_method": "EASYPAISA",
            "transaction_reference": "TXN_BIG_1",
        }
        res3 = await client.post(
            "/api/v1/lms/payments",
            data=data3,
            files=big_files,
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert res3.status_code == 422
        assert "5 mb" in res3.json()["detail"].lower()


@pytest.mark.asyncio
async def test_full_admin_verify_workflow_and_classroom_activation(
    db_session: AsyncSession,
):
    """
    End-to-end verification lifecycle:
      1. Student enrolls (PENDING_PAYMENT).
      2. Classroom access 403.
      3. Student submits payment proof (PAYMENT_SUBMITTED).
      4. Classroom access still 403.
      5. Admin inspects payment queue & verifies payment.
      6. Payment -> VERIFIED, Enrollment -> ACTIVE.
      7. Classroom access unlocks (200 OK).
    """
    admin_user, admin_token = await _create_test_user(
        db_session, "admin_verifier@test.com", RoleEnum.ADMIN
    )
    student, student_token = await _create_test_user(
        db_session, "student_verify_flow@test.com", RoleEnum.STUDENT
    )

    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "sarf-advanced-course", status="PUBLISHED"
    )
    course.price_pkr = 5000.00
    l1.is_free_preview = False
    l1.is_published = True
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Step 1: Enroll
        enr_res = await client.post(
            "/api/v1/lms/enrollments",
            json={"course_id": course.id},
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert enr_res.status_code == 201
        assert enr_res.json()["status"] == "PENDING_PAYMENT"

        # Step 2: Classroom is 403
        c1 = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert c1.status_code == 403

        # Step 3: Submit Payment Proof
        files = {"receipt_file": ("slip.png", io.BytesIO(PNG_HEADER), "image/png")}
        pay_res = await client.post(
            "/api/v1/lms/payments",
            data={
                "course_id": course.id,
                "payment_method": "BANK_TRANSFER",
                "transaction_reference": "TXN_BANK_888",
            },
            files=files,
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert pay_res.status_code == 201
        payment_id = pay_res.json()["id"]

        # Step 4: Classroom is STILL 403 while under review
        c2 = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert c2.status_code == 403
        assert "PAYMENT_SUBMITTED" in c2.json()["detail"]

        # Step 5: Admin lists payments
        admin_list = await client.get(
            "/api/v1/lms/admin/payments?status=SUBMITTED",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert admin_list.status_code == 200
        items = admin_list.json()["items"]
        assert any(p["id"] == payment_id for p in items)

        # Step 6: Admin verifies payment
        verify_res = await client.post(
            f"/api/v1/lms/admin/payments/{payment_id}/verify",
            json={"admin_notes": "Payment confirmed in Habib Bank account."},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert verify_res.status_code == 200
        assert verify_res.json()["status"] == "VERIFIED"

        # Step 7: Classroom is now accessible (200 OK)!
        c3 = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert c3.status_code == 200

        # Verify enrollment is ACTIVE
        student_enrs = await client.get(
            "/api/v1/lms/student/enrollments",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert student_enrs.status_code == 200
        enr_item = next(e for e in student_enrs.json() if e["course_id"] == course.id)
        assert enr_item["status"] == "ACTIVE"
        assert enr_item["latest_payment_status"] == "VERIFIED"


@pytest.mark.asyncio
async def test_admin_reject_workflow_and_student_resubmission(db_session: AsyncSession):
    """
    Rejection workflow:
      1. Admin rejects payment with reason.
      2. Payment -> REJECTED, Enrollment -> PAYMENT_REJECTED.
      3. Classroom remains locked (403).
      4. Student checks /student/enrollments and sees rejection reason.
      5. Student resubmits with new transaction reference -> transitions back to PAYMENT_SUBMITTED.
    """
    admin_user, admin_token = await _create_test_user(
        db_session, "admin_rejecter@test.com", RoleEnum.ADMIN
    )
    student, student_token = await _create_test_user(
        db_session, "student_reject_flow@test.com", RoleEnum.STUDENT
    )

    course, module, l1, _ = await _create_test_course_hierarchy(
        db_session, "mantiq-logic-course", status="PUBLISHED"
    )
    course.price_pkr = 4000.00
    l1.is_free_preview = False
    l1.is_published = True
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Submit initial payment
        files = {"receipt_file": ("slip.png", io.BytesIO(PNG_HEADER), "image/png")}
        p1_res = await client.post(
            "/api/v1/lms/payments",
            data={
                "course_id": course.id,
                "payment_method": "JAZZCASH",
                "transaction_reference": "TXN_REJ_INITIAL",
            },
            files=files,
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert p1_res.status_code == 201
        p1_id = p1_res.json()["id"]

        # Admin attempts reject with empty reason -> 422
        bad_rej = await client.post(
            f"/api/v1/lms/admin/payments/{p1_id}/reject",
            json={"admin_notes": ""},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert bad_rej.status_code == 422

        # Admin rejects with valid note
        rej_res = await client.post(
            f"/api/v1/lms/admin/payments/{p1_id}/reject",
            json={"admin_notes": "Screenshot unreadable. Please upload clearer receipt."},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert rej_res.status_code == 200
        assert rej_res.json()["status"] == "REJECTED"

        # Classroom access remains 403
        c_res = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert c_res.status_code == 403
        assert "PAYMENT_REJECTED" in c_res.json()["detail"]

        # Student views enrollments and sees rejection note
        enr_list = await client.get(
            "/api/v1/lms/student/enrollments",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert enr_list.status_code == 200
        my_enr = next(e for e in enr_list.json() if e["course_id"] == course.id)
        assert my_enr["status"] == "PAYMENT_REJECTED"
        assert my_enr["latest_payment_status"] == "REJECTED"
        assert "unreadable" in my_enr["latest_payment_notes"].lower()

        # Student resubmits new clear receipt with new transaction reference
        files2 = {"receipt_file": ("clear_slip.png", io.BytesIO(PNG_HEADER), "image/png")}
        p2_res = await client.post(
            "/api/v1/lms/payments",
            data={
                "course_id": course.id,
                "payment_method": "JAZZCASH",
                "transaction_reference": "TXN_REJ_RESUBMIT",
            },
            files=files2,
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert p2_res.status_code == 201
        assert p2_res.json()["status"] == "SUBMITTED"

        # Enrollment is now PAYMENT_SUBMITTED again
        enr_list2 = await client.get(
            "/api/v1/lms/student/enrollments",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        my_enr2 = next(e for e in enr_list2.json() if e["course_id"] == course.id)
        assert my_enr2["status"] == "PAYMENT_SUBMITTED"


@pytest.mark.asyncio
async def test_receipt_idor_protection(db_session: AsyncSession):
    """
    IDOR Security:
      - Student A cannot stream Student B's receipt (returns 404).
      - Admin can stream Student A's receipt.
    """
    student_a, token_a = await _create_test_user(
        db_session, "student_a_idor@test.com", RoleEnum.STUDENT
    )
    student_b, token_b = await _create_test_user(
        db_session, "student_b_idor@test.com", RoleEnum.STUDENT
    )
    admin_user, admin_token = await _create_test_user(
        db_session, "admin_idor@test.com", RoleEnum.ADMIN
    )

    course, _, _, _ = await _create_test_course_hierarchy(
        db_session, "idor-course-test", status="PUBLISHED"
    )
    course.price_pkr = 2500.00
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Student A submits receipt
        files = {"receipt_file": ("receipt_a.pdf", io.BytesIO(PDF_HEADER), "application/pdf")}
        res_a = await client.post(
            "/api/v1/lms/payments",
            data={
                "course_id": course.id,
                "payment_method": "BANK_TRANSFER",
                "transaction_reference": "TXN_IDOR_A_001",
            },
            files=files,
            headers={"Authorization": f"Bearer {token_a}"},
        )
        payment_a_id = res_a.json()["id"]

        # Student A streams own receipt -> 200 OK
        stream_a = await client.get(
            f"/api/v1/lms/student/payments/{payment_a_id}/receipt",
            headers={"Authorization": f"Bearer {token_a}"},
        )
        assert stream_a.status_code == 200
        assert stream_a.content == PDF_HEADER

        # Student B attempts to stream Student A's receipt -> 404 Not Found (IDOR prevented!)
        stream_b = await client.get(
            f"/api/v1/lms/student/payments/{payment_a_id}/receipt",
            headers={"Authorization": f"Bearer {token_b}"},
        )
        assert stream_b.status_code == 404

        # Admin streams Student A's receipt -> 200 OK
        admin_stream = await client.get(
            f"/api/v1/lms/admin/payments/{payment_a_id}/receipt",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert admin_stream.status_code == 200
        assert admin_stream.content == PDF_HEADER


@pytest.mark.asyncio
async def test_payment_account_configs_public_and_admin_crud(db_session: AsyncSession):
    """
    Payment account configuration:
      - Admin can create/update payment account configs (JazzCash, EasyPaisa, Bank Transfer).
      - Public endpoint exposes active accounts with masked number and identifier.
      - Non-admin cannot modify configs (403).
    """
    admin_user, admin_token = await _create_test_user(
        db_session, "admin_cfg@test.com", RoleEnum.ADMIN
    )
    student, student_token = await _create_test_user(
        db_session, "student_cfg@test.com", RoleEnum.STUDENT
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Non-admin attempt to PUT config -> 403
        bad_put = await client.put(
            "/api/v1/lms/admin/payment-accounts/JAZZCASH",
            json={
                "account_title": "Noor ul Huda",
                "account_number_masked": "0300****123",
                "account_identifier": "03001234567",
                "is_active": True,
            },
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert bad_put.status_code == 403

        # Admin upserts JAZZCASH
        put_res = await client.put(
            "/api/v1/lms/admin/payment-accounts/JAZZCASH",
            json={
                "account_title": "Noorul Huda Academy",
                "account_number_masked": "0300-XXXX123",
                "account_identifier": "03001234567",
                "instructions_ur": "جاز کیش کے ذریعے ادائیگی کریں اور سلپ اپ لوڈ کریں۔",
                "instructions_en": "Pay via JazzCash and upload screenshot.",
                "is_active": True,
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert put_res.status_code == 200
        assert put_res.json()["method_code"] == "JAZZCASH"
        assert put_res.json()["account_identifier"] == "03001234567"

        # Admin lists all accounts
        admin_list = await client.get(
            "/api/v1/lms/admin/payment-accounts",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert admin_list.status_code == 200
        assert any(c["method_code"] == "JAZZCASH" for c in admin_list.json())

        pub_list = await client.get("/api/v1/lms/payment-accounts")
        assert pub_list.status_code == 200
        configs = pub_list.json()
        jazz = next((c for c in configs if c["method_code"] == "JAZZCASH"), None)
        assert jazz is not None
        assert jazz["account_title"] == "Noorul Huda Academy"
        assert jazz["account_identifier"] == "03001234567"
        assert jazz["instructions_ur"] is not None


@pytest.mark.asyncio
async def test_enrollment_idempotency_and_duplicate_handling(db_session: AsyncSession):
    """Calling enrollment multiple times is safe and idempotent."""
    student, student_token = await _create_test_user(
        db_session, "idempotent_student@test.com", RoleEnum.STUDENT
    )

    course, _, _, _ = await _create_test_course_hierarchy(
        db_session, "idempotent-course", status="PUBLISHED"
    )
    course.price_pkr = 2000.00
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # First call creates pending enrollment
        res1 = await client.post(
            "/api/v1/lms/enrollments",
            json={"course_id": course.id},
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert res1.status_code == 201
        enr_id_1 = res1.json()["id"]

        # Second call returns existing enrollment safely
        res2 = await client.post(
            "/api/v1/lms/enrollments",
            json={"course_id": course.id},
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert res2.status_code == 201
        assert res2.json()["id"] == enr_id_1
        assert res2.json()["status"] == "PENDING_PAYMENT"


@pytest.mark.asyncio
async def test_admin_payment_queue_filtering_and_pagination(db_session: AsyncSession):
    """Admin payments listing supports pagination and status filtering."""
    admin_user, admin_token = await _create_test_user(
        db_session, "admin_filter@test.com", RoleEnum.ADMIN
    )
    s1, t1 = await _create_test_user(db_session, "s_filter1@test.com", RoleEnum.STUDENT)
    s2, t2 = await _create_test_user(db_session, "s_filter2@test.com", RoleEnum.STUDENT)

    c1, _, _, _ = await _create_test_course_hierarchy(
        db_session, "filter-course-1", status="PUBLISHED"
    )
    c1.price_pkr = 1000.00
    c2, _, _, _ = await _create_test_course_hierarchy(
        db_session, "filter-course-2", status="PUBLISHED"
    )
    c2.price_pkr = 2000.00
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Submit 2 payments
        files1 = {"receipt_file": ("slip1.png", io.BytesIO(PNG_HEADER), "image/png")}
        p1_res = await client.post(
            "/api/v1/lms/payments",
            data={
                "course_id": c1.id,
                "payment_method": "JAZZCASH",
                "transaction_reference": "TXN_QUEUE_1",
            },
            files=files1,
            headers={"Authorization": f"Bearer {t1}"},
        )
        assert p1_res.status_code == 201
        p1_id = p1_res.json()["id"]

        files2 = {"receipt_file": ("slip2.png", io.BytesIO(PNG_HEADER), "image/png")}
        p2_res = await client.post(
            "/api/v1/lms/payments",
            data={
                "course_id": c2.id,
                "payment_method": "EASYPAISA",
                "transaction_reference": "TXN_QUEUE_2",
            },
            files=files2,
            headers={"Authorization": f"Bearer {t2}"},
        )
        assert p2_res.status_code == 201

        # Verify payment 1
        await client.post(
            f"/api/v1/lms/admin/payments/{p1_id}/verify",
            headers={"Authorization": f"Bearer {admin_token}"},
        )

        # Query SUBMITTED only
        sub_list = await client.get(
            "/api/v1/lms/admin/payments?status=SUBMITTED",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert sub_list.status_code == 200
        sub_items = sub_list.json()["items"]
        assert all(item["status"] == "SUBMITTED" for item in sub_items)

        # Query VERIFIED only
        ver_list = await client.get(
            "/api/v1/lms/admin/payments?status=VERIFIED",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert ver_list.status_code == 200
        ver_items = ver_list.json()["items"]
        assert any(item["id"] == p1_id for item in ver_items)


@pytest.mark.asyncio
async def test_duplicate_payment_submission_guards(db_session: AsyncSession):
    """
    Submitting multiple pending proofs while one is already in review is blocked (409 Conflict).
    Submitting payment after course is already active is blocked (409 Conflict).
    """
    admin_user, admin_token = await _create_test_user(
        db_session, "admin_guard@test.com", RoleEnum.ADMIN
    )
    student, student_token = await _create_test_user(
        db_session, "student_guard@test.com", RoleEnum.STUDENT
    )

    course, _, _, _ = await _create_test_course_hierarchy(
        db_session, "guard-course-123", status="PUBLISHED"
    )
    course.price_pkr = 5000.00
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # First submission
        files1 = {"receipt_file": ("slip1.png", io.BytesIO(PNG_HEADER), "image/png")}
        res1 = await client.post(
            "/api/v1/lms/payments",
            data={
                "course_id": course.id,
                "payment_method": "JAZZCASH",
                "transaction_reference": "TXN_GUARD_1",
            },
            files=files1,
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert res1.status_code == 201
        p_id = res1.json()["id"]

        # Second submission while first is still SUBMITTED -> 409 Conflict
        files2 = {"receipt_file": ("slip2.png", io.BytesIO(PNG_HEADER), "image/png")}
        res2 = await client.post(
            "/api/v1/lms/payments",
            data={
                "course_id": course.id,
                "payment_method": "JAZZCASH",
                "transaction_reference": "TXN_GUARD_2",
            },
            files=files2,
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert res2.status_code == 409
        assert "already pending review" in res2.json()["detail"].lower()

        # Admin verifies payment
        await client.post(
            f"/api/v1/lms/admin/payments/{p_id}/verify",
            headers={"Authorization": f"Bearer {admin_token}"},
        )

        # Now course is ACTIVE -> submitting payment again returns 409 Conflict
        files3 = {"receipt_file": ("slip3.png", io.BytesIO(PNG_HEADER), "image/png")}
        res3 = await client.post(
            "/api/v1/lms/payments",
            data={
                "course_id": course.id,
                "payment_method": "JAZZCASH",
                "transaction_reference": "TXN_GUARD_3",
            },
            files=files3,
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert res3.status_code == 409
        assert "already have an active enrollment" in res3.json()["detail"].lower()

