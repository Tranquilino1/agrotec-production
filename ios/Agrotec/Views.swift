import PhotosUI
import SwiftUI
import UIKit

extension Color {
    static let forest = Color(red: 0.02, green: 0.22, blue: 0.13)
    static let deepForest = Color(red: 0.01, green: 0.13, blue: 0.08)
    static let leaf = Color(red: 0.10, green: 0.55, blue: 0.28)
    static let mint = Color(red: 0.62, green: 0.92, blue: 0.70)
    static let gold = Color(red: 0.98, green: 0.72, blue: 0.16)
    static let cream = Color(red: 0.98, green: 0.96, blue: 0.90)
}

enum ScanMode: String, CaseIterable, Identifiable {
    case diagnose = "Diagnosticar"
    case identify = "Identificar"
    var id: String { rawValue }
}

struct LogoView: View {
    var size: CGFloat = 52
    var body: some View {
        ZStack {
            RoundedRectangle(cornerRadius: size * 0.28)
                .fill(LinearGradient(colors: [.forest, .leaf], startPoint: .topLeading, endPoint: .bottomTrailing))
                .shadow(color: .forest.opacity(0.35), radius: 10, y: 5)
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

/// Hoja 3D ligera: gira en Y y flota, respetando reduced motion.
struct FloatingLeaf: View {
    @Environment(\.accessibilityReduceMotion) var reduceMotion
    @State private var animate = false
    var body: some View {
        ZStack {
            Circle().fill(Color.mint.opacity(0.25)).frame(width: 92, height: 92).blur(radius: 6)
            Image(systemName: "leaf.fill")
                .font(.system(size: 58, weight: .bold))
                .foregroundStyle(LinearGradient(colors: [.mint, .leaf], startPoint: .top, endPoint: .bottom))
                .shadow(color: .black.opacity(0.35), radius: 12, y: 8)
                .rotation3DEffect(.degrees(animate ? 24 : -24), axis: (x: 0.25, y: 1, z: 0), perspective: 0.6)
                .offset(y: animate ? -8 : 8)
        }
        .onAppear {
            guard !reduceMotion else { return }
            withAnimation(.easeInOut(duration: 2.6).repeatForever(autoreverses: true)) { animate = true }
        }
    }
}

struct GlassCard<Content: View>: View {
    @ViewBuilder var content: Content
    var body: some View {
        content
            .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 26))
            .overlay(RoundedRectangle(cornerRadius: 26).stroke(.white.opacity(0.35), lineWidth: 1))
            .shadow(color: .black.opacity(0.18), radius: 18, y: 10)
    }
}

struct ContentView: View {
    @EnvironmentObject var state: AppState
    @State private var tab = 0
    @State private var scanMode: ScanMode = .diagnose
    @State private var showAssistant = false
    @State private var showLanguage = UserDefaults.standard.string(forKey: "appLanguage") == nil
    @Environment(\.accessibilityReduceMotion) var reduceMotion

    var body: some View {
        ZStack(alignment: .bottom) {
            Group {
                switch tab {
                case 1: ScanView(mode: $scanMode)
                case 2: HistoryView()
                case 3: ProfileView(showAssistant: $showAssistant)
                default: HomeView(tab: $tab, scanMode: $scanMode, showAssistant: $showAssistant)
                }
            }
            .transition(reduceMotion ? .opacity : .asymmetric(
                insertion: .move(edge: .trailing).combined(with: .opacity),
                removal: .move(edge: .leading).combined(with: .opacity)))
            if tab != 1 { floatingNav }
        }
        .animation(reduceMotion ? nil : .spring(response: 0.45, dampingFraction: 0.85), value: tab)
        .sheet(isPresented: $showAssistant) { AssistantView() }
        .sheet(isPresented: $showLanguage) {
            LanguagePickerView { showLanguage = false; state.requestLocation() }
        }
        .onAppear { if !showLanguage { state.requestLocation() } }
    }

