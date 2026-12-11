import ast
from pathlib import Path
import unittest

from backend.tests.architecture_allowlist import (
    FILE_LENGTH_ALLOWLIST,
    FUNCTION_LENGTH_ALLOWLIST,
    IMPORT_ALLOWLIST,
)
from app.application.use_cases.get_loinc_dictionary import GetLoincDictionaryUseCase
from app.domain.entities.clinical_sources import (
    OFFICIAL_CLINICAL_SOURCES,
    is_allowed_citation_url,
)

APP_ROOT = Path(__file__).resolve().parents[1] / "app"
ROUTERS_DIR = APP_ROOT / "presentation" / "api" / "v1" / "routers"
APPLICATION_DIR = APP_ROOT / "application"
DOMAIN_DIR = APP_ROOT / "domain"

MAX_FUNCTION_LINES = 60
MAX_FILE_LINES = 400
APP_LAYER_FORBIDDEN_IMPORTS = (
    "httpx",
    "requests",
    "PIL",
    "supabase",
    "subprocess",
    "shutil",
    "pydantic_settings",
    "app.core.config",
    "app.core.encryption",
    "app.infrastructure",
    "app.presentation",
)
PRESENTATION_FORBIDDEN_IMPORTS = ("httpx", "PIL", "supabase", "app.infrastructure")
MAIN_FORBIDDEN_IMPORTS = ("app.infrastructure",)


def _iter_python_files(root: Path) -> list[Path]:
    return sorted(p for p in root.rglob("*.py") if p.name != "__init__.py")


def _package_of(path: Path) -> str:
    """Dotted package of a file under APP_ROOT, e.g. app.application.services."""
    return ".".join(("app", *path.relative_to(APP_ROOT).parent.parts))


def _extract_imported_modules(tree: ast.AST, package: str = "") -> list[str]:
    modules: list[str] = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            modules.extend(alias.name for alias in node.names)
        elif isinstance(node, ast.ImportFrom):
            base = node.module or ""
            if node.level:
                parts = package.split(".") if package else []
                parts = parts[: max(len(parts) - (node.level - 1), 0)]
                base = ".".join(parts + ([node.module] if node.module else []))
            if not base:
                continue
            modules.append(base)
            modules.extend(f"{base}.{alias.name}" for alias in node.names if alias.name != "*")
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


def _app_key(path: Path) -> str:
    return "app/" + path.relative_to(APP_ROOT).as_posix()


def _matches_prefix(module: str, prefix: str) -> bool:
    return module == prefix or module.startswith(prefix + ".")


def _forbidden_import_hits(paths: list[Path], forbidden: tuple[str, ...]) -> dict[str, set[str]]:
    """Map "app/<path>" -> set of forbidden rule prefixes the file still imports."""
    hits: dict[str, set[str]] = {}
    for path in paths:
        tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
        for mod in _extract_imported_modules(tree, _package_of(path)):
            for rule in forbidden:
                if _matches_prefix(mod, rule):
                    hits.setdefault(_app_key(path), set()).add(rule)
    return hits


def _collect_function_lengths() -> dict[str, int]:
    """Map "app/<path>::<qualname>" -> line count; duplicate keys get "#<lineno>"."""
    lengths: dict[str, int] = {}

    def visit(node: ast.AST, prefix: str, file_key: str) -> None:
        for child in ast.iter_child_nodes(node):
            if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef)):
                qualname = prefix + child.name
                key = f"{file_key}::{qualname}"
                if key in lengths:
                    key = f"{key}#{child.lineno}"
                lengths[key] = child.end_lineno - child.lineno + 1
                visit(child, qualname + ".", file_key)
            elif isinstance(child, ast.ClassDef):
                visit(child, prefix + child.name + ".", file_key)
            else:
                visit(child, prefix, file_key)

    for path in sorted(APP_ROOT.rglob("*.py")):
        tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
        visit(tree, "", _app_key(path))
    return lengths


def _collect_file_lengths() -> dict[str, int]:
    return {
        _app_key(path): len(path.read_text(encoding="utf-8").splitlines())
        for path in sorted(APP_ROOT.rglob("*.py"))
    }


def _ratchet_size_problems(
    current: dict[str, int], allowlist: dict[str, int], limit: int
) -> list[str]:
    problems: list[str] = []
    for key, size in sorted(current.items()):
        if size <= limit:
            continue
        if key not in allowlist:
            problems.append(f"{key}: {size} baris melebihi batas {limit} dan tidak ada di allowlist")
        elif size > allowlist[key]:
            problems.append(f"{key}: tumbuh dari {allowlist[key]} menjadi {size} baris")
    for key in sorted(allowlist):
        if current.get(key, 0) <= limit:
            problems.append(f"hapus entri {key} dari architecture_allowlist.py")
    return problems


def _ratchet_import_problems(
    current: dict[str, set[str]],
    allowlist: dict[str, set[str]],
    scanned_keys: set[str],
    app_root: Path = APP_ROOT,
) -> list[str]:
    problems: list[str] = []
    for key, rules in sorted(current.items()):
        for rule in sorted(rules - allowlist.get(key, set())):
            problems.append(f"{key}: mengimpor {rule} (terlarang) dan tidak ada di allowlist")
    for key in sorted(allowlist):
        if not (app_root / key.removeprefix("app/")).is_file():
            problems.append(f"hapus entri {key} dari architecture_allowlist.py (file tidak ada)")
            continue
        if key not in scanned_keys:
            continue
        for rule in sorted(allowlist[key] - current.get(key, set())):
            problems.append(f"hapus entri {key} ({rule}) dari architecture_allowlist.py")
    return problems


