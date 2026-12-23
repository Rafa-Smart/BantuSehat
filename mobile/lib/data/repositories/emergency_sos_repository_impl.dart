import '../../domain/entities/emergency_ice_profile_entity.dart';
import '../../domain/repositories/i_emergency_sos_repository.dart';
import '../datasources/local_emergency_datasource.dart';
import '../services/android_emergency_service.dart';

class EmergencySosRepositoryImpl implements IEmergencySosRepository {
  final LocalEmergencyDataSource _dataSource;
  final AndroidEmergencyService _service;

  EmergencySosRepositoryImpl({
    LocalEmergencyDataSource? dataSource,
    AndroidEmergencyService? service,
    String? patientId,
  }) : _dataSource =
           dataSource ?? LocalEmergencyDataSource(patientId: patientId),
       _service = service ?? const AndroidEmergencyService();

  @override
  Future<EmergencyIceProfile> getProfile() => _dataSource.getProfile();

  @override
  Future<void> saveProfile(EmergencyIceProfile profile) =>
      _dataSource.saveProfile(profile);

  @override
  Future<bool> dialEmergency119() => _service.dialEmergency119();
}
