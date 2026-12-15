"""
Asperion Enterprise OS - Enterprise Knowledge & Document Vault API
Serves and indexes all 260+ authentic operational manuals, handbooks, SOPs,
policies, legal contracts, and HR letter templates extracted from Asperion packs.
"""
import os
import urllib.parse
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel

router = APIRouter(prefix="/vault", tags=["Enterprise Document & Knowledge Vault"])

VAULT_DIR = Path(__file__).resolve().parent.parent / "static" / "templates_vault"

CATEGORY_METADATA = {
    "company_os": {"name": "Company OS & Governance", "icon": "fa-building-columns", "desc": "17 Core Operating Manuals, Handbooks, SOPs, and Capability Blueprints"},
    "hr_letters": {"name": "HR & Legal Letter Master Registry", "icon": "fa-envelope-open-text", "desc": "65+ Authentic Word (.docx) Letter Templates across all employee lifecycle stages"},
    "finance_templates": {"name": "Finance, Accounting & Treasury", "icon": "fa-file-invoice-dollar", "desc": "Vouchers, Journals, AP/AR Controls, Month-End Close, and Payment SOPs"},
    "secops_templates": {"name": "Cybersecurity & Incident Management", "icon": "fa-shield-halved", "desc": "Incident Playbooks, CERT-In Reporting SOPs, Severity Matrices, and Training Drills"},
    "vendor_templates": {"name": "Vendor Management & Outsourcing", "icon": "fa-truck-ramp-box", "desc": "Due Diligence, Comparative Statements, SOW/SLA, and Performance SOPs"},
    "pmo_templates": {"name": "PMO & Project Delivery", "icon": "fa-diagram-project", "desc": "Project Charters, WBS Milestones, RACI Matrices, RAID SOPs, and Agile Delivery"},
    "it_cloud_templates": {"name": "IT, Cloud & Passkeys", "icon": "fa-server", "desc": "Operating Models, Passkeys/MFA Authentication SOPs, and Cloud Architecture"},
    "legal_crm_templates": {"name": "Legal Operations & Deal Desk", "icon": "fa-scale-balanced", "desc": "Contracts, NDAs, MSAs, SOWs, Risk Registers, and Authority Matrices"},
    "founder_strategy": {"name": "Founder Strategic Pack", "icon": "fa-chess", "desc": "Strategic Positioning, Brand Narrative, GTM Playbooks, and Product Roadmaps"},
    "incorporation": {"name": "Incorporation & Statutory Pack", "icon": "fa-stamp", "desc": "MOA, AOA, MCA Incorporation Checklists, and Statutory Board Resolutions"}
}

class VaultItemOut(BaseModel):
    category_id: str
    category_name: str
    filename: str
    relative_path: str
    file_type: str
    file_size_kb: float
    download_url: str

class VaultCategorySummary(BaseModel):
    category_id: str
    category_name: str
    icon: str
    description: str
    document_count: int

@router.get("/categories", response_model=List[VaultCategorySummary])
def list_vault_categories():
    results = []
    if not VAULT_DIR.exists():
        return results

    for cat_id, meta in CATEGORY_METADATA.items():
        cat_path = VAULT_DIR / cat_id
        count = 0
        if cat_path.exists():
            for root, dirs, files in os.walk(cat_path):
                count += len([f for f in files if f.endswith(('.docx', '.pdf', '.xlsx', '.txt', '.png'))])
        results.append(VaultCategorySummary(
            category_id=cat_id,
            category_name=meta["name"],
            icon=meta["icon"],
            description=meta["desc"],
            document_count=count
        ))
    return results

