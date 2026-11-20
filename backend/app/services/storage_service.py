"""
Protected Resource Storage Service
====================================
Handles secure upload, retrieval, and streaming of protected course files.

Security guarantees:
  - Files reside under backend/storage/protected/courses/{course_id}/
  - The directory is NEVER publicly mounted or served directly.
  - Only enrolled, ACTIVE, unexpired students can access protected resources.
  - MIME type allowlist prevents executable/dangerous file uploads.
  - Each download is audited in AuditLog.
  - download_count is atomically incremented on every successful stream.
"""
from __future__ import annotations

import logging
import os
import re
import shutil
import uuid
from pathlib import Path
from typing import AsyncGenerator

import aiofiles  # type: ignore[import]
from fastapi import HTTPException, UploadFile, status

logger = logging.getLogger(__name__)

# ──────────────────────────────────────────────────────────────────────────────
# Constants
# ──────────────────────────────────────────────────────────────────────────────

# Base directory for protected file storage.
# In production, point this env var at a volume outside the web root.
STORAGE_BASE: Path = Path(
    os.getenv(
        "PROTECTED_STORAGE_PATH",
        str(Path(__file__).parent.parent.parent / "storage" / "protected" / "courses"),
    )
)

# Maximum single-file upload size: 50 MB
MAX_FILE_SIZE_BYTES: int = int(os.getenv("MAX_UPLOAD_BYTES", str(50 * 1024 * 1024)))

# Chunk size for streaming downloads
STREAM_CHUNK_BYTES: int = 64 * 1024  # 64 KB

# Allowed MIME types for protected resources
ALLOWED_MIME_TYPES: set[str] = {
    "application/pdf",
    "application/zip",
    "application/x-zip-compressed",
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/svg+xml",
    "text/plain",
    "text/html",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
}

# Explicitly blocked dangerous extensions (belt-and-suspenders beyond MIME check)
BLOCKED_EXTENSIONS: set[str] = {
    ".exe", ".sh", ".bat", ".cmd", ".ps1", ".py", ".rb", ".php",
    ".js", ".ts", ".jar", ".class", ".dll", ".so", ".dylib", ".bin",
    ".msi", ".dmg", ".apk", ".deb", ".rpm",
}

# Sanitize filenames — only alphanumeric, dash, underscore, and dot allowed
_SAFE_FILENAME_RE = re.compile(r"[^a-zA-Z0-9_.\-]")


def _sanitize_filename(name: str) -> str:
    stem = Path(name).stem
    suffix = Path(name).suffix.lower()
    safe_stem = _SAFE_FILENAME_RE.sub("_", stem)[:100]
    return f"{safe_stem}{suffix}"


# ──────────────────────────────────────────────────────────────────────────────
# Public API
# ──────────────────────────────────────────────────────────────────────────────

def validate_upload(upload: UploadFile) -> None:
    """
    Validate that the uploaded file is an allowed type and not dangerous.
    Raises HTTPException 422 on rejection.
    """
    if not upload.filename:
        raise HTTPException(
            status_code=422,
            detail="Uploaded file has no filename.",
        )

    ext = Path(upload.filename).suffix.lower()
    if ext in BLOCKED_EXTENSIONS:
        raise HTTPException(
            status_code=422,
            detail=f"File type '{ext}' is not permitted for upload.",
        )

    content_type = upload.content_type or ""
    if content_type and content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=422,
            detail=(
                f"Content-Type '{content_type}' is not in the allowed list. "
                f"Permitted types: {sorted(ALLOWED_MIME_TYPES)}"
            ),
        )