    private var floatingNav: some View {
        HStack(spacing: 6) {
            navButton(0, "Inicio", "house.fill")
            navButton(2, "Mi finca", "leaf.fill")
            Button { withAnimation { tab = 1 } } label: {
                ZStack {
                    Circle().fill(LinearGradient(colors: [.gold, .orange], startPoint: .top, endPoint: .bottom))
                        .frame(width: 62, height: 62)
                        .shadow(color: .gold.opacity(0.55), radius: 14, y: 6)
                    Image(systemName: "camera.fill").font(.title3.bold()).foregroundStyle(Color.deepForest)
                }
            }.offset(y: -16)
            navButton(3, "Perfil", "person.fill")
            Button { showAssistant = true } label: {
                VStack(spacing: 3) {
                    Image(systemName: "sparkles").font(.headline)
                    Text("Asistente").font(.caption2.bold())
                }.foregroundStyle(.white.opacity(0.85)).frame(maxWidth: .infinity)
            }
        }
        .padding(.horizontal, 14).padding(.top, 12).padding(.bottom, 8)
        .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 30))
        .overlay(RoundedRectangle(cornerRadius: 30).stroke(.white.opacity(0.3), lineWidth: 1))
        .shadow(color: .black.opacity(0.25), radius: 20, y: 10)
        .padding(.horizontal, 18).padding(.bottom, 10)
    }

    private func navButton(_ index: Int, _ title: String, _ icon: String) -> some View {
        Button { withAnimation { tab = index } } label: {
            VStack(spacing: 3) {
                Image(systemName: icon).font(.headline)
                Text(title).font(.caption2.bold())
            }
            .foregroundStyle(tab == index ? Color.gold : .white.opacity(0.85))
            .frame(maxWidth: .infinity)
            .scaleEffect(tab == index ? 1.08 : 1)
        }
    }
}

struct LanguagePickerView: View {
    @EnvironmentObject var state: AppState
    var done: () -> Void
    var body: some View {
        NavigationStack {
            List(AppLanguage.all) { lang in
                Button {
                    state.language = lang.code; done()
                } label: {
                    HStack(spacing: 14) {
                        Text(lang.flag).font(.largeTitle)
                        VStack(alignment: .leading) {
                            Text(lang.name).font(.headline)
                            Text(lang.country).foregroundStyle(.secondary)
                        }
                        Spacer()
                        if state.language == lang.code {
                            Image(systemName: "checkmark.circle.fill").foregroundStyle(Color.forest)
                        }
                    }
                }.buttonStyle(.plain)
            }.navigationTitle("Elige tu idioma")
        }
    }
}

struct HomeView: View {
    @EnvironmentObject var state: AppState
    @Binding var tab: Int
    @Binding var scanMode: ScanMode
    @Binding var showAssistant: Bool
    @State private var tilt: CGSize = .zero
    @Environment(\.accessibilityReduceMotion) var reduceMotion

