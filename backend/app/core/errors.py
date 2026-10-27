class DomainException(Exception):
    """Base exception for all domain logic violations."""
    pass

class EntityNotFoundException(DomainException):
    """Raised when a requested domain entity is not found."""
    pass

class EmergencyAlertException(DomainException):
    """Raised when a severe medical red flag is triggered."""
    pass

class ValidationException(DomainException):
    """Raised when input violates clinical constraints."""
    pass

class ThirdPartyServiceError(Exception):
    """Raised when external APIs (Gemini, Supabase REST) fail."""
    pass
