import PhotosUI
import SwiftUI
import UIKit

extension Color {
    static let forest = Color(red: 0.03, green: 0.28, blue: 0.16)
    static let leaf = Color(red: 0.10, green: 0.55, blue: 0.28)
    static let gold = Color(red: 0.98, green: 0.72, blue: 0.16)
    static let cream = Color(red: 0.98, green: 0.96, blue: 0.90)
}

struct LogoView: View {
    var size: CGFloat = 52
    var body: some View {
        ZStack {
            RoundedRectangle(cornerRadius: size * 0.28).fill(Color.forest)
            Image(systemName: "leaf.fill").foregroundStyle(.white).font(.system(size: size * 0.42, weight: .bold))
            VStack {
                HStack { corner; Spacer(); corner.rotationEffect(.degrees(90)) }
                Spacer()
                HStack { corner.rotationEffect(.degrees(-90)); Spacer(); corner.rotationEffect(.degrees(180)) }
            }.padding(size * 0.12)
        }.frame(width: size, height: size)
    }
    private var corner: some View {
        Path { p in
            p.move(to: CGPoint(x: 0, y: 10)); p.addLine(to: .zero); p.addLine(to: CGPoint(x: 10, y: 0))
        }.stroke(Color.gold, style: StrokeStyle(lineWidth: 3, lineCap: .round))
        .frame(width: 10, height: 10)
    }
}

struct ContentView: View {
    @EnvironmentObject var state: AppState
    @State private var tab = 0
    @State private var showAssistant = false
    var body: some View {
        TabView(selection: $tab) {
            HomeView(tab: $tab, showAssistant: $showAssistant)
                .tabItem { Label("Inicio", systemImage: "house.fill") }.tag(0)
            ScanView()
                .tabItem { Label("Escanear", systemImage: "viewfinder") }.tag(1)
            HistoryView()
                .tabItem { Label("Historial", systemImage: "clock.arrow.circlepath") }.tag(2)
            ProfileView(showAssistant: $showAssistant)
                .tabItem { Label("Perfil", systemImage: "person.fill") }.tag(3)
        }
        .tint(.forest)
        .sheet(isPresented: $showAssistant) { AssistantView() }
    }
}

struct HomeView: View {
    @EnvironmentObject var state: AppState
    @Binding var tab: Int
    @Binding var showAssistant: Bool
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    HStack(spacing: 14) {
                        LogoView()
                        VStack(alignment: .leading) {
                            Text("Agrotec").font(.largeTitle.bold()).foregroundStyle(Color.forest)
                            Text("Guinea Ecuatorial · \(state.province)").foregroundStyle(.secondary)
                        }
                        Spacer()
                        Button { showAssistant = true } label: {
                            Image(systemName: "bubble.left.and.text.bubble.right.fill")
                                .font(.title3).padding(14).background(Color.gold).foregroundStyle(Color.forest)
                                .clipShape(RoundedRectangle(cornerRadius: 16))
                        }
                    }
                    VStack(alignment: .leading, spacing: 16) {
                        Text("¿Qué le pasa\na tu planta?")
                            .font(.system(size: 42, weight: .bold, design: .rounded))
                            .foregroundStyle(.white)
                        Text("Haz una foto y recibe diagnóstico y tratamiento claro.")
                            .font(.title3).foregroundStyle(.white.opacity(0.9))
                        Button { tab = 1 } label: {
                            HStack { Image(systemName: "camera.fill"); Text("Escanear planta"); Spacer(); Image(systemName: "arrow.right") }
                                .font(.headline).padding().background(Color.gold).foregroundStyle(Color.forest)
                                .clipShape(RoundedRectangle(cornerRadius: 18))
                        }
                    }
                    .padding(24)
                    .background(LinearGradient(colors: [.forest, .leaf], startPoint: .topLeading, endPoint: .bottomTrailing))
                    .clipShape(RoundedRectangle(cornerRadius: 30))

