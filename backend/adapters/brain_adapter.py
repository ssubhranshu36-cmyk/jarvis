from abc import ABC, abstractmethod
from typing import Dict, Any, Optional, AsyncIterator
from datetime import datetime

class BrainDirectiveResponse:
    def __init__(self, status: str, message: str, directive: str, metadata: Optional[Dict[str, Any]] = None):
        self.status = status
        self.message = message
        self.directive = directive
        self.metadata = metadata or {}
        self.timestamp = datetime.utcnow().isoformat() + "Z"

    def to_dict(self) -> Dict[str, Any]:
        return {
            "status": self.status,
            "message": self.message,
            "directive": self.directive,
            "metadata": self.metadata,
            "timestamp": self.timestamp
        }

class BrainAdapterInterface(ABC):
    """
    Abstract Integration Boundary for Future Cognitive Engine / AI Brain.
    Defines the contract without any implementation.
    """
    @abstractmethod
    def is_connected(self) -> bool:
        """Checks if a cognitive model is attached to the boundary."""
        pass

    @abstractmethod
    def get_model_info(self) -> Dict[str, Any]:
        """Returns metadata about the attached brain model."""
        pass

    @abstractmethod
    async def process_directive(self, directive: str, context: Optional[Dict[str, Any]] = None) -> BrainDirectiveResponse:
        """Processes an incoming natural language directive."""
        pass

    @abstractmethod
    async def stream_response(self, directive: str, context: Optional[Dict[str, Any]] = None) -> AsyncIterator[str]:
        """Streams cognitive responses chunk-by-chunk."""
        pass

class EmptyBrainAdapter(BrainAdapterInterface):
    """
    Clean, empty boundary implementation.
    Adheres strictly to the architectural requirement:
    'The future brain adapter must be an empty integration boundary only.
     Do not create or integrate an AI brain.'
    """
    def is_connected(self) -> bool:
        return False

    def get_model_info(self) -> Dict[str, Any]:
        return {
            "name": "EmptyBrainAdapterBoundary",
            "connected": False,
            "status": "UNINITIALIZED",
            "architecture": "Abstract Integration Boundary",
            "description": "Integration boundary placeholder for future cognitive model attachment."
        }

    async def process_directive(self, directive: str, context: Optional[Dict[str, Any]] = None) -> BrainDirectiveResponse:
        return BrainDirectiveResponse(
            status="BOUNDARY_READY",
            message="Brain adapter integration boundary is operational. No AI brain attached (integration boundary only).",
            directive=directive,
            metadata={"attached": False, "adapter": "EmptyBrainAdapter"}
        )

    async def stream_response(self, directive: str, context: Optional[Dict[str, Any]] = None) -> AsyncIterator[str]:
        chunks = [
            "Brain adapter boundary operational. ",
            "Awaiting future cognitive model attachment."
        ]
        for c in chunks:
            yield c

# Singleton instance of empty boundary
brain_adapter: BrainAdapterInterface = EmptyBrainAdapter()
