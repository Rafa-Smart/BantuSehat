"""Static <style> block of the SOAP HTML document (plain text, no interpolation)."""

STYLE_BLOCK = """    <style>
        :root {
            --ink: #0b2d3d; --muted: #4d6977; --blue: #14566f; --deep: #0b4057;
            --tint: #eaf5fa; --line: #d8e6ee; --paper: #f5f8fb; --accent: #66aecb;
        }
        * { box-sizing: border-box; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            color: var(--ink); line-height: 1.55; background: var(--paper); margin: 0; padding: 24px;
            -webkit-print-color-adjust: exact; print-color-adjust: exact;
        }
        .document-container {
            max-width: 820px; margin: 0 auto; background: #fff; overflow: hidden;
            border: 1px solid var(--line); border-radius: 18px; box-shadow: 0 12px 32px rgba(11, 64, 87, .08);
        }
        .doc-body { padding: 26px 40px 32px; }
        .header {
            display: flex; justify-content: space-between; align-items: center; gap: 16px;
            padding: 24px 40px; color: #fff; background: linear-gradient(135deg, #0b4057, #14566f 60%, #1e7393);
        }
        .header-title { font-size: 20px; font-weight: 800; letter-spacing: -.3px; }
        .header-subtitle { font-size: 12px; color: #cfe6f0; margin-top: 3px; }
        .header-meta { text-align: right; }
        .record-number { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 14px; font-weight: 700; }
        .record-date { font-size: 11.5px; color: #cfe6f0; margin-top: 2px; }
        .meta-box {
            display: grid; grid-template-columns: 1fr 1fr; gap: 10px 20px; margin-bottom: 22px; padding: 16px 18px;
            border: 1px solid var(--line); border-radius: 14px; background: var(--tint); font-size: 13px;
        }
        .fact-label { display: block; font-size: 11.5px; font-weight: 700; color: var(--muted); }
        .fact-value { font-size: 14px; font-weight: 700; color: var(--ink); }
        .chip { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 800; }
        .chip-green { background: #dcfce7; color: #166534; }
        .chip-yellow { background: #fef3c7; color: #92400e; }
        .chip-red { background: #fee2e2; color: #b91c1c; }
        .chip-gray { background: #eef2f6; color: #475569; }
        .section-soap { margin-bottom: 22px; break-inside: avoid-page; }
        .soap-title {
            display: flex; align-items: center; gap: 10px; margin-bottom: 10px; padding: 9px 14px;
            border-left: 5px solid var(--blue); border-radius: 8px; background: var(--tint);
            font-size: 14px; font-weight: 800; color: var(--deep);
        }
        .soap-body { padding: 0 4px; font-size: 13.5px; }
        .soap-body p { margin: 0 0 8px; }
        .soap-body ul { margin: 0 0 10px; padding-left: 20px; }
        .sub-label { margin: 12px 0 6px; font-weight: 800; font-size: 13px; color: var(--deep); }
        .note { font-size: 12px; color: var(--muted); margin-top: 4px; }
        .danger { color: #b91c1c; font-weight: 700; }
        .block {
            margin-bottom: 10px; padding: 11px 15px; border: 1px solid var(--line);
            border-left: 4px solid var(--accent); border-radius: 10px; background: #fbfdfe;
        }
        .block-alert { border-left-color: #e08a2d; }
        .block-facility { background: var(--tint); border-left-color: var(--blue); }
        .facility-name { font-size: 15px; font-weight: 800; color: var(--deep); }
        .btn-link {
            display: inline-block; margin-top: 8px; padding: 6px 12px; border-radius: 8px;
            background: var(--blue); color: #fff; font-size: 12px; font-weight: 700; text-decoration: none;
        }
        table.data { width: 100%; border-collapse: separate; border-spacing: 0; margin-bottom: 12px; font-size: 12px; overflow: hidden; border: 1px solid var(--line); border-radius: 10px; }
        table.data th { padding: 8px 10px; text-align: left; background: var(--tint); color: var(--deep); font-weight: 800; border-bottom: 1px solid var(--line); }
        table.data td { padding: 7px 10px; border-bottom: 1px solid #eaf0f4; }
        table.data tr:last-child td { border-bottom: 0; }
        .timeline-entry { margin-bottom: 12px; padding: 12px 16px; border: 1px solid var(--line); border-radius: 12px; }
        .timeline-date { font-size: 12px; font-weight: 800; color: var(--blue); margin-bottom: 6px; }
        .timeline-entry p { margin: 0 0 6px; font-size: 13px; }
        .fact-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 8px 0 12px; }
        .fact { padding: 8px 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--tint); }
        .qa { margin: 0 0 10px; padding-left: 20px; }
        .qa li { margin-bottom: 8px; }
        .qa-q { font-weight: 700; }
        .qa-a { margin-top: 2px; padding: 5px 10px; border-radius: 8px; background: var(--tint); }
        .plain { margin: 8px 0; padding: 10px 14px; border-radius: 10px; background: var(--tint); }
        .plain p { margin: 6px 0; }
        .exam-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 4px; }
        .footer {
            display: flex; justify-content: space-between; align-items: center; gap: 16px;
            margin-top: 28px; padding-top: 16px; border-top: 1px solid var(--line); font-size: 11px; color: var(--muted);
        }
        .footer code { padding: 2px 5px; border-radius: 4px; background: var(--tint); word-break: break-all; }
        @media (max-width: 640px) {
            body { padding: 10px; }
            .doc-body, .header { padding-left: 18px; padding-right: 18px; }
            .header, .footer { flex-direction: column; align-items: flex-start; }
            .header-meta { text-align: left; }
            .meta-box, .fact-grid { grid-template-columns: 1fr; }
        }
        @media print {
            body { background: #fff; padding: 0; }
            .document-container { box-shadow: none; border: none; border-radius: 0; }
            .no-print { display: none; }
        }
    </style>"""