                    Button { showAssistant = true } label: {
                        HStack(spacing: 14) {
                            Image(systemName: "sparkles").font(.title2)
                            VStack(alignment: .leading) {
                                Text("Pregunta a tu asistente").font(.headline)
                                Text("Tratamiento, dosis, lluvia y prevención").font(.subheadline).foregroundStyle(.secondary)
                            }
                            Spacer(); Image(systemName: "chevron.right")
                        }.padding().background(.white).clipShape(RoundedRectangle(cornerRadius: 22))
                    }.buttonStyle(.plain)

                    if let latest = state.history.first {
                        Text("Diagnóstico reciente").font(.title3.bold()).foregroundStyle(Color.forest)
                        NavigationLink { ResultView(record: latest) } label: { RecordRow(record: latest) }
                            .buttonStyle(.plain)
                    }
                }.padding(20)
            }.background(Color.cream).navigationBarHidden(true)
        }
    }
}

struct ScanView: View {
    @EnvironmentObject var state: AppState
    @StateObject private var camera = CameraModel()
    @State private var organ: Organ = .leaf
    @State private var captured: UIImage?
    @State private var pickerItem: PhotosPickerItem?
    @State private var analyzing = false
    @State private var error: String?
    @State private var result: DiagnosisRecord?

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()
            if camera.authorized {
                GeometryReader { geo in
                    CameraPreview(session: camera.session)
                        .ignoresSafeArea()
                        .onTapGesture { location in camera.focus(at: location, in: geo.size) }
                }
            }
            VStack(spacing: 14) {
                HStack {
                    Text("Agrotec").font(.title2.bold()).foregroundStyle(.white)
                    Spacer()
                    Button { camera.toggleTorch() } label: {
                        Image(systemName: camera.torchOn ? "bolt.fill" : "bolt.slash.fill")
                            .padding(12).background(.black.opacity(0.45)).foregroundStyle(.white).clipShape(Circle())
                    }
                }
                HStack(spacing: 8) {
                    ForEach(Organ.allCases) { item in
                        Button(item.label) { organ = item }
                            .font(.subheadline.bold()).padding(.horizontal, 14).padding(.vertical, 9)
                            .background(organ == item ? Color.leaf : Color.black.opacity(0.45))
                            .foregroundStyle(.white).clipShape(Capsule())
                    }
                }
                Spacer()
                FrameOverlay().frame(width: 300, height: 375)
                Text(organ.guide).font(.headline).foregroundStyle(.white)
                    .padding(.horizontal, 16).padding(.vertical, 9)
                    .background(.black.opacity(0.45)).clipShape(Capsule())
                if let message = error ?? camera.errorMessage {
                    Text(message).font(.subheadline).foregroundStyle(.white)
                        .multilineTextAlignment(.center).padding().background(.red.opacity(0.75))
                        .clipShape(RoundedRectangle(cornerRadius: 16))
                }
                HStack {
                    PhotosPicker(selection: $pickerItem, matching: .images) {
                        Image(systemName: "photo.on.rectangle").font(.title2).padding(16)
                            .background(.white).foregroundStyle(Color.forest).clipShape(RoundedRectangle(cornerRadius: 18))
                    }
                    Spacer()
                    Button {
                        camera.capture { image in
                            if let image { captured = image.centerCrop() }
                            else { error = "No se pudo capturar. Inténtalo de nuevo o usa la galería." }
                        }
                    } label: {
                        ZStack {
                            Circle().stroke(.white, lineWidth: 5).frame(width: 82, height: 82)
                            Circle().fill(Color.leaf).frame(width: 66, height: 66)
                            Image(systemName: "leaf.fill").foregroundStyle(.white).font(.title2)
                        }
                    }
                    Spacer()
                    Color.clear.frame(width: 58, height: 58)
                }
            }.padding(20)
            if analyzing {
                VStack(spacing: 16) {
                    ProgressView().controlSize(.large).tint(.white)
                    Text("Analizando tu cultivo").font(.title3.bold()).foregroundStyle(.white)
                    Text("Revisando síntomas visibles…").foregroundStyle(.white.opacity(0.85))
                }.padding(28).background(.black.opacity(0.72)).clipShape(RoundedRectangle(cornerRadius: 24))
            }
        }
        .onAppear { camera.requestAndStart() }
        .onDisappear { camera.stop() }
        .onChange(of: pickerItem) { item in
            Task {
                if let data = try? await item?.loadTransferable(type: Data.self),
                   let image = UIImage(data: data) {
                    captured = image.centerCrop()
                }
            }
        }
        .sheet(item: Binding(get: { captured.map { ImageBox(image: $0) } }, set: { if $0 == nil { captured = nil } })) { box in
            ReviewView(image: box.image, organ: organ) {
                captured = nil
            } analyze: {
                let image = box.image
                captured = nil
                analyze(image)
            }
        }
        .sheet(item: $result) { record in
            NavigationStack { ResultView(record: record) }
        }
    }

    private func analyze(_ image: UIImage) {
        analyzing = true; error = nil
        Task {
            do {
                let diagnosis = try await AgrotecAPI.diagnose(image: image, organ: organ, province: state.province)
                let record = DiagnosisRecord(organ: organ.rawValue, province: state.province,
                                             diagnosis: diagnosis,
                                             imageData: image.resized(maxSide: 900).jpegData(compressionQuality: 0.78))
                state.history.insert(record, at: 0)
                result = record
            } catch {
                self.error = error.localizedDescription
            }
            analyzing = false
        }
    }
}

