from abc import ABC, abstractmethod

from app.domain.entities.soap_record import SoapMedicalRecord


class BaseMedicalDocumentRenderer(ABC):
    """Port for rendering a patient-owned SOAP record for export."""

    @abstractmethod
    def render_html_document(self, record: SoapMedicalRecord) -> str: ...
