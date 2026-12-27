import FirebaseAuth
import FirebaseCore
import FirebaseFirestore
import GoogleSignIn
import Observation
import UIKit

/// Optional Google sign-in that links this phone with the website. Nothing is sent before sign-in.
/// Only the latest BPM, workout state and rest leave the phone. No Health history.
@MainActor @Observable
final class Cloud {
  private(set) var email: String?
  private(set) var mac: MacState?
  private(set) var problem: String?
  private(set) var busy = false
  /// The Firebase settings file stays out of the repository.
  let available = Bundle.main.url(forResource: "GoogleService-Info", withExtension: "plist") != nil

  private var workout: Workout?
  private var user: String?
  private var listeners: [ListenerRegistration] = []
  private var loop: Task<Void, Never>?
  private var outbox = Outbox()
  private var local = RestLink()
  private var restAt = 0
  private var start = 0
  private var sending = false

  func open(_ workout: Workout) {
    guard available, self.workout == nil else { return }
    self.workout = workout
    FirebaseApp.configure()
    let settings = FirestoreSettings()
    settings.cacheSettings = MemoryCacheSettings()  // Heart rates are never cached on disk.
    Firestore.firestore().settings = settings
    _ = Auth.auth().addStateDidChangeListener { [weak self] _, who in
      let id = who?.uid, email = who?.email
      Task { @MainActor in self?.changed(id, email) }
    }
  }

  func signIn() async {
    guard available, let client = FirebaseApp.app()?.options.clientID,
      let window = UIApplication.shared.connectedScenes.compactMap({ ($0 as? UIWindowScene)?.keyWindow }).first,
      let root = window.rootViewController
    else { return }
    busy = true
    problem = nil
    defer { busy = false }
    do {
      GIDSignIn.sharedInstance.configuration = GIDConfiguration(clientID: client)
      let user = try await GIDSignIn.sharedInstance.signIn(withPresenting: root).user
      guard let id = user.idToken?.tokenString else { throw CancellationError() }
      _ = try await Auth.auth().signIn(
        with: GoogleAuthProvider.credential(withIDToken: id, accessToken: user.accessToken.tokenString))
    } catch let error as NSError where error.domain == kGIDSignInErrorDomain && error.code == GIDSignInError.canceled.rawValue {
      problem = "ยกเลิกการเข้าสู่ระบบ"
    } catch { problem = "เข้าสู่ระบบไม่ได้: \(error.localizedDescription)" }
  }

  func signOut() {
    GIDSignIn.sharedInstance.signOut()
    do { try Auth.auth().signOut() } catch { problem = "ออกจากระบบไม่ได้: \(error.localizedDescription)" }
  }

  func wipe() async {
    guard let id = user else { return }
    busy = true
    problem = nil
    loop?.cancel()  // Nothing may be written again behind the delete.
    let batch = Firestore.firestore().batch()
    for part in ["phone", "mac", "rest"] { batch.deleteDocument(place(part, id)) }
    // Offline, a delete would wait forever.
    let done = await withCheckedContinuation { (next: CheckedContinuation<Bool, Never>) in
      let once = Once(next)
      batch.commit { once.finish($0 == nil) }
      DispatchQueue.main.asyncAfter(deadline: .now() + 10) { once.finish(false) }
    }
    busy = false
    if done {
      signOut()
    } else {
      problem = "ยังลบไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่"
      run()
    }
  }

  private func place(_ part: String, _ id: String) -> DocumentReference {
    Firestore.firestore().document("users/\(id)/live/\(part)")
  }

  private func changed(_ id: String?, _ email: String?) {
    listeners.forEach { $0.remove() }
    listeners = []
    loop?.cancel()
    user = id
    self.email = email
    mac = nil; restAt = 0; start = 0; sending = false
    outbox = Outbox(); local = RestLink()
    guard let id else { return }
    for part in ["mac", "rest"] {
      listeners.append(place(part, id).addSnapshotListener { [weak self] snapshot, error in
        let data = snapshot?.data() ?? [:], failed = error != nil
        Task { @MainActor in
          guard let self, self.user == id else { return }
          if failed { self.problem = "ซิงก์ไม่ได้ ลองออกจากระบบแล้วเข้าใหม่" } else { self.receive(part, data) }
        }
      })
    }
    run()
  }

  private func receive(_ part: String, _ data: [String: Any]) {
    if part == "mac" { mac = MacState(data); return }
    guard data["by"] as? String == "mac", let end = data["end"] as? Int, let at = data["at"] as? Int, at > restAt else { return }
    restAt = at
    let now = HealthExport.ms(.now)
    // Old news, or a workout that is not running here.
    guard end == 0 ? now - at <= 10000 : end > now, let workout, workout.phase == .running else { return }
    local.adopt(end)
    workout.macRest(until: end == 0 ? nil : Date(timeIntervalSince1970: Double(end) / 1000))
  }

  private func run() {
    loop = Task { [weak self] in
      while !Task.isCancelled {
        self?.send()
        try? await Task.sleep(for: .milliseconds(500))
      }
    }
  }

  private func send() {
    guard let workout, let id = user else { return }
    let now = Date.now, at = HealthExport.ms(now)
    let phase = switch workout.phase {
    case .running: "running"
    case .paused: "paused"
    default: "idle"
    }
    let active = phase != "idle", beat = active ? workout.beats.last : nil
    let began = active ? at - Int(workout.elapsed * 1000) : 0
    if abs(began - start) > 1500 { start = began }  // Ignore clock jitter.
    let bpm = beat.flatMap { (20...260).contains($0.bpm) ? $0.bpm : nil }
    let state: [String: Any] = [
      "bpm": bpm ?? NSNull(), "measured": beat.map { HealthExport.ms($0.at) } ?? NSNull(),
      "phase": phase, "sets": min(workout.sets, 999), "start": start, "at": at,
    ]
    let key = "\(bpm ?? 0) \(beat?.at.timeIntervalSince1970 ?? 0) \(phase) \(workout.sets) \(start)"
    // One state at a time, so nothing piles up while offline.
    if !sending, outbox.due(key, active: active, now: now) {
      sending = true
      write("phone", id, state) { $0.sending = false }
    }
    let end: Int? = workout.phase == .paused ? nil : workout.rest.map { HealthExport.ms($0.end) } ?? 0
    if let news = local.step(end, now: at) { write("rest", id, ["end": news, "by": "phone", "at": at]) }
  }

  private func write(_ part: String, _ id: String, _ value: [String: Any], then: (@MainActor (Cloud) -> Void)? = nil) {
    place(part, id).setData(value) { [weak self] error in
      let failed = error != nil
      Task { @MainActor in
        guard let self, self.user == id else { return }
        if failed { self.problem = "ส่งข้อมูลไม่ได้ ลองออกจากระบบแล้วเข้าใหม่" }
        then?(self)
      }
    }
  }
}

/// Resumes one continuation once. Both callers run on the main queue.
private final class Once: @unchecked Sendable {
  private var next: CheckedContinuation<Bool, Never>?
  init(_ next: CheckedContinuation<Bool, Never>) { self.next = next }
  func finish(_ value: Bool) {
    next?.resume(returning: value)
    next = nil
  }
}
