import os
import sys
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

import httpx
from app.application.use_cases.manage_account_label import ManageAccountLabelUseCase
from app.main import app
from app.presentation.dependencies import get_manage_account_label_use_case
from app.presentation.patient_security import get_token_verifier

PATIENT_ID = '11111111-1111-4111-8111-111111111111'


class AccountLabelUseCaseTests(unittest.IsolatedAsyncioTestCase):
    async def test_label_is_trimmed_and_limited_to_32_characters(self):
        repository = SimpleNamespace(save_label=AsyncMock(side_effect=lambda _id, label: label))
        use_case = ManageAccountLabelUseCase(repository)

        self.assertEqual(await use_case.set(PATIENT_ID, '  Ibu  '), 'Ibu')
        with self.assertRaises(ValueError):
            await use_case.set(PATIENT_ID, 'a' * 33)
        with self.assertRaises(ValueError):
            await use_case.set(PATIENT_ID, 'I\nbu')


class AccountLabelRouteTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.previous_overrides = app.dependency_overrides.copy()
        verifier = SimpleNamespace(verify=AsyncMock(return_value=PATIENT_ID))
        async def get_verifier():
            return verifier
        self.fake_use_case = SimpleNamespace(
            get=AsyncMock(return_value='Ayah'),
            set=AsyncMock(side_effect=lambda _user_id, label: label.strip()),
        )
        app.dependency_overrides[get_token_verifier] = get_verifier
        app.dependency_overrides[get_manage_account_label_use_case] = lambda: self.fake_use_case
        self.client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url='http://test'
        )

    async def asyncTearDown(self):
        await self.client.aclose()
        app.dependency_overrides.clear()
        app.dependency_overrides.update(self.previous_overrides)

    async def test_profile_label_is_authenticated_and_scoped_to_verified_user(self):
        denied = await self.client.get('/api/v1/profile/account-label')
        self.assertEqual(denied.status_code, 401)

        headers = {'Authorization': 'Bearer valid-token'}
        response = await self.client.get('/api/v1/profile/account-label', headers=headers)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json(), {'account_label': 'Ayah'})
        self.fake_use_case.get.assert_awaited_once_with(PATIENT_ID)

        updated = await self.client.put(
            '/api/v1/profile/account-label', headers=headers,
            json={'account_label': '  Ibu  '},
        )
        self.assertEqual(updated.status_code, 200, updated.text)
        self.assertEqual(updated.json(), {'account_label': 'Ibu'})
        self.fake_use_case.set.assert_awaited_once_with(PATIENT_ID, '  Ibu  ')
