import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('shell subscriptions ignore updates for feature screens', () {
    final state = HealtyAppState(
      accountVault: MultiAccountVault(storage: InMemoryVaultStorage()),
    );
    addTearDown(state.dispose);
    final roles = <String>[];
    final contrastChanges = <bool>[];
    state.effectiveRoleListenable.addListener(() {
      roles.add(state.effectiveRoleListenable.value);
    });
    state.highContrastListenable.addListener(() {
      contrastChanges.add(state.highContrastListenable.value);
    });

    state.setScannerTab(2);
    state.setTabIndex(1);
    expect(roles, isEmpty);
    expect(contrastChanges, isEmpty);

    state.toggleHighContrastMode();
    expect(contrastChanges, [true]);
    expect(roles, isEmpty);
  });
}
