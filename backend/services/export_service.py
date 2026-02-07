import io
from datetime import datetime
from flask import send_file, abort
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.pagesizes import A4
from docx import Document
from pptx import Presentation

from models import Insight, Transcript, Meeting


# =========================
# INTERNAL HELPERS
# =========================

INSIGHT_ORDER = {
    "summary": 0,
    "action_item": 1,
    "decision": 2,
    "risk": 3,
}

def _get_insights(meeting: Meeting):
    """
    HARD export gate:
    - export ONLY when insights_status == ready
    - never guess, never auto-generate here
    """

    if meeting.insights_status != "ready":
        abort(400, "Insights are not ready for export")

    insights = (
        Insight.query
        .filter_by(meeting_id=meeting.id)
        .all()
    )

    if not insights:
        abort(400, "Insights missing despite ready status")

    insights.sort(key=lambda i: INSIGHT_ORDER.get(i.type, 99))
    return insights


# =========================
# EXPORT PDF
# =========================

def export_pdf(meeting):
    from reportlab.lib import colors
    from reportlab.lib.styles import ParagraphStyle

    insights = _get_insights(meeting)

    buffer = io.BytesIO()
    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        "TitleStyle",
        parent=styles["Title"],
        fontSize=24,
        spaceAfter=20,
        textColor=colors.HexColor("#2ecc71"),
    )
    heading_style = ParagraphStyle(
        "HeadingStyle",
        parent=styles["Heading2"],
        fontSize=16,
        spaceBefore=15,
        spaceAfter=10,
        textColor=colors.HexColor("#34495e"),
    )
    body_style = ParagraphStyle(
        "BodyStyle",
        parent=styles["Normal"],
        fontSize=11,
        leading=14,
        spaceAfter=8,
    )
    meta_style = ParagraphStyle(
        "MetaStyle",
        parent=styles["Normal"],
        fontSize=10,
        textColor=colors.grey,
    )

    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=50,
        leftMargin=50,
        topMargin=50,
        bottomMargin=50,
    )

    story = []

    story.append(Paragraph(meeting.title, title_style))
    story.append(
        Paragraph(
            f"Date: {meeting.started_at.strftime('%Y-%m-%d %H:%M:%S') if meeting.started_at else 'N/A'}",
            meta_style,
        )
    )

    if meeting.duration:
        story.append(
            Paragraph(
                f"Duration: {meeting.duration // 60}m {meeting.duration % 60}s",
                meta_style,
            )
        )

    story.append(Spacer(1, 20))

    for insight in insights:
        story.append(
            Paragraph(insight.type.replace("_", " ").upper(), heading_style)
        )
        story.append(Paragraph(insight.content, body_style))
        story.append(Spacer(1, 5))

    transcripts = (
        Transcript.query
        .filter_by(meeting_id=meeting.id)
        .order_by(Transcript.timestamp.asc())
        .all()
    )

    if transcripts:
        story.append(Spacer(1, 30))
        story.append(Paragraph("MEETING TRANSCRIPT", heading_style))
        story.append(Spacer(1, 10))

        for t in transcripts:
            ts = t.timestamp.strftime("%H:%M:%S")
            story.append(
                Paragraph(f"<b>[{ts}] {t.speaker}:</b> {t.text}", body_style)
            )

    doc.build(story)
    buffer.seek(0)

    filename = f"Insights_{meeting.title.replace(' ', '_')}_{datetime.utcnow().strftime('%m%d_%H%M')}.pdf"

    return send_file(
        buffer,
        as_attachment=True,
        download_name=filename,
        mimetype="application/pdf",
    )


# =========================
# EXPORT WORD
# =========================

def export_word(meeting):
    insights = _get_insights(meeting)

    document = Document()
    document.add_heading(meeting.title, level=0)

    p = document.add_paragraph()
    p.add_run(
        f"Date: {meeting.started_at.strftime('%Y-%m-%d') if meeting.started_at else 'N/A'}"
    ).italic = True

    if meeting.duration:
        p.add_run(
            f"  |  Duration: {meeting.duration // 60}m {meeting.duration % 60}s"
        ).italic = True

    for insight in insights:
        document.add_heading(
            insight.type.replace("_", " ").upper(), level=1
        )
        document.add_paragraph(insight.content)

    transcripts = (
        Transcript.query
        .filter_by(meeting_id=meeting.id)
        .order_by(Transcript.timestamp.asc())
        .all()
    )

    if transcripts:
        document.add_page_break()
        document.add_heading("MEETING TRANSCRIPT", level=1)

        for t in transcripts:
            p = document.add_paragraph(style="No Spacing")
            p.add_run(
                f"[{t.timestamp.strftime('%H:%M:%S')}] {t.speaker}: "
            ).bold = True
            p.add_run(t.text)

    buffer = io.BytesIO()
    document.save(buffer)
    buffer.seek(0)

    filename = f"Insights_{meeting.title.replace(' ', '_')}.docx"

    return send_file(
        buffer,
        as_attachment=True,
        download_name=filename,
        mimetype="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )


# =========================
# EXPORT PPT
# =========================

def export_ppt(meeting):
    insights = _get_insights(meeting)

    prs = Presentation()

    title_slide = prs.slides.add_slide(prs.slide_layouts[0])
    title_slide.shapes.title.text = meeting.title

    for insight in insights:
        slide = prs.slides.add_slide(prs.slide_layouts[1])
        slide.shapes.title.text = insight.type.replace("_", " ").upper()
        slide.placeholders[1].text = insight.content

    buffer = io.BytesIO()
    prs.save(buffer)
    buffer.seek(0)

    filename = f"Insights_{meeting.title.replace(' ', '_')}.pptx"

    return send_file(
        buffer,
        as_attachment=True,
        download_name=filename,
        mimetype="application/vnd.openxmlformats-officedocument.presentationml.presentation",
    )
