import os
import re
import sys
import time
import uuid
import shutil
import subprocess
import urllib.parse
from datetime import datetime
from pathlib import Path
from typing import Dict, Any, List, Optional, Tuple

from backend.core.config import settings
from backend.core.logger import logger
from backend.core.errors import (
    CommandExecutionError,
    SecurityViolationError,
    AccessDeniedPathError,
    ConfirmationRequiredError
)
from backend.modules.local_storage import local_storage

class ExecutionEngine:
    """
    Independent Local Command Execution Framework for JARVIS MK-VII.
    Enforces a zero-trust action allowlist, strict input validation,
    directory confinement, two-man confirmation for destructive actions,
    and persistent audit logging.
    Strictly isolated from the AI brain boundary.
    """

    # 1. Approved Local Applications Registry
    APPROVED_APPLICATIONS: Dict[str, Dict[str, Any]] = {
        "terminal": {
            "name": "Windows Command Terminal",
            "cmd": ["cmd.exe", "/c", "start", "cmd.exe"],
            "description": "Windows Command Prompt console"
        },
        "cmd": {
            "name": "Windows Command Terminal",
            "cmd": ["cmd.exe", "/c", "start", "cmd.exe"],
            "description": "Windows Command Prompt console"
        },
        "powershell": {
            "name": "PowerShell Terminal",
            "cmd": ["powershell.exe"],
            "description": "Windows PowerShell environment"
        },
        "notepad": {
            "name": "Notepad Editor",
            "cmd": ["notepad.exe"],
            "description": "Lightweight text editor"
        },
        "calculator": {
            "name": "Windows Calculator",
            "cmd": ["calc.exe"],
            "description": "Standard arithmetic calculator"
        },
        "calc": {
            "name": "Windows Calculator",
            "cmd": ["calc.exe"],
            "description": "Standard arithmetic calculator"
        },
        "taskmgr": {
            "name": "Task Manager",
            "cmd": ["taskmgr.exe"],
            "description": "Windows system task and process manager"
        },
        "explorer": {
            "name": "File Explorer",
            "cmd": ["explorer.exe"],
            "description": "Windows filesystem explorer"
        },
        "camera": {
            "name": "Windows Camera",
            "cmd": ["cmd.exe", "/c", "start", "microsoft.windows.camera:"],
            "description": "System video capture interface"
        },
        "settings": {
            "name": "Windows Settings",
            "cmd": ["cmd.exe", "/c", "start", "ms-settings:"],
            "description": "Windows host configuration"
        },
        "code": {
            "name": "Visual Studio Code",
            "cmd": ["code.cmd"],
            "description": "Development environment"
        },
        "browser": {
            "name": "Web Browser",
            "cmd": ["cmd.exe", "/c", "start", "https://www.google.com"],
            "description": "Default web browsing application"
        }
    }

    # 2. Explicitly Allowlisted System Diagnostic Commands
    ALLOWED_SYSTEM_COMMANDS: Dict[str, Dict[str, Any]] = {
        "ipconfig": {
            "bin": "ipconfig",
            "args_allowed": False,
            "description": "Displays Windows TCP/IP network configuration"
        },
        "hostname": {
            "bin": "hostname",
            "args_allowed": False,
            "description": "Returns current machine host name"
        },
        "whoami": {
            "bin": "whoami",
            "args_allowed": False,
            "description": "Returns current Windows logged-in user identity"
        },
        "systeminfo": {
            "bin": "systeminfo",
            "args_allowed": False,
            "description": "Returns detailed Windows operating system configuration"
        },
        "ping": {
            "bin": "ping",
            "args_allowed": True,
            "max_args": 4,
            "default_flags": ["-n", "4"],
            "description": "Sends bounded ICMP echo packets to verify connectivity"
        },
        "git status": {
            "bin": "git",
            "default_flags": ["status", "--short"],
            "args_allowed": False,
            "description": "Inspects git repository working tree status"
        },
        "git branch": {
            "bin": "git",
            "default_flags": ["branch", "-a"],
            "args_allowed": False,
            "description": "Lists local and remote repository branches"
        },
        "git log": {
            "bin": "git",
            "default_flags": ["log", "-n", "5", "--oneline"],
            "args_allowed": False,
            "description": "Returns last 5 repository commits"
        },
        "echo": {
            "bin": "cmd.exe",
            "default_flags": ["/c", "echo"],
            "args_allowed": True,
            "max_args": 15,
            "description": "Echoes verified text string back to output"
        }
    }

    # 3. Permitted Directory Roots (Confinement Boundaries)
    WORKSPACE_ROOT = os.path.realpath(os.path.join(os.path.dirname(__file__), "..", ".."))
    USER_HOME = os.path.realpath(os.path.expanduser("~"))

    PERMITTED_DIRECTORY_ROOTS: List[str] = [
        WORKSPACE_ROOT,
        os.path.realpath(os.path.join(USER_HOME, "Documents")),
        os.path.realpath(os.path.join(USER_HOME, "Downloads")),
        os.path.realpath(os.path.join(USER_HOME, "Desktop")),
    ]

    # Sensitive Path Blacklist (Never accessible even inside permitted roots)
    SENSITIVE_FILENAME_PATTERNS = [
        r"^\.env.*",
        r".*id_rsa.*",
        r".*\.pem$",
        r".*\.key$",
        r".*\.pfx$",
        r".*\.p12$",
        r"^credentials.*",
        r"^secrets?.*",
        r".*password.*"
    ]

    # 4. Permitted File Extensions for Reading
    PERMITTED_FILE_EXTENSIONS = {
        ".txt", ".md", ".json", ".js", ".jsx", ".ts", ".tsx",
        ".py", ".html", ".css", ".yml", ".yaml", ".xml",
        ".log", ".csv", ".ini", ".properties", ".gradle", ".bat", ".ps1", ".sql"
    }

    MAX_FILE_READ_BYTES = 2 * 1024 * 1024 # 2 Megabytes

    # Shell Metacharacter Blacklist (Blocks code injection)
    DANGEROUS_CHARACTERS = re.compile(r"[;&|`$<>()\r\n\x00]")

    def __init__(self):
        self._pending_confirmations: Dict[str, Dict[str, Any]] = {}

    # =========================================================================
    # CORE DISPATCHER & DIRECTIVE PARSER
    # =========================================================================

    def execute_action(
        self,
        action: str,
        params: Dict[str, Any],
        confirmed: bool = False,
        client: str = "local"
    ) -> Dict[str, Any]:
        """
        Validates, audits, and executes an allowlisted action.
        """
        t0 = time.time()
        action_upper = action.strip().upper()
        target_repr = str(params.get("target") or params.get("app") or params.get("url") or params.get("path") or params.get("command") or "")

        try:
            if action_upper == "OPEN_APP":
                res = self.open_application(params.get("app", ""))
            elif action_upper == "OPEN_URL":
                res = self.open_website(params.get("url", ""))
            elif action_upper == "LIST_DIR":
                res = self.list_directory(params.get("path", "."))
            elif action_upper == "READ_FILE":
                res = self.read_file(params.get("path", ""))
            elif action_upper == "FILE_OP":
                res = self.perform_file_operation(params, confirmed=confirmed)
            elif action_upper == "SYSTEM_CMD":
                res = self.run_system_command(params.get("command", ""), params.get("args"))
            else:
                raise SecurityViolationError(
                    f"Action '{action}' is not in the approved action allowlist.",
                    details={"permitted_actions": ["OPEN_APP", "OPEN_URL", "LIST_DIR", "READ_FILE", "FILE_OP", "SYSTEM_CMD"]}
                )

            execution_time = round((time.time() - t0) * 1000, 2)
            req_conf = res.get("requires_confirmation", False)

            # Log audit trail
            local_storage.log_execution(
                action=action_upper,
                target=target_repr,
                success=True,
                requires_confirmation=req_conf,
                confirmed=confirmed,
                execution_time_ms=execution_time,
                details=res.get("message", "Success"),
                client=client
            )

            res["execution_time_ms"] = execution_time
            res["action"] = action_upper
            res["success"] = True
            return res

        except ConfirmationRequiredError as cre:
            execution_time = round((time.time() - t0) * 1000, 2)
            local_storage.log_execution(
                action=action_upper,
                target=target_repr,
                success=False,
                requires_confirmation=True,
                confirmed=False,
                execution_time_ms=execution_time,
                details=f"Confirmation required: {cre.message}",
                client=client
            )
            return {
                "success": False,
                "status": "CONFIRMATION_REQUIRED",
                "requires_confirmation": True,
                "confirmation_token": cre.details.get("confirmation_token"),
                "message": cre.message,
                "action": action_upper,
                "target": target_repr,
                "details": cre.details,
                "execution_time_ms": execution_time
            }

        except Exception as ex:
            execution_time = round((time.time() - t0) * 1000, 2)
            local_storage.log_execution(
                action=action_upper,
                target=target_repr,
                success=False,
                requires_confirmation=False,
                confirmed=confirmed,
                execution_time_ms=execution_time,
                details=str(ex),
                client=client
            )
            logger.warning(f"Execution rejected [{action_upper}]: {ex}")
            raise

    # =========================================================================
    # 1. OPEN APPROVED APPLICATIONS
    # =========================================================================

    def open_application(self, app_key: str) -> Dict[str, Any]:
        """
        Safely launches an allowlisted Windows application.
        Never executes arbitrary binaries.
        """
        if not app_key or not app_key.strip():
            raise SecurityViolationError("Application key cannot be empty.")

        key = app_key.strip().lower()
        if key not in self.APPROVED_APPLICATIONS:
            allowed = list(self.APPROVED_APPLICATIONS.keys())
            raise SecurityViolationError(
                f"Application '{app_key}' is not approved for execution.",
                details={"approved_applications": allowed}
            )

        spec = self.APPROVED_APPLICATIONS[key]
        cmd_args = spec["cmd"]

        try:
            logger.info(f"Opening approved application '{spec['name']}': {cmd_args}")
            creation_flags = 0
            if os.name == "nt":
                creation_flags = subprocess.CREATE_NO_WINDOW

            proc = subprocess.Popen(
                cmd_args,
                stdin=subprocess.DEVNULL,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                creationflags=creation_flags
            )

            return {
                "app": key,
                "name": spec["name"],
                "pid": proc.pid,
                "message": f"Successfully launched {spec['name']} (PID: {proc.pid})",
                "timestamp": datetime.utcnow().isoformat() + "Z"
            }
        except Exception as e:
            raise CommandExecutionError(f"Failed to launch application '{spec['name']}': {str(e)}")

    # =========================================================================
    # 2. OPEN WEBSITES
    # =========================================================================

    def open_website(self, url: str) -> Dict[str, Any]:
        """
        Opens a validated HTTP/HTTPS URL in the default browser.
        Rejects non-web schemes, file paths, or shell injection characters.
        """
        if not url or not url.strip():
            raise SecurityViolationError("Website URL cannot be empty.")

        clean_url = url.strip()

        # Reject dangerous shell characters
        if self.DANGEROUS_CHARACTERS.search(clean_url):
            raise SecurityViolationError(f"URL contains illegal or dangerous characters.")

        parsed = urllib.parse.urlparse(clean_url)
        if parsed.scheme.lower() not in ("http", "https"):
            raise SecurityViolationError(
                f"Invalid URL protocol '{parsed.scheme}'. Only 'http' and 'https' are permitted."
            )

        if not parsed.netloc:
            raise SecurityViolationError(f"URL lacks a valid network host: '{clean_url}'")

        try:
            import webbrowser
            logger.info(f"Navigating to approved website: {clean_url}")
            webbrowser.open(clean_url)
            return {
                "url": clean_url,
                "domain": parsed.netloc,
                "message": f"Successfully opened {clean_url} in default browser",
                "timestamp": datetime.utcnow().isoformat() + "Z"
            }
        except Exception as e:
            raise CommandExecutionError(f"Failed to open URL '{clean_url}': {str(e)}")

    # =========================================================================
    # 3. DIRECTORY CONFINEMENT & NAVIGATION
    # =========================================================================

    def _resolve_and_validate_path(self, target_path: str, must_exist: bool = True) -> str:
        """
        Enforces strict directory boundary confinement.
        Prevents directory traversal attacks (e.g. ../../) and blocks access to sensitive files.
        """
        if not target_path or not str(target_path).strip():
            target_path = self.WORKSPACE_ROOT

        # Expand user and resolve absolute canonical path
        expanded = os.path.expanduser(str(target_path).strip())
        if not os.path.isabs(expanded):
            expanded = os.path.join(self.WORKSPACE_ROOT, expanded)

        canonical = os.path.realpath(expanded)

        # Boundary check: Canonical path must reside within at least one permitted root
        is_confined = any(
            canonical == root or canonical.startswith(root + os.sep)
            for root in self.PERMITTED_DIRECTORY_ROOTS
        )

        if not is_confined:
            raise AccessDeniedPathError(
                f"Access denied: Path '{target_path}' is outside permitted directory boundaries.",
                details={"path": canonical, "permitted_roots": self.PERMITTED_DIRECTORY_ROOTS}
            )

        # Sensitive file blacklist check
        base_name = os.path.basename(canonical).lower()
        for pattern in self.SENSITIVE_FILENAME_PATTERNS:
            if re.match(pattern, base_name):
                raise SecurityViolationError(
                    f"Access denied: '{base_name}' is classified as a sensitive credential file."
                )

        if must_exist and not os.path.exists(canonical):
            raise CommandExecutionError(f"Target path does not exist: {canonical}")

        return canonical

    def list_directory(self, path: str = ".") -> Dict[str, Any]:
        """
        Safely inspects a permitted directory and returns child files and subdirectories.
        """
        canonical = self._resolve_and_validate_path(path, must_exist=True)

        if not os.path.isdir(canonical):
            raise CommandExecutionError(f"Specified path is a file, not a directory: {canonical}")

        items = []
        try:
            with os.scandir(canonical) as scanner:
                for entry in scanner:
                    try:
                        stat = entry.stat()
                        is_dir = entry.is_dir()
                        ext = os.path.splitext(entry.name)[1].lower() if not is_dir else ""
                        is_readable = ext in self.PERMITTED_FILE_EXTENSIONS if not is_dir else True

                        items.append({
                            "name": entry.name,
                            "path": os.path.realpath(entry.path),
                            "is_directory": is_dir,
                            "size_bytes": stat.st_size if not is_dir else 0,
                            "modified": datetime.fromtimestamp(stat.st_mtime).isoformat() + "Z",
                            "readable": is_readable
                        })
                    except (PermissionError, OSError):
                        continue

            items.sort(key=lambda x: (not x["is_directory"], x["name"].lower()))
            return {
                "path": canonical,
                "count": len(items),
                "items": items,
                "message": f"Listed {len(items)} items in {canonical}",
                "timestamp": datetime.utcnow().isoformat() + "Z"
            }
        except Exception as e:
            raise CommandExecutionError(f"Failed to list directory '{canonical}': {str(e)}")

    # =========================================================================
    # 4. READ PERMITTED LOCAL FILES
    # =========================================================================

    def read_file(self, path: str) -> Dict[str, Any]:
        """
        Reads contents of a permitted file with strict extension, size, and boundary checks.
        """
        canonical = self._resolve_and_validate_path(path, must_exist=True)

        if os.path.isdir(canonical):
            raise CommandExecutionError(f"Cannot read directory as a file: {canonical}")

        # Extension check
        ext = os.path.splitext(canonical)[1].lower()
        if ext not in self.PERMITTED_FILE_EXTENSIONS:
            raise SecurityViolationError(
                f"File type '{ext}' is not permitted for reading.",
                details={"permitted_extensions": sorted(list(self.PERMITTED_FILE_EXTENSIONS))}
            )

        # File size check
        size = os.path.getsize(canonical)
        if size > self.MAX_FILE_READ_BYTES:
            raise SecurityViolationError(
                f"File size ({round(size / (1024*1024), 2)} MB) exceeds permitted threshold (2 MB)."
            )

        try:
            with open(canonical, "r", encoding="utf-8", errors="replace") as f:
                content = f.read()

            lines = content.splitlines()
            return {
                "path": canonical,
                "name": os.path.basename(canonical),
                "size_bytes": size,
                "line_count": len(lines),
                "content": content,
                "extension": ext,
                "message": f"Successfully read {len(lines)} lines from {os.path.basename(canonical)}",
                "timestamp": datetime.utcnow().isoformat() + "Z"
            }
        except Exception as e:
            raise CommandExecutionError(f"Failed to read file '{canonical}': {str(e)}")

    # =========================================================================
    # 5. PERFORM APPROVED FILE OPERATIONS (WITH CONFIRMATION GUARD)
    # =========================================================================

    def perform_file_operation(self, params: Dict[str, Any], confirmed: bool = False) -> Dict[str, Any]:
        """
        Performs approved file mutations.
        Destructive operations (DELETE, OVERWRITE, MOVE) strictly require explicit user confirmation.
        """
        op = params.get("operation", "").strip().upper()
        target = params.get("target", "").strip()

        if not op:
            raise SecurityViolationError("File operation type must be specified.")
        if not target:
            raise SecurityViolationError("File operation target path must be specified.")

        # Classify operation destructiveness
        is_destructive = op in ("DELETE", "OVERWRITE", "MOVE")

        if is_destructive and not confirmed:
            token = f"CONFIRM_{op}_{uuid.uuid4().hex[:8]}"
            self._pending_confirmations[token] = {
                "token": token,
                "action": "FILE_OP",
                "params": params,
                "created_at": time.time(),
                "expires_at": time.time() + 60.0 # 60s TTL
            }
            raise ConfirmationRequiredError(
                message=f"DESTRUCTIVE OPERATION: '{op}' on target '{target}'. Explicit user confirmation required.",
                token=token,
                details={"operation": op, "target": target, "ttl_seconds": 60}
            )

        # Execute confirmed or non-destructive operation
        if op == "CREATE":
            canonical = self._resolve_and_validate_path(target, must_exist=False)
            if os.path.exists(canonical) and not confirmed:
                token = f"CONFIRM_OVERWRITE_{uuid.uuid4().hex[:8]}"
                self._pending_confirmations[token] = {
                    "token": token,
                    "action": "FILE_OP",
                    "params": {**params, "operation": "OVERWRITE"},
                    "created_at": time.time(),
                    "expires_at": time.time() + 60.0
                }
                raise ConfirmationRequiredError(
                    message=f"File '{target}' already exists. Overwrite requires confirmation.",
                    token=token,
                    details={"operation": "OVERWRITE", "target": target}
                )

            content = params.get("content", "")
            os.makedirs(os.path.dirname(canonical), exist_ok=True)
            with open(canonical, "w", encoding="utf-8") as f:
                f.write(content)

            return {
                "operation": op,
                "target": canonical,
                "bytes_written": len(content.encode("utf-8")),
                "message": f"Successfully created file {canonical}",
                "timestamp": datetime.utcnow().isoformat() + "Z"
            }

        elif op == "APPEND":
            canonical = self._resolve_and_validate_path(target, must_exist=True)
            content = params.get("content", "")
            with open(canonical, "a", encoding="utf-8") as f:
                f.write(content)

            return {
                "operation": op,
                "target": canonical,
                "bytes_appended": len(content.encode("utf-8")),
                "message": f"Successfully appended to file {canonical}",
                "timestamp": datetime.utcnow().isoformat() + "Z"
            }

        elif op == "MKDIR":
            canonical = self._resolve_and_validate_path(target, must_exist=False)
            os.makedirs(canonical, exist_ok=True)
            return {
                "operation": op,
                "target": canonical,
                "message": f"Successfully created directory {canonical}",
                "timestamp": datetime.utcnow().isoformat() + "Z"
            }

        elif op == "DELETE":
            canonical = self._resolve_and_validate_path(target, must_exist=True)
            # Extra safety check: Cannot delete root directories
            if canonical in self.PERMITTED_DIRECTORY_ROOTS or canonical == self.WORKSPACE_ROOT:
                raise SecurityViolationError("Cannot delete root workspace directory.")

            if os.path.isdir(canonical):
                shutil.rmtree(canonical)
            else:
                os.remove(canonical)

            return {
                "operation": op,
                "target": canonical,
                "message": f"Successfully deleted {canonical}",
                "confirmed": True,
                "timestamp": datetime.utcnow().isoformat() + "Z"
            }

        elif op == "MOVE":
            source_canonical = self._resolve_and_validate_path(target, must_exist=True)
            dest = params.get("destination", "")
            if not dest:
                raise SecurityViolationError("Destination path must be provided for MOVE operation.")
            dest_canonical = self._resolve_and_validate_path(dest, must_exist=False)

            shutil.move(source_canonical, dest_canonical)
            return {
                "operation": op,
                "source": source_canonical,
                "destination": dest_canonical,
                "message": f"Successfully moved {source_canonical} to {dest_canonical}",
                "confirmed": True,
                "timestamp": datetime.utcnow().isoformat() + "Z"
            }

        else:
            raise SecurityViolationError(
                f"Unsupported file operation '{op}'. Supported: CREATE, APPEND, MKDIR, DELETE, MOVE."
            )

    def confirm_action(self, token: str, approved: bool) -> Dict[str, Any]:
        """
        Validates a pending confirmation token and either executes or rejects the operation.
        """
        if not token or token not in self._pending_confirmations:
            raise SecurityViolationError(f"Confirmation token '{token}' is invalid or expired.")

        pending = self._pending_confirmations.pop(token)
        now = time.time()
        if now > pending["expires_at"]:
            raise SecurityViolationError(f"Confirmation token '{token}' has expired.")

        if not approved:
            local_storage.log_execution(
                action=pending["action"],
                target=str(pending["params"].get("target", "")),
                success=False,
                requires_confirmation=True,
                confirmed=False,
                details="Action explicitly rejected by user."
            )
            return {
                "approved": False,
                "token": token,
                "message": "Operation canceled by user.",
                "timestamp": datetime.utcnow().isoformat() + "Z"
            }

        # Execute confirmed operation with confirmed=True
        return self.execute_action(
            action=pending["action"],
            params=pending["params"],
            confirmed=True
        )

    # =========================================================================
    # 6. RUN ALLOWLISTED SYSTEM COMMANDS
    # =========================================================================

    def run_system_command(self, command: str, args: Optional[List[str]] = None) -> Dict[str, Any]:
        """
        Runs an explicitly allowlisted command safely without shell interpretation.
        Rejects arbitrary strings, pipes, semicolons, and unrecognized binaries.
        """
        if not command or not command.strip():
            raise SecurityViolationError("Command name cannot be empty.")

        cmd_clean = command.strip().lower()

        # Reject dangerous shell injection characters
        if self.DANGEROUS_CHARACTERS.search(cmd_clean):
            raise SecurityViolationError(f"Command string contains illegal shell metacharacters.")

        if cmd_clean not in self.ALLOWED_SYSTEM_COMMANDS:
            allowed = list(self.ALLOWED_SYSTEM_COMMANDS.keys())
            raise SecurityViolationError(
                f"System command '{command}' is not in the approved command allowlist.",
                details={"allowed_commands": allowed}
            )

        spec = self.ALLOWED_SYSTEM_COMMANDS[cmd_clean]
        binary = spec["bin"]
        exec_args = [binary]

        # Append default flags if defined
        if "default_flags" in spec:
            exec_args.extend(spec["default_flags"])

        # Validate additional arguments if permitted
        if args and spec.get("args_allowed", False):
            max_args = spec.get("max_args", 4)
            if len(args) > max_args:
                raise SecurityViolationError(f"Too many arguments provided for '{cmd_clean}' (max: {max_args}).")

            for arg in args:
                str_arg = str(arg).strip()
                if self.DANGEROUS_CHARACTERS.search(str_arg):
                    raise SecurityViolationError(f"Argument '{str_arg}' contains dangerous shell metacharacters.")
                exec_args.append(str_arg)

        logger.info(f"Executing allowlisted system command: {exec_args}")

        try:
            # Execute with argument list (shell=False) to prevent shell injection
            proc = subprocess.run(
                exec_args,
                shell=False,
                capture_output=True,
                text=True,
                timeout=10,
                cwd=self.WORKSPACE_ROOT
            )

            return {
                "command": cmd_clean,
                "args": exec_args,
                "exit_code": proc.returncode,
                "stdout": proc.stdout.strip(),
                "stderr": proc.stderr.strip(),
                "message": f"Command '{cmd_clean}' finished with exit code {proc.returncode}",
                "timestamp": datetime.utcnow().isoformat() + "Z"
            }
        except subprocess.TimeoutExpired:
            raise CommandExecutionError(f"Command '{cmd_clean}' timed out after 10 seconds.")
        except Exception as e:
            raise CommandExecutionError(f"Failed to execute system command '{cmd_clean}': {str(e)}")

    # =========================================================================
    # 7. NATURAL LANGUAGE DIRECTIVE RESOLVER (DETERMINISTIC RULE ENGINE ONLY)
    # =========================================================================

    def parse_natural_directive(self, text: str) -> Dict[str, Any]:
        """
        Parses user text into an allowlisted action structure using deterministic rules.
        NEVER executes arbitrary commands or invokes AI model generation.
        """
        if not text or not text.strip():
            raise SecurityViolationError("Directive text cannot be empty.")

        t = text.strip()

        # Reject dangerous shell injection characters immediately
        if self.DANGEROUS_CHARACTERS.search(t):
            raise SecurityViolationError("Directive contains prohibited characters (; & | ` $ < >).")

        lower = t.lower()

        # 1. Web URL directive
        if lower.startswith("http://") or lower.startswith("https://"):
            return {"action": "OPEN_URL", "params": {"url": t}}
        if lower.startswith("open http://") or lower.startswith("open https://"):
            url = t.split(" ", 1)[1].strip()
            return {"action": "OPEN_URL", "params": {"url": url}}

        # 2. Application Launching directive
        for app_key in self.APPROVED_APPLICATIONS:
            if lower == f"open {app_key}" or lower == f"launch {app_key}" or lower == f"start {app_key}" or lower == app_key:
                return {"action": "OPEN_APP", "params": {"app": app_key}}

        # 3. System Diagnostic directive
        for cmd_key in self.ALLOWED_SYSTEM_COMMANDS:
            if lower == f"run {cmd_key}" or lower == cmd_key:
                return {"action": "SYSTEM_CMD", "params": {"command": cmd_key}}

        # 4. Directory Listing directive
        if lower.startswith("list dir") or lower.startswith("list files in") or lower.startswith("ls "):
            parts = t.split(maxsplit=2)
            path = parts[-1].strip() if len(parts) > 1 else "."
            return {"action": "LIST_DIR", "params": {"path": path}}

        # 5. File Reading directive
        if lower.startswith("read file") or lower.startswith("view file") or lower.startswith("cat "):
            parts = t.split(maxsplit=2)
            path = parts[-1].strip() if len(parts) > 1 else ""
            return {"action": "READ_FILE", "params": {"path": path}}

        raise SecurityViolationError(
            f"Directive '{text}' does not match any approved action in the allowlist.",
            details={"approved_patterns": ["open <app>", "open <url>", "run <system_cmd>", "list dir <path>", "read file <path>"]}
        )

    # =========================================================================
    # 8. CAPABILITY MANIFEST
    # =========================================================================

    def get_capabilities_manifest(self) -> Dict[str, Any]:
        """
        Returns full inspection manifest of the execution framework allowlist.
        """
        return {
            "engine": "JARVIS Local Execution Engine MK-VII",
            "version": "1.0.0",
            "security_mode": "STRICT_ALLOWLIST",
            "approved_applications": [
                {"key": k, "name": v["name"], "description": v["description"]}
                for k, v in self.APPROVED_APPLICATIONS.items()
            ],
            "approved_system_commands": [
                {"command": k, "description": v["description"], "args_allowed": v.get("args_allowed", False)}
                for k, v in self.ALLOWED_SYSTEM_COMMANDS.items()
            ],
            "permitted_directory_roots": self.PERMITTED_DIRECTORY_ROOTS,
            "permitted_file_extensions": sorted(list(self.PERMITTED_FILE_EXTENSIONS)),
            "destructive_operations_requiring_confirmation": ["DELETE", "OVERWRITE", "MOVE"],
            "max_file_read_mb": self.MAX_FILE_READ_BYTES / (1024 * 1024),
            "ai_brain_isolated": True
        }

execution_engine = ExecutionEngine()
