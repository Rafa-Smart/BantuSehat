import os
import sys
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch
from uuid import uuid4

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
import httpx
from app.main import app
from app.application.use_cases.authorize_patient_access import AuthorizePatientAccessUseCase
from app.application.use_cases.render_soap_document import RenderSoapDocumentUseCase
from app.application.dtos.soap_dtos import ExportSoapDocumentInput
from app.core.errors import EntityNotFoundException, ThirdPartyServiceError
from app.infrastructure.auth.supabase_token_verifier import (
    SupabaseTokenVerifier, InvalidAccessToken, AuthUnavailable,
)
from app.presentation.patient_security import get_token_verifier, get_patient_access
from app.presentation.dependencies import (
    get_triage_use_case,
    get_render_soap_document_use_case,
    get_load_latest_clinical_chat_history_use_case,
    get_normalize_lab_report_use_case,
    get_consume_patient_rate_limit_use_case,
    get_patient_consent_use_case,
)

PATIENT = '11111111-1111-4111-8111-111111111111'
OTHER = '22222222-2222-4222-8222-222222222222'


class PatientSecurityTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.old_overrides = app.dependency_overrides.copy()
        self.verifier = SimpleNamespace(verify=AsyncMock(return_value=PATIENT))
        self.access_repo = SimpleNamespace(owns_consultation=AsyncMock(return_value=False))
        async def verifier(): return self.verifier
        async def access(): return AuthorizePatientAccessUseCase(self.access_repo)
        async def rate_limiter():
            return SimpleNamespace(execute=AsyncMock(return_value=0))
        async def consent_status():
            return SimpleNamespace(execute=AsyncMock(return_value=SimpleNamespace(notice_version="test", accepted_at="now")))
        app.dependency_overrides[get_token_verifier] = verifier
        app.dependency_overrides[get_patient_access] = access
        app.dependency_overrides[get_consume_patient_rate_limit_use_case] = rate_limiter
        app.dependency_overrides[get_patient_consent_use_case] = consent_status
        self.client = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://test')
        self.headers = {'Authorization': 'Bearer valid-token'}

    async def asyncTearDown(self):
        await self.client.aclose()
        app.dependency_overrides.clear()
        app.dependency_overrides.update(self.old_overrides)

    async def test_all_patient_routes_require_login(self):
        requests = {
            '/triage/evaluate': {'chief_complaint': 'batuk'},
            '/triage/chat': {'message': 'batuk'},
            '/lab/scan-text': {'raw_text': 'Hemoglobin 14'},
            '/soap/preview': {},
            '/soap/export': {'record_id': str(uuid4())},
        }
        for route, payload in requests.items():
            with self.subTest(route=route):
                response = await self.client.post('/api/v1'+route, json=payload)
                self.assertEqual(response.status_code, 401, response.text)
        history = await self.client.get('/api/v1/triage/chat/history/latest')
        self.assertEqual(history.status_code, 401, history.text)
        for route in ['/lab/upload-doc', '/skin/analyze', '/wound/analyze']:
            response = await self.client.post('/api/v1'+route,
                files={'file': ('test.png', b'not-an-image', 'image/png')})
            self.assertEqual(response.status_code, 401, response.text)
        radar = await self.client.post('/api/v1/radar/nearby', json={
            'latitude': -6.2, 'longitude': 106.8,
        })
        self.assertEqual(radar.status_code, 401, radar.text)
        geocode = await self.client.get('/api/v1/radar/geocode', params={'q': 'Jakarta'})
        self.assertEqual(geocode.status_code, 401, geocode.text)
        pharmacy = await self.client.get(
            '/api/v1/pharmacy/search', params={'q': 'paracetamol'}
        )
        self.assertEqual(pharmacy.status_code, 401, pharmacy.text)
        self.verifier.verify.assert_not_awaited()

    async def test_clinical_history_requires_active_consent_and_fails_closed(self):
        async def no_consent():
            return SimpleNamespace(execute=AsyncMock(return_value=None))

        app.dependency_overrides[get_patient_consent_use_case] = no_consent
        response = await self.client.get(
            '/api/v1/triage/chat/history/latest', headers=self.headers
        )
        self.assertEqual(response.status_code, 403, response.text)
        response = await self.client.get(
            '/api/v1/pharmacy/search',
            params={'q': 'obat untuk keluhan'},
            headers=self.headers,
        )
        self.assertEqual(response.status_code, 403, response.text)

        async def unavailable_consent():
            return SimpleNamespace(
                execute=AsyncMock(side_effect=ThirdPartyServiceError("offline"))
            )

        app.dependency_overrides[get_patient_consent_use_case] = unavailable_consent
        response = await self.client.get(
            '/api/v1/triage/chat/history/latest', headers=self.headers
        )
        self.assertEqual(response.status_code, 503, response.text)

    async def test_pharmacy_search_obeys_patient_rate_limit(self):
        async def exhausted_rate_limit():
            return SimpleNamespace(execute=AsyncMock(return_value=30))

        app.dependency_overrides[
            get_consume_patient_rate_limit_use_case
        ] = exhausted_rate_limit
        response = await self.client.get(
            '/api/v1/pharmacy/search',
            params={'q': 'paracetamol'},
            headers=self.headers,
        )
        self.assertEqual(response.status_code, 429, response.text)
        self.assertEqual(response.headers.get('Retry-After'), '30')

    async def test_forged_identity_rejected_before_clinical_processing(self):
        for route, payload in [('/triage/chat', {'message': 'batuk'}),
                               ('/triage/evaluate', {'chief_complaint': 'batuk'}),
                               ('/lab/scan-text', {'raw_text': 'Hemoglobin 14', 'gender': 'male', 'patient_age_years': 34}),
                               ('/soap/preview', {})]:
            response = await self.client.post('/api/v1'+route,
                headers=self.headers, json={**payload, 'user_id': OTHER})
            self.assertEqual(response.status_code, 403, response.text)
        for route in ['/lab/upload-doc', '/skin/analyze', '/wound/analyze']:
            response = await self.client.post('/api/v1'+route, headers=self.headers,
                data={'user_id': OTHER, 'gender': 'male', 'patient_age_years': '34'}, files={'file': ('test.png', b'x', 'image/png')})
            self.assertEqual(response.status_code, 403, response.text)

    async def test_foreign_or_unknown_consultations_rejected(self):
        for consultation in [str(uuid4()), 'local-mock-session']:
            for route, payload in [('/triage/chat', {'message': 'batuk'}),
                                   ('/lab/scan-text', {'raw_text': 'Hemoglobin 14', 'gender': 'male', 'patient_age_years': 34}),
                                   ('/soap/preview', {})]:
                response = await self.client.post('/api/v1'+route, headers=self.headers,
                    json={**payload, 'consultation_id': consultation})
                self.assertEqual(response.status_code, 403, response.text)
            for route in ['/lab/upload-doc', '/skin/analyze', '/wound/analyze']:
                response = await self.client.post('/api/v1'+route, headers=self.headers,
                    data={'consultation_id': consultation, 'gender': 'male', 'patient_age_years': '34'}, files={'file': ('test.png', b'x', 'image/png')})
                self.assertEqual(response.status_code, 403, response.text)

    async def test_owned_consultation_is_allowed(self):
        self.access_repo.owns_consultation.return_value = True
        consultation = str(uuid4())
        result = await AuthorizePatientAccessUseCase(self.access_repo).execute(
            PATIENT, PATIENT, consultation)
        self.assertEqual(result, PATIENT)
        self.access_repo.owns_consultation.assert_awaited_once_with(PATIENT, consultation)

    async def test_unavailable_ownership_check_fails_closed(self):
        self.access_repo.owns_consultation.side_effect = RuntimeError('database offline')
        response = await self.client.post('/api/v1/soap/preview', headers=self.headers,
            json={'consultation_id': str(uuid4())})
        self.assertEqual(response.status_code, 503)

    async def test_token_identity_used_when_body_has_no_user_id(self):
        from app.application.use_cases.evaluate_triage import EvaluateTriageUseCase
        repo = SimpleNamespace(save_triage_session=AsyncMock(return_value=str(uuid4())))
        async def use_case(): return EvaluateTriageUseCase(repo)
        app.dependency_overrides[get_triage_use_case] = use_case
        response = await self.client.post('/api/v1/triage/evaluate', headers=self.headers,
            json={'chief_complaint': 'batuk'})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(repo.save_triage_session.await_args.args[0], PATIENT)

    async def test_latest_chat_history_uses_token_identity_and_returns_messages(self):
        from app.application.dtos.chat_dtos import ClinicalChatHistoryOutput
        from app.domain.entities.medical_knowledge import ClinicalChatMessage
        from app.domain.entities.clinical_chat_session_status import ClinicalChatSessionStatus
        from app.domain.entities.triage import TriageUrgency
        consultation_id = str(uuid4())
        message = ClinicalChatMessage(
            id=str(uuid4()), consultation_id=consultation_id, sender='ai',
            message_text='Apa keluhan yang paling mengganggu?',
            citation_metadata=[{
                'source_title': 'Panduan Kemenkes', 'source_chapter': 'Triase',
                'page_number': 2,
                'source_url': 'https://kemkes.go.id/dokumen/panduan.pdf',
            }],
            created_at='2026-11-10T10:00:00+00:00',
        )
        use_case = SimpleNamespace(
            execute=AsyncMock(return_value=ClinicalChatHistoryOutput(
                consultation_id,
                [message],
                ClinicalChatSessionStatus(TriageUrgency.RED, True, "Hubungi 119"),
            ))
        )
        async def history_use_case(): return use_case
        app.dependency_overrides[get_load_latest_clinical_chat_history_use_case] = history_use_case

        response = await self.client.get('/api/v1/triage/chat/history/latest', headers=self.headers)

        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(use_case.execute.await_args.args, (PATIENT,))
        self.assertEqual(response.json()['consultation_id'], consultation_id)
        self.assertEqual(response.json()['messages'][0]['message_text'], message.message_text)
        self.assertEqual(len(response.json()['messages'][0]['citations']), 1)
        self.assertEqual(response.json()['urgency'], 'red')
        self.assertTrue(response.json()['is_emergency'])
        self.assertEqual(response.json()['emergency_instruction'], 'Hubungi 119')

    async def test_lab_upload_translates_extraction_failures_and_removes_temp_file(self):
        for failure, expected_status in [
            (ThirdPartyServiceError("converter unavailable"), 503),
            (ValueError("malformed document"), 422),
        ]:
            saved_paths = []

            async def execute(payload, current_failure=failure):
                saved_paths.append(payload.file_path)
                raise current_failure

            async def use_case():
                return SimpleNamespace(execute=execute)

            app.dependency_overrides[get_normalize_lab_report_use_case] = use_case
            response = await self.client.post(
                '/api/v1/lab/upload-doc',
                headers=self.headers,
                data={'gender': 'female', 'patient_age_years': '34'},
                files={'file': ('result.pdf', b'%PDF-1.7 test', 'application/pdf')},
            )

            self.assertEqual(response.status_code, expected_status, response.text)
            self.assertEqual(len(saved_paths), 1)
            self.assertFalse(os.path.exists(saved_paths[0]))

    async def test_invalid_token_and_auth_outage(self):
        for error, status in [(InvalidAccessToken(), 401), (AuthUnavailable(), 503)]:
            self.verifier.verify.side_effect = error
            response = await self.client.post('/api/v1/soap/preview', headers=self.headers, json={})
            self.assertEqual(response.status_code, status)

    async def test_export_never_discloses_another_patients_cached_record(self):
        repo = SimpleNamespace(get_soap_record=AsyncMock(return_value=SimpleNamespace(user_id=OTHER)))
        from app.infrastructure.document.medical_document_renderer import MedicalDocumentRenderer
        use_case = RenderSoapDocumentUseCase(repo, MedicalDocumentRenderer())
        with self.assertRaises(EntityNotFoundException):
            await use_case.execute(ExportSoapDocumentInput(record_id='cached', user_id=PATIENT))
        async def export(): return use_case
        app.dependency_overrides[get_render_soap_document_use_case] = export
        response = await self.client.post('/api/v1/soap/export', headers=self.headers,
            json={'record_id': 'cached'})
        self.assertEqual(response.status_code, 404)

    async def test_owner_can_export(self):
        record = SimpleNamespace(user_id=PATIENT, id='own-record', record_number='TEST')
        repo = SimpleNamespace(get_soap_record=AsyncMock(return_value=record))
        renderer = SimpleNamespace(render_html_document=Mock(return_value='<html>own record</html>'))
        result = await RenderSoapDocumentUseCase(repo, renderer).execute(
            ExportSoapDocumentInput(record_id=record.id, user_id=PATIENT))
        self.assertEqual(result.content, '<html>own record</html>')

    async def test_public_routes_remain_public(self):
        for route in ['/health', '/api/v1/lab/dictionary', '/api/v1/triage/guidelines/sources']:
            response = await self.client.get(route)
            self.assertEqual(response.status_code, 200, response.text)


class TokenVerifierTests(unittest.IsolatedAsyncioTestCase):
    async def test_auth_response_not_unverified_token_claim_is_identity(self):
        request = httpx.Request('GET', 'https://auth.example/auth/v1/user')
        for status, body, error in [(200, {'id': PATIENT}, None),
                                    (401, {}, InvalidAccessToken),
                                    (503, {}, AuthUnavailable),
                                    (200, {'id': 'invalid'}, AuthUnavailable)]:
            client = AsyncMock()
            client.__aenter__.return_value = client
            client.get.return_value = httpx.Response(status, json=body, request=request)
            with patch('app.infrastructure.auth.supabase_token_verifier.httpx.AsyncClient', return_value=client):
                verifier = SupabaseTokenVerifier('https://auth.example', 'public-key')
                if error:
                    with self.assertRaises(error): await verifier.verify('untrusted-jwt')
                else:
                    self.assertEqual(await verifier.verify('untrusted-jwt'), PATIENT)
                    self.assertEqual(client.get.await_args.kwargs['headers']['Authorization'], 'Bearer untrusted-jwt')

    async def test_unconfigured_auth_does_not_accept_guest(self):
        with self.assertRaises(AuthUnavailable):
            await SupabaseTokenVerifier('', '').verify('anything')