def _import_problems(paths: list[Path], forbidden: tuple[str, ...]) -> list[str]:
    return _ratchet_import_problems(
        _forbidden_import_hits(paths, forbidden),
        IMPORT_ALLOWLIST,
        {_app_key(p) for p in paths},
    )


class RatchetHelperTests(unittest.TestCase):
    def test_size_ratchet_new_grown_and_stale(self):
        current = {"app/a.py": 90, "app/b.py": 70, "app/c.py": 50, "app/d.py": 61}
        allowlist = {"app/b.py": 70, "app/c.py": 80, "app/d.py": 60, "app/gone.py": 99}
        problems = _ratchet_size_problems(current, allowlist, 60)
        self.assertEqual(
            problems,
            [
                "app/a.py: 90 baris melebihi batas 60 dan tidak ada di allowlist",
                "app/d.py: tumbuh dari 60 menjadi 61 baris",
                "hapus entri app/c.py dari architecture_allowlist.py",
                "hapus entri app/gone.py dari architecture_allowlist.py",
            ],
        )

    def test_import_ratchet_new_and_stale(self):
        import tempfile

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name in ("new.py", "ok.py", "stale.py"):
                (root / name).write_text("", encoding="utf-8")
            current = {"app/new.py": {"httpx"}, "app/ok.py": {"PIL"}}
            allowlist = {
                "app/ok.py": {"PIL"},
                "app/stale.py": {"httpx"},
                "app/missing.py": {"httpx"},
            }
            scanned = {"app/new.py", "app/ok.py", "app/stale.py"}
            problems = _ratchet_import_problems(current, allowlist, scanned, root)
        self.assertEqual(
            problems,
            [
                "app/new.py: mengimpor httpx (terlarang) dan tidak ada di allowlist",
                "hapus entri app/missing.py dari architecture_allowlist.py (file tidak ada)",
                "hapus entri app/stale.py (httpx) dari architecture_allowlist.py",
            ],
        )

    def test_import_extraction_catches_submodule_and_relative_imports(self):
        tree = ast.parse("from app.core import config\nfrom app import infrastructure\nfrom ..infra import x\nfrom . import y")
        mods = _extract_imported_modules(tree, "app.application.services")
        self.assertIn("app.core.config", mods)
        self.assertIn("app.infrastructure", mods)
        self.assertIn("app.application.infra", mods)
        self.assertIn("app.application.services.y", mods)
        hits = {m for m in mods if _matches_prefix(m, "app.core.config")}
        self.assertTrue(hits)


class PonytailArchitectureTests(unittest.TestCase):
    def test_presentation_does_not_import_infrastructure(self):
        presentation_dir = APP_ROOT / "presentation"
        violations: list[str] = []
        for path in _iter_python_files(presentation_dir):
            tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
            for mod in _extract_imported_modules(tree, _package_of(path)):
                if mod.startswith("app.infrastructure"):
                    violations.append(f"{path.relative_to(APP_ROOT)}: {mod}")
        self.assertEqual(violations, [], f"Presentation layer must not import infrastructure: {violations}")

    def test_application_layer_has_no_infrastructure_or_presentation_imports(self):
        forbidden_prefixes = ("app.infrastructure", "app.presentation")
        violations: list[str] = []
        for path in _iter_python_files(APPLICATION_DIR):
            tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
            for mod in _extract_imported_modules(tree, _package_of(path)):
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
            for mod in _extract_imported_modules(tree, _package_of(path)):
                if mod.startswith(forbidden_prefixes):
                    violations.append(f"{path.relative_to(APP_ROOT)}: {mod}")
        self.assertEqual(violations, [], f"Domain layer must stay framework-free: {violations}")

    def test_application_and_domain_avoid_io_and_config_modules(self):
        paths = _iter_python_files(APPLICATION_DIR) + _iter_python_files(DOMAIN_DIR)
        problems = _import_problems(paths, APP_LAYER_FORBIDDEN_IMPORTS)
        self.assertEqual(problems, [], f"Application/domain import ratchet: {problems}")

    def test_presentation_avoids_io_libraries(self):
        paths = _iter_python_files(APP_ROOT / "presentation")
        problems = _import_problems(paths, PRESENTATION_FORBIDDEN_IMPORTS)
        self.assertEqual(problems, [], f"Presentation import ratchet: {problems}")

    def test_main_does_not_import_infrastructure(self):
        problems = _import_problems([APP_ROOT / "main.py"], MAIN_FORBIDDEN_IMPORTS)
        self.assertEqual(problems, [], f"main.py import ratchet: {problems}")

    def test_functions_stay_within_60_lines(self):
        problems = _ratchet_size_problems(
            _collect_function_lengths(), FUNCTION_LENGTH_ALLOWLIST, MAX_FUNCTION_LINES
        )
        self.assertEqual(problems, [], f"Function length ratchet: {problems}")

    def test_files_stay_within_400_lines(self):
        problems = _ratchet_size_problems(
            _collect_file_lengths(), FILE_LENGTH_ALLOWLIST, MAX_FILE_LINES
        )
        self.assertEqual(problems, [], f"File length ratchet: {problems}")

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