    var body: some View {
        NavigationStack {
            ZStack {
                Image("HeroCacao").resizable().scaledToFill().ignoresSafeArea()
                LinearGradient(colors: [.deepForest.opacity(0.25), .deepForest.opacity(0.88)],
                               startPoint: .top, endPoint: .bottom).ignoresSafeArea()
                ScrollView(showsIndicators: false) {
                    VStack(alignment: .leading, spacing: 20) {
                        HStack(spacing: 12) {
                            LogoView(size: 48)
                            VStack(alignment: .leading, spacing: 2) {
                                Text("Agrotec").font(.title.bold()).foregroundStyle(.white)
                                Text("\(state.displayPlace) · \(state.displayDetail)")
                                    .font(.caption.bold()).foregroundStyle(.white.opacity(0.85))
                            }
                            Spacer()
                            Button { state.requestLocation() } label: {
                                HStack(spacing: 5) {
                                    Image(systemName: state.weatherIcon)
                                    Text(state.weatherText).bold()
                                }.foregroundStyle(.white)
                                    .padding(.horizontal, 12).padding(.vertical, 8)
                                    .background(.ultraThinMaterial, in: Capsule())
                            }.buttonStyle(.plain)
                            FloatingLeaf().scaleEffect(0.62).frame(width: 58, height: 58)
                        }
                        Text("¿Qué le pasa\na tu planta?")
                            .font(.system(size: 46, weight: .heavy, design: .serif))
                            .foregroundStyle(.white)
                            .shadow(color: .black.opacity(0.4), radius: 12, y: 6)
                        Text("Foto, diagnóstico y tratamiento claro para tu finca.")
                            .font(.title3).foregroundStyle(.white.opacity(0.92))

                        HStack(spacing: 14) {
                            actionCard("Diagnosticar", "Enfermedad y tratamiento", "stethoscope", .gold) {
                                scanMode = .diagnose; tab = 1
                            }
                            actionCard("Identificar", "Cultivo y órgano", "leaf.fill", .mint) {
                                scanMode = .identify; tab = 1
                            }
                        }
                        .rotation3DEffect(.degrees(reduceMotion ? 0 : Double(tilt.width) / 14),
                                          axis: (x: 0, y: 1, z: 0), perspective: 0.7)
                        .gesture(DragGesture().onChanged { tilt = $0.translation }
                            .onEnded { _ in withAnimation(.spring()) { tilt = .zero } })

                        GlassCard {
                            Button { showAssistant = true } label: {
                                HStack(spacing: 14) {
                                    Image(systemName: "sparkles").font(.title2).foregroundStyle(Color.gold)
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text("Pregunta a tu asistente").font(.headline).foregroundStyle(.white)
                                        Text("Dosis, lluvia, riego y prevención")
                                            .font(.subheadline).foregroundStyle(.white.opacity(0.85))
                                    }
                                    Spacer()
                                    Image(systemName: "arrow.up.right.circle.fill")
                                        .font(.title2).foregroundStyle(Color.gold)
                                }.padding(18)
                            }.buttonStyle(.plain)
                        }

                        if let latest = state.history.first {
                            Text("Diagnóstico reciente").font(.title3.bold()).foregroundStyle(.white)
                            NavigationLink { ResultView(record: latest) } label: { RecordRow(record: latest) }
                                .buttonStyle(.plain)
                        }
                        Spacer(minLength: 110)
                    }.padding(22)
                }
            }.navigationBarHidden(true)
        }
    }

    private func actionCard(_ title: String, _ subtitle: String, _ icon: String,
                            _ accent: Color, action: @escaping () -> Void) -> some View {
        GlassCard {
            Button(action: action) {
                VStack(alignment: .leading, spacing: 10) {
                    Image(systemName: icon).font(.title).foregroundStyle(accent)
                    Text(title).font(.title3.bold()).foregroundStyle(.white)
                    Text(subtitle).font(.caption).foregroundStyle(.white.opacity(0.85))
                        .multilineTextAlignment(.leading)
                }.frame(maxWidth: .infinity, alignment: .leading).padding(18)
            }.buttonStyle(.plain)
        }
    }
}

struct ScanView: View {
    @EnvironmentObject var state: AppState
    @Binding var mode: ScanMode
    @StateObject private var camera = CameraModel()
    @State private var organ: Organ = .leaf
    @State private var captured: UIImage?
    @State private var pickerItem: PhotosPickerItem?
    @State private var analyzing = false
    @State private var analyzingImage: UIImage?
    @State private var error: String?
    @State private var result: DiagnosisRecord?
    @State private var shutterFlash = false
    @Environment(\.accessibilityReduceMotion) var reduceMotion

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()
            if camera.authorized {
                GeometryReader { geo in
                    CameraPreview(session: camera.session)
                        .ignoresSafeArea()
                        .onTapGesture { location in camera.focus(at: location, in: geo.size) }
                }
            } else {
                Image("HeroCacao").resizable().scaledToFill().ignoresSafeArea()
                Color.black.opacity(0.45).ignoresSafeArea()
            }
            LinearGradient(colors: [.black.opacity(0.55), .clear, .black.opacity(0.65)],
                           startPoint: .top, endPoint: .bottom).ignoresSafeArea()