struct ImageBox: Identifiable { let id = UUID(); let image: UIImage }

struct FrameOverlay: View {
    var body: some View {
        ZStack {
            RoundedRectangle(cornerRadius: 28).stroke(.white.opacity(0.35), lineWidth: 1)
            VStack {
                HStack { corner; Spacer(); corner.rotationEffect(.degrees(90)) }
                Spacer()
                HStack { corner.rotationEffect(.degrees(-90)); Spacer(); corner.rotationEffect(.degrees(180)) }
            }
        }
    }
    private var corner: some View {
        Path { p in p.move(to: CGPoint(x: 0, y: 42)); p.addLine(to: .zero); p.addLine(to: CGPoint(x: 42, y: 0)) }
            .stroke(Color.gold, style: StrokeStyle(lineWidth: 6, lineCap: .round))
            .frame(width: 42, height: 42)
    }
}

struct ReviewView: View {
    let image: UIImage
    let organ: Organ
    let retake: () -> Void
    let analyze: () -> Void
    var body: some View {
        VStack(spacing: 18) {
            Text("Revisar foto").font(.title.bold()).foregroundStyle(Color.forest)
            Text("\(organ.label) · Comprueba que los síntomas se vean claros").foregroundStyle(.secondary)
            Image(uiImage: image).resizable().scaledToFill()
                .frame(maxWidth: .infinity).aspectRatio(4/5, contentMode: .fit)
                .clipShape(RoundedRectangle(cornerRadius: 28))
            HStack(spacing: 12) {
                Button("Repetir", action: retake).buttonStyle(.bordered).controlSize(.large)
                Button("Analizar", action: analyze).buttonStyle(.borderedProminent).tint(.forest).controlSize(.large)
            }
        }.padding(22)
    }
}

