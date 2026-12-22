import CoreLocation
import Foundation
import UIKit

enum Organ: String, CaseIterable, Identifiable {
    case leaf, fruit, stem, whole
    var id: String { rawValue }
    var label: String {
        switch self {
        case .leaf: return "Hoja"
        case .fruit: return "Fruto"
        case .stem: return "Tallo"
        case .whole: return "Planta"
        }
    }
    var guide: String {
        switch self {
        case .leaf: return "Centra una hoja con síntomas"
        case .fruit: return "Centra el fruto afectado"
        case .stem: return "Centra la zona del tallo"
        case .whole: return "Encuadra la planta completa"
        }
    }
}

struct Treatment: Codable, Hashable {
    struct Organic: Codable, Hashable {
        let title: String?
        let recipe: String?
        let dosageBackpack15L: String?
        let costEstimate: String?
        enum CodingKeys: String, CodingKey {
            case title, recipe
            case dosageBackpack15L = "dosage_backpack_15L"
            case costEstimate = "cost_estimate"
        }
    }
    struct Chemical: Codable, Hashable {
        let activeIngredient: String?
        let dosageBackpack15L: String?
        let coverageEstimate: String?
        let costEstimateFcfa: Double?
        enum CodingKeys: String, CodingKey {
            case activeIngredient = "active_ingredient"
            case dosageBackpack15L = "dosage_backpack_15L"
            case coverageEstimate = "coverage_estimate"
            case costEstimateFcfa = "cost_estimate_fcfa"
        }
    }
    struct Safety: Codable, Hashable {
        let phiDays: Int?
        let reiHours: Int?
        let ppeRequired: [String]?
        enum CodingKeys: String, CodingKey {
            case phiDays = "phi_days"
            case reiHours = "rei_hours"
            case ppeRequired = "ppe_required"
        }
    }
    let organicHome: Organic?
    let chemicalCommercial: Chemical?
    let safety: Safety?
    let culturalPractices: [String]?
    let biological: String?
    let chemical: String?
    let prevention: String?
    enum CodingKeys: String, CodingKey {
        case organicHome = "organic_home"
        case chemicalCommercial = "chemical_commercial"
        case safety
        case culturalPractices = "cultural_practices"
        case biological, chemical, prevention
    }
}

struct Diagnosis: Codable, Hashable {
    let cropDetected: String?
    let scientificName: String?
    let organAnalyzed: String?
    let isHealthy: Bool?
    let conditionDetected: String?
    let pathogenScientific: String?
    let pathogenCategory: String?
    let severityLevel: String?
    let severityPercentage: Double?
    let confidence: Double?
    let description: String?
    let symptoms: [String]?
    let treatments: Treatment?
    enum CodingKeys: String, CodingKey {
        case cropDetected = "crop_detected"
        case scientificName = "scientific_name"
        case organAnalyzed = "organ_analyzed"
        case isHealthy = "is_healthy"
        case conditionDetected = "condition_detected"
        case pathogenScientific = "pathogen_scientific"
        case pathogenCategory = "pathogen_category"
        case severityLevel = "severity_level"
        case severityPercentage = "severity_percentage"
        case confidence, description, symptoms, treatments
    }
    var severityLabel: String {
        switch (severityLevel ?? "").lowercased() {
        case "low", "leve": return "Leve"
        case "critical", "alta", "crítica", "critica": return "Crítica"
        default: return "Moderada"
        }
    }
    var confidencePercent: Int {
        guard let confidence else { return 0 }
        return Int((confidence <= 1 ? confidence * 100 : confidence).rounded())
    }
}

struct DiagnosisRecord: Codable, Identifiable, Hashable {
    var id: UUID = UUID()
    var date: Date = Date()
    var organ: String
    var province: String
    var diagnosis: Diagnosis
    var imageData: Data?
    var applied: Bool = false
}

struct ChatMessage: Codable, Identifiable, Hashable {
    var id: UUID = UUID()
    var role: String
    var content: String
    var date: Date = Date()
}

