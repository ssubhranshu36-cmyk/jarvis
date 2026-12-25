"""
JARVIS-BRAIN: Dataset Service
Manages dataset categories, manual file uploads, format inspection, and validation.
Strict Rule 1 & 2 compliant: Zero auto-downloads, zero dummy datasets.
"""

import os
import json
import csv
import shutil
from pathlib import Path
from datetime import datetime
from typing import Dict, Any, List, Optional

DATASETS_ROOT = Path(__file__).resolve().parent.parent.parent / "datasets"

CATEGORIES = [
    "raw",
    "processed",
    "pretraining",
    "instruction",
    "conversations",
    "programming",
    "evaluation"
]

SUPPORTED_EXTENSIONS = {".jsonl", ".txt", ".csv", ".json", ".parquet"}

class DatasetService:
    def __init__(self, root_dir: Optional[Path] = None):
        self.root_dir = Path(root_dir) if root_dir else DATASETS_ROOT
        self._ensure_directories()

    def _ensure_directories(self):
        for cat in CATEGORIES:
            (self.root_dir / cat).mkdir(parents=True, exist_ok=True)

    def get_summary(self) -> Dict[str, Any]:
        """Returns actual counts and sizes across all categories."""
        total_files = 0
        total_bytes = 0
        categories_stat = {}

        for cat in CATEGORIES:
            cat_dir = self.root_dir / cat
            files = [f for f in cat_dir.iterdir() if f.is_file() and not f.name.startswith(".")]
            cat_size = sum(f.stat().st_size for f in files)
            total_files += len(files)
            total_bytes += cat_size
            categories_stat[cat] = {
                "file_count": len(files),
                "total_bytes": cat_size,
                "total_formatted": self._format_size(cat_size)
            }

        return {
            "total_files": total_files,
            "total_bytes": total_bytes,
            "total_formatted": self._format_size(total_bytes),
            "categories": categories_stat
        }

    def list_datasets(self, category: Optional[str] = None) -> List[Dict[str, Any]]:
        target_cats = [category] if category and category in CATEGORIES else CATEGORIES
        results = []

        for cat in target_cats:
            cat_dir = self.root_dir / cat
            if not cat_dir.exists():
                continue

            for f in cat_dir.iterdir():
                if not f.is_file() or f.name.startswith("."):
                    continue

                stat = f.stat()
                ext = f.suffix.lower()
                is_supported = ext in SUPPORTED_EXTENSIONS
                line_count = 0
                if is_supported and ext in (".jsonl", ".txt", ".csv", ".json"):
                    line_count = self._count_lines(f)

                results.append({
                    "name": f.name,
                    "filename": f.name,
                    "category": cat,
                    "path": str(f.resolve()),
                    "extension": ext,
                    "is_supported": is_supported,
                    "size_bytes": stat.st_size,
                    "size_formatted": self._format_size(stat.st_size),
                    "line_count": line_count,
                    "modified_at": datetime.fromtimestamp(stat.st_mtime).isoformat() + "Z"
                })

        results.sort(key=lambda x: (x["category"], x["filename"].lower()))
        return results

    def inspect_dataset(self, category: str, filename: str, sample_size: int = 10, max_samples: Optional[int] = None) -> Dict[str, Any]:
        if max_samples is not None:
            sample_size = max_samples

        file_path = self.root_dir / category / filename
        if not file_path.exists():
            raise FileNotFoundError(f"Dataset '{filename}' not found in category '{category}'")

        stat = file_path.stat()
        ext = file_path.suffix.lower()
        samples = []
        schema_keys = set()
        error = None

        try:
            if ext == ".jsonl":
                with open(file_path, "r", encoding="utf-8", errors="replace") as f:
                    for i, line in enumerate(f):
                        line_str = line.strip()
                        if not line_str:
                            continue
                        try:
                            item = json.loads(line_str)
                            if isinstance(item, dict):
                                schema_keys.update(item.keys())
                            if len(samples) < sample_size:
                                samples.append(item)
                        except json.JSONDecodeError as jde:
                            if len(samples) < sample_size:
                                samples.append({"_parse_error": str(jde), "_raw": line_str[:200]})
                        if len(samples) >= sample_size:
                            break

            elif ext == ".csv":
                with open(file_path, "r", encoding="utf-8", errors="replace") as f:
                    reader = csv.DictReader(f)
                    if reader.fieldnames:
                        schema_keys.update(reader.fieldnames)
                    for i, row in enumerate(reader):
                        if i < sample_size:
                            samples.append(dict(row))
                        else:
                            break

            elif ext == ".txt":
                with open(file_path, "r", encoding="utf-8", errors="replace") as f:
                    for i, line in enumerate(f):
                        if i < sample_size:
                            samples.append(line.rstrip("\r\n"))
                        else:
                            break

            elif ext == ".json":
                with open(file_path, "r", encoding="utf-8", errors="replace") as f:
                    data = json.load(f)
                    if isinstance(data, list):
                        samples = data[:sample_size]
                        if samples and isinstance(samples[0], dict):
                            schema_keys.update(samples[0].keys())
                    elif isinstance(data, dict):
                        samples = [data]
                        schema_keys.update(data.keys())
        except Exception as ex:
            error = str(ex)

        return {
            "filename": filename,
            "category": category,
            "format": ext.lstrip("."),
            "size_bytes": stat.st_size,
            "size_formatted": self._format_size(stat.st_size),
            "line_count": self._count_lines(file_path),
            "schema_keys": sorted(list(schema_keys)),
            "sample_count": len(samples),
            "samples": samples,
            "error": error
        }

    def validate_dataset(self, category: str, filename: str) -> Dict[str, Any]:
        file_path = self.root_dir / category / filename
        if not file_path.exists():
            raise FileNotFoundError(f"Dataset '{filename}' not found in category '{category}'")

        ext = file_path.suffix.lower()
        total_lines = 0
        valid_records = 0
        invalid_records = 0
        errors = []
        keys_detected = set()

        try:
            if ext == ".jsonl":
                with open(file_path, "r", encoding="utf-8", errors="replace") as f:
                    for idx, line in enumerate(f, 1):
                        total_lines += 1
                        line_str = line.strip()
                        if not line_str:
                            continue
                        try:
                            record = json.loads(line_str)
                            if isinstance(record, dict):
                                valid_records += 1
                                keys_detected.update(record.keys())
                            else:
                                invalid_records += 1
                                if len(errors) < 20:
                                    errors.append(f"Line {idx}: JSON value is not an object")
                        except json.JSONDecodeError as jde:
                            invalid_records += 1
                            if len(errors) < 20:
                                errors.append(f"Line {idx}: JSONDecodeError: {str(jde)}")

            elif ext == ".csv":
                with open(file_path, "r", encoding="utf-8", errors="replace") as f:
                    reader = csv.reader(f)
                    header = next(reader, None)
                    if header:
                        total_lines = 1
                        keys_detected.update(header)
                        for idx, row in enumerate(reader, 2):
                            total_lines += 1
                            if len(row) == len(header):
                                valid_records += 1
                            else:
                                invalid_records += 1
                                if len(errors) < 20:
                                    errors.append(f"Line {idx}: Mismatched field count")

            elif ext == ".txt":
                with open(file_path, "r", encoding="utf-8", errors="replace") as f:
                    for line in f:
                        total_lines += 1
                        if line.strip():
                            valid_records += 1

            elif ext == ".json":
                with open(file_path, "r", encoding="utf-8", errors="replace") as f:
                    data = json.load(f)
                    valid_records = len(data) if isinstance(data, list) else 1
                    total_lines = valid_records

            is_valid = (invalid_records == 0) and (valid_records > 0)
            status_text = "VALID" if is_valid else ("EMPTY" if valid_records == 0 else "WARNINGS_FOUND")

            return {
                "filename": filename,
                "category": category,
                "status": status_text,
                "is_valid": is_valid,
                "valid": is_valid,
                "total_lines": total_lines,
                "valid_records": valid_records,
                "record_count": valid_records,
                "invalid_records": invalid_records,
                "detected_keys": sorted(list(keys_detected)),
                "errors": errors,
                "validation_timestamp": datetime.now().isoformat() + "Z"
            }

        except Exception as ex:
            return {
                "filename": filename,
                "category": category,
                "status": "VALIDATION_FAILED",
                "is_valid": False,
                "valid": False,
                "record_count": 0,
                "error": str(ex),
                "validation_timestamp": datetime.now().isoformat() + "Z"
            }

    def add_dataset_file(self, category: str, filename: str, content: str) -> Dict[str, Any]:
        if category not in CATEGORIES:
            raise ValueError(f"Invalid category '{category}'. Must be one of {CATEGORIES}")

        clean_name = os.path.basename(filename).strip()
        dst_path = self.root_dir / category / clean_name
        with open(dst_path, "w", encoding="utf-8") as f:
            f.write(content)

        stat = dst_path.stat()
        return {
            "success": True,
            "filename": clean_name,
            "category": category,
            "path": str(dst_path.resolve()),
            "size_bytes": stat.st_size,
            "size_formatted": self._format_size(stat.st_size),
            "line_count": self._count_lines(dst_path),
            "message": f"Successfully created dataset '{clean_name}' in '{category}'"
        }

    def delete_dataset_file(self, category: str, filename: str, confirm: bool = False) -> Dict[str, Any]:
        if not confirm:
            return {"success": False, "message": "Confirmation required to delete dataset file."}
        file_path = self.root_dir / category / filename
        if not file_path.exists():
            return {"success": False, "message": f"File '{filename}' does not exist in '{category}'."}
        try:
            file_path.unlink()
            return {"success": True, "message": f"Successfully deleted '{filename}' from '{category}'."}
        except Exception as e:
            return {"success": False, "error": str(e)}

    def _count_lines(self, path: Path) -> int:
        try:
            with open(path, "rb") as f:
                return sum(1 for _ in f)
        except Exception:
            return 0

    def _format_size(self, num_bytes: int) -> str:
        for unit in ["B", "KB", "MB", "GB", "TB"]:
            if num_bytes < 1024.0:
                return f"{num_bytes:.1f} {unit}"
            num_bytes /= 1024.0
        return f"{num_bytes:.1f} PB"

dataset_service = DatasetService()
