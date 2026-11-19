from fastapi import Request, status
from fastapi.responses import JSONResponse
from datetime import datetime
from backend.core.logger import logger

class JarvisBaseException(Exception):
    def __init__(self, message: str, code: str = "JARVIS_ERROR", details: dict = None):
        super().__init__(message)
        self.message = message
        self.code = code
        self.details = details or {}

class CommandExecutionError(JarvisBaseException):
    def __init__(self, message: str, details: dict = None):
        super().__init__(message, code="COMMAND_EXECUTION_ERROR", details=details)

class SecurityViolationError(JarvisBaseException):
    def __init__(self, message: str, details: dict = None):
        super().__init__(message, code="SECURITY_VIOLATION", details=details)

class AccessDeniedPathError(JarvisBaseException):
    def __init__(self, message: str, details: dict = None):
        super().__init__(message, code="ACCESS_DENIED_PATH", details=details)

class ConfirmationRequiredError(JarvisBaseException):
    def __init__(self, message: str, token: str, details: dict = None):
        details = details or {}
        details["confirmation_token"] = token
        super().__init__(message, code="CONFIRMATION_REQUIRED", details=details)

class StorageError(JarvisBaseException):
    def __init__(self, message: str, details: dict = None):
        super().__init__(message, code="STORAGE_ERROR", details=details)

class VoiceServiceError(JarvisBaseException):
    def __init__(self, message: str, details: dict = None):
        super().__init__(message, code="VOICE_SERVICE_ERROR", details=details)

class BrainNotImplementedError(JarvisBaseException):
    def __init__(self, message: str = "Brain integration boundary operational. No AI brain attached (integration boundary only).", details: dict = None):
        super().__init__(message, code="BRAIN_BOUNDARY_EMPTY", details=details)

def register_error_handlers(app):
    @app.exception_handler(JarvisBaseException)
    async def jarvis_exception_handler(request: Request, exc: JarvisBaseException):
        logger.warning(f"Handled application exception [{exc.code}]: {exc.message}")
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content={
                "success": False,
                "error": {
                    "code": exc.code,
                    "message": exc.message,
                    "details": exc.details,
                    "timestamp": datetime.utcnow().isoformat() + "Z",
                    "path": str(request.url.path)
                }
            }
        )

    @app.exception_handler(Exception)
    async def global_exception_handler(request: Request, exc: Exception):
        logger.error(f"Unhandled server exception on {request.url.path}: {str(exc)}", exc_info=True)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "success": False,
                "error": {
                    "code": "INTERNAL_SERVER_ERROR",
                    "message": str(exc),
                    "timestamp": datetime.utcnow().isoformat() + "Z",
                    "path": str(request.url.path)
                }
            }
        )