            VStack(spacing: 14) {
                HStack {
                    LogoView(size: 40)
                    Text(mode.rawValue).font(.title2.bold()).foregroundStyle(.white)
                    Spacer()
                    Button { camera.toggleTorch() } label: {
                        Image(systemName: camera.torchOn ? "bolt.fill" : "bolt.slash.fill")
                            .padding(12).background(.ultraThinMaterial).foregroundStyle(.white).clipShape(Circle())
                    }
                }
                HStack(spacing: 6) {
                    ForEach(ScanMode.allCases) { item in
                        Button(item.rawValue) { withAnimation(.spring()) { mode = item } }
                            .font(.subheadline.bold()).padding(.horizontal, 18).padding(.vertical, 10)
                            .background(mode == item ? Color.gold : Color.black.opacity(0.4))
                            .foregroundStyle(mode == item ? Color.deepForest : .white)
                            .clipShape(Capsule())
                    }
                }
                .padding(5).background(.ultraThinMaterial, in: Capsule())

                HStack(spacing: 8) {
                    ForEach(Organ.allCases) { item in
                        Button(item.label) { withAnimation { organ = item } }
                            .font(.subheadline.bold()).padding(.horizontal, 14).padding(.vertical, 9)
                            .background(organ == item ? Color.leaf : Color.black.opacity(0.45))
                            .foregroundStyle(.white).clipShape(Capsule())
                            .scaleEffect(organ == item ? 1.06 : 1)
                    }
                }
                Spacer()
                FrameOverlay().frame(width: 300, height: 375)
                Text(organ.guide).font(.headline).foregroundStyle(.white)
                    .padding(.horizontal, 16).padding(.vertical, 9)
                    .background(.ultraThinMaterial, in: Capsule())
                if let message = error ?? camera.errorMessage {
                    Text(message).font(.subheadline).foregroundStyle(.white)
                        .multilineTextAlignment(.center).padding()
                        .background(.red.opacity(0.8), in: RoundedRectangle(cornerRadius: 16))
                }
                HStack {
                    PhotosPicker(selection: $pickerItem, matching: .images) {
                        Image(systemName: "photo.on.rectangle").font(.title2).padding(16)
                            .background(.ultraThinMaterial).foregroundStyle(.white)
                            .clipShape(RoundedRectangle(cornerRadius: 18))
                    }
                    Spacer()
                    Button {
                        shutterFlash = true
                        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.18) { shutterFlash = false }
                        camera.capture { image in
                            if let image { captured = image.centerCrop() }
                            else { error = "No se pudo capturar. Inténtalo de nuevo o usa la galería." }
                        }
                    } label: {
                        ZStack {
                            Circle().stroke(.white, lineWidth: 5).frame(width: 86, height: 86)
                            Circle().fill(LinearGradient(colors: [.gold, .orange],
                                                         startPoint: .top, endPoint: .bottom))
                                .frame(width: 68, height: 68)
                                .shadow(color: .gold.opacity(0.6), radius: 16, y: 6)
                            Image(systemName: "leaf.fill").foregroundStyle(Color.deepForest).font(.title2)
                        }.scaleEffect(shutterFlash ? 0.9 : 1)
                    }
                    Spacer()
                    Color.clear.frame(width: 58, height: 58)
                }
            }.padding(20)
            if shutterFlash { Color.white.opacity(0.85).ignoresSafeArea() }
            if analyzing, let image = analyzingImage {
                ScanOverlayView(image: image)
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
        .sheet(item: Binding(get: { captured.map { ImageBox(image: $0) } },
                             set: { if $0 == nil { captured = nil } })) { box in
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
        analyzingImage = image; analyzing = true; error = nil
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
            analyzing = false; analyzingImage = nil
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

/// Escaneo 3D: láser dorado, rejilla, partículas y pasos.
struct ScanOverlayView: View {
    let image: UIImage
    @Environment(\.accessibilityReduceMotion) var reduceMotion
    @State private var laser: CGFloat = 0
    @State private var step = 0
    private let steps = ["Analizando imagen", "Detectando hojas", "Identificando síntomas"]
    private let timer = Timer.publish(every: 1.4, on: .main, in: .common).autoconnect()

    var body: some View {
        ZStack {
            Color.deepForest.opacity(0.92).ignoresSafeArea()
            VStack(spacing: 22) {
                FloatingLeaf()
                ZStack {
                    Image(uiImage: image).resizable().scaledToFill()
                        .frame(width: 270, height: 338)
                        .clipShape(RoundedRectangle(cornerRadius: 28))
                    grid.frame(width: 270, height: 338)
                        .clipShape(RoundedRectangle(cornerRadius: 28))
                    particles.frame(width: 270, height: 338)
                    RoundedRectangle(cornerRadius: 3)
                        .fill(LinearGradient(colors: [.clear, .gold, .clear],
                                             startPoint: .leading, endPoint: .trailing))
                        .frame(width: 270, height: 5)
                        .shadow(color: .gold, radius: 12)
                        .offset(y: -160 + laser * 320)
                    FrameOverlay().frame(width: 270, height: 338)
                }
                .rotation3DEffect(.degrees(reduceMotion ? 0 : 6), axis: (x: 1, y: 0.4, z: 0), perspective: 0.7)
                VStack(alignment: .leading, spacing: 10) {
                    ForEach(Array(steps.enumerated()), id: \.offset) { index, text in
                        HStack(spacing: 10) {
                            Image(systemName: index < step ? "checkmark.circle.fill" : "circle")
                                .foregroundStyle(index < step ? Color.mint : .white.opacity(0.5))
                            Text(text).foregroundStyle(.white)
                                .fontWeight(index == step ? .bold : .regular)
                        }.opacity(index <= step ? 1 : 0.55)
                    }
                }
            }.padding(24)
        }
        .onAppear {
            guard !reduceMotion else { step = steps.count; return }
            withAnimation(.easeInOut(duration: 1.6).repeatForever(autoreverses: true)) { laser = 1 }
        }
        .onReceive(timer) { _ in if step < steps.count { withAnimation { step += 1 } } }
    }

    private var grid: some View {
        Canvas { context, size in
            var path = Path()
            for i in 1..<4 {
                path.move(to: CGPoint(x: size.width * CGFloat(i) / 4, y: 0))
                path.addLine(to: CGPoint(x: size.width * CGFloat(i) / 4, y: size.height))
                path.move(to: CGPoint(x: 0, y: size.height * CGFloat(i) / 4))
                path.addLine(to: CGPoint(x: size.width, y: size.height * CGFloat(i) / 4))
            }
            context.stroke(path, with: .color(.white.opacity(0.28)), lineWidth: 1)
        }
    }

    private var particles: some View {
        Canvas { context, size in
            for i in 0..<26 {
                let x = size.width * CGFloat((i * 37) % 100) / 100
                let y = size.height * CGFloat((i * 53) % 100) / 100
                let r = CGFloat(2 + (i % 3))
                context.fill(Path(ellipseIn: CGRect(x: x, y: y, width: r, height: r)),
                             with: .color(.gold.opacity(0.75)))
            }
        }
    }
}

struct ReviewView: View {
    let image: UIImage
    let organ: Organ
    let retake: () -> Void
    let analyze: () -> Void
    var body: some View {
        ZStack {
            Color.cream.ignoresSafeArea()
            VStack(spacing: 18) {
                Text("Revisar foto").font(.system(.title, design: .serif).bold()).foregroundStyle(Color.forest)
                Text("\(organ.label) · Comprueba que los síntomas se vean claros").foregroundStyle(.secondary)
                Image(uiImage: image).resizable().scaledToFill()
                    .frame(maxWidth: .infinity).aspectRatio(4/5, contentMode: .fit)
                    .clipShape(RoundedRectangle(cornerRadius: 30))
                    .shadow(color: .black.opacity(0.25), radius: 20, y: 12)
                HStack(spacing: 12) {
                    Button("Repetir", action: retake).buttonStyle(.bordered).controlSize(.large)
                    Button("Analizar", action: analyze).buttonStyle(.borderedProminent).tint(.forest).controlSize(.large)
                }
            }.padding(22)
        }
    }
}

struct AnimatedMetric: View {
    let title: String
    let value: Int
    let suffix: String
    @State private var shown = 0
    @Environment(\.accessibilityReduceMotion) var reduceMotion
    var body: some View {
        VStack(spacing: 2) {
            Text("\(shown)\(suffix)")
                .font(.system(size: 30, weight: .heavy, design: .serif))
                .foregroundStyle(Color.forest)
                .contentTransition(.numericText())
            Text(title).font(.caption.bold()).foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity).padding(.vertical, 14)
        .background(.white, in: RoundedRectangle(cornerRadius: 20))
        .shadow(color: .black.opacity(0.08), radius: 10, y: 5)
        .onAppear {
            if reduceMotion { shown = value }
            else { withAnimation(.easeOut(duration: 1.1)) { shown = value } }
        }
    }
}

struct ResultView: View {
    @EnvironmentObject var state: AppState
    @StateObject private var speech = SpeechService()
    @State var record: DiagnosisRecord
    @State private var showAssistant = false
    @State private var translated: [String: String] = [:]
    func tr(_ s: String) -> String { translated[s] ?? s }
    var diagnosis: Diagnosis { record.diagnosis }
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                ZStack(alignment: .bottomLeading) {
                    if let data = record.imageData, let image = UIImage(data: data) {
                        Image(uiImage: image).resizable().scaledToFill().frame(height: 300)
                    } else {
                        Image("HeroCacao").resizable().scaledToFill().frame(height: 300)
                    }
                    LinearGradient(colors: [.clear, .deepForest.opacity(0.85)],
                                   startPoint: .center, endPoint: .bottom)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(tr(diagnosis.conditionDetected ?? "Diagnóstico"))
                            .font(.system(size: 34, weight: .heavy, design: .serif)).foregroundStyle(.white)
                        Text("\(diagnosis.cropDetected ?? "Cultivo") · \(record.province) · Severidad \(diagnosis.severityLabel)")
                            .font(.subheadline.bold()).foregroundStyle(.white.opacity(0.9))
                    }.padding(20)
                }
                .frame(height: 300).clipShape(RoundedRectangle(cornerRadius: 30))
                .shadow(color: .black.opacity(0.25), radius: 20, y: 12)

                HStack(spacing: 12) {
                    AnimatedMetric(title: "Confianza", value: diagnosis.confidencePercent, suffix: "%")
                    if let area = diagnosis.severityPercentage {
                        AnimatedMetric(title: "Área dañada", value: Int(area), suffix: "%")
                    }
                    VStack(spacing: 2) {
                        Text(diagnosis.severityLabel)
                            .font(.system(size: 24, weight: .heavy, design: .serif)).foregroundStyle(Color.forest)
                        Text("Severidad").font(.caption.bold()).foregroundStyle(.secondary)
                    }
                    .frame(maxWidth: .infinity).padding(.vertical, 14)
                    .background(.white, in: RoundedRectangle(cornerRadius: 20))
                    .shadow(color: .black.opacity(0.08), radius: 10, y: 5)
                }
                if let description = diagnosis.description { section("Qué está pasando", tr(description)) }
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
                section("Seguimiento", "Día 7: revisa la planta y compara síntomas.\nDía 14: vuelve a escanear para medir la evolución.")
                HStack {
                    Button { speech.speak(tr(spokenText), rate: state.voiceRate, locale: state.lang.locale) } label: { Label("Escuchar", systemImage: "speaker.wave.2.fill") }
                    Button { speech.pause() } label: { Label("Pausar", systemImage: "pause.fill") }
                    Button { speech.repeatLast(rate: state.voiceRate, locale: state.lang.locale) } label: { Label("Repetir", systemImage: "arrow.counterclockwise") }
                }.buttonStyle(.bordered)
                Button(record.applied ? "Tratamiento aplicado ✓" : "Marcar tratamiento aplicado") {
                    record.applied.toggle()
                    if let index = state.history.firstIndex(where: { $0.id == record.id }) {
                        state.history[index].applied = record.applied
                    }
                }.buttonStyle(.borderedProminent).tint(.forest)
                Button { showAssistant = true } label: {
                    Label("Preguntar a la asistente", systemImage: "sparkles")
                        .font(.headline).frame(maxWidth: .infinity).padding()
                        .background(LinearGradient(colors: [.gold, .orange], startPoint: .leading, endPoint: .trailing))
                        .foregroundStyle(Color.deepForest)
                        .clipShape(RoundedRectangle(cornerRadius: 18))
                }
                Text("Diagnóstico orientativo. Ante daños graves, confirma con un técnico agrícola.")
                    .font(.footnote).foregroundStyle(.secondary)
                Spacer(minLength: 90)
            }.padding(20)
        }.background(Color.cream)
        .navigationTitle("Resultado")
        .sheet(isPresented: $showAssistant) { AssistantView(diagnosis: diagnosis) }
        .onAppear {
            Task {
                let lang = state.language
                var map: [String: String] = [:]
                for s in [diagnosis.conditionDetected, diagnosis.description].compactMap({ $0 }) {
                    map[s] = await AgrotecAPI.translate(s, lang: lang)
                }
                translated = map
                if state.voiceEnabled {
                    speech.speak(tr(spokenText), rate: state.voiceRate, locale: state.lang.locale)
                }
            }
        }
        .onDisappear { speech.stopSpeaking() }
    }
    private var spokenText: String {
        "\(diagnosis.conditionDetected ?? "Diagnóstico") en \(diagnosis.cropDetected ?? "tu cultivo"). Severidad \(diagnosis.severityLabel). \(diagnosis.description ?? "")"
    }
    private func section(_ title: String, _ body: String) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title).font(.title3.bold()).foregroundStyle(Color.forest)
            Text(body).foregroundStyle(.primary)
        }.frame(maxWidth: .infinity, alignment: .leading).padding(18)
        .background(.white, in: RoundedRectangle(cornerRadius: 24))
        .shadow(color: .black.opacity(0.07), radius: 10, y: 5)
    }
}

