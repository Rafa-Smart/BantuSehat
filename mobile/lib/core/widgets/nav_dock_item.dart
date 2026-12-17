import 'package:flutter/material.dart';

/// Satu tujuan di dock. [accent] hanya dipakai di menu aksi (ikon berwarna).
class NavDockItem {
  final IconData icon;
  final String label;
  final Color? accent;

  const NavDockItem(this.icon, this.label, {this.accent});
}