struct AppLanguage: Identifiable, Hashable {
    let code: String; let name: String; let country: String; let flag: String; let locale: String
    var id: String { code }
    static let all = [
        AppLanguage(code: "es", name: "Español", country: "Guinea Ecuatorial", flag: "🇬🇶", locale: "es-GQ"),
        AppLanguage(code: "fr", name: "Français", country: "Gabon", flag: "🇬🇦", locale: "fr-GA"),
        AppLanguage(code: "en", name: "English", country: "United Kingdom", flag: "🇬🇧", locale: "en-GB"),
        AppLanguage(code: "pt", name: "Português", country: "Portugal", flag: "🇵🇹", locale: "pt-PT"),
        AppLanguage(code: "de", name: "Deutsch", country: "Deutschland", flag: "🇩🇪", locale: "de-DE"),
        AppLanguage(code: "ru", name: "Русский", country: "Россия", flag: "🇷🇺", locale: "ru-RU"),
        AppLanguage(code: "zh", name: "中文", country: "中国", flag: "🇨🇳", locale: "zh-CN"),
    ]
}

@MainActor
final class AppState: NSObject, ObservableObject, CLLocationManagerDelegate {
    @Published var language: String {
        didSet { UserDefaults.standard.set(language, forKey: "appLanguage") }
    }
    var lang: AppLanguage { AppLanguage.all.first { $0.code == language } ?? AppLanguage.all[0] }
    @Published var placeName: String {
        didSet { UserDefaults.standard.set(placeName, forKey: "placeName") }
    }
    @Published var placeDetail: String {
        didSet { UserDefaults.standard.set(placeDetail, forKey: "placeDetail") }
    }
    @Published var weatherText: String = "--°"
    @Published var weatherIcon: String = "cloud.sun.fill"
    private let locationManager = CLLocationManager()
    var displayPlace: String { placeName.isEmpty ? province : placeName }
    var displayDetail: String { placeDetail.isEmpty ? "Guinea Ecuatorial" : placeDetail }

    @Published var province: String {
        didSet { UserDefaults.standard.set(province, forKey: "province") }
    }
    @Published var voiceEnabled: Bool {
        didSet { UserDefaults.standard.set(voiceEnabled, forKey: "voiceEnabled") }
    }
    @Published var voiceRate: Double {
        didSet { UserDefaults.standard.set(voiceRate, forKey: "voiceRate") }
    }
    @Published var history: [DiagnosisRecord] = [] { didSet { saveHistory() } }
    @Published var chat: [ChatMessage] = [] { didSet { saveChat() } }

    static let provinces = ["Bioko Norte", "Bioko Sur", "Litoral", "Centro Sur", "Kié-Ntem", "Wele-Nzas", "Djibloho", "Annobón"]

    override init() {
        language = UserDefaults.standard.string(forKey: "appLanguage") ?? "es"
        placeName = UserDefaults.standard.string(forKey: "placeName") ?? ""
        placeDetail = UserDefaults.standard.string(forKey: "placeDetail") ?? ""
        province = UserDefaults.standard.string(forKey: "province") ?? "Bioko Norte"
        voiceEnabled = UserDefaults.standard.object(forKey: "voiceEnabled") as? Bool ?? true
        let rate = UserDefaults.standard.double(forKey: "voiceRate")
        voiceRate = rate == 0 ? 0.48 : rate
        if let data = UserDefaults.standard.data(forKey: "history"),
           let decoded = try? JSONDecoder().decode([DiagnosisRecord].self, from: data) {
            history = decoded
        }
        if let data = UserDefaults.standard.data(forKey: "chat"),
           let decoded = try? JSONDecoder().decode([ChatMessage].self, from: data) {
            chat = decoded
        }
        super.init()
        locationManager.delegate = self
        locationManager.desiredAccuracy = kCLLocationAccuracyHundredMeters
    }

