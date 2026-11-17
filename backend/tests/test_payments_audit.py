import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.user import User
from app.models.course import Course
from app.models.enrollment import Enrollment
from app.models.payment import Payment, PaymentAccountConfig
from app.models.audit import AuditLog
from app.core.security import hash_password


@pytest.mark.asyncio
async def test_configurable_payment_accounts(db_session: AsyncSession):
    # Test adding admin-managed payment config (JazzCash, EasyPaisa, Bank)
    jc_config = PaymentAccountConfig(
        method_code="JAZZCASH",
        account_title="Noorul Huda Academy Official",
        account_number_masked="0300-XXXXXXX",
        instructions_ur="براہِ کرم جاز کیش ایپ کے ذریعے رقم منتقل کریں اور رسید اپلوڈ کریں۔",
        is_active=True,
    )
    db_session.add(jc_config)
    await db_session.flush()

    res = await db_session.execute(
        select(PaymentAccountConfig).where(PaymentAccountConfig.method_code == "JAZZCASH")
    )
    saved = res.scalar_one()
    assert saved.account_title == "Noorul Huda Academy Official"
    assert saved.account_number_masked == "0300-XXXXXXX"


@pytest.mark.asyncio
async def test_payment_submission_and_verification_workflow(db_session: AsyncSession):
    student = User(
        email="paying_student@noorulhuda.test",
        full_name="Paying Student",
        password_hash=hash_password("StudentPass!"),
    )
    finance_admin = User(
        email="finance_officer@noorulhuda.test",
        full_name="Finance Officer",
        password_hash=hash_password("FinanceOfficerPass!"),
    )
    course = Course(
        slug="arabic-morphology-sarf",
        level="Foundational",
        price_pkr=5000.00,
        is_draft=False,
    )
    db_session.add_all([student, finance_admin, course])
    await db_session.flush()

    # Step 1: Create pending enrollment
    enrollment = Enrollment(
        user_id=student.id,
        course_id=course.id,
        status="PENDING_PAYMENT",
    )
    db_session.add(enrollment)
    await db_session.flush()

    # Step 2: Student submits manual payment proof
    payment = Payment(
        user_id=student.id,
        course_id=course.id,
        enrollment_id=enrollment.id,
        amount_pkr=5000.00,
        payment_method="BANK_TRANSFER",
        transaction_reference="FT20261117-987654",
        receipt_image_path="/storage/receipts/receipt_987654.pdf",
        status="SUBMITTED",
    )
    db_session.add(payment)
    await db_session.flush()

    assert payment.status == "SUBMITTED"
    assert payment.verified_by_user_id is None

    # Step 3: Finance Admin reviews receipt and approves
    payment.status = "VERIFIED"
    payment.verified_by_user_id = finance_admin.id
    enrollment.status = "ACTIVE"
    await db_session.flush()

    # Step 4: Audit log entry generated
    audit = AuditLog(
        user_id=finance_admin.id,
        action="PAYMENT_VERIFIED",
        resource_type="PAYMENT",
        resource_id=payment.id,
        ip_address="192.168.1.100",
        payload='{"amount": 5000.00, "method": "BANK_TRANSFER", "reference": "FT20261117-987654"}',
    )
    db_session.add(audit)
    await db_session.flush()

    # Verify state
    res = await db_session.execute(select(Payment).where(Payment.id == payment.id))
    v_payment = res.scalar_one()
    assert v_payment.status == "VERIFIED"
    assert v_payment.verified_by_user.email == "finance_officer@noorulhuda.test"

    # Verify audit log
    audit_res = await db_session.execute(
        select(AuditLog).where(AuditLog.resource_id == payment.id)
    )
    log_entry = audit_res.scalar_one()
    assert log_entry.action == "PAYMENT_VERIFIED"
    assert log_entry.user.email == "finance_officer@noorulhuda.test"
