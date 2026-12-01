import 'dart:io';
import 'dart:typed_data';

abstract interface class ICommunityRepository {
  Future<List<Map<String, dynamic>>> posts({bool authenticated = false});
  Future<List<Map<String, dynamic>>> doctors({bool authenticated = false});
  Future<void> followDoctor(String doctorId, {required bool follow});
  Future<Map<String, dynamic>> me();
  Future<void> updateProfile(String name, String bio);
  Future<List<Map<String, dynamic>>> slots(String doctorId);
  Future<List<Map<String, dynamic>>> appointments();
  Future<Map<String, dynamic>> appointmentDetail(String appointmentId);
  Future<Map<String, dynamic>> joinAppointment(String appointmentId);
  Future<List<Map<String, dynamic>>> applications();
  Future<List<Map<String, dynamic>>> reports();
  Future<Map<String, dynamic>> publish(
    String caption, {
    bool anonymous = false,
  });
  Future<void> uploadPhoto(String postId, File file);
  Future<void> editPost(String postId, String caption);
  Future<void> deletePost(String postId);
  Future<void> uploadDoctorProof(File file);
  Future<Uint8List> doctorProof(String doctorId);
  Future<void> book(String slotId, {String note = ''});
  Future<void> saveAppointmentNote(String appointmentId, String doctorNote);
  Future<void> applyDoctor(String specialty, String license);
  Future<void> createSlot(DateTime time);
  Future<void> closeSlot(String id);
  Future<void> act(String id, String action);
  Future<void> reviewDoctor(String id, bool approved, String note);
  Future<void> reviewReport(String id, bool hide);
  Future<List<Map<String, dynamic>>> comments(String postId);
  Future<void> comment(String postId, String body);
  Future<void> like(String postId);
  Future<void> report(String postId, String reason);
}