struct ResultView: View {
    @EnvironmentObject var state: AppState
    @StateObject private var speech = SpeechService()
    @State var record: DiagnosisRecord
    @State private var showAssistant = false
    var diagnosis: Diagnosis { record.diagnosis }
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                if let data = record.imageData, let image = UIImage(data: data) {
                    Image(uiImage: image).resizable().scaledToFill().frame(height: 260)
                        .clipShape(RoundedRectangle(cornerRadius: 28))
                }
                Text(diagnosis.conditionDetected ?? "Diagnóstico").font(.largeTitle.bold()).foregroundStyle(Color.forest)
                Text("\(diagnosis.cropDetected ?? "Cultivo") · \(record.province)").foregroundStyle(.secondary)
                HStack(spacing: 12) {
                    metric("Severidad", diagnosis.severityLabel)
                    metric("Confianza", "\(diagnosis.confidencePercent)%")
                    if let area = diagnosis.severityPercentage { metric("Área", "\(Int(area))%") }
                }
                if let description = diagnosis.description { section("Qué está pasando", description) }
                if let symptoms = diagnosis.symptoms, !symptoms.isEmpty {
                    section("Síntomas visibles", symptoms.map { "• \($0)" }.joined(separator: "\n"))
                }
                if let organic = diagnosis.treatments?.organicHome {
                    section(organic.title ?? "Tratamiento natural",
                            [organic.recipe, organic.dosageBackpack15L.map { "Dosis mochila 15 L: \($0)" }, organic.costEstimate]
                                .compactMap { $0 }.joined(separator: "\n\n"))
                }
                if let chemical = diagnosis.treatments?.chemicalCommercial {
                    section("Tratamiento comercial",
                            [chemical.activeIngredient, chemical.dosageBackpack15L.map { "Dosis mochila 15 L: \($0)" }, chemical.coverageEstimate]
                                .compactMap { $0 }.joined(separator: "\n\n"))
                }
                if let practices = diagnosis.treatments?.culturalPractices, !practices.isEmpty {
                    section("Prevención", practices.map { "• \($0)" }.joined(separator: "\n"))
                }
                if let safety = diagnosis.treatments?.safety {
                    section("Seguridad", "Protección: \((safety.ppeRequired ?? []).joined(separator: ", ")). Reingreso: \(safety.reiHours ?? 0) h. Cosecha: \(safety.phiDays ?? 0) días.")
                }
                section("Seguimiento", "Revisa la planta en 7 días y vuelve a escanear en 14 días para comparar la evolución.")
                HStack {
                    Button { speech.speak(spokenText, rate: state.voiceRate) } label: { Label("Escuchar", systemImage: "speaker.wave.2.fill") }
                    Button { speech.pause() } label: { Label("Pausar", systemImage: "pause.fill") }
                    Button { speech.repeatLast(rate: state.voiceRate) } label: { Label("Repetir", systemImage: "arrow.counterclockwise") }
                }.buttonStyle(.bordered)
                Button(record.applied ? "Tratamiento aplicado" : "Marcar tratamiento aplicado") {
                    record.applied.toggle()
                    if let index = state.history.firstIndex(where: { $0.id == record.id }) {
                        state.history[index].applied = record.applied
                    }
                }.buttonStyle(.borderedProminent).tint(.forest)
                Button { showAssistant = true } label: {
                    Label("Preguntar a la asistente", systemImage: "bubble.left.and.text.bubble.right.fill")
                        .frame(maxWidth: .infinity).padding().background(Color.gold).foregroundStyle(Color.forest)
                        .clipShape(RoundedRectangle(cornerRadius: 18))
                }
                Text("Diagnóstico orientativo. Ante daños graves, confirma con un técnico agrícola.")
                    .font(.footnote).foregroundStyle(.secondary)
            }.padding(20)
        }.background(Color.cream)
        .navigationTitle("Resultado")
        .sheet(isPresented: $showAssistant) { AssistantView(diagnosis: diagnosis) }
        .onAppear { if state.voiceEnabled { speech.speak(spokenText, rate: state.voiceRate) } }
        .onDisappear { speech.stopSpeaking() }
    }
    private var spokenText: String {
        "\(diagnosis.conditionDetected ?? "Diagnóstico") en \(diagnosis.cropDetected ?? "tu cultivo"). Severidad \(diagnosis.severityLabel). \(diagnosis.description ?? "")"
    }
    private func metric(_ title: String, _ value: String) -> some View {
        VStack { Text(value).font(.headline).foregroundStyle(Color.forest); Text(title).font(.caption).foregroundStyle(.secondary) }
            .frame(maxWidth: .infinity).padding().background(.white).clipShape(RoundedRectangle(cornerRadius: 18))
    }
    private func section(_ title: String, _ body: String) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title).font(.title3.bold()).foregroundStyle(Color.forest)
            Text(body).foregroundStyle(.primary)
        }.frame(maxWidth: .infinity, alignment: .leading).padding().background(.white)
        .clipShape(RoundedRectangle(cornerRadius: 22))
    }
}

