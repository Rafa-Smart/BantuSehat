from abc import ABC, abstractmethod
from typing import List

from app.domain.entities.lab_record import LabReportedPercentage, LabTestItem


class BaseDocumentExtractor(ABC):
    """Port for extracting and parsing uploaded clinical documents."""

    @abstractmethod
    def convert_document_to_markdown(self, file_path: str) -> str: ...

    @abstractmethod
    def parse_lab_text(
        self, raw_text: str, gender: str, patient_age_years: int | None = None
    ) -> List[LabTestItem]: ...

    def parse_reported_percentages(self, raw_text: str) -> list[LabReportedPercentage]:
        return []
