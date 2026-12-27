from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, File, Query, Response, UploadFile

from app.application.services.community_service import CommunityService
from app.application.services.consultation_video_service import ConsultationVideoService
from app.presentation.dependencies import get_consultation_video_service
from app.presentation.patient_security import get_current_user_id
from .shared import (
    AppointmentAction,
    AppointmentNoteInput,
    PatientNoteSavedInput,
    BookingInput,
    DoctorInput,
    DoctorStatusInput,
    ReportReviewInput,
    ReviewInput,
    BulkSlotInput,
    SlotInput,
    clean_image,
    service,
    translate,
)

router = APIRouter()

@router.post("/doctor/apply")
async def apply_doctor(payload: DoctorInput, user_id: str = Depends(get_current_user_id),
                       use_case: CommunityService = Depends(service)):
    try:
        return await use_case.apply_doctor(
            user_id, payload.specialty, payload.license_reference,
            profession_type=payload.profession_type, legal_name=payload.legal_name,
        )
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/doctor/proof")
async def upload_doctor_proof(photo: UploadFile = File(...),
                              user_id: str = Depends(get_current_user_id),
                              use_case: CommunityService = Depends(service)):
    try:
        image_bytes = await clean_image(photo)
        await use_case.upload_doctor_proof(user_id, image_bytes)
        return {"uploaded": True}
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/admin/applications/{doctor_id}/proof")
async def view_doctor_proof(doctor_id: UUID, user_id: str = Depends(get_current_user_id),
                            use_case: CommunityService = Depends(service)):
    try:
        image_bytes = await use_case.doctor_proof(user_id, doctor_id)
        return Response(image_bytes, media_type="image/jpeg", headers={"Cache-Control": "no-store"})
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/admin/applications")
async def applications(user_id: str = Depends(get_current_user_id),
                       use_case: CommunityService = Depends(service)):
    try:
        return await use_case.doctor_applications(user_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/admin/applications/{doctor_id}/review")
async def review_doctor(doctor_id: UUID, payload: ReviewInput,
                        user_id: str = Depends(get_current_user_id),
                        use_case: CommunityService = Depends(service)):
    try:
        return await use_case.review_doctor(user_id, doctor_id, payload.approved, payload.note)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/admin/reports")
async def reports(user_id: str = Depends(get_current_user_id),
                  use_case: CommunityService = Depends(service)):
    try:
        return await use_case.reports(user_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/admin/usage")
async def usage(user_id: str = Depends(get_current_user_id),
                use_case: CommunityService = Depends(service)):
    try:
        return await use_case.usage(user_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/admin/reports/{report_id}/review")
async def review_report(report_id: UUID, payload: ReportReviewInput,
                        user_id: str = Depends(get_current_user_id),
                        use_case: CommunityService = Depends(service)):
    try:
        await use_case.review_report(user_id, report_id, payload.hide)
        return {"reviewed": True}
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/admin/doctors")
async def admin_doctors(user_id: str = Depends(get_current_user_id),
                        use_case: CommunityService = Depends(service)):
    try:
        return await use_case.list_admin_doctors(user_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/admin/doctors/{doctor_id}/status")
async def set_doctor_status(doctor_id: UUID, payload: DoctorStatusInput,
                            user_id: str = Depends(get_current_user_id),
                            use_case: CommunityService = Depends(service)):
    try:
        return await use_case.set_doctor_status(user_id, doctor_id, payload.suspended, payload.note)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/admin/comment-reports")
async def comment_reports(user_id: str = Depends(get_current_user_id),
                          use_case: CommunityService = Depends(service)):
    try:
        return await use_case.comment_reports(user_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/admin/comment-reports/{report_id}/review")
async def review_comment_report(report_id: UUID, payload: ReportReviewInput,
                                user_id: str = Depends(get_current_user_id),
                                use_case: CommunityService = Depends(service)):
    try:
        await use_case.review_comment_report(user_id, report_id, payload.hide)
        return {"reviewed": True}
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/admin/audit")
async def admin_audit(limit: int = Query(25, ge=1, le=100),
                      user_id: str = Depends(get_current_user_id),
                      use_case: CommunityService = Depends(service)):
    try:
        return await use_case.list_audit_logs(user_id, limit)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/doctors/{doctor_id}/slots")
async def slots(doctor_id: UUID, use_case: CommunityService = Depends(service)):
    try:
        return await use_case.slots(doctor_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/doctor/slots", status_code=201)
async def create_slot(payload: SlotInput, user_id: str = Depends(get_current_user_id),
                      use_case: CommunityService = Depends(service)):
    try:
        return await use_case.create_slot(
            user_id, payload.starts_at, duration_minutes=payload.duration_minutes,
            kind=payload.kind, location=payload.location,
        )
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/doctor/slots/bulk", status_code=201)
async def create_slots(payload: BulkSlotInput, user_id: str = Depends(get_current_user_id),
                       use_case: CommunityService = Depends(service)):
    try:
        return await use_case.create_slots(
            user_id, payload.starts_at, duration_minutes=payload.duration_minutes,
            kind=payload.kind, location=payload.location,
        )
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/doctor/slots")
async def my_slots(user_id: str = Depends(get_current_user_id),
                   use_case: CommunityService = Depends(service)):
    try:
        return await use_case.my_slots(user_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.patch("/doctor/slots/{slot_id}")
async def update_slot(slot_id: UUID, payload: SlotInput, user_id: str = Depends(get_current_user_id),
                      use_case: CommunityService = Depends(service)):
    try:
        return await use_case.update_slot(
            user_id, slot_id, payload.starts_at, duration_minutes=payload.duration_minutes,
            kind=payload.kind, location=payload.location,
        )
    except Exception as exc:
        raise translate(exc) from exc


@router.delete("/doctor/slots/{slot_id}")
async def close_slot(slot_id: UUID, user_id: str = Depends(get_current_user_id),
                     use_case: CommunityService = Depends(service)):
    try:
        await use_case.close_slot(user_id, slot_id)
        return {"closed": True}
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/appointments", status_code=201)
async def book(payload: BookingInput, user_id: str = Depends(get_current_user_id),
               use_case: CommunityService = Depends(service)):
    try:
        return await use_case.book(user_id, payload.slot_id, payload.note)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/appointments")
async def appointments(user_id: str = Depends(get_current_user_id),
                       use_case: CommunityService = Depends(service)):
    try:
        return await use_case.appointments(user_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/appointments/{appointment_id}")
async def appointment_detail(appointment_id: UUID,
                             user_id: str = Depends(get_current_user_id),
                             use_case: CommunityService = Depends(service)):
    try:
        return await use_case.appointment_detail(user_id, appointment_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/appointments/{appointment_id}/action")
async def appointment_action(appointment_id: UUID, payload: AppointmentAction, background_tasks: BackgroundTasks,
                             user_id: str = Depends(get_current_user_id),
                             use_case: CommunityService = Depends(service),
                             video: ConsultationVideoService = Depends(get_consultation_video_service)):
    try:
        appointment = await use_case.change_appointment(user_id, appointment_id, payload.action)
        if payload.action == "complete":
            background_tasks.add_task(video.close_completed_room, appointment_id, appointment)
        return appointment
    except Exception as exc:
        raise translate(exc) from exc


@router.patch("/appointments/{appointment_id}/note")
async def save_appointment_note(appointment_id: UUID, payload: AppointmentNoteInput,
                                user_id: str = Depends(get_current_user_id),
                                use_case: CommunityService = Depends(service)):
    try:
        return await use_case.save_appointment_note(
            user_id, appointment_id, payload.doctor_note, payload.share_with_patient)
    except Exception as exc:
        raise translate(exc) from exc


@router.patch("/appointments/{appointment_id}/note-saved")
async def save_note_for_patient(appointment_id: UUID, payload: PatientNoteSavedInput,
                                user_id: str = Depends(get_current_user_id),
                                use_case: CommunityService = Depends(service)):
    try:
        return await use_case.save_note_for_patient(user_id, appointment_id, payload.saved)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/appointments/{appointment_id}/join")
async def join_appointment(appointment_id: UUID, user_id: str = Depends(get_current_user_id),
                           video: ConsultationVideoService = Depends(get_consultation_video_service)):
    try:
        return await video.join_credentials(user_id, appointment_id)
    except Exception as exc:
        raise translate(exc) from exc
