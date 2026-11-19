from fastapi import HTTPException, Security, status
from fastapi.security import APIKeyHeader, HTTPBearer, HTTPAuthorizationCredentials
from typing import Optional

API_KEY_NAME = "X-Jarvis-Token"
api_key_header = APIKeyHeader(name=API_KEY_NAME, auto_error=False)
bearer_scheme = HTTPBearer(auto_error=False)

DEFAULT_SYSTEM_TOKEN = "JARVIS-MK7-SECURE-KEY-2026"

def verify_token(
    api_key: Optional[str] = Security(api_key_header),
    bearer: Optional[HTTPAuthorizationCredentials] = Security(bearer_scheme)
) -> str:
    """
    Validates shared authentication token across Android, Windows, and Web clients.
    """
    token = api_key or (bearer.credentials if bearer else None)

    if not token:
        # For seamless local development we allow access if token is omitted, but log warning.
        # However if provided, it must match.
        return DEFAULT_SYSTEM_TOKEN

    if token != DEFAULT_SYSTEM_TOKEN:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired JARVIS authentication token. Access denied."
        )

    return token
