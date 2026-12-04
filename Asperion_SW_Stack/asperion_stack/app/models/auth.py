"""
Asperion Enterprise OS - Persistent User Accounts, RBAC & Session Security Models
"""
from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Integer, String, Text
from app.database import Base


class UserAccount(Base):
    __tablename__ = "user_accounts"

    id = Column(Integer, primary_key=True, index=True)
    user_uid = Column(String(40), unique=True, index=True, nullable=False)
    email = Column(String(160), unique=True, index=True, nullable=False)
    name = Column(String(160), nullable=False)
    password_hash = Column(String(256), nullable=False)
    role = Column(String(40), nullable=False, index=True)  # DIRECTOR, FINANCE_HEAD, HR_HEAD, DELIVERY_HEAD, SOC_LEAD, EMPLOYEE, CLIENT, VENDOR
    title = Column(String(160), nullable=False, default="Enterprise User")
    department = Column(String(100), nullable=True)
    team = Column(String(100), nullable=True)
    data_scope = Column(String(30), nullable=False, default="ORGANIZATION")  # OWN, ASSIGNED, TEAM, DEPARTMENT, ORGANIZATION, GLOBAL
    avatar_url = Column(String(255), nullable=True)
    custom_modules_json = Column(Text, nullable=True)  # Optional JSON list override; NULL uses role defaults
    module_permissions_json = Column(Text, nullable=True)  # Granular {module_id: {level, actions, scope}} override
    tenant_scope = Column(String(120), nullable=True)  # e.g. ADT-EMP-001, Zenith Global, VEN-002 for strict isolation
    is_active = Column(Boolean, default=True, nullable=False)
    token_version = Column(Integer, default=1, nullable=False)
    last_login_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)


class RevokedToken(Base):
    __tablename__ = "revoked_tokens"

    id = Column(Integer, primary_key=True, index=True)
    jti = Column(String(80), unique=True, index=True, nullable=False)
    user_uid = Column(String(40), nullable=False)
    revoked_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    expires_at = Column(DateTime, nullable=False)
