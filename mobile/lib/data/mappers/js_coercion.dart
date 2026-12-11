/// Setara `Boolean(x)` JavaScript, untuk menyamakan pemetaan dengan web.
bool jsTruthy(Object? value) => switch (value) {
  null => false,
  bool b => b,
  num n => n != 0 && !n.isNaN,
  String s => s.isNotEmpty,
  _ => true,
};

/// Setara `String(x ?? fallback)` JavaScript untuk nilai primitif.
String jsString(Object? value, String fallback) {
  if (value == null) return fallback;
  if (value is double && value == value.truncateToDouble() && value.isFinite) {
    return value.toInt().toString();
  }
  return value.toString();
}