    // Primera instalación/inicio: pedir ubicación y mostrar lugar + clima reales.
    func requestLocation() {
        switch locationManager.authorizationStatus {
        case .notDetermined: locationManager.requestWhenInUseAuthorization()
        case .authorizedWhenInUse, .authorizedAlways: locationManager.requestLocation()
        default: Task { await refreshWeather() }
        }
    }
    nonisolated func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        Task { @MainActor in
            if manager.authorizationStatus == .authorizedWhenInUse
                || manager.authorizationStatus == .authorizedAlways {
                manager.requestLocation()
            }
        }
    }
    nonisolated func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let loc = locations.last else { return }
        Task { @MainActor in
            UserDefaults.standard.set(loc.coordinate.latitude, forKey: "locLat")
            UserDefaults.standard.set(loc.coordinate.longitude, forKey: "locLon")
            let geocoder = CLGeocoder()
            if let place = try? await geocoder.reverseGeocodeLocation(loc).first {
                if let name = place.locality ?? place.subAdministrativeArea ?? place.administrativeArea {
                    placeName = name
                }
                let detail = [place.administrativeArea, place.country]
                    .compactMap { $0 }.filter { $0 != placeName }.joined(separator: " · ")
                if !detail.isEmpty { placeDetail = detail }
                if let admin = place.administrativeArea,
                   let match = Self.provinces.first(where: {
                       admin.localizedCaseInsensitiveContains($0) || $0.localizedCaseInsensitiveContains(admin)
                   }) { province = match }
            }
            await refreshWeather()
        }
    }
    nonisolated func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        Task { @MainActor in await refreshWeather() }
    }
    func refreshWeather() async {
        let lat = UserDefaults.standard.double(forKey: "locLat")
        let lon = UserDefaults.standard.double(forKey: "locLon")
        let coords: (Double, Double) = (lat == 0 && lon == 0)
            ? (["Bioko Norte": (3.75, 8.78), "Bioko Sur": (3.45, 8.55), "Litoral": (1.86, 9.77),
                "Centro Sur": (1.45, 10.57), "Kié-Ntem": (2.15, 11.33), "Wele-Nzas": (1.63, 11.32),
                "Djibloho": (1.60, 10.85), "Annobón": (-1.42, 5.62)][province] ?? (3.75, 8.78))
            : (lat, lon)
        if let w = try? await AgrotecAPI.weather(lat: coords.0, lon: coords.1) {
            weatherText = "\(Int(w.temp.rounded()))°"
            weatherIcon = w.code <= 1 ? "sun.max.fill" : w.code == 2 ? "cloud.sun.fill"
                : w.code >= 51 ? "cloud.rain.fill" : "cloud.fill"
        }
    }

    private func saveHistory() {
        if let data = try? JSONEncoder().encode(Array(history.prefix(100))) {
            UserDefaults.standard.set(data, forKey: "history")
        }
    }
    private func saveChat() {
        if let data = try? JSONEncoder().encode(Array(chat.suffix(80))) {
            UserDefaults.standard.set(data, forKey: "chat")
        }
    }
}

extension UIImage {
    func resized(maxSide: CGFloat = 1600) -> UIImage {
        let longest = max(size.width, size.height)
        guard longest > maxSide else { return self }
        let scale = maxSide / longest
        let newSize = CGSize(width: size.width * scale, height: size.height * scale)
        return UIGraphicsImageRenderer(size: newSize).image { _ in
            draw(in: CGRect(origin: .zero, size: newSize))
        }
    }
    func centerCrop(aspectWidth: CGFloat = 4, aspectHeight: CGFloat = 5) -> UIImage {
        let target = aspectWidth / aspectHeight
        let current = size.width / size.height
        var rect = CGRect(origin: .zero, size: size)
        if current > target {
            rect.size.width = size.height * target
            rect.origin.x = (size.width - rect.size.width) / 2
        } else {
            rect.size.height = size.width / target
            rect.origin.y = (size.height - rect.size.height) / 2
        }
        guard let cg = cgImage?.cropping(to: rect.applying(CGAffineTransform(scaleX: scale, y: scale))) else { return self }
        return UIImage(cgImage: cg, scale: scale, orientation: imageOrientation)
    }
}
