import '../entities/screening_entities.dart';
import '../repositories/i_screening_repository.dart';

class GetScreeningModulesUseCase {
  final IScreeningRepository repository;

  GetScreeningModulesUseCase({required this.repository});

  Future<List<ScreeningModuleEntity>> execute() {
    return repository.getModules();
  }
}