@router.get("/documents", response_model=List[VaultItemOut])
def search_vault_documents(
    category: Optional[str] = Query(None, description="Filter by category ID"),
    file_type: Optional[str] = Query(None, description="Filter by extension: docx, pdf, xlsx, txt"),
    search: Optional[str] = Query(None, description="Keyword search in filename")
):
    if hasattr(category, "default"):
        category = None
    if hasattr(file_type, "default"):
        file_type = None
    if hasattr(search, "default"):
        search = None

    items = []
    if not VAULT_DIR.exists():
        return items

    target_cats = [category] if category and category in CATEGORY_METADATA else list(CATEGORY_METADATA.keys())

    for cat_id in target_cats:
        cat_path = VAULT_DIR / cat_id
        if not cat_path.exists():
            continue

        meta = CATEGORY_METADATA.get(cat_id, {"name": cat_id})

        for root, dirs, files in os.walk(cat_path):
            for f in sorted(files):
                ext = f.split(".")[-1].lower() if "." in f else ""
                if file_type and ext != file_type.lower().strip("."):
                    continue
                if search and search.lower() not in f.lower():
                    continue

                full_p = Path(root) / f
                rel_to_cat = full_p.relative_to(cat_path)
                rel_encoded = str(rel_to_cat).replace("\\", "/")
                
                size_kb = round(full_p.stat().st_size / 1024, 1)
                
                download_url = f"/api/v1/vault/download/{cat_id}/{urllib.parse.quote(rel_encoded)}"

                items.append(VaultItemOut(
                    category_id=cat_id,
                    category_name=meta["name"],
                    filename=f,
                    relative_path=rel_encoded,
                    file_type=ext.upper(),
                    file_size_kb=size_kb,
                    download_url=download_url
                ))
    return items

@router.get("/download/{category}/{filepath:path}")
def download_vault_file(category: str, filepath: str):
    if category not in CATEGORY_METADATA:
        raise HTTPException(status_code=404, detail="Category not found")
        
    safe_rel = urllib.parse.unquote(filepath).replace("/", os.sep)
    file_path = (VAULT_DIR / category / safe_rel).resolve()
    
    # Path traversal protection
    if not str(file_path).startswith(str(VAULT_DIR.resolve())):
        raise HTTPException(status_code=403, detail="Access denied")
        
    if not file_path.exists() or not file_path.is_file():
        raise HTTPException(status_code=404, detail="File not found")
        
    filename = file_path.name
    return FileResponse(
        path=str(file_path),
        filename=filename,
        media_type="application/octet-stream"
    )

@router.get("/stats")
def get_vault_statistics():
    total_docs = 0
    type_counts = {"DOCX": 0, "PDF": 0, "XLSX": 0, "TXT": 0, "OTHER": 0}
    
    if VAULT_DIR.exists():
        for root, dirs, files in os.walk(VAULT_DIR):
            for f in files:
                ext = f.split(".")[-1].upper()
                if ext in type_counts:
                    type_counts[ext] += 1
                else:
                    type_counts["OTHER"] += 1
                total_docs += 1
                
    return {
        "status": "success",
        "total_documents": total_docs,
        "by_file_type": type_counts,
        "total_categories": len(CATEGORY_METADATA)
    }


# ==============================================================================
# MASTER DOCUMENT VAULT - COMPLETE CRUD & RBAC EXTENSION
# ==============================================================================
import shutil
import uuid
from datetime import datetime
from fastapi import Depends, File, Form, UploadFile
from sqlalchemy import Column, DateTime, Float, Integer, String, Text, Boolean
from sqlalchemy.orm import Session

from app.database import Base, engine, get_db
from app.api.auth import get_current_user

ALLOWED_EXTENSIONS = {"pdf", "docx", "xlsx", "xls", "pptx", "ppt", "txt"}
MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024  # 25 MB
UPLOADS_DIR = VAULT_DIR / "_uploads"


class VaultCategoryModel(Base):
    __tablename__ = "vault_categories"
    id = Column(Integer, primary_key=True, index=True)
    category_id = Column(String(100), unique=True, index=True, nullable=False)
    name = Column(String(200), nullable=False)
    description = Column(Text, default="")
    icon = Column(String(100), default="fa-folder")
    subcategories = Column(Text, default="")
    sort_order = Column(Integer, default=100)
    is_system = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class VaultDocumentModel(Base):
    __tablename__ = "vault_documents"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, default="")
    category_id = Column(String(100), index=True, nullable=False)
    subcategory = Column(String(150), default="")
    tags = Column(String(500), default="")
    version = Column(String(50), default="1.0")
    visibility = Column(String(50), default="INTERNAL")
    status = Column(String(50), default="Active")
    filename = Column(String(255), nullable=False)
    storage_path = Column(String(500), nullable=False)
    file_type = Column(String(20), nullable=False)
    file_size_kb = Column(Float, default=0.0)
    owner_uid = Column(String(100), index=True, nullable=False)
    owner_name = Column(String(200), default="")
    modified_by = Column(String(200), default="")
    is_system = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class VaultDocumentVersionModel(Base):
    __tablename__ = "vault_document_versions"
    id = Column(Integer, primary_key=True, index=True)
    document_id = Column(Integer, index=True, nullable=False)
    version = Column(String(50), nullable=False)
    filename = Column(String(255), nullable=False)
    storage_path = Column(String(500), nullable=False)
    file_size_kb = Column(Float, default=0.0)
    modified_by = Column(String(200), default="")
    created_at = Column(DateTime, default=datetime.utcnow)


