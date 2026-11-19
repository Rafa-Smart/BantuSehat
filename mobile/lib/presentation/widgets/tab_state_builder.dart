import 'package:flutter/material.dart';

import '../state/healty_app_state.dart';

/// Rebuilds a main-tab subtree only when that tab is active.
///
/// Screens stay mounted in the app's [IndexedStack] to preserve scroll and form
/// state, but unrelated app-state updates should not rebuild hidden screens.
class TabStateBuilder extends StatefulWidget {
  final HealtyAppState appState;
  final int tabIndex;
  final Widget? child;
  final Widget Function(BuildContext context, Widget? child) builder;

  const TabStateBuilder({
    super.key,
    required this.appState,
    required this.tabIndex,
    required this.builder,
    this.child,
  });

  @override
  State<TabStateBuilder> createState() => _TabStateBuilderState();
}

class _TabStateBuilderState extends State<TabStateBuilder> {
  @override
  void initState() {
    super.initState();
    _addListeners(widget.appState);
  }

  @override
  void didUpdateWidget(covariant TabStateBuilder oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!identical(oldWidget.appState, widget.appState)) {
      _removeListeners(oldWidget.appState);
      _addListeners(widget.appState);
    }
  }

  void _addListeners(HealtyAppState appState) {
    appState.addListener(_onAppStateChanged);
  }

  void _removeListeners(HealtyAppState appState) {
    appState.removeListener(_onAppStateChanged);
  }

  void _onAppStateChanged() {
    if (widget.appState.currentTabIndex == widget.tabIndex && mounted) {
      setState(() {});
    }
  }

  @override
  void dispose() {
    _removeListeners(widget.appState);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.builder(context, widget.child);
}