async def save_resource_file(
    upload: UploadFile,
    course_id: str,
) -> tuple[str, int, str]:
    """
    Persist an uploaded file to protected storage.

    Returns:
      (relative_file_path, file_size_bytes, detected_content_type)

    Raises HTTPException 422 for oversized or disallowed files.
    Raises HTTPException 500 on I/O error.
    """
    validate_upload(upload)

    course_dir = STORAGE_BASE / course_id
    course_dir.mkdir(parents=True, exist_ok=True)

    unique_prefix = uuid.uuid4().hex[:8]
    safe_name = _sanitize_filename(upload.filename or "file.bin")
    dest_filename = f"{unique_prefix}_{safe_name}"
    dest_path = course_dir / dest_filename

    total_bytes = 0
    try:
        async with aiofiles.open(dest_path, "wb") as out_f:
            while True:
                chunk = await upload.read(STREAM_CHUNK_BYTES)
                if not chunk:
                    break
                total_bytes += len(chunk)
                if total_bytes > MAX_FILE_SIZE_BYTES:
                    # Clean up partial write before raising
                    await out_f.close()  # type: ignore[misc]
                    dest_path.unlink(missing_ok=True)
                    raise HTTPException(
                        status_code=422,
                        detail=(
                            f"File exceeds maximum allowed size of "
                            f"{MAX_FILE_SIZE_BYTES // (1024*1024)} MB."
                        ),
                    )
                await out_f.write(chunk)
    except HTTPException:
        raise
    except Exception as exc:
        dest_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="File storage error. Please try again.",
        ) from exc

    relative_path = str(Path(course_id) / dest_filename)
    content_type = upload.content_type or "application/octet-stream"
    return relative_path, total_bytes, content_type


def resolve_resource_path(relative_path: str) -> Path:
    """
    Resolve the absolute filesystem path of a stored resource.
    Raises FileNotFoundError if the file no longer exists.
    """
    abs_path = (STORAGE_BASE / relative_path).resolve()
    # Security: ensure the resolved path stays inside STORAGE_BASE
    try:
        abs_path.relative_to(STORAGE_BASE.resolve())
    except ValueError:
        raise FileNotFoundError("Path traversal attempt detected.")
    if not abs_path.is_file():
        raise FileNotFoundError(f"Resource file not found: {relative_path}")
    return abs_path


async def stream_file(file_path: Path) -> AsyncGenerator[bytes, None]:
    """
    Async generator that yields file content in chunks for StreamingResponse.
    """
    async with aiofiles.open(file_path, "rb") as f:
        while True:
            chunk = await f.read(STREAM_CHUNK_BYTES)
            if not chunk:
                break
            yield chunk


def delete_resource_file(relative_path: str) -> bool:
    """
    Delete a stored resource file.
    Safely resolves path, guarantees it stays within STORAGE_BASE,
    and catches filesystem errors without leaking private paths.
    Returns True if unlinked, False if file was not found or error occurred.
    """
    try:
        abs_path = resolve_resource_path(relative_path)
        abs_path.unlink(missing_ok=True)
        return True
    except FileNotFoundError:
        return False
    except Exception as exc:
        safe_name = Path(relative_path).name
        logger.warning(
            "Filesystem cleanup error for resource '%s': %s",
            safe_name,
            type(exc).__name__,
        )
        return False


# ──────────────────────────────────────────────────────────────────────────────
# Payment Receipt Storage
# ──────────────────────────────────────────────────────────────────────────────

RECEIPTS_BASE: Path = Path(
    os.getenv(
        "PROTECTED_RECEIPTS_PATH",
        str(Path(__file__).parent.parent.parent / "storage" / "protected" / "receipts"),
    )
)

MAX_RECEIPT_SIZE_BYTES: int = int(os.getenv("MAX_RECEIPT_BYTES", str(5 * 1024 * 1024)))  # 5 MB

ALLOWED_RECEIPT_EXTENSIONS: set[str] = {".jpg", ".jpeg", ".png", ".webp", ".pdf"}

ALLOWED_RECEIPT_MIME_TYPES: set[str] = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
}


def _verify_receipt_magic_bytes(header: bytes, ext: str) -> bool:
    if ext in {".jpg", ".jpeg"}:
        return header.startswith(b"\xff\xd8\xff")
    if ext == ".png":
        return header.startswith(b"\x89PNG\r\n\x1a\n")
    if ext == ".webp":
        return len(header) >= 12 and header.startswith(b"RIFF") and header[8:12] == b"WEBP"
    if ext == ".pdf":
        return header.startswith(b"%PDF-")
    return False


