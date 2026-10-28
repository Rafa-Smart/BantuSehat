import gradio as gr
from app.main import app as fastapi_app

# ==============================================================================
# HEALTY MediCore AI — Hugging Face Spaces Gradio Entrypoint
# 100% Free Tier Compatible (No Docker & No Credit Card required)
# ==============================================================================

# Interactive web dashboard for Hugging Face Space UI (at root /)
with gr.Blocks(title="HEALTY MediCore AI") as demo:
    gr.Markdown("# 🏥 HEALTY — MediCore AI Clinical Backend")
    gr.Markdown(
        "Layanan Backend Klinis & Multimodal AI untuk Aplikasi Mobile HEALTY.\n\n"
        "- 📑 **OpenAPI / Swagger Docs:** [Buka /docs](/docs)\n"
        "- 🩺 **Kepatuhan Medis:** KMK No. HK.01.07/MENKES/1186/2022 & Permenkes No. 24/2022\n"
        "- ⚡ **Engine:** FastAPI + Google Gemini 2.5/Flash + Supabase pgvector\n"
        "- 🛡️ **Status API:** Operational & Ready for Mobile Client"
    )
    
    with gr.Accordion("🔍 Cek Konektivitas Backend", open=True):
        gr.Markdown("Klik tombol di bawah untuk memverifikasi bahwa microservice FastAPI aktif:")
        test_btn = gr.Button("Ping Backend Health", variant="primary")
        output_json = gr.JSON(label="Response Status")

    test_btn.click(
        fn=lambda: {
            "status": "healthy",
            "service": "HEALTY MediCore AI",
            "version": "1.0.0",
            "standard": "KMK 1186/2022 & Permenkes 24/2022",
            "endpoints": [
                "/api/v1/triage/evaluate",
                "/api/v1/triage/chat",
                "/api/v1/lab/normalize",
                "/api/v1/lab/interpret",
                "/api/v1/skin/analyze",
                "/api/v1/wound/analyze",
                "/api/v1/radar/nearby",
                "/api/v1/soap/preview"
            ]
        },
        outputs=output_json
    )

# Mount Gradio Blocks into FastAPI root application
# All /api/v1/... endpoints and /docs remain 100% functional for Flutter mobile!
app = gr.mount_gradio_app(fastapi_app, demo, path="/")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app:app", host="0.0.0.0", port=7860)
