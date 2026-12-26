import Flutter
import Security
import UIKit
import UserNotifications

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
    let registrar = engineBridge.pluginRegistry.registrar(forPlugin: "HealtySecureAuthStorage")
    let channel = FlutterMethodChannel(
      name: "id.healty.mobile/auth_secure_storage",
      binaryMessenger: registrar.messenger()
    )
    channel.setMethodCallHandler { [weak self] call, result in
      self?.handleSecureStorageCall(call, result: result)
    }

    let emergencyRegistrar = engineBridge.pluginRegistry.registrar(forPlugin: "HealtyEmergencyStorage")
    let emergencyChannel = FlutterMethodChannel(
      name: "id.healty.mobile/emergency",
      binaryMessenger: emergencyRegistrar.messenger()
    )
    emergencyChannel.setMethodCallHandler { [weak self] call, result in
      self?.handleEmergencyCall(call, result: result)
    }

    let remindersRegistrar = engineBridge.pluginRegistry.registrar(forPlugin: "HealtyReminderNotifications")
    let remindersChannel = FlutterMethodChannel(
      name: "id.healty.mobile/reminders",
      binaryMessenger: remindersRegistrar.messenger()
    )
    remindersChannel.setMethodCallHandler { call, result in
      self.handleReminderCall(call, result: result)
    }
  }

  private func handleReminderCall(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    let arguments = call.arguments as? [String: Any] ?? [:]
    switch call.method {
    case "requestNotificationPermission":
      UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { granted, error in
        DispatchQueue.main.async { result(error == nil && granted) }
      }
    case "scheduleExactAlarm":
      guard
        let identifier = arguments["reminderId"] as? String,
        let title = arguments["title"] as? String,
        let time = arguments["time"] as? String,
        let message = arguments["message"] as? String,
        let parts = Self.parseReminderTime(time)
      else {
        result(false)
        return
      }
      let content = UNMutableNotificationContent()
      content.title = title
      content.body = message
      content.sound = .default
      guard
        let startText = arguments["startDate"] as? String,
        let startDate = Self.parseReminderDate(startText)
      else {
        result(false)
        return
      }
      let endDateText = arguments["endDate"] as? String ?? ""
      if endDateText.isEmpty {
        guard Calendar.current.startOfDay(for: startDate) <= Calendar.current.startOfDay(for: Date()) else {
          result(false)
          return
        }
        var components = DateComponents()
        components.hour = parts.hour
        components.minute = parts.minute
        let trigger = UNCalendarNotificationTrigger(dateMatching: components, repeats: true)
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: identifier, content: content, trigger: trigger)) { error in
          DispatchQueue.main.async { result(error == nil) }
        }
        return
      }
      guard let endDate = Self.parseReminderDate(endDateText) else {
        result(false)
        return
      }
      var day = Calendar.current.startOfDay(for: max(startDate, Date()))
      let lastDay = Calendar.current.startOfDay(for: endDate)
      var requests: [UNNotificationRequest] = []
      while day <= lastDay {
        guard let fireDate = Calendar.current.date(bySettingHour: parts.hour, minute: parts.minute, second: 0, of: day) else {
          result(false)
          return
        }
        if fireDate > Date() {
          let trigger = UNCalendarNotificationTrigger(
            dateMatching: Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: fireDate),
            repeats: false
          )
          let request = UNNotificationRequest(
            identifier: "\(identifier)_\(Self.reminderDayFormatter.string(from: day))",
            content: content,
            trigger: trigger
          )
          requests.append(request)
        }
        guard let next = Calendar.current.date(byAdding: .day, value: 1, to: day) else { break }
        day = next
      }
      guard !requests.isEmpty else {
        result(false)
        return
      }
      UNUserNotificationCenter.current().getPendingNotificationRequests { pending in
        let replacingIds = pending.map(\.identifier).filter { $0 == identifier || $0.hasPrefix("\(identifier)_") }
        guard pending.count - replacingIds.count + requests.count <= 64 else {
          DispatchQueue.main.async { result(false) }
          return
        }
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: replacingIds)
        let group = DispatchGroup()
        let errorLock = NSLock()
        var failed = false
        for request in requests {
          group.enter()
          UNUserNotificationCenter.current().add(request) { error in
            if error != nil {
              errorLock.lock()
              failed = true
              errorLock.unlock()
            }
            group.leave()
          }
        }
        group.notify(queue: .main) {
          if failed {
            UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: requests.map(\.identifier))
          }
          result(!failed)
        }
      }
    case "cancelAlarm":
      let identifier = arguments["reminderId"] as? String ?? ""
      UNUserNotificationCenter.current().getPendingNotificationRequests { pending in
        let ids = pending.map(\.identifier).filter { $0 == identifier || $0.hasPrefix("\(identifier)_") }
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ids)
        DispatchQueue.main.async { result(true) }
      }
    case "showNotification":
      let content = UNMutableNotificationContent()
      content.title = arguments["title"] as? String ?? "Pengingat HEALTY"
      content.body = arguments["message"] as? String ?? ""
      content.sound = .default
      let id = arguments["reminderId"] as? String ?? UUID().uuidString
      UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: id, content: content, trigger: nil)) { error in
        DispatchQueue.main.async { result(error == nil) }
      }
    case "updateWidget":
      result(false)
    case "checkOpenRemindersAction":
      result(false)
    default:
      result(FlutterMethodNotImplemented)
    }
  }

  private static let reminderDayFormatter: DateFormatter = {
    let formatter = DateFormatter()
    formatter.calendar = Calendar(identifier: .gregorian)
    formatter.locale = Locale(identifier: "en_US_POSIX")
    formatter.dateFormat = "yyyy-MM-dd"
    return formatter
  }()

  private static func parseReminderDate(_ value: String) -> Date? {
    let formatter = DateFormatter()
    formatter.calendar = Calendar(identifier: .gregorian)
    formatter.locale = Locale(identifier: "en_US_POSIX")
    formatter.timeZone = .current
    formatter.dateFormat = "yyyy-MM-dd"
    return formatter.date(from: value)
  }

  private static func parseReminderTime(_ value: String) -> (hour: Int, minute: Int)? {
    let parts = value.split(separator: ":")
    guard parts.count == 2, let hour = Int(parts[0]), let minute = Int(parts[1]),
          (0...23).contains(hour), (0...59).contains(minute) else { return nil }
    return (hour, minute)
  }

  private func handleEmergencyCall(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    switch call.method {
    case "checkEmergencyAction":
      result(false)
    case "dialEmergency119":
      guard let url = URL(string: "tel://119") else {
        result(false)
        return
      }
      UIApplication.shared.open(url, options: [:]) { opened in result(opened) }
    case "getIceProfile":
      var query = iceProfileKeychainQuery
      query[kSecReturnData as String] = true
      query[kSecMatchLimit as String] = kSecMatchLimitOne
      var item: CFTypeRef?
      let status = SecItemCopyMatching(query as CFDictionary, &item)
      if status == errSecItemNotFound {
        result(nil)
      } else if status == errSecSuccess, let data = item as? Data,
                let json = String(data: data, encoding: .utf8) {
        result(json)
      } else {
        result(FlutterError(code: "ice_profile_read_failed", message: "Data ICE tidak dapat dibuka dengan aman.", details: nil))
      }
    case "saveIceProfile":
      guard let arguments = call.arguments as? [String: Any],
            let json = arguments["profileJson"] as? String, !json.isEmpty else {
        result(FlutterError(code: "invalid_profile", message: "Profil ICE kosong.", details: nil))
        return
      }
      let data = Data(json.utf8)
      let updateStatus = SecItemUpdate(
        iceProfileKeychainQuery as CFDictionary,
        [kSecValueData as String: data] as CFDictionary
      )
      if updateStatus == errSecSuccess {
        result(true)
        return
      }
      guard updateStatus == errSecItemNotFound else {
        result(FlutterError(code: "ice_profile_write_failed", message: "Profil ICE tidak dapat diperbarui dengan aman.", details: nil))
        return
      }
      var query = iceProfileKeychainQuery
      query[kSecValueData as String] = data
      query[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
      let status = SecItemAdd(query as CFDictionary, nil)
      if status == errSecSuccess {
        result(true)
      } else {
        result(FlutterError(code: "ice_profile_write_failed", message: "Profil ICE tidak dapat disimpan dengan aman.", details: nil))
      }
    default:
      result(FlutterMethodNotImplemented)
    }
  }

  private var iceProfileKeychainQuery: [String: Any] {
    [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: "id.healty.mobile.emergency.profile",
      kSecAttrAccount as String: "ice_profile",
    ]
  }

  private func handleSecureStorageCall(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    guard
      let arguments = call.arguments as? [String: Any],
      let key = arguments["key"] as? String,
      ["access_token", "refresh_token", "expires_at_ms", "healty_account_vault_v1", "healty_app_lock_v1"].contains(key)
    else {
      result(FlutterError(code: "invalid_key", message: "Invalid secure storage key", details: nil))
      return
    }

    var query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: "id.healty.mobile.auth.session",
      kSecAttrAccount as String: key,
    ]

    switch call.method {
    case "read":
      query[kSecReturnData as String] = true
      query[kSecMatchLimit as String] = kSecMatchLimitOne
      var item: CFTypeRef?
      let status = SecItemCopyMatching(query as CFDictionary, &item)
      if status == errSecItemNotFound {
        result(nil)
      } else if status == errSecSuccess, let data = item as? Data,
                let value = String(data: data, encoding: .utf8) {
        result(value)
      } else {
        result(FlutterError(code: "secure_storage_failed", message: "Secure session storage is unavailable", details: nil))
      }
    case "write":
      guard let value = arguments["value"] as? String else {
        result(FlutterError(code: "invalid_value", message: "Missing secure storage value", details: nil))
        return
      }
      let deleteStatus = SecItemDelete(query as CFDictionary)
      guard deleteStatus == errSecSuccess || deleteStatus == errSecItemNotFound else {
        result(FlutterError(code: "storage_write_failed", message: "Could not update secure session", details: nil))
        return
      }
      query[kSecValueData as String] = Data(value.utf8)
      query[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
      let status = SecItemAdd(query as CFDictionary, nil)
      if status == errSecSuccess {
        result(nil)
      } else {
        result(FlutterError(code: "storage_write_failed", message: "Could not persist secure session", details: nil))
      }
    case "delete":
      let status = SecItemDelete(query as CFDictionary)
      if status == errSecSuccess || status == errSecItemNotFound {
        result(nil)
      } else {
        result(FlutterError(code: "storage_delete_failed", message: "Could not clear secure session", details: nil))
      }
    default:
      result(FlutterMethodNotImplemented)
    }
  }
}