Base.metadata.create_all(bind=engine)


def _uget(user, key: str, default=""):
    if isinstance(user, dict):
        return user.get(key, default)
    return getattr(user, key, default)


def _is_vault_admin(user) -> bool:
    return str(_uget(user, "role", "")).upper() in {"DIRECTOR", "SUPER_ADMIN", "ADMIN"}


def _can_modify_doc(user, doc: VaultDocumentModel) -> bool:
    if _is_vault_admin(user):
        return True
    return str(doc.owner_uid) == str(_uget(user, "user_uid") or _uget(user, "id") or "")


class CategoryCreateIn(BaseModel):
    category_id: str
    name: str
    description: Optional[str] = ""
    icon: Optional[str] = "fa-folder"
    subcategories: Optional[str] = ""
    sort_order: Optional[int] = 100


class CategoryUpdateIn(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    icon: Optional[str] = None
    subcategories: Optional[str] = None
    sort_order: Optional[int] = None


class DocumentUpdateIn(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    category_id: Optional[str] = None
    subcategory: Optional[str] = None
    tags: Optional[str] = None
    visibility: Optional[str] = None


@router.get("/managed-categories")
def list_managed_categories(
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    q = db.query(VaultCategoryModel)
    if search:
        like = f"%{search.strip()}%"
        q = q.filter(VaultCategoryModel.name.ilike(like) | VaultCategoryModel.category_id.ilike(like))
    custom_cats = q.order_by(VaultCategoryModel.sort_order.asc(), VaultCategoryModel.name.asc()).all()
    doc_counts = {}
    for d in db.query(VaultDocumentModel).filter(VaultDocumentModel.status == "Active").all():
        doc_counts[d.category_id] = doc_counts.get(d.category_id, 0) + 1
    return [
        {
            "category_id": c.category_id,
            "name": c.name,
            "description": c.description,
            "icon": c.icon,
            "subcategories": [s.strip() for s in (c.subcategories or "").split(",") if s.strip()],
            "sort_order": c.sort_order,
            "is_system": c.is_system,
            "document_count": doc_counts.get(c.category_id, 0),
        }
        for c in custom_cats
    ]


@router.post("/categories", status_code=201)
def create_vault_category(
    payload: CategoryCreateIn,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    if not _is_vault_admin(current_user):
        raise HTTPException(status_code=403, detail="Only Director/Admin can manage vault categories")
    cid = payload.category_id.strip().lower().replace(" ", "_")
    if cid in CATEGORY_METADATA or db.query(VaultCategoryModel).filter(VaultCategoryModel.category_id == cid).first():
        raise HTTPException(status_code=409, detail="Category ID already exists")
    cat = VaultCategoryModel(
        category_id=cid,
        name=payload.name.strip(),
        description=payload.description or "",
        icon=payload.icon or "fa-folder",
        subcategories=payload.subcategories or "",
        sort_order=payload.sort_order or 100,
    )
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return {"status": "created", "category_id": cat.category_id, "name": cat.name}


@router.patch("/categories/{category_id}")
def update_vault_category(
    category_id: str,
    payload: CategoryUpdateIn,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    if not _is_vault_admin(current_user):
        raise HTTPException(status_code=403, detail="Only Director/Admin can manage vault categories")
    cat = db.query(VaultCategoryModel).filter(VaultCategoryModel.category_id == category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    for field in ("name", "description", "icon", "subcategories", "sort_order"):
        val = getattr(payload, field)
        if val is not None:
            setattr(cat, field, val)
    db.commit()
    db.refresh(cat)
    return {"status": "updated", "category_id": cat.category_id, "name": cat.name}


@router.delete("/categories/{category_id}")
def delete_vault_category(
    category_id: str,
    reassign_to: Optional[str] = Query(None),
    archive_docs: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    if not _is_vault_admin(current_user):
        raise HTTPException(status_code=403, detail="Only Director/Admin can delete vault categories")
    cat = db.query(VaultCategoryModel).filter(VaultCategoryModel.category_id == category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    docs = db.query(VaultDocumentModel).filter(VaultDocumentModel.category_id == category_id).all()
    if docs:
        if reassign_to:
            for d in docs:
                d.category_id = reassign_to
        elif archive_docs:
            for d in docs:
                d.status = "Archived"
        else:
            raise HTTPException(
                status_code=409,
                detail=f"Category contains {len(docs)} document(s). Provide reassign_to or archive_docs=true.",
            )
    db.delete(cat)
    db.commit()
    return {"status": "deleted", "category_id": category_id, "affected_documents": len(docs)}


@router.get("/managed-documents")
def list_managed_documents(
    category: Optional[str] = Query(None),
    subcategory: Optional[str] = Query(None),
    file_type: Optional[str] = Query(None),
    status: Optional[str] = Query("Active"),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    q = db.query(VaultDocumentModel)
    if db.query(VaultDocumentModel).filter(VaultDocumentModel.is_system == True).count() == 0:
        sync_system_templates_to_db(db)
    if status and status.upper() != "ALL":
        q = q.filter(VaultDocumentModel.status == status)
    if category and category.upper() != "ALL":
        q = q.filter(VaultDocumentModel.category_id == category)
    if subcategory:
        q = q.filter(VaultDocumentModel.subcategory == subcategory)
    if file_type and file_type.upper() != "ALL":
        q = q.filter(VaultDocumentModel.file_type == file_type.upper())
    if search:
        like = f"%{search.strip()}%"
        q = q.filter(VaultDocumentModel.title.ilike(like) | VaultDocumentModel.filename.ilike(like))
    rows = q.order_by(VaultDocumentModel.updated_at.desc()).all()
    return [
        {
            "id": r.id,
            "title": r.title,
            "description": r.description,
            "category_id": r.category_id,
            "subcategory": r.subcategory,
            "tags": r.tags,
            "version": r.version,
            "visibility": r.visibility,
            "status": r.status,
            "filename": r.filename,
            "file_type": r.file_type,
            "file_size_kb": r.file_size_kb,
            "owner_uid": r.owner_uid,
            "owner_name": r.owner_name,
            "modified_by": r.modified_by,
            "is_system": bool(r.is_system),
            "source": "System Template" if r.is_system else "Organization Document",
            "document_code": f"DOC-{r.id:04d}",
            "created_at": r.created_at.isoformat() if r.created_at else None,
            "updated_at": r.updated_at.isoformat() if r.updated_at else None,
            "download_url": f"/api/v1/vault/documents/{r.id}/download",
        }
        for r in rows
    ]


@router.post("/documents/upload", status_code=201)
async def upload_vault_document(
    file: UploadFile = File(...),
    title: str = Form(...),
    description: str = Form(""),
    category_id: str = Form("company_os"),
    subcategory: str = Form(""),
    tags: str = Form(""),
    version: str = Form("1.0"),
    visibility: str = Form("INTERNAL"),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    ext = (file.filename or "").rsplit(".", 1)[-1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Unsupported file type '.{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}")
    content = await file.read()
    if len(content) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(status_code=400, detail="File exceeds 25 MB limit")

    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    safe_name = f"{uuid.uuid4().hex}_{Path(file.filename or 'document').name}"
    dest = UPLOADS_DIR / safe_name
    dest.write_bytes(content)

    owner_uid = str(_uget(current_user, "user_uid") or _uget(current_user, "id") or "USR-UNKNOWN")
    owner_name = str(_uget(current_user, "name") or _uget(current_user, "email") or "User")
    doc = VaultDocumentModel(
        title=title.strip(),
        description=description,
        category_id=category_id.strip(),
        subcategory=subcategory.strip(),
        tags=tags.strip(),
        version=version.strip() or "1.0",
        visibility=visibility.strip() or "INTERNAL",
        status="Active",
        filename=file.filename or safe_name,
        storage_path=str(dest),
        file_type=ext.upper(),
        file_size_kb=round(len(content) / 1024.0, 2),
        owner_uid=owner_uid,
        owner_name=owner_name,
        modified_by=owner_name,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    ver = VaultDocumentVersionModel(
        document_id=doc.id,
        version=doc.version,
        filename=doc.filename,
        storage_path=doc.storage_path,
        file_size_kb=doc.file_size_kb,
        modified_by=owner_name,
    )
    db.add(ver)
    db.commit()
    return {"status": "created", "id": doc.id, "title": doc.title, "version": doc.version}


@router.get("/documents/{doc_id}")
def get_managed_document(
    doc_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    doc = db.query(VaultDocumentModel).filter(VaultDocumentModel.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    versions = (
        db.query(VaultDocumentVersionModel)
        .filter(VaultDocumentVersionModel.document_id == doc.id)
        .order_by(VaultDocumentVersionModel.id.desc())
        .all()
    )
    return {
        "id": doc.id,
        "title": doc.title,
        "description": doc.description,
        "category_id": doc.category_id,
        "subcategory": doc.subcategory,
        "tags": doc.tags,
        "version": doc.version,
        "visibility": doc.visibility,
        "status": doc.status,
        "filename": doc.filename,
        "file_type": doc.file_type,
        "file_size_kb": doc.file_size_kb,
        "owner_uid": doc.owner_uid,
        "owner_name": doc.owner_name,
        "modified_by": doc.modified_by,
        "versions": [
            {
                "id": v.id,
                "version": v.version,
                "filename": v.filename,
                "file_size_kb": v.file_size_kb,
                "modified_by": v.modified_by,
                "created_at": v.created_at.isoformat() if v.created_at else None,
            }
            for v in versions
        ],
    }


@router.patch("/documents/{doc_id}")
def update_managed_document(
    doc_id: int,
    payload: DocumentUpdateIn,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    doc = db.query(VaultDocumentModel).filter(VaultDocumentModel.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    if not _can_modify_doc(current_user, doc):
        raise HTTPException(status_code=403, detail="Not authorized to modify this document")
    for field in ("title", "description", "category_id", "subcategory", "tags", "visibility"):
        val = getattr(payload, field)
        if val is not None:
            setattr(doc, field, val)
    doc.modified_by = str(_uget(current_user, "name") or _uget(current_user, "email") or "User")
    db.commit()
    db.refresh(doc)
    return {"status": "updated", "id": doc.id, "title": doc.title}


@router.post("/documents/{doc_id}/replace")
async def replace_vault_document_file(
    doc_id: int,
    file: UploadFile = File(...),
    version: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    doc = db.query(VaultDocumentModel).filter(VaultDocumentModel.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    if not _can_modify_doc(current_user, doc):
        raise HTTPException(status_code=403, detail="Not authorized to replace this document")
    ext = (file.filename or "").rsplit(".", 1)[-1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Unsupported file type '.{ext}'")
    content = await file.read()
    if len(content) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(status_code=400, detail="File exceeds 25 MB limit")

    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    safe_name = f"{uuid.uuid4().hex}_{Path(file.filename or 'document').name}"
    dest = UPLOADS_DIR / safe_name
    dest.write_bytes(content)

    modifier = str(_uget(current_user, "name") or _uget(current_user, "email") or "User")
    new_ver = (version or "").strip() or f"{doc.version}.1"
    doc.filename = file.filename or safe_name
    doc.storage_path = str(dest)
    doc.file_type = ext.upper()
    doc.file_size_kb = round(len(content) / 1024.0, 2)
    doc.version = new_ver
    doc.modified_by = modifier
    db.add(
        VaultDocumentVersionModel(
            document_id=doc.id,
            version=new_ver,
            filename=doc.filename,
            storage_path=doc.storage_path,
            file_size_kb=doc.file_size_kb,
            modified_by=modifier,
        )
    )
    db.commit()
    return {"status": "replaced", "id": doc.id, "version": doc.version}


@router.post("/documents/{doc_id}/archive")
def archive_managed_document(
    doc_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    doc = db.query(VaultDocumentModel).filter(VaultDocumentModel.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    if not _can_modify_doc(current_user, doc):
        raise HTTPException(status_code=403, detail="Not authorized to archive this document")
    doc.status = "Archived"
    doc.modified_by = str(_uget(current_user, "name") or _uget(current_user, "email") or "User")
    db.commit()
    return {"status": "archived", "id": doc.id}


@router.delete("/documents/{doc_id}")
def delete_managed_document(
    doc_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    if not _is_vault_admin(current_user):
        raise HTTPException(status_code=403, detail="Only Director/Admin can permanently delete documents")
    doc = db.query(VaultDocumentModel).filter(VaultDocumentModel.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    if doc.is_system:
        raise HTTPException(status_code=403, detail="Protected system document cannot be deleted")

    versions = db.query(VaultDocumentVersionModel).filter(VaultDocumentVersionModel.document_id == doc.id).all()
    for v in versions:
        try:
            p = Path(v.storage_path)
            if p.exists() and UPLOADS_DIR in p.parents:
                p.unlink()
        except Exception:
            pass
        db.delete(v)
    try:
        p = Path(doc.storage_path)
        if p.exists() and UPLOADS_DIR in p.parents:
            p.unlink()
    except Exception:
        pass
    db.delete(doc)
    db.commit()
    return {"status": "deleted", "id": doc_id}


@router.get("/documents/{doc_id}/download")
def download_managed_document(
    doc_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    doc = db.query(VaultDocumentModel).filter(VaultDocumentModel.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    p = Path(doc.storage_path)
    if not p.exists():
        raise HTTPException(status_code=404, detail="Stored file not found")
    return FileResponse(path=str(p), filename=doc.filename, media_type="application/octet-stream")


def sync_system_templates_to_db(db: Session) -> None:
    """Idempotently register existing physical template files in vault_documents without moving/copying them."""
    if not VAULT_DIR.exists():
        return
    existing_paths = {
        r[0]
        for r in db.query(VaultDocumentModel.storage_path).filter(VaultDocumentModel.is_system == True).all()
    }
    added = 0
    for cat_id in CATEGORY_METADATA.keys():
        cat_path = VAULT_DIR / cat_id
        if not cat_path.exists():
            continue
        for root, _, files in os.walk(cat_path):
            for f in sorted(files):
                if not f.lower().endswith((".docx", ".pdf", ".xlsx", ".xls", ".pptx", ".ppt", ".txt", ".png")):
                    continue
                full_path = str(Path(root) / f)
                if full_path in existing_paths:
                    continue
                ext = f.rsplit(".", 1)[-1].upper()
                size_kb = round(os.path.getsize(full_path) / 1024.0, 2)
                clean_title = f.rsplit(".", 1)[0].replace("_", " ")
                doc = VaultDocumentModel(
                    title=clean_title[:250],
                    description=f"System template from {CATEGORY_METADATA[cat_id]['name']}",
                    category_id=cat_id,
                    subcategory="System Template",
                    tags=f"{cat_id},{ext.lower()},template",
                    version="1.0",
                    visibility="ALL_EMPLOYEES",
                    status="Active",
                    filename=f,
                    storage_path=full_path,
                    file_type=ext,
                    file_size_kb=size_kb,
                    owner_uid="USR-DIR-001",
                    owner_name="Asperion System",
                    modified_by="System",
                    is_system=True,
                )
                db.add(doc)
                added += 1
    if added > 0:
        db.commit()


class BulkActionIn(BaseModel):
    document_ids: List[int]
    category_id: Optional[str] = None


@router.post("/documents/sync-templates")
def trigger_template_sync(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    sync_system_templates_to_db(db)
    total = db.query(VaultDocumentModel).count()
    return {"status": "synced", "total_documents": total}


@router.post("/documents/{doc_id}/restore")
def restore_managed_document(
    doc_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    doc = db.query(VaultDocumentModel).filter(VaultDocumentModel.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    if not _can_modify_doc(current_user, doc):
        raise HTTPException(status_code=403, detail="Not authorized to restore this document")
    doc.status = "Active"
    doc.modified_by = str(_uget(current_user, "name") or _uget(current_user, "email") or "User")
    db.commit()
    return {"status": "active", "id": doc.id}


@router.post("/documents/bulk-archive")
def bulk_archive_documents(
    payload: BulkActionIn,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    if not _is_vault_admin(current_user):
        raise HTTPException(status_code=403, detail="Only Director/Admin can bulk archive documents")
    docs = db.query(VaultDocumentModel).filter(VaultDocumentModel.id.in_(payload.document_ids)).all()
    for d in docs:
        d.status = "Archived"
        d.modified_by = str(_uget(current_user, "name") or "Admin")
    db.commit()
    return {"status": "archived", "count": len(docs)}


@router.post("/documents/bulk-reassign")
def bulk_reassign_documents(
    payload: BulkActionIn,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    if not _is_vault_admin(current_user):
        raise HTTPException(status_code=403, detail="Only Director/Admin can bulk reassign documents")
    if not payload.category_id:
        raise HTTPException(status_code=400, detail="category_id is required")
    docs = db.query(VaultDocumentModel).filter(VaultDocumentModel.id.in_(payload.document_ids)).all()
    for d in docs:
        d.category_id = payload.category_id
        d.modified_by = str(_uget(current_user, "name") or "Admin")
    db.commit()
    return {"status": "reassigned", "count": len(docs), "category_id": payload.category_id}
