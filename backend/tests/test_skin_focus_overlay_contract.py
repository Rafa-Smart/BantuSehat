import unittest

from app.presentation.api.v1.schemas.skin_schemas import (
    ABCDEAssessmentSchema,
    SkinScanResponse,
)


class SkinFocusOverlayContractTests(unittest.TestCase):
    def test_api_uses_descriptive_focus_overlay_and_deprecates_legacy_alias(self):
        response = SkinScanResponse(
            record_id="scan-1",
            user_id="patient-1",
            predicted_class="Lesi kulit (skrining model)",
            confidence=0.5,
            risk_level="unknown",
            visual_description="Tampak satu area berwarna cokelat dengan tepi yang terlihat cukup jelas.",
            abcde=ABCDEAssessmentSchema(
                asymmetry_detected=False,
                border_irregular=False,
                color_variation_count=1,
                detected_colors=["brown"],
                clinical_notes="Diameter and evolution need more evidence.",
            ),
            focus_overlay_base64="png-base64",
            kemenkes_triage_guideline="Minta penilaian tenaga kesehatan.",
            medical_disclaimer="Skrining awal, bukan diagnosis.",
            gradcam_base64="png-base64",
        )

        self.assertEqual(response.visualization_type, "approximate_focus_box")
        self.assertEqual(response.focus_overlay_base64, "png-base64")
        self.assertEqual(
            response.model_dump()["gradcam_base64"], response.focus_overlay_base64
        )
        self.assertTrue(
            SkinScanResponse.model_fields["gradcam_base64"].deprecated
        )


if __name__ == "__main__":
    unittest.main()