struct RecordRow: View {
    let record: DiagnosisRecord
    var body: some View {
        HStack(spacing: 14) {
            if let data = record.imageData, let image = UIImage(data: data) {
                Image(uiImage: image).resizable().scaledToFill().frame(width: 72, height: 72)
                    .clipShape(RoundedRectangle(cornerRadius: 18))
            } else {
                LogoView(size: 72)
            }
            VStack(alignment: .leading, spacing: 4) {
                Text(record.diagnosis.conditionDetected ?? "Diagnóstico").font(.headline).foregroundStyle(.primary)
                Text("\(record.diagnosis.cropDetected ?? "Cultivo") · \(record.province)").foregroundStyle(.secondary)
                Text(record.date.formatted(date: .abbreviated, time: .shortened)).font(.caption).foregroundStyle(.secondary)
            }
            Spacer()
            VStack(spacing: 2) {
                Text("\(record.diagnosis.confidencePercent)%")
                    .font(.system(.headline, design: .serif).bold()).foregroundStyle(Color.forest)
                Text(record.diagnosis.severityLabel).font(.caption2.bold()).foregroundStyle(.secondary)
            }
        }.padding(14).background(.white, in: RoundedRectangle(cornerRadius: 24))
        .shadow(color: .black.opacity(0.08), radius: 10, y: 5)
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
            ZStack {
                Color.cream.ignoresSafeArea()
                if filtered.isEmpty {
                    VStack(spacing: 14) {
                        FloatingLeaf()
                        Text("Mi finca").font(.system(.largeTitle, design: .serif).bold()).foregroundStyle(Color.forest)
                        Text("Escanea tu primera planta y su diagnóstico vivirá aquí.")
                            .foregroundStyle(.secondary).multilineTextAlignment(.center)
                    }.padding(30)
                } else {
                    ScrollView {
                        LazyVStack(spacing: 14) {
                            ForEach(filtered) { record in
                                NavigationLink { ResultView(record: record) } label: { RecordRow(record: record) }
                                    .buttonStyle(.plain)
                            }
                            Spacer(minLength: 100)
                        }.padding(20)
                    }
                }
            }.navigationTitle("Mi finca").searchable(text: $query, prompt: "Buscar cultivo o enfermedad")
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
                        Text("Agrotec").font(.title2.bold()); Text("Versión 3.16.18").foregroundStyle(.secondary)
                    } }
                }
                Section("Idioma / Language") {
                    Picker("Idioma", selection: $state.language) {
                        ForEach(AppLanguage.all) { lang in
                            Text("\(lang.flag) \(lang.name) · \(lang.country)").tag(lang.code)
                        }
                    }
                }
                Section("Ubicación y clima") {
                    Text("\(state.displayPlace) · \(state.displayDetail)")
                    HStack { Image(systemName: state.weatherIcon); Text(state.weatherText) }
                    Button("Usar mi ubicación real") { state.requestLocation() }
                }
                Section("Provincia") {
                    Picker("Provincia", selection: $state.province) {
                        ForEach(AppState.provinces, id: \.self) { Text($0) }
                    }
                }
                Section("Lectura por voz") {
                    Toggle("Leer diagnósticos", isOn: $state.voiceEnabled)
                    Slider(value: $state.voiceRate, in: 0.35...0.65) { Text("Velocidad") }
                    Button("Probar voz") {
                        Task {
                            let text = await AgrotecAPI.translate(
                                "Hola, soy tu asistente agrícola de Agrotec.", lang: state.language)
                            speech.speak(text, rate: state.voiceRate, locale: state.lang.locale)
                        }
                    }
                }
                Section("Cultivos") {
                    ForEach(crops, id: \.self) { crop in
                        Button { showAssistant = true } label: { Label(crop, systemImage: "leaf.fill") }
                    }
                }
                Section("Ayuda") {
                    Text("Centra los síntomas dentro del marco, con buena luz y sin mover el teléfono.")
                    Text("Sin conexión puedes revisar Mi finca; el diagnóstico y la asistente necesitan internet.")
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
                                    FloatingLeaf().scaleEffect(0.8)
                                    Text("Hola, soy tu asistente agrícola")
                                        .font(.system(.title2, design: .serif).bold()).foregroundStyle(Color.forest)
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
                                                Button { speech.speak(message.content, rate: state.voiceRate, locale: state.lang.locale) } label: { Image(systemName: "speaker.wave.2.fill") }
                                                Button { speech.pause() } label: { Image(systemName: "pause.fill") }
                                            }.font(.caption)
                                        }
                                    }
                                    .padding(14)
                                    .background(message.role == "user" ? Color.forest : Color.white)
                                    .foregroundStyle(message.role == "user" ? .white : .primary)
                                    .clipShape(RoundedRectangle(cornerRadius: 20))
                                    .shadow(color: .black.opacity(0.07), radius: 8, y: 4)
                                    if message.role != "user" { Spacer() }
                                }.id(message.id)
                                .transition(.move(edge: .bottom).combined(with: .opacity))
                            }
                            if sending { HStack { ProgressView(); Text("Escribiendo…").foregroundStyle(.secondary) } }
                        }.padding(18)
                        .animation(.spring(response: 0.4, dampingFraction: 0.85), value: state.chat.count)
                    }.onChange(of: state.chat.count) { _ in
                        if let last = state.chat.last { withAnimation { proxy.scrollTo(last.id, anchor: .bottom) } }
                    }
                }
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack { ForEach(suggestions, id: \.self) { suggestion in
                        Button(suggestion) { input = suggestion; send() }
                            .font(.subheadline).padding(.horizontal, 14).padding(.vertical, 9)
                            .background(Color.gold.opacity(0.35), in: Capsule())
                    } }.padding(.horizontal, 16)
                }.padding(.vertical, 8)
                HStack(spacing: 10) {
                    Button {
                        if speech.listening { speech.stopListening(); input = speech.transcript }
                        else { speech.startListening(locale: state.lang.locale) }
                    } label: {
                        Image(systemName: speech.listening ? "stop.circle.fill" : "mic.fill")
                            .font(.title3).padding(12).background(speech.listening ? .red : Color.forest)
                            .foregroundStyle(.white).clipShape(Circle())
                    }
                    TextField(speech.listening ? "Escuchando…" : "Pregunta sobre tu cultivo", text: $input, axis: .vertical)
                        .textFieldStyle(.roundedBorder).lineLimit(1...4)
                    Button { send() } label: {
                        Image(systemName: "arrow.up").font(.headline).padding(12)
                            .background(Color.gold).foregroundStyle(Color.deepForest).clipShape(Circle())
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
                    question: question, province: state.province, language: state.language, diagnosis: diagnosis, history: history)
                state.chat.append(ChatMessage(role: "assistant", content: answer))
                if !newSuggestions.isEmpty { suggestions = newSuggestions }
                if state.voiceEnabled { speech.speak(answer, rate: state.voiceRate, locale: state.lang.locale) }
            } catch {
                state.chat.append(ChatMessage(role: "assistant",
                    content: "No pude responder ahora mismo. Revisa tu conexión y vuelve a intentarlo."))
            }
            sending = false
        }
    }
}
