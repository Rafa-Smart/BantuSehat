# Profile & Settings with Google Multi-Account Switcher Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement a comprehensive Profile & Settings experience with a Google Multi-Account Fast Switcher (Client-Side Multi-Session Vault) across Web (Next.js Desktop Bento Layout) and Mobile (Flutter Android), ensuring 100% strict clinical data isolation per Permenkes No. 24/2022 and UU PDP No. 27/2022.

**Architecture:** Client-Side Multi-Session Vault pattern where each Google account is an independent Supabase Auth user. Sessions are stored in a local secure vault (`localStorage` with partitioned cookies on Web, `FlutterSecureStorage` on Mobile). Fast 1-click account switching triggers session refresh with Supabase while purging in-memory draft chat and uncommitted RME notes to preserve medical privacy.

**Tech Stack:** Next.js 15 (React 19, TypeScript, Tailwind CSS), Flutter 3.29 (Dart 3.7, FlutterSecureStorage, Provider/ChangeNotifier), Supabase Auth (OAuth 2.0 PKCE, Google Provider).

**Spec:** [`docs/superpowers/specs/2026-11-24-profile-settings-multi-account-google-design.md`](file:///home/rafasmart/Projects/personal/PROJECTS/HEALTY/docs/superpowers/specs/2026-11-24-profile-settings-multi-account-google-design.md)

## Global Constraints
- Maximum 5 stored accounts per device/browser.
- Switching accounts MUST purge in-memory clinical chat state and uncommitted SOAP drafts (Permenkes 24/2022 & UU PDP 27/2022).
- Zero dummy data policy: all profile info comes from authenticated session / Google provider metadata.
- Design: Medical Anti-Slop (Navy 800 `#0F172A`, Sky 600 `#0284C7`, Emerald 600 `#059669`, Frosted Glass, no generic purple gradients).
- Quality Gate: Web (`npm run lint`, `npm run build`), Mobile (`flutter analyze`, `flutter test`) must pass with 0 errors.

---

### Task 1: Web Multi-Account Domain Entities & Unit Tests

**Files:**
- Create: `web/src/domain/entities/multi-account.ts`
- Test: `web/tests/unit/domain/multi-account-entities.test.ts`

**Interfaces:**
- Produces:
  ```typescript
  export interface StoredAccountSession {
    userId: string;
    email: string;
    displayName: string;
    avatarUrl?: string;
    provider: 'google' | 'email';
    refreshToken: string;
    lastActiveAt: string;
  }

  export interface MultiAccountRegistry {
    activeUserId: string;
    accounts: StoredAccountSession[];
  }
  ```

- [ ] **Step 1: Write the failing domain entity unit test**

```typescript
// web/tests/unit/domain/multi-account-entities.test.ts
import { describe, expect, it } from 'vitest';
import {
  type MultiAccountRegistry,
  type StoredAccountSession,
  createAccountRegistry,
  upsertAccountInRegistry,
  removeAccountFromRegistry,
  MAX_VAULT_ACCOUNTS,
} from '@/domain/entities/multi-account';

describe('MultiAccount Domain Entities', () => {
  const dummyAccount1: StoredAccountSession = {
    userId: 'uuid-user-1',
    email: 'budi.santoso@gmail.com',
    displayName: 'Budi Santoso',
    avatarUrl: 'https://lh3.googleusercontent.com/a/test-1',
    provider: 'google',
    refreshToken: 'ref-token-1',
    lastActiveAt: '2026-11-24T10:00:00.000Z',
  };

  const dummyAccount2: StoredAccountSession = {
    userId: 'uuid-user-2',
    email: 'siti.aminah@gmail.com',
    displayName: 'Siti Aminah',
    provider: 'google',
    refreshToken: 'ref-token-2',
    lastActiveAt: '2026-11-24T10:05:00.000Z',
  };

  it('initializes an empty registry correctly', () => {
    const reg = createAccountRegistry();
    expect(reg.activeUserId).toBe('');
    expect(reg.accounts).toHaveLength(0);
  });

  it('upserts a new account and sets it active', () => {
    const reg = createAccountRegistry();
    const updated = upsertAccountInRegistry(reg, dummyAccount1, true);
    expect(updated.activeUserId).toBe('uuid-user-1');
    expect(updated.accounts).toHaveLength(1);
    expect(updated.accounts[0].email).toBe('budi.santoso@gmail.com');
  });

  it('updates an existing account without duplicating entry', () => {
    let reg = createAccountRegistry();
    reg = upsertAccountInRegistry(reg, dummyAccount1, true);
    const updatedAcc = { ...dummyAccount1, displayName: 'Budi Santoso Sp.A' };
    reg = upsertAccountInRegistry(reg, updatedAcc, false);

    expect(reg.accounts).toHaveLength(1);
    expect(reg.accounts[0].displayName).toBe('Budi Santoso Sp.A');
  });

  it('caps accounts to MAX_VAULT_ACCOUNTS (5) removing oldest active', () => {
    let reg = createAccountRegistry();
    for (let i = 1; i <= 6; i++) {
      reg = upsertAccountInRegistry(
        reg,
        {
          userId: `uuid-${i}`,
          email: `user${i}@gmail.com`,
          displayName: `User ${i}`,
          provider: 'google',
          refreshToken: `token-${i}`,
          lastActiveAt: new Date(2026, 10, i).toISOString(),
        },
        true,
      );
    }
    expect(reg.accounts.length).toBeLessThanOrEqual(MAX_VAULT_ACCOUNTS);
    expect(reg.accounts.length).toBe(5);
    // Oldest uuid-1 should have been evicted
    expect(reg.accounts.some((a) => a.userId === 'uuid-1')).toBe(false);
  });

  it('removes account and switches activeUserId if removed was active', () => {
    let reg = createAccountRegistry();
    reg = upsertAccountInRegistry(reg, dummyAccount1, true);
    reg = upsertAccountInRegistry(reg, dummyAccount2, false);

    const afterRemove = removeAccountFromRegistry(reg, 'uuid-user-1');
    expect(afterRemove.accounts).toHaveLength(1);
    expect(afterRemove.activeUserId).toBe('uuid-user-2');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm --prefix web test tests/unit/domain/multi-account-entities.test.ts`
Expected: FAIL (module `@/domain/entities/multi-account` not found)

- [ ] **Step 3: Implement domain entities and pure utility functions**

```typescript
// web/src/domain/entities/multi-account.ts
export const MAX_VAULT_ACCOUNTS = 5;

export interface StoredAccountSession {
  userId: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  provider: 'google' | 'email';
  refreshToken: string;
  lastActiveAt: string;
}

export interface MultiAccountRegistry {
  activeUserId: string;
  accounts: StoredAccountSession[];
}

export function createAccountRegistry(): MultiAccountRegistry {
  return {
    activeUserId: '',
    accounts: [],
  };
}

export function upsertAccountInRegistry(
  registry: MultiAccountRegistry,
  session: StoredAccountSession,
  setActive = true,
): MultiAccountRegistry {
  const existingIndex = registry.accounts.findIndex((acc) => acc.userId === session.userId);
  let updatedAccounts = [...registry.accounts];

  if (existingIndex >= 0) {
    updatedAccounts[existingIndex] = {
      ...session,
      lastActiveAt: setActive ? new Date().toISOString() : session.lastActiveAt,
    };
  } else {
    updatedAccounts.push({
      ...session,
      lastActiveAt: new Date().toISOString(),
    });
  }

  // Sort descending by lastActiveAt
  updatedAccounts.sort((a, b) => new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime());

  // Cap to maximum accounts
  if (updatedAccounts.length > MAX_VAULT_ACCOUNTS) {
    updatedAccounts = updatedAccounts.slice(0, MAX_VAULT_ACCOUNTS);
  }

  return {
    activeUserId: setActive ? session.userId : (registry.activeUserId || session.userId),
    accounts: updatedAccounts,
  };
}

export function removeAccountFromRegistry(
  registry: MultiAccountRegistry,
  userId: string,
): MultiAccountRegistry {
  const filtered = registry.accounts.filter((acc) => acc.userId !== userId);
  let nextActiveId = registry.activeUserId;

  if (registry.activeUserId === userId) {
    nextActiveId = filtered.length > 0 ? filtered[0].userId : '';
  }

  return {
    activeUserId: nextActiveId,
    accounts: filtered,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm --prefix web test tests/unit/domain/multi-account-entities.test.ts`
Expected: PASS

---

### Task 2: Web Multi-Account Vault Repository & Storage

**Files:**
- Create: `web/src/data/auth/multi-account-vault.ts`
- Test: `web/tests/unit/auth/multi-account-vault.test.ts`

**Interfaces:**
- Consumes: `StoredAccountSession`, `MultiAccountRegistry` from `@/domain/entities/multi-account`
- Produces:
  ```typescript
  export class MultiAccountVault {
    constructor(storage?: Storage);
    loadRegistry(): MultiAccountRegistry;
    saveRegistry(registry: MultiAccountRegistry): void;
    addAccount(account: StoredAccountSession, setActive?: boolean): MultiAccountRegistry;
    getActiveAccount(): StoredAccountSession | null;
    switchAccount(userId: string): Promise<StoredAccountSession>;
    removeAccount(userId: string): MultiAccountRegistry;
    clearAll(): void;
  }
  ```

- [ ] **Step 1: Write failing unit test for MultiAccountVault**

```typescript
// web/tests/unit/auth/multi-account-vault.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MultiAccountVault, VAULT_STORAGE_KEY } from '@/data/auth/multi-account-vault';
import type { StoredAccountSession } from '@/domain/entities/multi-account';

describe('MultiAccountVault', () => {
  let mockStorage: Record<string, string>;
  let vault: MultiAccountVault;

  const mockSession: StoredAccountSession = {
    userId: 'user-google-1',
    email: 'dokter.keluarga@gmail.com',
    displayName: 'Dokter Keluarga',
    provider: 'google',
    refreshToken: 'sample-refresh-token',
    lastActiveAt: '2026-11-24T12:00:00.000Z',
  };

  beforeEach(() => {
    mockStorage = {};
    const fakeStorage: Storage = {
      getItem: (key: string) => mockStorage[key] ?? null,
      setItem: (key: string, value: string) => {
        mockStorage[key] = value;
      },
      removeItem: (key: string) => {
        delete mockStorage[key];
      },
      clear: () => {
        mockStorage = {};
      },
      key: () => null,
      length: 0,
    };
    vault = new MultiAccountVault(fakeStorage);
  });

  it('loads empty registry when storage is empty', () => {
    const reg = vault.loadRegistry();
    expect(reg.accounts).toHaveLength(0);
    expect(reg.activeUserId).toBe('');
  });

  it('saves and retrieves active account', () => {
    vault.addAccount(mockSession, true);
    const active = vault.getActiveAccount();
    expect(active?.userId).toBe('user-google-1');
    expect(active?.email).toBe('dokter.keluarga@gmail.com');
  });

  it('removes account from vault and updates storage', () => {
    vault.addAccount(mockSession, true);
    vault.removeAccount('user-google-1');
    expect(vault.getActiveAccount()).toBeNull();
    expect(vault.loadRegistry().accounts).toHaveLength(0);
  });

  it('handles corrupted JSON in storage safely', () => {
    mockStorage[VAULT_STORAGE_KEY] = '{invalid-json';
    const reg = vault.loadRegistry();
    expect(reg.accounts).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm --prefix web test tests/unit/auth/multi-account-vault.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement MultiAccountVault**

```typescript
// web/src/data/auth/multi-account-vault.ts
import {
  type MultiAccountRegistry,
  type StoredAccountSession,
  createAccountRegistry,
  removeAccountFromRegistry,
  upsertAccountInRegistry,
} from '@/domain/entities/multi-account';

export const VAULT_STORAGE_KEY = 'healty_account_vault_v1';

export class MultiAccountVault {
  private readonly storage?: Storage;

  constructor(customStorage?: Storage) {
    if (customStorage) {
      this.storage = customStorage;
    } else if (typeof window !== 'undefined' && window.localStorage) {
      this.storage = window.localStorage;
    }
  }

  loadRegistry(): MultiAccountRegistry {
    if (!this.storage) return createAccountRegistry();
    try {
      const raw = this.storage.getItem(VAULT_STORAGE_KEY);
      if (!raw) return createAccountRegistry();
      const parsed = JSON.parse(raw) as MultiAccountRegistry;
      if (!parsed || !Array.isArray(parsed.accounts)) {
        return createAccountRegistry();
      }
      return parsed;
    } catch {
      return createAccountRegistry();
    }
  }

  saveRegistry(registry: MultiAccountRegistry): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(VAULT_STORAGE_KEY, JSON.stringify(registry));
    } catch {
      // Storage quota or privacy restriction fallback
    }
  }

  addAccount(account: StoredAccountSession, setActive = true): MultiAccountRegistry {
    const current = this.loadRegistry();
    const updated = upsertAccountInRegistry(current, account, setActive);
    this.saveRegistry(updated);
    return updated;
  }

  getActiveAccount(): StoredAccountSession | null {
    const reg = this.loadRegistry();
    if (!reg.activeUserId) return null;
    return reg.accounts.find((acc) => acc.userId === reg.activeUserId) ?? null;
  }

  removeAccount(userId: string): MultiAccountRegistry {
    const current = this.loadRegistry();
    const updated = removeAccountFromRegistry(current, userId);
    this.saveRegistry(updated);
    return updated;
  }

  clearAll(): void {
    if (!this.storage) return;
    try {
      this.storage.removeItem(VAULT_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm --prefix web test tests/unit/auth/multi-account-vault.test.ts`
Expected: PASS

---

### Task 3: Web Google OAuth Initiation & Callback / Switch API Routes

**Files:**
- Create: `web/src/app/api/auth/callback/route.ts`
- Create: `web/src/app/api/auth/switch-account/route.ts`
- Modify: `web/src/data/auth/auth-client.ts`
- Test: `web/tests/unit/auth/auth-callback-route.test.ts`

**Interfaces:**
- Consumes: Supabase auth token endpoints, CSRF validation
- Produces: Client functions `initiateGoogleSignIn()`, `switchActiveAccount(refreshToken)`

- [ ] **Step 1: Write test for OAuth exchange route handler**

```typescript
// web/tests/unit/auth/auth-callback-route.test.ts
import { describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/auth/callback/route';

describe('OAuth Callback Route', () => {
  it('redirects to login if code is missing', async () => {
    const request = new Request('http://localhost:3000/api/auth/callback');
    const response = await GET(request);
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toContain('/login?error=missing_code');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm --prefix web test tests/unit/auth/auth-callback-route.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement OAuth callback route & switch-account route**

Create `web/src/app/api/auth/callback/route.ts` to handle code-for-token exchange and set HTTP cookies (`healty_access_token`, `healty_refresh_token`).
Create `web/src/app/api/auth/switch-account/route.ts` to refresh session via `refreshToken` and update cookies.
Add helper functions to `web/src/data/auth/auth-client.ts`:
- `initiateGoogleSignIn(nextPath?: string)`
- `switchActiveAccountOnServer(refreshToken: string)`

- [ ] **Step 4: Run test to verify it passes**

Run: `npm --prefix web test tests/unit/auth/auth-callback-route.test.ts`
Expected: PASS

---

### Task 4: Web Profile & Settings Screen (`/app/pengaturan`) & AdaptiveSideNav Integration

**Files:**
- Create: `web/src/presentation/settings/settings-screen.tsx`
- Create: `web/src/app/app/pengaturan/page.tsx`
- Modify: `web/src/presentation/shell/adaptive-side-nav.tsx`
- Test: `web/tests/unit/settings/settings-screen.test.tsx`

**Interfaces:**
- Consumes: `MultiAccountVault`, `DEFAULT_SIDE_DESTINATIONS`
- Produces: Bento Grid Settings UI with 4 Cards:
  1. Hero Profil Akun Aktif
  2. Multi-Account Switcher Vault (1-klik switch, hapus, tambah akun Google)
  3. Aksesibilitas & Kontras Tinggi
  4. UU PDP No. 27/2022 & Export Rekam Medis / Logout

- [ ] **Step 1: Write component unit test for SettingsScreen**

```typescript
// web/tests/unit/settings/settings-screen.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SettingsScreen } from '@/presentation/settings/settings-screen';
import type { StoredAccountSession } from '@/domain/entities/multi-account';

describe('SettingsScreen', () => {
  const currentAccount: StoredAccountSession = {
    userId: 'user-test-1',
    email: 'pasien@keluarga.com',
    displayName: 'Pasien Utama',
    provider: 'google',
    refreshToken: 'token-test',
    lastActiveAt: '2026-11-24T12:00:00Z',
  };

  it('renders current profile information and multi-account switcher', () => {
    render(
      <SettingsScreen
        initialAccount={currentAccount}
        accounts={[currentAccount]}
        onSwitchAccount={vi.fn()}
        onAddGoogleAccount={vi.fn()}
        onRemoveAccount={vi.fn()}
        onLogout={vi.fn()}
        onLogoutAll={vi.fn()}
      />
    );

    expect(screen.getByText('Pasien Utama')).toBeDefined();
    expect(screen.getByText('pasien@keluarga.com')).toBeDefined();
    expect(screen.getByText('+ Tambahkan Akun Google')).toBeDefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm --prefix web test tests/unit/settings/settings-screen.test.tsx`
Expected: FAIL

- [ ] **Step 3: Implement SettingsScreen and page route**

Build `web/src/presentation/settings/settings-screen.tsx` using Bento Grid layout and HEALTY Medical Anti-Slop aesthetics.
Update `web/src/presentation/shell/adaptive-side-nav.tsx` to include `Pengaturan` destination and clickable Avatar Profile in the footer.
Create `web/src/app/app/pengaturan/page.tsx` server wrapper with metadata and client hydration.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm --prefix web test tests/unit/settings/settings-screen.test.tsx`
Expected: PASS

---

### Task 5: Mobile Multi-Account Domain Entities & Unit Tests

**Files:**
- Create: `mobile/lib/domain/entities/multi_account_session.dart`
- Test: `mobile/test/multi_account_session_test.dart`

**Interfaces:**
- Produces: `StoredAccountSession`, `MultiAccountRegistry` with `toJson()` and `fromJson()`.

- [ ] **Step 1: Write failing Dart unit test for MultiAccountSession**

```dart
// mobile/test/multi_account_session_test.dart
import 'package:flutter_test/flutter_test.dart';
import 'package:healty/domain/entities/multi_account_session.dart';

void main() {
  group('StoredAccountSession & MultiAccountRegistry', () {
    test('serialization round-trip succeeds', () {
      final session = StoredAccountSession(
        userId: 'uuid-123',
        email: 'budi@gmail.com',
        displayName: 'Budi Santoso',
        avatarUrl: 'https://example.com/avatar.jpg',
        provider: 'google',
        refreshToken: 'refresh-token-xyz',
        lastActiveAt: DateTime.parse('2026-11-24T10:00:00.000Z'),
      );

      final json = session.toJson();
      final revived = StoredAccountSession.fromJson(json);

      expect(revived.userId, 'uuid-123');
      expect(revived.email, 'budi@gmail.com');
      expect(revived.displayName, 'Budi Santoso');
      expect(revived.avatarUrl, 'https://example.com/avatar.jpg');
      expect(revived.provider, 'google');
      expect(revived.refreshToken, 'refresh-token-xyz');
    });

    test('upsert adds and enforces max 5 accounts', () {
      var registry = MultiAccountRegistry.empty();
      for (var i = 1; i <= 6; i++) {
        registry = registry.upsertAccount(
          StoredAccountSession(
            userId: 'user-$i',
            email: 'user$i@gmail.com',
            displayName: 'User $i',
            provider: 'google',
            refreshToken: 'token-$i',
            lastActiveAt: DateTime(2026, 11, i),
          ),
          setActive: true,
        );
      }

      expect(registry.accounts.length, 5);
      expect(registry.activeUserId, 'user-6');
      expect(registry.accounts.any((a) => a.userId == 'user-1'), isFalse);
    });
  });
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `flutter test test/multi_account_session_test.dart` (in `mobile/`)
Expected: FAIL

- [ ] **Step 3: Implement `multi_account_session.dart`**

Create `mobile/lib/domain/entities/multi_account_session.dart` with clean Dart classes and immutable record operations.

- [ ] **Step 4: Run test to verify it passes**

Run: `flutter test test/multi_account_session_test.dart`
Expected: PASS

---

### Task 6: Mobile Multi-Account Secure Storage Vault

**Files:**
- Create: `mobile/lib/data/datasources/multi_account_vault.dart`
- Test: `mobile/test/multi_account_vault_test.dart`

**Interfaces:**
- Consumes: `FlutterSecureStorage` (or encrypted in-memory fallback for testing)
- Produces:
  ```dart
  class MultiAccountVault {
    Future<MultiAccountRegistry> loadRegistry();
    Future<void> saveRegistry(MultiAccountRegistry registry);
    Future<StoredAccountSession?> getActiveSession();
    Future<void> addAccount(StoredAccountSession session, {bool setActive = true});
    Future<void> removeAccount(String userId);
    Future<void> clearAll();
  }
  ```

- [ ] **Step 1: Write unit test for MultiAccountVault**

Write unit test verifying secure storage mock persistence, account upsert, and active user switching.

- [ ] **Step 2: Run test to verify it fails**

Run: `flutter test test/multi_account_vault_test.dart`
Expected: FAIL

- [ ] **Step 3: Implement `MultiAccountVault`**

Implement secure storage vault with JSON deserialization error recovery.

- [ ] **Step 4: Run test to verify it passes**

Run: `flutter test test/multi_account_vault_test.dart`
Expected: PASS

---

### Task 7: Mobile AppState Integration & Deep Link Configuration

**Files:**
- Modify: `mobile/lib/presentation/state/healty_app_state.dart`
- Modify: `mobile/android/app/src/main/AndroidManifest.xml`
- Test: `mobile/test/multi_account_app_state_test.dart`

**Interfaces:**
- Consumes: `MultiAccountVault`, Supabase OAuth / Token Refresh
- Produces:
  ```dart
  Future<void> signInWithGoogle();
  Future<void> switchAccount(String targetUserId);
  Future<void> removeAccountFromVault(String userId);
  ```

- [ ] **Step 1: Write test for AppState multi-account switching & draft purge**

Verify that switching accounts resets `_messages` (clinical chat) and `_activeSoapRecord` to ensure patient isolation (Permenkes 24/2022).

- [ ] **Step 2: Run test to verify it fails**

Run: `flutter test test/multi_account_app_state_test.dart`
Expected: FAIL

- [ ] **Step 3: Implement AppState methods and update AndroidManifest.xml**

Add intent-filter for scheme `id.healty.mobile` and host `login-callback` in `AndroidManifest.xml`.
Implement `switchAccount` in `HealtyAppState` with memory purge.

- [ ] **Step 4: Run test to verify it passes**

Run: `flutter test test/multi_account_app_state_test.dart`
Expected: PASS

---

### Task 8: Mobile Profile & Settings Screen & HomeScreen Entry Point

**Files:**
- Create: `mobile/lib/presentation/screens/profile_settings_screen.dart`
- Modify: `mobile/lib/presentation/screens/home_screen.dart`
- Test: `mobile/test/profile_settings_screen_test.dart`

**Interfaces:**
- Consumes: `HealtyAppState`
- Produces: Full Flutter ProfileSettingsScreen with Account Switcher, High Contrast toggle, and Medical Privacy card.

- [ ] **Step 1: Write widget test for ProfileSettingsScreen**

- [ ] **Step 2: Run test to verify it fails**

Run: `flutter test test/profile_settings_screen_test.dart`
Expected: FAIL

- [ ] **Step 3: Implement ProfileSettingsScreen and link from HomeScreen AppBar**

Add top-right profile avatar button in `HomeScreen` header that opens `ProfileSettingsScreen`.

- [ ] **Step 4: Run test to verify it passes**

Run: `flutter test test/profile_settings_screen_test.dart`
Expected: PASS

---

### Task 9: Full Verification & Environmental Credentials Guide

**Files:**
- Modify: `README.md` or `docs/ENVIRONMENT_SETUP.md` with exact Google Cloud Console & Supabase Dashboard guide.

- [ ] **Step 1: Run comprehensive Web verification**
Run: `npm --prefix web run lint`
Run: `npm --prefix web run build`
Expected: 0 lint errors, all routes statically and dynamically compiled.

- [ ] **Step 2: Run comprehensive Mobile verification**
Run: `flutter analyze` (in `mobile/`)
Run: `flutter test` (in `mobile/`)
Expected: 0 issues found, 100% tests passing.

- [ ] **Step 3: Document Google Cloud & Supabase setup instructions for the user**
Provide step-by-step instructions for:
- Google Cloud Console: OAuth 2.0 Client ID (Web & Android).
- Supabase Authentication: Google Provider enablement, Client ID, Client Secret, Redirect URLs.
