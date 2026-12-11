"""Static <style> block of the SOAP HTML document (plain text, no interpolation)."""

STYLE_BLOCK = """    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            color: #1e293b;
            line-height: 1.5;
            background-color: #f1f5f9;
            margin: 0;
            padding: 24px;
        }
        .document-container {
            max-width: 800px;
            margin: 0 auto;
            background: #ffffff;
            padding: 36px 44px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.08);
            border: 1px solid #cbd5e1;
        }
        .header {
            border-bottom: 2px solid #0284c7;
            padding-bottom: 16px;
            margin-bottom: 20px;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        .header-title {
            font-size: 20px;
            font-weight: 800;
            color: #0369a1;
            letter-spacing: -0.5px;
        }
        .header-subtitle {
            font-size: 12px;
            color: #64748b;
            margin-top: 2px;
        }
        .meta-box {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            padding: 12px 16px;
            border-radius: 6px;
            margin-bottom: 20px;
            font-size: 13px;
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 8px;
        }
        .section-soap {
            margin-bottom: 20px;
        }
        .soap-title {
            font-size: 14px;
            font-weight: bold;
            color: #0f172a;
            background: #e2e8f0;
            padding: 6px 12px;
            border-radius: 4px;
            margin-bottom: 8px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }
        .footer {
            border-top: 1px solid #e2e8f0;
            padding-top: 16px;
            margin-top: 28px;
            font-size: 11px;
            color: #64748b;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        @media print {
            body { background: transparent; padding: 0; }
            .document-container { box-shadow: none; border: none; padding: 0; width: 100%; }
            .no-print { display: none; }
        }
    </style>"""
