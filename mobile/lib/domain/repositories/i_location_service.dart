import '../entities/user_location.dart';

abstract interface class ILocationService {
  Future<UserLocation> getCurrent();
}