def validate_receipt_upload(upload: UploadFile) -> None:
    """
    Validate that the uploaded receipt file has an allowed extension and MIME type.
    """
    if not upload.filename:
        raise HTTPException(
            status_code=422,
            detail="Receipt file has no filename.",
        )

    ext = Path(upload.filename).suffix.lower()
    if ext not in ALLOWED_RECEIPT_EXTENSIONS:
        raise HTTPException(
            status_code=422,
            detail=f"Receipt file type '{ext}' is not permitted. Allowed: {sorted(ALLOWED_RECEIPT_EXTENSIONS)}",
        )

    content_type = upload.content_type or ""
    if content_type and content_type not in ALLOWED_RECEIPT_MIME_TYPES:
        raise HTTPException(
            status_code=422,
            detail=f"Content-Type '{content_type}' is not allowed for receipts. Permitted: {sorted(ALLOWED_RECEIPT_MIME_TYPES)}",
        )


async def save_receipt_file(
    upload: UploadFile,
    user_id: str,
) -> tuple[str, int, str]:
    """
    Persist an uploaded receipt file to protected storage with magic byte validation and 5MB limit.

    Returns:
      (relative_file_path, file_size_bytes, content_type)
    """
    validate_receipt_upload(upload)

    user_receipts_dir = RECEIPTS_BASE / user_id
    user_receipts_dir.mkdir(parents=True, exist_ok=True)

    ext = Path(upload.filename or "").suffix.lower()
    unique_prefix = uuid.uuid4().hex[:12]
    safe_name = _sanitize_filename(upload.filename or f"receipt{ext}")
    dest_filename = f"{unique_prefix}_{safe_name}"
    dest_path = user_receipts_dir / dest_filename

    total_bytes = 0
    first_chunk = True

    try:
        async with aiofiles.open(dest_path, "wb") as out_f:
            while True:
                chunk = await upload.read(STREAM_CHUNK_BYTES)
                if not chunk:
                    break

                if first_chunk:
                    if not _verify_receipt_magic_bytes(chunk, ext):
                        await out_f.close()
                        dest_path.unlink(missing_ok=True)
                        raise HTTPException(
                            status_code=422,
                            detail="Receipt file header does not match its declared type/extension.",
                        )
                    first_chunk = False

                total_bytes += len(chunk)
                if total_bytes > MAX_RECEIPT_SIZE_BYTES:
                    await out_f.close()
                    dest_path.unlink(missing_ok=True)
                    raise HTTPException(
                        status_code=422,
                        detail=(
                            f"Receipt exceeds maximum allowed size of "
                            f"{MAX_RECEIPT_SIZE_BYTES // (1024*1024)} MB."
                        ),
                    )
                await out_f.write(chunk)
    except HTTPException:
        raise
    except Exception as exc:
        dest_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Receipt storage error. Please try again.",
        ) from exc

    if total_bytes == 0:
        dest_path.unlink(missing_ok=True)
        raise HTTPException(status_code=422, detail="Uploaded receipt file is empty.")

    relative_path = f"{user_id}/{dest_filename}"
    content_type = upload.content_type or (
        "application/pdf" if ext == ".pdf" else f"image/{ext.lstrip('.')}"
    )
    return relative_path, total_bytes, content_type


def resolve_receipt_path(relative_path: str) -> Path:
    """
    Resolve the absolute filesystem path of a stored receipt.
    Guarantees no directory traversal outside RECEIPTS_BASE.
    """
    abs_path = (RECEIPTS_BASE / relative_path).resolve()
    try:
        abs_path.relative_to(RECEIPTS_BASE.resolve())
    except ValueError:
        raise FileNotFoundError("Path traversal attempt detected.")
    if not abs_path.is_file():
        raise FileNotFoundError(f"Receipt file not found: {relative_path}")
    return abs_path


