# R8 rules for release builds. Flutter adds its own embedding rules; these cover
# references that the Play Core split-install API leaves behind in the engine.
-dontwarn com.google.android.play.core.**
-dontwarn io.flutter.embedding.engine.deferredcomponents.**
