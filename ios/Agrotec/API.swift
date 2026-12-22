import Foundation
import UIKit

enum AgrotecAPI {
    static let baseURL = URL(string: "https://agrotec-production.vercel.app")!

    private static var deviceID: String {
        if let id = UserDefaults.standard.string(forKey: "deviceID") { return id }
        let id = UUID().uuidString
        UserDefaults.standard.set(id, forKey: "deviceID")
        return id
    }

    private struct DiagnoseResponse: Decodable {
        let success: Bool
        let data: Diagnosis?
        let error: String?
    }
    private struct AssistantResponse: Decodable {
        let success: Bool
        let answer: String?
        let suggestedQuestions: [String]?
        let error: String?
        enum CodingKeys: String, CodingKey {
            case success, answer, error
            case suggestedQuestions = "suggested_questions"
        }
    }

    static func diagnose(image: UIImage, organ: Organ, province: String) async throws -> Diagnosis {
        guard let jpeg = image.resized().jpegData(compressionQuality: 0.85) else {
            throw APIError.message("No se pudo preparar la foto.")
        }
        let boundary = "Agrotec-\(UUID().uuidString)"
        var body = Data()
        func text(_ name: String, _ value: String) {
            body.append("--\(boundary)\r\n".data(using: .utf8)!)
            body.append("Content-Disposition: form-data; name=\"\(name)\"\r\n\r\n\(value)\r\n".data(using: .utf8)!)
        }
        text("phone_number", "ios-\(deviceID)")
        text("province", province)
        text("organ", organ.rawValue)
        text("is_demo", "false")
        body.append("--\(boundary)\r\n".data(using: .utf8)!)
        body.append("Content-Disposition: form-data; name=\"image\"; filename=\"agrotec.jpg\"\r\n".data(using: .utf8)!)
        body.append("Content-Type: image/jpeg\r\n\r\n".data(using: .utf8)!)
        body.append(jpeg)
        body.append("\r\n--\(boundary)--\r\n".data(using: .utf8)!)

        var request = URLRequest(url: baseURL.appendingPathComponent("api/diagnose"))
        request.httpMethod = "POST"
        request.timeoutInterval = 210
        request.setValue("multipart/form-data; boundary=\(boundary)", forHTTPHeaderField: "Content-Type")
        request.setValue("Agrotec-iOS/3.16.18", forHTTPHeaderField: "User-Agent")
        request.httpBody = body
        let (data, response) = try await URLSession.shared.data(for: request)
        let decoded = try? JSONDecoder().decode(DiagnoseResponse.self, from: data)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode),
              decoded?.success == true, let diagnosis = decoded?.data else {
            throw APIError.message(decoded?.error ?? "No se pudo completar el análisis. Inténtalo de nuevo.")
        }
        return diagnosis
    }

    static func ask(question: String, province: String, language: String = "es", diagnosis: Diagnosis?, history: [ChatMessage]) async throws -> (String, [String]) {
        var payload: [String: Any] = [
            "question": question,
            "province": province,
            "client_id": "ios-\(deviceID)",
            "language": language,
            "history": history.suffix(10).map { ["role": $0.role, "content": $0.content] }
        ]
        if let diagnosis {
            payload["diagnosis"] = [
                "crop": diagnosis.cropDetected ?? "",
                "condition": diagnosis.conditionDetected ?? "",
                "severity": diagnosis.severityLabel,
                "organ": diagnosis.organAnalyzed ?? "",
                "description": diagnosis.description ?? ""
            ]
        }
        var request = URLRequest(url: baseURL.appendingPathComponent("api/assistant"))
        request.httpMethod = "POST"
        request.timeoutInterval = 150
        request.setValue("application/json; charset=utf-8", forHTTPHeaderField: "Content-Type")
        request.setValue("Agrotec-iOS/3.16.18", forHTTPHeaderField: "User-Agent")
        request.httpBody = try JSONSerialization.data(withJSONObject: payload)
        let (data, response) = try await URLSession.shared.data(for: request)
        let decoded = try? JSONDecoder().decode(AssistantResponse.self, from: data)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode),
              decoded?.success == true, let answer = decoded?.answer, !answer.isEmpty else {
            throw APIError.message(decoded?.error ?? "La asistente no está disponible ahora mismo.")
        }
        return (answer, decoded?.suggestedQuestions ?? [])
    }
}

extension AgrotecAPI {
    private struct TranslateResponse: Decodable { let text: String? }
    static func translate(_ text: String, lang: String) async -> String {
        if lang == "es" || text.isEmpty { return text }
        var request = URLRequest(url: baseURL.appendingPathComponent("api/translate"))
        request.httpMethod = "POST"; request.timeoutInterval = 60
        request.setValue("application/json; charset=utf-8", forHTTPHeaderField: "Content-Type")
        request.httpBody = try? JSONSerialization.data(withJSONObject: ["text": text, "lang": lang])
        guard let (data, _) = try? await URLSession.shared.data(for: request),
              let decoded = try? JSONDecoder().decode(TranslateResponse.self, from: data),
              let out = decoded.text, !out.isEmpty else { return text }
        return out
    }
    private struct WeatherResponse: Decodable {
        struct Current: Decodable { let temperature_2m: Double; let weather_code: Int }
        let current: Current
    }
    static func weather(lat: Double, lon: Double) async throws -> (temp: Double, code: Int) {
        let url = URL(string: "https://api.open-meteo.com/v1/forecast?latitude=\(lat)&longitude=\(lon)&current=temperature_2m,weather_code&timezone=Africa%2FMalabo")!
        let (data, _) = try await URLSession.shared.data(from: url)
        let decoded = try JSONDecoder().decode(WeatherResponse.self, from: data)
        return (decoded.current.temperature_2m, decoded.current.weather_code)
    }
}

enum APIError: LocalizedError {
    case message(String)
    var errorDescription: String? {
        switch self { case .message(let text): return text }
    }
}