struct RecordRow: View {
    let record: DiagnosisRecord
    var body: some View {
        HStack(spacing: 14) {
            if let data = record.imageData, let image = UIImage(data: data) {
                Image(uiImage: image).resizable().scaledToFill().frame(width: 72, height: 72)
                    .clipShape(RoundedRectangle(cornerRadius: 16))
            } else {
                LogoView(size: 72)
            }
            VStack(alignment: .leading, spacing: 4) {
                Text(record.diagnosis.conditionDetected ?? "Diagnóstico").font(.headline)
                Text("\(record.diagnosis.cropDetected ?? "Cultivo") · \(record.province)").foregroundStyle(.secondary)
                Text(record.date.formatted(date: .abbreviated, time: .shortened)).font(.caption).foregroundStyle(.secondary)
            }
            Spacer()
            Text(record.diagnosis.severityLabel).font(.caption.bold()).padding(8)
                .background(Color.gold.opacity(0.35)).clipShape(Capsule())
        }.padding().background(.white).clipShape(RoundedRectangle(cornerRadius: 22))
    }
}

struct HistoryView: View {
    @EnvironmentObject var state: AppState
    @State private var query = ""
    var filtered: [DiagnosisRecord] {
        query.isEmpty ? state.history : state.history.filter {
            ($0.diagnosis.conditionDetected ?? "").localizedCaseInsensitiveContains(query) ||
            ($0.diagnosis.cropDetected ?? "").localizedCaseInsensitiveContains(query)
        }
    }
    var body: some View {
        NavigationStack {
            Group {
                if filtered.isEmpty {
                    VStack(spacing: 12) {
                        Image(systemName: "leaf").font(.largeTitle).foregroundStyle(Color.leaf)
                        Text("Sin diagnósticos").font(.title3.bold())
                        Text("Escanea tu primera planta para verla aquí.").foregroundStyle(.secondary)
                    }.frame(maxWidth: .infinity, maxHeight: .infinity).background(Color.cream)
                } else {
                    List(filtered) { record in
                        NavigationLink { ResultView(record: record) } label: { RecordRow(record: record) }
                            .listRowBackground(Color.clear).listRowSeparator(.hidden)
                    }.listStyle(.plain).background(Color.cream)
                }
            }.navigationTitle("Historial").searchable(text: $query, prompt: "Buscar cultivo o enfermedad")
        }
    }
}

struct ProfileView: View {
    @EnvironmentObject var state: AppState
    @Binding var showAssistant: Bool
    @StateObject private var speech = SpeechService()
    let crops = ["Cacao", "Plátano", "Yuca", "Malanga", "Café", "Hortalizas"]
    var body: some View {
        NavigationStack {
            Form {
                Section {
                    HStack { LogoView(); VStack(alignment: .leading) {
                        Text("Agrotec").font(.title2.bold()); Text("Versión 2.2.0").foregroundStyle(.secondary)
                    } }
                }
                Section("Provincia") {
                    Picker("Provincia", selection: $state.province) {
                        ForEach(AppState.provinces, id: \.self) { Text($0) }
                    }
                }
                Section("Lectura por voz") {
                    Toggle("Leer diagnósticos", isOn: $state.voiceEnabled)
                    Slider(value: $state.voiceRate, in: 0.35...0.65) { Text("Velocidad") }
                    Button("Probar voz") { speech.speak("Hola, soy tu asistente agrícola de Agrotec.", rate: state.voiceRate) }
                }
                Section("Cultivos") {
                    ForEach(crops, id: \.self) { crop in
                        Button { showAssistant = true } label: { Label(crop, systemImage: "leaf.fill") }
                    }
                }
                Section("Ayuda") {
                    Text("Centra los síntomas dentro del marco, con buena luz y sin mover el teléfono.")
                    Text("Sin conexión puedes revisar tu historial; el diagnóstico y la asistente necesitan internet.")
                    Text("Tus fotos e historial se guardan en este iPhone.")
                }
            }.navigationTitle("Perfil")
        }
    }
}

