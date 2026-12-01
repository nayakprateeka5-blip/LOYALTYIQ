"""Authentication, registration, password reset, and role management endpoints."""

from __future__ import annotations

import secrets
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.auth import (
    create_access_token,
    get_current_user,
    hash_password,
    hash_reset_token,
    require_admin,
    serialize_user,
    verify_password,
)
from app.config import ENV
from app.database import db_session
from app.schemas import (
    ForgotPasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
    UserRoleUpdateRequest,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register_user(payload: RegisterRequest) -> dict[str, Any]:
    now_iso = datetime.now(timezone.utc).isoformat()
    with db_session() as conn:
        existing = conn.execute(
            "SELECT id FROM users WHERE LOWER(email) = LOWER(?)",
            (payload.email,),
        ).fetchone()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email address already exists.",
            )

        pw_hash = hash_password(payload.password)
        cur = conn.execute(
            """
            INSERT INTO users (full_name, email, password_hash, role, is_active, created_at, last_login_at)
            VALUES (?, ?, ?, 'Authorized Reviewer', 1, ?, ?)
            """,
            (payload.full_name, payload.email, pw_hash, now_iso, now_iso),
        )
        user_row = conn.execute("SELECT * FROM users WHERE id = ?", (cur.lastrowid,)).fetchone()

    user = serialize_user(user_row)
    token, expires_at = create_access_token(user, remember_me=False)
    return {
        "status": "ok",
        "data": {
            "access_token": token,
            "token_type": "bearer",
            "expires_at": expires_at,
            "user": user,
        },
    }


@router.post("/login")
def login_user(payload: LoginRequest) -> dict[str, Any]:
    with db_session() as conn:
        user_row = conn.execute(
            "SELECT * FROM users WHERE LOWER(email) = LOWER(?)",
            (payload.email,),
        ).fetchone()
        if not user_row or not verify_password(payload.password, user_row["password_hash"]):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email address or password.",
            )
        if not user_row["is_active"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This user account is deactivated.",
            )

        now_iso = datetime.now(timezone.utc).isoformat()
        conn.execute(
            "UPDATE users SET last_login_at = ? WHERE id = ?",
            (now_iso, user_row["id"]),
        )
        updated_row = conn.execute("SELECT * FROM users WHERE id = ?", (user_row["id"],)).fetchone()

    user = serialize_user(updated_row)
    token, expires_at = create_access_token(user, remember_me=payload.remember_me)
    return {
        "status": "ok",
        "data": {
            "access_token": token,
            "token_type": "bearer",
            "expires_at": expires_at,
            "user": user,
        },
    }


@router.get("/me")
def get_me(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    clean_user = {k: v for k, v in current_user.items() if not k.startswith("_")}
    return {"status": "ok", "data": clean_user}


@router.post("/logout")
def logout_user(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    jti = current_user.get("_jti")
    exp_ts = current_user.get("_exp")
    if jti:
        exp_iso = datetime.fromtimestamp(exp_ts, tz=timezone.utc).isoformat() if exp_ts else datetime.now(timezone.utc).isoformat()
        with db_session() as conn:
            conn.execute(
                "INSERT OR IGNORE INTO revoked_tokens (jti, expires_at) VALUES (?, ?)",
                (jti, exp_iso),
            )
    return {"status": "ok", "data": {"logged_out": True}}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest) -> dict[str, Any]:
    now = datetime.now(timezone.utc)
    expires_at = (now + timedelta(minutes=15)).isoformat()
    dev_code = None

    with db_session() as conn:
        user_row = conn.execute(
            "SELECT id, email FROM users WHERE LOWER(email) = LOWER(?)",
            (payload.email,),
        ).fetchone()
        if user_row:
            raw_code = f"{secrets.randbelow(900000) + 100000}"
            conn.execute(
                "UPDATE password_reset_tokens SET used = 1 WHERE user_id = ? AND used = 0",
                (user_row["id"],),
            )
            conn.execute(
                """
                INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, used, created_at)
                VALUES (?, ?, ?, 0, ?)
                """,
                (user_row["id"], hash_reset_token(raw_code), expires_at, now.isoformat()),
            )
            if ENV == "development":
                dev_code = raw_code

    response_data: dict[str, Any] = {
        "message": "If an account exists for that email address, a 15-minute verification reset code has been issued.",
    }
    if dev_code is not None:
        response_data["dev_reset_code"] = dev_code

    return {"status": "ok", "data": response_data}


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest) -> dict[str, Any]:
    now = datetime.now(timezone.utc)
    token_digest = hash_reset_token(payload.reset_code)

    with db_session() as conn:
        user_row = conn.execute(
            "SELECT id FROM users WHERE LOWER(email) = LOWER(?)",
            (payload.email,),
        ).fetchone()
        if not user_row:
            raise HTTPException(status_code=400, detail="Invalid email address or reset code.")

        token_row = conn.execute(
            """
            SELECT * FROM password_reset_tokens
            WHERE user_id = ? AND token_hash = ? AND used = 0
            ORDER BY id DESC
            LIMIT 1
            """,
            (user_row["id"], token_digest),
        ).fetchone()
        if not token_row:
            raise HTTPException(status_code=400, detail="Invalid or already used reset code.")

        if datetime.fromisoformat(token_row["expires_at"]) < now:
            raise HTTPException(status_code=400, detail="Reset code has expired. Please request a new one.")

        conn.execute(
            "UPDATE users SET password_hash = ? WHERE id = ?",
            (hash_password(payload.new_password), user_row["id"]),
        )
        conn.execute(
            "UPDATE password_reset_tokens SET used = 1 WHERE id = ?",
            (token_row["id"],),
        )

    return {
        "status": "ok",
        "data": {"message": "Password updated successfully. You may now sign in with your new password."},
    }


@router.get("/users")
def list_users(_: dict[str, Any] = Depends(require_admin)) -> dict[str, Any]:
    with db_session() as conn:
        rows = conn.execute("SELECT * FROM users ORDER BY id ASC").fetchall()
    return {"status": "ok", "data": [serialize_user(r) for r in rows]}


@router.patch("/users/{user_id}/role")
def update_user_role(
    user_id: int,
    payload: UserRoleUpdateRequest,
    current_admin: dict[str, Any] = Depends(require_admin),
) -> dict[str, Any]:
    with db_session() as conn:
        target = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not target:
            raise HTTPException(status_code=404, detail="User not found.")

        if target["role"] == "Admin" and payload.role != "Admin":
            admin_count = conn.execute(
                "SELECT COUNT(*) FROM users WHERE role = 'Admin' AND is_active = 1"
            ).fetchone()[0]
            if admin_count <= 1:
                raise HTTPException(
                    status_code=400,
                    detail="Cannot demote the last active Admin account.",
                )

        if target["id"] == current_admin["id"] and payload.role != "Admin":
            raise HTTPException(
                status_code=400,
                detail="Admins cannot demote their own active session.",
            )

        conn.execute("UPDATE users SET role = ? WHERE id = ?", (payload.role, user_id))
        updated = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()

    return {"status": "ok", "data": serialize_user(updated)}
