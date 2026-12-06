import ast
from pathlib import Path
import unittest

from app.application.use_cases.get_loinc_dictionary import GetLoincDictionaryUseCase
from app.domain.entities.clinical_sources import (
    OFFICIAL_CLINICAL_SOURCES,
    is_allowed_citation_url,
)

APP_ROOT = Path(__file__).resolve().parents[1] / "app"
ROUTERS_DIR = APP_ROOT / "presentation" / "api" / "v1" / "routers"
APPLICATION_DIR = APP_ROOT / "application"
DOMAIN_DIR = APP_ROOT / "domain"


def _iter_python_files(root: Path) -> list[Path]:
    return sorted(p for p in root.rglob("*.py") if p.name != "__init__.py")


def _extract_imported_modules(tree: ast.AST) -> list[str]:
    modules: list[str] = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            modules.extend(alias.name for alias in node.names)
        elif isinstance(node, ast.ImportFrom) and node.module:
            modules.append(node.module)
    return modules


def _is_router_endpoint(fn: ast.FunctionDef | ast.AsyncFunctionDef) -> bool:
    for decorator in fn.decorator_list:
        if (
            isinstance(decorator, ast.Call)
            and isinstance(decorator.func, ast.Attribute)
            and isinstance(decorator.func.value, ast.Name)
            and decorator.func.value.id == "router"
        ):
            return True
    return False


class PonytailArchitectureTests(unittest.TestCase):
    def test_presentation_does_not_import_infrastructure(self):
        presentation_dir = APP_ROOT / "presentation"
        violations: list[str] = []
        for path in _iter_python_files(presentation_dir):
            tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
            for mod in _extract_imported_modules(tree):
                if mod.startswith("app.infrastructure"):
                    violations.append(f"{path.relative_to(APP_ROOT)}: {mod}")
        self.assertEqual(violations, [], f"Presentation layer must not import infrastructure: {violations}")

    def test_application_layer_has_no_infrastructure_or_presentation_imports(self):
        forbidden_prefixes = ("app.infrastructure", "app.presentation")
        violations: list[str] = []
        for path in _iter_python_files(APPLICATION_DIR):
            tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
            for mod in _extract_imported_modules(tree):
                if mod.startswith(forbidden_prefixes):
                    violations.append(f"{path.relative_to(APP_ROOT)}: {mod}")
        self.assertEqual(
            violations,
            [],
            f"Application layer must depend on ports/domain only, not infra/presentation: {violations}",
        )

    def test_all_router_handlers_stay_thin_under_40_lines(self):
        oversized: list[str] = []
        for path in _iter_python_files(ROUTERS_DIR):
            tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
            for node in tree.body:
                if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and _is_router_endpoint(node):
                    end_lineno = getattr(node, "end_lineno", node.lineno)
                    line_count = end_lineno - node.lineno + 1
                    if line_count > 40:
                        oversized.append(f"{path.name}:{node.name} ({line_count} lines)")
        self.assertEqual(oversized, [], f"Router handlers exceed 40 lines: {oversized}")

    def test_domain_layer_has_no_framework_or_infrastructure_imports(self):
        forbidden_prefixes = ("fastapi", "starlette", "httpx", "supabase", "app.infrastructure", "app.presentation")
        violations: list[str] = []
        for path in _iter_python_files(DOMAIN_DIR):
            tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
            for mod in _extract_imported_modules(tree):
                if mod.startswith(forbidden_prefixes):
                    violations.append(f"{path.relative_to(APP_ROOT)}: {mod}")
        self.assertEqual(violations, [], f"Domain layer must stay framework-free: {violations}")

    def test_get_loinc_dictionary_use_case_returns_immutable_entries(self):
        sample = [{"canonical_name": "Hemoglobin", "loinc_code": "718-7"}]
        use_case = GetLoincDictionaryUseCase(entries=sample)
        result = use_case.execute()
        self.assertEqual(result, (sample[0],))

    def test_official_clinical_sources_and_citation_allowlist(self):
        self.assertGreaterEqual(len(OFFICIAL_CLINICAL_SOURCES), 8)
        for src in OFFICIAL_CLINICAL_SOURCES:
            self.assertTrue(is_allowed_citation_url(src.url), f"Invalid official source URL: {src.url}")
        self.assertFalse(is_allowed_citation_url("http://kemkes.go.id/doc"))
        self.assertFalse(is_allowed_citation_url("https://evil-kemkes.go.id.attacker.com/x"))


if __name__ == "__main__":
    unittest.main()