struct AssistantView: View {
    @EnvironmentObject var state: AppState
    @Environment(\.dismiss) var dismiss
    var diagnosis: Diagnosis? = nil
    @State private var input = ""
    @State private var sending = false
    @State private var suggestions = ["¿Qué hago si llueve mañana?", "¿Cómo preparo la dosis para 15 L?", "¿Cuándo debo volver a revisar?"]
    @StateObject private var speech = SpeechService()

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                ScrollViewReader { proxy in
                    ScrollView {
                        LazyVStack(alignment: .leading, spacing: 14) {
                            if state.chat.isEmpty {
                                VStack(alignment: .leading, spacing: 10) {
                                    LogoView(size: 64)
                                    Text("Hola, soy tu asistente agrícola").font(.title2.bold()).foregroundStyle(Color.forest)
                                    Text("Pregúntame por enfermedades, plagas, dosis, lluvia, riego y prevención en \(state.province).")
                                        .foregroundStyle(.secondary)
                                }.padding(.vertical, 18)
                            }
                            ForEach(state.chat) { message in
                                HStack {
                                    if message.role == "user" { Spacer() }
                                    VStack(alignment: .leading, spacing: 8) {
                                        Text(message.content)
                                        if message.role != "user" {
                                            HStack {
                                                Button { UIPasteboard.general.string = message.content } label: { Image(systemName: "doc.on.doc") }
                                                Button { speech.speak(message.content, rate: state.voiceRate) } label: { Image(systemName: "speaker.wave.2.fill") }
                                                Button { speech.pause() } label: { Image(systemName: "pause.fill") }
                                            }.font(.caption)
                                        }
                                    }
                                    .padding(14)
                                    .background(message.role == "user" ? Color.forest : Color.white)
                                    .foregroundStyle(message.role == "user" ? .white : .primary)
                                    .clipShape(RoundedRectangle(cornerRadius: 20))
                                    if message.role != "user" { Spacer() }
                                }.id(message.id)
                            }
                            if sending { HStack { ProgressView(); Text("Escribiendo…").foregroundStyle(.secondary) } }
                        }.padding(18)
                    }.onChange(of: state.chat.count) { _ in
                        if let last = state.chat.last { withAnimation { proxy.scrollTo(last.id, anchor: .bottom) } }
                    }
                }
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack { ForEach(suggestions, id: \.self) { suggestion in
                        Button(suggestion) { input = suggestion; send() }
                            .font(.subheadline).padding(.horizontal, 14).padding(.vertical, 9)
                            .background(Color.gold.opacity(0.35)).clipShape(Capsule())
                    } }.padding(.horizontal, 16)
                }.padding(.vertical, 8)
                HStack(spacing: 10) {
                    Button {
                        if speech.listening { speech.stopListening(); input = speech.transcript }
                        else { speech.startListening() }
                    } label: {
                        Image(systemName: speech.listening ? "stop.circle.fill" : "mic.fill")
                            .font(.title3).padding(12).background(speech.listening ? .red : Color.forest)
                            .foregroundStyle(.white).clipShape(Circle())
                    }
                    TextField(speech.listening ? "Escuchando…" : "Pregunta sobre tu cultivo", text: $input, axis: .vertical)
                        .textFieldStyle(.roundedBorder).lineLimit(1...4)
                    Button { send() } label: {
                        Image(systemName: "arrow.up").font(.headline).padding(12)
                            .background(Color.gold).foregroundStyle(Color.forest).clipShape(Circle())
                    }.disabled(input.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || sending)
                }.padding(14).background(.white)
            }.background(Color.cream)
            .navigationTitle("Asistente Agrotec")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cerrar") { dismiss() } }
                ToolbarItem(placement: .destructiveAction) {
                    Button { state.chat.removeAll() } label: { Image(systemName: "trash") }
                }
            }
        }
        .onChange(of: speech.transcript) { text in if speech.listening { input = text } }
        .onDisappear { speech.stopListening(); speech.stopSpeaking() }
    }

    private func send() {
        let question = input.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !question.isEmpty, !sending else { return }
        input = ""; sending = true
        let history = state.chat
        state.chat.append(ChatMessage(role: "user", content: question))
        Task {
            do {
                let (answer, newSuggestions) = try await AgrotecAPI.ask(
                    question: question, province: state.province, diagnosis: diagnosis, history: history)
                state.chat.append(ChatMessage(role: "assistant", content: answer))
                if !newSuggestions.isEmpty { suggestions = newSuggestions }
                if state.voiceEnabled { speech.speak(answer, rate: state.voiceRate) }
            } catch {
                state.chat.append(ChatMessage(role: "assistant",
                    content: "No pude responder ahora mismo. Revisa tu conexión y vuelve a intentarlo."))
            }
            sending = false
        }
    }
}
